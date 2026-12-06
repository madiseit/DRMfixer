import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function calculateNextVersion(version, kind) {
  const match = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(version);
  if (!match) {
    throw new Error(`Invalid version "${version}". Expected MAJOR.MINOR.PATCH.`);
  }
  if (kind === 'major') {
    throw new Error(
      'Major versions are not supported; the first digit is changed only by the owner.',
    );
  }
  if (kind !== 'patch' && kind !== 'minor') {
    throw new Error(`Invalid version kind "${kind}". Use patch or minor.`);
  }

  const major = Number(match[1]);
  const minor = Number(match[2]);
  const patch = Number(match[3]);
  if (![major, minor, patch].every(Number.isSafeInteger)) {
    throw new Error(`Invalid version "${version}". Version numbers must be safe integers.`);
  }

  const next = kind === 'minor' ? [major, minor + 1, 0] : [major, minor, patch + 1];
  if (!next.every(Number.isSafeInteger)) {
    throw new Error('The next version exceeds the safe integer range.');
  }
  return next.join('.');
}

function updatePackageVersion(contents, version) {
  const packageJson = JSON.parse(contents);
  packageJson.version = version;
  return `${JSON.stringify(packageJson, null, 2)}\n`;
}

function updateCargoVersion(contents, version) {
  const packageStart = contents.indexOf('[package]');
  if (packageStart < 0) {
    throw new Error('Could not find [package] in app/src-tauri/Cargo.toml.');
  }
  const nextSection = contents.indexOf('\n[', packageStart + '[package]'.length);
  const packageEnd = nextSection < 0 ? contents.length : nextSection;
  const packageSection = contents.slice(packageStart, packageEnd);
  const versionLine = /^version\s*=\s*"[^"]+"/m;
  if (!versionLine.test(packageSection)) {
    throw new Error('Could not find package version in app/src-tauri/Cargo.toml.');
  }
  const updatedSection = packageSection.replace(versionLine, `version = "${version}"`);
  return `${contents.slice(0, packageStart)}${updatedSection}${contents.slice(packageEnd)}`;
}

function updateTauriVersion(contents, version) {
  const config = JSON.parse(contents);
  config.version = version;
  return `${JSON.stringify(config, null, 2)}\n`;
}

function main(args) {
  const dryRun = args.includes('--dry-run');
  const kinds = args.filter((arg) => arg !== '--dry-run');
  if (kinds.length !== 1) {
    process.stderr.write('Usage: node scripts/bump-version.mjs <patch|minor> [--dry-run]\n');
    return 1;
  }

  const kind = kinds[0];
  if (kind === 'major') {
    process.stderr.write('Major запрещён: первую цифру меняет только владелец.\n');
    return 1;
  }
  if (kind !== 'patch' && kind !== 'minor') {
    process.stderr.write('Тип обновления должен быть patch или minor.\n');
    return 1;
  }

  const packagePath = path.join(root, 'package.json');
  const rootPackage = JSON.parse(readFileSync(packagePath, 'utf8'));
  const currentVersion = rootPackage.version;
  const nextVersion = calculateNextVersion(currentVersion, kind);
  const changes = [
    {
      file: 'package.json',
      path: packagePath,
      read: () => readFileSync(packagePath, 'utf8'),
      update: updatePackageVersion,
    },
    ...['packages/core/package.json', 'app/package.json'].map((file) => {
      const filePath = path.join(root, file);
      return {
        file,
        path: filePath,
        read: () => readFileSync(filePath, 'utf8'),
        update: updatePackageVersion,
      };
    }),
    {
      file: 'app/src-tauri/Cargo.toml',
      path: path.join(root, 'app/src-tauri/Cargo.toml'),
      read: () => readFileSync(path.join(root, 'app/src-tauri/Cargo.toml'), 'utf8'),
      update: updateCargoVersion,
    },
    {
      file: 'app/src-tauri/tauri.conf.json',
      path: path.join(root, 'app/src-tauri/tauri.conf.json'),
      read: () => readFileSync(path.join(root, 'app/src-tauri/tauri.conf.json'), 'utf8'),
      update: updateTauriVersion,
    },
  ].map((change) => ({
    ...change,
    contents: change.update(change.read(), nextVersion),
  }));

  process.stdout.write(`Version: ${currentVersion} -> ${nextVersion}\n`);
  for (const change of changes) {
    process.stdout.write(`  ${change.file}\n`);
    if (!dryRun) writeFileSync(change.path, change.contents, 'utf8');
  }
  if (dryRun) {
    process.stdout.write('Dry run: no files were changed.\n');
  } else {
    process.stdout.write('Run cargo check in app/src-tauri to update Cargo.lock.\n');
    process.stdout.write(
      `Then update CHANGELOG.md, review, commit, and create the v${nextVersion} tag.\n`,
    );
  }
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = main(process.argv.slice(2));
}

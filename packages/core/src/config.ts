import type { Deps } from './deps';
import { randomSuffix } from './install/common';
import type { Config } from './model';
import { ConfigSchema } from './model';
import { join } from './paths';

export function defaultConfig(): Config {
  return {
    schemaVersion: 1,
    bindings: [],
    settings: {
      autoRepair: true,
      intervalHours: 168,
      theme: 'system',
      lang: 'ru',
    },
    blockedCdmVersions: [],
  };
}

function configDir(deps: Deps): string {
  return join(deps.env.appDataDir, 'DRMfixer');
}

function configPath(deps: Deps): string {
  return join(configDir(deps), 'config.json');
}

function migrateConfig(raw: unknown): unknown {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return raw;
  }
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion === 1) {
    return obj;
  }
  return raw;
}

export async function loadConfig(deps: Deps): Promise<Config> {
  const path = configPath(deps);
  if (!(await deps.fs.exists(path))) {
    return defaultConfig();
  }

  let rawText: string;
  try {
    rawText = await deps.fs.readText(path);
  } catch (error) {
    deps.log.warn('Failed to read config.json, using default', {
      error: error instanceof Error ? error.message : String(error),
    });
    return defaultConfig();
  }

  try {
    const parsedJson: unknown = JSON.parse(rawText);
    const migrated = migrateConfig(parsedJson);
    const validated = ConfigSchema.safeParse(migrated);
    if (validated.success) {
      return validated.data;
    }
    throw new Error(validated.error.message);
  } catch (error) {
    const ts = deps.now().toISOString().replace(/[:.]/g, '-');
    const backupPath = join(configDir(deps), `config.broken-${ts}.json`);
    deps.log.warn('Corrupt config.json backed up, using default', {
      backupPath,
      error: error instanceof Error ? error.message : String(error),
    });
    try {
      await deps.fs.mkdir(configDir(deps));
      await deps.fs.writeFile(backupPath, rawText);
    } catch {
      // ignore backup failure
    }
    return defaultConfig();
  }
}

export async function saveConfig(deps: Deps, cfg: Config): Promise<void> {
  const validated = ConfigSchema.parse(cfg);
  const dir = configDir(deps);
  const path = configPath(deps);
  const tmpPath = `${path}.tmp-${randomSuffix()}`;

  await deps.fs.mkdir(dir);
  try {
    await deps.fs.writeFile(tmpPath, JSON.stringify(validated, null, 2));
    await deps.fs.remove(path);
    await deps.fs.rename(tmpPath, path);
  } finally {
    try {
      await deps.fs.remove(tmpPath);
    } catch {
      // ignore cleanup error
    }
  }
}

export const config = {
  load: loadConfig,
  save: saveConfig,
  default: defaultConfig,
};

import {
  config,
  disable,
  enable,
  join,
  listTargets,
  repair,
  scan,
  schedule,
  selfInstall,
  selfUninstall,
  type RepairResult,
} from '@drmfix/core';
import { invoke } from '@tauri-apps/api/core';
import { error as logError, info as logInfo } from '@tauri-apps/plugin-log';
import {
  isPermissionGranted,
  requestPermission,
  sendNotification,
} from '@tauri-apps/plugin-notification';
import { exit } from '@tauri-apps/plugin-process';
import { runEmeTest } from '../platform/emeTest';
import { createTauriDeps } from '../platform/tauriDeps';
import { parseCliCommand } from './cli';

const EXIT_OK = 0;
const EXIT_ERROR = 1;
const EXIT_NEEDS_RESTART = 10;
const EXIT_FIXED = 20;
const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;

async function writeStdout(text: string): Promise<void> {
  try {
    await invoke('write_stdout', { text });
  } catch {
    console.log(text);
  }
}

async function notifyStateChange(title: string, body: string): Promise<void> {
  try {
    let granted = await isPermissionGranted();
    if (!granted) {
      granted = (await requestPermission()) === 'granted';
    }
    if (granted) {
      sendNotification({ title, body });
    }
  } catch {
    // ignore notification errors in headless
  }
}

async function runHeadless(): Promise<void> {
  let exitCode = EXIT_OK;
  let outputPayload: unknown = { ok: true };
  let quiet = false;

  try {
    const deps = await createTauriDeps();
    const cmd = await parseCliCommand();

    switch (cmd.kind) {
      case 'scan': {
        const res = await scan(deps);
        outputPayload = res;
        break;
      }
      case 'status': {
        const res = await listTargets(deps);
        outputPayload = res;
        if (res.targets.some((t) => t.health.kind === 'needs-restart')) {
          exitCode = EXIT_NEEDS_RESTART;
        }
        break;
      }
      case 'bind': {
        const res = await enable(deps, cmd.target, {
          donorId: cmd.donor,
          strategy: cmd.strategy,
        });
        outputPayload = res;
        if (res.after.kind === 'needs-restart') exitCode = EXIT_NEEDS_RESTART;
        else if (res.changed) exitCode = EXIT_FIXED;
        break;
      }
      case 'unbind': {
        if (cmd.all) {
          if (cmd.purge) {
            await selfUninstall(deps, { purgeDrm: true });
            outputPayload = { unbound: 'all', purged: true };
          } else {
            const cfg = await config.load(deps);
            for (const b of cfg.bindings) {
              await disable(deps, b.targetId);
            }
            outputPayload = { unbound: 'all', purged: false };
          }
        } else if (cmd.target) {
          await disable(deps, cmd.target);
          outputPayload = { unbound: cmd.target };
        }
        break;
      }
      case 'apply': {
        const res = await enable(deps, cmd.target, {
          donorId: cmd.donor,
          strategy: cmd.strategy,
        });
        outputPayload = res;
        if (res.after.kind === 'needs-restart') exitCode = EXIT_NEEDS_RESTART;
        else if (res.changed) exitCode = EXIT_FIXED;
        break;
      }
      case 'repair': {
        quiet = cmd.quiet;
        const cfg = await config.load(deps);

        if (quiet && cfg.lastCheck) {
          const lastMs = Date.parse(cfg.lastCheck);
          if (Number.isFinite(lastMs) && deps.now().getTime() - lastMs < TWELVE_HOURS_MS) {
            outputPayload = { throttled: true, lastCheck: cfg.lastCheck };
            break;
          }
        }

        const results: RepairResult[] = [];
        let anyChanged = false;
        let anyNeedsRestart = false;
        let anyError = false;

        for (let i = 0; i < cfg.bindings.length; i += 1) {
          const b = cfg.bindings[i];
          if (!cmd.all && !b.autoRepair) continue;
          const res = await repair(deps, b);
          cfg.bindings[i] = res.binding;
          results.push(res);

          if (res.error) anyError = true;
          if (res.changed) anyChanged = true;
          if (res.after.kind === 'needs-restart') anyNeedsRestart = true;

          if (res.changed && res.before.kind !== res.after.kind) {
            const stateMsg =
              res.after.kind === 'needs-restart'
                ? `DRM updated in ${b.targetId} — restart browser to apply`
                : `DRM restored in ${b.targetId}`;
            await notifyStateChange('DRMfixer', stateMsg);
          }
        }

        if (!anyError) {
          cfg.lastCheck = deps.now().toISOString();
        }
        if (results.length > 0 || !anyError) {
          await config.save(deps, cfg);
        }

        outputPayload = { results, changed: anyChanged };
        if (anyNeedsRestart) exitCode = EXIT_NEEDS_RESTART;
        else if (anyChanged) exitCode = EXIT_FIXED;
        break;
      }
      case 'test': {
        const res = await runEmeTest(deps, cmd.target);
        outputPayload = res;
        if (!res.ok) exitCode = EXIT_ERROR;
        break;
      }
      case 'schedule': {
        if (cmd.action === 'install') {
          const exePath = await invoke<string>('get_current_exe');
          await schedule.install(deps, { exePath });
          outputPayload = { installed: true, exePath };
        } else if (cmd.action === 'remove') {
          await schedule.remove(deps);
          outputPayload = { removed: true };
        } else {
          outputPayload = await schedule.status(deps);
        }
        break;
      }
      case 'self': {
        if (cmd.action === 'install') {
          const currentExe = await invoke<string>('get_current_exe');
          const installed = await selfInstall(deps, currentExe);
          await schedule.install(deps, { exePath: installed.exePath });
          outputPayload = { installed: true, ...installed };
        } else {
          await selfUninstall(deps, { purgeDrm: false });
          outputPayload = { uninstalled: true };
        }
        break;
      }
      case 'unknown': {
        outputPayload = { error: 'Unknown or missing CLI subcommand' };
        exitCode = EXIT_ERROR;
        break;
      }
    }

    const lastRunDir = join(deps.env.appDataDir, 'DRMfixer');
    await deps.fs.mkdir(lastRunDir);
    await deps.fs.writeFile(
      join(lastRunDir, 'last-run.json'),
      JSON.stringify({ at: deps.now().toISOString(), exitCode, result: outputPayload }, null, 2),
    );

    if (!quiet) {
      await writeStdout(JSON.stringify(outputPayload, null, 2));
    }
    await logInfo(`Headless CLI finished with code ${exitCode}`);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    exitCode = EXIT_ERROR;
    if (!quiet) {
      await writeStdout(JSON.stringify({ error: message }));
    }
    try {
      await logError(`Headless CLI error: ${message}`);
    } catch {
      // ignore
    }
  }

  await exit(exitCode);
}

void runHeadless();

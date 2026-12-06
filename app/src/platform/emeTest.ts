import { discover, launchBrowser, type Browser, type Deps } from '@drmfix/core';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';

export interface EmeTestResult {
  ok: boolean;
  keySystem?: string;
  robustness?: string;
  userAgent?: string;
  error?: string;
  /** Сколько попыток понадобилось (браузер после холодного старта может ответить отказом в первый раз). */
  attempts?: number;
}

interface TestServerInfo {
  port: number;
  token: string;
}

const RETRY_DELAY_MS = 8_000;
const TOTAL_BUDGET_MS = 90_000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Отказ «Unsupported keySystem» после холодного старта браузера часто проходит со второй попытки. */
export function shouldRetryEme(result: EmeTestResult): boolean {
  return !result.ok && /unsupported/i.test(result.error ?? '');
}

export async function runEmeTest(
  deps: Deps,
  targetId: string,
  opts: { once?: (deps: Deps, target: Browser) => Promise<EmeTestResult>; retryDelayMs?: number } = {},
): Promise<EmeTestResult> {
  const browsers = await discover(deps);
  const target = browsers.find((b) => b.id === targetId);
  if (!target || !target.exePath) {
    return { ok: false, error: `Browser "${targetId}" not found` };
  }

  const once = opts.once ?? runEmeTestOnce;
  const started = Date.now();
  const first = await once(deps, target);
  if (!shouldRetryEme(first)) return { ...first, attempts: 1 };

  const delay = opts.retryDelayMs ?? RETRY_DELAY_MS;
  if (Date.now() - started + delay >= TOTAL_BUDGET_MS) return { ...first, attempts: 1 };
  await sleep(delay);
  const second = await once(deps, target);
  return { ...second, attempts: 2 };
}

async function runEmeTestOnce(deps: Deps, target: Browser): Promise<EmeTestResult> {
  let unlisten: (() => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const resultPromise = new Promise<EmeTestResult>((resolve) => {
    timer = setTimeout(() => {
      resolve({ ok: false, error: 'timeout' });
    }, 45_000);

    void listen<EmeTestResult>('eme-result', (event) => {
      resolve(event.payload);
    }).then((fn) => {
      unlisten = fn;
    });
  });

  try {
    const info = await invoke<TestServerInfo>('start_test_server');
    const url = `http://localhost:${info.port}/?token=${encodeURIComponent(info.token)}`;

    const launch = await launchBrowser(deps, target, { url });
    if (!launch.ok) {
      return { ok: false, error: launch.error ?? `Failed to launch ${target.name}` };
    }

    return await resultPromise;
  } finally {
    if (timer !== undefined) clearTimeout(timer);
    unlisten?.();
  }
}

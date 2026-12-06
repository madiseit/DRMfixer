import type { Strategy } from '@drmfix/core';
import { getMatches } from '@tauri-apps/plugin-cli';

export type CliCommand =
  | { kind: 'scan' }
  | { kind: 'status'; json: boolean }
  | { kind: 'bind'; target: string; donor?: string; strategy?: Strategy }
  | { kind: 'unbind'; target?: string; all: boolean; purge: boolean }
  | { kind: 'repair'; all: boolean; quiet: boolean }
  | { kind: 'apply'; target: string; donor?: string; strategy?: Strategy }
  | { kind: 'test'; target: string }
  | { kind: 'schedule'; action: 'install' | 'remove' | 'status' }
  | { kind: 'self'; action: 'install' | 'uninstall' }
  | { kind: 'unknown' };

function strArg(
  args: Record<string, { value: string | boolean | string[] | null }>,
  name: string,
): string | undefined {
  const val = args[name]?.value;
  return typeof val === 'string' && val.length > 0 ? val : undefined;
}

function boolArg(
  args: Record<string, { value: string | boolean | string[] | null }>,
  name: string,
): boolean {
  return args[name]?.value === true;
}

export async function parseCliCommand(): Promise<CliCommand> {
  const matches = await getMatches();
  const sub = matches.subcommand;
  if (!sub) return { kind: 'unknown' };

  const args = sub.matches.args;

  switch (sub.name) {
    case 'scan':
      return { kind: 'scan' };
    case 'status':
      return { kind: 'status', json: boolArg(args, 'json') };
    case 'bind': {
      const target = strArg(args, 'target');
      if (!target) return { kind: 'unknown' };
      return {
        kind: 'bind',
        target,
        donor: strArg(args, 'donor'),
        strategy: strArg(args, 'strategy') as Strategy | undefined,
      };
    }
    case 'unbind': {
      const target = strArg(args, 'target');
      const all = boolArg(args, 'all');
      const purge = boolArg(args, 'purge');
      if (!target && !all) return { kind: 'unknown' };
      return { kind: 'unbind', target, all, purge };
    }
    case 'repair':
      return {
        kind: 'repair',
        all: boolArg(args, 'all'),
        quiet: boolArg(args, 'quiet'),
      };
    case 'apply': {
      const target = strArg(args, 'target');
      if (!target) return { kind: 'unknown' };
      return {
        kind: 'apply',
        target,
        donor: strArg(args, 'donor'),
        strategy: strArg(args, 'strategy') as Strategy | undefined,
      };
    }
    case 'test': {
      const target = strArg(args, 'target');
      if (!target) return { kind: 'unknown' };
      return { kind: 'test', target };
    }
    case 'schedule': {
      const action = strArg(args, 'action');
      if (action === 'install' || action === 'remove' || action === 'status') {
        return { kind: 'schedule', action };
      }
      return { kind: 'unknown' };
    }
    case 'self': {
      const action = strArg(args, 'action');
      if (action === 'install' || action === 'uninstall') {
        return { kind: 'self', action };
      }
      return { kind: 'unknown' };
    }
    default:
      return { kind: 'unknown' };
  }
}

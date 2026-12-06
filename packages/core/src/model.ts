import { z } from 'zod';

export const EngineSchema = z.enum(['chromium', 'gecko']);
export type Engine = z.infer<typeof EngineSchema>;

export const StrategySchema = z.enum(['component', 'bundled', 'bundled-flat', 'gecko-gmp']);
export type Strategy = z.infer<typeof StrategySchema>;

export const ArchSchema = z.enum(['x64', 'arm64', 'x86']);
export type Arch = z.infer<typeof ArchSchema>;

export interface Browser {
  id: string;
  name: string;
  engine: Engine;
  exePath: string;
  installDir: string;
  versionDir?: string;
  version?: string;
  userDataDir?: string;
  arch: Arch;
  processNames: string[];
}

export interface CdmPackage {
  root: string;
  version: string;
  archPaths: Partial<Record<Arch, string>>;
  source: { kind: 'bundled' | 'component' | 'gecko-gmp'; browserId: string } | { kind: 'store' };
}

export const HealthSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ok'), cdmVersion: z.string() }),
  z.object({ kind: z.literal('needs-restart') }),
  z.object({ kind: z.literal('missing') }),
  z.object({ kind: z.literal('outdated'), have: z.string(), available: z.string() }),
  z.object({ kind: z.literal('corrupt'), reason: z.string() }),
  z.object({ kind: z.literal('target-gone') }),
  z.object({ kind: z.literal('donor-gone') }),
]);

export type Health =
  | { kind: 'ok'; cdmVersion: string }
  | { kind: 'needs-restart' }
  | { kind: 'missing' }
  | { kind: 'outdated'; have: string; available: string }
  | { kind: 'corrupt'; reason: string }
  | { kind: 'target-gone' }
  | { kind: 'donor-gone' };

export const BindingSchema = z.object({
  targetId: z.string().min(1),
  donorId: z.string().min(1).optional(),
  strategy: StrategySchema,
  autoRepair: z.boolean(),
  installedCdmVersion: z.string().optional(),
  lastCheck: z.string().optional(),
  lastResult: HealthSchema.optional(),
  pendingRestart: z.boolean().optional(),
});

export interface Binding {
  targetId: string;
  donorId?: string;
  strategy: Strategy;
  autoRepair: boolean;
  installedCdmVersion?: string;
  lastCheck?: string;
  lastResult?: Health;
  pendingRestart?: boolean;
}

export const SettingsSchema = z.object({
  autoRepair: z.boolean(),
  intervalHours: z.number().positive(),
  theme: z.enum(['system', 'light', 'dark']),
  lang: z.enum([
    'system',
    'en',
    'ru',
    'es',
    'pt-BR',
    'de',
    'fr',
    'it',
    'pl',
    'tr',
    'uk',
    'zh-CN',
    'ja',
  ]),
});

export type Settings = z.infer<typeof SettingsSchema>;

export const ConfigSchema = z.object({
  schemaVersion: z.literal(1),
  bindings: z.array(BindingSchema),
  settings: SettingsSchema,
  blockedCdmVersions: z.array(z.string()).default([]),
  lastCheck: z.string().optional(),
});

export interface Config {
  schemaVersion: 1;
  bindings: Binding[];
  settings: Settings;
  blockedCdmVersions?: string[];
  lastCheck?: string;
}

export const WidevinePlatformSchema = z.looseObject({
  os: z.string(),
  arch: z.string(),
  sub_package_path: z.string(),
});

export type WidevinePlatform = z.infer<typeof WidevinePlatformSchema>;

export const WidevineManifestSchema = z.looseObject({
  name: z.literal('WidevineCdm'),
  version: z.string().min(1),
  platforms: z.array(WidevinePlatformSchema),
});

export type WidevineManifest = z.infer<typeof WidevineManifestSchema>;

import { describe, expect, it } from 'vitest';
import { BindingSchema, ConfigSchema, WidevineManifestSchema } from '../src/model';

describe('model schemas', () => {
  it('validates Binding with optional pendingRestart', () => {
    const parsed = BindingSchema.parse({
      targetId: 'helium',
      donorId: 'chrome',
      strategy: 'component',
      autoRepair: true,
      pendingRestart: true,
      lastResult: { kind: 'ok', cdmVersion: '4.10.3112.0' },
    });
    expect(parsed.pendingRestart).toBe(true);
  });

  it('validates Config v1', () => {
    const cfg = ConfigSchema.parse({
      schemaVersion: 1,
      bindings: [
        {
          targetId: 'helium',
          donorId: 'chrome',
          strategy: 'component',
          autoRepair: true,
        },
      ],
      settings: {
        autoRepair: true,
        intervalHours: 6,
        theme: 'system',
        lang: 'ru',
      },
    });
    expect(cfg.schemaVersion).toBe(1);
    expect(() => ConfigSchema.parse({ ...cfg, schemaVersion: 2 })).toThrow();
  });

  it('validates WidevineCdm manifest.json and preserves extra fields', () => {
    const manifest = WidevineManifestSchema.parse({
      manifest_version: 2,
      name: 'WidevineCdm',
      version: '4.10.3112.0',
      'x-cdm-codecs': 'vp8,vp09,avc1,av01',
      platforms: [
        {
          os: 'win',
          arch: 'x64',
          sub_package_path: '_platform_specific/win_x64/',
          extra_platform_field: true,
        },
      ],
    });
    expect(manifest.version).toBe('4.10.3112.0');
    expect((manifest as Record<string, unknown>)['x-cdm-codecs']).toBe('vp8,vp09,avc1,av01');
  });
});

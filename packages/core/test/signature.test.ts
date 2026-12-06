import { describe, expect, it } from 'vitest';
import { verifySignature } from '../src';
import { createMemDeps } from './helpers/memDeps';

describe('signature.verifySignature', () => {
  it('validates Google Authenticode signature on Windows and caches by sha256', async () => {
    let execCalls = 0;
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        "C:\\Program Files\\Test's\\widevinecdm.dll": new Uint8Array([1, 2, 3, 4]),
      },
      exec: async (_cmd, args) => {
        execCalls += 1;
        // Verify single quote was escaped
        expect(args.join(' ')).toContain("Test''s");
        return {
          code: 0,
          stdout: JSON.stringify({ Status: 0, Subject: 'CN=Google LLC, O=Google LLC' }),
          stderr: '',
        };
      },
    });

    const first = await verifySignature(deps, "C:\\Program Files\\Test's\\widevinecdm.dll");
    expect(first).toEqual({
      ok: true,
      signature: 'valid',
      subject: 'CN=Google LLC, O=Google LLC',
    });
    expect(execCalls).toBe(1);

    // Second call uses in-memory cache
    const second = await verifySignature(deps, "C:\\Program Files\\Test's\\widevinecdm.dll");
    expect(second.ok).toBe(true);
    expect(execCalls).toBe(1);

    // Disk cache signatures.json was written
    expect(await deps.fs.exists(`${deps.env.appDataDir}\\DRMfixer\\signatures.json`)).toBe(true);
  });

  it('rejects non-Google or unsigned binaries on Windows', async () => {
    const deps = createMemDeps({
      platform: 'windows',
      files: {
        'C:\\bad\\evil.dll': new Uint8Array([9, 9, 9]),
      },
      exec: async () => ({
        code: 0,
        stdout: JSON.stringify({ Status: 'Valid', Subject: 'CN=Other Corp, O=Other Corp' }),
        stderr: '',
      }),
    });

    const res = await verifySignature(deps, 'C:\\bad\\evil.dll');
    expect(res).toEqual({ ok: false, signature: 'invalid', reason: 'signature' });
  });

  it('checks TeamIdentifier on macOS and allows unsigned-platform on Linux', async () => {
    const macDeps = createMemDeps({
      platform: 'macos',
      files: { '/tmp/libwidevinecdm.dylib': new Uint8Array([1, 2]) },
      exec: async () => ({
        code: 0,
        stdout: '',
        stderr: 'TeamIdentifier=EQHXZ8M8AV\n',
      }),
    });
    expect(await verifySignature(macDeps, '/tmp/libwidevinecdm.dylib')).toEqual({
      ok: true,
      signature: 'valid',
      subject: 'EQHXZ8M8AV',
    });

    const linuxDeps = createMemDeps({
      platform: 'linux',
      files: { '/tmp/libwidevinecdm.so': new Uint8Array([1, 2]) },
    });
    expect(await verifySignature(linuxDeps, '/tmp/libwidevinecdm.so')).toEqual({
      ok: true,
      signature: 'unsigned-platform',
    });
  });
});

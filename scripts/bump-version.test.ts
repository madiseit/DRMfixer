import { describe, expect, it } from 'vitest';
import { calculateNextVersion } from './bump-version.mjs';

describe('calculateNextVersion', () => {
  it('increments the patch version', () => {
    expect(calculateNextVersion('0.1.0', 'patch')).toBe('0.1.1');
  });

  it('increments minor and resets patch', () => {
    expect(calculateNextVersion('0.1.8', 'minor')).toBe('0.2.0');
  });

  it.each(['0.1', '0.1.0.2', '01.1.0', 'x.1.0'])('rejects malformed version %s', (version) => {
    expect(() => calculateNextVersion(version, 'patch')).toThrow(/Invalid version/);
  });

  it('rejects major increments with the owner-only explanation', () => {
    expect(() => calculateNextVersion('0.1.0', 'major')).toThrow(
      /first digit is changed only by the owner/,
    );
  });
});

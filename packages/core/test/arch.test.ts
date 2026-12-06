import { describe, expect, it } from 'vitest';
import { detectArch } from '../src/binary/arch';

function makePeHeader(machine: number, peOffset = 0x80): Uint8Array {
  const buf = new Uint8Array(peOffset + 0x20);
  const view = new DataView(buf.buffer);
  buf[0] = 0x4d; // M
  buf[1] = 0x5a; // Z
  view.setUint32(0x3c, peOffset, true);
  buf[peOffset] = 0x50; // P
  buf[peOffset + 1] = 0x45; // E
  buf[peOffset + 2] = 0x00;
  buf[peOffset + 3] = 0x00;
  view.setUint16(peOffset + 4, machine, true);
  return buf;
}

describe('detectArch (PE)', () => {
  it('detects x64, arm64, and x86', () => {
    expect(detectArch(makePeHeader(0x8664))).toBe('x64');
    expect(detectArch(makePeHeader(0xaa64))).toBe('arm64');
    expect(detectArch(makePeHeader(0x014c))).toBe('x86');
  });

  it('works with non-zero Uint8Array byteOffset', () => {
    const raw = makePeHeader(0x8664, 0x40);
    const padded = new Uint8Array(raw.length + 8);
    padded.set(raw, 8);
    expect(detectArch(padded.subarray(8))).toBe('x64');
  });

  it('returns null for invalid, truncated, or unknown binaries', () => {
    expect(detectArch(new Uint8Array(10))).toBeNull();

    const badMagic = makePeHeader(0x8664);
    badMagic[0] = 0x00;
    expect(detectArch(badMagic)).toBeNull();

    const badPeSig = makePeHeader(0x8664);
    badPeSig[0x80] = 0x4e;
    expect(detectArch(badPeSig)).toBeNull();

    const outOfBounds = makePeHeader(0x8664);
    new DataView(outOfBounds.buffer).setUint32(0x3c, 0xffff, true);
    expect(detectArch(outOfBounds)).toBeNull();

    expect(detectArch(makePeHeader(0x0200))).toBeNull();
  });
});

function makeMachO(cpuType: number, littleEndian = false): Uint8Array {
  const buf = new Uint8Array(8);
  const view = new DataView(buf.buffer);
  view.setUint32(0, littleEndian ? 0xcefaedfe : 0xfeedfacf, false);
  view.setInt32(4, cpuType, littleEndian);
  return buf;
}

function makeElf(machine: number, littleEndian = true): Uint8Array {
  const buf = new Uint8Array(20);
  buf.set([0x7f, 0x45, 0x4c, 0x46]);
  buf[5] = littleEndian ? 1 : 2;
  new DataView(buf.buffer).setUint16(18, machine, littleEndian);
  return buf;
}

describe('detectArch (Mach-O and ELF)', () => {
  it('detects Mach-O CPU types', () => {
    expect(detectArch(makeMachO(0x01000007))).toBe('x64');
    expect(detectArch(makeMachO(0x0100000c))).toBe('arm64');
  });

  it('detects ELF machine types', () => {
    expect(detectArch(makeElf(62))).toBe('x64');
    expect(detectArch(makeElf(183))).toBe('arm64');
    expect(detectArch(makeElf(3))).toBe('x86');
  });
});

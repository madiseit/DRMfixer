import type { Arch } from '../model';

const IMAGE_FILE_MACHINE_I386 = 0x014c;
const IMAGE_FILE_MACHINE_AMD64 = 0x8664;
const IMAGE_FILE_MACHINE_ARM64 = 0xaa64;

/**
 * Detects CPU architecture from a PE executable/DLL header.
 * Returns null if the buffer is not a valid PE binary or uses an unknown Machine type.
 */
export function detectArch(bytes: Uint8Array): Arch | null {
  const peArch = detectPeArch(bytes);
  if (peArch) return peArch;

  const machArch = detectMachOArch(bytes);
  if (machArch) return machArch;

  return detectElfArch(bytes);
}

function detectPeArch(bytes: Uint8Array): Arch | null {
  if (bytes.byteLength < 0x40) return null;
  if (bytes[0] !== 0x4d || bytes[1] !== 0x5a) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const peOffset = view.getUint32(0x3c, true);
  if (peOffset + 6 > bytes.byteLength) return null;
  if (
    bytes[peOffset] !== 0x50 ||
    bytes[peOffset + 1] !== 0x45 ||
    bytes[peOffset + 2] !== 0x00 ||
    bytes[peOffset + 3] !== 0x00
  ) {
    return null;
  }

  const machine = view.getUint16(peOffset + 4, true);
  if (machine === IMAGE_FILE_MACHINE_AMD64) return 'x64';
  if (machine === IMAGE_FILE_MACHINE_ARM64) return 'arm64';
  if (machine === IMAGE_FILE_MACHINE_I386) return 'x86';
  return null;
}

function detectMachOArch(bytes: Uint8Array): Arch | null {
  if (bytes.byteLength < 8) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const rawMagic = view.getUint32(0, false);
  const littleMagic =
    rawMagic === 0xcefaedfe ||
    rawMagic === 0xcffaedfe ||
    rawMagic === 0xbebafeca ||
    rawMagic === 0xbebfbfeb;
  const bigMagic =
    rawMagic === 0xfeedface ||
    rawMagic === 0xfeedfacf ||
    rawMagic === 0xcafebabe ||
    rawMagic === 0xcafebabf;
  if (!littleMagic && !bigMagic) return null;

  const littleEndian = littleMagic;
  const cpuType = view.getInt32(4, littleEndian);
  if (cpuType === 0x01000007) return 'x64';
  if (cpuType === 0x0100000c) return 'arm64';
  return null;
}

function detectElfArch(bytes: Uint8Array): Arch | null {
  if (bytes.byteLength < 20) return null;
  if (bytes[0] !== 0x7f || bytes[1] !== 0x45 || bytes[2] !== 0x4c || bytes[3] !== 0x46) {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const machine = view.getUint16(18, bytes[5] === 1);
  if (machine === 62) return 'x64';
  if (machine === 183) return 'arm64';
  if (machine === 3) return 'x86';
  return null;
}

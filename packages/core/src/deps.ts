import type { Arch } from './model';

export interface DirEntry {
  name: string;
  isDir: boolean;
}

export interface ExecResult {
  code: number;
  stdout: string;
  stderr: string;
}

export interface Deps {
  fs: {
    readFile(p: string): Promise<Uint8Array>;
    readText(p: string): Promise<string>;
    writeFile(p: string, data: Uint8Array | string): Promise<void>;
    exists(p: string): Promise<boolean>;
    /** Размер и время изменения файла. Нужны, чтобы не перечитывать большие файлы ради проверок. */
    stat?(p: string): Promise<{ size: number; mtimeMs: number } | null>;
    readDir(p: string): Promise<DirEntry[]>;
    mkdir(p: string): Promise<void>; // always recursive
    copyFile(src: string, dst: string): Promise<void>;
    rename(src: string, dst: string): Promise<void>;
    remove(p: string): Promise<void>; // recursive, no error if missing
  };
  exec(cmd: string, args: string[]): Promise<ExecResult>;
  env: {
    platform: 'windows' | 'macos' | 'linux';
    arch: Arch;
    get(name: string): string | undefined;
    homeDir: string;
    appDataDir: string;
  };
  now(): Date;
  log: {
    debug(m: string, o?: object): void;
    info(m: string, o?: object): void;
    warn(m: string, o?: object): void;
    error(m: string, o?: object): void;
  };
}

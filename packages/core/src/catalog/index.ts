import { z } from 'zod';
import { EngineSchema } from '../model';
import rawBrowsers from './browsers.json';

export const RoleHintSchema = z.enum(['donor', 'target', 'either']);
export type RoleHint = z.infer<typeof RoleHintSchema>;

export const VersionDirLayoutSchema = z.enum(['application', 'root', 'flat']);
export type VersionDirLayout = z.infer<typeof VersionDirLayoutSchema>;

export const WindowsBrowserSpecSchema = z.object({
  installDirs: z.array(z.string().min(1)).min(1),
  exe: z.string().min(1),
  userDataDirs: z.array(z.string().min(1)).min(1),
});

export const MacBrowserSpecSchema = z.object({
  /** Пути к .app (с ~ для домашней папки). */
  apps: z.array(z.string().min(1)).min(1),
  /** Имя исполняемого файла в Contents/MacOS. */
  exe: z.string().min(1),
  /** Имя фреймворка без .framework (внутри Contents/Frameworks). */
  framework: z.string().min(1),
  userDataDirs: z.array(z.string().min(1)).min(1),
});

export const LinuxBrowserSpecSchema = z.object({
  installDirs: z.array(z.string().min(1)).min(1),
  exe: z.string().min(1),
  userDataDirs: z.array(z.string().min(1)).min(1),
});

export const BrowserCatalogEntrySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  engine: EngineSchema,
  roleHint: RoleHintSchema,
  versionDirLayout: VersionDirLayoutSchema,
  processNames: z.array(z.string().min(1)).min(1),
  windows: WindowsBrowserSpecSchema.optional(),
  macos: MacBrowserSpecSchema.optional(),
  linux: LinuxBrowserSpecSchema.optional(),
});

export type BrowserCatalogEntry = z.infer<typeof BrowserCatalogEntrySchema>;

export const BrowserCatalogSchema = z.array(BrowserCatalogEntrySchema);

let cachedCatalog: BrowserCatalogEntry[] | null = null;

export function loadBrowserCatalog(): BrowserCatalogEntry[] {
  if (!cachedCatalog) {
    cachedCatalog = BrowserCatalogSchema.parse(rawBrowsers);
  }
  return cachedCatalog;
}

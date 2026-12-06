import https from 'node:https';

export type PlatformId = 'windows' | 'macos' | 'linux';

export interface ReleaseAssetInfo {
  available: boolean;
  downloadUrl: string;
  fileName?: string;
  sizeLabel?: string;
}

export interface ReleaseSummary {
  version: string;
  releaseUrl: string;
  fetchedFromApi: boolean;
  assets: Record<PlatformId, ReleaseAssetInfo>;
}

const REPO_OWNER = 'madiseit';
const REPO_NAME = 'DRMfixer';
export const RELEASES_LATEST_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}/releases/latest`;
export const GITHUB_REPO_URL = `https://github.com/${REPO_OWNER}/${REPO_NAME}`;
const API_LATEST_URL = `https://api.github.com/repos/${REPO_OWNER}/${REPO_NAME}/releases/latest`;

interface GitHubAsset {
  name?: string;
  size?: number;
  browser_download_url?: string;
}

interface GitHubReleaseResponse {
  tag_name?: string;
  html_url?: string;
  assets?: GitHubAsset[];
}

function formatMb(bytes: number | undefined): string | undefined {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes <= 0) {
    return undefined;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function findAssetByExtensions(
  assets: GitHubAsset[],
  extensions: string[],
  releaseUrl: string,
): ReleaseAssetInfo {
  for (const ext of extensions) {
    const lowerExt = ext.toLowerCase();
    const match = assets.find((asset) => {
      const name = asset.name?.toLowerCase() ?? '';
      return (
        name.endsWith(lowerExt) &&
        !name.endsWith('.sha256') &&
        !name.endsWith('.sig') &&
        typeof asset.browser_download_url === 'string'
      );
    });
    if (match && match.browser_download_url) {
      return {
        available: true,
        downloadUrl: match.browser_download_url,
        fileName: match.name,
        sizeLabel: formatMb(match.size),
      };
    }
  }

  return {
    available: false,
    downloadUrl: releaseUrl,
  };
}

function createFallbackRelease(): ReleaseSummary {
  return {
    version: '0.1.0',
    releaseUrl: RELEASES_LATEST_URL,
    fetchedFromApi: false,
    assets: {
      windows: { available: false, downloadUrl: RELEASES_LATEST_URL },
      macos: { available: false, downloadUrl: RELEASES_LATEST_URL },
      linux: { available: false, downloadUrl: RELEASES_LATEST_URL },
    },
  };
}

function fetchJsonNoKeepAlive(url: string, timeoutMs: number): Promise<GitHubReleaseResponse | null> {
  return new Promise((resolve) => {
    const req = https.get(
      url,
      {
        agent: false,
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'drmfixer-site-build',
          Connection: 'close',
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.resume();
          resolve(null);
          return;
        }
        const chunks: Buffer[] = [];
        res.on('data', (chunk: Buffer) => chunks.push(chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')) as GitHubReleaseResponse);
          } catch {
            resolve(null);
          }
        });
      },
    );
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(null);
    });
    req.on('error', () => resolve(null));
  });
}

let cachedPromise: Promise<ReleaseSummary> | null = null;

export function getLatestRelease(): Promise<ReleaseSummary> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    try {
      const data = await fetchJsonNoKeepAlive(API_LATEST_URL, 5000);
      if (!data) {
        return createFallbackRelease();
      }

      const releaseUrl = data.html_url || RELEASES_LATEST_URL;
      const rawTag = (data.tag_name || 'v0.1.0').trim();
      const version = rawTag.replace(/^v/i, '') || '0.1.0';
      const assets = Array.isArray(data.assets) ? data.assets : [];

      return {
        version,
        releaseUrl,
        fetchedFromApi: true,
        assets: {
          windows: findAssetByExtensions(assets, ['.exe', '.msi'], releaseUrl),
          macos: findAssetByExtensions(assets, ['.dmg'], releaseUrl),
          linux: findAssetByExtensions(assets, ['.AppImage'], releaseUrl),
        },
      };
    } catch {
      return createFallbackRelease();
    }
  })();

  return cachedPromise;
}

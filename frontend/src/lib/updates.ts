import appPackage from '../../package.json';

const GITHUB_API_BASE = 'https://api.github.com';
const GITHUB_REPOSITORY = 'vmDeshpande/ai-agent-automation';
const CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 10000;

const STORAGE_KEY_CHECK = 'update_check_result';
const STORAGE_KEY_DISMISSED = 'update_dismissed_tag';

export type UpdateStatus = 'unknown' | 'up-to-date' | 'update-available' | 'error';

export type UpdateInfo = {
  status: UpdateStatus;
  currentVersion: string;
  latestVersion: string | null;
  releaseUrl: string | null;
  releaseName: string | null;
  releaseBody: string | null;
  checkedAt: number;
  error: string | null;
};

const SEMVER_PATTERN =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export function compareSemver(a: string, b: string): number {
  const parsedA = parseSemver(a);
  const parsedB = parseSemver(b);

  if (!parsedA || !parsedB) return 0;

  for (let i = 0; i < parsedA.core.length; i++) {
    const aVal = parsedA.core[i];
    const bVal = parsedB.core[i];
    if (aVal > bVal) return 1;
    if (aVal < bVal) return -1;
  }

  if (!parsedA.prerelease && parsedB.prerelease) return 1;
  if (parsedA.prerelease && !parsedB.prerelease) return -1;

  if (parsedA.prerelease && parsedB.prerelease) {
    for (let i = 0; i < Math.max(parsedA.prerelease.length, parsedB.prerelease.length); i++) {
      const aIdentifier = parsedA.prerelease[i];
      const bIdentifier = parsedB.prerelease[i];
      if (aIdentifier === undefined) return -1;
      if (bIdentifier === undefined) return 1;
      if (aIdentifier === bIdentifier) continue;

      const aNumeric = /^\d+$/.test(aIdentifier);
      const bNumeric = /^\d+$/.test(bIdentifier);
      if (aNumeric && bNumeric) return Number(aIdentifier) > Number(bIdentifier) ? 1 : -1;
      if (aNumeric !== bNumeric) return aNumeric ? -1 : 1;
      return aIdentifier > bIdentifier ? 1 : -1;
    }
  }

  return 0;
}

function parseSemver(value: string): { core: number[]; prerelease: string[] | null } | null {
  const match = SEMVER_PATTERN.exec(value.trim());
  if (!match) return null;

  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4] ? match[4].split('.') : null,
  };
}

export function isValidSemver(value: string): boolean {
  return parseSemver(value) !== null;
}

export function isExpectedReleaseUrl(value: string): boolean {
  try {
    const validatedUrl = new URL(value);
    const repositoryPath = `/${GITHUB_REPOSITORY}/releases`;

    return (
      validatedUrl.protocol === 'https:' &&
      validatedUrl.hostname === 'github.com' &&
      validatedUrl.port === '' &&
      validatedUrl.username === '' &&
      validatedUrl.password === '' &&
      (validatedUrl.pathname === repositoryPath ||
        validatedUrl.pathname.startsWith(`${repositoryPath}/`))
    );
  } catch {
    return false;
  }
}

export function getCurrentVersion(): string {
  return typeof appPackage.version === 'string' ? appPackage.version : 'unknown';
}

export async function fetchLatestRelease(): Promise<{
  tagName: string;
  name: string;
  body: string;
  htmlUrl: string;
} | null> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  try {
    const res = await fetch(`${GITHUB_API_BASE}/repos/${GITHUB_REPOSITORY}/releases/latest`, {
      headers: { Accept: 'application/vnd.github.v3+json' },
      signal: controller.signal,
    });

    if (!res.ok) {
      return null;
    }

    const data: unknown = await res.json();

    if (!data || typeof data !== 'object') {
      return null;
    }

    const releaseData = data as Record<string, unknown>;
    const tagName = releaseData.tag_name;
    const htmlUrl = releaseData.html_url;

    if (
      typeof tagName !== 'string' ||
      !isValidSemver(tagName) ||
      typeof htmlUrl !== 'string' ||
      !isExpectedReleaseUrl(htmlUrl) ||
      releaseData.prerelease === true ||
      releaseData.draft === true
    ) {
      return null;
    }

    return {
      tagName,
      name: typeof releaseData.name === 'string' ? releaseData.name : tagName,
      body: typeof releaseData.body === 'string' ? releaseData.body : '',
      htmlUrl,
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timeoutId);
  }
}

export async function checkForUpdates(force = false): Promise<UpdateInfo> {
  const currentVersion = await getCurrentVersion();

  const cached = getCachedResult();
  const isFresh = cached && Date.now() - cached.checkedAt < CHECK_INTERVAL_MS;

  if (!force && isFresh && cached) {
    return cached;
  }

  if (currentVersion === 'unknown') {
    const result: UpdateInfo = {
      status: 'unknown',
      currentVersion,
      latestVersion: null,
      releaseUrl: null,
      releaseName: null,
      releaseBody: null,
      checkedAt: Date.now(),
      error: null,
    };
    setCachedResult(result);
    return result;
  }

  const release = await fetchLatestRelease();

  if (!release) {
    const result: UpdateInfo = {
      status: 'error',
      currentVersion,
      latestVersion: null,
      releaseUrl: null,
      releaseName: null,
      releaseBody: null,
      checkedAt: Date.now(),
      error: 'Unable to check for updates',
    };
    setCachedResult(result);
    return result;
  }

  const latestVersion = release.tagName.replace(/^v/, '');
  if (!parseSemver(latestVersion) || !parseSemver(currentVersion)) {
    const result: UpdateInfo = {
      status: 'error',
      currentVersion,
      latestVersion: null,
      releaseUrl: null,
      releaseName: null,
      releaseBody: null,
      checkedAt: Date.now(),
      error: 'Invalid release version',
    };
    setCachedResult(result);
    return result;
  }

  const alreadyDismissed = getDismissedTag() === latestVersion;
  const isNewer = compareSemver(latestVersion, currentVersion) > 0;

  if (isNewer && !alreadyDismissed) {
    const result: UpdateInfo = {
      status: 'update-available',
      currentVersion,
      latestVersion,
      releaseUrl: release.htmlUrl,
      releaseName: release.name,
      releaseBody: release.body,
      checkedAt: Date.now(),
      error: null,
    };
    setCachedResult(result);
    return result;
  }

  const result: UpdateInfo = {
    status: 'up-to-date',
    currentVersion,
    latestVersion,
    releaseUrl: release.htmlUrl,
    releaseName: release.name,
    releaseBody: release.body,
    checkedAt: Date.now(),
    error: null,
  };
  setCachedResult(result);
  return result;
}

export function getCachedResult(): UpdateInfo | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHECK);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UpdateInfo;
    if (!parsed.checkedAt || !parsed.status) return null;
    if (parsed.releaseUrl !== null && !isExpectedReleaseUrl(parsed.releaseUrl)) return null;
    if (parsed.status === 'update-available' && !parsed.releaseUrl) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function dismissUpdate(tagName: string): void {
  try {
    localStorage.setItem(STORAGE_KEY_DISMISSED, tagName.replace(/^v/, ''));
  } catch {
    return;
  }
  const cached = getCachedResult();
  if (cached) {
    const updated: UpdateInfo = { ...cached, status: 'up-to-date' };
    setCachedResult(updated);
  }
}

function getDismissedTag(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY_DISMISSED);
  } catch {
    return null;
  }
}

function setCachedResult(result: UpdateInfo): void {
  try {
    localStorage.setItem(STORAGE_KEY_CHECK, JSON.stringify(result));
  } catch {
    // localStorage may be unavailable (private mode, storage full)
  }
}

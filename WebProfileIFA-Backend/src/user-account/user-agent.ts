/** Turns a raw User-Agent into the short label shown on the sessions screen. */
export function describeUserAgent(userAgent: string | null | undefined): {
  browser: string;
  os: string;
  device: 'mobile' | 'desktop';
} {
  const ua = userAgent ?? '';

  // Order matters: Edge/Opera UAs also contain "Chrome", Chrome's contains "Safari".
  const browser = /Edg(e|A|iOS)?\//.test(ua)
    ? 'Edge'
    : /OPR\/|Opera/.test(ua)
      ? 'Opera'
      : /Firefox\/|FxiOS\//.test(ua)
        ? 'Firefox'
        : /Chrome\/|CriOS\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Browser';

  const os = /Windows/.test(ua)
    ? 'Windows'
    : /Android/.test(ua)
      ? 'Android'
      : /iPhone|iPad|iPod/.test(ua)
        ? 'iOS'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'macOS'
          : /CrOS/.test(ua)
            ? 'ChromeOS'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Perangkat tidak dikenal';

  const device = /Mobi|Android|iPhone|iPod/.test(ua) ? 'mobile' : 'desktop';
  return { browser, os, device };
}

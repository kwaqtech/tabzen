const IPV4_PATTERN = /^(?:\d{1,3}\.){3}\d{1,3}$/;

export function getRootDomain(value: string): string | null {
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol)) return null;

    const hostname = url.hostname.toLowerCase().replace(/^www\./, '').replace(/\.$/, '');
    if (!hostname) return null;
    if (hostname.includes(':') || IPV4_PATTERN.test(hostname) || !hostname.includes('.')) {
      return hostname;
    }

    // ponytail: keeps last two labels; add Public Suffix List when compound suffix grouping matters.
    return hostname.split('.').slice(-2).join('.');
  } catch {
    return null;
  }
}

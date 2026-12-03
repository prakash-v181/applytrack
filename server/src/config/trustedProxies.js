import { isIP } from 'node:net';

const minimumIpv4Prefix = 24;
const minimumIpv6Prefix = 64;

export function parseTrustedProxyCidrs(value = process.env.TRUSTED_PROXY_CIDRS) {
  if (typeof value !== 'string' || value.trim() === '') return false;

  const entries = value.split(',').map((entry) => entry.trim());
  if (entries.some((entry) => entry.length === 0)) {
    throw new Error('TRUSTED_PROXY_CIDRS must contain comma-separated IP addresses or CIDRs.');
  }

  for (const entry of entries) {
    const [address, prefix, ...extra] = entry.split('/');
    const version = isIP(address);
    const maxPrefix = version === 4 ? 32 : version === 6 ? 128 : -1;
    const minimumPrefix = version === 4 ? minimumIpv4Prefix : version === 6 ? minimumIpv6Prefix : -1;
    const prefixNumber = prefix === undefined ? maxPrefix : Number(prefix);
    if (
      version === 0
      || extra.length > 0
      || !Number.isInteger(prefixNumber)
      || prefixNumber < minimumPrefix
      || prefixNumber > maxPrefix
    ) {
      throw new Error('TRUSTED_PROXY_CIDRS must use exact IP addresses or IPv4 /24-or-narrower and IPv6 /64-or-narrower CIDRs.');
    }
  }

  return entries;
}

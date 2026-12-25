import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';

const blocked4 = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked4.addSubnet(net, bits, 'ipv4');
blocked4.addAddress('168.63.129.16', 'ipv4'); // Azure platform endpoint

// IPv6 is allow-listed to global unicast, minus tunnelling and documentation ranges.
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const blocked6 = new BlockList();
for (const [net, bits] of [['2001::', 23], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20]] as const) blocked6.addSubnet(net, bits, 'ipv6');

export function isPublicIp(ip: string) {
  const family = isIP(ip);
  if (family === 4) return !blocked4.check(ip, 'ipv4');
  if (family === 6) return global6.check(ip, 'ipv6') && !blocked6.check(ip, 'ipv6');
  return false;
}

export class AppError extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

export type Resolver = (host: string) => Promise<{ address: string; family: number }[]>;
const dnsResolve: Resolver = (host) => lookup(host, { all: true });

/** Returns the address the request must be pinned to, which prevents DNS rebinding. */
export async function resolvePublic(url: URL, resolve: Resolver = dnsResolve) {
  if (url.protocol !== 'https:') throw new AppError('Endpoint must use https://');
  if (url.username || url.password) throw new AppError('Endpoint must not contain a username or password.');
  const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (host === 'localhost' || /\.(localhost|local|internal|lan|home\.arpa)$/.test(host)) throw new AppError('Local and internal endpoints are not allowed.');
  const addresses = isIP(host) ? [{ address: host, family: isIP(host) }] : await resolve(host).catch(() => { throw new AppError('The endpoint host name could not be resolved.'); });
  if (!addresses.length || !addresses.every((a) => isPublicIp(a.address))) throw new AppError('Private, local and metadata network addresses are not allowed.');
  return addresses[0];
}

export function redact(text: string, key: string) {
  let out = key ? text.split(key).join('[redacted]') : text;
  out = out.replace(/(sk-[\w-]{6,}|AIza[\w-]{10,}|Bearer\s+\S+)/g, '[redacted]');
  return out.slice(0, 300);
}

/*!
 * Vorqul DS BOT
 * Author:  Yamiru
 * Email:   soulstrikedevs@gmail.com
 * Project: https://vorqul.com
 * Repo:    https://github.com/Yamiru/Vorqul-DS-BOT
 *
 * Copyright (c) Yamiru.com All rights reserved.
 * Proprietary software. Reading and running this file is permitted only as
 * stated in LICENSE. Copying, modification, and redistribution are prohibited.
 * Keep this header and LICENSE intact.
 */

import dns from 'dns/promises';
import dnsCb from 'dns';
import net from 'net';
import https from 'https';

// BlockList also matches IPv4-mapped IPv6 (::ffff:7f00:1) against the IPv4 ranges.
const blocked = new net.BlockList();
for (const cidr of [
  '0.0.0.0/8',
  '10.0.0.0/8',
  '100.64.0.0/10',
  '127.0.0.0/8',
  '169.254.0.0/16',
  '172.16.0.0/12',
  '192.0.0.0/24',
  '192.168.0.0/16',
  '198.18.0.0/15',
  '224.0.0.0/3'
]) {
  const [addr, prefix] = cidr.split('/');
  blocked.addSubnet(addr, Number(prefix), 'ipv4');
}
blocked.addAddress('::', 'ipv6');
blocked.addAddress('::1', 'ipv6');
for (const [addr, prefix] of [
  ['fc00::', 7],
  ['fe80::', 10],
  ['fec0::', 10],
  ['ff00::', 8],
  ['64:ff9b::', 96],
  ['2002::', 16]
] as const) {
  blocked.addSubnet(addr, prefix, 'ipv6');
}

export function isPrivateAddress(ip: string): boolean {
  const v = net.isIP(ip);
  return v === 0 || blocked.check(ip, v === 4 ? 'ipv4' : 'ipv6');
}

export function isBlockedHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (!h) return true;
  if (net.isIP(h)) return isPrivateAddress(h);
  return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal');
}

export function publicLookup(hostname: string, options: any, callback: (...args: any[]) => void): void {
  const opts = typeof options === 'function' ? {} : options || {};
  const cb = typeof options === 'function' ? options : callback;
  dnsCb.lookup(hostname, { ...opts, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const list = addrs as unknown as { address: string; family: number }[];
    if (list.length === 0 || list.some((a) => isPrivateAddress(a.address))) {
      return cb(new Error('URL points to a non-public host'));
    }
    if (opts.all) return cb(null, list);
    cb(null, list[0].address, list[0].family);
  });
}

export async function assertPublicUrl(raw: string, opts: { httpsOnly?: boolean } = {}): Promise<URL> {
  let url: URL;
  try {
    url = new URL(String(raw));
  } catch {
    throw new Error('Invalid URL');
  }
  const okProtocol = url.protocol === 'https:' || (!opts.httpsOnly && url.protocol === 'http:');
  if (!okProtocol) throw new Error(opts.httpsOnly ? 'URL must use https' : 'URL must use http(s)');
  if (url.username || url.password) throw new Error('URL must not contain credentials');
  if (isBlockedHost(url.hostname)) throw new Error('URL points to a non-public host');

  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!net.isIP(host)) {
    const addrs = await dns.lookup(host, { all: true });
    if (addrs.length === 0 || addrs.some((a) => isPrivateAddress(a.address))) {
      throw new Error('URL points to a non-public host');
    }
  }
  return url;
}

/** POST JSON to an https URL; DNS is resolved and checked at connect time, so rebinding cannot reach a private address. No redirects. */
export function safePostJson(
  target: URL,
  headers: Record<string, string>,
  body: string,
  timeoutMs = 5000
): Promise<{ ok: boolean; status: number }> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      target,
      { method: 'POST', headers: { ...headers, 'Content-Length': String(Buffer.byteLength(body)) }, lookup: publicLookup as any, timeout: timeoutMs },
      (res) => {
        res.resume();
        const status = res.statusCode || 0;
        resolve({ ok: status >= 200 && status < 300, status });
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end(body);
  });
}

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

const buckets = new Map<string, { count: number; reset: number }>();
const MAX_BUCKETS = 20000;
let lastSweep = 0;

function sweep(now: number): void {
  if (now - lastSweep < 60_000 && buckets.size < MAX_BUCKETS) return;
  lastSweep = now;
  for (const [key, bucket] of buckets) {
    if (now > bucket.reset) buckets.delete(key);
  }
  // Still full of live buckets: drop the oldest ones instead of resetting everybody's counters.
  if (buckets.size >= MAX_BUCKETS) {
    let drop = Math.ceil(MAX_BUCKETS / 10);
    for (const key of buckets.keys()) {
      if (drop-- <= 0) break;
      buckets.delete(key);
    }
  }
}

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  sweep(now);
  const b = buckets.get(key);
  if (!b || now > b.reset) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    return true;
  }
  if (b.count >= limit) return false;
  b.count++;
  return true;
}

export function clientIp(req: Request): string {
  // Without a proxy the client picks X-Forwarded-For itself, so only an explicit TRUST_PROXY=true reads it.
  if ((process.env.TRUST_PROXY || '').trim().toLowerCase() !== 'true') return 'unknown';
  const xff = (req.headers.get('x-forwarded-for') || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const real = (req.headers.get('x-real-ip') || '').trim();
  return xff[xff.length - 1] || real || 'unknown';
}

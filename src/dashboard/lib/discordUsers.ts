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

const TTL_MS = 10 * 60_000;
const MAX_ENTRIES = 2000;
const cache = new Map<string, { name: string; expires: number }>();

async function lookup(id: string, token: string): Promise<string> {
  try {
    const res = await fetch(`https://discord.com/api/v10/users/${id}`, {
      headers: { Authorization: `Bot ${token}` },
      signal: AbortSignal.timeout(4000)
    });
    if (!res.ok) return 'Unknown member';
    const user: any = await res.json();
    return String(user.global_name || user.username || 'Unknown member').slice(0, 64);
  } catch {
    return 'Unknown member';
  }
}

export async function memberNames(ids: string[]): Promise<Record<string, string>> {
  const token = process.env.DISCORD_TOKEN || '';
  const now = Date.now();
  const out: Record<string, string> = {};

  await Promise.all(ids.filter((id) => /^\d{5,25}$/.test(id)).map(async (id) => {
    const hit = cache.get(id);
    if (hit && hit.expires > now) {
      out[id] = hit.name;
      return;
    }
    const name = token ? await lookup(id, token) : 'Unknown member';
    if (cache.size >= MAX_ENTRIES) cache.clear();
    // A failed lookup is retried soon: caching "Unknown member" for 10 minutes would hide a name after one hiccup.
    cache.set(id, { name, expires: now + (name === 'Unknown member' ? 60_000 : TTL_MS) });
    out[id] = name;
  }));

  return out;
}

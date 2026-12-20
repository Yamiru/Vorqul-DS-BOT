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

export interface DiscordUserGuild {
  id: string;
  owner: boolean;
  permissions: string;
  [key: string]: unknown;
}

const userGuildCache = new Map<string, { guilds: DiscordUserGuild[]; ts: number }>();
const userInflight = new Map<string, Promise<DiscordUserGuild[]>>();
const USER_CACHE_MS = 60_000;
const MAX_CACHED_TOKENS = 5000;

function pruneUserCache(now: number): void {
  for (const [token, entry] of userGuildCache) {
    if (now - entry.ts >= USER_CACHE_MS) userGuildCache.delete(token);
  }
  if (userGuildCache.size >= MAX_CACHED_TOKENS) userGuildCache.clear();
}

export async function fetchUserGuilds(accessToken: string, refresh = false): Promise<DiscordUserGuild[]> {
  const now = Date.now();
  pruneUserCache(now);

  const cached = userGuildCache.get(accessToken);
  if (!refresh && cached && now - cached.ts < USER_CACHE_MS) return cached.guilds;

  const running = userInflight.get(accessToken);
  if (running) return running;

  const p = (async (): Promise<DiscordUserGuild[]> => {
    try {
      const res = await fetch('https://discord.com/api/v10/users/@me/guilds', {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10_000)
      });
      if (!res.ok) {
        console.warn(`[discordGuildCache] /users/@me/guilds (user) -> HTTP ${res.status}`);
        if (res.status === 401 || res.status === 403) {
          userGuildCache.delete(accessToken);
          return [];
        }
        if (cached) return cached.guilds;
        return [];
      }
      const guilds = (await res.json()) as DiscordUserGuild[];
      userGuildCache.set(accessToken, { guilds, ts: Date.now() });
      return guilds;
    } catch (err) {
      console.warn('[discordGuildCache] fetch user guilds failed:', err);
      if (cached) return cached.guilds;
      return [];
    } finally {
      userInflight.delete(accessToken);
    }
  })();

  userInflight.set(accessToken, p);
  return p;
}

const BOT_CACHE_MS = 5 * 60_000;
const BOT_RETRY_MS = 30_000;
let botGuildsCache: { guilds: DiscordUserGuild[]; expires: number } | null = null;
let botInflight: Promise<DiscordUserGuild[]> | null = null;

export async function fetchBotGuilds(refresh = false): Promise<DiscordUserGuild[]> {
  const now = Date.now();
  if (!refresh && botGuildsCache && now < botGuildsCache.expires) return botGuildsCache.guilds;
  if (botInflight) return botInflight;

  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) return botGuildsCache?.guilds ?? [];

  botInflight = (async (): Promise<DiscordUserGuild[]> => {
    try {
      // Discord returns at most 200 guilds a page: without paging, guilds past the first 200 would never show up.
      const guilds: DiscordUserGuild[] = [];
      let failed: number | null = null;
      for (let page = 0; page < 50; page++) {
        const after = guilds.length ? `&after=${guilds[guilds.length - 1].id}` : '';
        const res = await fetch(`https://discord.com/api/v10/users/@me/guilds?limit=200${after}`, {
          headers: { Authorization: `Bot ${botToken}` },
          signal: AbortSignal.timeout(10_000)
        });
        if (!res.ok) { failed = res.status; break; }
        const batch = (await res.json()) as DiscordUserGuild[];
        if (!Array.isArray(batch)) { failed = 0; break; }
        guilds.push(...batch);
        if (batch.length < 200) break;
      }
      if (failed !== null) {
        console.warn(`[discordGuildCache] /users/@me/guilds (bot) -> HTTP ${failed}`);
        if (botGuildsCache) return botGuildsCache.guilds;
        botGuildsCache = { guilds: [], expires: now + BOT_RETRY_MS };
        return [];
      }
      botGuildsCache = { guilds, expires: Date.now() + BOT_CACHE_MS };
      return guilds;
    } catch (err) {
      console.warn('[discordGuildCache] fetch bot guilds failed:', err);
      if (botGuildsCache) return botGuildsCache.guilds;
      botGuildsCache = { guilds: [], expires: now + BOT_RETRY_MS };
      return [];
    } finally {
      botInflight = null;
    }
  })();

  return botInflight;
}

export async function fetchBotGuildIds(refresh = false): Promise<Set<string>> {
  return new Set((await fetchBotGuilds(refresh)).map((g) => g.id));
}

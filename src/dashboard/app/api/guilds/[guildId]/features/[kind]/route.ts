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

import { NextRequest, NextResponse } from 'next/server';
import { requireGuildManager, sameOrigin, verifyChannelInGuild } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { readGuildRows, replaceGuildRows } from '@/lib/featureStore';

const KINDS = ['joinguard', 'qotd', 'persist', 'levelroles', 'forum'] as const;
type Kind = (typeof KINDS)[number];
const ID = /^\d{5,25}$/;
const int = (v: unknown, min: number, max: number, fallback: number) => {
  const n = Math.trunc(Number(v));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : fallback;
};

async function load(kind: Kind, guildId: string) {
  if (kind === 'joinguard') {
    const r = (await readGuildRows('join_guard_configs', guildId))[0] || {};
    return {
      enabled: Boolean(r.enabled),
      log_channel_id: r.log_channel_id || '',
      min_age_days: Number(r.min_age_days ?? 7),
      require_avatar: Boolean(r.require_avatar)
    };
  }
  if (kind === 'qotd') {
    const r = (await readGuildRows('qotd_configs', guildId))[0] || {};
    return {
      enabled: Boolean(r.enabled),
      channel_id: r.channel_id || '',
      hour: Number(r.hour ?? 12),
      create_thread: r.create_thread === undefined ? true : Boolean(r.create_thread)
    };
  }
  if (kind === 'persist') {
    const r = (await readGuildRows('feature_toggles', guildId)).find((x) => x.feature === 'rolePersist');
    return { enabled: Boolean(r?.enabled) };
  }
  if (kind === 'forum') {
    const rows = await readGuildRows('forum_rules', guildId);
    return {
      rules: rows.map((r) => {
        let tags: any = r.auto_tags;
        if (typeof tags === 'string') {
          try { tags = JSON.parse(tags); } catch { tags = {}; }
        }
        return {
          channel_id: String(r.channel_id),
          stale_days: Number(r.stale_days) || 0,
          tags: Object.entries(tags && typeof tags === 'object' ? tags : {}).map(([keyword, tag]) => ({ keyword, tag: String(tag) })),
        };
      }),
    };
  }
  const rows = await readGuildRows('level_roles', guildId);
  return {
    roles: rows
      .map((r) => ({ level: Number(r.level), role_id: String(r.role_id), remove_previous: Boolean(r.remove_previous) }))
      .sort((a, b) => a.level - b.level)
  };
}

export async function GET(_req: NextRequest, props: { params: Promise<{ guildId: string; kind: string }> }) {
  const { guildId, kind } = await props.params;
  if (!KINDS.includes(kind as Kind)) return NextResponse.json({ error: 'unknown' }, { status: 404 });
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;
  try {
    return NextResponse.json(await load(kind as Kind, guildId));
  } catch (error) {
    console.error(`features/${kind} read failed:`, error);
    return NextResponse.json({ error: 'Could not read the data.' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, props: { params: Promise<{ guildId: string; kind: string }> }) {
  const { guildId, kind } = await props.params;
  if (!KINDS.includes(kind as Kind)) return NextResponse.json({ error: 'unknown' }, { status: 404 });
  if (!sameOrigin(request)) return NextResponse.json({ error: 'cross_origin' }, { status: 403 });
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;
  if (!rateLimit(`write:${clientIp(request)}`, 30, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  try {
    const body = (await request.json()) || {};
    const token = process.env.DISCORD_TOKEN;
    const channelOk = async (id: string) => {
      if (!id) return true;
      if (!token || !ID.test(id)) return false;
      return verifyChannelInGuild(guildId, id, token);
    };

    if (kind === 'joinguard') {
      const log = String(body.log_channel_id || '');
      if (!(await channelOk(log)))
        return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
      if (body.enabled && !log) return NextResponse.json({ error: 'Pick a log channel first.' }, { status: 400 });
      await replaceGuildRows('join_guard_configs', guildId, [
        {
          enabled: Boolean(body.enabled),
          log_channel_id: log || null,
          min_age_days: int(body.min_age_days, 0, 365, 7),
          require_avatar: Boolean(body.require_avatar)
        }
      ]);
    } else if (kind === 'qotd') {
      const channel = String(body.channel_id || '');
      if (!(await channelOk(channel)))
        return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
      if (body.enabled && !channel) return NextResponse.json({ error: 'Pick a channel first.' }, { status: 400 });
      const old = (await readGuildRows('qotd_configs', guildId))[0] || {};
      await replaceGuildRows('qotd_configs', guildId, [
        {
          channel_id: channel || old.channel_id || '',
          enabled: Boolean(body.enabled),
          hour: int(body.hour, 0, 23, 12),
          create_thread: Boolean(body.create_thread)
        }
      ]);
    } else if (kind === 'persist') {
      await replaceGuildRows(
        'feature_toggles',
        guildId,
        [
          {
            feature: 'rolePersist',
            enabled: body.enabled ? 1 : 0,
            updated_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
          }
        ],
        { feature: 'rolePersist' }
      );
    } else if (kind === 'forum') {
      const seenChannels = new Set<string>();
      const rules = (Array.isArray(body.rules) ? body.rules : []).slice(0, 25).filter((r: any) => {
        const id = String(r?.channel_id || '');
        return ID.test(id) && !seenChannels.has(id) && seenChannels.add(id);
      });
      for (const r of rules) {
        if (!(await channelOk(String(r.channel_id)))) return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
      }
      await replaceGuildRows('forum_rules', guildId, rules.map((r: any) => {
        const auto_tags: Record<string, string> = {};
        for (const t of (Array.isArray(r.tags) ? r.tags : []).slice(0, 25)) {
          const keyword = String(t?.keyword || '').trim().toLowerCase().slice(0, 50);
          const tag = String(t?.tag || '').trim().slice(0, 50);
          if (keyword && tag) auto_tags[keyword] = tag;
        }
        return { channel_id: String(r.channel_id), auto_tags, stale_days: int(r.stale_days, 0, 365, 0) };
      }));
    } else {
      const seen = new Set<number>();
      const rows = (Array.isArray(body.roles) ? body.roles : [])
        .map((r: any) => ({
          level: int(r?.level, 1, 1000, 0),
          role_id: String(r?.role_id || ''),
          remove_previous: Boolean(r?.remove_previous)
        }))
        .filter((r: any) => r.level > 0 && ID.test(r.role_id) && !seen.has(r.level) && seen.add(r.level))
        .slice(0, 50);
      await replaceGuildRows('level_roles', guildId, rows);
    }

    return NextResponse.json(await load(kind as Kind, guildId));
  } catch (error) {
    console.error(`features/${kind} save failed:`, error);
    return NextResponse.json({ error: 'Could not save.' }, { status: 500 });
  }
}

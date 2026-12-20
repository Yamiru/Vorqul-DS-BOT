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
import { requireGuildAdmin, sameOrigin } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const SNOWFLAKE = /^\d{15,25}$/;
const MAX_BATCH = 50;

function parseUserIds(raw: unknown): string[] {
  const tokens = Array.isArray(raw)
    ? raw.map(String)
    : typeof raw === 'string'
      ? raw.split(/[\s,;]+/)
      : [];
  const unique = new Set<string>();
  for (const t of tokens) {
    const id = t.trim().replace(/^<@!?(\d+)>$/, '$1');
    if (SNOWFLAKE.test(id)) unique.add(id);
    if (unique.size >= MAX_BATCH) break;
  }
  return [...unique];
}

function highestRolePos(roleIds: string[], rolePos: Map<string, number>): number {
  let max = 0;
  for (const id of roleIds) {
    const pos = rolePos.get(id) ?? 0;
    if (pos > max) max = pos;
  }
  return max;
}

async function discordJson(url: string, botToken: string): Promise<any | null> {
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bot ${botToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

/** A member lookup that tells "not on the server" (404) apart from "could not check". */
async function discordMember(url: string, botToken: string): Promise<{ state: 'member'; data: any } | { state: 'absent' } | { state: 'error' }> {
  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bot ${botToken}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return { state: 'absent' };
    if (!res.ok) return { state: 'error' };
    return { state: 'member', data: await res.json() };
  } catch {
    return { state: 'error' };
  }
}

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  if (!sameOrigin(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  const auth = await requireGuildAdmin(guildId);
  if (!auth.ok) return auth.response!;

  if (!rateLimit(`mass-mod:${guildId}:${clientIp(request)}`, 5, 60_000)) {
    return NextResponse.json({ error: 'Too many requests. Please wait a minute.' }, { status: 429 });
  }

  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) {
    return NextResponse.json({ error: 'DISCORD_TOKEN is not configured.' }, { status: 500 });
  }

  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const action = body?.action === 'kick' ? 'kick' : body?.action === 'ban' ? 'ban' : null;
  if (!action) {
    return NextResponse.json({ error: 'Action must be "ban" or "kick".' }, { status: 400 });
  }

  const selfId = String(auth.session?.user?.id || '');
  const botId = String(process.env.DISCORD_CLIENT_ID || '');
  const ids = parseUserIds(body?.userIds).filter((id) => id !== selfId && id !== botId);
  if (ids.length === 0) {
    return NextResponse.json({ error: 'Provide at least one valid Discord user ID (max 50).' }, { status: 400 });
  }

  const [guildInfo, rolesData, actorMember, botMember] = await Promise.all([
    discordJson(`https://discord.com/api/v10/guilds/${guildId}`, botToken),
    discordJson(`https://discord.com/api/v10/guilds/${guildId}/roles`, botToken),
    selfId ? discordJson(`https://discord.com/api/v10/guilds/${guildId}/members/${selfId}`, botToken) : Promise.resolve(null),
    botId ? discordJson(`https://discord.com/api/v10/guilds/${guildId}/members/${botId}`, botToken) : Promise.resolve(null),
  ]);

  if (!guildInfo || !Array.isArray(rolesData)) {
    return NextResponse.json({ error: 'Could not verify guild role hierarchy.' }, { status: 502 });
  }

  const ownerId = String(guildInfo.owner_id || '');
  const isOwner = selfId !== '' && selfId === ownerId;
  const rolePos = new Map<string, number>();
  for (const r of rolesData) {
    if (r?.id) rolePos.set(String(r.id), Number(r.position) || 0);
  }
  const actorMax = isOwner
    ? Number.MAX_SAFE_INTEGER
    : highestRolePos(Array.isArray(actorMember?.roles) ? actorMember.roles.map(String) : [], rolePos);
  const botMax = botMember && Array.isArray(botMember.roles)
    ? highestRolePos(botMember.roles.map(String), rolePos)
    : Number.MAX_SAFE_INTEGER;

  const reason = String(body?.reason || `Mass ${action} via Dashboard`).trim().slice(0, 400);
  const deleteDays = Math.min(7, Math.max(0, parseInt(String(body?.deleteMessageDays ?? 0), 10) || 0));

  let succeeded = 0;
  const failed: { id: string; error: string }[] = [];

  for (const uid of ids) {
    if (uid === ownerId) {
      failed.push({ id: uid, error: 'Cannot target the server owner' });
      continue;
    }

    const lookup = await discordMember(`https://discord.com/api/v10/guilds/${guildId}/members/${uid}`, botToken);
    if (lookup.state === 'error') {
      // Failing open here would skip the hierarchy check for a member who may outrank the actor.
      failed.push({ id: uid, error: 'Could not check the role hierarchy, try again' });
      continue;
    }
    const targetMember = lookup.state === 'member' ? lookup.data : null;
    if (targetMember && Array.isArray(targetMember.roles)) {
      const targetMax = highestRolePos(targetMember.roles.map(String), rolePos);
      if (!isOwner && targetMax >= actorMax) {
        failed.push({ id: uid, error: 'Target has equal or higher role than you' });
        continue;
      }
      if (targetMax >= botMax) {
        failed.push({ id: uid, error: 'Target has equal or higher role than the bot' });
        continue;
      }
    }

    try {
      const url =
        action === 'ban'
          ? `https://discord.com/api/v10/guilds/${guildId}/bans/${uid}`
          : `https://discord.com/api/v10/guilds/${guildId}/members/${uid}`;
      let res: Response | null = null;
      for (let attempt = 0; attempt < 3; attempt++) {
        res = await fetch(url, {
          method: action === 'ban' ? 'PUT' : 'DELETE',
          headers: {
            Authorization: `Bot ${botToken}`,
            'Content-Type': 'application/json',
            'X-Audit-Log-Reason': encodeURIComponent(reason),
          },
          ...(action === 'ban' ? { body: JSON.stringify({ delete_message_seconds: deleteDays * 86400 }) } : {}),
          signal: AbortSignal.timeout(15_000),
        });
        if (res.status === 429 && attempt < 2) {
          const retryHeader = Number(res.headers.get('retry-after'));
          const waitMs = Number.isFinite(retryHeader) && retryHeader > 0 ? Math.min(10_000, retryHeader * 1000) : 1500;
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }
        break;
      }
      if (res && (res.ok || res.status === 204)) {
        succeeded++;
      } else {
        const errData: any = res ? await res.json().catch(() => ({})) : {};
        failed.push({ id: uid, error: errData?.message || `HTTP ${res?.status ?? 500}` });
      }
    } catch (err: any) {
      failed.push({ id: uid, error: err?.message || 'Request failed' });
    }
  }

  logAudit(
    guildId,
    auth.session?.user?.name || selfId || 'dashboard',
    `mass_${action}`,
    `${action} ${succeeded}/${ids.length} user(s): ${reason}`
  );

  return NextResponse.json({
    ok: true,
    action,
    total: ids.length,
    succeeded,
    failed,
  });
}

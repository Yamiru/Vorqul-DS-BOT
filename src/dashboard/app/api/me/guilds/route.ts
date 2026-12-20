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
import { translate, DEFAULT_LANGUAGE } from '@/lib/i18n';

function msg(key: string): string {
  return translate(key, DEFAULT_LANGUAGE);
}
import { getAppSession } from '@/lib/auth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { getDashboardSettings } from '@/lib/guildSettings';
import { fetchUserGuilds, fetchBotGuildIds } from '@/lib/discordGuildCache';
import { cleanRules } from '@shared/panelAccess';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const ADMINISTRATOR = BigInt(0x8);
const MANAGE_GUILD = BigInt(0x20);

export async function GET(request: NextRequest) {
  const session: any = await getAppSession();

  if (!session) {
    return NextResponse.json(
      { error: 'unauthenticated', message: msg('auth.notSignedIn') },
      { status: 401 }
    );
  }

  const accessToken = session.accessToken;
  if (!accessToken || session.expired) {
    return NextResponse.json(
      {
        error: 'token_expired',
        message: msg('auth.expired'),
      },
      { status: 401 }
    );
  }

  try {
    const refresh = request.nextUrl.searchParams.get('refresh') === '1' && rateLimit(`guilds-refresh:${clientIp(request)}`, 6, 60_000);
    const guilds = await fetchUserGuilds(accessToken, refresh);
    const botGuildIdSet = await fetchBotGuildIds(refresh);

    const isDiscordAdmin = (guild: any) => {
      if (guild.owner) return true;
      try {
        const permissions = BigInt(guild.permissions || '0');
        return (
          (permissions & ADMINISTRATOR) === ADMINISTRATOR ||
          (permissions & MANAGE_GUILD) === MANAGE_GUILD
        );
      } catch {
        return false;
      }
    };

    const manageable = guilds.filter(isDiscordAdmin);
    const botGuildIds = [...botGuildIdSet];

    const botToken = process.env.DISCORD_TOKEN;
    if (botToken) {
      const userId = (session.user as any)?.id;
      const candidates = guilds.filter((g) => !isDiscordAdmin(g) && botGuildIdSet.has(g.id));
      // In parallel and time-boxed: one slow Discord call must not stall the whole guild list.
      const checks = await Promise.all(candidates.map(async (guild) => {
        const guildSettings = getDashboardSettings(guild.id);
        const roleIds = [
          String(guildSettings?.managerRoleId || '').trim(),
          ...cleanRules(guildSettings?.panelAccess).map((r) => r.roleId)
        ].filter(Boolean);
        if (roleIds.length === 0 || !userId) return false;
        try {
          const memberRes = await fetch(`https://discord.com/api/v10/guilds/${guild.id}/members/${userId}`, {
            headers: { Authorization: `Bot ${botToken}` },
            cache: 'no-store',
            signal: AbortSignal.timeout(5000)
          });
          if (!memberRes.ok) return false;
          const member: any = await memberRes.json();
          return Array.isArray(member.roles) && member.roles.some((r: string) => roleIds.includes(r));
        } catch (error) {
          console.debug('route: manager role check suppressed error', error);
          return false;
        }
      }));
      candidates.forEach((guild, i) => { if (checks[i]) manageable.push(guild); });
    }

    const result = manageable
      .map((guild: any) => ({
        id: guild.id,
        name: guild.name,
        icon: guild.icon,
        owner: guild.owner,
        permissions: guild.permissions,
        hasBot: botGuildIds.includes(guild.id),
      }))
      .sort((a: any, b: any) => {
        if (a.hasBot !== b.hasBot) return a.hasBot ? -1 : 1;
        return a.name.localeCompare(b.name);
      });

    return NextResponse.json(
      { guilds: result, total: guilds.length, manageable: result.length },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (error) {
    console.error('Failed to fetch user guilds:', error);
    return NextResponse.json(
      {
        error: 'network_error',
        message: msg('auth.unreachable'),
      },
      { status: 502 }
    );
  }
}

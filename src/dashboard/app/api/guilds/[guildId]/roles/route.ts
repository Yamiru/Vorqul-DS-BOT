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
import { requireGuildAccess } from '@/lib/guildAuth';

export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const __auth = await requireGuildAccess(params.guildId);
  if (!__auth.ok) return __auth.response!;

  try {
    const { guildId } = params;
    const botToken = process.env.DISCORD_TOKEN;

    if (!botToken) {
      console.error('Bot token not configured');
      return NextResponse.json([]);
    }

    const response = await fetch(`https://discord.com/api/v10/guilds/${guildId}/roles`, {
      cache: 'no-store',
      headers: {
        'Authorization': `Bot ${botToken}`,
        'Content-Type': 'application/json'
      }
    });

    if (!response.ok) {
      console.error('Failed to fetch roles:', response.status);
      return NextResponse.json([]);
    }

    const roles = await response.json();

    const formattedRoles = roles
      .filter((role: any) => role.name !== '@everyone')
      .map((role: any) => ({
        id: role.id,
        name: role.name,
        color: role.color,
        position: role.position,
        permissions: role.permissions,
        managed: role.managed,
        mentionable: role.mentionable,
        hoist: role.hoist
      }))
      .sort((a: any, b: any) => b.position - a.position);

    return NextResponse.json(formattedRoles, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Error fetching roles:', error);
    return NextResponse.json([]);
  }
}

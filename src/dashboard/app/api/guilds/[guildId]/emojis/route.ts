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
import { fetchGuildEmojis } from '@/lib/guildEmojis';

export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const auth = await requireGuildAccess(params.guildId);
  if (!auth.ok) return auth.response!;

  return NextResponse.json(await fetchGuildEmojis(params.guildId), { headers: { 'Cache-Control': 'no-store' } });
}

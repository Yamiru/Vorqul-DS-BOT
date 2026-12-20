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
import { memberNames } from '@/lib/discordUsers';
import { loadRows } from '@/lib/tables';
import { supportStats } from '@shared/support';

export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildAccess(guildId);
  if (!auth.ok) return auth.response!;
  const kind = request.nextUrl.searchParams.get('kind') === 'orders' ? 'orders' : 'tickets';
  if (auth.sections && !auth.sections.includes(kind)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const stats = supportStats(await loadRows(kind, guildId));
  const names = await memberNames(stats.staff.map((s) => s.id));
  return NextResponse.json({ ...stats, staff: stats.staff.map((s) => ({ ...s, name: names[s.id] || s.id })) });
}

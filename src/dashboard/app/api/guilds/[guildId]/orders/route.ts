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
import { staffStats, type Order } from '@shared/orders';

export async function GET(_request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildAccess(guildId);
  if (!auth.ok) return auth.response!;
  if (auth.sections && !auth.sections.includes('orders')) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const rows: Order[] = (await loadRows('orders', guildId))
    .map((r: any) => ({ ...r, number: Number(r.number), review_rating: Number(r.review_rating) || 0 }))
    .sort((a: Order, b: Order) => b.number - a.number);

  const rated = rows.filter((o) => o.review_rating > 0);
  const counts: Record<string, number> = {};
  for (const o of rows) counts[o.status] = (counts[o.status] || 0) + 1;

  const staffIds = [...new Set(rows.flatMap((o) => [o.claimed_by, o.completed_by]).filter(Boolean))];
  const staff = staffIds
    .map((id) => ({ id, ...staffStats(rows, id) }))
    .sort((a, b) => b.completed - a.completed || b.claimed - a.claimed)
    .slice(0, 10);

  const latest = rows.slice(0, 50);
  const reviews = rated.slice(0, 10);
  const names = await memberNames([...new Set([
    ...latest.flatMap((o) => [o.customer_id, o.claimed_by]),
    ...reviews.map((o) => o.customer_id),
    ...staff.map((s) => s.id),
  ].filter(Boolean))].slice(0, 80));
  const name = (id: string) => (id ? names[id] || id : '');

  return NextResponse.json({
    total: rows.length,
    open: rows.filter((o) => o.status !== 'closed').length,
    counts,
    rating: rated.length ? rated.reduce((sum, o) => sum + o.review_rating, 0) / rated.length : 0,
    reviewCount: rated.length,
    orders: latest.map((o) => ({
      number: o.number, status: o.status, service: o.service, budget: o.budget,
      customer: name(o.customer_id), staff: name(o.claimed_by), createdAt: o.created_at,
    })),
    reviews: reviews.map((o) => ({ number: o.number, rating: o.review_rating, comment: o.review_comment, customer: name(o.customer_id) })),
    staff: staff.map((s) => ({ ...s, name: name(s.id) })),
  });
}

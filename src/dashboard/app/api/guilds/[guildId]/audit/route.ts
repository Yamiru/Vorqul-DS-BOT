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
import { requireGuildManager } from '@/lib/guildAuth';
import { listAudit } from '@/lib/audit';
import { loadRows } from '@/lib/tables';

export async function GET(_request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const auth = await requireGuildManager(params.guildId);
  if (!auth.ok) return auth.response!;
  const gid = params.guildId;

  const modItems = (await loadRows('mod_logs', gid))
    .map(r => ({
      kind: 'moderation',
      type: r.action || 'action',
      actor: r.moderator_id ? `<@${r.moderator_id}>` : 'system',
      target: r.user_id ? `<@${r.user_id}>` : '',
      detail: r.reason || '',
      at: r.created_at || ''
    }));

  const auditItems = listAudit(gid, 500).map(r => ({
    kind: 'dashboard',
    type: r.type || 'event',
    actor: r.actor || 'unknown',
    target: '',
    detail: r.summary || '',
    at: r.created_at || ''
  }));

  const items = [...modItems, ...auditItems]
    .filter(i => i.at)
    .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
    .slice(0, 200);

  return NextResponse.json({ items });
}

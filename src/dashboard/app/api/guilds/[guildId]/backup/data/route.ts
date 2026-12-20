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
import fs from 'fs';
import path from 'path';
import { requireGuildAdmin } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';

const JSON_DIR = path.join(process.env.DATA_PATH || './data', 'json');

// Never exported: key hashes, and tables that are not per-server data.
const SKIP = new Set(['api_keys', 'audit_log', 'bot_status']);

// Download of everything the bot stores for one server (levels, economy,
// warnings, tickets, ...). Admin only: it contains member data.
// shortcut: export only. The bot keeps these tables in memory, so a restore
// has to run inside the bot, not from the dashboard.
export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildAdmin(guildId);
  if (!auth.ok) return auth.response!;

  if (!/^\d{5,25}$/.test(guildId)) {
    return NextResponse.json({ error: 'Invalid guild id' }, { status: 400 });
  }
  if (!rateLimit(`backup-data:${clientIp(request)}`, 5, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }
  if ((process.env.DATABASE_TYPE || 'json').toLowerCase() === 'mysql') {
    return NextResponse.json({ error: 'mysql', message: 'Runtime data is in MySQL. Back it up with mysqldump.' }, { status: 409 });
  }

  const tables: Record<string, unknown[]> = {};
  let files: string[];
  try {
    files = fs.readdirSync(JSON_DIR).filter((f) => f.endsWith('.json'));
  } catch {
    files = [];
  }

  for (const file of files) {
    const name = file.replace(/\.json$/, '');
    if (SKIP.has(name)) continue;
    try {
      const rows = JSON.parse(fs.readFileSync(path.join(JSON_DIR, file), 'utf-8'));
      if (!Array.isArray(rows)) continue;
      const mine = rows.filter((r) => r && (r.guild_id === guildId || r.guildId === guildId));
      if (mine.length > 0) tables[name] = mine;
    } catch {
      // A table that cannot be read is left out rather than failing the export.
    }
  }

  const actor = auth.session?.user?.email || auth.session?.user?.name || 'unknown';
  logAudit(guildId, actor, 'backup_data_export', `Downloaded a data backup (${Object.keys(tables).length} tables)`);

  const body = JSON.stringify({ version: '1.0', guildId, createdAt: new Date().toISOString(), tables }, null, 2);
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="vorqul-data-${guildId}-${stamp}.json"`,
      'Cache-Control': 'no-store'
    }
  });
}

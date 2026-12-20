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

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getDashboardSettings } from './guildSettings';
import { assertPublicUrl, safePostJson } from '../../shared/safeUrl';
import { vorqulUserAgent } from '../../shared/vorqul';

const DATA_DIR = process.env.DATA_PATH || './data';
const JSON_DIR = path.join(DATA_DIR, 'json');
const FILE = path.join(JSON_DIR, 'audit_log.json');
const MAX_ROWS = 2000;

function notifyWebhook(guildId: string, actor: string, type: string, summary: string): void {
  try {
    const settings: any = getDashboardSettings(guildId);
    const wh = settings?.webhooks;
    if (!wh?.enabled || !wh.url || wh.events?.dashboardLog === false) return;

    const bodyObj = { event: 'dashboardLog', guildId, timestamp: new Date().toISOString(), data: { actor, type, summary } };
    const raw = JSON.stringify(bodyObj);
    const headers: Record<string, string> = { 'Content-Type': 'application/json', 'User-Agent': vorqulUserAgent('audit') };
    if (wh.secret) headers['X-Vorqul-Signature'] = 'sha256=' + crypto.createHmac('sha256', wh.secret).update(raw).digest('hex');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    assertPublicUrl(String(wh.url), { httpsOnly: true })
      .then((target) => safePostJson(target, headers, raw))
      .catch(() => {})
      .finally(() => clearTimeout(timer));
  } catch (error) {
    console.debug('audit: webhook notify suppressed error', error);
  }
}

function read(): any[] {
  try {
    if (fs.existsSync(FILE)) return JSON.parse(fs.readFileSync(FILE, 'utf-8'));
  } catch (error) {
    console.debug('audit: suppressed error', error);
  }
  return [];
}
function write(rows: any[]): void {
  if (!fs.existsSync(JSON_DIR)) fs.mkdirSync(JSON_DIR, { recursive: true });
  const tmp = `${FILE}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows.slice(-MAX_ROWS), null, 2), 'utf-8');
  fs.renameSync(tmp, FILE);
}

export function logAudit(guildId: string, actor: string, type: string, summary: string): void {
  try {
    const rows = read();
    // Same id rule as every other JSON table (the database check flags rows without one); rows written before this have none.
    const id = rows.reduce((m, r) => (Number.isInteger(r?.id) && r.id > m ? r.id : m), 0) + 1;
    rows.push({ id, guild_id: guildId, actor: actor || 'unknown', type, summary, created_at: new Date().toISOString() });
    write(rows);
  } catch (error) {
      console.debug('audit: suppressed error', error);
    }
  notifyWebhook(guildId, actor, type, summary);
}

export function listAudit(guildId: string, limit = 150): any[] {
  return read().filter(r => r.guild_id === guildId).slice(-limit).reverse();
}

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
import { requireGuildManager, verifyChannelInGuild } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { getMysqlPool as mysqlPool } from '@/lib/tables';
import { withFileLockSync } from '@shared/fileLock';

const JSON_DIR = path.join(process.env.DATA_PATH || './data', 'json');
const JSON_FILE = path.join(JSON_DIR, 'teams.json');
const SETTINGS_FILE = path.join(JSON_DIR, 'team_settings.json');

const isMysql = () => (process.env.DATABASE_TYPE || '').toLowerCase() === 'mysql';

function parseRoles(raw: unknown): string[] {
  if (Array.isArray(raw)) return [...new Set(raw.map(String).filter((id) => /^\d{5,25}$/.test(id)))];
  if (typeof raw === 'string') {
    try {
      return parseRoles(JSON.parse(raw));
    } catch {
      return [];
    }
  }
  return [];
}

/** An existing file that does not parse throws: returning [] would let the next write wipe every guild's rows. */
function readJsonFile(file: string): any[] {
  if (!fs.existsSync(file)) return [];
  const rows = JSON.parse(fs.readFileSync(file, 'utf-8'));
  if (!Array.isArray(rows)) throw new Error(`${path.basename(file)} is not an array`);
  return rows;
}

function writeJsonFile(file: string, rows: any[]): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(rows, null, 2), 'utf-8');
  fs.renameSync(tmp, file);
}

export async function GET(_request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;

  if (isMysql()) {
    const [rows] = await mysqlPool().execute('SELECT name, roles, points FROM teams WHERE guild_id = ? ORDER BY points DESC', [guildId]);
    const [cfgRows] = await mysqlPool().execute('SELECT log_channel_id, stats_channel_id, interval_minutes, auto_points_enabled, points_per_messages, voice_role_id, voice_min_minutes FROM team_settings WHERE guild_id = ? LIMIT 1', [guildId]);
    const teams = (rows as any[]).map((r) => ({ name: r.name, roles: parseRoles(r.roles), points: Number(r.points) || 0 }));
    const cfg = (cfgRows as any[])[0] || {};
    return NextResponse.json({
      teams,
      settings: {
        log_channel_id: cfg.log_channel_id || '',
        stats_channel_id: cfg.stats_channel_id || '',
        interval_minutes: Number(cfg.interval_minutes) || 0,
        auto_points_enabled: Boolean(cfg.auto_points_enabled),
        points_per_messages: Number(cfg.points_per_messages) || 25,
        voice_role_id: cfg.voice_role_id || '',
        voice_min_minutes: Number(cfg.voice_min_minutes) || 0,
      },
    });
  }

  const teams = readJsonFile(JSON_FILE)
    .filter((r) => r.guild_id === guildId)
    .map((r) => ({ name: r.name, roles: parseRoles(r.roles), points: Number(r.points) || 0 }))
    .sort((a, b) => b.points - a.points);
  const cfg = readJsonFile(SETTINGS_FILE).find((r) => r.guild_id === guildId) || {};
  return NextResponse.json({
    teams,
    settings: {
      log_channel_id: cfg.log_channel_id || '',
      stats_channel_id: cfg.stats_channel_id || '',
      interval_minutes: Number(cfg.interval_minutes) || 0,
      auto_points_enabled: Boolean(cfg.auto_points_enabled),
      points_per_messages: Number(cfg.points_per_messages) || 25,
      voice_role_id: cfg.voice_role_id || '',
      voice_min_minutes: Number(cfg.voice_min_minutes) || 0,
    },
  });
}

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;
  if (!rateLimit(`teams:${clientIp(request)}`, 20, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const body = await request.json().catch(() => null);
  const name = String(body?.name || '').trim().slice(0, 40);
  if (!name) return NextResponse.json({ error: 'Team name is required' }, { status: 400 });

  const roles = parseRoles(body?.roles);
  const points = Number.isFinite(Number(body?.points)) ? Math.trunc(Number(body.points)) : 0;

  if (isMysql()) {
    await mysqlPool().execute(
      'INSERT INTO teams (guild_id, name, roles, points) VALUES (?, ?, ?, ?) ON DUPLICATE KEY UPDATE roles = VALUES(roles), points = VALUES(points)',
      [guildId, name, JSON.stringify(roles), points]
    );
    return NextResponse.json({ ok: true });
  }

  withFileLockSync(JSON_FILE, () => {
    const rows = readJsonFile(JSON_FILE);
    const idx = rows.findIndex((r) => r.guild_id === guildId && r.name === name);
    if (idx >= 0) {
      rows[idx] = { ...rows[idx], roles, points, updated_at: new Date().toISOString() };
    } else {
      const nextId = rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
      rows.push({ id: nextId, guild_id: guildId, name, roles, points, created_at: new Date().toISOString() });
    }
    writeJsonFile(JSON_FILE, rows);
  });
  return NextResponse.json({ ok: true });
}

export async function PUT(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;

  const body = await request.json().catch(() => null);
  const botToken = process.env.DISCORD_TOKEN || '';
  const rawLogCh = /^\d{5,25}$/.test(String(body?.log_channel_id || '')) ? String(body.log_channel_id) : null;
  const rawStatsCh = /^\d{5,25}$/.test(String(body?.stats_channel_id || '')) ? String(body.stats_channel_id) : null;
  const logCh = rawLogCh && botToken && (await verifyChannelInGuild(guildId, rawLogCh, botToken)) ? rawLogCh : null;
  const statsCh = rawStatsCh && botToken && (await verifyChannelInGuild(guildId, rawStatsCh, botToken)) ? rawStatsCh : null;
  const rawInt = Number(body?.interval_minutes);
  const interval = Number.isFinite(rawInt) && rawInt >= 0 ? Math.min(10080, Math.trunc(rawInt)) : 0;
  const autoPoints = Boolean(body?.auto_points_enabled);
  const rawPpm = Number(body?.points_per_messages);
  const ppm = Number.isFinite(rawPpm) && rawPpm >= 5 ? Math.min(1000, Math.trunc(rawPpm)) : 25;
  const voiceRole = /^\d{5,25}$/.test(String(body?.voice_role_id || '')) ? String(body.voice_role_id) : null;
  const rawVoiceMins = Number(body?.voice_min_minutes);
  const voiceMins = Number.isFinite(rawVoiceMins) && rawVoiceMins >= 0 ? Math.min(100000, Math.trunc(rawVoiceMins)) : 0;

  if (isMysql()) {
    await mysqlPool().execute(
      'INSERT INTO team_settings (guild_id, log_channel_id, stats_channel_id, interval_minutes, auto_points_enabled, points_per_messages, voice_role_id, voice_min_minutes) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON DUPLICATE KEY UPDATE log_channel_id = VALUES(log_channel_id), stats_channel_id = VALUES(stats_channel_id), interval_minutes = VALUES(interval_minutes), auto_points_enabled = VALUES(auto_points_enabled), points_per_messages = VALUES(points_per_messages), voice_role_id = VALUES(voice_role_id), voice_min_minutes = VALUES(voice_min_minutes)',
      [guildId, logCh, statsCh, interval, autoPoints, ppm, voiceRole, voiceMins]
    );
    return NextResponse.json({ ok: true });
  }

  const nextRow = { log_channel_id: logCh, stats_channel_id: statsCh, interval_minutes: interval, auto_points_enabled: autoPoints, points_per_messages: ppm, voice_role_id: voiceRole, voice_min_minutes: voiceMins };
  withFileLockSync(SETTINGS_FILE, () => {
    const rows = readJsonFile(SETTINGS_FILE);
    const idx = rows.findIndex((r) => r.guild_id === guildId);
    if (idx >= 0) {
      rows[idx] = { ...rows[idx], ...nextRow, updated_at: new Date().toISOString() };
    } else {
      const nextId = rows.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
      rows.push({ id: nextId, guild_id: guildId, ...nextRow, created_at: new Date().toISOString() });
    }
    writeJsonFile(SETTINGS_FILE, rows);
  });
  return NextResponse.json({ ok: true });
}

export async function DELETE(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;

  const name = String(request.nextUrl.searchParams.get('name') || '').trim();
  if (!name) return NextResponse.json({ error: 'Team name is required' }, { status: 400 });

  if (isMysql()) {
    await mysqlPool().execute('DELETE FROM teams WHERE guild_id = ? AND name = ?', [guildId, name]);
    return NextResponse.json({ ok: true });
  }

  withFileLockSync(JSON_FILE, () => {
    writeJsonFile(JSON_FILE, readJsonFile(JSON_FILE).filter((r) => !(r.guild_id === guildId && r.name === name)));
  });
  return NextResponse.json({ ok: true });
}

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

export interface PublicPagesConfig {
  leaderboard: boolean;
  leaderboardLimit: number;
  leaderboardShowXp: boolean;
  leaderboardShowMessages: boolean;
  transcripts: boolean;
  teams: boolean;
}

export function resolvePublicPages(settings: any): PublicPagesConfig {
  const top = settings?.publicPages && typeof settings.publicPages === 'object' ? settings.publicPages : {};
  const rawLimit = Number(top.leaderboardLimit);
  const leaderboardLimit = Number.isFinite(rawLimit) && rawLimit >= 0 ? Math.trunc(rawLimit) : 25;
  return {
    leaderboard: top.leaderboard === true,
    leaderboardLimit,
    leaderboardShowXp: top.leaderboardShowXp !== false,
    leaderboardShowMessages: top.leaderboardShowMessages === true,
    transcripts: top.transcripts === true,
    teams: top.teams === true,
  };
}

export interface TranscriptMessage {
  at: string;
  author: string;
  content: string;
  attachments: string[];
}

export interface TranscriptFile {
  guildId: string;
  channelName: string;
  closedBy: string;
  createdAt: string;
  messages: TranscriptMessage[];
}

export const TRANSCRIPT_TOKEN = /^[a-f0-9]{32}$/;

const dirFor = (dataPath: string) => path.join(dataPath, 'transcripts');

export function saveTranscript(dataPath: string, file: TranscriptFile): string {
  const dir = dirFor(dataPath);
  fs.mkdirSync(dir, { recursive: true });
  const token = crypto.randomBytes(16).toString('hex');
  fs.writeFileSync(path.join(dir, `${token}.json`), JSON.stringify(file), { encoding: 'utf-8', flag: 'wx', mode: 0o600 });
  return token;
}

export function readTranscript(dataPath: string, token: string): TranscriptFile | null {
  if (!TRANSCRIPT_TOKEN.test(token)) return null;
  try {
    const parsed = JSON.parse(fs.readFileSync(path.join(dirFor(dataPath), `${token}.json`), 'utf-8'));
    return parsed && Array.isArray(parsed.messages) ? (parsed as TranscriptFile) : null;
  } catch {
    return null;
  }
}

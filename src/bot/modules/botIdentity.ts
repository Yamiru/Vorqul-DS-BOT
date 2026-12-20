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

import { Client, Guild } from 'discord.js';
import { getBotNickname } from '../../utils/guildCache.js';
import { logger } from '../../utils/logger.js';
import { suppress } from '../../utils/suppress.js';

const MAX_NICKNAME_LENGTH = 32;

export interface NicknameResult {
  ok: boolean;
  reason?: string;
  applied?: string | null;
}

export function validateNickname(nickname: string): { valid: boolean; error?: string } {
  const trimmed = nickname.trim();

  if (trimmed.length === 0) {
    return { valid: false, error: 'The nickname cannot be empty. Use "reset" to remove it.' };
  }
  if (trimmed.length > MAX_NICKNAME_LENGTH) {
    return {
      valid: false,
      error: `The nickname can be at most ${MAX_NICKNAME_LENGTH} characters (you gave ${trimmed.length}).`,
    };
  }
  return { valid: true };
}

export async function applyNickname(
  guild: Guild,
  nickname: string | null
): Promise<NicknameResult> {
  const me = guild.members.me;
  if (!me) return { ok: false, reason: 'The bot is not a member of this server.' };

  const current = me.nickname ?? null;
  if (current === nickname) return { ok: true, applied: nickname };

  try {
    await me.setNickname(nickname, 'Bot name for this server');
    return { ok: true, applied: nickname };
  } catch (error: any) {
    if (error?.code === 50013) {
      return {
        ok: false,
        reason: 'I am missing the Change Nickname permission on this server.',
      };
    }
    return { ok: false, reason: 'The nickname could not be changed.' };
  }
}

export async function syncGuildNickname(guild: Guild): Promise<void> {
  const desired = getBotNickname(guild.id) ?? null;
  const me = guild.members.me;
  if (!me) return;

  const current = me.nickname ?? null;
  if (current === desired) return;

  const result = await applyNickname(guild, desired);
  if (!result.ok) {
    logger.warn(`[${guild.name}] Meno bota sa nedalo nastaviť: ${result.reason}`);
    return;
  }

  logger.info(
    desired
      ? `[${guild.name}] Bot name set to "${desired}"`
      : `[${guild.name}] Bot name reset to the global one`
  );
}

export async function syncAllNicknames(client: Client): Promise<void> {
  for (const guild of client.guilds.cache.values()) {
    await syncGuildNickname(guild).catch(suppress('botIdentity'));
  }
}

export function startIdentitySync(client: Client, intervalMs = 5 * 60_000): void {
  setTimeout(() => {
    syncAllNicknames(client).catch(suppress('botIdentity'));
  }, 10_000);

  const timer = setInterval(() => {
    syncAllNicknames(client).catch(suppress('botIdentity'));
  }, intervalMs);
  timer.unref?.();

  client.on('guildCreate', (guild: Guild) => {
    syncGuildNickname(guild).catch(suppress('botIdentity'));
  });

  logger.info('Per-guild bot identity sync started');
}

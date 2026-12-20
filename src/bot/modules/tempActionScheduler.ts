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

import { Client } from 'discord.js';
import { GuildSettings } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';
import { suppress } from '../../utils/suppress.js';
import { withRecordLock } from '../../utils/recordLock.js';

export type TempActionType = 'ban' | 'role' | 'voicemute';

export interface TempAction {
  id: string;
  type: TempActionType;
  guildId: string;
  userId: string;
  roleId?: string;
  expiresAt: number;
  reason?: string;
  moderatorId?: string;
}

const CHECK_INTERVAL_MS = 30_000;

function newId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

async function loadActions(guildId: string): Promise<TempAction[]> {
  const settings = await GuildSettings.findOne({ guildId });
  const raw = (settings as any)?.temp_actions;
  return Array.isArray(raw) ? raw : [];
}

async function saveActions(guildId: string, actions: TempAction[]): Promise<void> {
  await GuildSettings.findOneAndUpdate({ guildId }, { $set: { temp_actions: actions } }, { upsert: true });
}

const lockKey = (guildId: string) => `temp-actions:${guildId}`;

export async function scheduleTempAction(action: Omit<TempAction, 'id'>): Promise<TempAction> {
  return withRecordLock(lockKey(action.guildId), async () => {
    const actions = await loadActions(action.guildId);

    const filtered = actions.filter(
      (a) => !(a.userId === action.userId && a.type === action.type && a.roleId === action.roleId)
    );

    const entry: TempAction = { ...action, id: newId() };
    filtered.push(entry);
    await saveActions(action.guildId, filtered);

    return entry;
  });
}

export async function cancelTempAction(
  guildId: string,
  userId: string,
  type: TempActionType,
  roleId?: string
): Promise<boolean> {
  return withRecordLock(lockKey(guildId), async () => {
    const actions = await loadActions(guildId);
    const remaining = actions.filter(
      (a) => !(a.userId === userId && a.type === type && (roleId ? a.roleId === roleId : true))
    );

    if (remaining.length === actions.length) return false;
    await saveActions(guildId, remaining);
    return true;
  });
}

async function removeActionById(guildId: string, id: string): Promise<void> {
  await withRecordLock(lockKey(guildId), async () => {
    const fresh = await loadActions(guildId);
    await saveActions(
      guildId,
      fresh.filter((a) => a.id !== id)
    );
  });
}

export async function listTempActions(guildId: string): Promise<TempAction[]> {
  return loadActions(guildId);
}

// Discord codes that mean "nothing left to undo": unknown member, unknown user, unknown ban.
const GONE_CODES = new Set([10007, 10013, 10026]);

/** Returns true when the action is finished (done or impossible), false when it must be retried. */
async function revert(client: Client, action: TempAction): Promise<boolean> {
  const guild = client.guilds.cache.get(action.guildId);
  if (!guild) return false;
  if (!guild.available) return false;

  const reason = `Timed action ended${action.reason ? `: ${action.reason}` : ''}`;

  try {
    if (action.type === 'ban') {
      await guild.bans.remove(action.userId, reason);
      return true;
    }

    const member = await guild.members.fetch(action.userId).catch((error) => {
      if (GONE_CODES.has((error as any)?.code)) return null;
      throw error;
    });
    if (!member) return true;

    if (action.type === 'role' && action.roleId) {
      if (member.roles.cache.has(action.roleId)) {
        await member.roles.remove(action.roleId, reason);
      }
      return true;
    }

    if (action.type === 'voicemute' && member.voice.serverMute) {
      await member.voice.setMute(false, reason);
    }
    return true;
  } catch (error) {
    if (GONE_CODES.has((error as any)?.code)) return true;
    logger.warn(
      `Could not revert ${action.type} for ${action.userId} in ${action.guildId}, will retry: ${(error as Error)?.message || error}`
    );
    return false;
  }
}

export function startTempActionScheduler(client: Client): void {
  const tick = async () => {
    const now = Date.now();

    for (const guild of client.guilds.cache.values()) {
      try {
        const actions = await loadActions(guild.id);
        if (actions.length === 0) continue;

        const expired = actions.filter((a) => a.expiresAt <= now);
        if (expired.length === 0) continue;

        let done = 0;
        for (const action of expired) {
          if (await revert(client, action)) {
            await removeActionById(guild.id, action.id);
            done++;
          }
        }
        if (done > 0) logger.debug(`Reverted ${done} temporary actions in ${guild.id}`);
      } catch (error) {
        logger.error(`Temp action tick failed for ${guild.id}:`, error as Error);
      }
    }
  };

  setTimeout(() => {
    tick().catch(suppress('tempActionScheduler'));
  }, 5_000);

  const timer = setInterval(() => {
    tick().catch(suppress('tempActionScheduler'));
  }, CHECK_INTERVAL_MS);
  timer.unref?.();

  logger.info('Temporary action scheduler started');
}

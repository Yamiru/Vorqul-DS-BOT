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

import type { Collection } from 'discord.js';
import type { Command } from '../types.js';
import { logger } from '../../utils/logger.js';

export const DISCORD_GLOBAL_COMMAND_LIMIT = 100;

export const LOW_PRIORITY_COMMANDS = [
  'matchmaking',
  'gamestats',
  'quest',
  'referral',
  'streak',
  'digest',
  'whatdidimiss',
  'altcheck',
  'feed',
  'trivia',
  'connect4',
  'tictactoe',
  'rps',
  'dice',
  '8ball',
  'coinflip',
  'confess',
  'birthday',
  'apply',
  'wordle',
  'ship',
  'marry',
  'thisorthat',
];

export function getDisabledCommands(): string[] {
  const raw = process.env.DISABLED_COMMANDS || '';
  return raw
    .split(',')
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
}

export interface SelectionResult {
  selected: Command[];
  disabled: string[];
  dropped: string[];
  overLimit: boolean;
}

export function selectCommandsForRegistration(
  commands: Collection<string, Command>,
  limit = DISCORD_GLOBAL_COMMAND_LIMIT
): SelectionResult {
  const disabled = getDisabledCommands();
  const disabledSet = new Set(disabled);

  let pool = [...commands.values()].filter(
    (cmd) => !disabledSet.has(cmd.data.name.toLowerCase())
  );

  const dropped: string[] = [];
  const overLimit = pool.length > limit;

  if (overLimit) {
    const needed = pool.length - limit;
    const byName = new Map(pool.map((cmd) => [cmd.data.name.toLowerCase(), cmd]));

    for (const name of LOW_PRIORITY_COMMANDS) {
      if (dropped.length >= needed) break;
      if (byName.has(name)) {
        dropped.push(name);
        byName.delete(name);
      }
    }

    if (dropped.length < needed) {
      const remaining = [...byName.values()].sort((a, b) =>
        a.data.name.localeCompare(b.data.name)
      );
      while (dropped.length < needed && remaining.length > 0) {
        const victim = remaining.pop()!;
        dropped.push(victim.data.name.toLowerCase());
        byName.delete(victim.data.name.toLowerCase());
      }
    }

    pool = [...byName.values()];
  }

  return { selected: pool, disabled, dropped, overLimit };
}

export function reportSelection(result: SelectionResult, total: number): void {
  if (result.disabled.length > 0) {
    logger.info(
      `Disabled commands (DISABLED_COMMANDS): ${result.disabled.join(', ')}`
    );
  }

  if (!result.overLimit) return;

  logger.warn(
    `There are ${total} commands and Discord allows at most ${DISCORD_GLOBAL_COMMAND_LIMIT} global ones. ` +
      `Not registering: ${result.dropped.join(', ')}`
  );
  logger.warn(
    'Choose which ones to leave out with DISABLED_COMMANDS in .env ' +
      '(for example DISABLED_COMMANDS=nft,stock,crypto,wiki). Disabled commands still ' +
      'work with the prefix, they are just not in the slash menu.'
  );
}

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

import { logger } from './logger.js';

const EXPECTED_DISCORD_CODES = new Set([10003, 10008, 10013, 10062, 40060, 50007, 50033]);

function discordCode(error: unknown): number | undefined {
  const code = (error as any)?.code;
  return typeof code === 'number' ? code : undefined;
}

function describe(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export function reportError(scope: string, error: unknown, meta?: Record<string, unknown>): void {
  const context = meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  const code = discordCode(error);

  if (code !== undefined && EXPECTED_DISCORD_CODES.has(code)) {
    logger.debug(`[${scope}] Discord odmietol operáciu (${code}): ${describe(error)}${context}`);
    return;
  }

  logger.warn(`[${scope}] ${describe(error)}${context}`);
}

export function reportFatal(scope: string, error: unknown, meta?: Record<string, unknown>): void {
  const context = meta && Object.keys(meta).length > 0 ? ` ${JSON.stringify(meta)}` : '';
  logger.error(`[${scope}] ${describe(error)}${context}`, error instanceof Error ? error : undefined);
}

export function swallow(scope: string, meta?: Record<string, unknown>) {
  return (error: unknown): void => reportError(scope, error, meta);
}

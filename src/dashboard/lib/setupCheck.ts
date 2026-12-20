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

export type CheckState = 'ok' | 'warn' | 'fail';

export interface SetupCheck {
  id: string;
  state: CheckState;
  code: string;
}

export interface SetupInput {
  env: Record<string, string | undefined>;
  origin: string;
  tokenValid: boolean | null;
  secretValid: boolean | null;
  applicationId: string | null;
  redirectUris: string[] | null;
}

export function isSetupCheckBlocked(
  env: Record<string, string | undefined> = process.env,
  cwd: string = process.cwd()
): boolean {
  if ((env.SETUP_CHECK_ENABLED || '').trim().toLowerCase() === 'false') {
    return true;
  }
  if ((env.DISCORD_TOKEN || '').trim().length > 0) {
    return true;
  }
  return fs.existsSync(path.join(cwd, '.env'));
}

export function callbackUrl(origin: string): string {
  return `${origin.replace(/\/+$/, '')}/api/auth/callback/discord`;
}

function originOf(url: string): string | null {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

export function evaluateSetup(input: SetupInput): SetupCheck[] {
  const env = (k: string) => (input.env[k] || '').trim();
  const checks: SetupCheck[] = [];
  const add = (id: string, state: CheckState, code: string) => checks.push({ id, state, code });

  if (!env('DISCORD_TOKEN')) add('DISCORD_TOKEN', 'fail', 'missing');
  else if (input.tokenValid === null) add('DISCORD_TOKEN', 'warn', 'unreachable');
  else add('DISCORD_TOKEN', input.tokenValid ? 'ok' : 'fail', input.tokenValid ? 'ok' : 'invalid');

  const clientId = env('DISCORD_CLIENT_ID');
  if (!clientId) add('DISCORD_CLIENT_ID', 'fail', 'missing');
  else if (input.applicationId && input.applicationId !== clientId) add('DISCORD_CLIENT_ID', 'fail', 'mismatch');
  else add('DISCORD_CLIENT_ID', input.applicationId ? 'ok' : 'warn', input.applicationId ? 'ok' : 'unreachable');

  if (!env('DISCORD_CLIENT_SECRET')) add('DISCORD_CLIENT_SECRET', 'fail', 'missing');
  else if (input.secretValid === null) add('DISCORD_CLIENT_SECRET', 'warn', 'unreachable');
  else add('DISCORD_CLIENT_SECRET', input.secretValid ? 'ok' : 'fail', input.secretValid ? 'ok' : 'invalid');

  const configured = env('NEXTAUTH_URL');
  const configuredOrigin = configured ? originOf(configured) : null;
  if (!configured) add('NEXTAUTH_URL', 'ok', 'auto');
  else if (!configuredOrigin) add('NEXTAUTH_URL', 'fail', 'invalid');
  else add('NEXTAUTH_URL', configuredOrigin === input.origin ? 'ok' : 'warn', configuredOrigin === input.origin ? 'ok' : 'mismatch');

  const expected = callbackUrl(configuredOrigin || input.origin);
  if (!input.redirectUris) add('REDIRECT_URI', 'warn', 'unreachable');
  else add('REDIRECT_URI', input.redirectUris.includes(expected) ? 'ok' : 'fail', input.redirectUris.includes(expected) ? 'ok' : 'notRegistered');

  add('NEXTAUTH_SECRET', env('NEXTAUTH_SECRET') ? 'ok' : 'warn', env('NEXTAUTH_SECRET') ? 'ok' : 'generated');
  add('BOT_OWNER_ID', env('BOT_OWNER_ID') ? 'ok' : 'warn', env('BOT_OWNER_ID') ? 'ok' : 'missing');
  add('HTTPS', input.origin.startsWith('https://') ? 'ok' : 'warn', input.origin.startsWith('https://') ? 'ok' : 'plainHttp');

  return checks;
}

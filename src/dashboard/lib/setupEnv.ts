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

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export function sanitizeEnvValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value).replace(/[\r\n\0]/g, '').trim();
}

function boolStr(value: unknown, fallback: 'true' | 'false'): string {
  const v = sanitizeEnvValue(value).toLowerCase();
  if (v === 'true' || v === '1' || v === 'yes') return 'true';
  if (v === 'false' || v === '0' || v === 'no') return 'false';
  return fallback;
}

function intStr(value: unknown, fallback: string, label: string): { value: string; error?: undefined } | { value?: undefined; error: string } {
  const v = sanitizeEnvValue(value);
  if (!v) return { value: fallback };
  if (!/^\d+$/.test(v)) return { error: `${label} must be a positive integer.` };
  return { value: v };
}

export function buildEnvFileContent(
  raw: Record<string, unknown>
): { ok: true; content: string } | { ok: false; error: string } {
  const token = sanitizeEnvValue(raw.DISCORD_TOKEN);
  if (!token || token.length < 10 || /\s/.test(token)) {
    return { ok: false, error: 'DISCORD_TOKEN is required and must be a valid token without spaces.' };
  }

  const dbType = sanitizeEnvValue(raw.DATABASE_TYPE || 'json').toLowerCase();
  if (dbType !== 'json' && dbType !== 'mysql') {
    return { ok: false, error: 'DATABASE_TYPE must be "json" or "mysql".' };
  }

  const dashboardPort = intStr(raw.DASHBOARD_PORT, '', 'DASHBOARD_PORT');
  if (dashboardPort.error) return { ok: false, error: dashboardPort.error };
  if (!dashboardPort.value || Number(dashboardPort.value) > 65535 || Number(dashboardPort.value) < 1) {
    return { ok: false, error: 'DASHBOARD_PORT is required (a port from 1 to 65535).' };
  }
  const nextauthUrl = sanitizeEnvValue(raw.NEXTAUTH_URL);
  let nextauthUrlOk = false;
  try {
    nextauthUrlOk = ['http:', 'https:'].includes(new URL(nextauthUrl).protocol);
  } catch {
    /* not a URL */
  }
  if (!nextauthUrlOk) {
    return { ok: false, error: 'NEXTAUTH_URL is required and must be a full http:// or https:// address, e.g. https://panel.example.com.' };
  }
  const dbPort = intStr(raw.DB_PORT, '3306', 'DB_PORT');
  if (dbPort.error) return { ok: false, error: dbPort.error };
  const logMaxSize = intStr(raw.LOG_MAX_SIZE, '5', 'LOG_MAX_SIZE');
  if (logMaxSize.error) return { ok: false, error: logMaxSize.error };
  const logMaxFiles = intStr(raw.LOG_MAX_FILES, '5', 'LOG_MAX_FILES');
  if (logMaxFiles.error) return { ok: false, error: logMaxFiles.error };
  const maxLogs = intStr(raw.MAX_LOGS, '10', 'MAX_LOGS');
  if (maxLogs.error) return { ok: false, error: maxLogs.error };
  const backupKeep = intStr(raw.BACKUP_KEEP, '7', 'BACKUP_KEEP');
  if (backupKeep.error) return { ok: false, error: backupKeep.error };

  const nodeEnvRaw = sanitizeEnvValue(raw.NODE_ENV || 'production').toLowerCase();
  const nodeEnv = nodeEnvRaw === 'development' ? 'development' : 'production';

  const nextauthSecret = sanitizeEnvValue(raw.NEXTAUTH_SECRET) || crypto.randomBytes(32).toString('hex');
  const trustProxyRaw = sanitizeEnvValue(raw.TRUST_PROXY).toLowerCase();
  const trustProxy = trustProxyRaw === 'true' || trustProxyRaw === 'false' ? trustProxyRaw : '';

  const content = `# Vorqul DS BOT Configuration
# Generated via Web Setup

# ---- Discord application ------------------------------------------------
DISCORD_TOKEN=${token}
DISCORD_CLIENT_ID=${sanitizeEnvValue(raw.DISCORD_CLIENT_ID)}
DISCORD_CLIENT_SECRET=${sanitizeEnvValue(raw.DISCORD_CLIENT_SECRET)}

# ---- Database -----------------------------------------------------------
DATABASE_TYPE=${dbType}
DB_HOST=${sanitizeEnvValue(raw.DB_HOST) || 'localhost'}
DB_PORT=${dbPort.value}
DB_USER=${sanitizeEnvValue(raw.DB_USER) || 'vorqul'}
DB_PASSWORD=${sanitizeEnvValue(raw.DB_PASSWORD)}
DB_NAME=${sanitizeEnvValue(raw.DB_NAME) || 'vorqul'}
# MySQL 8 or newer only: TLS, or public key retrieval for a database on a private network
DB_SSL=${/^(1|true|yes|on)$/i.test(sanitizeEnvValue(raw.DB_SSL)) ? 'true' : 'false'}
DB_ALLOW_PUBLIC_KEY=${/^(1|true|yes|on)$/i.test(sanitizeEnvValue(raw.DB_ALLOW_PUBLIC_KEY)) ? 'true' : 'false'}
DATA_PATH=${sanitizeEnvValue(raw.DATA_PATH) || './data'}

# ---- Web dashboard ------------------------------------------------------
DASHBOARD_ENABLED=${boolStr(raw.DASHBOARD_ENABLED, 'true')}
SETUP_CHECK_ENABLED=false
DASHBOARD_PORT=${dashboardPort.value}
NEXTAUTH_URL=${nextauthUrl}
NEXTAUTH_SECRET=${nextauthSecret}
TRUST_PROXY=${trustProxy}
DASHBOARD_PASSWORD=${sanitizeEnvValue(raw.DASHBOARD_PASSWORD)}
NEXT_PUBLIC_BRAND_NAME=${sanitizeEnvValue(raw.NEXT_PUBLIC_BRAND_NAME)}
NEXT_PUBLIC_BRAND_TAGLINE=${sanitizeEnvValue(raw.NEXT_PUBLIC_BRAND_TAGLINE)}
ALLOWED_EMAILS=${sanitizeEnvValue(raw.ALLOWED_EMAILS)}
ALLOWED_IDS=${sanitizeEnvValue(raw.ALLOWED_IDS)}
AUTH_DENIED_MESSAGE=${sanitizeEnvValue(raw.AUTH_DENIED_MESSAGE) || 'Your account is not authorized to access this dashboard. Please contact the administrator.'}

# ---- Bot behaviour ------------------------------------------------------
BOT_PREFIX=${sanitizeEnvValue(raw.BOT_PREFIX) || '!'}
BOT_LANGUAGE=${sanitizeEnvValue(raw.BOT_LANGUAGE) || 'en'}
BOT_OWNER_ID=${sanitizeEnvValue(raw.BOT_OWNER_ID)}

# ---- Runtime ------------------------------------------------------------
NODE_ENV=${nodeEnv}
DISABLED_COMMANDS=${sanitizeEnvValue(raw.DISABLED_COMMANDS)}

# ---- Logging ------------------------------------------------------------
LOG_TO_FILE=${boolStr(raw.LOG_TO_FILE, 'true')}
LOG_DIR=${sanitizeEnvValue(raw.LOG_DIR)}
LOG_MAX_SIZE=${logMaxSize.value}
LOG_MAX_FILES=${logMaxFiles.value}
MAX_LOGS=${maxLogs.value}

# ---- Backups ------------------------------------------------------------
AUTO_BACKUP=${boolStr(raw.AUTO_BACKUP, 'true')}
BACKUP_KEEP=${backupKeep.value}
`;

  return { ok: true, content };
}

export function writeEnvFileExclusive(content: string, cwd: string = process.cwd()): void {
  const envPath = path.join(cwd, '.env');
  fs.writeFileSync(envPath, content, { encoding: 'utf-8', flag: 'wx', mode: 0o600 });
}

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

import { brand } from './brand.js';

export const YAMIRU_SITE = 'https://yamiru.com';

export function vorqulUserAgent(part?: string): string {
  return part ? `Vorqul-DS-BOT/${brand.version} (${part}; by ${brand.author})` : `Vorqul-DS-BOT/${brand.version} (by ${brand.author})`;
}

export function vorqulHeaders(extra: Record<string, string> = {}, part?: string): Record<string, string> {
  return { 'User-Agent': vorqulUserAgent(part), 'X-Vorqul-Version': brand.version, ...extra };
}

export function yamiruCredit(): string {
  return `${brand.product} by ${brand.author} - ${brand.site}`;
}

export function vorqulUrl(path = ''): string {
  return `${brand.site}${path.startsWith('/') ? path : `/${path}`}`;
}

export function yamiruUrl(path = ''): string {
  return `${YAMIRU_SITE}${path.startsWith('/') ? path : `/${path}`}`;
}

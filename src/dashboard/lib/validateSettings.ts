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

const MAX_DEPTH = 8;
const MAX_STRING_LENGTH = 4000;
const MAX_DATA_URI_LENGTH = 700_000;
const MAX_ARRAY_LENGTH = 200;
const MAX_OBJECT_KEYS = 200;
const MAX_PAYLOAD_BYTES = 1536 * 1024;

const SNOWFLAKE = /^\d{15,25}$/;

const ID_FIELD_SUFFIX = /(channel|role|category|guild|user)(s|id)?$/i;
const DATA_URI_IMAGE = /^data:image\/(png|jpe?g|gif|webp);base64,/i;

function looksLikeIdField(key: string): boolean {
  return ID_FIELD_SUFFIX.test(key);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeValue(key: string, value: unknown, depth: number): unknown {
  if (depth > MAX_DEPTH) return undefined;

  if (value === null || value === undefined) return value;

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : undefined;
  }

  if (typeof value === 'boolean') return value;

  if (typeof value === 'string') {
    const isDataUriImage = DATA_URI_IMAGE.test(value);
    const limit = isDataUriImage ? MAX_DATA_URI_LENGTH : MAX_STRING_LENGTH;
    const truncated = value.length > limit ? value.slice(0, limit) : value;
    const keyword = key === 'levelUpChannel' && (truncated === 'dm' || truncated === 'disabled');
    if (!isDataUriImage && !keyword && looksLikeIdField(key) &&truncated.trim() !== '' && !SNOWFLAKE.test(truncated.trim())) {
      return undefined;
    }
    return truncated;
  }

  if (Array.isArray(value)) {
    return value
      .slice(0, MAX_ARRAY_LENGTH)
      .map((item) => sanitizeValue(key, item, depth + 1))
      .filter((item) => item !== undefined);
  }

  if (isPlainObject(value)) {
    return sanitizeObject(value, depth + 1);
  }

  return undefined;
}

function sanitizeTexts(value: unknown): Record<string, string> | undefined {
  if (!isPlainObject(value)) return undefined;
  return Object.fromEntries(
    Object.entries(value)
      .filter((e): e is [string, string] => /^[\w.]{1,80}$/.test(e[0]) && !e[0].includes('__') && typeof e[1] === 'string')
      .slice(0, 600)
      .map(([k, v]) => [k, v.slice(0, 2000)]),
  );
}

function sanitizeObject(obj: Record<string, unknown>, depth: number): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const entries = Object.entries(obj).slice(0, MAX_OBJECT_KEYS);
  for (const [key, value] of entries) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const cleaned = depth === 0 && key === 'customTexts' ? sanitizeTexts(value) : sanitizeValue(key, value, depth);
    if (cleaned !== undefined) out[key] = cleaned;
  }
  return out;
}

export interface ValidationResult {
  ok: boolean;
  error?: string;
  data?: Record<string, unknown>;
}

export function validateSettingsPatch(body: unknown): ValidationResult {
  if (!isPlainObject(body)) {
    return { ok: false, error: 'Payload must be a JSON object.' };
  }

  let byteSize: number;
  try {
    byteSize = Buffer.byteLength(JSON.stringify(body), 'utf-8');
  } catch {
    return { ok: false, error: 'Payload could not be serialized.' };
  }

  if (byteSize > MAX_PAYLOAD_BYTES) {
    return { ok: false, error: `Payload too large (${Math.round(byteSize / 1024)}KB, max ${MAX_PAYLOAD_BYTES / 1024}KB).` };
  }

  return { ok: true, data: sanitizeObject(body, 0) };
}

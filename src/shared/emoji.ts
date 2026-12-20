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

const CUSTOM = /^<(a?):(\w{2,32}):(\d{17,20})>$/;

export function parseCustomEmoji(value: string): { animated: boolean; name: string; id: string } | null {
  const m = CUSTOM.exec(value || '');
  return m ? { animated: m[1] === 'a', name: m[2], id: m[3] } : null;
}

export function customEmojiUrl(value: string): string | null {
  const e = parseCustomEmoji(value);
  return e ? `https://cdn.discordapp.com/emojis/${e.id}.${e.animated ? 'gif' : 'png'}?size=48` : null;
}

// One emoji as people type it: a flag, or a pictograph with its skin tone and joined parts.
const PART = '(?:\\p{Emoji_Presentation}|\\p{Extended_Pictographic}\\uFE0F)\\p{Emoji_Modifier}?';
export const EMOJI = new RegExp(`(\\p{Regional_Indicator}{2}|${PART}(?:\\u200D(?:${PART}|\\p{Extended_Pictographic}))*)`, 'u');

// SVG drawings of standard emoji (Twemoji, CC-BY 4.0), so they look the same on every system.
export function twemojiUrl(emoji: string): string | null {
  if (!EMOJI.test(emoji)) return null;
  let codes = [...emoji].map((char) => char.codePointAt(0)!);
  if (!codes.includes(0x200d)) codes = codes.filter((code) => code !== 0xfe0f);
  return `https://cdn.jsdelivr.net/gh/jdecked/twemoji@15.1.0/assets/svg/${codes.map((code) => code.toString(16)).join('-')}.svg`;
}

let standard: string[] | null = null;

export function standardEmojis(): string[] {
  if (standard) return standard;
  const out: string[] = [];
  for (const [from, to] of [[0x1f600, 0x1f64f], [0x1f90c, 0x1f9ff], [0x1fa70, 0x1faf8], [0x1f300, 0x1f5ff], [0x1f680, 0x1f6ff], [0x1f7e0, 0x1f7eb], [0x2300, 0x2bff]]) {
    for (let code = from; code <= to; code++) {
      const char = String.fromCodePoint(code);
      if (/\p{Emoji_Presentation}/u.test(char)) out.push(char);
    }
  }
  for (const code of [0x2764, 0x26a0, 0x2714, 0x2716, 0x2699, 0x1f6e0, 0x1f6e1, 0x1f39f, 0x1f5d1]) {
    out.push(String.fromCodePoint(code, 0xfe0f));
  }
  standard = out;
  return out;
}

export function expandShortcodes<T>(value: T, emojis: { name: string; value: string }[]): T {
  if (typeof value === 'string') {
    const byName = new Map(emojis.map((e) => [e.name, e.value]));
    return value.replace(/<a?:\w+:\d+>|:(\w{2,32}):/g, (whole, name) => (name && byName.get(name)) || whole) as T;
  }
  if (Array.isArray(value)) return value.map((v) => expandShortcodes(v, emojis)) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, expandShortcodes(v, emojis)])) as T;
  }
  return value;
}

export const hasShortcode = (value: unknown): boolean => /(^|[^<a]):\w{2,32}:(?!\d)/.test(JSON.stringify(value ?? null));

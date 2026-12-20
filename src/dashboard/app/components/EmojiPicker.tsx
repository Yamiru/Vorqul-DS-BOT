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

'use client';

import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useT } from './LanguageProvider';
import Icon from './Icon';
import { standardEmojis, customEmojiUrl, twemojiUrl, EMOJI } from '../../../shared/emoji';

export interface ServerEmoji { id: string; name: string; animated: boolean; value: string }

const cache = new Map<string, Promise<ServerEmoji[]>>();

function loadEmojis(guildId: string): Promise<ServerEmoji[]> {
  let pending = cache.get(guildId);
  if (!pending) {
    pending = fetch(`/api/guilds/${guildId}/emojis`)
      .then((r) => (r.ok ? r.json() : []))
      .then((list) => (Array.isArray(list) ? list : []))
      .catch(() => { cache.delete(guildId); return []; });
    cache.set(guildId, pending);
  }
  return pending;
}

export function EmojiView({ value, size = 20 }: { value: string; size?: number }) {
  const url = customEmojiUrl(value) || twemojiUrl(value);
  if (url) return <img src={url} alt={value} width={size} height={size} loading="lazy" style={{ display: 'inline', verticalAlign: '-0.2em' }} />;
  return <span style={{ fontSize: `${size - 2}px`, lineHeight: 1 }}>{value}</span>;
}

/** Plain text with its emoji drawn as SVG. */
export function EmojiText({ text, size = 16 }: { text: string; size?: number }) {
  // split() with a capturing group puts the emoji at the odd positions
  return <>{text.split(EMOJI).map((part, i) => (i % 2 ? <EmojiView key={i} value={part} size={size} /> : part))}</>;
}

const cell: CSSProperties = {
  width: '34px', height: '34px', display: 'flex', alignItems: 'center', justifyContent: 'center',
  background: 'transparent', border: 0, borderRadius: '6px', cursor: 'pointer',
};
const grid: CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: '2px' };
const heading: CSSProperties = { color: 'var(--muted)', fontSize: '11px', margin: '8px 0 4px' };

export default function EmojiPicker({ guildId, value, onChange, trigger }: {
  guildId: string;
  value?: string;
  onChange: (emoji: string) => void;
  trigger?: ReactNode;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [server, setServer] = useState<ServerEmoji[]>([]);
  const [query, setQuery] = useState('');
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    if (open || value) loadEmojis(guildId).then((list) => { if (alive) setServer(list); });
    return () => { alive = false; };
  }, [guildId, open, value]);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
    const escape = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  const pick = (emoji: string) => { onChange(emoji); setOpen(false); };
  const wanted = query.trim().toLowerCase();
  const matches = server.filter((e) => !wanted || e.name.toLowerCase().includes(wanted));
  const label = t('dash2.emoji.choose');

  return (
    <div ref={root} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        title={label}
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{ ...cell, width: 'auto', minWidth: '44px', padding: '0 10px', background: 'var(--raised)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '12px' }}
      >
        {value ? <EmojiView value={value} /> : trigger || <Icon name="plus" size={14} />}
      </button>
      {open && (
        <div style={{ position: 'absolute', zIndex: 70, top: 'calc(100% + 4px)', left: 0,width: 'min(300px, 82vw)', maxHeight: '320px', overflowY: 'auto', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px' }}>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('dash2.emoji.search')}
            aria-label={t('dash2.emoji.search')}            style={{ width: '100%', background: 'var(--bg)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '6px', padding: '6px 8px' }}
          />
          {value !== undefined && (
            <button type="button" onClick={() => pick('')} style={{ ...cell, width: 'auto', padding: '0 8px', color: 'var(--muted)', fontSize: '12px' }}>
              {t('dash2.emoji.none')}
            </button>
          )}
          <p style={heading}>{t('dash2.emoji.server')}</p>
          <div style={grid}>
            {matches.map((e) => (
              <button key={e.id} type="button" title={e.name} aria-label={e.name} onClick={() => pick(e.value)} style={cell}>
                <EmojiView value={e.value} size={24} />
              </button>
            ))}
            {matches.length === 0 && <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{t('dash2.emoji.empty')}</span>}
          </div>
          {!wanted && (
            <>
              <p style={heading}>{t('dash2.emoji.standard')}</p>
              <div style={grid}>
                {standardEmojis().map((e) => (
                  <button key={e} type="button" aria-label={e} onClick={() => pick(e)} style={cell}><EmojiView value={e} size={24} /></button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

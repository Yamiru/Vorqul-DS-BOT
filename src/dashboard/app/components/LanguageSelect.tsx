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
import { LANGUAGES, type LanguageCode } from '../../lib/languages';
import Icon from './Icon';

const bars = (a: string, b: string, c: string) => (
  <>
    <path fill={a} d="M0 0h24v16H0z" />
    <path fill={b} d="M0 5.33h24v5.34H0z" />
    <path fill={c} d="M0 10.67h24V16H0z" />
  </>
);

const FLAGS: Record<LanguageCode, ReactNode> = {
  en: (<><path fill="#012169" d="M0 0h24v16H0z" /><path stroke="#fff" strokeWidth="3.2" d="M0 0l24 16M24 0L0 16" /><path stroke="#C8102E" strokeWidth="1.2" d="M0 0l24 16M24 0L0 16" /><path stroke="#fff" strokeWidth="5.4" d="M12 0v16M0 8h24" /><path stroke="#C8102E" strokeWidth="3.2" d="M12 0v16M0 8h24" /></>),
  sk: (<>{bars('#fff', '#0B4EA2', '#EE1C25')}<path fill="#EE1C25" stroke="#fff" strokeWidth="1" d="M4.5 4h7v4.5c0 2.500-3.500 4-3.500 4s-3.500-1.500-3.500-4z" /><path stroke="#fff" strokeWidth="1" d="M8 5v6M6.2 6.7h3.6M5.8 8.6h4.4" /></>),
  cs: (<><path fill="#fff" d="M0 0h24v8H0z" /><path fill="#D7141A" d="M0 8h24v8H0z" /><path fill="#11457E" d="M0 0l12 8-12 8z" /></>),
  de: bars('#000', '#DD0000', '#FFCE00'),
  pl: (<><path fill="#fff" d="M0 0h24v8H0z" /><path fill="#DC143C" d="M0 8h24v8H0z" /></>),
  ru: bars('#fff', '#0039A6', '#D52B1E'),
  es: (<><path fill="#AA151B" d="M0 0h24v16H0z" /><path fill="#F1BF00" d="M0 4h24v8H0z" /></>),
  ja: (<><path fill="#fff" d="M0 0h24v16H0z" /><circle cx="12" cy="8" r="4.8" fill="#BC002D" /></>),
  tr: (<><path fill="#E30A17" d="M0 0h24v16H0z" /><circle cx="9" cy="8" r="4" fill="#fff" /><circle cx="10" cy="8" r="3.2" fill="#E30A17" /><path fill="#fff" d="M11.800 8l4.200-1.360-2.600 3.570V5.790L16 9.360z" /></>),
};

export function Flag({ code }: { code: LanguageCode }) {
  return (
    <svg width="18" height="12" viewBox="0 0 24 16" aria-hidden="true" style={{ flex: '0 0 auto', outline: '1px solid rgba(255,255,255,0.15)' }}>
      {FLAGS[code]}
    </svg>
  );
}

const box: CSSProperties = {
  display: 'flex', alignItems: 'center', gap: '8px', background: 'var(--surface)', color: 'var(--text)',
  border: '1px solid var(--border)', borderRadius: '8px', padding: '6px 10px', fontSize: '14px', cursor: 'pointer',
};

export default function LanguageSelect({ value, onChange, compact = false, label = 'Language' }: {
  value: string;
  onChange: (code: LanguageCode) => void;
  compact?: boolean;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const current = LANGUAGES.find((l) => l.code === value) || LANGUAGES[0];
  const name = (l: { code: string; label: string }) => (compact ? l.code.toUpperCase() : l.label);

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

  return (
    <div ref={root} style={{ position: 'relative', width: compact ? 'auto' : '100%' }}>
      <button type="button" aria-label={label} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...box, width: '100%' }}>
        <Flag code={current.code} />
        <span style={{ flex: 1, textAlign: 'left' }}>{name(current)}</span>
        <span aria-hidden="true" style={{ display: 'inline-flex', opacity: 0.6 }}><Icon name="chevronDown" size={14} /></span>
      </button>
      {open && (
        <div role="listbox" aria-label={label} style={{ position: 'absolute', zIndex: 60, top: 'calc(100% + 4px)', right: 0, minWidth: '100%', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: '8px', padding: '4px', maxHeight: '320px', overflowY: 'auto' }}>
          {LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              role="option"
              aria-selected={l.code === current.code}
              onClick={() => { onChange(l.code); setOpen(false); }}
              style={{ ...box, width: '100%', border: 0, whiteSpace: 'nowrap', background: l.code === current.code ? 'var(--raised)' : 'transparent' }}
            >
              <Flag code={l.code} />
              {name(l)}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

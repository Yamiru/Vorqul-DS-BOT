'use client';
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

import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import EmojiPicker from './EmojiPicker';
import Icon from './Icon';
import { useT } from './LanguageProvider';

interface Tool { label: string; title: string; before: string; after: string; line?: boolean }

const TOOLS: Tool[] = [
  { label: 'B', title: 'Bold', before: '**', after: '**' },
  { label: 'I', title: 'Italic', before: '*', after: '*' },
  { label: 'U', title: 'Underline', before: '__', after: '__' },
  { label: 'S', title: 'Strikethrough', before: '~~', after: '~~' },
  { label: '</>', title: 'Code', before: '`', after: '`' },
  { label: '>', title: 'Quote', before: '> ', after: '', line: true },
  { label: '-', title: 'List', before: '- ', after: '', line: true },
];

const toolBtn: CSSProperties = {
  background: 'var(--raised)', color: 'var(--text)', border: '1px solid var(--border)', borderRadius: '4px',
  padding: '2px 9px', fontSize: '12px', cursor: 'pointer', minWidth: '30px',
  // The global stylesheet stretches every input and select to the full width.
  width: 'auto', maxWidth: '200px',
};

interface Named { id: string; name: string }
export interface InsertSources { guildId: string; roles?: Named[]; textChannels?: Named[] }

export default function MarkdownField({ value, onChange, rows = 4, style, maxLength, insert, placeholder }: {
  value: string;
  onChange: (next: string) => void;
  rows?: number;
  style?: CSSProperties;
  maxLength?: number;
  insert?: InsertSources | Record<string, any>;
  placeholder?: string;
}) {
  const t = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [userId, setUserId] = useState('');

  const put = (text: string) => {
    const el = ref.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const next = value.slice(0, start) + text + value.slice(end);
    if (maxLength && next.length > maxLength) return;
    onChange(next);
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + text.length, start + text.length); });
  };

  const picker = (label: string, items: Named[] | undefined, token: (id: string) => string, prefix: string) => (
    <select value="" aria-label={label} onChange={(e) => e.target.value && put(token(e.target.value))} style={toolBtn}>
      <option value="">{label}</option>
      {(items || []).map((item) => <option key={item.id} value={item.id}>{prefix}{item.name}</option>)}
    </select>
  );

  const apply = (tool: Tool) => {
    const el = ref.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    let next: string;
    let selStart: number;
    let selEnd: number;

    if (tool.line) {
      const from = value.lastIndexOf('\n', start - 1) + 1;
      const block = value.slice(from, end);
      const prefixed = block.split('\n').map((line) => tool.before + line).join('\n');
      next = value.slice(0, from) + prefixed + value.slice(end);
      selStart = from;
      selEnd = from + prefixed.length;
    } else {
      const chosen = value.slice(start, end) || 'text';
      next = value.slice(0, start) + tool.before + chosen + tool.after + value.slice(end);
      selStart = start + tool.before.length;
      selEnd = selStart + chosen.length;
    }

    onChange(maxLength ? next.slice(0, maxLength) : next);
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(selStart, selEnd); });
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: '4px', marginBottom: '6px', flexWrap: 'wrap' }}>
        {TOOLS.map((tool) => (
          <button key={tool.title} type="button" title={tool.title} aria-label={tool.title} onClick={() => apply(tool)} style={toolBtn}>
            {tool.label}
          </button>
        ))}
        {insert && (
          <>
            <EmojiPicker guildId={insert.guildId} onChange={put} trigger={<Icon name="smile" size={16} />} />
            {picker(t('design.role'), insert.roles, (id) => `<@&${id}>`, '@')}
            {picker(t('design.channel'), insert.textChannels, (id) => `<#${id}>`, '#')}
            <input value={userId} onChange={(e) => setUserId(e.target.value.trim())} placeholder={t('design.userId')} aria-label={t('design.userId')} style={{ ...toolBtn, width: '170px', cursor: 'text' }} />
            <button type="button" disabled={!/^\d{15,25}$/.test(userId)} onClick={() => { put(`<@${userId}>`); setUserId(''); }} style={toolBtn}>{t('design.addUser')}</button>
          </>
        )}
      </div>
      <textarea
        ref={ref}
        placeholder={placeholder}
        value={value}
        rows={rows}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        style={style}
      />
    </div>
  );
}

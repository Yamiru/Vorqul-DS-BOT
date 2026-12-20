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


import { useMemo, useState } from 'react';
import { useT } from './LanguageProvider';
import Icon from './Icon';

export interface MultiSelectItem {
  id: string;
  name: string;
  color?: number;
}

interface Props {
  items: MultiSelectItem[];
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  emptyLabel?: string;
  prefix?: string;
  maxHeight?: number;
}

function roleColor(color?: number): string | undefined {
  if (!color) return undefined;
  return `#${color.toString(16).padStart(6, '0')}`;
}

export default function MultiSelect({
  items,
  value,
  onChange,
  placeholder,
  emptyLabel,
  prefix = '',
  maxHeight = 180,
}: Props) {
  const t = useT();
  const searchLabel = placeholder ?? t('common.searching');
  const noneLabel = emptyLabel ?? t('common.nothingSelected');
  const [query, setQuery] = useState('');
  const selected = Array.isArray(value) ? value : [];

  const selectedItems = useMemo(
    () => selected.map((id) => items.find((i) => i.id === id) || { id, name: id }),
    [selected, items]
  );

  const available = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => !selected.includes(i.id))
      .filter((i) => !q || i.name.toLowerCase().includes(q));
  }, [items, selected, query]);

  const add = (id: string) => onChange([...selected, id]);
  const remove = (id: string) => onChange(selected.filter((x) => x !== id));

  return (
    <div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
          marginBottom: selectedItems.length ? '8px' : 0,
        }}
      >
        {selectedItems.length === 0 && (
          <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{noneLabel}</span>
        )}
        {selectedItems.map((item) => (
          <span
            key={item.id}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: 'var(--bg)',
              border: '1px solid var(--border)',
              borderRadius: '999px',
              padding: '4px 10px',
              fontSize: '12px',
              color: roleColor((item as MultiSelectItem).color) || 'var(--text)',
            }}
          >
            {prefix}
            {item.name}
            <button
              type="button"
              onClick={() => remove(item.id)}
              aria-label={t('app.multi.remove', { name: item.name })}
              style={{
                background: 'none',
                border: 'none',
                color: 'var(--muted)',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                padding: 0,
              }}
            >
              <Icon name="close" size={13} />
            </button>
          </span>
        ))}
      </div>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={searchLabel}
        style={{
          backgroundColor: 'var(--bg)',
          border: '1px solid var(--border)',
          borderRadius: '6px',
          padding: '8px 10px',
          color: 'var(--text)',
          fontSize: '13px',
          width: '100%',
          marginBottom: '6px',
        }}
      />

      <div
        style={{
          maxHeight: `${maxHeight}px`,
          overflowY: 'auto',
          border: '1px solid var(--border)',
          borderRadius: '6px',
          backgroundColor: 'var(--bg)',
        }}
      >
        {available.length === 0 && (
          <div style={{ padding: '10px', color: 'var(--muted)', fontSize: '12px' }}>
            {t('app.multi.nothingMore')}
          </div>
        )}
        {available.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => add(item.id)}
            style={{
              display: 'block',
              width: '100%',
              textAlign: 'left',
              background: 'none',
              border: 'none',
              borderBottom: '1px solid var(--border)',
              padding: '8px 10px',
              color: roleColor(item.color) || 'var(--text)',
              fontSize: '13px',
              cursor: 'pointer',
            }}
          >
            {prefix}
            {item.name}
          </button>
        ))}
      </div>
    </div>
  );
}

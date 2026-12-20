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
import { useT } from '../../../../components/LanguageProvider';
import type { SettingsTabProps } from './types';
import { botMessages } from '../../../../../lib/i18n';
import { BOT_TEXTS } from '../../../../../../shared/botTexts';

export default function TextsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, inputStyle, labelStyle, settings, updateSettings } = ctx;
  const [group, setGroup] = useState('orders');
  const [query, setQuery] = useState('');

  const all = useMemo(
    () => Object.entries({ ...botMessages(settings.language || 'en'), ...BOT_TEXTS }) as [string, string][],
    [settings.language],
  );
  const groups = [...new Set([...Object.keys(BOT_TEXTS), ...all.map(([k]) => k)].map((k) => k.split('.')[0]))];
  const custom: Record<string, string> = settings.customTexts || {};
  const wanted = query.trim().toLowerCase();
  const shown = all.filter(([key, text]) => (wanted
    ? `${key} ${text} ${custom[key] || ''}`.toLowerCase().includes(wanted)
    : key.startsWith(`${group}.`))).slice(0, 150);

  return (
    <div style={cardStyle}>
      <h3 style={{ color: 'var(--text)', fontWeight: 600, marginBottom: '8px' }}>{t('dash2.texts.tab')}</h3>
      <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>{t('dash2.texts.intro')}</p>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
        <select value={group} onChange={(e) => { setGroup(e.target.value); setQuery(''); }} aria-label={t('dash2.texts.group')} style={{ ...inputStyle, width: '200px' }}>
          {groups.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <input type="text" data-no-emoji="true" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('dash2.texts.search')} aria-label={t('dash2.texts.search')} style={{ ...inputStyle, flex: 1, minWidth: '180px' }} />
      </div>
      <div style={{ display: 'grid', gap: '12px' }}>
        {shown.map(([key, text]) => (
          <div key={key}>
            <label style={{ ...labelStyle, wordBreak: 'break-all' }} htmlFor={`text-${key}`}>{key}</label>
            <textarea
              id={`text-${key}`}
              rows={Math.min(4, text.split('\n').length)}
              maxLength={1900}
              value={custom[key] || ''}
              placeholder={text}
              onChange={(e) => updateSettings('customTexts', { ...custom, [key]: e.target.value })}
              style={inputStyle}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

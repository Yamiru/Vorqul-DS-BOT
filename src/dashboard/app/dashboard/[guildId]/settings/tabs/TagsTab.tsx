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

import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';
import Icon from '../../../../components/Icon';

export default function TagsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnDanger, btnSecondary, cardStyle, inputStyle, roles, settings, updateSettings } = ctx;
  const tags: any[] = settings.tags || [];

  const patch = (i: number, field: string, value: string) => {
    const next = tags.map((tag, idx) => (idx === i ? { ...tag, [field]: value } : tag));
    updateSettings('tags', next);
  };

  return (
    <>
            <div style={cardStyle}>
              <h3 style={{ color: 'var(--text)', marginBottom: '16px', fontWeight: '600' }}>{t('tabsB.tags.title')}</h3>
              <p style={{ color: 'var(--muted)', fontSize: '13px', marginBottom: '8px' }}>{t('tabsB.tags.hint')}</p>
              <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px', fontFamily: 'var(--mono)' }}>{t('tabsB.tags.vars')}</p>
              {tags.map((tag: any, i: number) => (
                <div key={i} style={{ marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid var(--border)' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '100px 1fr auto', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                    <input type="text" value={tag.name} onChange={(e) => patch(i, 'name', e.target.value)} placeholder={t('tabsB.tags.namePh')} style={inputStyle} />
                    <input type="text" value={tag.content} onChange={(e) => patch(i, 'content', e.target.value)} placeholder={t('tabsB.tags.contentPh')} style={inputStyle} />
                    <button onClick={() => updateSettings('tags', tags.filter((_: any, idx: number) => idx !== i))} style={btnDanger} aria-label={t('cfg.links.remove')}><Icon name="close" size={14} /></button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    <select value={tag.requireRole || ''} onChange={(e) => patch(i, 'requireRole', e.target.value)} style={inputStyle} aria-label={t('tabsB.tags.requireRole')}>
                      <option value="">{t('tabsB.tags.requireRole')}: {t('tabsB.tags.anyone')}</option>
                      {(roles || []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                    <select value={tag.giveRole || ''} onChange={(e) => patch(i, 'giveRole', e.target.value)} style={inputStyle} aria-label={t('tabsB.tags.giveRole')}>
                      <option value="">{t('tabsB.tags.giveRole')}: {t('tabsB.tags.none')}</option>
                      {(roles || []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                  </div>
                </div>
              ))}
              <button onClick={() => updateSettings('tags', [...tags, { name: '', content: '' }])} style={btnSecondary}>{t('tabsB.common.add')}</button>
            </div>
    </>
  );
}

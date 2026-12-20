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

import { useCallback, useEffect, useState } from 'react';
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';
import { PANEL_SECTIONS } from '@shared/panelAccess';

interface HistoryRow { id: string; actor: string; at: string; keys: string[] }

const heading = { color: 'var(--text)', fontWeight: '600', marginBottom: '8px' } as const;
const hint = { color: 'var(--muted)', fontSize: '13px', marginBottom: '16px' } as const;
const row = { display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', marginBottom: '8px' } as const;

export default function ExtrasTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnDanger, btnSecondary, cardStyle, categories, fetchData, guildId, inputStyle, labelStyle, roles, settings, updateSettings } = ctx;

  const limited = !!settings._access;
  const modmail = settings.modmail || {};
  const rules: { roleId: string; sections: string[] }[] = Array.isArray(settings.panelAccess) ? settings.panelAccess : [];

  const [history, setHistory] = useState<HistoryRow[]>([]);
  const [note, setNote] = useState('');

  const loadHistory = useCallback(async () => {
    if (limited) return;
    try {
      const res = await fetch(`/api/guilds/${guildId}/settings/history`);
      if (res.ok) setHistory((await res.json()).history || []);
    } catch (error) {
      console.debug('ExtrasTab: suppressed error', error);
    }
  }, [guildId, limited]);

  useEffect(() => { loadHistory(); }, [loadHistory]);

  const revert = async (id: string) => {
    if (!window.confirm(t('extras.history.confirm'))) return;
    const res = await fetch(`/api/guilds/${guildId}/settings/history`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id })
    });
    setNote(res.ok ? t('extras.history.reverted') : t('extras.history.failed'));
    if (res.ok) { await fetchData(); await loadHistory(); }
  };

  const setRule = (i: number, next: { roleId: string; sections: string[] }) =>
    updateSettings('panelAccess', rules.map((r, idx) => (idx === i ? next : r)));

  const sectionLabel = (id: string) => (id === 'modmail' ? t('extras.modmail.title') : t(`sx.settings.tab.${id}`));
  const freeRoles = (roles || []).filter((r: any) => !rules.some((x) => x.roleId === r.id));

  return (
    <>
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <h3 style={heading}>{t('extras.modmail.title')}</h3>
          <input type="checkbox" checked={!!modmail.enabled} onChange={() => updateSettings('modmail.enabled', !modmail.enabled)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
        </div>
        <p style={hint}>{t('extras.modmail.intro')}</p>
        <div style={{ display: 'grid', gap: '12px' }}>
          <div>
            <label style={labelStyle}>{t('extras.modmail.category')}</label>
            <select value={modmail.categoryId || ''} onChange={(e) => updateSettings('modmail.categoryId', e.target.value)} style={inputStyle}>
              <option value="">{t('tabsB.common.select')}</option>
              {(categories || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>{t('extras.modmail.staffRole')}</label>
            <select value={modmail.staffRoleId || ''} onChange={(e) => updateSettings('modmail.staffRoleId', e.target.value)} style={inputStyle}>
              <option value="">{t('tabsB.common.select')}</option>
              {(roles || []).map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>{t('extras.modmail.logChannel')}</label>
            <select value={modmail.logChannelId || ''} onChange={(e) => updateSettings('modmail.logChannelId', e.target.value)} style={inputStyle}>
              <option value="">{t('tabsB.common.none')}</option>
              {(ctx.textChannels || []).map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={labelStyle}>{t('extras.modmail.blocked')}</label>
            <input
              key={(modmail.blocked || []).join(',')}
              type="text"
              defaultValue={(modmail.blocked || []).join(', ')}
              onBlur={(e) => updateSettings('modmail.blocked', e.target.value.split(/[\s,]+/).filter((id: string) => /^\d{5,25}$/.test(id)))}
              style={inputStyle}
              placeholder="123456789012345678, 223456789012345678"
            />
          </div>
        </div>
      </div>

      {!limited && (
        <>
          {settings._canEditAccess !== false && <div style={cardStyle}>
            <h3 style={heading}>{t('extras.access.title')}</h3>
            <p style={hint}>{t('extras.access.intro')}</p>
            {rules.map((rule, i) => (
              <div key={rule.roleId} style={{ marginBottom: '16px', paddingBottom: '16px', borderBottom: '1px solid var(--border)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <strong style={{ color: 'var(--text)', fontWeight: 500 }}>{(roles || []).find((r: any) => r.id === rule.roleId)?.name || rule.roleId}</strong>
                  <button onClick={() => updateSettings('panelAccess', rules.filter((_, idx) => idx !== i))} style={btnDanger}>{t('extras.access.remove')}</button>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '6px' }}>
                  {Object.keys(PANEL_SECTIONS).map((id) => (
                    <label key={id} style={{ ...row, marginBottom: 0 }}>
                      <input
                        type="checkbox"
                        checked={rule.sections.includes(id)}
                        onChange={() => setRule(i, { ...rule, sections: rule.sections.includes(id) ? rule.sections.filter((s) => s !== id) : [...rule.sections, id] })}
                        style={{ accentColor: 'var(--accent)' }}
                      />
                      <span style={{ color: 'var(--text)', fontSize: '13px' }}>{sectionLabel(id)}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <select value="" onChange={(e) => e.target.value && updateSettings('panelAccess', [...rules, { roleId: e.target.value, sections: [] }])} style={inputStyle} aria-label={t('extras.access.add')}>
              <option value="">{t('extras.access.add')}</option>
              {freeRoles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </div>}

          <div style={cardStyle}>
            <h3 style={heading}>About &amp; Security Notes</h3>
            <p style={hint}>
              Bot &amp; Dashboard security checklist for production:
            </p>
            <ul style={{ color: 'var(--muted)', fontSize: '13px', paddingLeft: '18px', lineHeight: '1.7', margin: 0 }}>
              <li>Set <code style={{ color: 'var(--text)' }}>SETUP_CHECK_ENABLED=false</code> in <code style={{ color: 'var(--text)' }}>.env</code> once initial setup is finished to disable <code style={{ color: 'var(--text)' }}>/api/setup-check</code>.</li>
              <li>Set <code style={{ color: 'var(--text)' }}>ALLOWED_IDS</code> (or <code style={{ color: 'var(--text)' }}>ALLOWED_EMAILS</code>) in <code style={{ color: 'var(--text)' }}>.env</code> to restrict dashboard logins and prevent admins from inviting the bot to other servers.</li>
              <li>Use <code style={{ color: 'var(--text)' }}>DATABASE_TYPE=mysql</code> for larger communities and concurrent bot + dashboard writes.</li>
            </ul>
          </div>

          <div style={cardStyle}>
            <h3 style={heading}>{t('extras.history.title')}</h3>
            <p style={hint}>{t('extras.history.intro')}</p>
            {note && <p role="status" style={{ color: 'var(--ok)', marginBottom: '12px' }}>{note}</p>}
            {history.length === 0 && <p style={{ color: 'var(--muted)', fontSize: '13px' }}>{t('extras.history.empty')}</p>}
            {history.map((h) => (
              <div key={h.id} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) auto', gap: '12px', alignItems: 'center', padding: '10px 0', borderTop: '1px solid var(--border)' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ color: 'var(--text)', fontSize: '13px', overflowWrap: 'anywhere' }}>{h.keys.join(', ')}</div>
                  <div style={{ color: 'var(--muted)', fontSize: '12px', fontFamily: 'var(--mono)' }}>{h.at.slice(0, 16).replace('T', ' ')} · {t('extras.history.by', { actor: h.actor })}</div>
                </div>
                <button onClick={() => revert(h.id)} style={btnSecondary}>{t('extras.history.revert')}</button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  );
}

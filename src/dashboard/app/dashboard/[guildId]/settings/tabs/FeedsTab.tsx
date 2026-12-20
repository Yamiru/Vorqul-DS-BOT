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

import { useState } from 'react';
import { useT } from '../../../../components/LanguageProvider';
import Icon from '../../../../components/Icon';
import type { SettingsTabProps } from './types';

export default function FeedsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnDanger, btnSecondary, cardStyle, guildId, inputStyle, labelStyle, roles, settings, textChannels, updateSettings } = ctx;
  const feeds: any[] = settings.feeds || [];
  const change = (i: number, patch: Record<string, unknown>) => updateSettings('feeds', feeds.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));
  const [forcing, setForcing] = useState<number | null>(null);
  const [forceMsg, setForceMsg] = useState<{ index: number; kind: 'ok' | 'error'; text: string } | null>(null);

  const forceSend = async (i: number) => {
    setForcing(i);
    setForceMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/feeds/force`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ index: i })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setForceMsg({ index: i, kind: 'error', text: data.error || t('tabsA.feeds.forceError') });
        return;
      }
      setForceMsg({ index: i, kind: 'ok', text: t('tabsA.feeds.forceSent', { title: data.title || '' }) });
    } catch {
      setForceMsg({ index: i, kind: 'error', text: t('tabsA.feeds.forceError') });
    } finally {
      setForcing(null);
    }
  };

  return (
    <>
      <div style={cardStyle}>
        <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
          <input type="checkbox" checked={!!settings.autoPublish?.enabled} onChange={() => updateSettings('autoPublish.enabled', !settings.autoPublish?.enabled)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
          <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('dash2.publish.enable')}</span>
        </label>
        <p style={{ color: 'var(--muted)', fontSize: '12px', marginTop: '6px' }}>{t('dash2.publish.hint')}</p>
      </div>
            <div style={cardStyle}>
              <h3 style={{ color: 'var(--text)', marginBottom: '16px', fontWeight: '600' }}>{t('tabsA.feeds.title')}</h3>
              <p style={{ color: 'var(--muted)', fontSize: '13px', marginBottom: '16px' }}>{t('tabsA.feeds.intro')}</p>
              {feeds.map((feed: any, i: number) => {
                const mode = feed.mode || 'new';
                const ready = !!feed.url && !!feed.channel && forcing !== i;
                return (
                  <div key={i} style={{ border: '1px solid var(--border)', padding: '16px', marginBottom: '14px', display: 'grid', gap: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px' }}>
                      <label style={labelStyle}>{t('tabsA.feeds.urlPlaceholder')}
                        <input type="url" value={feed.url || ''} onChange={(e) => change(i, { url: e.target.value })} placeholder="https://example.com/feed.xml" style={inputStyle} />
                      </label>
                      <label style={labelStyle}>{t('tabsA.feeds.channel')}
                        <select value={feed.channel || ''} onChange={(e) => change(i, { channel: e.target.value })} style={inputStyle}>
                          <option value="">{t('tabsA.feeds.channel')}</option>
                          {textChannels.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
                        </select>
                      </label>
                      <label style={labelStyle}>{t('tabsA.feeds.mode')}
                        <select value={mode} onChange={(e) => change(i, { mode: e.target.value })} style={inputStyle}>
                          <option value="new">{t('tabsA.feeds.modeNew')}</option>
                          <option value="interval">{t('tabsA.feeds.modeInterval')}</option>
                          <option value="daily">{t('tabsA.feeds.modeDaily')}</option>
                        </select>
                      </label>
                      {mode === 'interval' && (
                        <label style={labelStyle}>{t('tabsA.feeds.minutes')}
                          <input type="number" min={5} max={10080} value={feed.interval ?? 60} onChange={(e) => change(i, { interval: Number(e.target.value) })} style={inputStyle} />
                        </label>
                      )}
                      {mode === 'daily' && (
                        <label style={labelStyle}>{t('tabsA.feeds.time', { zone: settings.timezone || 'Europe/Bratislava' })}
                          <input type="time" value={feed.time || '09:00'} onChange={(e) => change(i, { time: e.target.value })} style={inputStyle} />
                        </label>
                      )}
                      <label style={labelStyle}>{t('tabsA.feeds.mention')}
                        <select value={feed.mention || ''} onChange={(e) => change(i, { mention: e.target.value })} style={inputStyle}>
                          <option value="">{t('tabsB.common.none')}</option>
                          {roles.map((r: any) => <option key={r.id} value={r.id}>@{r.name}</option>)}
                        </select>
                      </label>
                      <label style={labelStyle}>{t('tabsA.feeds.message')}
                        <input type="text" maxLength={500} value={feed.message || ''} onChange={(e) => change(i, { message: e.target.value })} style={inputStyle} />
                      </label>
                    </div>
                    {mode !== 'new' && (
                      <label style={{ display: 'flex', gap: '10px', alignItems: 'center', color: 'var(--text-soft)', fontSize: '14px' }}>
                        <input type="checkbox" checked={!!feed.repeat} onChange={(e) => change(i, { repeat: e.target.checked })} />
                        {t('tabsA.feeds.repeat')}
                      </label>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center' }}>
                      <label style={{ display: 'flex', gap: '10px', alignItems: 'center', color: 'var(--text)', fontSize: '14px', marginRight: 'auto' }}>
                        <input type="checkbox" checked={feed.enabled !== false} onChange={(e) => change(i, { enabled: e.target.checked })} />
                        {t('tabsA.feeds.enabled')}
                      </label>
                      <button type="button" onClick={() => forceSend(i)} disabled={!ready} style={{ ...btnSecondary, opacity: ready ? 1 : 0.6 }} title={t('tabsA.feeds.forceHint')}>
                        {t('tabsA.feeds.force')}
                      </button>
                      <button type="button" onClick={() => updateSettings('feeds', feeds.filter((_, idx) => idx !== i))} style={btnDanger} aria-label={t('tabsA.feeds.remove')}><Icon name="close" size={14} /></button>
                    </div>
                    {forceMsg?.index === i && (
                      <p role="status" style={{ fontSize: '13px', color: forceMsg.kind === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>{forceMsg.text}</p>
                    )}
                  </div>
                );
              })}
              <button type="button" onClick={() => updateSettings('feeds', [...feeds, { url: '', channel: '', mode: 'new', enabled: true }])} style={btnSecondary}>{t('tabsA.autoresponse.add')}</button>
            </div>
    </>
  );
}

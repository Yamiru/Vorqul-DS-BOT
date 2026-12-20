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
import EmojiPicker from '../../../../components/EmojiPicker';
import MultiSelect from '../../../../components/MultiSelect';
import MessageDesigner from '../../../../components/MessageDesigner';
import { TICKET_PANEL } from '@shared/panelDesign';
import MarkdownField from '../../../../components/MarkdownField';
import SupportCard from './SupportCard';
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';
import Icon from '../../../../components/Icon';

export default function TicketsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnDanger, btnPrimary, btnSecondary, cardStyle, categories, deployPanel, inputStyle, labelStyle, roles, settings, textChannels, updateSettings , guildId } = ctx;
  const [sending, setSending] = useState(false);

  const handleSend = async () => {
    if (sending) return;
    setSending(true);
    try {
      // The bot reads the categories and roles from the saved settings.
      const saved = await fetch(`/api/guilds/${guildId}/settings`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...settings, channelScopes: undefined }),
      }).catch(() => null);
      if (!saved?.ok) { alert(t('sx.settings.saveError')); return; }
      await deployPanel(t('tabsB.tickets.panelName'), 'tickets/deploy', settings.tickets);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
            <div>
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsB.tickets.title')}</h3>
                  <input type="checkbox" checked={settings.tickets?.enabled || false} onChange={() => updateSettings('tickets.enabled', !settings.tickets?.enabled)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
                </div>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div><label style={labelStyle}>{t('tabsB.tickets.panelChannel')}</label>
                      <select value={settings.tickets?.panelChannel || ''} onChange={(e) => updateSettings('tickets.panelChannel', e.target.value || null)} style={inputStyle}>
                        <option value="">{t('tabsB.common.select')}</option>
                        {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                      </select>
                    </div>
                    <div><label style={labelStyle}>{t('tabsB.tickets.ticketCategory')}</label>
                      <select value={settings.tickets?.categoryId || ''} onChange={(e) => updateSettings('tickets.categoryId', e.target.value || null)} style={inputStyle}>
                        <option value="">{t('tabsB.common.select')}</option>
                        {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                  </div>
                  <div><label style={labelStyle}>{t('tabsB.common.supportRole')}</label>
                    <MultiSelect items={roles} value={settings.tickets?.supportRoles || []} onChange={(v) => updateSettings('tickets.supportRoles', v)} placeholder={t('tabsB.common.searchRole')} emptyLabel={t('tabsB.tickets.noSupportRole')} prefix="@" maxHeight={140} />
                  </div>
                  <div><label style={labelStyle}>{t('tabsB.tickets.transcriptChannel')}</label>
                    <select value={settings.tickets?.transcriptChannel || ''} onChange={(e) => updateSettings('tickets.transcriptChannel', e.target.value || null)} style={inputStyle}>
                      <option value="">{t('tabsB.common.none')}</option>
                      {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                    </select>
                  </div>
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                      <input type="checkbox" checked={settings.tickets?.limitEnabled !== false} onChange={() => updateSettings('tickets.limitEnabled', settings.tickets?.limitEnabled === false)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
                      <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('tabsB.tickets.maxPerUser')}</span>
                    </label>
                    {settings.tickets?.limitEnabled !== false && (
                      <input type="number" min={1} max={10} value={settings.tickets?.maxTicketsPerUser || 1} onChange={(e) => updateSettings('tickets.maxTicketsPerUser', Math.max(1, parseInt(e.target.value) || 1))} style={{ ...inputStyle, width: '90px' }} />
                    )}
                  </div>
                </div>
              </div>
              <div style={{ ...cardStyle, display: 'grid', gap: '10px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={!!settings.tickets?.askReason} onChange={() => updateSettings('tickets.askReason', !settings.tickets?.askReason)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
                  <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('dash2.tickets.askReason')}</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={!!settings.tickets?.dmTranscript} onChange={() => updateSettings('tickets.dmTranscript', !settings.tickets?.dmTranscript)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
                  <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('dash2.tickets.dmTranscript')}</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={!!settings.tickets?.priorityEnabled} onChange={() => updateSettings('tickets.priorityEnabled', !settings.tickets?.priorityEnabled)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
                  <span style={{ color: 'var(--text)', fontSize: '13px' }}>Enable ticket priority (Low / Medium / High / Urgent)</span>
                </label>
              </div>

              <SupportCard ctx={ctx} kind="tickets" />

              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '12px', fontWeight: '600' }}>{t('tabsB.tickets.panel')}</h3>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <MessageDesigner ctx={ctx} path="tickets.design" value={settings.tickets?.design} base={{
                    title: settings.tickets?.panelTitle || TICKET_PANEL.title,
                    description: settings.tickets?.panelDescription || TICKET_PANEL.description,
                    color: parseInt(String(settings.tickets?.panelColor || '').replace('#', ''), 16) || TICKET_PANEL.color,
                    footer: TICKET_PANEL.footer,
                    button: settings.tickets?.categories?.length ? undefined : settings.tickets?.buttonText || TICKET_PANEL.button,
                  }} />
                  <div><label style={labelStyle}>{t('tabsB.tickets.welcomeInTicket')}</label><MarkdownField insert={ctx} value={settings.tickets?.welcomeMessage || ''} onChange={(v) => updateSettings('tickets.welcomeMessage', v)} rows={2} style={inputStyle} placeholder={t('tabsB.tickets.welcomePh')} /></div>
                </div>

                <div style={{ marginTop: '18px', borderTop: '1px solid var(--border)', paddingTop: '14px' }}>
                  <h4 style={{ color: 'var(--text)', marginBottom: '6px', fontWeight: '600' }}>{t('tabsB.tickets.categoriesTitle')}</h4>
                  <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '12px' }}>{t('tabsB.tickets.categoriesHint')}</p>
                  {(settings.tickets?.categories || []).map((cat: any, i: number) => (
                    <div key={i} style={{ ...cardStyle, marginBottom: '10px', padding: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 80px', gap: '8px', marginBottom: '8px' }}>
                        <div><label style={labelStyle}>{t('tabsB.tickets.buttonName')}</label><input type="text" value={cat.label || ''} onChange={(e) => { const cs = [...(settings.tickets?.categories || [])]; cs[i] = { ...cs[i], label: e.target.value }; updateSettings('tickets.categories', cs); }} style={inputStyle} placeholder={t('tabsB.tickets.defaultCategoryLabel')} /></div>
                        <div><label style={labelStyle}>{t('tabsB.common.emoji')}</label><div><EmojiPicker guildId={guildId} value={cat.emoji || ''} onChange={(v) => { const cs = [...(settings.tickets?.categories || [])]; cs[i] = { ...cs[i], emoji: v }; updateSettings('tickets.categories', cs); }} /></div></div>
                      </div>
                      <div style={{ marginBottom: '8px' }}><label style={labelStyle}>{t('tabsB.tickets.discordCategory')}</label>
                        <select value={cat.categoryId || ''} onChange={(e) => { const cs = [...(settings.tickets?.categories || [])]; cs[i] = { ...cs[i], categoryId: e.target.value || null }; updateSettings('tickets.categories', cs); }} style={inputStyle}>
                          <option value="">{t('tabsB.tickets.defaultOption')}</option>
                          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                      </div>
                      <div style={{ marginBottom: '8px' }}><label style={labelStyle}>{t('tabsB.common.supportRole')}</label>
                        <MultiSelect items={roles} value={cat.supportRoles || []} onChange={(v) => { const cs = [...(settings.tickets?.categories || [])]; cs[i] = { ...cs[i], supportRoles: v }; updateSettings('tickets.categories', cs); }} placeholder={t('tabsB.common.searchRole')} emptyLabel={t('tabsB.tickets.perMainSettings')} prefix="@" maxHeight={120} />
                      </div>
                      <div style={{ marginBottom: '8px' }}><label style={labelStyle}>{t('tickets.welcomeMessage')}</label><MarkdownField insert={ctx} value={cat.welcomeMessage || ''} onChange={(v) => { const cs = [...(settings.tickets?.categories || [])]; cs[i] = { ...cs[i], welcomeMessage: v }; updateSettings('tickets.categories', cs); }} rows={2} style={inputStyle} placeholder={t('tabsB.tickets.welcomePh')} /></div>
                      <button onClick={() => updateSettings('tickets.categories', (settings.tickets?.categories || []).filter((_: any, idx: number) => idx !== i))} style={btnDanger}><Icon name="close" size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />{t('tabsB.tickets.removeCategory')}</button>
                    </div>
                  ))}
                  <button onClick={() => updateSettings('tickets.categories', [...(settings.tickets?.categories || []), { label: t('tabsB.tickets.defaultCategoryLabel'), emoji: '🎫', categoryId: '', supportRoles: [], welcomeMessage: '' }])} style={btnSecondary}>{t('tabsB.tickets.addCategory')}</button>
                </div>

                <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '14px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={!!settings.publicPages?.transcripts} onChange={() => updateSettings('publicPages.transcripts', !settings.publicPages?.transcripts)} style={{ accentColor: 'var(--accent)' }} />
                  <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('extras.public.transcripts')}</span>
                </label>
                <p style={{ color: 'var(--muted)', fontSize: '12px', margin: '4px 0 0 24px' }}>{t('extras.public.transcriptsHint')}</p>

                <button onClick={handleSend} disabled={sending} style={{ ...btnPrimary, marginTop: '16px', opacity: sending ? 0.6 : 1 }}>{sending ? t('tabsB.common.sending') : <><Icon name="send" size={14} /> {t('tabsB.tickets.sendPanel')}</>}</button>
              </div>
            </div>
    </>
  );
}

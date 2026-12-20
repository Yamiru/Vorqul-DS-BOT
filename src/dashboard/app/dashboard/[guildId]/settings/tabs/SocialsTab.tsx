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


import ListInput from '../../../../components/ListInput';
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';

export default function SocialsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, inputStyle, labelStyle, roles, settings, textChannels, updateSettings } = ctx;

  return (
    <>
            <div style={{ display: 'grid', gap: '16px' }}>
              <p style={{ color: 'var(--muted)', fontSize: '13px', margin: 0 }}>{t('tabsB.socials.intro')}</p>
              {[
                { key: 'youtube', label: 'YouTube', accLabel: t('tabsB.socials.accYoutube'), accPh: 'UC...' },
                { key: 'twitch', label: 'Twitch', accLabel: t('tabsB.socials.accTwitch'), accPh: 'shroud' },
                { key: 'reddit', label: 'Reddit', accLabel: t('tabsB.socials.accReddit'), accPh: 'gaming' },
                { key: 'rss', label: 'RSS', accLabel: t('tabsB.socials.accRss'), accPh: 'https://example.com/feed.xml' },
              ].map((net) => {
                const cfg: any = (settings.socials?.[net.key]) || {};
                return (
                  <div key={net.key} style={cardStyle}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: cfg.enabled ? '14px' : '0' }}>
                      <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{net.label}</h3>
                      <input type="checkbox" checked={!!cfg.enabled} onChange={() => updateSettings(`socials.${net.key}.enabled`, !cfg.enabled)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
                    </div>
                    {cfg.enabled && (
                      <div style={{ display: 'grid', gap: '12px' }}>
                        <div><label style={labelStyle}>{t('tabsB.socials.notifChannel')}</label>
                          <select value={cfg.channel || ''} onChange={(e) => updateSettings(`socials.${net.key}.channel`, e.target.value || null)} style={inputStyle}>
                            <option value="">{t('tabsB.common.select')}</option>
                            {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                          </select>
                        </div>
                        <div><label style={labelStyle}>{net.accLabel}</label>
                          <ListInput value={cfg.accounts || []} onChange={(v) => updateSettings(`socials.${net.key}.accounts`, v)} rows={3} style={inputStyle} placeholder={net.accPh} />
                        </div>
                        <div><label style={labelStyle}>{t('tabsB.socials.mentionRole')}</label>
                          <select value={cfg.mention || ''} onChange={(e) => updateSettings(`socials.${net.key}.mention`, e.target.value || null)} style={inputStyle}>
                            <option value="">{t('tabsB.common.none')}</option>
                            {roles.map(r => <option key={r.id} value={r.id}>@{r.name}</option>)}
                          </select>
                        </div>
                        <div><label style={labelStyle}>{t('tabsB.socials.customMessage')}</label>
                          <input type="text" value={cfg.message || ''} onChange={(e) => updateSettings(`socials.${net.key}.message`, e.target.value)} style={inputStyle} placeholder={t('tabsB.socials.customPh')} />
                        </div>
                        {net.key === 'twitch' && (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '12px', paddingTop: '6px', borderTop: '1px solid var(--border)' }}>
                            <div>
                              <label style={labelStyle}>Twitch Client ID</label>
                              <input
                                type="text"
                                value={cfg.clientId || ''}
                                onChange={(e) => updateSettings('socials.twitch.clientId', e.target.value)}
                                style={inputStyle}
                                placeholder="dev.twitch.tv Client ID"
                                autoComplete="off"
                              />
                            </div>
                            <div>
                              <label style={labelStyle}>Twitch Client Secret</label>
                              <input
                                type="password"
                                value={cfg.clientSecret || ''}
                                onChange={(e) => updateSettings('socials.twitch.clientSecret', e.target.value)}
                                style={inputStyle}
                                placeholder="dev.twitch.tv Client Secret"
                                autoComplete="off"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
    </>
  );
}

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

import MultiSelect from '../../../../components/MultiSelect';
import { translate, isLanguageCode, DEFAULT_LANGUAGE } from '../../../../../lib/i18n';
import MessageDesigner from '../../../../components/MessageDesigner';
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';
import Icon from '../../../../components/Icon';

export default function LevelingTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnDanger, btnSecondary, cardStyle, guildId, inputStyle, labelStyle, roles, settings, textChannels, updateSettings } = ctx;
  const pub = settings.publicPages || {};
  const origin = typeof window === 'undefined' ? '' : window.location.origin;

  return (
    <>
            <div>
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                  <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsB.leveling.title')}</h3>
                  <input type="checkbox" checked={settings.leveling?.enabled || false} onChange={() => updateSettings('leveling.enabled', !settings.leveling?.enabled)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.leveling.xpMin')}</label><input type="number" value={settings.leveling?.xpMin ?? 15} onChange={(e) => updateSettings('leveling.xpMin', parseInt(e.target.value) || 0)} style={inputStyle} /></div>
                  <div><label style={labelStyle}>{t('tabsB.leveling.xpMax')}</label><input type="number" value={settings.leveling?.xpMax ?? 25} onChange={(e) => updateSettings('leveling.xpMax', parseInt(e.target.value) || 0)} style={inputStyle} /></div>
                  <div><label style={labelStyle}>{t('tabsB.leveling.cooldown')}</label><input type="number" value={settings.leveling?.xpCooldown ?? 60} onChange={(e) => updateSettings('leveling.xpCooldown', parseInt(e.target.value) || 0)} style={inputStyle} /></div>
                  <div><label style={labelStyle}>{t('tabsB.leveling.voiceXpPerMin')}</label><input type="number" value={settings.leveling?.voiceXpPerMinute ?? 5} onChange={(e) => updateSettings('leveling.voiceXpPerMinute', parseInt(e.target.value) || 0)} style={inputStyle} /></div>
                  <div><label style={labelStyle}>{t('tabsB.leveling.multiplier')}</label><input type="number" step="0.1" value={settings.leveling?.xpMultiplier || 1} onChange={(e) => updateSettings('leveling.xpMultiplier', parseFloat(e.target.value))} style={inputStyle} /></div>
                  <div><label style={labelStyle}>{t('tabsB.leveling.maxLevel')}</label><input type="number" value={settings.leveling?.maxLevel || 100} onChange={(e) => updateSettings('leveling.maxLevel', parseInt(e.target.value))} style={inputStyle} /></div>
                </div>
                <div style={{ marginTop: '12px' }}><label style={labelStyle}>{t('tabsB.leveling.levelUpChannel')}</label>
                  <select value={settings.leveling?.levelUpChannel || ''} onChange={(e) => updateSettings('leveling.levelUpChannel', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.leveling.sameChannel')}</option>
                    <option value="dm">{t('tabsB.leveling.dm')}</option>
                    <option value="disabled">{t('tabsB.leveling.disabled')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                <p style={{ color: 'var(--muted)', fontSize: '12px', margin: '12px 0 0' }}>{t('design.levelVars', { vars: '{user} {username} {level} {server} {avatar}' })}</p>
                <MessageDesigner ctx={ctx} path="leveling.levelUpDesign" value={settings.leveling?.levelUpDesign} base={{
                  title: '',
                  description: settings.leveling?.levelUpMessage || translate('leveling.levelUp', isLanguageCode(settings.language) ? settings.language : DEFAULT_LANGUAGE),
                  color: 0x57f287,
                }} />
                <h4 style={{ color: 'var(--text)', margin: '16px 0 8px', fontWeight: '600' }}>{t('design.boosts')}</h4>
                {(settings.leveling?.roleMultipliers || []).map((boost: any, i: number) => {
                  const boosts = settings.leveling.roleMultipliers;
                  const change = (patch: object) => updateSettings('leveling.roleMultipliers', boosts.map((b: any, j: number) => (j === i ? { ...b, ...patch } : b)));
                  return (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 90px auto', gap: '8px', marginBottom: '8px' }}>
                      <select aria-label={t('design.role')} value={boost.roleId || ''} onChange={(e) => change({ roleId: e.target.value })} style={inputStyle}>
                        <option value="">{t('design.role')}</option>
                        {roles.map((r: any) => <option key={r.id} value={r.id}>{r.name}</option>)}
                      </select>
                      <input aria-label={t('design.multiplier')} type="number" min={0.1} max={10} step={0.1} value={boost.multiplier ?? 2} onChange={(e) => change({ multiplier: parseFloat(e.target.value) || 0 })} style={inputStyle} />
                      <button type="button" onClick={() => updateSettings('leveling.roleMultipliers', boosts.filter((_: any, j: number) => j !== i))} style={btnDanger}>{t('design.remove')}</button>
                    </div>
                  );
                })}
                <button type="button" onClick={() => updateSettings('leveling.roleMultipliers', [...(settings.leveling?.roleMultipliers || []), { roleId: '', multiplier: 2 }])} style={btnSecondary}>{t('design.addBoost')}</button>
                <label style={{ display: 'flex', gap: '10px', alignItems: 'center', margin: '16px 0 8px', color: 'var(--text)' }}>
                  <input type="checkbox" checked={!!settings.leveling?.rankCard?.enabled} onChange={() => updateSettings('leveling.rankCard.enabled', !settings.leveling?.rankCard?.enabled)} />
                  {t('design.rankCard')}
                </label>
                {settings.leveling?.rankCard?.enabled && (
                  <div style={{ display: 'grid', gap: '8px' }}>
                    <p style={{ color: 'var(--muted)', fontSize: '12px', margin: 0 }}>{t('design.levelVars', { vars: '{username} {level} {rank} {xp} {needed} {total} {server}' })}</p>
                    {([['title', 'tabsB.common.title', '{username}'], ['subtitle', 'design.subtitle', 'Level {level} | Rank #{rank}'], ['backgroundUrl', 'design.background', 'https://']] as const).map(([key, label, placeholder]) => (
                      <label key={key} style={labelStyle}>{t(label)}<input type="text" value={settings.leveling?.rankCard?.[key] || ''} onChange={(e) => updateSettings(`leveling.rankCard.${key}`, e.target.value)} placeholder={placeholder} style={inputStyle} /></label>
                    ))}
                    {([['backgroundColor', 'design.backgroundColor', '#1b1815'], ['textColor', 'design.textColor', '#ffffff'], ['accentColor', 'design.accentColor', '#14707a']] as const).map(([key, label, fallback]) => (
                      <label key={key} style={labelStyle}>{t(label)}<input type="color" value={settings.leveling?.rankCard?.[key] || fallback} onChange={(e) => updateSettings(`leveling.rankCard.${key}`, e.target.value)} style={{ ...inputStyle, height: '40px' }} /></label>
                    ))}
                  </div>
                )}
                <div style={{ marginTop: '12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={settings.leveling?.voiceXp || false} onChange={() => updateSettings('leveling.voiceXp', !settings.leveling?.voiceXp)} style={{ accentColor: 'var(--accent)' }} />
                    <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('tabsB.leveling.voiceXp')}</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={settings.leveling?.stackRoles || false} onChange={() => updateSettings('leveling.stackRoles', !settings.leveling?.stackRoles)} style={{ accentColor: 'var(--accent)' }} />
                    <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('tabsB.leveling.stackRoles')}</span>
                  </label>
                </div>
              </div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '12px', fontWeight: '600' }}>{t('tabsB.leveling.roleRewards')}</h3>
                {(settings.leveling?.roleRewards || []).length > 0 && (
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '6px', alignItems: 'center' }}>
                    <span style={{ width: '70px', color: 'var(--muted)', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>{t('tabsB.leveling.levelCol')}</span>
                    <span style={{ flex: 1, color: 'var(--muted)', fontSize: '12px', fontWeight: '600', textTransform: 'uppercase' }}>{t('tabsB.common.role')}</span>
                    <span style={{ width: '32px' }}></span>
                  </div>
                )}
                {(settings.leveling?.roleRewards || []).map((r: any, i: number) => (
                  <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px', alignItems: 'center' }}>
                    <input type="number" value={r.level} onChange={(e) => { const rw = [...(settings.leveling?.roleRewards || [])]; rw[i].level = parseInt(e.target.value); updateSettings('leveling.roleRewards', rw); }} style={{ ...inputStyle, width: '70px' }} placeholder={t('tabsB.leveling.lvlPlaceholder')} />
                    <select value={r.roleId} onChange={(e) => { const rw = [...(settings.leveling?.roleRewards || [])]; rw[i].roleId = e.target.value; updateSettings('leveling.roleRewards', rw); }} style={{ ...inputStyle, flex: 1 }}>
                      <option value="">{t('tabsB.common.role')}</option>
                      {roles.map(ro => <option key={ro.id} value={ro.id}>{ro.name}</option>)}
                    </select>
                    <button onClick={() => updateSettings('leveling.roleRewards', (settings.leveling?.roleRewards || []).filter((_: any, idx: number) => idx !== i))} style={btnDanger} aria-label={t('cfg.links.remove')}><Icon name="close" size={14} /></button>
                  </div>
                ))}
                <button onClick={() => updateSettings('leveling.roleRewards', [...(settings.leveling?.roleRewards || []), { level: 5, roleId: '' }])} style={btnSecondary}>{t('tabsB.common.add')}</button>
              </div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '12px', fontWeight: '600' }}>{t('tabsB.leveling.xpExceptions')}</h3>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.leveling.noXpRole')}</label>
                    <MultiSelect items={roles} value={settings.leveling?.noXpRoles || []} onChange={(v) => updateSettings('leveling.noXpRoles', v)} placeholder={t('tabsB.common.searchRole')} emptyLabel={t('tabsB.leveling.noXpRoleEmpty')} prefix="@" maxHeight={140} />
                  </div>
                  <div><label style={labelStyle}>{t('tabsB.leveling.noXpChannels')}</label>
                    <MultiSelect items={textChannels} value={settings.leveling?.noXpChannels || []} onChange={(v) => updateSettings('leveling.noXpChannels', v)} placeholder={t('tabsB.common.searchChannel')} emptyLabel={t('tabsB.leveling.noXpChannelsEmpty')} prefix="#" maxHeight={140} />
                  </div>
                </div>
              </div>
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('extras.public.leaderboard')}</h3>
                  <input type="checkbox" checked={!!pub.leaderboard} onChange={() => updateSettings('publicPages.leaderboard', !pub.leaderboard)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
                </div>
                {pub.leaderboard && (
                  <code style={{ display: 'block', fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--muted)', marginBottom: '12px', overflowX: 'auto', whiteSpace: 'nowrap' }}>{origin}/p/{guildId}/leaderboard</code>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px', alignItems: 'end' }}>
                  <div>
                    <label style={labelStyle}>Members Shown</label>
                    <select
                      value={String(pub.leaderboardLimit ?? 25)}
                      onChange={(e) => updateSettings('publicPages.leaderboardLimit', Number(e.target.value))}
                      style={inputStyle}
                    >
                      <option value="25">Top 25</option>
                      <option value="50">Top 50</option>
                      <option value="100">Top 100</option>
                      <option value="0">All members</option>
                    </select>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', paddingBottom: '8px' }}>
                    <input type="checkbox" checked={pub.leaderboardShowXp !== false} onChange={() => updateSettings('publicPages.leaderboardShowXp', pub.leaderboardShowXp === false)} style={{ accentColor: 'var(--accent)' }} />
                    <span style={{ color: 'var(--text)', fontSize: '13px' }}>Show XP column</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', paddingBottom: '8px' }}>
                    <input type="checkbox" checked={!!pub.leaderboardShowMessages} onChange={() => updateSettings('publicPages.leaderboardShowMessages', !pub.leaderboardShowMessages)} style={{ accentColor: 'var(--accent)' }} />
                    <span style={{ color: 'var(--text)', fontSize: '13px' }}>Show Messages column</span>
                  </label>
                </div>
              </div>
            </div>
    </>
  );
}

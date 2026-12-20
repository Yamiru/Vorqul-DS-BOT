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

// The bot reads anti-raid from modules.antiRaid and anti-nuke from the antinuke column.
export default function SecurityTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, inputStyle, labelStyle, settings, updateSettings, textChannels, roles } = ctx;
  const raid = settings.modules?.antiRaid || {};
  const nuke = settings.antinuke || {};

  const check = (path: string, on: boolean, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '13px' }}>
      <input type="checkbox" checked={on} onChange={() => updateSettings(path, !on)} style={{ accentColor: 'var(--accent)' }} />
      {label}
    </label>
  );
  const channelSelect = (path: string, value: string) => (
    <select value={value || ''} onChange={(e) => updateSettings(path, e.target.value)} style={inputStyle}>
      <option value="">{t('tabsA.common.none')}</option>
      {textChannels.map((c: any) => <option key={c.id} value={c.id}>#{c.name}</option>)}
    </select>
  );
  const num = (path: string, value: number, min: number, max: number, fallback: number) => (
    <input type="number" min={min} max={max} value={value} onChange={(e) => updateSettings(path, Math.min(max, Math.max(min, parseInt(e.target.value) || fallback)))} style={inputStyle} />
  );
  const ageActions = ['kick', 'ban', 'timeout', 'role', 'log'];
  // Same defaults as the bot (src/bot/events/antiNuke.ts), so an untouched row shows what really runs.
  const LIMITS: Array<[string, boolean, number, number]> = [
    ['channelDelete', true, 3, 20], ['channelCreate', true, 5, 20], ['roleDelete', true, 3, 20],
    ['roleCreate', true, 5, 20], ['ban', true, 3, 30], ['kick', true, 5, 30], ['webhookCreate', true, 3, 30],
    ['emojiDelete', false, 5, 30], ['memberRoleUpdate', false, 6, 20],
  ];
  const wlRoles: string[] = Array.isArray(nuke.whitelistRoles) ? nuke.whitelistRoles : [];
  const wlUsers: string[] = Array.isArray(nuke.whitelistUsers) ? nuke.whitelistUsers : [];

  return (
    <>
      <div style={cardStyle}>
        <h3 style={{ color: 'var(--text)', fontWeight: '600', marginBottom: '8px' }}>{t('tabsB.security.raidTitle')}</h3>
        <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>{t('tabsB.security.raidIntro')}</p>
        <div style={{ display: 'grid', gap: '12px' }}>
          {check('modules.antiRaid.enabled', raid.enabled === true, t('tabsB.security.enabled'))}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div><label style={labelStyle}>{t('tabsB.security.joinThreshold')}</label>{num('modules.antiRaid.joinThreshold', raid.joinThreshold ?? 10, 2, 200, 10)}</div>
            <div><label style={labelStyle}>{t('tabsB.security.joinInterval')}</label>{num('modules.antiRaid.joinInterval', raid.joinInterval ?? 10, 2, 600, 10)}</div>
            <div>
              <label style={labelStyle}>{t('tabsB.security.raidAction')}</label>
              <select value={raid.action || 'kick'} onChange={(e) => updateSettings('modules.antiRaid.action', e.target.value)} style={inputStyle}>
                {['kick', 'ban', 'lockdown'].map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
            <div><label style={labelStyle}>{t('tabsB.security.minAge')}</label>{num('modules.antiRaid.minAccountAgeDays', raid.minAccountAgeDays ?? 0, 0, 365, 0)}</div>
            <div>
              <label style={labelStyle}>{t('tabsB.security.ageAction')}</label>
              <select value={raid.accountAgeAction || 'kick'} onChange={(e) => updateSettings('modules.antiRaid.accountAgeAction', e.target.value)} style={inputStyle}>
                {ageActions.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div><label style={labelStyle}>{t('tabsB.security.notify')}</label>{channelSelect('modules.antiRaid.notifyChannel', raid.notifyChannel)}</div>
          </div>
          {check('modules.antiRaid.dmOnReject', raid.dmOnReject !== false, t('tabsB.security.dmOnReject'))}
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ color: 'var(--text)', fontWeight: '600', marginBottom: '8px' }}>{t('tabsB.security.nukeTitle')}</h3>
        <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>{t('tabsB.security.nukeIntro')}</p>
        <div style={{ display: 'grid', gap: '12px' }}>
          {check('antinuke.enabled', nuke.enabled === true, t('tabsB.security.enabled'))}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={labelStyle}>{t('tabsB.security.punishment')}</label>
              <select value={nuke.punishment || 'removeRoles'} onChange={(e) => updateSettings('antinuke.punishment', e.target.value)} style={inputStyle}>
                {['removeRoles', 'kick', 'ban'].map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </div>
            <div><label style={labelStyle}>{t('tabsB.security.nukeLog')}</label>{channelSelect('antinuke.logChannel', nuke.logChannel)}</div>
          </div>
          {check('antinuke.ignoreBots', nuke.ignoreBots === true, t('tabsB.security.ignoreBots'))}
          <div style={{ display: 'grid', gap: '6px' }}>
            <label style={labelStyle}>{t('tabsB.security.limits')}</label>
            {LIMITS.map(([action, on, max, secs]) => {
              const lim = nuke.limits?.[action] || {};
              return (
                <div key={action} style={{ display: 'grid', gridTemplateColumns: '1fr 80px 80px', gap: '8px', alignItems: 'center' }}>
                  {check(`antinuke.limits.${action}.enabled`, (lim.enabled ?? on) === true, t(`tabsB.security.action.${action}`))}
                  <input type="number" min={1} max={100} value={lim.max ?? max} style={inputStyle} title={t('tabsB.security.limitMax')}
                    onChange={(e) => updateSettings(`antinuke.limits.${action}.max`, Math.min(100, Math.max(1, parseInt(e.target.value) || max)))} />
                  <input type="number" min={1} max={3600} value={lim.windowSeconds ?? secs} style={inputStyle} title={t('tabsB.security.limitWindow')}
                    onChange={(e) => updateSettings(`antinuke.limits.${action}.windowSeconds`, Math.min(3600, Math.max(1, parseInt(e.target.value) || secs)))} />
                </div>
              );
            })}
            <p style={{ color: 'var(--muted)', fontSize: '12px' }}>{t('tabsB.security.limitsHint')}</p>
          </div>
          <div>
            <label style={labelStyle}>{t('tabsB.security.wlRoles')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
              {roles.map((r: any) => (
                <label key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text)', fontSize: '12px' }}>
                  <input type="checkbox" checked={wlRoles.includes(r.id)} style={{ accentColor: 'var(--accent)' }}
                    onChange={() => updateSettings('antinuke.whitelistRoles', wlRoles.includes(r.id) ? wlRoles.filter((x) => x !== r.id) : [...wlRoles, r.id])} />
                  {r.name}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label style={labelStyle}>{t('tabsB.security.wlUsers')}</label>
            <input type="text" value={wlUsers.join(', ')} style={inputStyle} placeholder="123456789012345678, ..."
              onChange={(e) => updateSettings('antinuke.whitelistUsers', e.target.value.split(/[\s,]+/).filter((x) => /^\d{5,25}$/.test(x)))} />
          </div>
        </div>
      </div>
    </>
  );
}

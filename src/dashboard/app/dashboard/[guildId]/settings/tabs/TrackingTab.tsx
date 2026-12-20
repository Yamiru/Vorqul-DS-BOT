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

// The bot reads both blocks from modules.invites and modules.voiceStats.
export default function TrackingTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, inputStyle, labelStyle, btnPrimary, settings, updateSettings, roles, voiceChannels } = ctx;
  const inv = settings.modules?.invites || {};
  const voice = settings.modules?.voiceStats || {};
  const rewards: Array<{ invites: number; role: string }> = Array.isArray(inv.rewards) ? inv.rewards : [];
  const blocked: string[] = Array.isArray(voice.blacklistChannels) ? voice.blacklistChannels : [];

  const check = (path: string, on: boolean, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '13px' }}>
      <input
        type="checkbox"
        checked={on}
        onChange={() => updateSettings(path, !on)}
        style={{ accentColor: 'var(--accent)' }}
      />
      {label}
    </label>
  );
  const setReward = (i: number, change: Record<string, unknown>) =>
    updateSettings(
      'modules.invites.rewards',
      rewards.map((r, j) => (j === i ? { ...r, ...change } : r))
    );

  return (
    <>
      <div style={cardStyle}>
        <h3 style={{ color: 'var(--text)', fontWeight: '600', marginBottom: '8px' }}>{t('tabsB.tracking.invTitle')}</h3>
        <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>{t('tabsB.tracking.invIntro')}</p>
        <div style={{ display: 'grid', gap: '8px' }}>
          {check('modules.invites.enabled', inv.enabled === true, t('tabsB.tracking.enabled'))}
          {rewards.map((r, i) => (
            <div
              key={i}
              style={{ display: 'grid', gridTemplateColumns: '110px 1fr auto', gap: '8px', alignItems: 'center' }}
            >
              <input
                type="number"
                min={1}
                max={100000}
                value={r.invites}
                style={inputStyle}
                onChange={(e) => setReward(i, { invites: Math.max(1, parseInt(e.target.value) || 1) })}
              />
              <select value={r.role || ''} style={inputStyle} onChange={(e) => setReward(i, { role: e.target.value })}>
                <option value="">{t('tabsA.common.none')}</option>
                {roles.map((role: any) => (
                  <option key={role.id} value={role.id}>
                    {role.name}
                  </option>
                ))}
              </select>
              <button
                onClick={() =>
                  updateSettings(
                    'modules.invites.rewards',
                    rewards.filter((_, j) => j !== i)
                  )
                }
                style={{ ...btnPrimary, background: 'var(--danger)' }}
              >
                ×
              </button>
            </div>
          ))}
          <div>
            <button
              onClick={() =>
                updateSettings('modules.invites.rewards', [
                  ...rewards,
                  { invites: (rewards.at(-1)?.invites || 0) + 5, role: '' }
                ])
              }
              style={btnPrimary}
            >
              {t('tabsB.tracking.addReward')}
            </button>
          </div>
        </div>
      </div>

      <div style={cardStyle}>
        <h3 style={{ color: 'var(--text)', fontWeight: '600', marginBottom: '8px' }}>
          {t('tabsB.tracking.voiceTitle')}
        </h3>
        <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>
          {t('tabsB.tracking.voiceIntro')}
        </p>
        <div style={{ display: 'grid', gap: '12px' }}>
          {check('modules.voiceStats.enabled', voice.enabled !== false, t('tabsB.tracking.enabled'))}
          <div style={{ maxWidth: '220px' }}>
            <label style={labelStyle}>{t('tabsB.tracking.minUsers')}</label>
            <input
              type="number"
              min={1}
              max={99}
              value={voice.minUsers ?? 1}
              style={inputStyle}
              onChange={(e) =>
                updateSettings('modules.voiceStats.minUsers', Math.min(99, Math.max(1, parseInt(e.target.value) || 1)))
              }
            />
          </div>
          {check('modules.voiceStats.ignoreMuted', voice.ignoreMuted === true, t('tabsB.tracking.ignoreMuted'))}
          {check(
            'modules.voiceStats.ignoreDeafened',
            voice.ignoreDeafened === true,
            t('tabsB.tracking.ignoreDeafened')
          )}
          <div>
            <label style={labelStyle}>{t('tabsB.tracking.blacklist')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
              {voiceChannels.map((c: any) => (
                <label
                  key={c.id}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text)', fontSize: '12px' }}
                >
                  <input
                    type="checkbox"
                    checked={blocked.includes(c.id)}
                    style={{ accentColor: 'var(--accent)' }}
                    onChange={() =>
                      updateSettings(
                        'modules.voiceStats.blacklistChannels',
                        blocked.includes(c.id) ? blocked.filter((x) => x !== c.id) : [...blocked, c.id]
                      )
                    }
                  />
                  🔊 {c.name}
                </label>
              ))}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

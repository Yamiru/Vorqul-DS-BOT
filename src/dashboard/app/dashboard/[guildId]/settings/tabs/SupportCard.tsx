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

import { useEffect, useState } from 'react';
import { useT } from '../../../../components/LanguageProvider';
import { autoCloseConfig } from '@shared/support';
import type { SettingsTabProps } from './types';

const duration = (minutes: number | null) =>
  minutes === null ? '-' : minutes < 60 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(1)} h`;

/** Auto-close and support statistics, shared by the tickets and orders tabs. */
export default function SupportCard({ ctx, kind }: SettingsTabProps & { kind: 'tickets' | 'orders' }) {
  const t = useT();
  const { cardStyle, guildId, inputStyle, labelStyle, settings, updateSettings } = ctx;
  const config = settings[kind] || {};
  const autoClose = autoCloseConfig(config.autoClose);
  const track = config.trackStats === true;
  const [stats, setStats] = useState<any>(null);

  useEffect(() => {
    if (!track) return;
    fetch(`/api/guilds/${guildId}/support?kind=${kind}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then(setStats)
      .catch(() => setStats(null));
  }, [guildId, kind, track]);

  const toggle = (path: string, checked: boolean, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
      <input type="checkbox" checked={checked} onChange={(e) => updateSettings(`${kind}.${path}`, e.target.checked)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
      <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t(label)}</span>
    </label>
  );
  const days = (field: 'remindDays' | 'closeDays') => (
    <div>
      <label style={labelStyle} htmlFor={`${kind}-${field}`}>{t(`dash2.support.${field}`)}</label>
      <input id={`${kind}-${field}`} type="number" min={1} max={90} value={autoClose[field]} onChange={(e) => updateSettings(`${kind}.autoClose.${field}`, Number(e.target.value))} style={{ ...inputStyle, width: '100px' }} />
    </div>
  );
  const values = (row: any) => ({
    first: duration(row.firstResponseMinutes),
    resolved: duration(row.resolutionMinutes),
    rating: row.rating === null ? '-' : `${row.rating.toFixed(1)}/5`,
  });

  return (
    <div style={{ ...cardStyle, display: 'grid', gap: '12px' }}>
      {toggle('autoClose.enabled', autoClose.enabled, 'dash2.support.autoClose')}
      {autoClose.enabled && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '16px' }}>{days('remindDays')}{days('closeDays')}</div>
      )}
      {toggle('trackStats', track, 'dash2.support.trackStats')}
      <p style={{ color: 'var(--muted)', fontSize: '12px' }}>{t('dash2.support.trackHint')}</p>
      {track && stats && (
        <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px' }}>
          <p style={{ color: 'var(--text-soft)', fontSize: '13px' }}>{t('dash2.support.summary', { total: stats.total, ...values(stats) })}</p>
          {stats.staff.map((s: any) => (
            <p key={s.id} style={{ color: 'var(--text)', fontSize: '13px', padding: '4px 0' }}>
              {s.name}: {t('dash2.support.staffLine', { handled: s.handled, ...values(s) })}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

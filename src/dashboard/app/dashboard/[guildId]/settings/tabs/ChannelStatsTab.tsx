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
import { moduleEnabled } from '../../../../../lib/channelScope';
import { normalizeStatsConfig, STAT_METRICS, DEFAULT_NAMES, MIN_INTERVAL_MINUTES, StatMetric } from '@shared/channelStats';

export default function ChannelStatsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, inputStyle, labelStyle, settings, updateSettings } = ctx;

  const enabled = moduleEnabled(settings.modules?.channelStats, false);
  const cfg = normalizeStatsConfig(settings.modules?.channelStats);
  // The whole block is written back so a save always holds every metric once.
  const write = (patch: Partial<typeof cfg>) => updateSettings('modules.channelStats', { ...cfg, ...patch, enabled });
  const setItem = (metric: StatMetric, change: Record<string, unknown>) =>
    write({ items: cfg.items.map((i) => (i.metric === metric ? { ...i, ...change } : i)) });

  return (
    <>
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsB.chanstats.title')}</h3>
          <input
            type="checkbox"
            checked={enabled}
            onChange={() => updateSettings('modules.channelStats', { ...cfg, enabled: !enabled })}
            style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }}
          />
        </div>
        <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>{t('tabsB.chanstats.intro')}</p>

        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px', marginBottom: '12px' }}>
          <div>
            <label style={labelStyle}>{t('tabsB.chanstats.category')}</label>
            <input type="text" maxLength={90} value={cfg.categoryName} disabled={!cfg.useCategory} onChange={(e) => write({ categoryName: e.target.value })} style={{ ...inputStyle, opacity: cfg.useCategory ? 1 : 0.5 }} />
          </div>
          <div>
            <label style={labelStyle}>{t('tabsB.chanstats.interval')}</label>
            <input
              type="number"
              min={MIN_INTERVAL_MINUTES}
              max={1440}
              value={cfg.intervalMinutes}
              onChange={(e) => write({ intervalMinutes: parseInt(e.target.value) || MIN_INTERVAL_MINUTES })}
              style={inputStyle}
            />
          </div>
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px', cursor: 'pointer' }}>
          <input type="checkbox" checked={cfg.useCategory} onChange={() => write({ useCategory: !cfg.useCategory })} style={{ accentColor: 'var(--accent)' }} />
          <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('tabsB.chanstats.useCategory')}</span>
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', cursor: 'pointer' }}>
          <input type="checkbox" checked={cfg.locked} onChange={() => write({ locked: !cfg.locked })} style={{ accentColor: 'var(--accent)' }} />
          <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('tabsB.chanstats.locked')}</span>
        </label>

        <div style={{ display: 'grid', gap: '8px' }}>
          {STAT_METRICS.map((metric) => {
            const item = cfg.items.find((i) => i.metric === metric)!;
            return (
              <div key={metric} style={{ display: 'grid', gridTemplateColumns: 'auto 150px 1fr auto', gap: '10px', alignItems: 'center', padding: '8px', backgroundColor: 'var(--bg)', borderRadius: '6px' }}>
                <input type="checkbox" checked={item.enabled} onChange={() => setItem(metric, { enabled: !item.enabled })} style={{ accentColor: 'var(--accent)' }} />
                <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t(`tabsB.chanstats.metric.${metric}`)}</span>
                <input type="text" maxLength={90} value={item.name} onChange={(e) => setItem(metric, { name: e.target.value })} style={inputStyle} />
                <button
                  type="button"
                  title={t('tabsB.chanstats.reset')}
                  onClick={() => setItem(metric, { name: DEFAULT_NAMES[metric] })}
                  style={{ background: 'none', border: 'none', color: 'var(--link)', cursor: 'pointer', fontSize: '12px' }}
                >
                  {t('tabsB.chanstats.reset')}
                </button>
              </div>
            );
          })}
        </div>

        <p style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '12px' }}>{t('tabsB.chanstats.hint', { count: '{count}' })}</p>
        <p style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '4px' }}>{t('tabsB.chanstats.needs')}</p>
      </div>
    </>
  );
}

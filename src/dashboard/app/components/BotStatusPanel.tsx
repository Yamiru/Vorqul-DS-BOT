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
import { useT } from './LanguageProvider';
import { brand } from '@/lib/brand';
import Icon, { type IconName } from './Icon';

interface Status {
  online: boolean;
  version?: string;
  latestVersion?: string | null;
  updateAvailable?: boolean;
  tag: string | null;
  guilds: number;
  users: number;
  ping: number;
  uptimeSeconds: number;
  commands: number;
  memory: { usedMb: number; totalMb: number; percent: number };
  cpu: { percent: number; cores: number; loadAvg: number };
  stale?: boolean;
}

function formatUptime(seconds: number): string {
  if (!seconds) return '-';
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m`;
}

function formatCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)}k`;
  return String(value);
}

function Tile({ icon, color, label, value, hint, accent }: {
  icon: IconName; color: string; label: string; value: string; hint?: string; accent?: string;
}) {
  return (
    <div className="ds-tile vorqul-ds-tile">
      <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: color }}><Icon name={icon} size={20} /></span>
      <div style={{ minWidth: 0 }}>
        <div className="ds-tile-label vorqul-ds-tile-label">{label}</div>
        <div className="ds-tile-value vorqul-ds-tile-value" style={accent ? { color: accent } : undefined}>{value}</div>
        {hint && <div className="ds-tile-hint vorqul-ds-tile-hint">{hint}</div>}
      </div>
    </div>
  );
}

export default function BotStatusPanel() {
  const [status, setStatus] = useState<Status | null>(null);
  const [loading, setLoading] = useState(true);
  const t = useT();

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch('/api/status');
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setStatus(data);
      } catch (error) {
          console.debug('BotStatusPanel: suppressed error', error);
        } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();
    const timer = setInterval(load, 15_000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);

  if (loading) {
    return <div className="ds-card vorqul-ds-card animate-pulse" style={{ height: 120 }} />;
  }

  const online = status?.online === true;
  const level = (value: number, ok: number, warn: number) =>
    value < ok ? 'var(--ok)' : value < warn ? 'var(--warn)' : 'var(--danger)';
  const pingColor = online ? level(status!.ping, 150, 400) : 'var(--muted)';
  const cpuColor = online ? level(status!.cpu.percent, 60, 85) : 'var(--muted)';
  const memColor = online ? level(status!.memory.percent, 70, 90) : 'var(--muted)';

  return (
    <section className="ds-card vorqul-ds-card">
      <div className="ds-card-head vorqul-ds-card-head">
        <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: online ? 'var(--ok)' : 'var(--danger)' }}><Icon name="analytics" size={16} /></span>
        <h2>{online ? t('home.running') : t('home.offline')}</h2>
        {status?.tag && <span style={{ fontSize: 13, color: 'var(--muted)' }}>{status.tag}</span>}
        {status?.version && <span className="badge badge-blue" style={{ fontFamily: 'var(--mono)' }}>v{status.version}</span>}
        {status?.updateAvailable && status.latestVersion && (
          <span className="badge" style={{ background: 'color-mix(in srgb, var(--warn) 18%, transparent)', color: 'var(--warn)' }}>
            {t('home.updateAvailable', { version: status.latestVersion })}
          </span>
        )}
      </div>
      <div className="ds-card-body vorqul-ds-card-body">
        {status?.updateAvailable && status.latestVersion && (
          <div className="text-sm text-discord-muted mb-4 p-3 border border-discord-lighter rounded-[10px]">
            <p className="mb-2">{t('home.updateHow')}</p>
            <code className="block text-[13px] text-discord-text overflow-x-auto whitespace-nowrap" style={{ fontFamily: 'var(--mono)' }}>git pull &amp;&amp; npm start</code>
            <p className="mt-2 mb-2">{t('home.updateDocker')}</p>
            <code className="block text-[13px] text-discord-text overflow-x-auto whitespace-nowrap" style={{ fontFamily: 'var(--mono)' }}>git pull &amp;&amp; docker compose up -d --build</code>
            <p className="mt-2">
              <a href={`${brand.repo}/releases`} target="_blank" rel="noreferrer" className="text-discord-fuchsia hover:underline">{t('home.changelog')}</a>
            </p>
          </div>
        )}

        {!online && <p className="text-sm text-discord-muted mb-4">{t('home.noHeartbeat')}</p>}

        <div className="ds-tiles vorqul-ds-tiles" style={{ marginBottom: 0 }}>
          <Tile icon="server" color="var(--link)" label={t('home.servers')} value={online ? formatCount(status!.guilds) : '-'} />
          <Tile icon="welcome" color="var(--ok)" label={t('home.users')} value={online ? formatCount(status!.users) : '-'} />
          <Tile icon="analytics" color={pingColor} label={t('home.ping')} value={online ? `${status!.ping} ms` : '-'} accent={pingColor} />
          <Tile icon="reminders" color="var(--info)" label={t('home.uptime')} value={online ? formatUptime(status!.uptimeSeconds) : '-'} />
          <Tile
            icon="modules" color={cpuColor} label={t('home.cpu')}
            value={online ? `${status!.cpu.percent} %` : '-'}
            hint={online ? t('home.cores', { n: status!.cpu.cores, load: status!.cpu.loadAvg }) : undefined}
            accent={cpuColor}
          />
          <Tile
            icon="backup" color={memColor} label={t('home.ram')}
            value={online ? `${status!.memory.usedMb} MB` : '-'}
            hint={online ? t('home.ofTotal', { p: status!.memory.percent, total: status!.memory.totalMb }) : undefined}
            accent={memColor}
          />
          <Tile icon="games" color="var(--link)" label={t('home.commands')} value={online ? String(status!.commands) : '-'} />
          <Tile icon="feed" color="var(--warn)" label={t('home.refreshes')} value="15 s" hint={t('home.auto')} />
        </div>
      </div>
    </section>
  );
}

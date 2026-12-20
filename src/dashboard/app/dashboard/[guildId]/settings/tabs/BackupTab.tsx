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
import { TabToolbar } from '../../../../components/TabToolbar';
import type { SettingsTabProps } from './types';

interface BackupInfo {
  filename: string;
  createdAt: string;
  size: number;
  statistics?: { totalRoles: number; totalChannels: number; totalMessages: number; totalEmojis: number };
}

interface DbIssue { table: string; kind: string; count: number; detail: string; fixable: boolean }
interface DbReport { backend: string; tables: number; rows: number; issues: DbIssue[] }

type RestoreMode = 'full' | 'server' | 'bot';
const RESTORE_MODES: RestoreMode[] = ['full', 'server', 'bot'];

export default function BackupTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { backupStatus, btnDanger, btnPrimary, cardStyle, createBackup, guildId } = ctx;
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [dirPath, setDirPath] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [restoring, setRestoring] = useState<{ filename: string; mode: RestoreMode } | null>(null);
  const [db, setDb] = useState<{ report?: DbReport; message?: string; kind?: 'ok' | 'error'; busy?: boolean }>({});
  const [restoreMsg, setRestoreMsg] = useState<{ filename: string; kind: 'ok' | 'error'; text: string } | null>(null);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/backup`);
      if (res.ok) {
        const data = await res.json();
        setBackups(Array.isArray(data.backups) ? data.backups : []);
        setDirPath(data.path || '');
      }
    } catch (error) {
      console.debug('BackupTab: suppressed error', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, [guildId]);

  const doCreate = async () => {
    await createBackup();
    await load();
  };

  const checkDb = async () => {
    setDb({ busy: true });
    const res = await fetch(`/api/guilds/${guildId}/backup/dbcheck`).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data) {
      setDb({ kind: 'error', message: res?.status === 403 ? t('tabsA.backup.dbNotOwner') : (data?.message || t('tabsA.backup.dbError')) });
      return;
    }
    setDb({ report: data });
  };

  const repairDb = async () => {
    if (!window.confirm(t('tabsA.backup.dbRepairConfirm'))) return;
    setDb((d) => ({ ...d, busy: true }));
    const res = await fetch(`/api/guilds/${guildId}/backup/dbcheck`, { method: 'POST' }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (!res?.ok || !data) {
      setDb({ kind: 'error', message: data?.message || t('tabsA.backup.dbError') });
      return;
    }
    const again = await fetch(`/api/guilds/${guildId}/backup/dbcheck`).then((r) => r.json()).catch(() => null);
    setDb({ report: again || undefined, kind: 'ok', message: t('tabsA.backup.dbRepaired', { fixed: data.fixed.length, left: data.remaining.length, path: data.snapshot || '-' }) });
  };

  const importSettings = async (file?: File) => {
    if (!file || !window.confirm(t('dash2.support.importConfirm'))) return;
    const res = await fetch(`/api/guilds/${guildId}/settings/transfer`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: await file.text(),
    }).catch(() => null);
    // Reload so the open page cannot save its old values over the imported ones.
    if (res?.ok) { window.location.reload(); return; }
    const data = await res?.json().catch(() => null);
    window.alert(data?.error || t('sx.settings.saveError'));
  };

  const restore = async (filename: string, mode: RestoreMode) => {
    if (!window.confirm(t(`tabsA.backup.restoreConfirm.${mode}`))) return;
    setRestoring({ filename, mode });
    setRestoreMsg(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/backup/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, mode })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setRestoreMsg({ filename, kind: 'error', text: data.error || t('tabsA.backup.restoreError') });
        return;
      }
      const s = data.summary;
      const errors = s.errors.length ? t('tabsA.backup.restoreErrorsSuffix', { n: s.errors.length }) : '';
      const text = mode === 'bot'
        ? t('tabsA.backup.restoreDoneBot', { errors })
        : t('tabsA.backup.restoreDone', { roles: s.rolesCreated + s.rolesUpdated, channels: s.channelsCreated + s.channelsUpdated, errors: mode === 'full' && s.botSettingsRestored ? t('tabsA.backup.restoreDoneBotSuffix') + errors : errors });
      setRestoreMsg({ filename, kind: 'ok', text });
    } catch {
      setRestoreMsg({ filename, kind: 'error', text: t('tabsA.backup.restoreError') });
    } finally {
      setRestoring(null);
    }
  };

  return (
    <>
            <div style={cardStyle}>
              <h3 style={{ color: 'var(--text)', marginBottom: '16px', fontWeight: '600' }}>{t('tabsA.backup.title')}</h3>
              <p style={{ color: 'var(--muted)', marginBottom: '16px', fontSize: '13px' }}>{t('tabsA.backup.intro')}</p>
              <button onClick={doCreate} style={btnPrimary}>{t('tabsA.backup.create')}</button>
              {backupStatus && <p style={{ marginTop: '12px', color: backupStatus === t('sx.settings.error') ? 'var(--danger)' : 'var(--ok)' }}>{backupStatus}</p>}
              <p style={{ color: 'var(--muted)', margin: '16px 0 8px', fontSize: '13px' }}>{t('tabsA.backup.dataIntro')}</p>
              <a href={`/api/guilds/${guildId}/backup/data`} download style={{ color: 'var(--link)', fontSize: '14px' }}>{t('tabsA.backup.dataDownload')}</a>
            </div>

            <div style={cardStyle}>
              <h3 style={{ color: 'var(--text)', marginBottom: '8px', fontWeight: '600' }}>{t('tabsA.backup.dbTitle')}</h3>
              <p style={{ color: 'var(--muted)', marginBottom: '12px', fontSize: '13px' }}>{t('tabsA.backup.dbIntro', { backend: db.report?.backend || 'JSON / MySQL' })}</p>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button onClick={checkDb} disabled={db.busy} style={{ ...btnPrimary, opacity: db.busy ? 0.6 : 1 }}>{db.busy ? t('tabsA.backup.dbBusy') : t('tabsA.backup.dbCheck')}</button>
                {db.report?.issues.some((i) => i.fixable) && (
                  <button onClick={repairDb} disabled={db.busy} style={{ ...btnDanger, opacity: db.busy ? 0.6 : 1 }}>{t('tabsA.backup.dbRepair')}</button>
                )}
              </div>
              {db.message && <p style={{ marginTop: '12px', fontSize: '13px', color: db.kind === 'error' ? 'var(--danger)' : 'var(--ok)' }}>{db.message}</p>}
              {db.report && (
                <div style={{ marginTop: '12px' }}>
                  <p style={{ color: 'var(--text)', fontSize: '13px' }}>
                    {db.report.issues.length === 0
                      ? t('tabsA.backup.dbClean', { tables: db.report.tables, rows: db.report.rows })
                      : t('tabsA.backup.dbFound', { n: db.report.issues.length, tables: db.report.tables })}
                  </p>
                  {db.report.issues.map((i) => (
                    <div key={`${i.table}:${i.kind}`} style={{ borderTop: '1px solid var(--border)', padding: '8px 0', fontSize: '12px' }}>
                      <span style={{ color: 'var(--text)', fontFamily: 'monospace' }}>{i.table}</span>{' '}
                      <span style={{ color: i.fixable ? 'var(--ok)' : 'var(--danger)' }}>({i.count}× {i.fixable ? t('tabsA.backup.dbFixable') : t('tabsA.backup.dbManual')})</span>
                      <div style={{ color: 'var(--muted)', marginTop: '2px' }}>{i.detail}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={cardStyle}>
              <h3 style={{ color: 'var(--text)', marginBottom: '8px', fontWeight: '600' }}>{t('dash2.support.transferTitle')}</h3>
              <p style={{ color: 'var(--muted)', marginBottom: '12px', fontSize: '13px' }}>{t('dash2.support.transferHint')}</p>
              <a href={`/api/guilds/${guildId}/settings/transfer`} download style={{ color: 'var(--link)', fontSize: '14px' }}>{t('dash2.support.export')}</a>
              <label style={{ display: 'block', color: 'var(--text)', fontSize: '13px', marginTop: '12px' }}>
                {t('dash2.support.import')}
                <input type="file" accept="application/json,.json" onChange={(e) => { importSettings(e.target.files?.[0]); e.target.value = ''; }} style={{ display: 'block', marginTop: '6px', color: 'var(--text-soft)' }} />
              </label>
            </div>

            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', gap: '12px' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsA.backup.savedTitle')}</h3>
                <TabToolbar onRefresh={() => load(true)} refreshing={refreshing} />
              </div>
              {dirPath && (
                <p style={{ color: 'var(--muted)', fontSize: '11px', marginBottom: '16px' }}>
                  {t('tabsA.backup.pathHint')} <code style={{ color: 'var(--text)', backgroundColor: 'var(--bg)', padding: '2px 6px', borderRadius: '4px' }}>{dirPath}</code>
                </p>
              )}
              {loading && <p style={{ color: 'var(--muted)', fontSize: '13px' }}>{t('common.loading')}</p>}
              {!loading && backups.length === 0 && <p style={{ color: 'var(--muted)', fontSize: '13px' }}>{t('tabsA.backup.empty')}</p>}
              {!loading && backups.map((b) => (
                <div key={b.filename} style={{ borderTop: '1px solid var(--border)', padding: '12px 0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: 'var(--text)', fontSize: '13px', fontFamily: 'monospace', overflowWrap: 'anywhere' }}>{b.filename}</div>
                      <div style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '2px' }}>
                        {new Date(b.createdAt).toLocaleString()}
                        {b.statistics && ` · ${t('tabsA.backup.stats', { roles: b.statistics.totalRoles, channels: b.statistics.totalChannels })}`}
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', flexShrink: 0 }}>
                      {RESTORE_MODES.map((mode) => {
                        const busy = restoring?.filename === b.filename && restoring.mode === mode;
                        return (
                          <button
                            key={mode}
                            onClick={() => restore(b.filename, mode)}
                            disabled={!!restoring}
                            style={{ ...btnDanger, opacity: restoring ? (busy ? 0.6 : 0.4) : 1, fontSize: '11px' }}
                          >
                            {busy ? t('tabsA.backup.restoring') : t(`tabsA.backup.restoreMode.${mode}`)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {restoreMsg?.filename === b.filename && (
                    <p style={{ fontSize: '11px', marginTop: '6px', color: restoreMsg.kind === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>{restoreMsg.text}</p>
                  )}
                </div>
              ))}
            </div>
    </>
  );
}

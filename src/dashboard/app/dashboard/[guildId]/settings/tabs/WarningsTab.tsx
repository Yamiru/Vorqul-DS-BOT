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
import MultiSelect from '../../../../components/MultiSelect';
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';
import Icon from '../../../../components/Icon';

export default function WarningsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnDanger, btnSecondary, cardStyle, guildId, inputStyle, labelStyle, roles, settings, updateSettings } = ctx;
  const [massAction, setMassAction] = useState<'ban' | 'kick'>('ban');
  const [massDays, setMassDays] = useState(0);
  const [massIds, setMassIds] = useState('');
  const [massReason, setMassReason] = useState('');
  const [massBusy, setMassBusy] = useState(false);
  const [massResult, setMassResult] = useState<{ ok: boolean; text: string } | null>(null);

  const runMassAction = async () => {
    if (massBusy || !massIds.trim()) return;
    if (!window.confirm(`Execute mass ${massAction.toUpperCase()} on the entered user IDs?`)) return;
    setMassBusy(true);
    setMassResult(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/moderation/mass`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: massAction,
          userIds: massIds,
          reason: massReason,
          deleteMessageDays: massDays,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMassResult({ ok: false, text: data?.error || `Error (${res.status})` });
      } else {
        const failedText =
          Array.isArray(data.failed) && data.failed.length > 0
            ? ` | Failed: ${data.failed.map((f: any) => `${f.id} (${f.error})`).join(', ')}`
            : '';
        setMassResult({
          ok: true,
          text: `Done: ${data.succeeded}/${data.total} succeeded.${failedText}`,
        });
        if (data.succeeded > 0 && (!data.failed || data.failed.length === 0)) setMassIds('');
      }
    } catch {
      setMassResult({ ok: false, text: 'Network error while executing mass action.' });
    } finally {
      setMassBusy(false);
    }
  };

  return (
    <>
            <div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '12px', fontWeight: '600' }}>{t('tabsB.warnings.title')}</h3>
                <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '12px' }}>{t('tabsB.warnings.hint')}</p>
                {(settings.warningActions || []).map((wa: any, i: number) => (
                  <div key={i} style={{ display: 'flex', gap: '8px', marginBottom: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input type="number" value={wa.count} onChange={(e) => { const waa = [...(settings.warningActions || [])]; waa[i].count = parseInt(e.target.value); updateSettings('warningActions', waa); }} style={{ ...inputStyle, width: '60px' }} />
                    <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{t('tabsB.warnings.warnsWithin')}</span>
                    <input type="number" value={wa.days} onChange={(e) => { const waa = [...(settings.warningActions || [])]; waa[i].days = parseInt(e.target.value); updateSettings('warningActions', waa); }} style={{ ...inputStyle, width: '60px' }} />
                    <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{t('tabsB.warnings.daysSuffix')} <Icon name="arrowRight" size={12} style={{ verticalAlign: '-2px' }} /></span>
                    <select value={wa.action} onChange={(e) => { const waa = [...(settings.warningActions || [])]; waa[i].action = e.target.value; updateSettings('warningActions', waa); }} style={{ ...inputStyle, width: '100px' }}>
                      <option value="mute">{t('tabsB.warnings.mute')}</option>
                      <option value="kick">{t('tabsB.warnings.kick')}</option>
                      <option value="tempban">{t('tabsB.warnings.tempban')}</option>
                      <option value="ban">{t('tabsB.warnings.ban')}</option>
                    </select>
                    <button onClick={() => updateSettings('warningActions', (settings.warningActions || []).filter((_: any, idx: number) => idx !== i))} style={btnDanger} aria-label={t('cfg.links.remove')}><Icon name="close" size={14} /></button>
                  </div>
                ))}
                <button onClick={() => updateSettings('warningActions', [...(settings.warningActions || []), { count: 3, days: 7, action: 'mute' }])} style={btnSecondary}>{t('tabsB.common.add')}</button>
              </div>
              <div style={cardStyle}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={settings.moderation?.warningExpiry?.enabled === true} onChange={(e) => updateSettings('moderation.warningExpiry.enabled', e.target.checked)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
                  <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('dash2.support.expiry')}</span>
                </label>
                {settings.moderation?.warningExpiry?.enabled === true && (
                  <div style={{ display: 'flex', gap: '8px', marginTop: '10px', alignItems: 'center' }}>
                    <input type="number" min={1} max={365} aria-label={t('dash2.support.expiryDays')} value={settings.moderation.warningExpiry.days ?? 90} onChange={(e) => updateSettings('moderation.warningExpiry.days', Number(e.target.value))} style={{ ...inputStyle, width: '90px' }} />
                    <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{t('dash2.support.expiryDays')}</span>
                  </div>
                )}
              </div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '12px', fontWeight: '600' }}>{t('tabsB.warnings.immunity')}</h3>
                <MultiSelect items={roles} value={settings.immunityRoles || []} onChange={(v) => updateSettings('immunityRoles', v)} placeholder={t('tabsB.common.searchRole')} emptyLabel={t('tabsB.warnings.noImmune')} prefix="@" />
              </div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '6px', fontWeight: '600' }}>Mass Ban / Mass Kick</h3>
                <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '12px' }}>
                  Dashboard-only bulk moderation for raid cleanup. Paste up to 50 Discord user IDs (one per line, comma, or space-separated).
                </p>
                <div style={{ display: 'grid', gap: '10px' }}>
                  <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
                    <div>
                      <label style={labelStyle}>Action</label>
                      <select value={massAction} onChange={(e) => setMassAction(e.target.value === 'kick' ? 'kick' : 'ban')} style={{ ...inputStyle, width: '130px' }}>
                        <option value="ban">Mass Ban</option>
                        <option value="kick">Mass Kick</option>
                      </select>
                    </div>
                    {massAction === 'ban' && (
                      <div>
                        <label style={labelStyle}>Delete messages (days)</label>
                        <input type="number" min={0} max={7} value={massDays} onChange={(e) => setMassDays(Math.min(7, Math.max(0, parseInt(e.target.value) || 0)))} style={{ ...inputStyle, width: '90px' }} />
                      </div>
                    )}
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <label style={labelStyle}>Reason</label>
                      <input type="text" value={massReason} onChange={(e) => setMassReason(e.target.value)} placeholder="Raid / mass spam" style={inputStyle} />
                    </div>
                  </div>
                  <div>
                    <label style={labelStyle}>User IDs (max 50)</label>
                    <textarea
                      rows={4}
                      value={massIds}
                      onChange={(e) => setMassIds(e.target.value)}
                      placeholder={'123456789012345678\n234567890123456789'}
                      style={{ ...inputStyle, fontFamily: 'var(--mono)' }}
                    />
                  </div>
                  {massResult && (
                    <p style={{ fontSize: '13px', color: massResult.ok ? 'var(--ok)' : 'var(--danger)', margin: 0 }}>
                      {massResult.text}
                    </p>
                  )}
                  <div>
                    <button type="button" disabled={massBusy || !massIds.trim()} onClick={runMassAction} style={btnDanger}>
                      {massBusy ? 'Processing...' : `Run Mass ${massAction === 'ban' ? 'Ban' : 'Kick'}`}
                    </button>
                  </div>
                </div>
              </div>
            </div>
    </>
  );
}

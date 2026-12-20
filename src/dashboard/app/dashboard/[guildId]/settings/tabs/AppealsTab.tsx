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
import { useT } from '../../../../components/LanguageProvider';
import type { SettingsTabProps } from './types';
import MessageDesigner from '../../../../components/MessageDesigner';
import { panelBase } from '../../../../../lib/panelBase';
import MultiSelect from '../../../../components/MultiSelect';
import { moduleEnabled } from '../../../../../lib/channelScope';

export default function AppealsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnPrimary, cardStyle, categories, inputStyle, labelStyle, postPanel, roles, settings, textChannels, updateSettings } = ctx;
  const [panelChannel, setPanelChannel] = useState('');
  const mod = settings.moderation || {};
  const ready = Boolean(mod.appealsChannel || mod.appealPrivate);
  const appealsOn = moduleEnabled(settings.modules?.appeals, ready);
  const check = (key: string, on: boolean, label: string) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
      <input type="checkbox" checked={on} onChange={() => updateSettings(key, !on)} style={{ accentColor: 'var(--accent)', width: '18px', height: '18px' }} />
      <span style={{ color: 'var(--text)', fontSize: '13px' }}>{label}</span>
    </label>
  );

  return (
    <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsA.appeals.title')}</h3>
                <input type="checkbox" checked={appealsOn} onChange={() => updateSettings('modules.appeals.enabled', !appealsOn)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
              </div>
              <p style={{ color: 'var(--muted)', fontSize: '12px', marginBottom: '16px' }}>{t('tabsA.appeals.intro', { command: '/appeal' })}</p>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div>
                  <label style={labelStyle}>{t('tabsA.appeals.channel')}</label>
                  <select value={settings.moderation?.appealsChannel || ''} onChange={(e) => updateSettings('moderation.appealsChannel', e.target.value)} style={inputStyle}>
                    <option value="">{t('tabsA.common.none')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                {check('moderation.appealPrivate', !!mod.appealPrivate, t('dash2.appeals.private'))}
                {mod.appealPrivate && (
                  <>
                    <div>
                      <label style={labelStyle}>{t('dash2.appeals.category')}</label>
                      <select value={mod.appealCategory || ''} onChange={(e) => updateSettings('moderation.appealCategory', e.target.value)} style={inputStyle}>
                        <option value="">{t('tabsA.common.none')}</option>
                        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label style={labelStyle}>{t('dash2.appeals.roles')}</label>
                      <MultiSelect items={roles} value={mod.appealRoles || []} onChange={(v) => updateSettings('moderation.appealRoles', v)} prefix="@" />
                    </div>
                    {check('moderation.appealTranscript', mod.appealTranscript !== false, t('dash2.appeals.transcript'))}
                  </>
                )}
                {check('appealInfo.enabled', !!settings.appealInfo?.enabled, t('tabsA.appeals.enablePublic'))}
                {settings.appealInfo?.enabled && (
                  <div>
                    <label style={labelStyle}>{t('tabsA.appeals.instructions')}</label>
                    <textarea value={settings.appealInfo?.instructions || ''} onChange={(e) => updateSettings('appealInfo.instructions', e.target.value)} rows={3} style={inputStyle} placeholder={t('tabsA.appeals.instructionsPlaceholder')} />
                  </div>
                )}
                <div>
                  <label style={labelStyle}>{t('tabsA.appeals.panelChannel')}</label>
                  <select value={panelChannel} onChange={(e) => setPanelChannel(e.target.value)} style={inputStyle}>
                    <option value="">{t('tabsA.common.select')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                <MessageDesigner ctx={ctx} path="appealInfo.design" value={settings.appealInfo?.design} base={panelBase('appeals', settings)} />
                <div>
                  <button type="button" onClick={() => postPanel(t('tabsA.appeals.title'), 'appeals', { channel: panelChannel })} disabled={!panelChannel || !ready} style={btnPrimary}>{t('dash2.orders.post')}</button>
                </div>
              </div>
            </div>
    </>
  );
}

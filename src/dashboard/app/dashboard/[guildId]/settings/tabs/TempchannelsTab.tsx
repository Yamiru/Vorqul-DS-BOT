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


import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';

export default function TempchannelsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, categories, inputStyle, labelStyle, settings, textChannels, updateSettings, voiceChannels } = ctx;

  return (
    <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsB.temp.title')}</h3>
                <input type="checkbox" checked={settings.tempChannels?.enabled || false} onChange={() => updateSettings('tempChannels.enabled', !settings.tempChannels?.enabled)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
              </div>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div><label style={labelStyle}>{t('tabsB.temp.hub')}</label>
                  <select value={settings.tempChannels?.hubChannel || ''} onChange={(e) => updateSettings('tempChannels.hubChannel', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.common.select')}</option>
                    {voiceChannels.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsB.temp.category')}</label>
                  <select value={settings.tempChannels?.category || ''} onChange={(e) => updateSettings('tempChannels.category', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.temp.sameCategory')}</option>
                    {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsB.temp.control')}</label>
                  <select value={settings.tempChannels?.controlChannel || ''} onChange={(e) => updateSettings('tempChannels.controlChannel', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.temp.controlNone')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                  <p style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '4px' }}>{t('tabsB.temp.controlHint')}</p>
                </div>
                <div><label style={labelStyle}>{t('tabsB.temp.nameFormat')}</label><input type="text" value={settings.tempChannels?.nameFormat || ''} onChange={(e) => updateSettings('tempChannels.nameFormat', e.target.value)} style={inputStyle} placeholder={t('tabsB.temp.nameFormatPh')} /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.temp.limit')}</label><input type="number" value={settings.tempChannels?.userLimit || 0} onChange={(e) => updateSettings('tempChannels.userLimit', parseInt(e.target.value))} style={inputStyle} min={0} max={99} /></div>
                  <div><label style={labelStyle}>{t('tabsB.temp.bitrate')}</label><input type="number" value={settings.tempChannels?.bitrate || 64} onChange={(e) => updateSettings('tempChannels.bitrate', parseInt(e.target.value))} style={inputStyle} /></div>
                </div>
              </div>
            </div>
    </>
  );
}

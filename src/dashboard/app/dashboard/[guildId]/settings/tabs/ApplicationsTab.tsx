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

import ListInput from '../../../../components/ListInput';
import { useT } from '../../../../components/LanguageProvider';
import type { SettingsTabProps } from './types';
import MessageDesigner from '../../../../components/MessageDesigner';
import { panelBase } from '../../../../../lib/panelBase';

export default function ApplicationsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnPrimary, cardStyle, inputStyle, labelStyle, postPanel, roles, settings, textChannels, updateSettings } = ctx;
  const toggle = () => {
    const on = !settings.applications?.enabled;
    updateSettings('applications.enabled', on);
    updateSettings('modules.applications.enabled', on);
  };

  return (
    <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsA.applications.title')}</h3>
                <input type="checkbox" checked={settings.applications?.enabled || false} onChange={toggle} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
              </div>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div><label style={labelStyle}>{t('tabsA.applications.channel')}</label>
                  <select value={settings.applications?.channel || ''} onChange={(e) => updateSettings('applications.channel', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsA.common.select')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsA.applications.reviewChannel')}</label>
                  <select value={settings.applications?.reviewChannel || ''} onChange={(e) => updateSettings('applications.reviewChannel', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsA.common.select')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsA.applications.approvedRole')}</label>
                  <select value={settings.applications?.approvedRole || ''} onChange={(e) => updateSettings('applications.approvedRole', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsA.common.none')}</option>
                    {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsA.applications.questions')}</label>
                  <ListInput value={settings.applications?.questions || []} onChange={(v) => updateSettings('applications.questions', v)} mode="lines" rows={5} style={inputStyle} placeholder={t('tabsA.applications.questionsPlaceholder')} />
                </div>
                <div><label style={labelStyle}>{t('tabsA.applications.modalTitle')}</label>
                  <input type="text" maxLength={45} value={settings.applications?.modalTitle || ''} onChange={(e) => updateSettings('applications.modalTitle', e.target.value)} style={inputStyle} />
                </div>
                <div><label style={labelStyle}>{t('tabsA.applications.successText')}</label>
                  <textarea maxLength={1000} rows={2} value={settings.applications?.successText || ''} onChange={(e) => updateSettings('applications.successText', e.target.value)} style={inputStyle} placeholder="{id}" />
                </div>
                <MessageDesigner ctx={ctx} path="applications.design" value={settings.applications?.design} base={panelBase('applications', settings)} />
                <div>
                  <button type="button" onClick={() => postPanel(t('tabsA.applications.title'), 'applications')} disabled={!settings.applications?.channel} style={btnPrimary}>{t('dash2.orders.post')}</button>
                </div>
              </div>
            </div>
    </>
  );
}

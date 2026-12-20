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
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';
import Icon from '../../../../components/Icon';
import MarkdownField from '../../../../components/MarkdownField';
import { ImportDefaults } from '../../../../components/MessageDesigner';

const EXAMPLE = {
  rulesTitle: 'RULES',
  rulesText: [
    "Don't spam.",
    "Don't dm users without permission.",
    "Don't impersonate users.",
    "Don't use inappropriate profile pictures.",
    "Don't post or do illegal stuff.",
    "Don't break Discord Community Guidelines and Discord Terms of Service.",
    "Don't be rude to others on the server.",
  ].join('\n'),
  title: 'VERIFICATION',
  message: 'If you agree to follow the rules above, click below to unlock the server.\nHave fun!',
};

export default function VerificationTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnPrimary, btnSecondary, cardStyle, deployPanel, fetchData, guildId, inputStyle, labelStyle, roles, settings, textChannels, updateSettings } = ctx;
  const [sending, setSending] = useState(false);
  const v = settings.verification || {};

  const handleSend = async () => {
    if (sending) return;
    setSending(true);
    try {
      const saved = await fetch(`/api/guilds/${guildId}/settings`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...settings, channelScopes: undefined }),
      }).catch(() => null);
      if (!saved?.ok) { alert(t('sx.settings.saveError')); return; }
      if (await deployPanel(t('modules.verification.label'), 'verification/deploy', v)) await fetchData();
    } finally {
      setSending(false);
    }
  };

  const insertExample = () => {
    updateSettings('verification.rulesTitle', EXAMPLE.rulesTitle);
    updateSettings('verification.rulesText', EXAMPLE.rulesText);
    updateSettings('verification.title', EXAMPLE.title);
    updateSettings('verification.message', EXAMPLE.message);
    updateSettings('verification.buttonText', 'Verify');
    updateSettings('verification.footer', 'Vorqul DS BOT • Verification System');
  };

  return (
    <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('modules.verification.label')}</h3>
                <input type="checkbox" checked={v.enabled || false} onChange={() => updateSettings('verification.enabled', !v.enabled)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
              </div>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div><label style={labelStyle}>{t('tabsB.verification.type')}</label>
                  <select value={v.type || 'button'} onChange={(e) => updateSettings('verification.type', e.target.value)} style={inputStyle}>
                    <option value="button">{t('tabsB.verification.typeButton')}</option>
                    <option value="reaction">{t('tabsB.verification.typeReaction')}</option>
                    <option value="captcha">{t('tabsB.verification.typeCaptcha')}</option>
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsB.common.channel')}</label>
                  <select value={v.channelId || ''} onChange={(e) => updateSettings('verification.channelId', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.common.select')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsB.verification.roleAfter')}</label>
                  <select value={v.roleId || ''} onChange={(e) => updateSettings('verification.roleId', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.common.select')}</option>
                    {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', gap: '12px', flexWrap: 'wrap' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsB.common.message')}</h3>
                <ImportDefaults style={btnSecondary} dirty={!!(v.rulesText || v.message || v.title)} onImport={insertExample} />
              </div>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div><label style={labelStyle}>{t('tabsB.verification.format')}</label>
                  <select value={v.format || 'embed'} onChange={(e) => updateSettings('verification.format', e.target.value)} style={inputStyle}>
                    <option value="embed">{t('tabsB.verification.formatEmbed')}</option>
                    <option value="text">{t('tabsB.verification.formatText')}</option>
                  </select>
                </div>
                <div><label style={labelStyle}>{t('tabsB.verification.rulesTitle')}</label>
                  <input type="text" maxLength={256} value={v.rulesTitle || ''} onChange={(e) => updateSettings('verification.rulesTitle', e.target.value)} style={inputStyle} placeholder="RULES" />
                </div>
                <div><label style={labelStyle}>{t('tabsB.verification.rulesText')}</label>
                  <MarkdownField insert={ctx} value={v.rulesText || ''} onChange={(next) => updateSettings('verification.rulesText', next)} rows={7} maxLength={3500} style={inputStyle} />
                </div>
                <div><label style={labelStyle}>{t('tabsB.common.title')}</label>
                  <input type="text" maxLength={256} value={v.title || ''} onChange={(e) => updateSettings('verification.title', e.target.value)} style={inputStyle} placeholder={t('modules.verification.label')} />
                </div>
                <div><label style={labelStyle}>{t('tabsB.common.message')}</label>
                  <MarkdownField insert={ctx} value={v.message || ''} onChange={(next) => updateSettings('verification.message', next)} rows={4} maxLength={3500} style={inputStyle} />
                </div>
                <p style={{ color: 'var(--muted)', fontSize: '11px', margin: 0 }}>{t('tabsB.verification.formatHint')}</p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.common.buttonText')}</label>
                    <input type="text" maxLength={80} value={v.buttonText || ''} onChange={(e) => updateSettings('verification.buttonText', e.target.value)} style={inputStyle} placeholder={t('tabsB.verification.buttonTextPh')} />
                  </div>
                  <div><label style={labelStyle}>{t('tabsB.verification.footer')}</label>
                    <input type="text" maxLength={200} value={v.footer ?? ''} onChange={(e) => updateSettings('verification.footer', e.target.value)} style={inputStyle} placeholder="Vorqul DS BOT • Verification System" />
                  </div>
                  <div><label style={labelStyle}>{t('tabsB.verification.color')}</label>
                    <input type="color" value={/^#[0-9a-f]{6}$/i.test(v.color || '') ? v.color : '#57f287'} onChange={(e) => updateSettings('verification.color', e.target.value)} style={{ ...inputStyle, padding: '2px', height: '38px' }} />
                  </div>
                </div>
              </div>
              <button onClick={handleSend} disabled={sending} style={{ ...btnPrimary, marginTop: '16px', opacity: sending ? 0.6 : 1 }}>{sending ? t('tabsB.common.sending') : <><Icon name="send" size={14} /> {t('tabsB.verification.send')}</>}</button>
            </div>
    </>
  );
}

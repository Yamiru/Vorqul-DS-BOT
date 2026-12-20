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
import EmojiPicker from '../../../../components/EmojiPicker';
import MessageDesigner from '../../../../components/MessageDesigner';
import { panelBase } from '../../../../../lib/panelBase';
import { useT } from '../../../../components/LanguageProvider';
import { moduleEnabled } from '../../../../../lib/channelScope';

export default function SuggestionsTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnPrimary, cardStyle, inputStyle, labelStyle, postPanel, settings, textChannels, updateSettings , guildId } = ctx;
  const isOn = Boolean(settings.suggestions?.enabled) && moduleEnabled(settings.modules?.suggestions, true);
  const toggle = () => {
    updateSettings('suggestions.enabled', !isOn);
    updateSettings('modules.suggestions.enabled', !isOn);
  };

  return (
    <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsB.suggestions.title')}</h3>
                <input type="checkbox" checked={isOn} onChange={toggle} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
              </div>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div><label style={labelStyle}>{t('tabsB.suggestions.channel')}</label>
                  <select value={settings.suggestions?.channel || ''} onChange={(e) => updateSettings('suggestions.channel', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.common.select')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.suggestions.upvote')}</label><div><EmojiPicker guildId={guildId} value={settings.suggestions?.upvoteEmoji || '👍'} onChange={(v) => updateSettings('suggestions.upvoteEmoji', v)} /></div></div>
                  <div><label style={labelStyle}>{t('tabsB.suggestions.downvote')}</label><div><EmojiPicker guildId={guildId} value={settings.suggestions?.downvoteEmoji || '👎'} onChange={(v) => updateSettings('suggestions.downvoteEmoji', v)} /></div></div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={settings.suggestions?.autoThread || false} onChange={() => updateSettings('suggestions.autoThread', !settings.suggestions?.autoThread)} style={{ accentColor: 'var(--accent)' }} />
                  <span style={{ color: 'var(--text)' }}>{t('tabsB.suggestions.autoThread')}</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={settings.suggestions?.anonymousAllowed || false} onChange={() => updateSettings('suggestions.anonymousAllowed', !settings.suggestions?.anonymousAllowed)} style={{ accentColor: 'var(--accent)' }} />
                  <span style={{ color: 'var(--text)' }}>{t('tabsB.suggestions.anonymous')}</span>
                </label>
                <MessageDesigner ctx={ctx} path="suggestions.design" value={settings.suggestions?.design} base={panelBase('suggestions', settings)} />
                <div>
                  <button type="button" onClick={() => postPanel(t('tabsB.suggestions.title'), 'suggestions')} disabled={!settings.suggestions?.channel} style={btnPrimary}>{t('dash2.orders.post')}</button>
                </div>
              </div>
            </div>
    </>
  );
}

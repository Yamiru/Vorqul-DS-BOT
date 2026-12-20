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

import MultiSelect from '../../../../components/MultiSelect';
import EmojiPicker from '../../../../components/EmojiPicker';
import type { SettingsTabProps } from './types';
import { useT } from '../../../../components/LanguageProvider';

export default function StarboardTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { cardStyle, inputStyle, labelStyle, settings, textChannels, updateSettings , guildId } = ctx;

  return (
    <>
            <div style={cardStyle}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('tabsB.starboard.title')}</h3>
                <input type="checkbox" checked={settings.starboard?.enabled || false} onChange={() => updateSettings('starboard.enabled', !settings.starboard?.enabled)} style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }} />
              </div>
              <div style={{ display: 'grid', gap: '12px' }}>
                <div><label style={labelStyle}>{t('tabsB.starboard.channel')}</label>
                  <select value={settings.starboard?.channelId || ''} onChange={(e) => updateSettings('starboard.channelId', e.target.value || null)} style={inputStyle}>
                    <option value="">{t('tabsB.common.select')}</option>
                    {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                  </select>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.common.emoji')}</label><div><EmojiPicker guildId={guildId} value={settings.starboard?.emoji || '⭐'} onChange={(v) => updateSettings('starboard.emoji', v)} /></div></div>
                  <div><label style={labelStyle}>{t('tabsB.starboard.minReactions')}</label><input type="number" value={settings.starboard?.threshold || 5} onChange={(e) => updateSettings('starboard.threshold', parseInt(e.target.value))} style={inputStyle} min={1} /></div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={settings.starboard?.selfStar || false} onChange={() => updateSettings('starboard.selfStar', !settings.starboard?.selfStar)} style={{ accentColor: 'var(--accent)' }} />
                  <span style={{ color: 'var(--text)' }}>{t('tabsB.starboard.selfStar')}</span>
                </label>
                <div><label style={labelStyle}>{t('tabsB.starboard.ignoredChannels')}</label>
                  <MultiSelect items={textChannels} value={settings.starboard?.ignoredChannels || []} onChange={(v) => updateSettings('starboard.ignoredChannels', v)} placeholder={t('tabsB.common.searchChannel')} emptyLabel={t('tabsB.starboard.noneIgnored')} prefix="#" maxHeight={140} />
                </div>
              </div>
            </div>
    </>
  );
}

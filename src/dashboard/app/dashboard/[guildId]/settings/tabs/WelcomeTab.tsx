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
import MessagePreview from '../../../../components/MessagePreview';
import MarkdownField from '../../../../components/MarkdownField';
import { ImportDefaults } from '../../../../components/MessageDesigner';
import { translate, isLanguageCode, DEFAULT_LANGUAGE } from '../../../../../lib/i18n';
import Icon from '../../../../components/Icon';

export default function WelcomeTab({ ctx }: SettingsTabProps) {
  const t = useT();
  const { btnSecondary, cardStyle, embedFieldset, guildName, inputStyle, labelStyle, msgTypeSwitch, roles, savedMsgRow, settings, textChannels, updateSettings, uploadImage, uploading, welcomeImageRef, welcomeCardBgRef } = ctx;
  const card = settings.welcomeCard || {};

  // Plain text and the embed description are one field here; the bot reads whichever matches the type.
  const read = (path: string) => path.split('.').reduce((o: any, k) => o?.[k], settings) as string | undefined;
  const messageText = (messagePath: string, embedPath: string, embedOn: boolean) =>
    (embedOn && read(embedPath)) || read(messagePath) || '';
  const setMessage = (messagePath: string, embedPath: string, next: string) => {
    updateSettings(messagePath, next);
    updateSettings(embedPath, next);
  };
  const importButton = (messagePath: string, embedPath: string, current: string, fallback: string) => (
    <ImportDefaults style={btnSecondary} dirty={!!current} onImport={() => setMessage(messagePath, embedPath, fallback)} />
  );
  const language = isLanguageCode(settings.language) ? settings.language : DEFAULT_LANGUAGE;
  const welcomeDefault = translate('welcome.defaultMessage', language);
  const goodbyeDefault = '{user} left the server.';

  const welcomeText = messageText('welcomeMessage', 'welcomeEmbed.description', !!settings.welcomeEmbed?.enabled);
  const goodbyeText = messageText('goodbyeMessage', 'goodbyeEmbed.description', !!settings.goodbyeEmbed?.enabled);
  const dmText = messageText('welcomeDM.message', 'welcomeDM.description', !!settings.welcomeDM?.embedEnabled);

  return (
    <>
            <div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '16px', fontWeight: '600' }}>{t('tabsB.welcome.welcomeHeading')}</h3>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.common.channel')}</label>
                    <select value={settings.welcomeChannel || ''} onChange={(e) => updateSettings('welcomeChannel', e.target.value || null)} style={inputStyle}>
                      <option value="">{t('tabsB.common.disabledOpt')}</option>
                      {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                    </select>
                  </div>
                  <div><label style={labelStyle}>{t('tabsB.welcome.messageVars')}</label>
                    <MarkdownField insert={ctx} value={welcomeText} onChange={(v) => setMessage('welcomeMessage', 'welcomeEmbed.description', v)} rows={3} style={inputStyle} placeholder={t('tabsB.welcome.messagePh')} />
                  </div>
                  {importButton('welcomeMessage', 'welcomeEmbed.description', welcomeText, welcomeDefault)}
                  <div>
                    <label style={labelStyle}>{t('tabsB.common.messageType')}</label>
                    {msgTypeSwitch('welcomeEmbed.enabled')}
                    <p style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '6px' }}>{t('tabsB.welcome.msgTypeHint')}</p>
                  </div>
                  {savedMsgRow('welcomeEmbed', 'welcomeEmbed.enabled', t('tabsB.welcome.welcomeLabel'))}
                  {settings.welcomeEmbed?.enabled && (
                    <div style={{ backgroundColor: 'var(--bg)', padding: '16px', borderRadius: '8px', display: 'grid', gap: '12px' }}>
                      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                        <div><label style={labelStyle}>{t('tabsB.common.title')}</label><input type="text" value={settings.welcomeEmbed?.title || ''} onChange={(e) => updateSettings('welcomeEmbed.title', e.target.value)} style={inputStyle} placeholder={t('tabsB.welcome.titlePh')} /></div>
                        <div><label style={labelStyle}>{t('tabsB.common.color')}</label><input type="color" value={settings.welcomeEmbed?.color || '#14707A'} onChange={(e) => updateSettings('welcomeEmbed.color', e.target.value)} style={{ width: '100%', height: '38px', border: 'none', borderRadius: '6px' }} /></div>
                      </div>
                      <div>
                        <label style={labelStyle}>{t('tabsB.welcome.bannerImage')}</label>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                          <input type="text" value={settings.welcomeEmbed?.image || ''} onChange={(e) => updateSettings('welcomeEmbed.image', e.target.value)} style={{ ...inputStyle, flex: 1 }} placeholder={t('tabsB.welcome.imagePh')} />
                          <input type="file" ref={welcomeImageRef} accept="image/*" style={{ display: 'none' }} onChange={(e) => { if (e.target.files?.[0]) uploadImage(e.target.files[0], 'welcomeImage'); }} />
                          <button onClick={() => welcomeImageRef.current?.click()} disabled={uploading} style={btnSecondary}>
                            <Icon name="upload" size={14} /> {t('tabsB.common.upload')}
                          </button>
                        </div>
                        {settings.welcomeEmbed?.image && (
                          <div style={{ marginTop: '8px' }}>
                            <img src={settings.welcomeEmbed.image} alt={t('tabsB.welcome.preview')} style={{ maxWidth: '200px', maxHeight: '100px', borderRadius: '6px' }} onError={(e) => (e.target as HTMLImageElement).style.display = 'none'} />
                          </div>
                        )}
                      </div>
                      <div><label style={labelStyle}>{t('tabsB.welcome.thumbnail')}</label><input type="text" value={settings.welcomeEmbed?.thumbnail || ''} onChange={(e) => updateSettings('welcomeEmbed.thumbnail', e.target.value)} style={inputStyle} placeholder="{avatar}" /></div>
                      <div><label style={labelStyle}>{t('tabsB.welcome.footer')}</label><input type="text" value={settings.welcomeEmbed?.footer || ''} onChange={(e) => updateSettings('welcomeEmbed.footer', e.target.value)} style={inputStyle} /></div>
                    </div>
                  )}
                  <MessagePreview text={settings.welcomeEmbed?.enabled ? '' : welcomeText || welcomeDefault} embed={{ ...settings.welcomeEmbed, title: settings.welcomeEmbed?.title || '👋 Welcome to the server!', description: welcomeText || welcomeDefault }} serverName={guildName} />
                </div>
              </div>
              <div style={cardStyle}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <h3 style={{ color: 'var(--text)', fontWeight: '600' }}>{t('cfg.welcome.cardCard')}</h3>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!card.enabled} onChange={() => updateSettings('welcomeCard.enabled', !card.enabled)} style={{ accentColor: 'var(--accent)' }} />
                    <span style={{ color: 'var(--text)', fontSize: '13px' }}>{t('cfg.welcome.cardEnable')}</span>
                  </label>
                </div>
                <p style={{ color: 'var(--muted)', fontSize: '11px', marginBottom: '16px' }}>{t('cfg.welcome.cardDesc')}</p>
                {card.enabled && (
                  <div style={{ display: 'grid', gap: '12px' }}>
                    <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                      <div><label style={labelStyle}>{t('cfg.welcome.cardTitle')}</label>
                        <input type="text" value={card.title || ''} onChange={(e) => updateSettings('welcomeCard.title', e.target.value)} style={inputStyle} placeholder={t('cfg.welcome.cardTitlePlaceholder')} />
                      </div>
                      <div><label style={labelStyle}>{t('cfg.welcome.accentColor')}</label>
                        <input type="color" value={card.accentColor || '#14707A'} onChange={(e) => updateSettings('welcomeCard.accentColor', e.target.value)} style={{ width: '100%', height: '38px', border: 'none', borderRadius: '6px' }} />
                      </div>
                    </div>
                    <div><label style={labelStyle}>{t('cfg.welcome.cardSubtitle')}</label>
                      <input type="text" value={card.subtitle || ''} onChange={(e) => updateSettings('welcomeCard.subtitle', e.target.value)} style={inputStyle} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div><label style={labelStyle}>{t('cfg.welcome.textColor')}</label>
                        <input type="color" value={card.textColor || '#ffffff'} onChange={(e) => updateSettings('welcomeCard.textColor', e.target.value)} style={{ width: '100%', height: '38px', border: 'none', borderRadius: '6px' }} />
                      </div>
                      <div><label style={labelStyle}>{t('cfg.welcome.bgColor')}</label>
                        <input type="color" value={card.backgroundColor || '#1B1815'} onChange={(e) => updateSettings('welcomeCard.backgroundColor', e.target.value)} style={{ width: '100%', height: '38px', border: 'none', borderRadius: '6px' }} />
                      </div>
                    </div>
                    <p style={{ color: 'var(--muted)', fontSize: '11px' }}>{t('cfg.welcome.bgColorHint')}</p>
                    <div>
                      <label style={labelStyle}>{t('cfg.welcome.bgUrl')}</label>
                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <input type="text" value={card.backgroundUrl || ''} onChange={(e) => updateSettings('welcomeCard.backgroundUrl', e.target.value)} style={{ ...inputStyle, flex: 1 }} placeholder={t('cfg.welcome.bgUrlPlaceholder')} />
                        <input type="file" ref={welcomeCardBgRef} accept="image/png,image/jpeg,image/gif,image/webp" style={{ display: 'none' }}
                          onChange={(e) => { if (e.target.files?.[0]) uploadImage(e.target.files[0], 'welcomeCardBg'); e.target.value = ''; }} />
                        <button onClick={() => welcomeCardBgRef.current?.click()} disabled={uploading} style={btnSecondary}>
                          <Icon name="upload" size={14} /> {t('cfg.welcome.upload')}
                        </button>
                      </div>
                      <p style={{ color: 'var(--muted)', fontSize: '11px', marginTop: '4px' }}>{t('cfg.welcome.bgUrlHint')}</p>
                      {card.backgroundUrl && (
                        <div style={{ marginTop: '8px' }}>
                          <img src={card.backgroundUrl} alt={t('tabsB.welcome.preview')} style={{ maxWidth: '200px', maxHeight: '100px', borderRadius: '6px' }} onError={(e) => (e.target as HTMLImageElement).style.display = 'none'} />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '16px', fontWeight: '600' }}>{t('tabsB.welcome.goodbyeHeading')}</h3>
                <div style={{ display: 'grid', gap: '12px' }}>
                  <div><label style={labelStyle}>{t('tabsB.common.channel')}</label>
                    <select value={settings.goodbyeChannel || ''} onChange={(e) => updateSettings('goodbyeChannel', e.target.value || null)} style={inputStyle}>
                      <option value="">{t('tabsB.common.disabledOpt')}</option>
                      {textChannels.map(c => <option key={c.id} value={c.id}>#{c.name}</option>)}
                    </select>
                  </div>
                  <div><label style={labelStyle}>{t('tabsB.welcome.messageVars')}</label><MarkdownField insert={ctx} value={goodbyeText} onChange={(v) => setMessage('goodbyeMessage', 'goodbyeEmbed.description', v)} rows={2} style={inputStyle} /></div>
                  {importButton('goodbyeMessage', 'goodbyeEmbed.description', goodbyeText, goodbyeDefault)}
                  <div>
                    <label style={labelStyle}>{t('tabsB.common.messageType')}</label>
                    {msgTypeSwitch('goodbyeEmbed.enabled')}
                  </div>
                  {savedMsgRow('goodbyeEmbed', 'goodbyeEmbed.enabled', t('tabsB.welcome.goodbyeLabel'))}
                  {settings.goodbyeEmbed?.enabled && embedFieldset('goodbyeEmbed', false)}
                  <MessagePreview text={settings.goodbyeEmbed?.enabled ? '' : goodbyeText || goodbyeDefault} embed={{ ...settings.goodbyeEmbed, title: settings.goodbyeEmbed?.title || '👋 Goodbye!', description: goodbyeText || goodbyeDefault }} serverName={guildName} />
                </div>
              </div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '16px', fontWeight: '600' }}>{t('tabsB.welcome.autoRole')}</h3>
                <select value={settings.autoRole || ''} onChange={(e) => updateSettings('autoRole', e.target.value || null)} style={inputStyle}>
                  <option value="">{t('tabsB.common.none')}</option>
                  {roles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                </select>
              </div>
              <div style={cardStyle}>
                <h3 style={{ color: 'var(--text)', marginBottom: '16px', fontWeight: '600' }}>{t('tabsB.welcome.dmHeading')}</h3>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px', cursor: 'pointer' }}>
                  <input type="checkbox" checked={settings.welcomeDM?.enabled || false} onChange={() => updateSettings('welcomeDM.enabled', !settings.welcomeDM?.enabled)} style={{ accentColor: 'var(--accent)' }} />
                  <span style={{ color: 'var(--text)' }}>{t('tabsB.welcome.sendDm')}</span>
                </label>
                {settings.welcomeDM?.enabled && (
                  <div style={{ display: 'grid', gap: '12px' }}>
                    <MarkdownField insert={ctx} value={dmText} onChange={(v) => setMessage('welcomeDM.message', 'welcomeDM.description', v)} rows={3} style={inputStyle} placeholder={t('tabsB.welcome.dmPh')} />
                    {importButton('welcomeDM.message', 'welcomeDM.description', dmText, t('tabsB.welcome.dmPh'))}
                    <div>
                      <label style={labelStyle}>{t('tabsB.common.messageType')}</label>
                      {msgTypeSwitch('welcomeDM.embedEnabled')}
                    </div>
                    {savedMsgRow('welcomeDM', 'welcomeDM.embedEnabled', t('tabsB.welcome.dmLabel'))}
                    {settings.welcomeDM?.embedEnabled && embedFieldset('welcomeDM', false)}
                  </div>
                )}
              </div>
            </div>
    </>
  );
}

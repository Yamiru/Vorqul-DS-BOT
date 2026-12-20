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

import { useT } from './LanguageProvider';
import { EmojiText } from './EmojiPicker';

interface EmbedLike {
  enabled?: boolean;
  title?: string;
  description?: string;
  color?: string;
  image?: string;
  thumbnail?: string;
  footer?: string;
  fields?: { name: string; value: string }[];
}

const SAMPLE: Record<string, string> = {
  level: '5',
  age: '25',
  user: '@NewMember',
  username: 'NewMember',
  server: 'Your server',
  count: '128',
  memberCount: '128',
  inviter: '@Friend'
};

function fill(text: string | undefined, server: string): string {
  const vars = { ...SAMPLE, server: server || SAMPLE.server };
  return (text || '').replace(/\{(\w+)\}/g, (m, key: string) => vars[key] ?? m);
}

function safeImage(url: string | undefined): string | null {
  if (!url) return null;
  return /^(https?:\/\/|data:image\/(png|jpe?g|gif|webp);base64,)/i.test(url) ? url : null;
}

export default function MessagePreview({ text, embed, serverName, button }: { text?: string; embed?: EmbedLike; serverName?: string; button?: string }) {
  const t = useT();
  const body = fill(text, serverName || '');
  const showEmbed = !!embed?.enabled;
  const image = showEmbed ? safeImage(embed?.image) : null;
  const thumb = showEmbed ? safeImage(embed?.thumbnail) : null;

  return (
    // Discord's own colours: the preview shows what members will see, whatever the dashboard theme.
    <div style={{ backgroundColor: '#313338', borderRadius: '8px', padding: '16px' }} aria-label={t('tabsB.welcome.livePreview')}>
      <div style={{ color: '#949BA4', fontSize: '11px', marginBottom: '8px' }}>{t('tabsB.welcome.livePreview')}</div>
      <div className="ds-keep-grid" style={{ display: 'grid', gridTemplateColumns: '36px minmax(0, 1fr)', gap: '12px' }}>
        <div aria-hidden="true" style={{ width: '36px', height: '36px', borderRadius: '50%', backgroundColor: '#14707A', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 600 }}>V</div>
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: '14px', marginBottom: '4px' }}><strong style={{ color: '#fff', fontWeight: 500 }}>Vorqul</strong></div>
          {body && <div style={{ color: '#DBDEE1', fontSize: '14px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><EmojiText text={body} /></div>}
          {showEmbed && (
            <div style={{ marginTop: '8px', borderLeft: `4px solid ${embed?.color || '#14707A'}`, borderRadius: '4px', backgroundColor: '#2B2D31', padding: '10px 12px', maxWidth: '420px' }}>
              <div className="ds-keep-grid" style={{ display: 'grid', gridTemplateColumns: thumb ?'minmax(0, 1fr) 56px' : 'minmax(0, 1fr)', gap: '10px' }}>
                <div style={{ minWidth: 0 }}>
                  {embed?.title && <div style={{ color: '#fff', fontWeight: 600, fontSize: '14px', marginBottom: '4px', overflowWrap: 'anywhere' }}><EmojiText text={fill(embed.title, serverName || '')} /></div>}
                  {embed?.description && <div style={{ color: '#DBDEE1', fontSize: '13px', whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><EmojiText text={fill(embed.description, serverName || '')} /></div>}
                </div>
                {thumb && <img src={thumb} alt="" style={{ width: '56px', height: '56px', objectFit: 'cover' }} onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />}
              </div>
              {embed?.fields?.map((field) => (
                <div key={field.name} style={{ color: '#DBDEE1', fontSize: '13px', marginTop: '8px' }}>
                  <strong style={{ color: '#fff' }}><EmojiText text={field.name} /></strong><br /><EmojiText text={field.value} />
                </div>
              ))}
              {image && <img src={image} alt="" style={{ marginTop: '8px', maxWidth: '100%', maxHeight: '160px' }} onError={(e) => ((e.target as HTMLImageElement).style.display = 'none')} />}
              {embed?.footer && <div style={{ color: '#949BA4', fontSize: '11px', marginTop: '8px' }}><EmojiText text={fill(embed.footer, serverName || '')} /></div>}
            </div>
          )}
          {button && <div style={{ display: 'inline-block', marginTop: '8px', backgroundColor: '#5865F2', color: '#fff', borderRadius: '4px', padding: '6px 14px', fontSize: '13px' }}><EmojiText text={button} /></div>}
        </div>
      </div>
    </div>
  );
}

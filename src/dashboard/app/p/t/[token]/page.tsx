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

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDashboardSettings } from '@/lib/guildSettings';
import { translate, isLanguageCode } from '@/lib/i18n';
import { readTranscript, resolvePublicPages } from '@shared/publicPages';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Transcript', robots: { index: false, follow: false } };

function safeHref(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}

export default async function PublicTranscript(props: { params: Promise<{ token: string }> }) {
  const { token } = await props.params;
  const transcript = readTranscript(process.env.DATA_PATH || './data', token);
  if (!transcript) notFound();

  const settings = getDashboardSettings(transcript.guildId);
  if (!resolvePublicPages(settings).transcripts) notFound();

  const lang = isLanguageCode(settings.language) ? settings.language : 'en';
  const t = (key: string) => translate(key, lang);

  return (
    <main style={{ maxWidth: 800, margin: '0 auto', padding: '48px 16px' }}>
      <h1 style={{ fontSize: 28, marginBottom: 8 }}>{transcript.channelName}</h1>
      <p style={{ color: 'var(--muted)', fontSize: 13, marginBottom: 32, fontFamily: 'var(--mono)' }}>
        {transcript.createdAt.slice(0, 16).replace('T', ' ')} · {t('p.transcript.closedBy')} {transcript.closedBy}
      </p>

      {transcript.messages.map((m, i) => (
        <div key={i} style={{ padding: '12px 0', borderTop: '1px solid var(--border)' }}>
          <div style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 4 }}>
            <strong style={{ color: 'var(--text)', fontWeight: 500 }}>{m.author}</strong>{' '}
            <span style={{ fontFamily: 'var(--mono)' }}>{m.at.slice(11, 16)}</span>
          </div>
          <div style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{m.content}</div>
          {m.attachments.map((url) => {
            const href = safeHref(url);
            return href ? (
              <div key={url}><a href={href} target="_blank" rel="noopener noreferrer nofollow" style={{ color: 'var(--link)', fontSize: 13 }}>{t('p.transcript.attachment')}</a></div>
            ) : null;
          })}
        </div>
      ))}
      <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 32 }}>{t('p.note')}</p>
    </main>
  );
}

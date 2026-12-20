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
import { memberNames } from '@/lib/discordUsers';
import { loadRows } from '@/lib/tables';
import { translate, isLanguageCode } from '@/lib/i18n';
import { resolvePublicPages } from '@shared/publicPages';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Leaderboard', robots: { index: false, follow: false } };

interface LeaderboardRow {
  userId: string;
  level: number;
  xp: number;
  messages: number;
}

// A public page must not trigger an unbounded number of Discord lookups: never show more than this many rows.
const MAX_PUBLIC_ROWS = 100;

async function topMembers(guildId: string, limit: number): Promise<{ rows: LeaderboardRow[]; total: number }> {
  try {
    const raw = await loadRows('user_data', guildId);
    const sorted = raw.sort((a, b) => (b.level || 0) - (a.level || 0) || (b.xp || 0) - (a.xp || 0));
    const cap = limit > 0 ? Math.min(limit, MAX_PUBLIC_ROWS) : MAX_PUBLIC_ROWS;
    return {
      total: sorted.length,
      rows: sorted.slice(0, cap).map((r) => ({
        userId: String(r.user_id),
        level: r.level || 0,
        xp: r.xp || 0,
        messages: r.messages || 0,
      })),
    };
  } catch {
    return { rows: [], total: 0 };
  }
}

export default async function PublicLeaderboard(props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  if (!/^\d{5,25}$/.test(guildId)) notFound();

  const settings = getDashboardSettings(guildId);
  const pub = resolvePublicPages(settings);
  if (!pub.leaderboard) notFound();

  const lang = isLanguageCode(settings.language) ? settings.language : 'en';
  const t = (key: string) => translate(key, lang);

  const { rows, total } = await topMembers(guildId, pub.leaderboardLimit);
  const names = await memberNames(rows.map((r) => r.userId));
  const medals = ['🥇', '🥈', '🥉'];

  return (
    <main style={{ maxWidth: 780, margin: '0 auto', padding: '48px 16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 12, marginBottom: 8 }}>
        <h1 style={{ fontSize: 32, margin: 0 }}>{t('p.leaderboard.title')}</h1>
        <span style={{ color: 'var(--muted)', fontSize: 13 }}>
          Showing {rows.length} of {total} members
        </span>
      </div>
      <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 28 }}>{t('p.note')}</p>

      {rows.length === 0 ? (
        <p style={{ color: 'var(--muted)' }}>{t('p.leaderboard.empty')}</p>
      ) : (
        <div style={{ backgroundColor: 'var(--raised)', border: '1px solid var(--border)', borderRadius: 12, padding: '8px 18px' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}>
            <thead>
              <tr style={{ textAlign: 'left', color: 'var(--muted)', fontSize: 12, textTransform: 'uppercase' }}>
                <th style={{ padding: '12px 0', width: 52 }}>#</th>
                <th>{t('p.leaderboard.member')}</th>
                <th style={{ textAlign: 'right' }}>{t('p.leaderboard.level')}</th>
                {pub.leaderboardShowXp && <th style={{ textAlign: 'right' }}>{t('p.leaderboard.xp')}</th>}
                {pub.leaderboardShowMessages && <th style={{ textAlign: 'right' }}>Messages</th>}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={r.userId} style={{ borderTop: '1px solid var(--border)' }}>
                  <td style={{ padding: '12px 0', color: 'var(--muted)', fontWeight: i < 3 ? 700 : 400 }}>
                    {medals[i] || i + 1}
                  </td>
                  <td style={{ fontWeight: i < 3 ? 600 : 400 }}>{names[r.userId] || '-'}</td>
                  <td style={{ textAlign: 'right', fontWeight: 600 }}>{r.level}</td>
                  {pub.leaderboardShowXp && <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{r.xp.toLocaleString()}</td>}
                  {pub.leaderboardShowMessages && <td style={{ textAlign: 'right', color: 'var(--muted)' }}>{r.messages.toLocaleString()}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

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
import { loadRows } from '@/lib/tables';
import { resolvePublicPages } from '@shared/publicPages';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Teams Leaderboard', robots: { index: false, follow: false } };

interface PublicTeam {
  name: string;
  points: number;
  rolesCount: number;
}

async function loadPublicTeams(guildId: string): Promise<PublicTeam[]> {
  try {
    const raw = await loadRows('teams', guildId);
    return raw
      .map((r) => {
        let roles = r.roles;
        if (typeof roles === 'string') { try { roles = JSON.parse(roles); } catch { roles = []; } }
        return {
          name: String(r.name),
          points: Number(r.points) || 0,
          rolesCount: Array.isArray(roles) ? roles.length : 0,
        };
      })
      .sort((a, b) => b.points - a.points)
      .slice(0, 100);
  } catch {
    return [];
  }
}

export default async function PublicTeamsPage(props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  if (!/^\d{5,25}$/.test(guildId)) notFound();

  const settings = getDashboardSettings(guildId);
  if (!resolvePublicPages(settings).teams) notFound();

  const teams = await loadPublicTeams(guildId);
  const medals = ['🥇', '🥈', '🥉'];

  return (
    <main style={{ maxWidth: 740, margin: '0 auto', padding: '48px 16px' }}>
      <h1 style={{ fontSize: 32, marginBottom: 8 }}>Teams Leaderboard</h1>
      <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 28 }}>Live team standings for this server.</p>

      {teams.length === 0 ? (
        <p style={{ color: 'var(--muted)' }}>No teams created yet.</p>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {teams.map((tm, i) => (
            <div
              key={tm.name}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                backgroundColor: 'var(--raised)',
                border: '1px solid var(--border)',
                borderRadius: 12,
                padding: '16px 20px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span style={{ fontSize: 20, minWidth: 28 }}>{medals[i] || `#${i + 1}`}</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 16 }}>{tm.name}</div>
                  <div style={{ color: 'var(--muted)', fontSize: 12 }}>{tm.rolesCount} assigned role(s)</div>
                </div>
              </div>
              <div style={{ fontWeight: 700, fontSize: 18, color: 'var(--accent)', fontVariantNumeric: 'tabular-nums' }}>
                {tm.points.toLocaleString()} pts
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}

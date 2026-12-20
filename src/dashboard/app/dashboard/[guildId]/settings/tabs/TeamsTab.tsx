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

'use client';

import { useCallback, useEffect, useState } from 'react';
import type { SettingsTabProps } from './types';

interface TeamRow {
  name: string;
  roles: string[];
  points: number;
}

const heading = { color: 'var(--text)', fontWeight: '600', marginBottom: '8px' } as const;
const hint = { color: 'var(--muted)', fontSize: '13px', marginBottom: '16px' } as const;
const row = { display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', marginBottom: '8px' } as const;

export default function TeamsTab({ ctx }: SettingsTabProps) {
  const { btnDanger, btnSecondary, cardStyle, channels, guildId, inputStyle, labelStyle, roles, settings, updateSettings } = ctx;

  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [teamSettings, setTeamSettings] = useState({
    log_channel_id: '',
    stats_channel_id: '',
    interval_minutes: 0,
    auto_points_enabled: false,
    points_per_messages: 25,
    voice_role_id: '',
    voice_min_minutes: 0,
  });
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamRoles, setNewTeamRoles] = useState<string[]>([]);
  const [note, setNote] = useState('');

  const origin = typeof window === 'undefined' ? '' : window.location.origin;
  const teamsEnabled = settings.modules?.teams !== false;
  const publicTeams = !!settings.publicPages?.teams;

  const loadTeams = useCallback(async () => {
    try {
      const res = await fetch(`/api/guilds/${guildId}/teams`);
      if (res.ok) {
        const data = await res.json();
        setTeams(data.teams || []);
        if (data.settings) setTeamSettings(data.settings);
      }
    } catch {
      // ignore
    }
  }, [guildId]);

  useEffect(() => { loadTeams(); }, [loadTeams]);

  const saveTeam = async (team: TeamRow) => {
    const res = await fetch(`/api/guilds/${guildId}/teams`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(team),
    });
    if (res.ok) await loadTeams();
  };

  const deleteTeam = async (name: string) => {
    const res = await fetch(`/api/guilds/${guildId}/teams?name=${encodeURIComponent(name)}`, { method: 'DELETE' });
    if (res.ok) await loadTeams();
  };

  const saveTeamSettings = async () => {
    const res = await fetch(`/api/guilds/${guildId}/teams`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(teamSettings),
    });
    if (res.ok) setNote('Team & Voice settings saved.');
  };

  return (
    <>
      <div style={cardStyle}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <h3 style={heading}>Teams System</h3>
          <input
            type="checkbox"
            checked={teamsEnabled}
            onChange={() => updateSettings('modules.teams', !teamsEnabled)}
            style={{ accentColor: 'var(--accent)', width: '20px', height: '20px' }}
          />
        </div>
        <p style={hint}>Enable or disable the House / Team points system (`/team`) and public team standings.</p>

        <label style={row}>
          <input
            type="checkbox"
            checked={publicTeams}
            onChange={() => updateSettings('publicPages.teams', !publicTeams)}
            style={{ accentColor: 'var(--accent)' }}
          />
          <span style={{ color: 'var(--text)' }}>Public Teams Dashboard</span>
        </label>
        {publicTeams && (
          <code style={{ display: 'block', fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--muted)', margin: '0 0 8px 28px', overflowX: 'auto', whiteSpace: 'nowrap' }}>
            {origin}/p/{guildId}/teams
          </code>
        )}
      </div>

      <div style={cardStyle}>
        <h3 style={heading}>Teams (Multi-Role)</h3>
        <p style={hint}>Assign one or more Discord roles to each team for `/team leaderboard` and automatic chat points.</p>
        {note && <p role="status" style={{ color: 'var(--ok)', marginBottom: '12px', fontSize: '13px' }}>{note}</p>}

        {teams.map((tm) => (
          <div key={tm.name} style={{ padding: '12px', border: '1px solid var(--border)', borderRadius: '8px', marginBottom: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', gap: '8px', flexWrap: 'wrap' }}>
              <strong style={{ color: 'var(--text)' }}>{tm.name} ({tm.points} pts)</strong>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="number"
                  value={tm.points}
                  onChange={(e) => setTeams(teams.map((x) => x.name === tm.name ? { ...x, points: Number(e.target.value) || 0 } : x))}
                  onBlur={() => saveTeam(tm)}
                  style={{ ...inputStyle, width: '90px' }}
                  aria-label={`${tm.name} points`}
                />
                <button onClick={() => deleteTeam(tm.name)} style={btnDanger}>Delete</button>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {roles.map((r: any) => {
                const checked = tm.roles.includes(r.id);
                return (
                  <label key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        const nextRoles = e.target.checked ? [...tm.roles, r.id] : tm.roles.filter((id) => id !== r.id);
                        const updated = { ...tm, roles: nextRoles };
                        setTeams(teams.map((x) => x.name === tm.name ? updated : x));
                        void saveTeam(updated);
                      }}
                    />
                    <span style={{ color: 'var(--text)', fontSize: '13px' }}>{r.name}</span>
                  </label>
                );
              })}
            </div>
          </div>
        ))}

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px', marginBottom: '8px' }}>
          <input
            type="text"
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder="New team name"
            style={{ ...inputStyle, flex: '1 1 180px' }}
          />
          <button
            type="button"
            style={btnSecondary}
            onClick={async () => {
              if (!newTeamName.trim()) return;
              await saveTeam({ name: newTeamName.trim(), roles: newTeamRoles, points: 0 });
              setNewTeamName('');
              setNewTeamRoles([]);
            }}
          >
            Add Team
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginBottom: '16px' }}>
          {roles.map((r: any) => (
            <label key={r.id} style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={newTeamRoles.includes(r.id)}
                onChange={(e) => setNewTeamRoles(e.target.checked ? [...newTeamRoles, r.id] : newTeamRoles.filter((id) => id !== r.id))}
              />
              <span style={{ color: 'var(--muted)', fontSize: '12px' }}>{r.name}</span>
            </label>
          ))}
        </div>

        <div style={{ paddingTop: '12px', borderTop: '1px solid var(--border)', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px', alignItems: 'end' }}>
          <div>
            <label style={labelStyle}>Change Log Channel</label>
            <select
              value={teamSettings.log_channel_id}
              onChange={(e) => setTeamSettings({ ...teamSettings, log_channel_id: e.target.value })}
              style={inputStyle}
            >
              <option value="">Disabled</option>
              {(channels || []).filter((c: any) => c.type === 0).map((c: any) => (
                <option key={c.id} value={c.id}>#{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Auto-Stats Channel</label>
            <select
              value={teamSettings.stats_channel_id}
              onChange={(e) => setTeamSettings({ ...teamSettings, stats_channel_id: e.target.value })}
              style={inputStyle}
            >
              <option value="">Same as Log Channel</option>
              {(channels || []).filter((c: any) => c.type === 0).map((c: any) => (
                <option key={c.id} value={c.id}>#{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Auto-Stats Interval (min, 0 = off)</label>
            <input
              type="number"
              min={0}
              max={10080}
              value={teamSettings.interval_minutes}
              onChange={(e) => setTeamSettings({ ...teamSettings, interval_minutes: Number(e.target.value) || 0 })}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ ...row, marginBottom: '6px' }}>
              <input
                type="checkbox"
                checked={teamSettings.auto_points_enabled}
                onChange={(e) => setTeamSettings({ ...teamSettings, auto_points_enabled: e.target.checked })}
              />
              <span style={{ color: 'var(--text)', fontSize: '13px' }}>Auto Team Points from Chat</span>
            </label>
            <input
              type="number"
              min={5}
              max={1000}
              value={teamSettings.points_per_messages}
              onChange={(e) => setTeamSettings({ ...teamSettings, points_per_messages: Number(e.target.value) || 25 })}
              style={inputStyle}
              title="Messages per +1 team point"
            />
          </div>
          <div>
            <label style={labelStyle}>Voice Reward Role</label>
            <select
              value={teamSettings.voice_role_id}
              onChange={(e) => setTeamSettings({ ...teamSettings, voice_role_id: e.target.value })}
              style={inputStyle}
            >
              <option value="">Disabled</option>
              {roles.map((r: any) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={labelStyle}>Voice Min Minutes (0 = off)</label>
            <input
              type="number"
              min={0}
              max={100000}
              value={teamSettings.voice_min_minutes}
              onChange={(e) => setTeamSettings({ ...teamSettings, voice_min_minutes: Number(e.target.value) || 0 })}
              style={inputStyle}
            />
          </div>
          <button type="button" onClick={saveTeamSettings} style={btnSecondary}>Save Team &amp; Voice Settings</button>
        </div>
      </div>
    </>
  );
}

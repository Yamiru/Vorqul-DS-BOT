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

import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import Logo from '../components/Logo';
import Icon from '../components/Icon';
import { useT } from '../components/LanguageProvider';

interface Check {
  id: string;
  state: 'ok' | 'warn' | 'fail';
  code: string;
}

const COLOR = { ok: 'var(--ok)', warn: 'var(--warn)', fail: 'var(--danger)' };

const INITIAL_FORM = {
  DISCORD_TOKEN: '',
  DISCORD_CLIENT_ID: '',
  DISCORD_CLIENT_SECRET: '',
  BOT_OWNER_ID: '',

  DASHBOARD_ENABLED: 'true',
  DASHBOARD_PORT: '3000',
  NEXTAUTH_URL: '',
  NEXTAUTH_SECRET: '',
  DASHBOARD_PASSWORD: '',
  ALLOWED_EMAILS: '',
  ALLOWED_IDS: '',
  AUTH_DENIED_MESSAGE: 'Your account is not authorized to access this dashboard. Please contact the administrator.',
  TRUST_PROXY: '',
  NEXT_PUBLIC_BRAND_NAME: '',
  NEXT_PUBLIC_BRAND_TAGLINE: '',

  BOT_PREFIX: '!',
  BOT_LANGUAGE: 'en',
  DISABLED_COMMANDS: 'crypto,matchmaking,gamestats,adventure,wordle,thisorthat,ship,marry,connect4,digest,whatdidimiss',

  DATABASE_TYPE: 'json',
  DATA_PATH: './data',
  DB_HOST: 'localhost',
  DB_PORT: '3306',
  DB_USER: 'vorqul',
  DB_PASSWORD: '',
  DB_NAME: 'vorqul',
  DB_SSL: 'false',
  DB_ALLOW_PUBLIC_KEY: 'false',

  NODE_ENV: 'production',
  LOG_TO_FILE: 'true',
  LOG_DIR: '',
  LOG_MAX_SIZE: '5',
  LOG_MAX_FILES: '5',
  MAX_LOGS: '10',
  AUTO_BACKUP: 'true',
  BACKUP_KEEP: '7'
};

type FormState = typeof INITIAL_FORM;

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '9px 12px',
  backgroundColor: 'var(--bg)',
  border: '1px solid var(--border)',
  color: 'var(--text)',
  fontSize: '14px',
  fontFamily: 'var(--mono)'
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '13px',
  color: 'var(--text)',
  marginBottom: '6px',
  fontWeight: 500
};

const hintStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--muted)',
  marginTop: '4px'
};

export default function SetupClient() {
  const t = useT();
  const [form, setForm] = useState<FormState>(INITIAL_FORM);
  const [showSecrets, setShowSecrets] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [setupToken, setSetupToken] = useState('');

  const [checks, setChecks] = useState<Check[] | null>(null);
  const [redirectUri, setRedirectUri] = useState('');
  const [diagOpen, setDiagOpen] = useState(false);

  const set = (key: keyof FormState) => (value: string) => setForm((prev) => ({ ...prev, [key]: value }));

  const detectedCallback = useMemo(() => {
    if (form.NEXTAUTH_URL.trim()) {
      try {
        return `${new URL(form.NEXTAUTH_URL.trim()).origin}/api/auth/callback/discord`;
      } catch {
        return '';
      }
    }
    if (redirectUri) return redirectUri;
    if (typeof window !== 'undefined') return `${window.location.origin}/api/auth/callback/discord`;
    return '';
  }, [form.NEXTAUTH_URL, redirectUri]);

  const loadDiagnostics = useCallback(() => {
    fetch('/api/setup-check')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        setChecks(Array.isArray(d.checks) ? d.checks : []);
        setRedirectUri(String(d.redirectUri || ''));
      })
      .catch(() => {});
  }, []);

  useEffect(loadDiagnostics, [loadDiagnostics]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch('/api/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-setup-token': setupToken.trim() },
        body: JSON.stringify(form)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data?.error || `Error (${res.status})`);
        return;
      }
      setSaved(true);
    } catch {
      setError('Network error while saving .env.');
    } finally {
      setSaving(false);
    }
  };

  if (saved) {
    return (
      <div className="min-h-screen vorqul-screen bg-discord-darker flex items-center justify-center p-4">
        <div className="bg-discord-dark p-8 max-w-xl w-full" style={{ border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-3 mb-4">
            <Logo size={32} />
            <h1 className="text-2xl text-discord-text">Setup Complete</h1>
          </div>
          <p className="text-sm mb-4" style={{ color: 'var(--ok)' }}>
            <code>.env</code> was saved and <code>/setup</code> is now locked. The bot and dashboard are starting up.
          </p>
          <p className="text-discord-muted text-sm mb-6">
            Wait a few seconds for the services to finish starting, then open the sign-in page.
          </p>
          <a href="/login" className="btn btn-primary vorqul-btn-primary">
            Continue to Sign In
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen vorqul-screen bg-discord-darker flex items-center justify-center p-4 py-10">
      <div className="bg-discord-dark p-6 md:p-8 max-w-3xl w-full" style={{ border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between gap-3 mb-2 flex-wrap">
          <div className="flex items-center gap-3">
            <Logo size={32} />
            <div>
              <h1 className="text-2xl text-discord-text">Vorqul DS BOT: Web Setup</h1>
              <p className="text-discord-muted text-xs">
                Creates your <code>.env</code> file once and locks <code>/setup</code> automatically afterwards.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowSecrets((s) => !s)}
            className="btn btn-secondary vorqul-btn-secondary text-xs"
          >
            {showSecrets ? 'Hide secrets' : 'Show secrets'}
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="my-4 p-3 text-sm"
            style={{
              border: '1px solid var(--danger)',
              color: 'var(--danger)',
              backgroundColor: 'rgba(239,68,68,0.08)'
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6 mt-6">
          {/* 1. Discord Application */}
          <section className="space-y-4 pb-5" style={{ borderBottom: '1px solid var(--border)' }}>
            <h2 className="text-base font-semibold text-discord-text">1. Discord Application</h2>
            <div>
              <label style={labelStyle}>
                DISCORD_TOKEN <span style={{ color: 'var(--danger)' }}>*</span>
              </label>
              <input
                type={showSecrets ? 'text' : 'password'}
                required
                value={form.DISCORD_TOKEN}
                onChange={(e) => set('DISCORD_TOKEN')(e.target.value)}
                placeholder="Paste your Discord Bot Token"
                style={inputStyle}
              />
              <p style={hintStyle}>Required. From Discord Developer Portal → Bot → Reset Token.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label style={labelStyle}>DISCORD_CLIENT_ID</label>
                <input
                  type="text"
                  value={form.DISCORD_CLIENT_ID}
                  onChange={(e) => set('DISCORD_CLIENT_ID')(e.target.value)}
                  placeholder="Application ID"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>DISCORD_CLIENT_SECRET</label>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={form.DISCORD_CLIENT_SECRET}
                  onChange={(e) => set('DISCORD_CLIENT_SECRET')(e.target.value)}
                  placeholder="OAuth2 Client Secret"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>BOT_OWNER_ID</label>
              <input
                type="text"
                value={form.BOT_OWNER_ID}
                onChange={(e) => set('BOT_OWNER_ID')(e.target.value)}
                placeholder="Your Discord User ID (comma-separated for multiple)"
                style={inputStyle}
              />
            </div>

            {detectedCallback && (
              <div>
                <p style={hintStyle}>Add this OAuth2 Redirect URI in the Discord Developer Portal:</p>
                <code
                  style={{
                    display: 'block',
                    marginTop: '4px',
                    fontFamily: 'var(--mono)',
                    fontSize: '12px',
                    padding: '8px 10px',
                    backgroundColor: 'var(--bg)',
                    border: '1px solid var(--border)',
                    overflowX: 'auto',
                    color: 'var(--text)'
                  }}
                >
                  {detectedCallback}
                </code>
              </div>
            )}
          </section>

          {/* 2. Web Dashboard & Security */}
          <section className="space-y-4 pb-5" style={{ borderBottom: '1px solid var(--border)' }}>
            <h2 className="text-base font-semibold text-discord-text">2. Web Dashboard &amp; Security</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label style={labelStyle}>DASHBOARD_ENABLED</label>
                <select
                  value={form.DASHBOARD_ENABLED}
                  onChange={(e) => set('DASHBOARD_ENABLED')(e.target.value)}
                  style={inputStyle}
                >
                  <option value="true">true</option>
                  <option value="false">false</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>DASHBOARD_PORT *</label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]{1,5}"
                  required
                  value={form.DASHBOARD_PORT}
                  onChange={(e) => set('DASHBOARD_PORT')(e.target.value)}
                  placeholder="3000"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>TRUST_PROXY</label>
                <select
                  value={form.TRUST_PROXY}
                  onChange={(e) => set('TRUST_PROXY')(e.target.value)}
                  style={inputStyle}
                >
                  <option value="">(default)</option>
                  <option value="true">true</option>
                  <option value="false">false</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label style={labelStyle}>NEXTAUTH_URL *</label>
                <input
                  type="url"
                  required
                  value={form.NEXTAUTH_URL}
                  onChange={(e) => set('NEXTAUTH_URL')(e.target.value)}
                  placeholder="https://panel.example.com"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>NEXTAUTH_SECRET</label>
                <input
                  type={showSecrets ? 'text' : 'password'}
                  value={form.NEXTAUTH_SECRET}
                  onChange={(e) => set('NEXTAUTH_SECRET')(e.target.value)}
                  placeholder="Auto-generated if empty"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Setup token (printed in the server console)</label>
              <input
                type="password"
                value={setupToken}
                onChange={(e) => setSetupToken(e.target.value)}
                placeholder="Paste the token from the console"
                style={inputStyle}
              />
            </div>

            <div>
              <label style={labelStyle}>DASHBOARD_PASSWORD (optional gate)</label>
              <input
                type={showSecrets ? 'text' : 'password'}
                value={form.DASHBOARD_PASSWORD}
                onChange={(e) => set('DASHBOARD_PASSWORD')(e.target.value)}
                placeholder="Leave empty to disable gate password"
                style={inputStyle}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label style={labelStyle}>ALLOWED_EMAILS</label>
                <input
                  type="text"
                  value={form.ALLOWED_EMAILS}
                  onChange={(e) => set('ALLOWED_EMAILS')(e.target.value)}
                  placeholder="Comma-separated emails"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>ALLOWED_IDS</label>
                <input
                  type="text"
                  value={form.ALLOWED_IDS}
                  onChange={(e) => set('ALLOWED_IDS')(e.target.value)}
                  placeholder="Comma-separated Discord user IDs"
                  style={inputStyle}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>AUTH_DENIED_MESSAGE</label>
              <input
                type="text"
                value={form.AUTH_DENIED_MESSAGE}
                onChange={(e) => set('AUTH_DENIED_MESSAGE')(e.target.value)}
                style={inputStyle}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label style={labelStyle}>NEXT_PUBLIC_BRAND_NAME</label>
                <input
                  type="text"
                  value={form.NEXT_PUBLIC_BRAND_NAME}
                  onChange={(e) => set('NEXT_PUBLIC_BRAND_NAME')(e.target.value)}
                  placeholder="Optional instance name"
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>NEXT_PUBLIC_BRAND_TAGLINE</label>
                <input
                  type="text"
                  value={form.NEXT_PUBLIC_BRAND_TAGLINE}
                  onChange={(e) => set('NEXT_PUBLIC_BRAND_TAGLINE')(e.target.value)}
                  placeholder="Optional tagline"
                  style={inputStyle}
                />
              </div>
            </div>
          </section>

          {/* 3. Bot Behaviour */}
          <section className="space-y-4 pb-5" style={{ borderBottom: '1px solid var(--border)' }}>
            <h2 className="text-base font-semibold text-discord-text">3. Bot Behaviour</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label style={labelStyle}>BOT_PREFIX</label>
                <input
                  type="text"
                  value={form.BOT_PREFIX}
                  onChange={(e) => set('BOT_PREFIX')(e.target.value)}
                  style={inputStyle}
                />
              </div>
              <div>
                <label style={labelStyle}>BOT_LANGUAGE</label>
                <select
                  value={form.BOT_LANGUAGE}
                  onChange={(e) => set('BOT_LANGUAGE')(e.target.value)}
                  style={inputStyle}
                >
                  {['en', 'sk', 'cs', 'de', 'pl', 'ru', 'es', 'ja', 'tr'].map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* 4. Database */}
          <section className="space-y-4 pb-5" style={{ borderBottom: '1px solid var(--border)' }}>
            <h2 className="text-base font-semibold text-discord-text">4. Database</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label style={labelStyle}>DATABASE_TYPE</label>
                <select
                  value={form.DATABASE_TYPE}
                  onChange={(e) => set('DATABASE_TYPE')(e.target.value)}
                  style={inputStyle}
                >
                  <option value="json">json (no external DB needed)</option>
                  <option value="mysql">mysql</option>
                </select>
              </div>
              <div>
                <label style={labelStyle}>DATA_PATH</label>
                <input
                  type="text"
                  value={form.DATA_PATH}
                  onChange={(e) => set('DATA_PATH')(e.target.value)}
                  style={inputStyle}
                />
              </div>
            </div>

            {form.DATABASE_TYPE === 'mysql' && (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                <div>
                  <label style={labelStyle}>DB_HOST</label>
                  <input
                    type="text"
                    value={form.DB_HOST}
                    onChange={(e) => set('DB_HOST')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>DB_PORT</label>
                  <input
                    type="text"
                    value={form.DB_PORT}
                    onChange={(e) => set('DB_PORT')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>DB_NAME</label>
                  <input
                    type="text"
                    value={form.DB_NAME}
                    onChange={(e) => set('DB_NAME')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>DB_USER</label>
                  <input
                    type="text"
                    value={form.DB_USER}
                    onChange={(e) => set('DB_USER')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div className="md:col-span-2">
                  <label style={labelStyle}>DB_PASSWORD</label>
                  <input
                    type={showSecrets ? 'text' : 'password'}
                    value={form.DB_PASSWORD}
                    onChange={(e) => set('DB_PASSWORD')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>DB_SSL</label>
                  <select value={form.DB_SSL} onChange={(e) => set('DB_SSL')(e.target.value)} style={inputStyle}>
                    <option value="false">false</option>
                    <option value="true">true</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>DB_ALLOW_PUBLIC_KEY</label>
                  <select value={form.DB_ALLOW_PUBLIC_KEY} onChange={(e) => set('DB_ALLOW_PUBLIC_KEY')(e.target.value)} style={inputStyle}>
                    <option value="false">false</option>
                    <option value="true">true</option>
                  </select>
                </div>
              </div>
            )}
          </section>

          {/* 5. Advanced (Logging, Backups, Runtime) */}
          <details className="pb-4" style={{ borderBottom: '1px solid var(--border)' }}>
            <summary className="cursor-pointer text-base font-semibold text-discord-text">
              5. Advanced (Logging, Backups, Runtime)
            </summary>
            <div className="space-y-4 mt-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label style={labelStyle}>NODE_ENV</label>
                  <select value={form.NODE_ENV} onChange={(e) => set('NODE_ENV')(e.target.value)} style={inputStyle}>
                    <option value="production">production</option>
                    <option value="development">development</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>LOG_TO_FILE</label>
                  <select
                    value={form.LOG_TO_FILE}
                    onChange={(e) => set('LOG_TO_FILE')(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>LOG_DIR</label>
                  <input
                    type="text"
                    value={form.LOG_DIR}
                    onChange={(e) => set('LOG_DIR')(e.target.value)}
                    placeholder="Default: <DATA_PATH>/logs"
                    style={inputStyle}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label style={labelStyle}>LOG_MAX_SIZE (MB)</label>
                  <input
                    type="text"
                    value={form.LOG_MAX_SIZE}
                    onChange={(e) => set('LOG_MAX_SIZE')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>LOG_MAX_FILES</label>
                  <input
                    type="text"
                    value={form.LOG_MAX_FILES}
                    onChange={(e) => set('LOG_MAX_FILES')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>MAX_LOGS (archives)</label>
                  <input
                    type="text"
                    value={form.MAX_LOGS}
                    onChange={(e) => set('MAX_LOGS')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label style={labelStyle}>AUTO_BACKUP</label>
                  <select
                    value={form.AUTO_BACKUP}
                    onChange={(e) => set('AUTO_BACKUP')(e.target.value)}
                    style={inputStyle}
                  >
                    <option value="true">true</option>
                    <option value="false">false</option>
                  </select>
                </div>
                <div>
                  <label style={labelStyle}>BACKUP_KEEP</label>
                  <input
                    type="text"
                    value={form.BACKUP_KEEP}
                    onChange={(e) => set('BACKUP_KEEP')(e.target.value)}
                    style={inputStyle}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>DISABLED_COMMANDS (optional)</label>
                <input
                  type="text"
                  value={form.DISABLED_COMMANDS}
                  onChange={(e) => set('DISABLED_COMMANDS')(e.target.value)}
                  placeholder="crypto,matchmaking,gamestats,adventure,wordle,thisorthat,ship,marry,connect4,digest,whatdidimiss"
                  style={inputStyle}
                />
                <p style={hintStyle}>
                  Optional. Discord allows max 100 global slash commands. The bot has exactly 100, so the list is
                  pre-filled with rarely used ones (some games and extras) to leave room. Commands listed here are
                  omitted from the / menu but still work via prefix (!). Clear a name to get it back in the menu.
                </p>
              </div>
            </div>
          </details>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button type="submit" disabled={saving} className="btn btn-primary vorqul-btn-primary">
              {saving ? 'Saving .env...' : 'Save .env & Start Bot'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDiagOpen(true);
                loadDiagnostics();
              }}
              className="btn btn-secondary vorqul-btn-secondary"
            >
              {t('app.setup.recheck')}
            </button>
            <a href="/login" className="btn btn-secondary vorqul-btn-secondary">
              <Icon name="back" size={16} /> {t('app.setup.back')}
            </a>
          </div>
        </form>

        {diagOpen && checks && (
          <div className="mt-6 pt-4" style={{ borderTop: '1px solid var(--border)' }}>
            <h3 className="text-sm font-semibold text-discord-text mb-2">{t('app.setup.title')}</h3>
            <ul style={{ listStyle: 'none' }}>
              {checks.map((c) => (
                <li
                  key={c.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '12px minmax(0, 200px) minmax(0, 1fr)',
                    gap: '12px',
                    alignItems: 'baseline',
                    padding: '8px 0',
                    borderTop: '1px solid var(--border)'
                  }}
                >
                  <span
                    aria-hidden="true"
                    style={{ width: '8px', height: '8px', backgroundColor: COLOR[c.state], display: 'inline-block' }}
                  />
                  <code style={{ fontFamily: 'var(--mono)', fontSize: '13px', color: 'var(--text)' }}>{c.id}</code>
                  <span style={{ fontSize: '13px', color: c.state === 'ok' ? 'var(--muted)' : COLOR[c.state] }}>
                    {t(`app.setup.c.${c.code}`)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

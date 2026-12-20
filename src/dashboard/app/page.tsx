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

import { useSession, signIn, signOut } from 'next-auth/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import Logo from './components/Logo';
import Icon from './components/Icon';
import { useTheme } from './components/ThemeProvider';
import { LanguageSwitcher, useT } from './components/LanguageProvider';
import { LANGUAGES } from '@/lib/languages';
import { MODULES } from '@shared/moduleRegistry';
import { brand } from '@/lib/brand';

const DISCORD_ICON = (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
  </svg>
);

const COMMAND_COUNT = 86;

const MOD_COMMANDS = ['/ban', '/tempban', '/softban', '/kick', '/timeout', '/warn', '/case', '/jail', '/lockdown'];
const TERM_LINES = [
  '/ban  /tempban  /softban  /kick  /timeout',
  '/warn  /case  /jail  /lockdown  /rank',
  '/ticket  /giveaway  /poll  /verify  /feed',
];

const ROWS = ['welcome', 'leveling', 'economy', 'orders', 'ticket', 'gift', 'feed', 'crypto', 'link', 'globe'];

export default function Home() {
  const { data: session, status } = useSession();
  const t = useT();
  const { theme, toggleTheme } = useTheme();

  const [version, setVersion] = useState('');
  useEffect(() => {
    fetch('/api/gate').then((r) => r.json()).then((d) => {
      setVersion(String(d?.version || ''));
    }).catch(() => {});
    console.log(`%cvorqul%c  you are reading the console, so the source is here: ${brand.repo}`, 'color:#1A8C99;font-weight:600', '');
  }, []);

  if (status === 'loading') {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: '#14120F', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <p style={{ color: '#948C7C', fontFamily: 'var(--mono)', fontSize: '13px' }}>{t('lp.loading')}</p>
      </div>
    );
  }

  return (
    <div className="lp">
      <nav className="lp-nav vorqul-lp-nav">
        <div className="lp-container vorqul-lp-container">
          <div className="lp-nav-inner vorqul-lp-nav-inner">
            <div className="lp-brand vorqul-lp-brand">
              <Logo size={32} />
              <span className="lp-brand-text vorqul-lp-brand-text">{brand.name}</span>
            </div>

            <div className="lp-nav-actions vorqul-lp-nav-actions">
              <LanguageSwitcher compact />
              <button type="button" className="ds-theme" onClick={toggleTheme} aria-label={t('dash2.nav.theme')} title={t('dash2.nav.theme')}>
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
              </button>
              {session ? (
                <>
                  <Link href="/dashboard" className="btn btn-primary vorqul-btn-primary">{t('lp.dashboard')}</Link>
                  <div className="lp-user vorqul-lp-user">
                    {session.user?.image && <img src={session.user.image} alt={t('app.common.avatar')} />}
                    <span className="lp-user-name vorqul-lp-user-name">{session.user?.name}</span>
                  </div>
                  <button type="button" onClick={() => signOut()} className="btn btn-secondary vorqul-btn-secondary">{t('home.signOut')}</button>
                </>
              ) : (
                <button onClick={() => signIn('discord')} className="btn btn-primary vorqul-btn-primary">
                  {DISCORD_ICON}
                  {t('lp.signIn')}
                </button>
              )}
            </div>
          </div>
        </div>
      </nav>

      <main>
        <div className="lp-container vorqul-lp-container">
          <section className="lp-hero-grid vorqul-lp-hero-grid">
            <div className="animate-fadeInUp">
              {version && <p className="lp-version vorqul-lp-version">{t('lp.version', { version })}</p>}
              <h1 className="lp-title vorqul-lp-title">{t('lp.title')}</h1>
              <p className="lp-lead vorqul-lp-lead">{t('lp.lead')}</p>

              <div className="lp-cta vorqul-lp-cta">
                {!session && (
                  <button onClick={() => signIn('discord')} className="btn btn-primary vorqul-btn-primary lp-btn-lg vorqul-lp-btn-lg">
                    {DISCORD_ICON}
                    {t('lp.getStarted')}
                  </button>
                )}
                <Link href="/dashboard" className="btn btn-secondary vorqul-btn-secondary lp-btn-lg vorqul-lp-btn-lg">
                  {t('lp.dashboard')}
                </Link>
                <a href="https://vorqul.com/docs/install/vorqulbot" target="_blank" rel="noopener noreferrer" className={`btn ${session ? 'btn-primary vorqul-btn-primary' : 'btn-secondary vorqul-btn-secondary'} lp-btn-lg vorqul-lp-btn-lg`}>
                  <Icon name="terminal" size={18} />
                  {t('lp.install')}
                </a>
                <a href="https://vorqul.com/features/vorqulbot" target="_blank" rel="noopener noreferrer" className="btn btn-secondary vorqul-btn-secondary lp-btn-lg vorqul-lp-btn-lg">
                  <Icon name="modules" size={18} />
                  {t('lp.features')}
                </a>
              </div>

              <div className="lp-facts vorqul-lp-facts">
                <span><b>{COMMAND_COUNT}</b>{t('lp.factCommands')}</span>
                <span><b>{MODULES.length}</b>{t('lp.factModules')}</span>
                <span><b>{LANGUAGES.length}</b>{t('lp.factLanguages')}</span>
              </div>
            </div>

            <div className="lp-term vorqul-lp-term animate-fadeInUp" style={{ animationDelay: '80ms' }} aria-hidden="true">
              <div className="lp-term-bar vorqul-lp-term-bar">{t('lp.termTitle')}</div>
              <pre>
                <span className="ok">[INFO]</span> <span className="cmd">Registered {COMMAND_COUNT} of {COMMAND_COUNT} slash commands</span>
                {'\n\n'}
                {TERM_LINES.map((line, i) => (
                  <span key={i} className="dim">{line}{'\n'}</span>
                ))}
              </pre>
            </div>
          </section>

          <section className="lp-section vorqul-lp-section">
            <h2 className="lp-section-title vorqul-lp-section-title">{t('lp.modTitle')}</h2>

            <div className="lp-mod-grid vorqul-lp-mod-grid">
              <div className="lp-block vorqul-lp-block">
                <h3>{t('lp.f.moderation.t')}</h3>
                <p>{t('lp.f.moderation.d')}</p>
                <div className="lp-cmds vorqul-lp-cmds">
                  {MOD_COMMANDS.map((c) => <span key={c}>{c}</span>)}
                </div>
              </div>

              <div className="lp-mod-side vorqul-lp-mod-side">
                {(['automod', 'logging'] as const).map((k) => (
                  <div key={k} className="lp-block vorqul-lp-block is-small">
                    <h3>{t(`lp.f.${k}.t`)}</h3>
                    <p>{t(`lp.f.${k}.d`)}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="lp-rows vorqul-lp-rows">
              <h3 className="lp-rows-title vorqul-lp-rows-title">{t('lp.modMore')}</h3>
              <div className="lp-row vorqul-lp-row">
                <h3>{t('lp.texts.t')}</h3>
                <p>{t('lp.texts.d')}</p>
              </div>
              {ROWS.map((k) => (
                <div key={k} className="lp-row vorqul-lp-row">
                  <h3>{t(`lp.f.${k}.t`)}</h3>
                  <p>{t(`lp.f.${k}.d`)}</p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>

      <footer className="lp-footer vorqul-lp-footer">
        <div className="lp-container vorqul-lp-container">
          <div className="lp-footer-inner vorqul-lp-footer-inner">
            <div className="lp-footer-brand vorqul-lp-footer-brand">
              <Logo size={24} />
              <span>{brand.name}</span>
            </div>
            <p>{t('lp.foot', { author: brand.author })}</p>
            <p className="lp-footer-meta vorqul-lp-footer-meta">
              © 2024-2026 <a href={brand.site} target="_blank" rel="noreferrer">{brand.product}</a> {t('app.lp.by')} <a href="https://yamiru.com" target="_blank" rel="noreferrer">{brand.author}</a> · <a href={brand.repo} target="_blank" rel="noreferrer">{t('lp.footSource')}</a>
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

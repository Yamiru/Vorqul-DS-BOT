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


import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';
import Icon, { type IconName } from './Icon';
import Logo from './Logo';
import { useTheme } from './ThemeProvider';
import { LanguageSwitcher, useT } from './LanguageProvider';
import { brand } from '../../lib/brand';

export const TABS = [
  { id: 'general', labelKey: 'sx.settings.tab.general', icon: 'settings' },
  { id: 'channels', labelKey: 'sx.settings.tab.channels', icon: 'logs' },
  { id: 'links', labelKey: 'sx.settings.tab.links', icon: 'link' },
  { id: 'analytics', labelKey: 'sx.settings.tab.analytics', icon: 'analytics' },
  { id: 'welcome', labelKey: 'sx.settings.tab.welcome', icon: 'welcome' },
  { id: 'sticky', labelKey: 'sx.settings.tab.sticky', icon: 'sticky' },
  { id: 'birthday', labelKey: 'sx.settings.tab.birthday', icon: 'birthday' },
  { id: 'confessions', labelKey: 'sx.settings.tab.confessions', icon: 'confessions' },
  { id: 'embed', labelKey: 'sx.settings.tab.embed', icon: 'embed' },
  { id: 'automod', labelKey: 'sx.settings.tab.automod', icon: 'automod' },
  { id: 'security', labelKey: 'sx.settings.tab.security', icon: 'antinuke' },
  { id: 'servertools', labelKey: 'sx.settings.tab.servertools', icon: 'moderation' },
  { id: 'tracking', labelKey: 'sx.settings.tab.tracking', icon: 'analytics' },
  { id: 'logging', labelKey: 'sx.settings.tab.logging', icon: 'logs' },
  { id: 'leveling', labelKey: 'sx.settings.tab.leveling', icon: 'leveling' },
  { id: 'economy', labelKey: 'sx.settings.tab.economy', icon: 'economy' },
  { id: 'tickets', labelKey: 'sx.settings.tab.tickets', icon: 'ticket' },
  { id: 'orders', labelKey: 'dash2.orders.tab', icon: 'orders' },
  { id: 'appeals', labelKey: 'sx.settings.tab.appeals', icon: 'appeals' },
  { id: 'applications', labelKey: 'sx.settings.tab.applications', icon: 'applications' },
  { id: 'polls', labelKey: 'sx.settings.tab.polls', icon: 'games' },
  { id: 'giveaways', labelKey: 'sx.settings.tab.giveaways', icon: 'gift' },
  { id: 'reactionroles', labelKey: 'sx.settings.tab.reactionroles', icon: 'reactionroles' },
  { id: 'tempchannels', labelKey: 'sx.settings.tab.tempchannels', icon: 'tempchannels' },
  { id: 'channelstats', labelKey: 'sx.settings.tab.channelstats', icon: 'analytics' },
  { id: 'verification', labelKey: 'sx.settings.tab.verification', icon: 'check' },
  { id: 'starboard', labelKey: 'sx.settings.tab.starboard', icon: 'starboard' },
  { id: 'games', labelKey: 'sx.settings.tab.games', icon: 'games' },
  { id: 'teams', labelKey: 'Teams', icon: 'reputation' },
  { id: 'crypto', labelKey: 'sx.settings.tab.crypto', icon: 'crypto' },
  { id: 'socials', labelKey: 'sx.settings.tab.socials', icon: 'globe' },
  { id: 'suggestions', labelKey: 'sx.settings.tab.suggestions', icon: 'suggestions' },
  { id: 'reputation', labelKey: 'sx.settings.tab.reputation', icon: 'reputation' },
  { id: 'counting', labelKey: 'sx.settings.tab.counting', icon: 'counting' },
  { id: 'autoresponse', labelKey: 'sx.settings.tab.autoresponse', icon: 'autoresponse' },
  { id: 'feeds', labelKey: 'sx.settings.tab.feeds', icon: 'feed' },
  { id: 'reminders', labelKey: 'sx.settings.tab.reminders', icon: 'reminders' },
  { id: 'tags', labelKey: 'sx.settings.tab.tags', icon: 'tags' },
  { id: 'texts', labelKey: 'dash2.texts.tab', icon: 'embed' },
  { id: 'warnings', labelKey: 'sx.settings.tab.warnings', icon: 'warnings' },
  { id: 'backup', labelKey: 'sx.settings.tab.backup', icon: 'backup' },
  { id: 'extras', labelKey: 'sx.settings.tab.extras', icon: 'settings' },
  { id: 'webhooks', labelKey: 'sx.settings.tab.webhooks', icon: 'webhooks' },
  { id: 'apikeys', labelKey: 'sx.settings.tab.apikeys', icon: 'apikeys' },
  { id: 'plugins', labelKey: 'sx.settings.tab.plugins', icon: 'plugins' },
  { id: 'audit', labelKey: 'sx.settings.tab.audit', icon: 'audit' },
  { id: 'help', labelKey: 'sx.settings.tab.help', icon: 'help' },
] as const;

export const GROUPS: { labelKey: string; icon: IconName; color: string; ids: string[] }[] = [
  { labelKey: 'dash2.nav.start', icon: 'overview', color: 'var(--link)', ids: ['general', 'channels', 'analytics', 'links'] },
  { labelKey: 'dash2.nav.store', icon: 'orders', color: 'var(--warn)', ids: ['orders', 'tickets', 'applications', 'appeals', 'suggestions'] },
  { labelKey: 'dash2.nav.safety', icon: 'moderation', color: 'var(--danger)', ids: ['automod', 'security', 'servertools', 'verification', 'warnings', 'logging'] },
  { labelKey: 'dash2.nav.members', icon: 'welcome', color: 'var(--ok)', ids: ['welcome', 'reactionroles', 'tempchannels', 'channelstats', 'tracking', 'birthday', 'reputation', 'confessions'] },
  { labelKey: 'dash2.nav.fun', icon: 'games', color: 'var(--link)', ids: ['leveling', 'economy', 'games', 'teams', 'polls', 'giveaways', 'starboard', 'counting', 'crypto'] },
  { labelKey: 'dash2.nav.messages', icon: 'embed', color: 'var(--info)', ids: ['embed', 'texts', 'sticky', 'autoresponse', 'tags', 'reminders', 'feeds', 'socials'] },
  { labelKey: 'dash2.nav.system', icon: 'modules', color: 'var(--text-soft)', ids: ['backup', 'plugins', 'webhooks', 'apikeys', 'audit', 'extras', 'help'] },
];

export const LAST_GUILD_KEY = 'vd-last-guild';

type Tab = (typeof TABS)[number];

interface ShellProps {
  children: ReactNode;
  guildId?: string;
  activeTab?: string;
  onTab?: (id: string) => void;
  allowed?: readonly string[] | null;
  guildName?: string;
  guilds?: { id: string; name: string }[];
  gateEnabled?: boolean;
}

export default function DashShell({ children, guildId, activeTab, onTab, allowed, guildName, guilds = [], gateEnabled }: ShellProps) {
  const t = useT();
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const { data: session } = useSession();
  const [query, setQuery] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [lastGuild, setLastGuild] = useState('');

  const activeGroup = GROUPS.find((g) => g.ids.includes(activeTab || ''))?.labelKey;
  const target = guildId || lastGuild;

  useEffect(() => {
    if (guildId) localStorage.setItem(LAST_GUILD_KEY, guildId);
    else setLastGuild(localStorage.getItem(LAST_GUILD_KEY) || '');
  }, [guildId]);

  useEffect(() => {
    if (activeGroup) setOpen((prev) => ({ ...prev, [activeGroup]: true }));
  }, [activeGroup]);

  const q = query.trim().toLowerCase();
  const groups = useMemo(() => GROUPS.map((group) => ({
    ...group,
    items: group.ids
      .map((id) => TABS.find((tab) => tab.id === id))
      .filter((tab): tab is Tab => !!tab && (!allowed || allowed.includes(tab.id) || (tab.id === 'extras' && allowed.includes('modmail'))))
      .filter((tab) => !q || t(tab.labelKey).toLowerCase().includes(q)),
  })).filter((group) => group.items.length > 0), [allowed, q, t]);

  const go = (id: string) => {
    setDrawer(false);
    setQuery('');
    if (onTab) onTab(id);
    else if (target) router.push(`/dashboard/${target}/settings?tab=${id}`);
  };

  const canGo = !!onTab || !!target;

  return (
    <div className="ds">
      <div className={`ds-backdrop vorqul-ds-backdrop${drawer ? ' is-open' : ''}`} onClick={() => setDrawer(false)} aria-hidden="true" />
      <aside className={`ds-side vorqul-ds-side${drawer ? ' is-open' : ''}`} aria-label={t('dash2.nav.menu')}>
        <Link href="/" className="ds-brand vorqul-ds-brand" onClick={() => setDrawer(false)}>
          <Logo size={30} />
          <span>{brand.name}</span>
        </Link>

        {guilds.length > 1 ? (
          <select
            className="ds-guild vorqul-ds-guild"
            value={guildId}
            aria-label={t('sx.settings.server')}
            onChange={(e) => { if (e.target.value !== guildId) window.location.href = `/dashboard/${e.target.value}/settings`; }}
          >
            {guilds.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        ) : guildId ? (
          <div className="ds-guild-name vorqul-ds-guild-name">{guildName || t('sx.settings.server')}</div>
        ) : null}

        <nav className="ds-nav vorqul-ds-nav">
          <Link href="/dashboard" className={`ds-link vorqul-ds-link${!guildId ? ' is-active' : ''}`} onClick={() => setDrawer(false)} aria-current={!guildId ? 'page' : undefined}>
            <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: 'var(--muted)' }}><Icon name="server" size={16} /></span>
            <span>{t('home.yourServers')}</span>
          </Link>

          {groups.map((group) => {
            const expanded = !!q || !!open[group.labelKey];
            return (
              <div key={group.labelKey} className="ds-group vorqul-ds-group">
                <button
                  type="button"
                  className="ds-group-head vorqul-ds-group-head"
                  aria-expanded={expanded}
                  onClick={() => setOpen((prev) => ({ ...prev, [group.labelKey]: !prev[group.labelKey] }))}
                >
                  <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: group.color }}><Icon name={group.icon} size={16} /></span>
                  <span className="ds-group-title vorqul-ds-group-title">{t(group.labelKey)}</span>
                  <svg className="ds-chev vorqul-ds-chev" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                </button>
                {expanded && (
                  <div className="ds-items vorqul-ds-items">
                    {group.items.map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        className={`ds-item vorqul-ds-item${activeTab === tab.id ? ' is-active' : ''}`}
                        style={{ ['--c' as string]: group.color }}
                        disabled={!canGo}
                        title={canGo ? undefined : t('dash2.nav.chooseServer')}
                        aria-current={activeTab === tab.id ? 'page' : undefined}
                        onClick={() => go(tab.id)}
                      >
                        <Icon name={tab.icon} size={16} /><span>{t(tab.labelKey)}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {gateEnabled && (
          <button
            type="button"
            className="ds-lock vorqul-ds-lock"
            onClick={async () => {
              await fetch('/api/gate', { method: 'DELETE' }).catch((error: unknown) => console.debug('DashShell: suppressed error', error));
              window.location.href = '/gate';
            }}
          >{t('sx.settings.lockDashboard')}</button>
        )}

        <a className="ds-feedback vorqul-ds-feedback" href="https://github.com/Yamiru/Vorqul-DS-BOT/issues" target="_blank" rel="noopener noreferrer">
          {t('dash2.nav.feedback')}
        </a>
      </aside>

      <div className="ds-body vorqul-ds-body">
        <header className="ds-top vorqul-ds-top">
          <button type="button" className="ds-burger vorqul-ds-burger" aria-label={t('dash2.nav.menu')} aria-expanded={drawer} onClick={() => setDrawer((v) => !v)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
          </button>
          <input
            type="search"
            className="ds-search vorqul-ds-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && groups[0] && canGo) go(groups[0].items[0].id); }}
            placeholder={t('dash2.nav.search')}
            aria-label={t('dash2.nav.search')}
          />
          <div className="ds-top-end vorqul-ds-top-end">
            <LanguageSwitcher compact />
            <button type="button" className="ds-theme" onClick={toggleTheme} aria-label={t('dash2.nav.theme')} title={t('dash2.nav.theme')}>
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
            </button>
            <div className="ds-user vorqul-ds-user">
              {session?.user?.image && <img src={session.user.image} alt={t('app.common.avatar')} />}
              <span>{session?.user?.name}</span>
            </div>
            <button type="button" className="ds-out vorqul-ds-out" onClick={() => signOut()}>{t('home.signOut')}</button>
          </div>
        </header>
        <main className="ds-main vorqul-ds-main">{children}</main>
      </div>
    </div>
  );
}

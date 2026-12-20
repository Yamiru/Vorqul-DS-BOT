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


import { useSession, signOut } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import BotStatusPanel from '../components/BotStatusPanel';
import DashShell from '../components/DashShell';
import Icon, { type IconName } from '../components/Icon';
import { useT } from '../components/LanguageProvider';

interface Guild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
  hasBot?: boolean;
}

export default function Dashboard() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<{ message: string; needsRelogin: boolean } | null>(null);
  const [restricted, setRestricted] = useState(false);
  const t = useT();

  const canInvite = !restricted || (session as any)?.isOwnerTier === true;

  useEffect(() => {
    fetch('/api/gate').then((r) => r.json()).then((d) => setRestricted(!!d?.restricted)).catch(() => {});
  }, []);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.push('/login');
    }
  }, [status, router]);

  useEffect(() => {
    if (status === 'authenticated') {
      fetchGuilds();
    }
  }, [status]);

  const fetchGuilds = async (refresh = false) => {
    setError(null);
    if (refresh) setRefreshing(true);
    try {
      const res = await fetch(refresh ? '/api/me/guilds?refresh=1' : '/api/me/guilds', { cache: 'no-store' });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError({
          message: data?.message || t('app.dash.loadErr', { status: res.status }),
          needsRelogin: data?.error === 'token_expired' || data?.error === 'unauthenticated'
        });
        setGuilds([]);
        return;
      }

      setGuilds(Array.isArray(data.guilds) ? data.guilds : []);
    } catch (err) {
      console.error('Error fetching guilds:', err);
      setError({ message: t('home.apiUnreachable'), needsRelogin: false });
      setGuilds([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div style={{ minHeight: '100vh', backgroundColor: 'var(--bg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
          <div className="animate-spin" style={{ width: '48px', height: '48px', border: '4px solid var(--accent)', borderTopColor: 'transparent', borderRadius: '50%' }}></div>
          <p style={{ color: 'var(--muted)' }}>{t('app.dash.loading')}</p>
        </div>
      </div>
    );
  }

  const clientId = process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID || '';

  const withBot = guilds.filter((g) => g.hasBot).length;
  const owned = guilds.filter((g) => g.owner).length;
  const tile = (icon: IconName, color: string, label: string, value: number) => (
    <div className="ds-tile vorqul-ds-tile">
      <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: color }}><Icon name={icon} size={20} /></span>
      <div>
        <div className="ds-tile-label vorqul-ds-tile-label">{label}</div>
        <div className="ds-tile-value vorqul-ds-tile-value">{value}</div>
      </div>
    </div>
  );
  const icon = (guild: Guild, dim: boolean) => guild.icon ? (
    <img src={`https://cdn.discordapp.com/icons/${guild.id}/${guild.icon}.png?size=128`} alt={guild.name} style={{ width: 44, height: 44, borderRadius: '50%', filter: dim ? 'grayscale(60%)' : undefined }} />
  ) : (
    <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: dim ? 'var(--muted)' : 'var(--link)', width: 44, height: 44, fontWeight: 600, fontSize: 18 }}>{guild.name.charAt(0)}</span>
  );

  return (
    <DashShell>
      <div className="ds-page vorqul-ds-page">
        <div className="ds-page-head vorqul-ds-page-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <h1>
            <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: 'var(--link)', width: 40, height: 40 }}><Icon name="server" size={20} /></span>
            {t('home.yourServers')}
          </h1>
          <button
            type="button"
            onClick={() => fetchGuilds(true)}
            disabled={refreshing}
            className="btn btn-secondary vorqul-btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '7px 14px', fontSize: 13 }}
          >
            <Icon name="refresh" size={15} />
            {refreshing ? t('app.dash.loading') : t('dash2.refresh')}
          </button>
        </div>

        {!error && guilds.length > 0 && (
          <div className="ds-tiles vorqul-ds-tiles">
            {tile('server', 'var(--link)', t('home.yourServers'), guilds.length)}
            {tile('check', 'var(--ok)', t('home.botAdded'), withBot)}
            {tile('overview', 'var(--danger)', t('home.botMissing'), guilds.length - withBot)}
            {tile('moderation', 'var(--warn)', t('app.dash.owner'), owned)}
          </div>
        )}

        <section className="ds-card vorqul-ds-card">
          <div className="ds-card-head vorqul-ds-card-head">
            <span className="ds-dot vorqul-ds-dot" style={{ ['--c' as string]: 'var(--link)' }}><Icon name="modules" size={16} /></span>
            <h2>{t('home.selectServer')}</h2>
          </div>
          <div className="ds-card-body vorqul-ds-card-body">
            {error ? (
              <div style={{ textAlign: 'center', padding: '28px 8px' }}>
                <h3 style={{ color: 'var(--text)', marginBottom: '8px' }}>{t('home.loadFailed')}</h3>
                <p style={{ color: 'var(--muted)', marginBottom: '20px' }}>{error.message}</p>
                {error.needsRelogin ? (
                  <button onClick={() => signOut({ callbackUrl: '/login' })} className="btn btn-primary vorqul-btn-primary">{t('home.relogin')}</button>
                ) : (
                  <button onClick={() => { setLoading(true); fetchGuilds(); }} className="btn btn-primary vorqul-btn-primary">{t('common.retry')}</button>
                )}
              </div>
            ) : guilds.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '28px 8px' }}>
                <h3 style={{ color: 'var(--text)', marginBottom: '8px' }}>{t('home.noServers')}</h3>
                <p style={{ color: 'var(--muted)', marginBottom: '20px' }}>{t('home.noServersHint')}</p>
                {canInvite && (
                  <a href={`https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands`} target="_blank" rel="noopener noreferrer" className="btn btn-primary vorqul-btn-primary">
                    {t('home.addBot')}
                  </a>
                )}
              </div>
            ) : (
              <table className="ds-table vorqul-ds-table" style={{ margin: '-18px', width: 'calc(100% + 36px)' }}>
                <tbody>
                  {guilds.map((guild) => (
                    <tr key={guild.id}>
                      <td style={{ width: 70 }}>{icon(guild, !guild.hasBot)}</td>
                      <td style={{ fontWeight: 600, color: guild.hasBot ? 'var(--text)' : 'var(--muted)' }}>{guild.name}</td>
                      <td>
                        {guild.hasBot
                          ? <span className="badge badge-green">{t('app.dash.botActive')}</span>
                          : <span className="badge badge-red">{t('home.botMissing')}</span>}
                      </td>
                      <td className="ds-hide-sm vorqul-ds-hide-sm"><span className="badge badge-blue">{guild.owner ? t('app.dash.owner') : t('app.dash.admin')}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        {guild.hasBot ? (
                          <Link href={`/dashboard/${guild.id}/settings`} className="btn btn-primary vorqul-btn-primary" style={{ padding: '7px 16px', fontSize: 13 }}>{t('dash2.manage')}</Link>
                        ) : canInvite ? (
                          <a href={`https://discord.com/api/oauth2/authorize?client_id=${clientId}&permissions=8&scope=bot%20applications.commands&guild_id=${guild.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary vorqul-btn-secondary" style={{ padding: '7px 16px', fontSize: 13 }}>
                            {t('app.dash.add')}
                          </a>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </section>

        <BotStatusPanel />
      </div>
    </DashShell>
  );
}

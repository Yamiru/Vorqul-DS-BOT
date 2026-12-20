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

import { NextAuthOptions, getServerSession } from 'next-auth';
import { decode } from 'next-auth/jwt';
import { cookies, headers } from 'next/headers';
import { requestIsHttps } from './requestProtocol';
import DiscordProvider from 'next-auth/providers/discord';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getDashboardSettings } from './guildSettings';
import { fetchUserGuilds, fetchBotGuildIds } from './discordGuildCache';
import { cleanRules } from '../../shared/panelAccess';

const MANAGE_GUILD = BigInt(0x20);
const ADMINISTRATOR = BigInt(0x8);

function ownerAllowlists(): { emails: string[]; ids: string[] } {
  return {
    emails: (process.env.ALLOWED_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean),
    ids: (process.env.ALLOWED_IDS || '').split(',').map((id) => id.trim()).filter(Boolean)
  };
}

export function isOwnerTier(userId: string | undefined | null, email: string | undefined | null): boolean {
  const { emails, ids } = ownerAllowlists();
  if (emails.length === 0 && ids.length === 0) return true;
  const normEmail = (email || '').toLowerCase().trim();
  return (!!normEmail && emails.includes(normEmail)) || (!!userId && ids.includes(userId));
}

export function dashboardIsRestricted(): boolean {
  const { emails, ids } = ownerAllowlists();
  return emails.length > 0 || ids.length > 0;
}

async function hasAnyManagedGuild(userId: string, accessToken: string): Promise<boolean> {
  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) return false;

  try {
    const [userGuilds, botGuildIds] = await Promise.all([
      fetchUserGuilds(accessToken),
      fetchBotGuildIds()
    ]);

    const sharedGuilds = userGuilds.filter((g) => botGuildIds.has(g.id));

    for (const g of sharedGuilds) {
      if (g.owner === true) return true;
      try {
        const perms = BigInt(g.permissions || '0');
        if ((perms & ADMINISTRATOR) === ADMINISTRATOR || (perms & MANAGE_GUILD) === MANAGE_GUILD) return true;
      } catch {
        /* vorqul */
      }

      const guildSettings = getDashboardSettings(g.id);
      const roleIds = [
        String(guildSettings?.managerRoleId || '').trim(),
        ...cleanRules(guildSettings?.panelAccess).map((r) => r.roleId)
      ].filter(Boolean);
      if (roleIds.length === 0) continue;

      try {
        const memberRes = await fetch(`https://discord.com/api/v10/guilds/${g.id}/members/${userId}`, {
          headers: { Authorization: `Bot ${botToken}` }
        });
        if (!memberRes.ok) continue;
        const member: any = await memberRes.json();
        if (Array.isArray(member.roles) && member.roles.some((r: string) => roleIds.includes(r))) return true;
      } catch {
        /* vorqul */
      }
    }
    return false;
  } catch {
    return false;
  }
}

let cachedSecret: string | null = null;

const getSecret = (): string => {
  if (cachedSecret) return cachedSecret;

  if (process.env.NEXTAUTH_SECRET) {
    cachedSecret = process.env.NEXTAUTH_SECRET.trim();
    return cachedSecret;
  }

  try {
    const dir = path.join(process.env.DATA_PATH || './data', 'secrets');
    const file = path.join(dir, 'nextauth_secret');
    if (fs.existsSync(file)) {
      const v = fs.readFileSync(file, 'utf-8').trim();
      if (v) {
        cachedSecret = v;
        return cachedSecret;
      }
    }
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const generated = crypto.randomBytes(32).toString('hex');
    try {
      fs.writeFileSync(file, generated, { encoding: 'utf-8', mode: 0o600, flag: 'wx' });
      cachedSecret = generated;
    } catch {
      cachedSecret = fs.readFileSync(file, 'utf-8').trim() || generated;
    }
    console.warn('[auth] NEXTAUTH_SECRET is not set - a random secret was written to data/secrets/. Set NEXTAUTH_SECRET in production.');
    return cachedSecret;
  } catch {
    if (!cachedSecret) cachedSecret = crypto.randomBytes(32).toString('hex');
    return cachedSecret;
  }
};

let lastStaleCookieWarn = 0;

export const getAuthOptions = (useSecureCookies?: boolean): NextAuthOptions => ({
  logger: {
    error(code, metadata) {
      // A cookie made with an older NEXTAUTH_SECRET cannot be read. It is not a fault: the person signs in again.
      if (code === 'JWT_SESSION_ERROR') {
        if (Date.now() - lastStaleCookieWarn > 10 * 60_000) {
          lastStaleCookieWarn = Date.now();
          console.warn('[auth] A browser sent a session cookie made with another NEXTAUTH_SECRET. Sign in again. Shown at most once per 10 minutes.');
        }
        return;
      }
      console.error(`[next-auth][error][${code}]`, metadata);
    }
  },
  ...(useSecureCookies === undefined ? {} : { useSecureCookies }),
  providers: [
    DiscordProvider({
      clientId: (process.env.DISCORD_CLIENT_ID || '').trim(),
      clientSecret: (process.env.DISCORD_CLIENT_SECRET || '').trim(),
      issuer: 'https://discord.com',
      authorization: {
        params: {
          scope: 'identify email guilds',
        },
      },
    }),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      if (!dashboardIsRestricted()) return true;

      const userId = (profile as any)?.id;
      const email = (user?.email || (profile as any)?.email) as string | undefined;

      if ((profile as any)?.verified === false) return false;
      if (isOwnerTier(userId, email)) return true;

      const accessToken = account?.access_token;
      if (userId && accessToken && (await hasAnyManagedGuild(userId, accessToken))) return true;

      return false;
    },
    async jwt({ token, account, profile }) {
      if (account) {
        token.accessToken = account.access_token;
        token.refreshToken = account.refresh_token;
        token.id = (profile as any)?.id;

        token.expiresAt = account.expires_at
          ? account.expires_at * 1000
          : Date.now() + 7 * 24 * 60 * 60 * 1000;
      }

      if (typeof token.expiresAt === 'number' && Date.now() >= token.expiresAt) {
        token.expired = true;
      }

      token.isOwnerTier = isOwnerTier(token.id as string | undefined, token.email as string | undefined);

      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session as any).expiresAt = token.expiresAt;
        (session as any).expired = token.expired === true;
        (session as any).isOwnerTier = token.isOwnerTier !== false;
      }
      return session;
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  secret: getSecret(),
});

export const authOptions: NextAuthOptions = getAuthOptions();

function readSessionCookie(cookieStore: Awaited<ReturnType<typeof cookies>>, baseName: string): string | null {
  const direct = cookieStore.get(baseName)?.value;
  if (direct) return direct;
  const chunks: string[] = [];
  for (let i = 0; i < 16; i++) {
    const part = cookieStore.get(`${baseName}.${i}`)?.value;
    if (!part) break;
    chunks.push(part);
  }
  return chunks.length > 0 ? chunks.join('') : null;
}

export async function getAppSession() {
  const h = await headers();
  const secure = requestIsHttps(h);
  const session: any = await getServerSession(getAuthOptions(secure));
  if (!session) return null;
  try {
    const cookieStore = await cookies();
    const raw =
      readSessionCookie(cookieStore, '__Secure-next-auth.session-token') ||
      readSessionCookie(cookieStore, 'next-auth.session-token');
    if (raw) {
      const jwt = await decode({ token: raw, secret: getSecret() });
      if (jwt?.accessToken) {
        session.accessToken = jwt.accessToken;
      }
    }
  } catch {
    /* ignore */
  }
  return session;
}

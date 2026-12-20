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

import { Client, TextChannel, EmbedBuilder } from 'discord.js';
import { CronJob } from 'cron';
import axios from 'axios';
import { logger } from '../../utils/logger.js';
import { SocialFeed, GuildSettings } from '../../utils/models.js';
import { fetchRSS as fetchRssShared } from '../../shared/rssFeed.js';
import { CHECK_MINUTES, FeedConfig, feedKey, feedMessage, isDue, planFeed, readFeedState, writeFeedState } from '../../shared/feedSchedule.js';
interface FeedItem {
  id: string;
  title: string;
  url: string;
  thumbnail?: string;
  author: string;
  authorUrl?: string;
  authorAvatar?: string;
  publishedAt: Date;
  description?: string;
  type: 'youtube' | 'twitch' | 'reddit' | 'rss' | 'instagram';
}

export class SocialFeedManager {
  private client: Client;
  private jobs: Map<string, CronJob> = new Map();

  constructor(client: Client) {
    this.client = client;
  }

  private running = false;

  start(): void {
    const job = new CronJob('* * * * *', () => this.runCycle());
    job.start();
    this.jobs.set('main', job);
    logger.info('Social feed manager started');
  }

  stop(): void {
    this.jobs.forEach(job => job.stop());
    this.jobs.clear();
    logger.info('Social feed manager stopped');
  }

  private async runCycle(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const tasks = [this.checkRssTimers()];
      if (new Date().getMinutes() % CHECK_MINUTES === 0) tasks.push(this.checkAllFeeds(), this.checkSettingsFeeds());
      await Promise.allSettled(tasks);
    } finally {
      this.running = false;
    }
  }

  private async checkAllFeeds(): Promise<void> {
    try {
      const feeds = await SocialFeed.find({ enabled: true });

      for (const feed of feeds) {
        try {
          const items = await this.fetchFeed(feed);
          await this.processItems(feed, items);
        } catch (error) {
          logger.error(`Error checking feed ${feed._id}:`, error as Error);
        }
      }
    } catch (error) {
      logger.error('Error in feed checker:', error as Error);
    }
  }

  private async fetchFeed(feed: any): Promise<FeedItem[]> {
    switch (feed.type) {
      case 'youtube':
        return this.fetchYouTube(feed.sourceId);
      case 'twitch': {
        let creds: { clientId?: string; clientSecret?: string } | undefined;
        if (feed.guildId) {
          const gs = await GuildSettings.findOne({ guildId: feed.guildId });
          const tCfg = (gs as any)?.socials?.twitch;
          if (tCfg) creds = { clientId: tCfg.clientId, clientSecret: tCfg.clientSecret };
        }
        return this.fetchTwitch(feed.sourceId, creds);
      }
      case 'reddit':
        return this.fetchReddit(feed.sourceId);
      case 'rss':
        return this.fetchRSS(feed.sourceUrl);
      default:
        return [];
    }
  }

  private async fetchYouTube(channelId: string): Promise<FeedItem[]> {
    try {
      const id = String(channelId || '').trim();
      if (!/^[A-Za-z0-9_-]{10,40}$/.test(id)) return [];
      const response = await axios.get(
        `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(id)}`,
        { timeout: 10000 }
      );

      const items: FeedItem[] = [];
      const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
      let match;

      while ((match = entryRegex.exec(response.data)) !== null) {
        const entry = match[1];
        const videoId = entry.match(/<yt:videoId>(.*?)<\/yt:videoId>/)?.[1];
        const title = entry.match(/<title>(.*?)<\/title>/)?.[1];
        const published = entry.match(/<published>(.*?)<\/published>/)?.[1];
        const authorName = entry.match(/<author>[\s\S]*?<name>(.*?)<\/name>/)?.[1];

        if (videoId && title) {
          items.push({
            id: videoId,
            title: this.decodeHtml(title),
            url: `https://www.youtube.com/watch?v=${videoId}`,
            thumbnail: `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`,
            author: authorName || 'Unknown',
            authorUrl: `https://www.youtube.com/channel/${channelId}`,
            publishedAt: new Date(published || Date.now()),
            type: 'youtube'
          });
        }
      }

      return items.slice(0, 5);
    } catch (error) {
      logger.error('YouTube fetch error:', error as Error);
      return [];
    }
  }

  private async fetchTwitch(username: string, creds?: { clientId?: string; clientSecret?: string }): Promise<FeedItem[]> {
    try {
      const clientId = String(creds?.clientId || '').trim();
      const clientSecret = String(creds?.clientSecret || '').trim();

      if (!clientId || !clientSecret) return [];

      const tokenRes = await axios.post('https://id.twitch.tv/oauth2/token', null, {
        params: {
          client_id: clientId,
          client_secret: clientSecret,
          grant_type: 'client_credentials'
        },
        timeout: 10000
      });

      const token = tokenRes.data.access_token;

      const login = String(username || '').trim();
      if (!/^[A-Za-z0-9_]{2,32}$/.test(login)) return [];

      const userRes = await axios.get(`https://api.twitch.tv/helix/users?login=${encodeURIComponent(login)}`, {
        headers: {
          'Client-ID': clientId,
          'Authorization': `Bearer ${token}`
        },
        timeout: 10000
      });

      if (!userRes.data.data[0]) return [];
      const userId = userRes.data.data[0].id;
      const userAvatar = userRes.data.data[0].profile_image_url;

      const streamRes = await axios.get(`https://api.twitch.tv/helix/streams?user_id=${userId}`, {
        headers: {
          'Client-ID': clientId,
          'Authorization': `Bearer ${token}`
        },
        timeout: 10000
      });

      if (streamRes.data.data.length === 0) return [];

      const stream = streamRes.data.data[0];
      return [{
        id: stream.id,
        title: stream.title,
        url: `https://twitch.tv/${username}`,
        thumbnail: stream.thumbnail_url.replace('{width}', '1280').replace('{height}', '720'),
        author: stream.user_name,
        authorUrl: `https://twitch.tv/${username}`,
        authorAvatar: userAvatar,
        publishedAt: new Date(stream.started_at),
        description: `Playing ${stream.game_name} for ${stream.viewer_count} viewers`,
        type: 'twitch'
      }];
    } catch (error) {
      logger.error('Twitch fetch error:', error as Error);
      return [];
    }
  }

  private async fetchReddit(subreddit: string): Promise<FeedItem[]> {
    try {
      const sub = String(subreddit || '').trim().replace(/^r\//i, '');
      if (!/^[A-Za-z0-9_]{2,32}$/.test(sub)) return [];
      const response = await axios.get(
        `https://www.reddit.com/r/${encodeURIComponent(sub)}/new.json?limit=10`,
        {
          headers: { 'User-Agent': 'VorqulDSBot/1.0' },
          timeout: 10000
        }
      );

      return response.data.data.children.map((post: any) => ({
        id: post.data.id,
        title: post.data.title.substring(0, 256),
        url: `https://reddit.com${post.data.permalink}`,
        thumbnail: post.data.thumbnail?.startsWith('http') ? post.data.thumbnail : null,
        author: post.data.author,
        authorUrl: `https://reddit.com/u/${post.data.author}`,
        publishedAt: new Date(post.data.created_utc * 1000),
        description: post.data.selftext?.substring(0, 200) || null,
        type: 'reddit' as const
      }));
    } catch (error) {
      logger.error('Reddit fetch error:', error as Error);
      return [];
    }
  }

  private async fetchRSS(url: string): Promise<FeedItem[]> {
    try {
      const items = await fetchRssShared(url);
      return items.map((item) => ({ ...item, author: 'RSS Feed', type: 'rss' as const }));
    } catch (error) {
      logger.error('RSS fetch error:', error as Error);
      return [];
    }
  }

  private async processItems(feed: any, items: FeedItem[]): Promise<void> {
    const channel = this.client.channels.cache.get(feed.channelId) as TextChannel;
    if (!channel) return;

    let fresh = items.filter((item) => !feed.lastItems.includes(item.id));

    if (feed.type !== 'twitch' && feed.lastItems.length === 0 && fresh.length) {
      feed.lastItems = fresh.map((item) => item.id);
      await feed.save();
      return;
    }
    fresh = fresh.slice(0, 5).reverse();

    for (const item of fresh) {
      const embed = this.createEmbed(item, feed);

      try {
        await channel.send({
          content: feed.mentionRole ? `<@&${feed.mentionRole}>` : undefined,
          embeds: [embed]
        });

        feed.lastItems.unshift(item.id);
        if (feed.lastItems.length > 50) {
          feed.lastItems = feed.lastItems.slice(0, 50);
        }
        await feed.save();
      } catch (error) {
        logger.error('Error posting feed item:', error as Error);
      }
    }
  }

  private async fetchByPlatform(platform: string, account: string, cfg?: any): Promise<FeedItem[]> {
    switch (platform) {
      case 'youtube': return this.fetchYouTube(account);
      case 'twitch': return this.fetchTwitch(account, { clientId: cfg?.clientId, clientSecret: cfg?.clientSecret });
      case 'reddit': return this.fetchReddit(account);
      case 'rss': return this.fetchRSS(account);
      default: return [];
    }
  }

  private async checkSettingsFeeds(): Promise<void> {
    try {
      const rows = await GuildSettings.find({});
      const platforms = ['youtube', 'twitch', 'reddit', 'rss'] as const;

      for (const row of rows) {
        const socials = (row as any).socials;
        if (!socials || typeof socials !== 'object') continue;
        const guildId = (row as any).guild_id || (row as any).guildId;
        let changed = false;
        const posted: Record<string, Record<string, string>> = {};

        for (const platform of platforms) {
          const cfg = socials[platform];
          if (!cfg || cfg.enabled === false || !cfg.enabled || !cfg.channel) continue;

          const accounts: string[] = cfg.accounts || cfg.sources || [];
          if (!Array.isArray(accounts) || accounts.length === 0) continue;

          const channel = this.client.channels.cache.get(cfg.channel) as TextChannel | undefined;
          if (!channel || channel.guildId !== guildId || !channel.isTextBased?.()) continue;

          cfg.lastPosted = cfg.lastPosted || {};
          const mentions = { parse: [] as never[], roles: cfg.mention ? [String(cfg.mention)] : [] };
          const content = [cfg.mention ? `<@&${cfg.mention}>` : '', cfg.message || ''].filter(Boolean).join(' ').trim() || undefined;

          for (const account of accounts) {
            const acc = String(account).trim();
            if (!acc) continue;
            try {
              const items = await this.fetchByPlatform(platform, acc, cfg);
              if (!items.length) continue;
              const lastId = cfg.lastPosted[acc];

              if (platform === 'twitch') {
                const it = items[0];
                if (it.id !== lastId) {
                  await channel.send({ content, embeds: [this.createEmbed(it, {})], allowedMentions: mentions });
                  cfg.lastPosted[acc] = it.id;
                  (posted[platform] ||= {})[acc] = it.id;
                  changed = true;
                }
                continue;
              }

              if (!lastId) {
                cfg.lastPosted[acc] = items[0].id;
                (posted[platform] ||= {})[acc] = items[0].id;
                changed = true;
                continue;
              }
              const fresh: FeedItem[] = [];
              for (const it of items) {
                if (it.id === lastId) break;
                fresh.push(it);
              }
              if (!fresh.length) continue;
              for (const it of fresh.slice(0, 5).reverse()) {
                await channel.send({ content, embeds: [this.createEmbed(it, {})], allowedMentions: mentions });
              }
              cfg.lastPosted[acc] = items[0].id;
              (posted[platform] ||= {})[acc] = items[0].id;
              changed = true;
            } catch (err) {
              logger.error(`Social feed ${platform}/${acc}:`, err as Error);
            }
          }
        }

        if (changed && guildId) {
          try {
            // The loop above takes a while. Merge only lastPosted into fresh settings so a dashboard save made meanwhile is not overwritten.
            const latest: any = await GuildSettings.findOne({ guildId });
            const fresh = latest?.socials && typeof latest.socials === 'object' ? latest.socials : {};
            for (const [platform, ids] of Object.entries(posted)) {
              if (!fresh[platform] || typeof fresh[platform] !== 'object') continue;
              fresh[platform].lastPosted = { ...(fresh[platform].lastPosted || {}), ...ids };
            }
            await GuildSettings.findOneAndUpdate({ guildId }, { $set: { socials: fresh } });
          } catch (err) {
            logger.error('Failed to persist social lastPosted:', err as Error);
          }
        }
      }
    } catch (error) {
      logger.error('Error in settings social check:', error as Error);
    }
  }

  private async checkRssTimers(): Promise<void> {
    try {
      for (const row of (await GuildSettings.find({})) as any[]) {
        const feeds: FeedConfig[] = Array.isArray(row.feeds) ? row.feeds : [];
        for (const feed of feeds) {
          if (!feed?.url || !feed.channel || feed.enabled === false) continue;
          try {
            await this.runRssFeed(row.guild_id, feed, row.timezone || 'Europe/Bratislava', new Date());
          } catch (err) {
            logger.error(`RSS feed ${feed.url}:`, err as Error);
          }
        }
      }
    } catch (error) {
      logger.error('Error in RSS timers:', error as Error);
    }
  }

  private async runRssFeed(guildId: string, feed: FeedConfig, timeZone: string, now: Date): Promise<void> {
    const key = feedKey(guildId, feed);
    const state = readFeedState(key);
    if (!isDue(feed, state, now, timeZone)) return;

    const channel = this.client.channels.cache.get(feed.channel) as TextChannel | undefined;
    if (!channel || channel.guildId !== guildId || !channel.isTextBased?.()) return;

    const items = await this.fetchRSS(String(feed.url));
    const plan = planFeed(feed, state, items, now, timeZone);
    const { content, roles } = feedMessage(feed);
    let sent = 0;
    try {
      for (const item of plan.post) {
        const embed = this.createEmbed({ ...item, author: 'RSS Feed', type: 'rss' }, {});
        await channel.send({ content, embeds: [embed], allowedMentions: { parse: [], roles } });
        sent++;
      }
    } finally {
      const unsent = new Set(plan.post.slice(sent).map((item) => item.id));
      writeFeedState(key, unsent.size
        ? { ...plan.state, seen: (plan.state.seen || []).filter((id) => !unsent.has(id)), lastDay: state?.lastDay }
        : plan.state);
    }
  }

  private createEmbed(item: FeedItem, feed: any): EmbedBuilder {
    const colors: Record<string, string> = {
      youtube: '#FF0000',
      twitch: '#9146FF',
      reddit: '#FF4500',
      rss: '#FFA500',
      instagram: '#E1306C'
    };

    const icons: Record<string, string> = {
      youtube: '📺',
      twitch: '🎮',
      reddit: '📰',
      rss: '📡',
      instagram: '📸'
    };

    const embed = new EmbedBuilder()
      .setTitle(`${icons[item.type]} ${item.title}`.slice(0, 256))
      .setURL(item.url)
      .setColor(colors[item.type] as `#${string}`)
      .setTimestamp(item.publishedAt);

    if (item.thumbnail) {
      embed.setImage(item.thumbnail);
    }

    if (item.description) {
      embed.setDescription(item.description);
    }

    if (item.author) {
      embed.setAuthor({
        name: item.author,
        url: item.authorUrl,
        iconURL: item.authorAvatar
      });
    }

    if (feed.customMessage) {
      embed.setFooter({ text: feed.customMessage });
    }

    return embed;
  }

  private decodeHtml(html: string): string {
    return html
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/<[^>]*>/g, '');
  }
}

export default SocialFeedManager;

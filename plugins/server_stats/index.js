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

import {
  SlashCommandBuilder,
  EmbedBuilder,
  MessageFlags,
  PermissionFlagsBits,
  Events
} from 'discord.js';

const TICK_MS = 60_000;
const MEMBER_FETCH_COOLDOWN_MS = 5 * 60_000;
const DEFAULTS = {
  minIntervalMinutes: 5,
  maxCountersPerGuild: 8
};

const S = {
  en: {
    title: 'Server Stats',
    members: 'Total members',
    humans: 'Humans',
    bots: 'Bots',
    online: 'Online',
    voice: 'In voice',
    boosts: 'Boosts',
    channels: 'Channels',
    roles: 'Roles',
    refreshed: 'Updated {n} counter channel(s).',
    none: 'No counter channels configured yet. Add them in the dashboard under Plugins > server_stats.'
  },
  sk: {
    title: 'Štatistiky servera',
    members: 'Členovia spolu',
    humans: 'Ľudia',
    bots: 'Boti',
    online: 'Online',
    voice: 'Vo voice',
    boosts: 'Boosty',
    channels: 'Kanály',
    roles: 'Roly',
    refreshed: 'Aktualizovaných kanálov: {n}.',
    none: 'Zatiaľ nie sú nastavené žiadne počítacie kanály. Pridaj ich v dashboarde v Pluginoch > server_stats.'
  },
  cs: {
    title: 'Statistiky serveru',
    members: 'Členové celkem',
    humans: 'Lidé',
    bots: 'Boti',
    online: 'Online',
    voice: 'Ve voice',
    boosts: 'Boosty',
    channels: 'Kanály',
    roles: 'Role',
    refreshed: 'Aktualizováno kanálů: {n}.',
    none: 'Zatím nejsou nastaveny žádné počítací kanály. Přidej je v dashboardu v Pluginech > server_stats.'
  },
  de: {
    title: 'Serverstatistiken',
    members: 'Mitglieder gesamt',
    humans: 'Menschen',
    bots: 'Bots',
    online: 'Online',
    voice: 'Im Sprachkanal',
    boosts: 'Boosts',
    channels: 'Kanäle',
    roles: 'Rollen',
    refreshed: '{n} Zählerkanal/-kanäle aktualisiert.',
    none: 'Noch keine Zählerkanäle konfiguriert. Füge sie im Dashboard unter Plugins > server_stats hinzu.'
  },
  pl: {
    title: 'Statystyki serwera',
    members: 'Wszyscy członkowie',
    humans: 'Ludzie',
    bots: 'Boty',
    online: 'Online',
    voice: 'Na kanałach głosowych',
    boosts: 'Boosty',
    channels: 'Kanały',
    roles: 'Role',
    refreshed: 'Zaktualizowano kanałów: {n}.',
    none: 'Nie skonfigurowano jeszcze kanałów liczników. Dodaj je w panelu w Pluginy > server_stats.'
  },
  ru: {
    title: 'Статистика сервера',
    members: 'Всего участников',
    humans: 'Люди',
    bots: 'Боты',
    online: 'Онлайн',
    voice: 'В голосе',
    boosts: 'Бусты',
    channels: 'Каналы',
    roles: 'Роли',
    refreshed: 'Обновлено каналов: {n}.',
    none: 'Каналы-счётчики ещё не настроены. Добавьте их в панели: Плагины > server_stats.'
  },
  es: {
    title: 'Estadísticas del servidor',
    members: 'Miembros totales',
    humans: 'Humanos',
    bots: 'Bots',
    online: 'En línea',
    voice: 'En voz',
    boosts: 'Mejoras',
    channels: 'Canales',
    roles: 'Roles',
    refreshed: 'Actualizados {n} canal(es).',
    none: 'Aún no hay canales contador configurados. Añádelos en el panel: Plugins > server_stats.'
  },
  ja: {
    title: 'サーバー統計',
    members: '総メンバー',
    humans: '人間',
    bots: 'Bot',
    online: 'オンライン',
    voice: 'ボイス接続中',
    boosts: 'ブースト',
    channels: 'チャンネル',
    roles: 'ロール',
    refreshed: '{n} 件のカウンターチャンネルを更新しました。',
    none: 'カウンターチャンネルはまだ設定されていません。ダッシュボードの Plugins > server_stats から追加できます。'
  },
  tr: {
    title: 'Sunucu İstatistikleri',
    members: 'Toplam üye',
    humans: 'İnsanlar',
    bots: 'Botlar',
    online: 'Çevrimiçi',
    voice: 'Seste',
    boosts: 'Takviyeler',
    channels: 'Kanallar',
    roles: 'Roller',
    refreshed: '{n} sayaç kanalı güncellendi.',
    none: 'Henüz sayaç kanalı ayarlanmadı. Panelden Plugins > server_stats bölümünden ekleyin.'
  }
};

let ctx = null;
let timer = null;
let readyHandler = null;
let guildDeleteHandler = null;
let ticking = false;

const lastRenamedAt = new Map();
const lastMemberFetchAt = new Map();

function getStrings(locale) {
  const short = String(locale || 'en').slice(0, 2).toLowerCase();
  return S[short] || S.en;
}

function getGlobalSettings() {
  return { ...DEFAULTS, ...(ctx?.getSettings?.() || {}) };
}

async function computeMetrics(guild, needsMemberBreakdown) {
  if (needsMemberBreakdown && guild.members.cache.size < guild.memberCount) {
    const lastFetch = lastMemberFetchAt.get(guild.id) || 0;
    if (Date.now() - lastFetch >= MEMBER_FETCH_COOLDOWN_MS) {
      lastMemberFetchAt.set(guild.id, Date.now());
      await guild.members.fetch().catch(() => null);
    }
  }

  const total = guild.memberCount;
  let bots = 0;
  let online = 0;
  for (const m of guild.members.cache.values()) {
    if (m.user?.bot) bots++;
    const st = m.presence?.status;
    if (st === 'online' || st === 'idle' || st === 'dnd') online++;
  }
  const humans = Math.max(0, total - bots);
  let voice = 0;
  for (const vs of guild.voiceStates.cache.values()) {
    if (vs.channelId) voice++;
  }
  const boosts = guild.premiumSubscriptionCount ?? 0;
  const boostTier = guild.premiumTier ?? 0;
  const channels = guild.channels.cache.size;
  const roles = guild.roles.cache.size;

  return { members: total, total, humans, bots, online, voice, boosts, boostTier, channels, roles };
}

function formatChannelName(template, metricKey, metrics) {
  const primary = metrics[metricKey] ?? metrics.members ?? 0;
  const raw = String(template || '👥 Members: {count}')
    .replace(/\{count\}/gi, String(primary))
    .replace(/\{total\}/gi, String(metrics.total))
    .replace(/\{humans\}/gi, String(metrics.humans))
    .replace(/\{bots\}/gi, String(metrics.bots))
    .replace(/\{online\}/gi, String(metrics.online))
    .replace(/\{voice\}/gi, String(metrics.voice))
    .replace(/\{boosts\}/gi, String(metrics.boosts))
    .replace(/\{boostTier\}/gi, String(metrics.boostTier))
    .replace(/\{channels\}/gi, String(metrics.channels))
    .replace(/\{roles\}/gi, String(metrics.roles));
  return raw.trim().slice(0, 100);
}

async function syncGuild(guild, force = false) {
  if (!ctx) return 0;
  const gs = ctx.getGuildSettings(guild.id);
  if (gs.enabled === false) return 0;

  const list = Array.isArray(gs.counters) ? gs.counters : [];
  if (list.length === 0) return 0;

  const globalCfg = getGlobalSettings();
  const minMinutes = Math.max(5, Number(globalCfg.minIntervalMinutes) || 5);
  const maxItems = Math.max(1, Number(globalCfg.maxCountersPerGuild) || 8);
  const active = list.slice(0, maxItems).filter((c) => c && c.enabled !== false && c.channel);
  if (active.length === 0) return 0;

  const needsBreakdown = active.some((c) => c.metric === 'humans' || c.metric === 'bots');
  const metrics = await computeMetrics(guild, needsBreakdown);
  const me = guild.members.me;
  let updated = 0;

  for (const item of active) {
    const channelId = String(item.channel);
    const channel = guild.channels.cache.get(channelId);
    if (!channel || !('setName' in channel)) continue;
    if (me && !channel.permissionsFor(me)?.has(PermissionFlagsBits.ManageChannels)) continue;

    const intervalMin = Math.max(minMinutes, Number(item.intervalMinutes) || 10);
    const key = `${guild.id}:${channelId}`;
    const last = lastRenamedAt.get(key) || 0;
    if (!force && Date.now() - last < intervalMin * 60_000) continue;

    const targetName = formatChannelName(item.format, item.metric || 'members', metrics);
    if (!targetName || channel.name === targetName) {
      lastRenamedAt.set(key, Date.now());
      continue;
    }

    try {
      await channel.setName(targetName, 'Live Server Stats counter');
      lastRenamedAt.set(key, Date.now());
      updated++;
    } catch (err) {
      ctx.logger.warn(`[server_stats] Failed to rename ${channelId} in ${guild.id}: ${err?.message || err}`);
    }
  }

  return updated;
}

async function tickAll() {
  if (ticking || !ctx?.client?.isReady?.()) return;
  ticking = true;
  try {
    for (const guild of ctx.client.guilds.cache.values()) {
      await syncGuild(guild, false);
    }
  } finally {
    ticking = false;
  }
}

const serverStatsCommand = {
  data: new SlashCommandBuilder()
    .setName('serverstats')
    .setDescription('Show live server stats and optionally refresh counter channels')
    .addBooleanOption((o) =>
      o.setName('refresh').setDescription('Force refresh counter channels (Manage Server required)').setRequired(false)
    ),
  async execute(interaction) {
    if (!interaction.guild) {
      return interaction.reply({ content: 'This command can only be used in a server.', flags: MessageFlags.Ephemeral });
    }

    const s = getStrings(interaction.locale);
    const wantRefresh = interaction.options.getBoolean('refresh') || false;

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const metrics = await computeMetrics(interaction.guild, true);
    let extra = '';

    if (wantRefresh && interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
      const count = await syncGuild(interaction.guild, true);
      extra = count > 0 ? `\n\n✅ ${s.refreshed.replace('{n}', String(count))}` : '';
    } else if (ctx) {
      const counters = ctx.getGuildSettings(interaction.guild.id).counters;
      if (!Array.isArray(counters) || counters.length === 0) {
        extra = `\n\n${s.none}`;
      }
    }

    const embed = new EmbedBuilder()
      .setTitle(`📊 ${s.title} — ${interaction.guild.name}`)
      .setColor(0x5865f2)
      .addFields(
        { name: s.members, value: String(metrics.total), inline: true },
        { name: s.humans, value: String(metrics.humans), inline: true },
        { name: s.bots, value: String(metrics.bots), inline: true },
        { name: s.online, value: String(metrics.online), inline: true },
        { name: s.voice, value: String(metrics.voice), inline: true },
        { name: s.boosts, value: `${metrics.boosts} (Tier ${metrics.boostTier})`, inline: true },
        { name: s.channels, value: String(metrics.channels), inline: true },
        { name: s.roles, value: String(metrics.roles), inline: true }
      );

    if (extra) embed.setDescription(extra.trim());
    await interaction.editReply({ embeds: [embed] });
  }
};

export const _internals = {
  formatChannelName,
  computeMetrics,
  syncGuild,
};

export default {
  name: 'server_stats',
  version: '1.0.0',
  author: 'Yamiru',
  description: 'Live Server Stats Counter Channels',
  commands: [serverStatsCommand],
  onLoad: (context) => {
    ctx = context;
    readyHandler = () => {
      void tickAll();
    };
    guildDeleteHandler = (guild) => {
      lastMemberFetchAt.delete(guild.id);
      for (const key of lastRenamedAt.keys()) {
        if (key.startsWith(`${guild.id}:`)) lastRenamedAt.delete(key);
      }
    };
    ctx.client.on(Events.ClientReady, readyHandler);
    ctx.client.on(Events.GuildDelete, guildDeleteHandler);
    timer = setInterval(() => {
      void tickAll();
    }, TICK_MS);
    if (ctx.client.isReady?.()) {
      void tickAll();
    }
    ctx.logger.info('[server_stats] Live Server Stats plugin loaded');
  },
  onUnload: () => {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (ctx?.client) {
      if (readyHandler) ctx.client.off(Events.ClientReady, readyHandler);
      if (guildDeleteHandler) ctx.client.off(Events.GuildDelete, guildDeleteHandler);
    }
    readyHandler = null;
    guildDeleteHandler = null;
    lastRenamedAt.clear();
    lastMemberFetchAt.clear();
    ctx = null;
  }
};

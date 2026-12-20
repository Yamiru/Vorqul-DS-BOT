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
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  Guild,
  GuildMember,
  Message,
  MessageFlags,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  TextChannel
} from 'discord.js';
import { GuildSettings } from '../../utils/models.js';
import { resolveModmail, type ModmailConfig } from '../../shared/featureConfig.js';
import { logger } from '../../utils/logger.js';
import { suppress } from '../../utils/suppress.js';

const TOPIC_PREFIX = 'modmail:';
const PICK_TTL_MS = 10 * 60_000;
const NO_MENTIONS = { parse: [] as never[] };

const pending = new Map<string, { content: string; urls: string[]; at: number }>();
const lastForward = new Map<string, number>();

function sweep(): void {
  const now = Date.now();
  for (const [key, entry] of pending) if (now - entry.at > PICK_TTL_MS) pending.delete(key);
  for (const [key, at] of lastForward) if (now - at > 60_000) lastForward.delete(key);
}
setInterval(sweep, 60_000).unref?.();

function findThread(guild: Guild, userId: string, categoryId: string): TextChannel | null {
  const found = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildText && c.parentId === categoryId && c.topic === `${TOPIC_PREFIX}${userId}`
  );
  return (found as TextChannel) || null;
}

async function configFor(guild: Guild): Promise<ModmailConfig | null> {
  const settings = await GuildSettings.findOne({ guildId: guild.id });
  const cfg = resolveModmail(settings);
  if (!cfg.enabled || !cfg.categoryId) return null;
  const category = guild.channels.cache.get(cfg.categoryId);
  return category && category.type === ChannelType.GuildCategory ? cfg : null;
}

async function memberIn(guild: Guild, userId: string): Promise<GuildMember | null> {
  return guild.members.cache.get(userId) || guild.members.fetch(userId).catch(() => null);
}

function attachmentUrls(message: Message): string[] {
  return [...message.attachments.values()].slice(0, 10).map((a) => a.url);
}

function body(content: string, urls: string[]): string {
  return [content, ...urls].filter(Boolean).join('\n').slice(0, 4000);
}

async function openThread(guild: Guild, user: Message['author'], cfg: ModmailConfig): Promise<TextChannel | null> {
  const name = `modmail-${user.username}`.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 90) || 'modmail';
  const overwrites: any[] = [
    { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
    { id: guild.members.me!.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ManageChannels] }
  ];
  if (cfg.staffRoleId) {
    overwrites.push({ id: cfg.staffRoleId, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory] });
  }

  const channel = await guild.channels.create({
    name,
    type: ChannelType.GuildText,
    parent: cfg.categoryId,
    topic: `${TOPIC_PREFIX}${user.id}`,
    permissionOverwrites: overwrites
  }).catch((error) => {
    logger.warn(`modmail: could not create a thread in ${guild.id}: ${error?.message || error}`);
    return null;
  });
  if (!channel) return null;

  const header = new EmbedBuilder()
    .setTitle('New modmail')
    .setDescription(`<@${user.id}> (${user.tag})\nWrite here to reply. Start a message with // to leave a note the user will not see.`)
    .setThumbnail(user.displayAvatarURL())
    .setTimestamp();
  const close = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId('modmail_close').setLabel('Close').setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId('modmail_block').setLabel('Close and block user').setStyle(ButtonStyle.Danger)
  );
  await channel.send({
    content: cfg.staffRoleId ? `<@&${cfg.staffRoleId}>` : undefined,
    embeds: [header],
    components: [close],
    allowedMentions: cfg.staffRoleId ? { roles: [cfg.staffRoleId] } : NO_MENTIONS
  }).catch(suppress('modmail'));
  return channel;
}

async function relayToStaff(channel: TextChannel, user: Message['author'], content: string, urls: string[]): Promise<void> {
  const embed = new EmbedBuilder()
    .setAuthor({ name: user.username, iconURL: user.displayAvatarURL() })
    .setDescription(body(content, urls) || '(empty)')
    .setColor(0x14707a)
    .setTimestamp();
  await channel.send({ embeds: [embed], allowedMentions: NO_MENTIONS });
}

async function handleDirectMessage(client: Client, message: Message): Promise<void> {
  const user = message.author;
  const content = message.content.slice(0, 2000);
  const urls = attachmentUrls(message);
  if (!content && urls.length === 0) return;

  const last = lastForward.get(user.id) || 0;
  if (Date.now() - last < 1000) return;
  lastForward.set(user.id, Date.now());

  const candidates: { guild: Guild; cfg: ModmailConfig }[] = [];
  for (const guild of client.guilds.cache.values()) {
    const cfg = await configFor(guild);
    if (!cfg || cfg.blocked.includes(user.id)) continue;
    if (!(await memberIn(guild, user.id))) continue;
    candidates.push({ guild, cfg });
  }
  if (candidates.length === 0) return;

  const existing = candidates.find((c) => findThread(c.guild, user.id, c.cfg.categoryId));
  const chosen = existing || (candidates.length === 1 ? candidates[0] : null);

  if (!chosen) {
    pending.set(user.id, { content, urls, at: Date.now() });
    const menu = new StringSelectMenuBuilder()
      .setCustomId('modmail_pick')
      .setPlaceholder('Which server is this for?')
      .addOptions(candidates.slice(0, 25).map((c) => ({ label: c.guild.name.slice(0, 100), value: c.guild.id })));
    await message.reply({ content: 'Which server should get this message?', components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)] });
    return;
  }

  await deliver(chosen.guild, chosen.cfg, message.author, content, urls, message);
}

export function transcriptText(channelName: string, closedBy: string, messages: Message[]): string {
  const lines = [`# Modmail transcript: ${channelName}`, `Closed by: ${closedBy}`, `Generated: ${new Date().toISOString()}`, '', '---', ''];
  for (const m of [...messages].reverse()) {
    const embed = m.embeds[0];
    const who = embed?.author?.name || m.author.username;
    const text = m.content || embed?.description || '[no text]';
    lines.push(`[${m.createdAt.toISOString()}] ${who}: ${text}`);
  }
  return lines.join('\n');
}

async function closeThread(guild: Guild, channel: TextChannel, cfg: ModmailConfig, closedBy: string, block: boolean): Promise<void> {
  const userId = channel.topic?.slice(TOPIC_PREFIX.length) || '';

  if (cfg.logChannelId) {
    const log = guild.channels.cache.get(cfg.logChannelId) as TextChannel | undefined;
    if (log?.isTextBased()) {
      const fetched = await channel.messages.fetch({ limit: 100 }).catch(() => null);
      if (fetched) {
        const text = transcriptText(channel.name, closedBy, [...fetched.values()]);
        await log.send({
          content: `📝 Modmail with <@${userId}> closed by ${closedBy}${block ? ' (user blocked)' : ''}`,
          files: [{ attachment: Buffer.from(text, 'utf-8'), name: `${channel.name}.txt` }],
          allowedMentions: NO_MENTIONS
        }).catch(suppress('modmail'));
      }
    }
  }

  if (block && userId && !cfg.blocked.includes(userId)) {
    const settings: any = await GuildSettings.findOne({ guildId: guild.id });
    await GuildSettings.findOneAndUpdate(
      { guildId: guild.id },
      { $set: { modmail: { ...(settings?.modmail || {}), blocked: [...cfg.blocked, userId] } } }
    );
  }

  const user = userId ? await guild.client.users.fetch(userId).catch(() => null) : null;
  await user?.send(`Your conversation with **${guild.name}** was closed. ${block ? '' : 'Message me again to open a new one.'}`.trim()).catch(suppress('modmail'));
  setTimeout(() => { channel.delete('Modmail closed').catch(suppress('modmail')); }, 5000);
}

async function deliver(guild: Guild, cfg: ModmailConfig, user: Message['author'], content: string, urls: string[], reactTo?: Message): Promise<boolean> {
  if (cfg.blocked.includes(user.id)) return false;
  let thread = findThread(guild, user.id, cfg.categoryId);
  const isNew = !thread;
  if (!thread) thread = await openThread(guild, user, cfg);
  if (!thread) return false;

  await relayToStaff(thread, user, content, urls);
  if (reactTo) await reactTo.react('✅').catch(suppress('modmail'));
  if (isNew) {
    await user.send(`Your message was sent to the staff of **${guild.name}**. They will answer here.`).catch(suppress('modmail'));
  }
  return true;
}

async function handleStaffMessage(message: Message): Promise<void> {
  const channel = message.channel as TextChannel;
  if (channel.type !== ChannelType.GuildText || !channel.topic?.startsWith(TOPIC_PREFIX) || !message.guild) return;
  if (message.content.startsWith('//')) return;

  const cfg = await configFor(message.guild);
  if (!cfg || channel.parentId !== cfg.categoryId) return;

  const userId = channel.topic.slice(TOPIC_PREFIX.length);
  const content = message.content.slice(0, 2000);
  const urls = attachmentUrls(message);
  if (!content && urls.length === 0) return;

  const user = await message.client.users.fetch(userId).catch(() => null);
  if (!user) return;

  const embed = new EmbedBuilder()
    .setAuthor({ name: `${message.guild.name} staff`, iconURL: message.guild.iconURL() || undefined })
    .setDescription(body(content, urls))
    .setColor(0x1a8c99)
    .setTimestamp();
  const sent = await user.send({ embeds: [embed], allowedMentions: NO_MENTIONS }).then(() => true).catch(() => false);
  await message.react(sent ? '✅' : '❌').catch(suppress('modmail'));
}

export default function registerModmail(client: Client): void {
  client.on(Events.MessageCreate, (message) => {
    if (message.author.bot) return;
    const run = message.guild ? handleStaffMessage(message) : handleDirectMessage(client, message);
    run.catch((error) => logger.warn(`modmail: ${error?.message || error}`));
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isStringSelectMenu() && interaction.customId === 'modmail_pick') {
        const entry = pending.get(interaction.user.id);
        const guild = client.guilds.cache.get(interaction.values[0]);
        if (!entry || !guild) {
          await interaction.update({ content: 'This request expired. Send your message again.', components: [] });
          return;
        }
        pending.delete(interaction.user.id);
        const cfg = await configFor(guild);
        const ok = cfg && (await memberIn(guild, interaction.user.id)) && (await deliver(guild, cfg, interaction.user, entry.content, entry.urls));
        await interaction.update({ content: ok ? `Sent to **${guild.name}**.` : 'That server cannot take modmail right now.', components: [] });
        return;
      }

      if (interaction.isButton() && (interaction.customId === 'modmail_close' || interaction.customId === 'modmail_block')) {
        const channel = interaction.channel as TextChannel | null;
        if (!interaction.guild || !channel?.topic?.startsWith(TOPIC_PREFIX)) return;
        const cfg = await configFor(interaction.guild);
        const member = interaction.member as GuildMember;
        const allowed = member.permissions.has(PermissionFlagsBits.ManageMessages) || (cfg?.staffRoleId && member.roles.cache.has(cfg.staffRoleId));
        if (!cfg || channel.parentId !== cfg.categoryId || !allowed) {
          await interaction.reply({ content: 'You cannot close this.', flags: MessageFlags.Ephemeral });
          return;
        }
        const block = interaction.customId === 'modmail_block';
        await interaction.reply({ content: block ? 'Closing in 5 seconds and blocking the user.' : 'Closing in 5 seconds.' });
        await closeThread(interaction.guild, channel, cfg, interaction.user.tag, block);
      }
    } catch (error: any) {
      logger.warn(`modmail interaction: ${error?.message || error}`);
    }
  });
}

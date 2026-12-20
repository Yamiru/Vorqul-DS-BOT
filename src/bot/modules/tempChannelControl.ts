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

import crypto from 'node:crypto';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonInteraction,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  Guild,
  MessageFlags,
  ModalBuilder,
  ModalSubmitInteraction,
  TextInputBuilder,
  TextInputStyle,
  VoiceChannel,
} from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { GuildSettings } from '../../utils/models.js';
import { resolveTempChannels } from '../../shared/featureConfig.js';
import { logger } from '../../utils/logger.js';

export const MIN_PASSWORD = 4;
export const MAX_PASSWORD = 32;
const MAX_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 10 * 60 * 1000;

export interface ActionResult {
  ok: boolean;
  message: string;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 32);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password: string, stored: string | null | undefined): boolean {
  const [scheme, saltHex, hashHex] = String(stored || '').split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(password, Buffer.from(saltHex, 'hex'), expected.length);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

const attempts = new Map<string, number[]>();

/** Counts one guess. Returns false once the key used up its tries for the window. */
export function registerAttempt(key: string, now = Date.now()): boolean {
  const recent = (attempts.get(key) || []).filter((t) => now - t < ATTEMPT_WINDOW_MS);
  if (recent.length >= MAX_ATTEMPTS) {
    attempts.set(key, recent);
    return false;
  }
  recent.push(now);
  attempts.set(key, recent);
  return true;
}

export function clearAttempts(key: string): void {
  attempts.delete(key);
}

function validPassword(password: string): string | null {
  if (password.length < MIN_PASSWORD || password.length > MAX_PASSWORD) {
    return `The password must have ${MIN_PASSWORD} to ${MAX_PASSWORD} characters.`;
  }
  return null;
}

const NO_CHANNEL = '❌ You do not have a temporary channel. Join the hub voice channel to create one.';

async function findOwned(guild: Guild, userId: string): Promise<{ record: any; channel: VoiceChannel } | null> {
  const db = getDatabase();
  const record = await db.findOne('temp_channels', { guild_id: guild.id, owner_id: userId });
  if (!record) return null;
  const channel = guild.channels.cache.get(record.channel_id) as VoiceChannel | undefined;
  if (!channel || !channel.isVoiceBased()) {
    await db.delete('temp_channels', { id: record.id });
    return null;
  }
  return { record, channel };
}

async function lockChannel(guild: Guild, channel: VoiceChannel, ownerId: string): Promise<void> {
  await channel.permissionOverwrites.edit(guild.roles.everyone, { Connect: false });
  // The owner must always be able to get back in.
  await channel.permissionOverwrites.edit(ownerId, { Connect: true, ViewChannel: true });
}

export async function doLock(guild: Guild, userId: string): Promise<ActionResult> {
  const owned = await findOwned(guild, userId);
  if (!owned) return { ok: false, message: NO_CHANNEL };
  await lockChannel(guild, owned.channel, userId);
  await getDatabase().update('temp_channels', { is_private: true }, { id: owned.record.id });
  return { ok: true, message: '🔒 Channel locked. Only people you allow can join.' };
}

/** Unlocking also drops the password, since a password without a lock would mean nothing. */
export async function doUnlock(guild: Guild, userId: string): Promise<ActionResult> {
  const owned = await findOwned(guild, userId);
  if (!owned) return { ok: false, message: NO_CHANNEL };
  await owned.channel.permissionOverwrites.edit(guild.roles.everyone, { Connect: null });
  await getDatabase().update('temp_channels', { is_private: false, password_hash: null }, { id: owned.record.id });
  return { ok: true, message: '🔓 Channel unlocked. Anyone can join, and the password (if any) is gone.' };
}

export async function doLimit(guild: Guild, userId: string, count: number): Promise<ActionResult> {
  if (!Number.isInteger(count) || count < 0 || count > 99) {
    return { ok: false, message: '❌ Enter a whole number between 0 and 99.' };
  }
  const owned = await findOwned(guild, userId);
  if (!owned) return { ok: false, message: NO_CHANNEL };
  await owned.channel.setUserLimit(count);
  return { ok: true, message: count === 0 ? '✅ User limit removed.' : `✅ User limit set to **${count}**.` };
}

export async function doRename(guild: Guild, userId: string, name: string): Promise<ActionResult> {
  const clean = name.trim().slice(0, 100);
  if (!clean) return { ok: false, message: '❌ The name cannot be empty.' };
  const owned = await findOwned(guild, userId);
  if (!owned) return { ok: false, message: NO_CHANNEL };
  await owned.channel.setName(clean);
  return { ok: true, message: `✅ Channel renamed to **${clean}**.` };
}

export async function doSetPassword(guild: Guild, userId: string, password: string): Promise<ActionResult> {
  const problem = validPassword(password);
  if (problem) return { ok: false, message: `❌ ${problem}` };
  const owned = await findOwned(guild, userId);
  if (!owned) return { ok: false, message: NO_CHANNEL };
  await lockChannel(guild, owned.channel, userId);
  await getDatabase().update(
    'temp_channels',
    { is_private: true, password_hash: hashPassword(password) },
    { id: owned.record.id }
  );
  return {
    ok: true,
    message:
      '🔑 Password set and the channel is locked. People join with the **Join with password** button ' +
      'or `/tempchannel join` in the control channel. People already inside stay.',
  };
}

export async function doRemovePassword(guild: Guild, userId: string): Promise<ActionResult> {
  const owned = await findOwned(guild, userId);
  if (!owned) return { ok: false, message: NO_CHANNEL };
  if (!owned.record.password_hash) return { ok: false, message: 'ℹ️ Your channel has no password.' };
  await getDatabase().update('temp_channels', { password_hash: null }, { id: owned.record.id });
  return { ok: true, message: '🔑 Password removed. The channel stays locked, use Unlock to open it.' };
}

/** channelRef is a channel ID, a <#mention> or an exact channel name. */
export async function doJoin(guild: Guild, userId: string, channelRef: string, password: string): Promise<ActionResult> {
  const key = `${guild.id}:${userId}`;
  if (!registerAttempt(key)) {
    return { ok: false, message: '⏳ Too many tries. Wait a few minutes and try again.' };
  }
  const wrong: ActionResult = { ok: false, message: '❌ Wrong channel name or password.' };

  const ref = channelRef.trim().replace(/^<#(\d+)>$/, '$1');
  if (!ref || !password) return wrong;

  const records = await getDatabase().find('temp_channels', { guild_id: guild.id });
  const match = records.find((r: any) => {
    const channel = guild.channels.cache.get(r.channel_id);
    return channel && (channel.id === ref || channel.name.toLowerCase() === ref.toLowerCase());
  });
  if (!match || !match.password_hash) return wrong;
  if (!verifyPassword(password, match.password_hash)) return wrong;

  const channel = guild.channels.cache.get(match.channel_id) as VoiceChannel;
  await channel.permissionOverwrites.edit(userId, { Connect: true, ViewChannel: true });
  clearAttempts(key);
  return { ok: true, message: `✅ Password accepted. You can join <#${channel.id}> now.` };
}

// ---- control channel panel ----

export const CONTROL_IDS = {
  lock: 'tcc_lock',
  unlock: 'tcc_unlock',
  limit: 'tcc_limit',
  password: 'tcc_password',
  noPassword: 'tcc_nopass',
  join: 'tcc_join',
  rename: 'tcc_rename',
} as const;

export function controlPanelPayload() {
  const b = (id: string, label: string, emoji: string, style: ButtonStyle) =>
    new ButtonBuilder().setCustomId(id).setLabel(label).setEmoji(emoji).setStyle(style);
  return {
    embeds: [
      new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle('🎙️ Your voice channel')
        .setDescription(
          'Join the hub channel to get your own voice channel, then manage it here. ' +
            'These buttons only work on the channel you own.\n\n' +
            '🔒 **Lock** / 🔓 **Unlock**: close or open it for everyone\n' +
            '👥 **Limit**: how many people fit\n' +
            '🔑 **Password**: lock it and let people in with a password\n' +
            '🚪 **Join with password**: enter someone else\'s locked channel'
        ),
    ],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        b(CONTROL_IDS.lock, 'Lock', '🔒', ButtonStyle.Secondary),
        b(CONTROL_IDS.unlock, 'Unlock', '🔓', ButtonStyle.Secondary),
        b(CONTROL_IDS.limit, 'Limit', '👥', ButtonStyle.Primary),
        b(CONTROL_IDS.rename, 'Rename', '✏️', ButtonStyle.Primary)
      ),
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        b(CONTROL_IDS.password, 'Set password', '🔑', ButtonStyle.Primary),
        b(CONTROL_IDS.noPassword, 'Remove password', '🗝️', ButtonStyle.Secondary),
        b(CONTROL_IDS.join, 'Join with password', '🚪', ButtonStyle.Success)
      ),
    ],
  };
}

const panelChecked = new Set<string>();

/** Posts the panel into the control channel unless the bot's own panel is already there. */
export async function ensureControlPanel(guild: Guild, controlChannelId: string): Promise<void> {
  if (!controlChannelId) return;
  const cacheKey = `${guild.id}:${controlChannelId}`;
  if (panelChecked.has(cacheKey)) return;

  try {
    const channel = guild.channels.cache.get(controlChannelId);
    if (!channel || channel.type !== ChannelType.GuildText) return;
    const recent = await channel.messages.fetch({ limit: 30 });
    const botId = guild.client.user?.id;
    const present = recent.some(
      (m) =>
        m.author.id === botId &&
        m.components.some((row: any) => row.components?.some((c: any) => c.customId === CONTROL_IDS.lock))
    );
    if (!present) await channel.send(controlPanelPayload());
    panelChecked.add(cacheKey);
  } catch (error) {
    logger.debug('tempChannelControl: could not post the control panel', error);
  }
}

export async function ensureAllControlPanels(client: import('discord.js').Client): Promise<void> {
  for (const guild of client.guilds.cache.values()) {
    const settings = await GuildSettings.findOne({ guildId: guild.id });
    const cfg = resolveTempChannels(settings);
    if (cfg.enabled && cfg.controlChannel) await ensureControlPanel(guild, cfg.controlChannel);
  }
}

function textModal(id: string, title: string, fields: Array<{ id: string; label: string; max: number; min?: number }>) {
  return new ModalBuilder()
    .setCustomId(id)
    .setTitle(title)
    .addComponents(
      ...fields.map((f) =>
        new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId(f.id)
            .setLabel(f.label)
            .setStyle(TextInputStyle.Short)
            .setMinLength(f.min ?? 1)
            .setMaxLength(f.max)
            .setRequired(true)
        )
      )
    );
}

export async function handleControlInteraction(interaction: ButtonInteraction | ModalSubmitInteraction): Promise<void> {
  const guild = interaction.guild;
  if (!guild) return;
  const reply = (r: ActionResult) => interaction.reply({ content: r.message, flags: MessageFlags.Ephemeral });

  try {
    if (interaction.isButton()) {
      switch (interaction.customId) {
        case CONTROL_IDS.lock:
          return void (await reply(await doLock(guild, interaction.user.id)));
        case CONTROL_IDS.unlock:
          return void (await reply(await doUnlock(guild, interaction.user.id)));
        case CONTROL_IDS.noPassword:
          return void (await reply(await doRemovePassword(guild, interaction.user.id)));
        case CONTROL_IDS.limit:
          return void (await interaction.showModal(
            textModal('tcc_limit_modal', 'Set user limit', [{ id: 'limit', label: 'Max users (0 = unlimited, max 99)', max: 2 }])
          ));
        case CONTROL_IDS.rename:
          return void (await interaction.showModal(
            textModal('tcc_rename_modal', 'Rename your channel', [{ id: 'name', label: 'New channel name', max: 100 }])
          ));
        case CONTROL_IDS.password:
          return void (await interaction.showModal(
            textModal('tcc_password_modal', 'Set a password', [
              { id: 'password', label: `Password (${MIN_PASSWORD}-${MAX_PASSWORD} characters)`, max: MAX_PASSWORD, min: MIN_PASSWORD },
            ])
          ));
        case CONTROL_IDS.join:
          return void (await interaction.showModal(
            textModal('tcc_join_modal', 'Join a locked channel', [
              { id: 'channel', label: 'Channel name (or ID)', max: 100 },
              { id: 'password', label: 'Password', max: MAX_PASSWORD },
            ])
          ));
      }
      return;
    }

    const field = (name: string) => interaction.fields.getTextInputValue(name);
    switch (interaction.customId) {
      case 'tcc_limit_modal':
        return void (await reply(await doLimit(guild, interaction.user.id, Number(field('limit').trim()))));
      case 'tcc_rename_modal':
        return void (await reply(await doRename(guild, interaction.user.id, field('name'))));
      case 'tcc_password_modal':
        return void (await reply(await doSetPassword(guild, interaction.user.id, field('password'))));
      case 'tcc_join_modal':
        return void (await reply(await doJoin(guild, interaction.user.id, field('channel'), field('password'))));
    }
  } catch (error) {
    logger.error('Temp channel control failed:', error as Error);
    if (!interaction.replied && !interaction.deferred) {
      await interaction
        .reply({ content: '❌ Something went wrong. Check that the bot has Manage Channels and Manage Roles.', flags: MessageFlags.Ephemeral })
        .catch(() => {});
    }
  }
}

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
  ActionRowBuilder, ButtonBuilder, ButtonInteraction, ButtonStyle, ChannelType, ChatInputCommandInteraction, EmbedBuilder,
  MessageFlags, ModalSubmitInteraction, PermissionFlagsBits, TextChannel,
} from 'discord.js';
import { EmbedHelper } from '../../utils/embedHelper.js';
import { GuildSettings } from '../../utils/models.js';
import { isModuleEnabled } from '../../shared/settingsSchema.js';
import { botText } from '../../utils/customTexts.js';
import { withLock } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { buildTicketTranscript } from './ticketTranscript.js';

export const APPEAL_PANEL_BUTTON = 'appeal_start';
export const APPEAL_MODAL = 'appeal_submit';
export const APPEAL_CLOSE_BUTTON = 'appeal_close';

const TOPIC = 'appeal:';
const ids = (value: unknown): string[] => (Array.isArray(value) ? value.map(String).filter(Boolean).slice(0, 10) : []);

export async function submitAppeal(
  interaction: ChatInputCommandInteraction | ModalSubmitInteraction,
  reason: string,
): Promise<void> {
  const guildId = interaction.guildId!;
  const settings: any = await GuildSettings.findOne({ guildId });
  const mod = settings?.moderation || {};
  const answer = (embed: EmbedBuilder) => interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });

  if (!isModuleEnabled(settings, 'appeals', Boolean(mod.appealsChannel || mod.appealPrivate))) {
    await answer(EmbedHelper.error(botText(guildId, 'appeals.offTitle'), botText(guildId, 'appeals.off')));
    return;
  }

  const guild = interaction.guild!;
  const log = mod.appealsChannel ? (guild.channels.cache.get(mod.appealsChannel) as TextChannel | undefined) : undefined;
  if (!mod.appealPrivate && !log) {
    await answer(EmbedHelper.error(botText(guildId, 'appeals.notSetTitle'), botText(guildId, 'appeals.notSet')));
    return;
  }

  const user = interaction.user;
  const embed = new EmbedBuilder()
    .setTitle(botText(guildId, 'appeals.embed.title'))
    .setColor('#5865f2')
    .setDescription(botText(guildId, 'appeals.embed.body', { user: `<@${user.id}>`, id: user.id, reason }))
    .setThumbnail(user.displayAvatarURL())
    .setTimestamp();

  try {
    if (!mod.appealPrivate) {
      await log!.send({ embeds: [embed] });
      await answer(EmbedHelper.success(botText(guildId, 'appeals.sentTitle'), botText(guildId, 'appeals.sent')));
      return;
    }

    // Two quick submits must not open two private channels for the same user.
    await withLock(`appeal:${guildId}:${user.id}`, async () => {
      const open = guild.channels.cache.find((c: any) => c.topic === TOPIC + user.id);
      if (open) {
        await answer(EmbedHelper.error(botText(guildId, 'appeals.openTitle'), botText(guildId, 'appeals.alreadyOpen', { channel: `<#${open.id}>` })));
        return;
      }

      const talk = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks];
      const roles = ids(mod.appealRoles);
      const channel = await guild.channels.create({
        name: `appeal-${user.username}`.slice(0, 100),
        type: ChannelType.GuildText,
        parent: mod.appealCategory || undefined,
        topic: TOPIC + user.id,
        permissionOverwrites: [
          { id: guild.id, deny: [PermissionFlagsBits.ViewChannel] },
          { id: user.id, allow: talk },
          { id: interaction.client.user!.id, allow: [...talk, PermissionFlagsBits.ManageChannels] },
          ...roles.map((id) => ({ id, allow: talk })),
        ],
      });
      await channel.send({
        content: [`<@${user.id}>`, ...roles.map((id) => `<@&${id}>`)].join(' '),
        embeds: [embed],
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId(APPEAL_CLOSE_BUTTON).setLabel(botText(guildId, 'appeals.close.button')).setStyle(ButtonStyle.Danger),
        )],
        allowedMentions: { users: [user.id], roles },
      });
      await answer(EmbedHelper.success(botText(guildId, 'appeals.sentTitle'), botText(guildId, 'appeals.sentChannel', { channel: `<#${channel.id}>` })));

    });
  } catch (error) {
    logger.error('Appeal could not be delivered:', error as Error);
    await answer(EmbedHelper.error('Error', botText(guildId, 'appeals.failed')));
  }
}

export async function closeAppeal(interaction: ButtonInteraction): Promise<void> {
  const guildId = interaction.guildId!;
  const say = (content: string) => interaction.editReply({ content });
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const settings: any = await GuildSettings.findOne({ guildId });
  const mod = settings?.moderation || {};
  const channel = interaction.channel as TextChannel;
  if (!channel.topic?.startsWith(TOPIC)) return;

  const member = await interaction.guild!.members.fetch(interaction.user.id).catch(() => null);
  const staff = !!member && (member.permissions.has(PermissionFlagsBits.ManageGuild) || ids(mod.appealRoles).some((id) => member.roles.cache.has(id)));
  if (!staff) {
    await say(botText(guildId, 'appeals.closeStaffOnly'));
    return;
  }

  if (mod.appealTranscript !== false) {
    const log = mod.appealsChannel ? (interaction.guild!.channels.cache.get(mod.appealsChannel) as TextChannel | undefined) : undefined;
    if (!log) {
      await say(botText(guildId, 'appeals.noLogChannel'));
      return;
    }
    try {
      const transcript = await buildTicketTranscript(channel, interaction.user.tag, true);
      await log.send({
        content: botText(guildId, 'appeals.transcript', { user: `<@${channel.topic.slice(TOPIC.length)}>`, staff: `<@${interaction.user.id}>`, count: transcript.count }),
        files: [{ attachment: Buffer.from(transcript.text, 'utf-8'), name: transcript.name }],
        allowedMentions: { parse: [] },
      });
    } catch (error) {
      logger.error('Appeal transcript failed:', error as Error);
      await say(botText(guildId, 'appeals.noLogChannel'));
      return;
    }
  }

  await say(botText(guildId, 'appeals.closing'));
  await channel.delete().catch((error: unknown) => logger.error('Appeal channel could not be deleted:', error as Error));
}

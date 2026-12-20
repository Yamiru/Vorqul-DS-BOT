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
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  InteractionContextType,
  MessageContextMenuCommandInteraction,
  UserContextMenuCommandInteraction,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  TextChannel,
  AttachmentBuilder,
  MessageFlags,
} from 'discord.js';
import { GuildSettings, UserData, ActivityStreak } from '../../utils/models.js';
import { getDatabase } from '../../utils/database.js';
import { resolveLogging } from '../../shared/featureConfig.js';
import { renderProfileCard } from '../../utils/profileCard.js';
import { syncUserAchievements, getUserBadges } from '../modules/achievements.js';

export function getContextMenuPayloads() {
  const reportMsg = new ContextMenuCommandBuilder()
    .setName('Report Message')
    .setType(ApplicationCommandType.Message)
    .setContexts(InteractionContextType.Guild);

  const viewProfile = new ContextMenuCommandBuilder()
    .setName('View Profile')
    .setType(ApplicationCommandType.User)
    .setContexts(InteractionContextType.Guild);

  return [reportMsg.toJSON(), viewProfile.toJSON()];
}

export async function handleContextMenuCommand(
  interaction: MessageContextMenuCommandInteraction | UserContextMenuCommandInteraction
): Promise<void> {
  if (!interaction.guildId || !interaction.guild) return;

  if (interaction.isMessageContextMenuCommand() && interaction.commandName === 'Report Message') {
    const msg = interaction.targetMessage;
    if (msg.author.id === interaction.user.id) {
      await interaction.reply({ content: '❌ You cannot report your own message.', flags: MessageFlags.Ephemeral });
      return;
    }

    const settings = await GuildSettings.findOne({ guildId: interaction.guildId });
    const logs = resolveLogging(settings);
    const channelId = logs.channels.moderation || logs.channels.messages || settings?.logChannels?.moderation;
    const modChannel = channelId ? (interaction.guild.channels.cache.get(channelId) as TextChannel | undefined) : undefined;

    if (!modChannel || !('send' in modChannel)) {
      await interaction.reply({
        content: '❌ No moderation log channel is configured on this server yet.',
        flags: MessageFlags.Ephemeral,
      });
      return;
    }

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId(`report_claim_${msg.author.id}`).setLabel('Claim').setEmoji('✋').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`report_timeout_${msg.author.id}`).setLabel('Timeout 10m').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('report_dismiss').setLabel('Dismiss').setStyle(ButtonStyle.Secondary)
    );

    await modChannel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0xf59e0b)
          .setTitle('🚨 Message Reported')
          .addFields(
            { name: 'Author', value: `<@${msg.author.id}> (\`${msg.author.username}\`)`, inline: true },
            { name: 'Reported By', value: `<@${interaction.user.id}>`, inline: true },
            { name: 'Channel', value: `<#${msg.channelId}>`, inline: true },
            { name: 'Message Content', value: (msg.content || '*[attachment/embed]*').slice(0, 1000) },
            { name: 'Jump Link', value: `[View Message](${msg.url})` }
          )
          .setTimestamp(),
      ],
      components: [row],
    });

    await interaction.reply({ content: '✅ Message reported to the moderation team.', flags: MessageFlags.Ephemeral });
    return;
  }

  if (interaction.isUserContextMenuCommand() && interaction.commandName === 'View Profile') {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.targetUser;
    const guildId = interaction.guildId;
    const db = getDatabase();

    let userData = await UserData.findOne({ odId: target.id, guildId });
    if (!userData) userData = await UserData.create({ odId: target.id, guildId });

    await syncUserAchievements(guildId, target.id, userData);
    userData = (await UserData.findOne({ odId: target.id, guildId })) || userData;

    const [badges, streakDoc, customProfile] = await Promise.all([
      getUserBadges(guildId, target.id),
      ActivityStreak.findOne({ guildId, odId: target.id }).catch(() => null),
      db.findOne<{ bio?: string; accent_color?: string }>('user_profiles', { guild_id: guildId, user_id: target.id }),
    ]);

    const marriage =
      (await db.findOne('marriages', { guild_id: guildId, user1_id: target.id })) ||
      (await db.findOne('marriages', { guild_id: guildId, user2_id: target.id }));
    let partnerTag: string | null = null;
    if (marriage) {
      const pid = marriage.user1_id === target.id ? marriage.user2_id : marriage.user1_id;
      const partner = await interaction.client.users.fetch(pid).catch(() => null);
      partnerTag = partner ? partner.username : pid;
    }

    const level = Number(userData.level) || 1;
    const xpNeeded = 5 * level * level + 50 * level + 100;
    const member = await interaction.guild.members.fetch(target.id).catch(() => null);
    const accent =
      customProfile?.accent_color ||
      (member?.displayHexColor && member.displayHexColor !== '#000000' ? member.displayHexColor : '#5865F2');

    const png = await renderProfileCard({
      username: member?.displayName || target.username,
      avatarUrl: target.displayAvatarURL({ extension: 'png', size: 256 }),
      level,
      xp: Number(userData.xp) || 0,
      xpNeeded,
      balance: Number(userData.balance) || 0,
      bank: Number(userData.bank) || 0,
      reputation: Number(userData.reputation) || 0,
      messages: Number(userData.messages) || 0,
      streak: Number(streakDoc?.currentStreak) || 0,
      partnerTag,
      bio: customProfile?.bio || null,
      badges,
      accentColor: accent,
    });

    if (png) {
      await interaction.editReply({ files: [new AttachmentBuilder(png, { name: 'profile.png' })] });
      return;
    }

    await interaction.editReply({
      embeds: [
        new EmbedBuilder()
          .setColor(accent as any)
          .setAuthor({ name: member?.displayName || target.username, iconURL: target.displayAvatarURL() })
          .setDescription(customProfile?.bio || null)
          .addFields(
            { name: 'Level', value: String(level), inline: true },
            { name: 'Wallet / Bank', value: `${Number(userData.balance) || 0} / ${Number(userData.bank) || 0}`, inline: true },
            { name: 'Badges', value: badges.length ? badges.map((b) => `${b.emoji} ${b.name}`).join(' · ') : 'None' }
          ),
      ],
    });
  }
}

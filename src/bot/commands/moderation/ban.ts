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
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  GuildMember,
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { canActOn } from '../../../utils/moderation.js';
import { i18n } from '../../../utils/i18n.js';
import { ModLog } from '../../../utils/models.js';
import { cancelTempAction } from '../../modules/tempActionScheduler.js';
import type { Command } from '../../types.js';
import { logger } from '../../../utils/logger.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Ban a member from the server')
    .addUserOption((option) => option.setName('user').setDescription('The user to ban').setRequired(true))
    .addStringOption((option) => option.setName('reason').setDescription('Reason for the ban').setRequired(false))
    .addIntegerOption((option) =>
      option
        .setName('delete_days')
        .setDescription('Delete messages from the last X days (0-7)')
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.BanMembers],
  botPermissions: [PermissionFlagsBits.BanMembers],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const guildId = interaction.guildId!;
    const target = interaction.options.getMember('user') as GuildMember | null;
    const targetUser = interaction.options.getUser('user', true);
    const reason = interaction.options.getString('reason') || i18n.t('moderation.ban.noReason', guildId);
    const deleteDays = interaction.options.getInteger('delete_days') || 0;

    if (target) {
      if (!target.bannable) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Error', i18n.t('moderation.ban.cannotBan', guildId))],
          flags: MessageFlags.Ephemeral
        });
        return;
      }

      const member = interaction.member as GuildMember;
      if (!canActOn(member, target, interaction.guild!.ownerId)) {
        await interaction.reply({
          embeds: [EmbedHelper.error('Error', i18n.t('moderation.ban.higherRole', guildId))],
          flags: MessageFlags.Ephemeral
        });
        return;
      }

      await interaction.deferReply();

      try {
        await target.send({
          embeds: [
            EmbedHelper.error(
              i18n.t('moderation.ban.dmNotify', guildId, { server: interaction.guild!.name }),
              `**${i18n.t('moderation.ban.reason', guildId, { reason })}**`
            )
          ]
        });
      } catch (error) {
        logger.debug('ban: suppressed error', error);
      }
    }

    if (!interaction.deferred && !interaction.replied) await interaction.deferReply();

    try {
      await interaction.guild!.members.ban(targetUser.id, {
        reason,
        deleteMessageSeconds: deleteDays * 24 * 60 * 60
      });
    } catch (error) {
      logger.warn(`ban failed for ${targetUser.id} in ${guildId}: ${(error as Error)?.message || error}`);
      await interaction.editReply({
        embeds: [EmbedHelper.error('Error', i18n.t('moderation.ban.cannotBan', guildId))]
      });
      return;
    }

    // A plain ban replaces an earlier tempban: its scheduled unban must not lift this one.
    await cancelTempAction(guildId, targetUser.id, 'ban').catch(() => {});
    await ModLog.create({
      guildId,
      odId: targetUser.id,
      moderatorId: interaction.user.id,
      action: 'ban',
      reason
    });

    await interaction.editReply({
      embeds: [
        EmbedHelper.success(
          i18n.t('moderation.ban.success', guildId, { user: targetUser.tag }),
          i18n.t('moderation.ban.reason', guildId, { reason })
        )
      ]
    });
  }
};

export default command;

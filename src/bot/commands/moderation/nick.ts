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
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('nick')
    .setDescription('Change or reset a member nickname')
    .addUserOption(option =>
      option
        .setName('user')
        .setDescription('The member to rename')
        .setRequired(true)
    )
    .addStringOption(option =>
      option
        .setName('nickname')
        .setDescription('New nickname (empty = reset to original name)')
        .setMaxLength(32)
        .setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageNicknames],
  botPermissions: [PermissionFlagsBits.ManageNicknames],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const target = interaction.options.getMember('user') as GuildMember | null;
    const nickname = interaction.options.getString('nickname');

    if (!target) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'This user is not in the server.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    if (!target.manageable) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'I cannot change this member nickname (higher role).')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const moderator = interaction.member as GuildMember;
    if (target.id !== moderator.id && !canActOn(moderator, target, interaction.guild!.ownerId)) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You cannot change the nickname of a member with an equal or higher role.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    try {
      await target.setNickname(nickname ?? null, `Changed by ${interaction.user.tag}`);
    } catch {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'Failed to change the nickname.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const desc = nickname
      ? `Nickname for **${target.user.tag}** changed to **${nickname}**.`
      : `Nickname for **${target.user.tag}** has been reset.`;

    await interaction.reply({ embeds: [EmbedHelper.success('Nickname updated', desc)] });
  }
};

export default command;

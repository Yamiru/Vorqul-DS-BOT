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
import { ShadowMute } from '../../../utils/models.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('shadowmute')
    .setDescription('Shadow-mute a member: their messages are silently removed without notifying them')
    .addUserOption(o => o.setName('user').setDescription('Member to shadow-mute').setRequired(true))
    .addStringOption(o => o.setName('reason').setDescription('Reason').setRequired(false))
    .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers),

  category: 'moderation',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ModerateMembers],

  execute: async (interaction: ChatInputCommandInteraction) => {
    const target = interaction.options.getUser('user', true);
    const targetMember = interaction.options.getMember('user') as GuildMember | null;
    const moderator = interaction.member as GuildMember;
    const guild = interaction.guild!;

    const blocked =
      target.id === moderator.id ||
      target.bot ||
      target.id === guild.ownerId ||
      (targetMember !== null && guild.ownerId !== moderator.id && targetMember.roles.highest.position >= moderator.roles.highest.position);
    if (blocked) {
      await interaction.reply({
        embeds: [EmbedHelper.error('Error', 'You cannot shadow-mute this member.')],
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    await ShadowMute.add({ guildId: interaction.guildId!, userId: target.id, moderatorId: interaction.user.id });
    await interaction.reply({
      embeds: [EmbedHelper.warning(`🔇 ${target.tag} shadow-muted`, 'Their new messages will be removed silently. Use `/unshadowmute` to undo.')],
      flags: MessageFlags.Ephemeral
    });
  }
};

export default command;

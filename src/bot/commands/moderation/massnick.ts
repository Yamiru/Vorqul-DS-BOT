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
  Role,
  GuildMember
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { canActOn } from '../../../utils/moderation.js';
import type { Command } from '../../types.js';

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('massnick')
    .setDescription('Set or reset the nickname for many members at once')
    .addStringOption(option =>
      option
        .setName('action')
        .setDescription('Set a nickname or reset to username')
        .setRequired(true)
        .addChoices(
          { name: 'Set', value: 'set' },
          { name: 'Reset', value: 'reset' }
        )
    )
    .addStringOption(option =>
      option.setName('nickname').setDescription('Nickname to apply (required for "Set")').setRequired(false)
    )
    .addRoleOption(option =>
      option.setName('filter_role').setDescription('Only members who have this role').setRequired(false)
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageNicknames),

  category: 'moderation',

  cooldown: 60,
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageNicknames],
  botPermissions: [PermissionFlagsBits.ManageNicknames],

  execute: async (interaction: ChatInputCommandInteraction) => {
    await interaction.deferReply();

    const isSet = interaction.options.getString('action', true) === 'set';
    const nickname = interaction.options.getString('nickname');
    const filterRole = interaction.options.getRole('filter_role') as Role | null;

    if (isSet && (!nickname || !nickname.trim())) {
      await interaction.editReply({
        embeds: [EmbedHelper.error('Error', 'Please provide a nickname when using the "Set" action.')]
      });
      return;
    }
    if (isSet && nickname!.length > 32) {
      await interaction.editReply({
        embeds: [EmbedHelper.error('Error', 'A nickname can be at most 32 characters.')]
      });
      return;
    }

    const members = await interaction.guild!.members.fetch();
    let changed = 0;
    let skipped = 0;

    for (const member of members.values()) {
      if (filterRole && !member.roles.cache.has(filterRole.id)) continue;
      const executor = interaction.member as GuildMember;
      const allowed = member.id === executor.id || canActOn(executor, member, interaction.guild!.ownerId);
      if (!member.manageable || !allowed) { skipped++; continue; }

      try {
        await member.setNickname(isSet ? nickname!.trim() : null, 'Mass nickname');
        changed++;
      } catch {
        skipped++;
      }
    }

    const result = {
      embeds: [
        EmbedHelper.success(
          isSet ? '✅ Nicknames set' : '✅ Nicknames reset',
          `Updated **${changed}** member(s)${skipped ? `, ${skipped} skipped (higher role or owner)` : ''}.`
        )
      ]
    };
    // The interaction token dies after 15 minutes: on a big server answer in the channel instead.
    await interaction.editReply(result).catch(async () => {
      if (interaction.channel && 'send' in interaction.channel) await interaction.channel.send(result).catch(() => {});
    });
  }
};

export default command;

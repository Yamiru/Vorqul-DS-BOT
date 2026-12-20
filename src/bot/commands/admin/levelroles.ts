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
  EmbedBuilder,
  PermissionFlagsBits,
  MessageFlags
} from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { clampLines } from '../../../utils/clampLines.js';
import { getDangerousRolePermissions } from '../../../utils/helpers.js';


export default {
  data: new SlashCommandBuilder()
    .setName('levelroles')
    .setDescription('Manage level roles')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('Add a level role')
        .addIntegerOption(opt =>
          opt.setName('level')
            .setDescription('Level required for the role')
            .setRequired(true)
            .setMinValue(1)
            .setMaxValue(1000)
        )
        .addRoleOption(opt =>
          opt.setName('role')
            .setDescription('Role to give')
            .setRequired(true)
        )
        .addBooleanOption(opt =>
          opt.setName('remove_previous')
            .setDescription('Remove previous level roles?')
        )
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('Remove a level role')
        .addIntegerOption(opt =>
          opt.setName('level')
            .setDescription('Level')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('Show all level roles')
    )
    .addSubcommand(sub =>
      sub.setName('clear')
        .setDescription('Clear all level roles')
    ),

  category: 'admin',
  guildOnly: true,
  permissions: [PermissionFlagsBits.ManageRoles],

  async execute(interaction: ChatInputCommandInteraction) {
    const subcommand = interaction.options.getSubcommand();
    const db = getDatabase();

    if (subcommand === 'add') {
      const level = interaction.options.getInteger('level', true);
      const role = interaction.options.getRole('role', true);
      const removePrevious = interaction.options.getBoolean('remove_previous') || false;

      // The bot hands this role out on level-up: the caller may only pick roles they could give out themselves.
      const caller: any = interaction.member;
      const isOwner = interaction.guild?.ownerId === interaction.user.id;
      const me = interaction.guild?.members.me;
      const refuse = async (why: string) => { await interaction.reply({ content: `❌ ${why}`, flags: MessageFlags.Ephemeral }); };
      if (role.id === interaction.guildId || (role as any).managed) { await refuse('@everyone and bot-managed roles cannot be level roles.'); return; }
      if (me && (role as any).position >= me.roles.highest.position) { await refuse('That role is above my highest role, I cannot assign it.'); return; }
      if (!isOwner && caller?.roles?.highest && (role as any).position >= caller.roles.highest.position) { await refuse('That role is not below your highest role.'); return; }
      const dangerous = getDangerousRolePermissions((role as any).permissions);
      if (dangerous.length > 0) { await refuse(`That role has sensitive permissions (${dangerous.join(', ')}).`); return; }

      const existing = await db.findOne('level_roles', {
        guild_id: interaction.guildId,
        level: level
      });

      if (existing) {
        await db.update('level_roles', {
          role_id: role.id,
          remove_previous: removePrevious ? 1 : 0
        }, { id: existing.id });
      } else {
        await db.insert('level_roles', {
          guild_id: interaction.guildId,
          level: level,
          role_id: role.id,
          remove_previous: removePrevious ? 1 : 0
        });
      }

      await interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ Level role added')
            .setDescription(`Level **${level}** → ${role}`)
            .addFields({
              name: 'Remove previous',
              value: removePrevious ? 'Yes' : 'No',
              inline: true
            })
            .setColor(0x00FF00)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'remove') {
      const level = interaction.options.getInteger('level', true);

      const deleted = await db.delete('level_roles', {
        guild_id: interaction.guildId,
        level: level
      });

      if (!deleted) {
        return interaction.reply({
          content: '❌ There is no level role for this level.',
          flags: MessageFlags.Ephemeral
        });
      }

      await interaction.reply({
        content: `✅ The level role for level **${level}** has been removed.`,
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'list') {
      const roles = await db.find('level_roles', { guild_id: interaction.guildId });

      if (roles.length === 0) {
        return interaction.reply({
          content: '📭 No level roles are set up.',
          flags: MessageFlags.Ephemeral
        });
      }

      roles.sort((a: any, b: any) => a.level - b.level);

      const lines = roles.map((r: any) => {
        const removeIcon = r.remove_previous ? '🔄' : '';
        return `Level **${r.level}** → <@&${r.role_id}> ${removeIcon}`;
      });

      const embed = new EmbedBuilder()
        .setTitle('📊 Level Role')
        .setDescription(clampLines(lines))
        .setFooter({ text: '🔄 = removes previous level roles' })
        .setColor(0x9B59B6);

      await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    else if (subcommand === 'clear') {
      await db.delete('level_roles', { guild_id: interaction.guildId });

      await interaction.reply({
        content: '🗑️ All level roles have been deleted.',
        flags: MessageFlags.Ephemeral
      });
    }
  }
};

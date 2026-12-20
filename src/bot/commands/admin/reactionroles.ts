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
  TextChannel,
  MessageFlags
} from 'discord.js';
import { getDatabase } from '../../../utils/database.js';
import { respond } from '../../../utils/respond.js';
import { reportError } from '../../../utils/errorReporter.js';
import { getDangerousRolePermissions, roleHierarchyProblem } from '../../../utils/helpers.js';

export default {
  data: new SlashCommandBuilder()
    .setName('reactionroles')
    .setDescription('Manage reaction roles')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
    .addSubcommand(sub =>
      sub.setName('add')
        .setDescription('Add a reaction role to a message')
        .addStringOption(opt =>
          opt.setName('message_id')
            .setDescription('Message ID')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('emoji')
            .setDescription('Emoji for the reaction')
            .setRequired(true)
        )
        .addRoleOption(opt =>
          opt.setName('role')
            .setDescription('Role to give')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('remove')
        .setDescription('Remove a reaction role')
        .addStringOption(opt =>
          opt.setName('message_id')
            .setDescription('Message ID')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('emoji')
            .setDescription('Emoji')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('list')
        .setDescription('Show all reaction roles')
    )
    .addSubcommand(sub =>
      sub.setName('create')
        .setDescription('Create a new reaction role message')
        .addStringOption(opt =>
          opt.setName('title')
            .setDescription('Nadpis')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('description')
            .setDescription('Popis')
            .setRequired(true)
        )
    ),

  permissions: [PermissionFlagsBits.ManageRoles],

  category: 'admin',
  guildOnly: true,

  async execute(interaction: ChatInputCommandInteraction) {
    const subcommand = interaction.options.getSubcommand();
    const db = getDatabase();

    if (subcommand === 'add') {
      const messageId = interaction.options.getString('message_id', true);
      const emoji = interaction.options.getString('emoji', true);
      const role = interaction.options.getRole('role', true);

      if (role.id === interaction.guildId || (role as any).managed) {
        return respond(interaction, {
          content: '❌ `@everyone` and integration-managed roles cannot be used as reaction roles.',
          flags: MessageFlags.Ephemeral
        });
      }

      const hierarchy = roleHierarchyProblem(interaction.guild!, interaction.member as any, role as any);
      if (hierarchy) {
        return respond(interaction, { content: `❌ ${hierarchy}`, flags: MessageFlags.Ephemeral });
      }
      const dangerous = getDangerousRolePermissions(role.permissions as any);
      if (dangerous.length > 0) {
        return respond(interaction, {
          content: `❌ **${role.name}** has sensitive permissions (${dangerous.join(', ')}) and cannot be offered as a self-assignable reaction role.`,
          flags: MessageFlags.Ephemeral
        });
      }

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      let message;
      for (const channel of interaction.guild!.channels.cache.values()) {
        if (!channel.isTextBased()) continue;
        try {
          message = await (channel as TextChannel).messages.fetch(messageId);
          if (message) break;
        } catch (error) {
          // Unknown message / channel and missing access are the normal answer for every channel but one.
          if (![10003, 10008, 50001, 50013].includes((error as any)?.code)) {
            reportError('reactionroles:findMessage', error, { channelId: channel.id, messageId });
          }
        }
      }

      if (!message) {
        return respond(interaction, {
          content: '❌ Message not found.',
          flags: MessageFlags.Ephemeral
        });
      }

      try {
        await message.react(emoji);
      } catch {
        return respond(interaction, {
          content: '❌ Could not add the reaction. Check that the emoji is valid.',
          flags: MessageFlags.Ephemeral
        });
      }

      await db.upsert('reaction_roles_config', {
        guild_id: interaction.guildId,
        message_id: messageId,
        channel_id: message.channel.id,
        emoji: emoji,
        role_id: role.id
      }, ['message_id', 'emoji']);

      await respond(interaction, {
        embeds: [
          new EmbedBuilder()
            .setTitle('✅ Reaction Role added')
            .addFields(
              { name: 'Emoji', value: emoji, inline: true },
              { name: 'Role', value: `${role}`, inline: true },
              { name: 'Message', value: `[Link](${message.url})`, inline: true }
            )
            .setColor(0x00FF00)
        ],
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'remove') {
      const messageId = interaction.options.getString('message_id', true);
      const emoji = interaction.options.getString('emoji', true);

      const deleted = await db.delete('reaction_roles_config', {
        guild_id: interaction.guildId,
        message_id: messageId,
        emoji: emoji
      });

      if (!deleted) {
        return respond(interaction, {
          content: '❌ Reaction role not found.',
          flags: MessageFlags.Ephemeral
        });
      }

      await respond(interaction, {
        content: '✅ The reaction role has been removed.',
        flags: MessageFlags.Ephemeral
      });
    }

    else if (subcommand === 'list') {
      const roles = await db.find('reaction_roles_config', { guild_id: interaction.guildId });

      if (roles.length === 0) {
        return respond(interaction, {
          content: '📭 No reaction roles are set up.',
          flags: MessageFlags.Ephemeral
        });
      }

      const grouped = new Map<string, any[]>();
      for (const role of roles) {
        const existing = grouped.get(role.message_id) || [];
        existing.push(role);
        grouped.set(role.message_id, existing);
      }

      const embed = new EmbedBuilder()
        .setTitle('🎭 Reaction Roles')
        .setColor(0x9B59B6);

      for (const [messageId, rrs] of grouped) {
        const lines = rrs.map((r: any) => `${r.emoji} → <@&${r.role_id}>`);
        embed.addFields({
          name: `Message: ${messageId}`,
          value: lines.join('\n'),
          inline: false
        });
      }

      await respond(interaction, { embeds: [embed], flags: MessageFlags.Ephemeral });
    }

    else if (subcommand === 'create') {
      const title = interaction.options.getString('title', true);
      const description = interaction.options.getString('description', true);

      const embed = new EmbedBuilder()
        .setTitle(title)
        .setDescription(description)
        .setColor(0x3498DB)
        .setFooter({ text: 'React to get the role!' });

      const message = await (interaction.channel as TextChannel).send({ embeds: [embed] });

      await respond(interaction, {
        content: `✅ Message created! ID: \`${message.id}\`\n\nUse \`/reactionroles add\` to add reactions.`,
        flags: MessageFlags.Ephemeral
      });
    }
  }
};

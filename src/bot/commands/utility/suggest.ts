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
import { respond } from '../../../utils/respond.js';
import { GuildSettings } from '../../../utils/models.js';
import { resolveSuggestions } from '../../../shared/featureConfig.js';
import { logger } from '../../../utils/logger.js';
import { createSuggestion } from '../../modules/suggestFlow.js';

export default {
  data: new SlashCommandBuilder()
    .setName('suggest')
    .setDescription('Suggestion system')
    .addSubcommand(sub =>
      sub.setName('create')
        .setDescription('Create a new suggestion')
        .addStringOption(opt =>
          opt.setName('suggestion')
            .setDescription('Your suggestion')
            .setRequired(true)
            .setMaxLength(2000)
        )
        .addBooleanOption(opt =>
          opt.setName('anonymous')
            .setDescription('Hide your name (only if the server allows it)')
            .setRequired(false)
        )
    )
    .addSubcommand(sub =>
      sub.setName('accept')
        .setDescription('Accept a suggestion')
        .addIntegerOption(opt =>
          opt.setName('id')
            .setDescription('Suggestion ID')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('note')
            .setDescription('Note')
            .setMaxLength(1000)
        )
    )
    .addSubcommand(sub =>
      sub.setName('deny')
        .setDescription('Reject a suggestion')
        .addIntegerOption(opt =>
          opt.setName('id')
            .setDescription('Suggestion ID')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('reason')
            .setDescription('Reason for rejection')
            .setMaxLength(1000)
        )
    )
    .addSubcommand(sub =>
      sub.setName('implement')
        .setDescription('Mark a suggestion as implemented')
        .addIntegerOption(opt =>
          opt.setName('id')
            .setDescription('Suggestion ID')
            .setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('note')
        .setDescription('Add a note to a suggestion')
        .addIntegerOption(opt =>
          opt.setName('id')
            .setDescription('Suggestion ID')
            .setRequired(true)
        )
        .addStringOption(opt =>
          opt.setName('note')
            .setDescription('Note')
            .setMaxLength(1000)
            .setRequired(true)
        )
    ),

  category: 'utility',
  cooldown: 15,
  guildOnly: true,

  async execute(interaction: ChatInputCommandInteraction) {
    const subcommand = interaction.options.getSubcommand();
    const db = getDatabase();

    const settings = await GuildSettings.findOne({ guildId: interaction.guildId });
    const suggestionsConfig: any = { ...(settings?.suggestions || {}), ...resolveSuggestions(settings) };

    if (!suggestionsConfig.enabled) {
      return respond(interaction, {
        content: '❌ The suggestion system is not enabled on this server.',
        flags: MessageFlags.Ephemeral
      });
    }

    if (subcommand === 'create') {
      const result = await createSuggestion(
        interaction,
        suggestionsConfig,
        interaction.options.getString('suggestion', true),
        interaction.options.getBoolean('anonymous') ?? false
      );

      await respond(interaction, {
        content: result.ok ? `✅ Your suggestion #${result.id} was created!` : `❌ ${result.error}`,
        flags: MessageFlags.Ephemeral
      });
    }

    if (['accept', 'deny', 'implement', 'note'].includes(subcommand)) {
      const member = interaction.member as any;
      const staffRole = suggestionsConfig.staffRole;

      const hasPermission = member.permissions.has(PermissionFlagsBits.ManageGuild) ||
        (staffRole && member.roles.cache.has(staffRole));

      if (!hasPermission) {
        return respond(interaction, {
          content: '❌ You do not have permission to manage suggestions.',
          flags: MessageFlags.Ephemeral
        });
      }

      const id = interaction.options.getInteger('id', true);
      const suggestion = await db.findOne('suggestions', { id, guild_id: interaction.guildId });

      if (!suggestion) {
        return respond(interaction, {
          content: '❌ A suggestion with this ID does not exist.',
          flags: MessageFlags.Ephemeral
        });
      }

      let newStatus = suggestion.status;
      let statusEmoji = '🟡';
      let statusText = 'Awaiting approval';

      if (subcommand === 'accept') {
        newStatus = 'accepted';
        statusEmoji = '✅';
        statusText = 'Accepted';
      } else if (subcommand === 'deny') {
        newStatus = 'denied';
        statusEmoji = '❌';
        statusText = 'Rejected';
      } else if (subcommand === 'implement') {
        newStatus = 'implemented';
        statusEmoji = '🎉';
        statusText = 'Implemented';
      }

      const note = interaction.options.getString('note') ||
                   interaction.options.getString('reason') ||
                   suggestion.staff_note;

      await db.update('suggestions', {
        status: newStatus,
        staff_note: note,
        staff_id: interaction.user.id
      }, { id, guild_id: interaction.guildId });

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });
      if (suggestion.message_id) {
        try {
          const channel = interaction.guild?.channels.cache.get(suggestionsConfig.channel);
          if (channel && channel.isTextBased()) {
            const msg = await (channel as any).messages.fetch(suggestion.message_id);
            const embed = EmbedBuilder.from(msg.embeds[0])
              .setColor(newStatus === 'accepted' ? 0x00FF00 :
                       newStatus === 'denied' ? 0xFF0000 :
                       newStatus === 'implemented' ? 0x9B59B6 : 0xFFD700)
              .spliceFields(1, 1, {
                name: '📊 Status',
                value: `${statusEmoji} ${statusText}`,
                inline: true
              });

            if (note) {
              embed.addFields({ name: '📝 Note', value: note });
            }

            await msg.edit({ embeds: [embed] });
          }
        } catch (e) {
            logger.debug('suggest: suppressed error', e);
          }
      }

      await respond(interaction, {
        content: `✅ Suggestion #${id} was updated to: ${statusEmoji} ${statusText}`,
        flags: MessageFlags.Ephemeral
      });
    }
  }
};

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

import { ActionRowBuilder, Client, Events, Interaction, MessageFlags, ModalBuilder, TextInputBuilder, TextInputStyle } from 'discord.js';
import { APPEAL_CLOSE_BUTTON, APPEAL_MODAL, APPEAL_PANEL_BUTTON, closeAppeal, submitAppeal } from '../modules/appealFlow.js';
import { APPLY_PANEL_BUTTON, showApplyModal } from '../modules/applyFlow.js';
import { SUGGEST_MODAL, SUGGEST_PANEL_BUTTON, createSuggestion, loadSuggestionsConfig } from '../modules/suggestFlow.js';
import { logger } from '../../utils/logger.js';
import { botText } from '../../utils/customTexts.js';

const event = {
  name: Events.InteractionCreate,
  execute: async (_client: Client, interaction: Interaction) => {
    if (!interaction.guildId) return;

    try {
      if (interaction.isButton() && interaction.customId === APPLY_PANEL_BUTTON) {
        await showApplyModal(interaction);
        return;
      }

      if (interaction.isButton() && interaction.customId === SUGGEST_PANEL_BUTTON) {
        const config = await loadSuggestionsConfig(interaction.guildId);
        if (!config.enabled) {
          await interaction.reply({ content: botText(interaction.guildId, 'suggestions.off'), flags: MessageFlags.Ephemeral });
          return;
        }
        const modal = new ModalBuilder().setCustomId(SUGGEST_MODAL).setTitle(botText(interaction.guildId, 'suggestions.modalTitle'));
        modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('content')
            .setLabel(botText(interaction.guildId, 'suggestions.modalLabel'))
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMaxLength(2000),
        ));
        await interaction.showModal(modal);
        return;
      }

      if (interaction.isButton() && interaction.customId === APPEAL_PANEL_BUTTON) {
        const modal = new ModalBuilder().setCustomId(APPEAL_MODAL).setTitle(botText(interaction.guildId, 'appeals.modalTitle'));
        modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
          new TextInputBuilder()
            .setCustomId('reason')
            .setLabel(botText(interaction.guildId, 'appeals.modalLabel'))
            .setStyle(TextInputStyle.Paragraph)
            .setRequired(true)
            .setMaxLength(1000),
        ));
        await interaction.showModal(modal);
        return;
      }

      if (interaction.isButton() && interaction.customId === APPEAL_CLOSE_BUTTON) {
        await closeAppeal(interaction);
        return;
      }

      if (interaction.isModalSubmit() && interaction.customId === APPEAL_MODAL) {
        await submitAppeal(interaction, interaction.fields.getTextInputValue('reason'));
        return;
      }

      if (interaction.isModalSubmit() && interaction.customId === SUGGEST_MODAL) {
        const config = await loadSuggestionsConfig(interaction.guildId);
        if (!config.enabled) {
          await interaction.reply({ content: botText(interaction.guildId, 'suggestions.off'), flags: MessageFlags.Ephemeral });
          return;
        }
        const result = await createSuggestion(interaction, config, interaction.fields.getTextInputValue('content'), false);
        await interaction.reply({
          content: result.ok ? botText(interaction.guildId, 'suggestions.created', { id: result.id }) : result.error,
          flags: MessageFlags.Ephemeral,
        });
      }
    } catch (err) {
      logger.error('panelInteraction error:', err as Error);
      try {
        if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
          await interaction.reply({ content: 'Something went wrong. Try again.', flags: MessageFlags.Ephemeral });
        }
      } catch (error) {
        logger.debug('panelInteraction: suppressed error', error);
      }
    }
  },
};

export default event;

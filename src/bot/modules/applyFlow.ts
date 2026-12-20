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
  ActionRowBuilder,
  ButtonInteraction,
  ChatInputCommandInteraction,
  MessageFlags,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { GuildSettings } from '../../utils/models.js';
import { botText } from '../../utils/customTexts.js';

export const APPLY_PANEL_BUTTON = 'apply_start';

export async function showApplyModal(interaction: ChatInputCommandInteraction | ButtonInteraction): Promise<void> {
  const settings: any = await GuildSettings.findOne({ guildId: interaction.guildId });
  const appConfig: any = settings?.applications || {};

  if (!appConfig.enabled) {
    await interaction.reply({ content: botText(interaction.guildId, 'applications.off'), flags: MessageFlags.Ephemeral });
    return;
  }

  const userApps = await getDatabase().find('applications', {
    guild_id: interaction.guildId,
    user_id: interaction.user.id,
    status: 'pending',
  });
  const maxApps = appConfig.maxPerUser || 1;
  if (userApps.length >= maxApps) {
    await interaction.reply({
      content: botText(interaction.guildId, 'applications.pending', { max: maxApps }),
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const questions: string[] = Array.isArray(appConfig.questions) && appConfig.questions.length > 0
    ? appConfig.questions.slice(0, 5)
    : [botText(interaction.guildId, 'applications.defaultQuestion')];

  const modal = new ModalBuilder().setCustomId('apply_submit').setTitle(String(appConfig.modalTitle || '').trim().slice(0, 45) || botText(interaction.guildId, 'applications.modalTitle'));
  for (let i = 0; i < questions.length; i++) {
    modal.addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId(`answer_${i}`)
        .setLabel(String(questions[i]).slice(0, 45) || `Question ${i + 1}`)
        .setStyle(TextInputStyle.Paragraph)
        .setRequired(true)
        .setMaxLength(1000),
    ));
  }
  await interaction.showModal(modal);
}

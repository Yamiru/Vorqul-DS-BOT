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

import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, Interaction } from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { GuildSettings } from '../../utils/models.js';
import { resolveSuggestions } from '../../shared/featureConfig.js';
import { logger } from '../../utils/logger.js';
import { botText } from '../../utils/customTexts.js';

export const SUGGEST_PANEL_BUTTON = 'suggest_start';
export const SUGGEST_MODAL = 'suggest_submit';

export async function loadSuggestionsConfig(guildId: string | null): Promise<any> {
  const settings: any = await GuildSettings.findOne({ guildId });
  return { ...(settings?.suggestions || {}), ...resolveSuggestions(settings) };
}

export type SuggestionResult = { ok: true; id: number } | { ok: false; error: string };

export async function createSuggestion(
  interaction: Interaction,
  config: any,
  content: string,
  wantsAnonymous: boolean,
): Promise<SuggestionResult> {
  if (!config.channel) return { ok: false, error: botText(interaction.guildId, 'suggestions.noChannel') };

  const channel = interaction.guild?.channels.cache.get(config.channel);
  if (!channel || !channel.isTextBased()) return { ok: false, error: botText(interaction.guildId, 'suggestions.channelGone') };

  const db = getDatabase();
  const id = await db.insert('suggestions', {
    guild_id: interaction.guildId,
    author_id: interaction.user.id,
    content,
    status: 'pending',
    upvotes: 0,
    downvotes: 0,
  });

  const anonymous = !!config.anonymousAllowed && wantsAnonymous;

  const embed = new EmbedBuilder()
    .setTitle(botText(interaction.guildId, 'suggestions.embed.title', { id }))
    .setDescription(content.slice(0, 4000))
    .setColor(0xFFD700)
    .addFields(
      { name: botText(interaction.guildId, 'suggestions.author'), value: anonymous ? botText(interaction.guildId, 'suggestions.anonymous') : `<@${interaction.user.id}>`, inline: true },
      { name: botText(interaction.guildId, 'suggestions.statusName'), value: botText(interaction.guildId, 'suggestions.awaiting'), inline: true },
      { name: botText(interaction.guildId, 'suggestions.votesName'), value: botText(interaction.guildId, 'suggestions.votes', { up: 0, down: 0 }), inline: true },
    )
    .setFooter({ text: `ID: ${id}` })
    .setTimestamp();

  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`suggest_upvote_${id}`).setLabel(botText(interaction.guildId, 'suggestions.for.button')).setEmoji(config.upvoteEmoji).setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`suggest_downvote_${id}`).setLabel(botText(interaction.guildId, 'suggestions.against.button')).setEmoji(config.downvoteEmoji).setStyle(ButtonStyle.Danger),
  );

  let msg: any;
  try {
    msg = await (channel as any).send({ embeds: [embed], components: [buttons] });
  } catch (error) {
    // No message was posted, so the row would be a ghost suggestion nobody can vote on.
    await db.delete('suggestions', { id }).catch(() => {});
    throw error;
  }
  await db.update('suggestions', { message_id: msg.id }, { id });

  if (config.autoThread) {
    try {
      await msg.startThread({ name: `Suggestion #${id}`.slice(0, 100), autoArchiveDuration: 1440 });
    } catch (error) {
      logger.debug('suggest: suppressed error', error);
    }
  }

  return { ok: true, id };
}

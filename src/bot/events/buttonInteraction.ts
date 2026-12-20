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

import { botText } from '../../utils/customTexts.js';
import {
  Client,
  Events,
  Interaction,
  ButtonInteraction,
  ModalBuilder,
  ModalSubmitInteraction,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionFlagsBits,
  TextChannel,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags
} from 'discord.js';
import { Giveaway, GuildSettings, Ticket } from '../../utils/models.js';
import { EmbedHelper } from '../../utils/embedHelper.js';
import type { Event } from '../types.js';
import { reportError } from '../../utils/errorReporter.js';
import { logger } from '../../utils/logger.js';
import { addSafeRole, getDangerousRolePermissions } from '../../utils/helpers.js';
import { getDatabase } from '../../utils/database.js';
import {
  buildTicketTranscript,
  canUseTicket,
  dmTicketTranscript,
  isTicketStaff,
  postTicketTranscript
} from '../modules/ticketTranscript.js';
import { handleMarryButton } from '../commands/fun/marry.js';
import { handleWordleInteraction } from '../commands/fun/wordle.js';
import { handleChatDropClaim } from '../modules/chatDrops.js';
import { handleTempChannelInteraction } from '../modules/tempChannelPanel.js';
import { handleControlInteraction } from '../modules/tempChannelControl.js';
import { handleThreadSolveButton } from '../commands/utility/solve.js';
import { handleThisOrThatButton } from '../commands/fun/thisorthat.js';
import { handleJoinGuardButton } from '../modules/securityGuards.js';
import { handleReportButton } from '../commands/utility/report.js';
import { handleAdventureButton } from '../commands/fun/adventure.js';

import { withRecordLock } from '../../utils/recordLock.js';

const event: Event<typeof Events.InteractionCreate> = {
  name: Events.InteractionCreate,

  execute: async (client: Client, interaction: Interaction) => {
    if (interaction.isModalSubmit() && interaction.customId.startsWith(TICKET_REASON)) {
      await handleTicketCreate(
        interaction,
        interaction.customId.slice(TICKET_REASON.length),
        interaction.fields.getTextInputValue('reason')
      );
      return;
    }
    if (interaction.isModalSubmit() && interaction.customId.startsWith('wordle_modal_')) {
      await handleWordleInteraction(interaction);
      return;
    }
    if (interaction.isModalSubmit() && interaction.customId.startsWith('tcc_')) {
      await handleControlInteraction(interaction);
      return;
    }
    if (
      interaction.isModalSubmit() &&
      (interaction.customId === 'tc_rename_modal' || interaction.customId === 'tc_limit_modal' || interaction.customId === 'tc_password_modal')
    ) {
      await handleTempChannelInteraction(interaction);
      return;
    }
    if (!interaction.isButton()) return;

    const button = interaction as ButtonInteraction;

    if (button.customId.startsWith('marry_accept_') || button.customId.startsWith('marry_decline_')) {
      await handleMarryButton(button);
      return;
    }
    if (button.customId.startsWith('wordle_guess_')) {
      await handleWordleInteraction(button);
      return;
    }
    if (button.customId.startsWith('chatdrop_claim_')) {
      await handleChatDropClaim(button);
      return;
    }
    if (button.customId.startsWith('tcc_')) {
      await handleControlInteraction(button);
      return;
    }
    if (button.customId.startsWith('tc_')) {
      await handleTempChannelInteraction(button);
      return;
    }
    if (button.customId.startsWith('thread_solve_')) {
      await handleThreadSolveButton(button);
      return;
    }
    if (button.customId === 'tot_a' || button.customId === 'tot_b') {
      await handleThisOrThatButton(button);
      return;
    }
    if (button.customId.startsWith('jg_kick_') || button.customId.startsWith('jg_ban_')) {
      await handleJoinGuardButton(button);
      return;
    }
    if (button.customId.startsWith('report_')) {
      await handleReportButton(button);
      return;
    }
    if (button.customId.startsWith('adv_')) {
      await handleAdventureButton(button);
      return;
    }

    if (button.customId === 'ticket_create' || button.customId.startsWith('ticket_create_')) {
      const settings: any = await GuildSettings.findOne({ guildId: button.guildId });
      if (settings?.tickets?.enabled && settings.tickets.askReason === true) await showTicketForm(button);
      else await handleTicketCreate(button, button.customId);
      return;
    }

    if (button.customId === 'ticket_close_confirm') {
      await handleTicketCloseConfirm(button);
      return;
    }
    if (button.customId === 'ticket_close_cancel') {
      await button.update({ content: 'Close cancelled.', components: [], embeds: [] });
      return;
    }

    if (button.customId === 'ticket_close' || button.customId.startsWith('ticket_close_')) {
      await handleTicketClose(button);
      return;
    }

    if (button.customId === 'ticket_transcript') {
      await handleTicketTranscript(button);
      return;
    }

    if (button.customId.startsWith('ticket_claim_')) {
      await handleTicketClaim(button);
      return;
    }

    if (button.customId.startsWith('ticket_priority_')) {
      await handleTicketPriority(button);
      return;
    }

    if (button.customId.startsWith('ticket_delete_')) {
      await handleTicketDelete(button);
      return;
    }

    if (button.customId.startsWith('ticket_reopen_')) {
      await handleTicketReopen(button);
      return;
    }

    if (button.customId.startsWith('verify_')) {
      await handleVerification(button);
      return;
    }

    if (button.customId.startsWith('rr_')) {
      await handleReactionRole(button);
      return;
    }

    if (button.customId.startsWith('role_')) {
      await handleRoleMenuButton(button);
      return;
    }

    if (button.customId.startsWith('suggest_upvote_') || button.customId.startsWith('suggest_downvote_')) {
      await handleSuggestionVote(button);
      return;
    }

    if (button.customId === 'giveaway_enter') {
      // Slow DB/member fetch must not blow the 3s window: ack first, answer with editReply.
      await button.deferReply({ flags: MessageFlags.Ephemeral });
      await withRecordLock(`giveaway:${button.message.id}`, async () => {
        const giveaway = await Giveaway.findOne({
          messageId: button.message.id,
          ended: false
        });

        if (!giveaway) {
          await button.editReply({
            embeds: [EmbedHelper.error('Error', 'This giveaway has ended or no longer exists.')]
          });
          return;
        }

        if (giveaway.participants.includes(button.user.id)) {
          await button.editReply({
            embeds: [EmbedHelper.info('Already Entered', 'You are already in this giveaway!')]
          });
          return;
        }

        if (giveaway.requiredRole) {
          const member = await button.guild!.members.fetch(button.user.id);
          if (!member.roles.cache.has(giveaway.requiredRole)) {
            await button.editReply({
              embeds: [
                EmbedHelper.error(
                  'Role Required',
                  `You need the <@&${giveaway.requiredRole}> role to enter this giveaway.`
                )
              ]
            });
            return;
          }
        }

        giveaway.participants.push(button.user.id);
        await giveaway.save();

        await button.editReply({
          embeds: [
            EmbedHelper.success(
              '🎉 Entered!',
              `You have entered the giveaway for **${giveaway.prize}**!\n\n` +
                `Total entries: ${giveaway.participants.length}`
            )
          ]
        });
      });
    }

    if (button.customId === 'mm_join' || button.customId === 'mm_leave') {
      await withRecordLock(`matchmaking:${button.guildId}`, async () => {
        const { MatchmakingQueue } = await import('../../utils/models.js');
        const queue = await MatchmakingQueue.findOne({
          channelId: button.channelId,
          status: 'open'
        });

        if (!queue) {
          await button.reply({
            content: 'This queue is no longer active.',
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (button.customId === 'mm_join') {
          if (queue.players.some((p: any) => p.odId === button.user.id)) {
            await button.reply({
              content: 'You are already in the queue.',
              flags: MessageFlags.Ephemeral
            });
            return;
          }

          const totalNeeded = queue.teamSize * (queue.teams || 2);
          if (queue.players.length >= totalNeeded) {
            await button.reply({
              content: 'Queue is full!',
              flags: MessageFlags.Ephemeral
            });
            return;
          }

          queue.players.push({ odId: button.user.id, joinedAt: new Date(), rank: 'unranked' });
          await queue.save();

          await button.reply({
            content: `✅ You joined the queue! (${queue.players.length}/${totalNeeded})`,
            flags: MessageFlags.Ephemeral
          });
        } else {
          const idx = queue.players.findIndex((p: any) => p.odId === button.user.id);
          if (idx === -1) {
            await button.reply({
              content: 'You are not in the queue.',
              flags: MessageFlags.Ephemeral
            });
            return;
          }

          queue.players.splice(idx, 1);
          await queue.save();

          await button.reply({
            content: '❌ You left the queue.',
            flags: MessageFlags.Ephemeral
          });
        }
      });
    }
  }
};

async function handleSuggestionVote(button: ButtonInteraction) {
  const guildId = button.guildId;
  const parts = button.customId.split('_');
  const value = parts[1] === 'upvote' ? 'up' : 'down';
  const id = parseInt(parts[2], 10);
  if (!guildId || !Number.isFinite(id)) return;

  const db = getDatabase();
  const outcome = await withRecordLock(`suggestion:${id}`, async () => {
    const suggestion: any = await db.findOne('suggestions', { id, guild_id: guildId });
    if (!suggestion) return { error: botText(guildId, 'suggestions.gone') };
    if (suggestion.status && suggestion.status !== 'pending') {
      return { error: botText(guildId, 'suggestions.closed') };
    }

    const where = { suggestion_id: id, user_id: button.user.id };
    const existing: any = await db.findOne('suggestion_votes', where);
    if (existing && existing.vote === value) {
      await db.delete('suggestion_votes', where);
    } else if (existing) {
      await db.update('suggestion_votes', { vote: value }, where);
    } else {
      await db.insert('suggestion_votes', { guild_id: guildId, ...where, vote: value });
    }

    const votes: any[] = await db.find('suggestion_votes', { suggestion_id: id });
    const upvotes = votes.filter((v) => v.vote === 'up').length;
    const downvotes = votes.filter((v) => v.vote === 'down').length;
    await db.update('suggestions', { upvotes, downvotes }, { id });
    return { upvotes, downvotes };
  });

  if ('error' in outcome) {
    await button.reply({ content: `❌ ${outcome.error}`, flags: MessageFlags.Ephemeral });
    return;
  }

  const base = button.message.embeds[0];
  if (!base) {
    await button.deferUpdate();
    return;
  }
  const embed = EmbedBuilder.from(base);
  const fields = (base.fields || []).map((f, index) =>
    index === 2
      ? { ...f, value: botText(guildId, 'suggestions.votes', { up: outcome.upvotes, down: outcome.downvotes }) }
      : f
  );
  embed.setFields(fields);
  await button.update({ embeds: [embed] });
}

const TICKET_REASON = 'ticket_reason:';
const openingTickets = new Set<string>();

async function showTicketForm(button: ButtonInteraction) {
  const input = new TextInputBuilder()
    .setCustomId('reason')
    .setLabel(botText(button.guildId, 'tickets.modalLabel'))
    .setStyle(TextInputStyle.Paragraph)
    .setRequired(true)
    .setMaxLength(1000);
  await button.showModal(
    new ModalBuilder()
      .setCustomId(TICKET_REASON + button.customId)
      .setTitle(botText(button.guildId, 'tickets.modalTitle'))
      .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(input))
  );
}

async function handleTicketCreate(
  button: ButtonInteraction | ModalSubmitInteraction,
  createId: string,
  reason?: string
) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  // A double click would pass the "already open" check twice and create two channels.
  const opening = `${button.guildId}:${button.user.id}`;
  if (openingTickets.has(opening)) {
    await button.deleteReply();
    return;
  }
  openingTickets.add(opening);

  try {
    const settings = await GuildSettings.findOne({ guildId: button.guildId });
    if (!settings?.tickets?.enabled) {
      await button.editReply({ content: botText(button.guildId, 'tickets.off') });
      return;
    }

    const catMatch = createId.match(/_cat(\d+)$/);
    const cats: any[] = Array.isArray(settings.tickets.categories) ? settings.tickets.categories : [];
    const cat: any = catMatch ? cats[parseInt(catMatch[1], 10)] : null;
    const ticketParent: string | undefined = (cat && cat.categoryId) || settings.tickets.categoryId || undefined;
    const ticketSupportRoles: string[] =
      cat && Array.isArray(cat.supportRoles) && cat.supportRoles.length
        ? cat.supportRoles
        : settings.tickets.supportRoles || [];
    const ticketWelcome: string =
      (cat && cat.welcomeMessage) ||
      settings.tickets.welcomeMessage ||
      botText(button.guildId, 'tickets.defaultWelcome');
    const ticketCatLabel: string | null = cat && cat.label ? cat.label : null;

    const openTickets = await Ticket.findOpenByUser(button.guildId!, button.user.id);

    const limitEnabled = settings.tickets?.limitEnabled !== false;
    const maxTickets = Math.max(0, Number(settings.tickets?.maxTicketsPerUser ?? 1));

    if (limitEnabled && maxTickets > 0 && openTickets.length >= maxTickets) {
      if (maxTickets === 1 && openTickets[0]?.channelId) {
        await button.editReply({
          content: botText(button.guildId, 'tickets.alreadyOpen', { channel: `<#${openTickets[0].channelId}>` })
        });
      } else {
        const list = openTickets.map((t: any) => `<#${t.channelId}>`).join(', ');
        await button.editReply({
          content: `❌ You have reached the maximum limit of **${maxTickets}** open ticket(s) (${list}).`
        });
      }
      return;
    }

    const ticketCount = await Ticket.nextNumber(button.guildId!);

    const channel = await button.guild!.channels.create({
      name: `ticket-${ticketCount.toString().padStart(4, '0')}`,
      type: ChannelType.GuildText,
      parent: ticketParent,
      permissionOverwrites: [
        {
          id: button.guild!.id,
          deny: [PermissionFlagsBits.ViewChannel]
        },
        {
          id: button.user.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles
          ]
        },
        {
          id: button.client.user!.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.EmbedLinks,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.ManageMessages
          ]
        },
        ...ticketSupportRoles.map((roleId: string) => ({
          id: roleId,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.SendMessages,
            PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.AttachFiles,
            PermissionFlagsBits.EmbedLinks
          ]
        }))
      ]
    });

    const priorityEnabled = settings.tickets?.priorityEnabled === true;

    try {
      await Ticket.create({
        guildId: button.guildId!,
        odId: button.user.id,
        channelId: channel.id,
        ticketNumber: ticketCount,
        status: 'open',
        ...(priorityEnabled ? { priority: 'medium' } : {}),
        createdAt: new Date()
      });
    } catch (error) {
      // An untracked ticket channel could never be closed or found again: do not leave it behind.
      await channel.delete('Ticket record could not be saved').catch(() => {});
      throw error;
    }

    const welcomeEmbed = new EmbedBuilder()
      .setTitle(ticketCatLabel ? `🎫 Ticket: ${ticketCatLabel}` : botText(button.guildId, 'tickets.embed.title'))
      .setDescription(ticketWelcome)
      .setColor(0x5865f2)
      .addFields(
        { name: botText(button.guildId, 'tickets.field.number'), value: `#${ticketCount}`, inline: true },
        { name: botText(button.guildId, 'tickets.field.openedBy'), value: `<@${button.user.id}>`, inline: true },
        {
          name: botText(button.guildId, 'tickets.field.status'),
          value: botText(button.guildId, 'tickets.field.open'),
          inline: true
        },
        ...(priorityEnabled ? [{ name: 'Priority', value: '🟡 Medium', inline: true }] : [])
      )
      .setFooter({ text: 'Vorqul DS BOT • Ticket System' })
      .setTimestamp();
    if (reason?.trim())
      welcomeEmbed.addFields({
        name: botText(button.guildId, 'tickets.field.reason'),
        value: reason.trim().slice(0, 1024)
      });

    const ticketButtons = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket_claim_${channel.id}`)
        .setLabel(botText(button.guildId, 'tickets.claim.button'))
        .setStyle(ButtonStyle.Primary),
      ...(priorityEnabled
        ? [
            new ButtonBuilder()
              .setCustomId(`ticket_priority_${channel.id}`)
              .setLabel('Priority: Medium')
              .setStyle(ButtonStyle.Secondary)
          ]
        : []),
      new ButtonBuilder()
        .setCustomId(`ticket_close_${channel.id}`)
        .setLabel(botText(button.guildId, 'tickets.close.button'))
        .setStyle(ButtonStyle.Danger)
    );

    await channel.send({
      content: `<@${button.user.id}> ${ticketSupportRoles.map((r: string) => `<@&${r}>`).join(' ')}`,
      embeds: [welcomeEmbed],
      components: [ticketButtons]
    });

    await button.editReply({
      content: botText(button.guildId, 'tickets.created', { channel: `<#${channel.id}>` })
    });
  } catch (error) {
    logger.error('Error creating ticket:', error);
    await button.editReply({ content: botText(button.guildId, 'tickets.createFailed') });
  } finally {
    openingTickets.delete(opening);
  }
}

const PRIORITY_CYCLE = ['low', 'medium', 'high', 'urgent'] as const;
const PRIORITY_META: Record<string, { label: string; badge: string }> = {
  low: { label: 'Low', badge: '🟢 Low' },
  medium: { label: 'Medium', badge: '🟡 Medium' },
  high: { label: 'High', badge: '🟠 High' },
  urgent: { label: 'Urgent', badge: '🔴 Urgent' }
};

async function handleTicketPriority(button: ButtonInteraction) {
  try {
    const channelId = button.customId.split('_')[2] || button.channelId;
    const settings: any = await GuildSettings.findOne({ guildId: button.guildId });
    if (settings?.tickets?.priorityEnabled !== true) {
      await button.reply({
        content: 'ℹ️ Ticket priority is disabled in dashboard settings.',
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const staffMember = await button.guild!.members.fetch(button.user.id).catch(() => null);
    if (!isTicketStaff(staffMember, settings)) {
      await button.reply({
        content: '❌ Only support staff can change ticket priority.',
        flags: MessageFlags.Ephemeral
      });
      return;
    }

    const ticket: any = await Ticket.findOne({ channelId });
    if (!ticket) {
      await button.reply({ content: '❌ Ticket not found.', flags: MessageFlags.Ephemeral });
      return;
    }

    const current = PRIORITY_CYCLE.includes(ticket.priority) ? ticket.priority : 'medium';
    const next = PRIORITY_CYCLE[(PRIORITY_CYCLE.indexOf(current) + 1) % PRIORITY_CYCLE.length];
    const meta = PRIORITY_META[next];

    ticket.priority = next;
    await ticket.save();

    const oldEmbed = button.message.embeds[0];
    const updatedEmbed = oldEmbed ? EmbedBuilder.from(oldEmbed) : new EmbedBuilder().setTitle('🎫 Ticket');
    const fields = [...(updatedEmbed.data.fields || [])];
    const pIdx = fields.findIndex((f) => f.name === 'Priority');
    if (pIdx >= 0) fields[pIdx] = { ...fields[pIdx], value: meta.badge };
    else fields.push({ name: 'Priority', value: meta.badge, inline: true });
    updatedEmbed.setFields(fields);

    const rows = button.message.components.map((row: any) => {
      const rebuilt = new ActionRowBuilder<ButtonBuilder>();
      for (const comp of row.components || []) {
        const b = ButtonBuilder.from(comp);
        if (comp.customId === button.customId) {
          b.setLabel(`Priority: ${meta.label}`);
        }
        rebuilt.addComponents(b);
      }
      return rebuilt;
    });

    await button.update({ embeds: [updatedEmbed], components: rows });
  } catch (error) {
    logger.error('Error updating ticket priority:', error);
    if (!button.replied && !button.deferred) {
      await button.reply({ content: '❌ Failed to update priority.', flags: MessageFlags.Ephemeral }).catch(() => null);
    }
  }
}

async function handleTicketClose(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const parts = button.customId.split('_');
    const channelId = parts.length >= 3 ? parts[2] : button.channelId;

    const ticket = await Ticket.findOne({ channelId });

    if (!ticket) {
      const channel = button.channel as TextChannel;
      if (channel.name.startsWith('ticket-')) {
        const settings = await GuildSettings.findOne({ guildId: button.guildId });

        const staffMember = await button.guild!.members.fetch(button.user.id).catch(() => null);
        if (!isTicketStaff(staffMember, settings)) {
          await button.editReply({ content: '❌ Only support staff can close this ticket.' });
          return;
        }

        if (settings?.tickets?.closeConfirmation) {
          const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
              .setCustomId('ticket_close_confirm')
              .setLabel('Confirm close')
              .setStyle(ButtonStyle.Danger),
            new ButtonBuilder().setCustomId('ticket_close_cancel').setLabel('Cancel').setStyle(ButtonStyle.Secondary)
          );
          await button.editReply({ content: botText(button.guildId, 'tickets.closeQuestion'), components: [row] });
          return;
        }

        await button.editReply({ content: '🔒 The ticket will close in 5 seconds...' });
        setTimeout(async () => {
          try {
            await channel.delete();
          } catch (error) {
            reportError('buttonInteraction:closeTicket', error, { channelId: channel.id });
          }
        }, 5000);
        return;
      }
      await button.editReply({ content: '❌ Ticket not found.' });
      return;
    }

    const closeSettings = await GuildSettings.findOne({ guildId: button.guildId });
    const closer = await button.guild!.members.fetch(button.user.id).catch(() => null);
    if (!canUseTicket(closer, closeSettings, ticket.odId)) {
      await button.editReply({ content: botText(button.guildId, 'tickets.closeStaffOnly') });
      return;
    }

    const closedNow = await withRecordLock(`ticket-close:${channelId}`, async () => {
      const fresh = await Ticket.findOne({ channelId });
      if (!fresh || fresh.status === 'closed') return false;
      fresh.status = 'closed';
      fresh.closedAt = new Date();
      fresh.closedBy = button.user.id;
      await fresh.save();
      return true;
    });

    if (!closedNow) {
      await button.editReply({ content: '❌ The ticket is already closed.' });
      return;
    }

    const channel = button.channel as TextChannel;
    // The owner may have left the server: the overwrite then fails, but the ticket must still finish closing.
    await channel.permissionOverwrites.edit(ticket.odId, {
      SendMessages: false
    }).catch((error) => logger.debug('ticket close: owner overwrite failed', error));

    const saved = closeSettings?.tickets?.transcriptChannel
      ? await postTicketTranscript(button.guild!, channel, closeSettings, button.user.tag, button.user.id)
      : null;
    await dmTicketTranscript(button.guild!, channel, closeSettings, ticket.odId, button.user.tag);

    const closeEmbed = new EmbedBuilder()
      .setTitle(botText(button.guildId, 'tickets.closedTitle'))
      .setDescription(botText(button.guildId, 'tickets.closedBy', { user: `<@${button.user.id}>` }))
      .setColor(0xed4245)
      .setTimestamp();

    const closeButtons = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`ticket_reopen_${channel.id}`)
        .setLabel(botText(button.guildId, 'tickets.reopen.button'))
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`ticket_delete_${channel.id}`)
        .setLabel(botText(button.guildId, 'tickets.delete.button'))
        .setStyle(ButtonStyle.Danger)
    );

    await channel.send({ embeds: [closeEmbed], components: [closeButtons] });
    await button.editReply({
      content: `${botText(button.guildId, 'tickets.closed')}${saved && !saved.ok ? `\n⚠️ Transcript not saved: ${saved.reason}` : ''}`
    });
  } catch (error) {
    logger.error('Error closing ticket:', error);
    await button.editReply({ content: '❌ An error occurred.' });
  }
}

async function handleTicketClaim(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const channelId = button.customId.split('_')[2];
    const ticket = await Ticket.findOne({ channelId });

    if (!ticket) {
      await button.editReply({ content: '❌ Ticket not found.' });
      return;
    }

    const member = await button.guild!.members.fetch(button.user.id);
    const settings = await GuildSettings.findOne({ guildId: button.guildId });
    if (!isTicketStaff(member, settings)) {
      await button.editReply({ content: botText(button.guildId, 'tickets.claimStaffOnly') });
      return;
    }

    const claimed = await withRecordLock(`ticket-claim:${channelId}`, async () => {
      const fresh = await Ticket.findOne({ channelId });
      if (!fresh || fresh.claimedBy) return fresh?.claimedBy || null;
      fresh.claimedBy = button.user.id;
      fresh.status = 'claimed';
      await fresh.save();
      return null;
    });

    if (claimed) {
      await button.editReply({ content: `❌ Ticket already claimed by <@${claimed}>.` });
      return;
    }

    const claimEmbed = new EmbedBuilder()
      .setTitle(botText(button.guildId, 'tickets.claimedTitle'))
      .setDescription(botText(button.guildId, 'tickets.claimedBy', { user: `<@${button.user.id}>` }))
      .setColor(0x57f287)
      .setTimestamp();

    await (button.channel as TextChannel).send({ embeds: [claimEmbed] });
    await button.editReply({ content: botText(button.guildId, 'tickets.claimed') });
  } catch (error) {
    logger.error('Error claiming ticket:', error);
    await button.editReply({ content: '❌ An error occurred.' });
  }
}

async function handleTicketDelete(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const channelId = button.customId.split('_')[2];
    const ticket = await Ticket.findOne({ channelId });

    if (!ticket) {
      await button.editReply({ content: '❌ Ticket not found.' });
      return;
    }

    const member = await button.guild!.members.fetch(button.user.id);
    const settings = await GuildSettings.findOne({ guildId: button.guildId });
    if (!isTicketStaff(member, settings)) {
      await button.editReply({ content: '❌ You do not have permission to delete the ticket.' });
      return;
    }

    const saved =
      ticket.status !== 'closed' && settings?.tickets?.transcriptChannel
        ? await postTicketTranscript(
            button.guild!,
            button.channel as TextChannel,
            settings,
            button.user.tag,
            button.user.id
          )
        : null;

    if (ticket.status !== 'closed')
      await dmTicketTranscript(button.guild!, button.channel as TextChannel, settings, ticket.odId, button.user.tag);

    await button.editReply({
      content: `🗑️ The ticket will be deleted in 5 seconds...${saved && !saved.ok ? `\n⚠️ Transcript not saved: ${saved.reason}` : ''}`
    });

    setTimeout(async () => {
      try {
        await button.channel?.delete();
        await Ticket.deleteOne({ channelId });
      } catch (e) {
        logger.error('Error deleting ticket channel:', e);
      }
    }, 5000);
  } catch (error) {
    logger.error('Error deleting ticket:', error);
    await button.editReply({ content: '❌ An error occurred.' });
  }
}

async function handleTicketReopen(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const channelId = button.customId.split('_')[2];
    const ticket = await Ticket.findOne({ channelId });

    if (!ticket) {
      await button.editReply({ content: '❌ Ticket not found.' });
      return;
    }

    const member = await button.guild!.members.fetch(button.user.id);
    const settings = await GuildSettings.findOne({ guildId: button.guildId });
    if (!isTicketStaff(member, settings)) {
      await button.editReply({ content: '❌ Only support staff can reopen tickets.' });
      return;
    }

    ticket.status = 'open';
    ticket.closedAt = undefined;
    ticket.closedBy = undefined;
    await ticket.save();

    const channel = button.channel as TextChannel;
    await channel.permissionOverwrites.edit(ticket.odId, {
      SendMessages: true
    }).catch((error) => logger.debug('ticket reopen: owner overwrite failed', error));

    const reopenEmbed = new EmbedBuilder()
      .setTitle('🔓 Ticket reopened')
      .setDescription(`Ticket reopened by <@${button.user.id}>`)
      .setColor(0x57f287)
      .setTimestamp();

    await channel.send({ embeds: [reopenEmbed] });
    await button.editReply({ content: '✅ The ticket has been reopened.' });
  } catch (error) {
    logger.error('Error reopening ticket:', error);
    await button.editReply({ content: '❌ An error occurred.' });
  }
}

async function handleTicketTranscript(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const channel = button.channel as TextChannel;

    if (!channel.name.startsWith('ticket-')) {
      await button.editReply({ content: '❌ This is not a ticket channel.' });
      return;
    }

    const settings = await GuildSettings.findOne({ guildId: button.guildId });
    const record = await Ticket.findOne({ channelId: channel.id });
    const member = await button.guild!.members.fetch(button.user.id).catch(() => null);
    if (!canUseTicket(member, settings, record?.odId)) {
      await button.editReply({ content: '❌ Only the ticket owner or support staff can create a transcript.' });
      return;
    }

    const transcript = await buildTicketTranscript(channel, button.user.tag, false);
    await button.editReply({
      content: `📝 Ticket transcript (${transcript.count} messages):`,
      files: [{ attachment: Buffer.from(transcript.text, 'utf-8'), name: transcript.name }]
    });
  } catch (error) {
    logger.error('Error creating transcript:', error);
    await button.editReply({ content: '❌ An error occurred while creating the transcript.' });
  }
}

async function handleTicketCloseConfirm(button: ButtonInteraction) {
  try {
    const channel = button.channel as TextChannel;

    if (!channel.name.startsWith('ticket-')) {
      await button.update({ content: '❌ This is not a ticket channel.', components: [] });
      return;
    }

    const ticket = await Ticket.findOne({ channelId: channel.id });
    const settings = await GuildSettings.findOne({ guildId: button.guildId });

    const member = await button.guild!.members.fetch(button.user.id).catch(() => null);
    if (!canUseTicket(member, settings, ticket?.odId)) {
      await button.reply({ content: botText(button.guildId, 'tickets.closeStaffOnly'), flags: MessageFlags.Ephemeral });
      return;
    }

    const saved = settings?.tickets?.transcriptChannel
      ? await postTicketTranscript(button.guild!, channel, settings, button.user.tag, button.user.id)
      : null;

    await button.update({
      content: `🔒 The ticket will close in 5 seconds...${saved && !saved.ok ? `\n⚠️ Transcript not saved: ${saved.reason}` : ''}`,
      components: []
    });

    if (ticket && ticket.status !== 'closed')
      await dmTicketTranscript(button.guild!, channel, settings, ticket.odId, button.user.tag);

    if (ticket) {
      ticket.status = 'closed';
      ticket.closedAt = new Date();
      ticket.closedBy = button.user.id;
      await ticket.save();
    }

    setTimeout(async () => {
      try {
        await channel.delete();
        if (ticket) {
          await Ticket.deleteOne({ channelId: channel.id });
        }
      } catch (e) {
        logger.error('Error deleting ticket channel:', e);
      }
    }, 5000);
  } catch (error) {
    logger.error('Error confirming ticket close:', error);
    await button.update({ content: '❌ An error occurred.', components: [] });
  }
}

async function handleVerification(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const settings = await GuildSettings.findOne({ guildId: button.guildId });
    if (!settings?.verification?.enabled || !settings.verification.roleId) {
      await button.editReply({ content: '❌ Verification is not set up.' });
      return;
    }

    const member = await button.guild!.members.fetch(button.user.id);

    if (member.roles.cache.has(settings.verification.roleId)) {
      await button.editReply({ content: '✅ You are already verified!' });
      return;
    }

    await addSafeRole(member, settings.verification.roleId);
    await button.editReply({ content: '✅ You have been successfully verified!' });
  } catch (error) {
    logger.error('Error verifying:', error);
    await button.editReply({ content: '❌ An error occurred during verification.' });
  }
}

async function handleRoleMenuButton(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const roleId = button.customId.slice('role_'.length);
    if (!/^\d+$/.test(roleId)) {
      await button.editReply({ content: '❌ Invalid button.' });
      return;
    }

    const member = await button.guild!.members.fetch(button.user.id);
    const role = button.guild!.roles.cache.get(roleId);

    if (!role) {
      await button.editReply({ content: '❌ This role no longer exists.' });
      return;
    }

    const me = button.guild!.members.me;
    if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await button.editReply({ content: '❌ I am missing the **Manage Roles** permission.' });
      return;
    }
    if (role.position >= me.roles.highest.position) {
      await button.editReply({
        content: `❌ I cannot assign **${role.name}** - my own role must be placed **above** it in Server Settings → Roles.`
      });
      return;
    }

    if (member.roles.cache.has(roleId)) {
      await member.roles.remove(roleId);
      await button.editReply({ content: `✅ Role **${role.name}** removed!` });
    } else {
      const dangerous = getDangerousRolePermissions(role.permissions);
      if (dangerous.length > 0) {
        logger.warn(
          `[handleRoleMenuButton] Refusing to grant ${role.name} (${role.id}) - role has sensitive permissions.`
        );
        await button.editReply({
          content: `❌ **${role.name}** has sensitive permissions and can no longer be self-assigned. Ask an admin to update this role menu.`
        });
        return;
      }
      await member.roles.add(roleId);
      await button.editReply({ content: `✅ Role **${role.name}** added!` });
    }
  } catch (error: any) {
    logger.error('Error handling role menu button:', error);
    if (error?.code === 50013) {
      await button.editReply({
        content:
          '❌ I could not change the role - make sure my role is **above** it in the role list and I have **Manage Roles**.'
      });
    } else {
      await button.editReply({ content: '❌ An error occurred while changing the role.' });
    }
  }
}

async function handleReactionRole(button: ButtonInteraction) {
  await button.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const parts = button.customId.split('_');
    if (parts.length < 3) {
      await button.editReply({ content: '❌ Invalid button.' });
      return;
    }

    const roleId = parts[2];
    const singleChoice = parts[3] === 's';
    const member = await button.guild!.members.fetch(button.user.id);
    const role = button.guild!.roles.cache.get(roleId);

    if (!role) {
      await button.editReply({ content: '❌ This role no longer exists.' });
      return;
    }

    const me = button.guild!.members.me;
    if (!me?.permissions.has(PermissionFlagsBits.ManageRoles)) {
      await button.editReply({ content: '❌ I am missing the **Manage Roles** permission.' });
      return;
    }
    if (role.position >= me.roles.highest.position) {
      await button.editReply({
        content: `❌ I cannot assign **${role.name}** - my own role must be placed **above** it in Server Settings → Roles.`
      });
      return;
    }

    if (member.roles.cache.has(roleId)) {
      await member.roles.remove(roleId);
      await button.editReply({ content: `✅ Role **${role.name}** removed!` });
    } else {
      const dangerous = getDangerousRolePermissions(role.permissions);
      if (dangerous.length > 0) {
        logger.warn(
          `[handleReactionRole] Refusing to grant ${role.name} (${role.id}) - role has sensitive permissions.`
        );
        await button.editReply({
          content: `❌ **${role.name}** has sensitive permissions and can no longer be self-assigned. Ask an admin to update this reaction role.`
        });
        return;
      }

      const removedNames: string[] = [];

      // Add the new role first: if it fails, the member keeps the role they already had.
      await member.roles.add(roleId);

      if (singleChoice) {
        const panelRoleIds = new Set<string>();
        for (const row of button.message.components) {
          for (const comp of (row as any).components || []) {
            const cid: string | undefined = comp?.customId ?? comp?.custom_id;
            if (cid && cid.startsWith('rr_')) {
              const p = cid.split('_');
              if (p.length >= 3 && p[2] !== roleId) panelRoleIds.add(p[2]);
            }
          }
        }

        for (const otherId of panelRoleIds) {
          if (!member.roles.cache.has(otherId)) continue;
          const otherRole = button.guild!.roles.cache.get(otherId);
          if (otherRole && otherRole.position >= me.roles.highest.position) continue;
          try {
            await member.roles.remove(otherId);
            if (otherRole) removedNames.push(otherRole.name);
          } catch (error) {
            reportError('reactionRole:singleRemove', error, { roleId: otherId, userId: member.id });
          }
        }
      }

      if (removedNames.length > 0) {
        await button.editReply({
          content: `✅ Role **${role.name}** added! (removed: ${removedNames.map((n) => `**${n}**`).join(', ')})`
        });
      } else {
        await button.editReply({ content: `✅ Role **${role.name}** added!` });
      }
    }
  } catch (error: any) {
    logger.error('Error handling reaction role:', error);
    if (error?.code === 50013) {
      await button.editReply({
        content:
          '❌ I could not change the role - make sure my role is **above** it in the role list and I have **Manage Roles**.'
      });
    } else {
      await button.editReply({ content: '❌ An error occurred while changing the role.' });
    }
  }
}

export default event;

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

import { withLock } from '../../../utils/moderation.js';
import {
  SlashCommandBuilder,
  ChatInputCommandInteraction,
  PermissionFlagsBits,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  TextChannel,
  MessageFlags
} from 'discord.js';
import { EmbedHelper } from '../../../utils/embedHelper.js';
import { GuildSettings, Ticket } from '../../../utils/models.js';
import config from '../../../config/config.json' with { type: 'json' };
import type { Command } from '../../types.js';
import { suppress } from '../../../utils/suppress.js';
import { buildTicketTranscript, dmTicketTranscript, postTicketTranscript, supportRoleIds } from '../../modules/ticketTranscript.js';

function isTicketStaff(interaction: ChatInputCommandInteraction, settings: any): boolean {
  const roles: string[] = supportRoleIds(settings);
  const memberRoles = (interaction.member as any)?.roles?.cache;
  return !!interaction.memberPermissions?.has(PermissionFlagsBits.ManageChannels)
    || roles.some((id) => memberRoles?.has?.(id));
}

const command: Command = {
  data: new SlashCommandBuilder()
    .setName('ticket')
    .setDescription('Ticket support system')
    .addSubcommand(sub =>
      sub.setName('create').setDescription('Create a new support ticket')
    )
    .addSubcommand(sub =>
      sub.setName('close').setDescription('Close the current ticket')
    )
    .addSubcommand(sub =>
      sub
        .setName('add')
        .setDescription('Add a user to the ticket')
        .addUserOption(opt =>
          opt.setName('user').setDescription('User to add').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('remove')
        .setDescription('Remove a user from the ticket')
        .addUserOption(opt =>
          opt.setName('user').setDescription('User to remove').setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub
        .setName('setup')
        .setDescription('Setup ticket panel (Admin)')
        .addChannelOption(opt =>
          opt.setName('channel').setDescription('Channel for ticket panel').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement).setRequired(true)
        )
    )
    .addSubcommand(sub =>
      sub.setName('transcript').setDescription('Generate ticket transcript')
    ),

  category: 'utility',
  guildOnly: true,

  execute: async (interaction: ChatInputCommandInteraction) => {
    const subcommand = interaction.options.getSubcommand();
    const guildId = interaction.guildId!;
    const guild = interaction.guild!;

    const settings = await GuildSettings.findOne({ guildId });

    switch (subcommand) {
      case 'create': {
        if (!settings?.tickets?.enabled) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Disabled', 'Ticket system is not enabled on this server.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        // One create at a time per user: two quick clicks must not open two tickets.
        const created = await withLock(`ticket-create:${guildId}:${interaction.user.id}`, async () => {
        const existingTicket = await Ticket.findOne({
          guildId,
          odId: interaction.user.id,
          status: { $in: ['open', 'claimed'] }
        });

        if (existingTicket) {
          await interaction.editReply({
            embeds: [EmbedHelper.error('Exists', `You already have an open ticket: <#${existingTicket.channelId || existingTicket.channel_id}>`)]
          });
          return false;
        }

        const ticketChannel = await guild.channels.create({
          name: `ticket-${interaction.user.username}`,
          type: ChannelType.GuildText,
          parent: settings.tickets.categoryId || undefined,
          permissionOverwrites: [
            {
              id: guild.id,
              deny: ['ViewChannel']
            },
            {
              id: interaction.user.id,
              allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'AttachFiles']
            },
            {
              id: interaction.client.user!.id,
              allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'EmbedLinks', 'AttachFiles', 'ManageChannels', 'ManageMessages']
            },

            ...((settings.tickets.supportRoles || []).map((roleId: string) => ({
              id: roleId,
              allow: ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'AttachFiles', 'EmbedLinks', 'ManageMessages'] as any
            })))
          ]
        });

        const ticketNumber = await Ticket.nextNumber(guildId);
        await Ticket.create({
          guildId,
          odId: interaction.user.id,
          channelId: ticketChannel.id,
          ticketNumber,
          status: 'open',
          createdAt: new Date()
        });

        const welcomeEmbed = new EmbedBuilder()
          .setTitle('🎫 Support Ticket')
          .setDescription(
            settings.tickets.welcomeMessage ||
            'Welcome to your ticket! Describe your problem and we will get back to you soon.'
          )
          .setColor(config.bot.embedColor as `#${string}`)
          .addFields(
            { name: 'Opened by', value: `${interaction.user}`, inline: true },
            { name: 'Created', value: `<t:${Math.floor(Date.now() / 1000)}:R>`, inline: true }
          )
          .setTimestamp();

        const closeRow = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId('ticket_close')
            .setLabel('Close ticket')
            .setEmoji('🔒')
            .setStyle(ButtonStyle.Danger),
          new ButtonBuilder()
            .setCustomId('ticket_transcript')
            .setLabel('Transcript')
            .setEmoji('📝')
            .setStyle(ButtonStyle.Secondary)
        );

        await ticketChannel.send({
          content: `${interaction.user} ${settings.tickets.supportRoles?.map((r: string) => `<@&${r}>`).join(' ') || ''}`,
          embeds: [welcomeEmbed],
          components: [closeRow]
        });

        await interaction.editReply({
          embeds: [EmbedHelper.success('Ticket Created', `Your ticket has been created: ${ticketChannel}`)]
        });
        return true;
        });
        void created;
        break;
      }

      case 'close': {
        const channel = interaction.channel as TextChannel;

        if (!channel.name.startsWith('ticket-')) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const record = await Ticket.findOne({ guildId: interaction.guildId!, channelId: channel.id });
        // The name alone proves nothing: only a channel the bot tracked as a ticket may be closed (and deleted).
        if (!record) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }
        if (interaction.user.id !== record.odId && !isTicketStaff(interaction, settings)) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Only the ticket owner or support staff can close this ticket.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (settings?.tickets?.closeConfirmation) {
          const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder()
              .setCustomId('ticket_close_confirm')
              .setLabel('Confirm close')
              .setStyle(ButtonStyle.Danger),
            new ButtonBuilder()
              .setCustomId('ticket_close_cancel')
              .setLabel('Cancel')
              .setStyle(ButtonStyle.Secondary)
          );

          await interaction.reply({
            embeds: [EmbedHelper.warning('Confirm', 'Are you sure you want to close this ticket?')],
            components: [row]
          });
        } else {
          await closeTicket(interaction, channel, settings);
        }
        break;
      }

      case 'add': {
        const channel = interaction.channel as TextChannel;
        const user = interaction.options.getUser('user', true);

        if (!channel.name.startsWith('ticket-')) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (!(await Ticket.findOne({ guildId, channelId: channel.id }))) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (!isTicketStaff(interaction, settings)) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Only support staff can add people to a ticket.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        await channel.permissionOverwrites.edit(user.id, {
          ViewChannel: true,
          SendMessages: true,
          ReadMessageHistory: true
        });

        await interaction.reply({
          embeds: [EmbedHelper.success('Added', `${user} has been added to this ticket.`)]
        });
        break;
      }

      case 'remove': {
        const channel = interaction.channel as TextChannel;
        const user = interaction.options.getUser('user', true);

        if (!channel.name.startsWith('ticket-')) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (!(await Ticket.findOne({ guildId, channelId: channel.id }))) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        if (!isTicketStaff(interaction, settings)) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Only support staff can remove people from a ticket.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        await channel.permissionOverwrites.delete(user.id);

        await interaction.reply({
          embeds: [EmbedHelper.success('Removed', `${user} has been removed from this ticket.`)]
        });
        break;
      }

      case 'setup': {
        if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
          await interaction.reply({
            content: 'You need Administrator permission.',
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const channel = interaction.options.getChannel('channel', true) as TextChannel;

        const embed = new EmbedBuilder()
          .setTitle('🎫 Support Tickets')
          .setDescription(
            'Need help? Click the button below to create a ticket.\n\n' +
            '**Rules:**\n' +
            '• Be patient - we will reply as soon as possible\n' +
            '• Describe your problem in detail\n' +
            '• Do not create multiple tickets for the same issue'
          )
          .setColor(config.bot.embedColor as `#${string}`)
          .setFooter({ text: 'Vorqul DS BOT Ticket System' });

        const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder()
            .setCustomId('ticket_create')
            .setLabel('Create a ticket')
            .setEmoji('🎫')
            .setStyle(ButtonStyle.Primary)
        );

        await channel.send({ embeds: [embed], components: [row] });

        await interaction.reply({
          embeds: [EmbedHelper.success('Setup Complete', `Ticket panel has been created in ${channel}`)],
          flags: MessageFlags.Ephemeral
        });
        break;
      }

      case 'transcript': {
        const channel = interaction.channel as TextChannel;

        if (!channel.name.startsWith('ticket-')) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        const owner = await Ticket.findOne({ guildId: interaction.guildId!, channelId: channel.id });
        if (!owner) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'This is not a ticket channel.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }
        if (interaction.user.id !== owner.odId && !isTicketStaff(interaction, settings)) {
          await interaction.reply({
            embeds: [EmbedHelper.error('Error', 'Only the ticket owner or support staff can create a transcript.')],
            flags: MessageFlags.Ephemeral
          });
          return;
        }

        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const transcript = await buildTicketTranscript(channel, interaction.user.tag, false);
        await interaction.editReply({
          content: `📝 Ticket transcript (${transcript.count} messages):`,
          files: [{ attachment: Buffer.from(transcript.text, 'utf-8'), name: transcript.name }]
        });
        break;
      }
    }
  }
};

async function closeTicket(interaction: ChatInputCommandInteraction, channel: TextChannel, settings: any) {
  await interaction.reply({
    embeds: [EmbedHelper.info('Closing', 'This ticket will be closed in 5 seconds...')]
  });

  const record = await Ticket.findOne({ guildId: interaction.guildId!, channelId: channel.id });
  const wasOpen = !!record && record.status !== 'closed';
  if (record) {
    record.status = 'closed';
    record.closedBy = interaction.user.id;
    record.closedAt = new Date();
    await record.save().catch(() => {});
  }

  if (wasOpen) await dmTicketTranscript(interaction.guild!, channel, settings, record.odId, interaction.user.tag);

  if (settings?.tickets?.transcriptChannel) {
    const saved = await postTicketTranscript(interaction.guild!, channel, settings, interaction.user.tag, interaction.user.id);
    if (!saved.ok) {
      await interaction.followUp({ content: `⚠️ Transcript not saved: ${saved.reason}`, flags: MessageFlags.Ephemeral }).catch(suppress('ticket'));
    }
  }

  setTimeout(async () => {
    await channel.delete().catch(suppress('ticket'));
  }, 5000);
}

export default command;

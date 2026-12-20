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
import type { BotTextKey } from '../../shared/botTexts.js';
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  Guild,
  MessageFlags,
  ModalBuilder,
  PermissionFlagsBits,
  RepliableInteraction,
  StringSelectMenuBuilder,
  TextChannel,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import config from '../../config/config.json' with { type: 'json' };
import { GuildSettings, Order } from '../../utils/models.js';
import { logger } from '../../utils/logger.js';
import { suppress } from '../../utils/suppress.js';
import { isModuleEnabled } from '../../shared/settingsSchema.js';
import {
  ORDER_FORM_KEYS,
  ORDER_PANEL,
  ORDER_STATUSES,
  type OrderFormKey,
  SETTABLE_STATUSES,
  acceptPrice,
  claim,
  close,
  markPaid,
  setPrice,
  orderChannelName,
  resolveOrderForm,
  resolveOrderReview,
  review,
  setStatus,
  stars,
  unclaim,
  type Order as OrderData,
  type OrderResult,
} from '../../shared/orders.js';
import { publicTranscriptLink } from './publicTranscript.js';

export type OrderRow = OrderData & { id: number };

export interface OrderConfig {
  enabled: boolean;
  staffRoleIds: string[];
  categoryId: string;
  logChannelId: string;
  reviewChannelId: string;
  deleteAfterSeconds: number;
  transcriptLimit: number;
  blacklist: { userId: string; reason: string; by: string; at: string }[];
  form: ReturnType<typeof resolveOrderForm>;
  review: ReturnType<typeof resolveOrderReview>;
  buttonLabel: string;
  payments: boolean;
}

export function orderConfig(settings: any): OrderConfig {
  const raw = settings?.orders || {};
  const int = (value: unknown, fallback: number, min: number, max: number) =>
    Number.isFinite(Number(value ?? NaN)) ? Math.min(max, Math.max(min, Math.floor(Number(value)))) : fallback;
  return {
    enabled: raw.enabled === true && isModuleEnabled(settings, 'orders', true),
    staffRoleIds: [...new Set<string>([
      ...(Array.isArray(raw.staffRoleIds) ? raw.staffRoleIds : []),
      ...(raw.staffRoleId ? [raw.staffRoleId] : []),
    ].map(String).filter(Boolean))].slice(0, 10),
    categoryId: String(raw.categoryId || ''),
    logChannelId: String(raw.logChannelId || ''),
    reviewChannelId: String(raw.reviewChannelId || ''),
    deleteAfterSeconds: int(raw.deleteAfterSeconds, 15, 0, 3600),
    transcriptLimit: int(raw.transcriptLimit, 500, 100, 1000),
    blacklist: Array.isArray(raw.blacklist) ? raw.blacklist : [],
    form: resolveOrderForm(raw.form),
    review: resolveOrderReview(raw.review),
    buttonLabel: String(raw.buttonLabel || '').trim().slice(0, 80),
    payments: raw.payments === true,
  };
}

export async function loadOrderConfig(guildId: string) {
  const settings = await GuildSettings.findOne({ guildId });
  return { settings, cfg: orderConfig(settings) };
}

export const isReady = (cfg: OrderConfig) => cfg.enabled && cfg.staffRoleIds.length > 0 && !!cfg.logChannelId;
export const notReady = (guildId: string) => botText(guildId, 'orders.notReady');
const statusText = (guildId: string, status: string) => botText(guildId, `orders.status.${status}` as BotTextKey);

export function isManager(interaction: RepliableInteraction): boolean {
  return !!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild);
}

export function isStaff(interaction: RepliableInteraction, cfg: OrderConfig): boolean {
  if (isManager(interaction)) return true;
  const roles: any = interaction.member?.roles;
  return cfg.staffRoleIds.some((id) => !!(roles?.cache?.has(id) ?? roles?.includes?.(id)));
}

export function say(interaction: RepliableInteraction, content: string) {
  const payload = { content, allowedMentions: { parse: [] } };
  if (interaction.deferred) return interaction.editReply(payload);
  if (interaction.replied) return interaction.followUp({ ...payload, flags: MessageFlags.Ephemeral });
  return interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
}

const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, work: () => Promise<T>): Promise<T> {
  const next = (locks.get(key) || Promise.resolve()).catch(() => {}).then(work);
  locks.set(key, next);
  const release = () => { if (locks.get(key) === next) locks.delete(key); };
  next.then(release, release);
  return next;
}

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text) || 'Not specified';

export function orderEmbed(order: OrderData, guildId: string): EmbedBuilder {
  const label = (key: BotTextKey) => botText(guildId, key);
  const status = ORDER_STATUSES[order.status] || ORDER_STATUSES.pending;
  const embed = new EmbedBuilder()
    .setColor(config.bot.embedColor as `#${string}`)
    .setTitle(botText(guildId, 'orders.embed.title', { number: order.number, status: `${status.emoji} ${statusText(guildId, order.status)}` }))
    .addFields(
      { name: label('orders.field.customer'), value: `<@${order.customer_id}>`, inline: true },
      { name: label('orders.field.staff'), value: order.claimed_by ? `<@${order.claimed_by}>` : label('orders.field.unclaimed'), inline: true },
      { name: label('orders.field.budget'), value: clip(order.budget || '', 256), inline: true },
      { name: label('orders.field.service'), value: clip(order.service, 512) },
      { name: label('orders.field.details'), value: clip(order.details, 1024) },
      { name: label('orders.field.deadline'), value: clip(order.deadline || '', 256), inline: true },
    )
    .setTimestamp(new Date(order.created_at));
  if (order.price && order.payment) {
    embed.addFields({ name: label('orders.field.price'), value: `${order.price} (${label(`orders.payment.${order.payment}`)})`, inline: true });
  }
  return embed;
}

function paymentRow(order: OrderData, guildId: string) {
  const button = (action: string, key: BotTextKey, style: ButtonStyle) =>
    new ButtonBuilder().setCustomId(`order:${action}:${order.number}`).setLabel(botText(guildId, key)).setStyle(style);
  const row = new ActionRowBuilder<ButtonBuilder>();
  if (order.payment !== 'paid') row.addComponents(button('price', 'orders.price.button', ButtonStyle.Secondary));
  if (order.payment === 'quoted') row.addComponents(button('accept', 'orders.accept.button', ButtonStyle.Success));
  if (order.payment === 'accepted') row.addComponents(button('paid', 'orders.paid.button', ButtonStyle.Primary));
  return row;
}

function orderControls(order: OrderData, guildId: string, payments: boolean) {
  const closed = order.status === 'closed';
  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`order:${order.claimed_by ? 'unclaim' : 'claim'}:${order.number}`)
      .setLabel(botText(guildId, order.claimed_by ? 'orders.unclaim.button' : 'orders.claim.button'))
      .setEmoji(order.claimed_by ? '↩️' : '🙋')
      .setStyle(order.claimed_by ? ButtonStyle.Secondary : ButtonStyle.Success)
      .setDisabled(closed),
    new ButtonBuilder()
      .setCustomId(`order:close:${order.number}`)
      .setLabel(botText(guildId, 'orders.close.button'))
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(closed),
  );
  const menu = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId(`order:status:${order.number}`)
      .setPlaceholder(botText(guildId, 'orders.statusPlaceholder', { status: statusText(guildId, order.status) }).slice(0, 150))
      .setDisabled(closed)
      .addOptions(SETTABLE_STATUSES.map((value) => ({
        value,
        label: statusText(guildId, value).slice(0, 100),
        emoji: ORDER_STATUSES[value].emoji,
      }))),
  );
  if (!payments || closed || order.payment === 'paid') return [buttons, menu];
  return [buttons, menu, paymentRow(order, guildId)];
}

export function orderPanel(title?: string | null, description?: string | null, buttonLabel?: string | null) {
  const embed = new EmbedBuilder()
    .setColor(config.bot.embedColor as `#${string}`)
    .setTitle(title || ORDER_PANEL.title)
    .setDescription(description || ORDER_PANEL.description)
    .addFields(...ORDER_PANEL.fields);
  const { id, label, emoji } = ORDER_PANEL.button;
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(id).setLabel(buttonLabel || label).setEmoji(emoji).setStyle(ButtonStyle.Primary),
  );
  return { embeds: [embed], components: [row] };
}

async function textChannel(guild: Guild, id: string): Promise<TextChannel | null> {
  if (!id) return null;
  const channel = await guild.channels.fetch(id).catch(() => null);
  return channel?.isTextBased() ? (channel as TextChannel) : null;
}

export function findByChannel(guildId: string, channelId: string): Promise<OrderRow | null> {
  return Order.findOne(guildId, { channel_id: channelId });
}

async function activeOrder(guild: Guild, customerId: string): Promise<OrderRow | null> {
  for (const order of await Order.find(guild.id, { customer_id: customerId })) {
    if (order.status === 'closed' || !order.channel_id) continue;
    try {
      await guild.channels.fetch(order.channel_id);
      return order;
    } catch (error: any) {
      if (error?.code !== 10003) return order;
      await Order.update(order.id, { status: 'closed', closed_at: new Date().toISOString() });
    }
  }
  return null;
}

export async function showOrderForm(interaction: any) {
  const { cfg } = await loadOrderConfig(interaction.guildId);
  if (!isReady(cfg)) return say(interaction, notReady(interaction.guildId!));
  if (cfg.blacklist.some((entry) => entry.userId === interaction.user.id)) return say(interaction, botText(interaction.guildId, 'orders.blacklisted'));
  const input = (id: string, field: (typeof cfg.form.fields)[OrderFormKey]) => {
    const text = new TextInputBuilder()
      .setCustomId(id)
      .setLabel(field.label)
      .setStyle(field.paragraph ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setMaxLength(field.max)
      .setRequired(field.required);
    if (field.placeholder) text.setPlaceholder(field.placeholder);
    if (field.prefill) text.setValue(field.prefill);
    return new ActionRowBuilder<TextInputBuilder>().addComponents(text);
  };
  const modal = new ModalBuilder().setCustomId('order:form').setTitle(cfg.form.title).addComponents(
    ...ORDER_FORM_KEYS.map((key) => input(key, cfg.form.fields[key])),
  );
  await interaction.showModal(modal);
}

export async function createOrder(interaction: any) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guild: Guild = interaction.guild;
  const user = interaction.user;
  const field = (id: string) => interaction.fields.getTextInputValue(id).trim();

  await withLock(`${guild.id}:customer:${user.id}`, async () => {
    const { cfg } = await loadOrderConfig(guild.id);
    if (!isReady(cfg)) return say(interaction, notReady(guild.id));
    if (cfg.blacklist.some((entry) => entry.userId === user.id)) return say(interaction, botText(guild.id, 'orders.blacklisted'));
    const existing = await activeOrder(guild, user.id);
    if (existing) return say(interaction, botText(guild.id, 'orders.alreadyOpen', { channel: `<#${existing.channel_id}>` }));

    const order = await Order.create(guild.id, {
      customer_id: user.id,
      service: field('service'),
      details: field('details'),
      budget: field('budget'),
      deadline: field('deadline'),
    });

    let channel: TextChannel | null = null;
    try {
      const member = ['ViewChannel', 'SendMessages', 'ReadMessageHistory', 'AttachFiles', 'EmbedLinks'] as const;
      channel = await guild.channels.create({
        name: orderChannelName(order.number, user.username),
        type: ChannelType.GuildText,
        parent: cfg.categoryId || undefined,
        topic: `Order #${order.number} | Customer ${user.id}`,
        permissionOverwrites: [
          { id: guild.id, deny: ['ViewChannel'] },
          { id: user.id, allow: [...member] },
          ...cfg.staffRoleIds.map((id) => ({ id, allow: [...member, 'ManageMessages'] as ('ViewChannel' | 'SendMessages' | 'ReadMessageHistory' | 'AttachFiles' | 'EmbedLinks' | 'ManageMessages')[] })),
          { id: interaction.client.user.id, allow: [...member, 'ManageChannels', 'ManageMessages'] },
        ],
      });
      const message = await channel.send({
        content: `<@${user.id}> ${cfg.staffRoleIds.map((id) => `<@&${id}>`).join(' ')}`,
        embeds: [orderEmbed(order, guild.id)],
        components: orderControls(order, guild.id, cfg.payments),
        allowedMentions: { users: [user.id], roles: cfg.staffRoleIds },
      });
      await Order.update(order.id, { channel_id: channel.id, control_message_id: message.id });
    } catch (error) {
      logger.error('Failed to create order channel:', error as Error);
      await channel?.delete().catch(suppress('orders'));
      await Order.update(order.id, { status: 'closed', closed_at: new Date().toISOString() });
      return say(interaction, botText(guild.id, 'orders.createFailed'));
    }

    const log = await textChannel(guild, cfg.logChannelId);
    await log?.send({
      embeds: [orderEmbed(order, guild.id)
        .setTitle(botText(guild.id, 'orders.logNew.title', { number: order.number }))
        .setDescription(botText(guild.id, 'orders.logNew.body', { channel: `<#${channel.id}>` }))],
      allowedMentions: { parse: [] },
    }).catch(suppress('orders'));

    return say(interaction, botText(guild.id, 'orders.created', { number: order.number, channel: `<#${channel.id}>` }));
  });
}

async function refreshControls(guild: Guild, order: OrderData) {
  const channel = await textChannel(guild, order.channel_id);
  const message = await channel?.messages.fetch(order.control_message_id).catch(() => null);
  const { cfg } = await loadOrderConfig(guild.id);
  await message?.edit({ embeds: [orderEmbed(order, guild.id)], components: orderControls(order, guild.id, cfg.payments) }).catch(suppress('orders'));
}

function change(guildId: string, number: number, rule: (order: OrderRow) => OrderResult) {
  return withLock(`${guildId}:order:${number}`, async (): Promise<{ order: OrderRow; error?: undefined } | { error: string }> => {
    const current = await Order.findOne(guildId, { number });
    if (!current) return { error: `Order #${number} does not exist.` };
    const result = rule(current);
    if (!result.ok) return { error: result.error };
    await Order.update(current.id, result.patch);
    return { order: { ...current, ...result.patch } };
  });
}

export async function claimOrder(interaction: any, number: number, release: boolean) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const { cfg } = await loadOrderConfig(interaction.guildId);
  if (!isStaff(interaction, cfg)) return say(interaction, botText(interaction.guildId, 'orders.claimStaffOnly'));
  const result = await change(interaction.guildId, number, (order) =>
    release ? unclaim(order, interaction.user.id, isManager(interaction)) : claim(order, interaction.user.id));
  if (result.error !== undefined) return say(interaction, result.error);
  await refreshControls(interaction.guild, result.order);
  return say(interaction, botText(interaction.guildId, release ? 'orders.unclaimed' : 'orders.claimed', { number }));
}

export async function changeStatus(interaction: any, number: number, status: string) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const { cfg } = await loadOrderConfig(interaction.guildId);
  if (!isStaff(interaction, cfg)) return say(interaction, botText(interaction.guildId, 'orders.statusStaffOnly'));
  const result = await change(interaction.guildId, number, (order) => setStatus(order, status, interaction.user.id));
  if (result.error !== undefined) return say(interaction, result.error);
  await refreshControls(interaction.guild, result.order);
  const next = ORDER_STATUSES[result.order.status];
  return say(interaction, `${next.emoji} ${botText(interaction.guildId, 'orders.statusChanged', { number, status: statusText(interaction.guildId, result.order.status) })}`);
}

export async function showPriceModal(interaction: any, number: number) {
  const { cfg } = await loadOrderConfig(interaction.guildId);
  if (!cfg.payments) return say(interaction, botText(interaction.guildId, 'orders.paymentsOff'));
  if (!isStaff(interaction, cfg)) return say(interaction, botText(interaction.guildId, 'orders.priceStaffOnly'));
  const price = new TextInputBuilder()
    .setCustomId('price')
    .setLabel(botText(interaction.guildId, 'orders.price.modalLabel').slice(0, 45))
    .setStyle(TextInputStyle.Short)
    .setMaxLength(80)
    .setRequired(true);
  await interaction.showModal(new ModalBuilder()
    .setCustomId(`order:pricemodal:${number}`)
    .setTitle(botText(interaction.guildId, 'orders.price.modalTitle', { number }).slice(0, 45))
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(price)));
}

export async function payOrder(interaction: any, number: number, step: 'price' | 'accept' | 'paid', price = '') {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guildId: string = interaction.guildId;
  const { cfg } = await loadOrderConfig(guildId);
  if (!cfg.payments) return say(interaction, botText(guildId, 'orders.paymentsOff'));
  if (step !== 'accept' && !isStaff(interaction, cfg)) return say(interaction, botText(guildId, 'orders.priceStaffOnly'));
  const result = await change(guildId, number, (order) => {
    if (step === 'price') return setPrice(order, price);
    return step === 'accept' ? acceptPrice(order, interaction.user.id) : markPaid(order);
  });
  if (result.error !== undefined) return say(interaction, result.error);
  const order = result.order;
  await refreshControls(interaction.guild, order);
  const key = ({ price: 'orders.price.set', accept: 'orders.price.accepted', paid: 'orders.price.paid' } as const)[step];
  const text = botText(guildId, key, { number, price: order.price || '' });
  if (step === 'price') {
    const channel = await textChannel(interaction.guild, order.channel_id);
    await channel?.send({ content: `<@${order.customer_id}> ${text}`, allowedMentions: { users: [order.customer_id] } }).catch(suppress('orders'));
  }
  return say(interaction, text);
}

export async function askClose(interaction: any, number: number) {
  const { cfg } = await loadOrderConfig(interaction.guildId);
  const order = await Order.findOne(interaction.guildId, { number });
  if (!order) return say(interaction, `Order #${number} does not exist.`);
  const allowed = close(order, interaction.user.id, isStaff(interaction, cfg), new Date(), 0);
  if (!allowed.ok) return say(interaction, allowed.error);
  const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`order:closeyes:${number}`).setLabel(botText(interaction.guildId, 'orders.closeYes.button')).setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`order:closeno:${number}`).setLabel(botText(interaction.guildId, 'orders.cancel.button')).setStyle(ButtonStyle.Secondary),
  );
  return interaction.reply({
    content: botText(interaction.guildId, 'orders.closeQuestion', { number }),
    components: [row],
    flags: MessageFlags.Ephemeral,
  });
}

async function buildTranscript(channel: TextChannel, order: OrderData, limit: number) {
  const messages: any[] = [];
  let before: string | undefined;
  while (messages.length < limit) {
    const amount = Math.min(100, limit - messages.length);
    const batch = await channel.messages.fetch({ limit: amount, before });
    messages.push(...batch.values());
    if (batch.size < amount) break;
    before = messages[messages.length - 1].id;
  }
  messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  const lines = messages.map((m) => {
    const parts = [
      m.content.replace(/\r?\n/g, '\n    ') || '[no text content]',
      m.embeds.length ? `[${m.embeds.length} embed(s)]` : '',
      ...m.attachments.map((a: any) => a.url),
    ];
    return `[${m.createdAt.toISOString()}] ${m.author.tag} (${m.author.id}): ${parts.filter(Boolean).join(' ')}`;
  });
  const text = [
    `# Order #${order.number} transcript`,
    `Server: ${channel.guild.name} (${channel.guild.id})`,
    `Channel: #${channel.name} (${channel.id})`,
    `Customer: ${order.customer_id}`,
    `Created: ${order.created_at}`,
    `Generated: ${new Date().toISOString()}`,
    '', '---', '',
    ...lines,
  ].join('\n');
  return { text, count: messages.length };
}

export async function closeOrder(interaction: any, number: number) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guild: Guild = interaction.guild;
  const { settings, cfg } = await loadOrderConfig(guild.id);
  const staff = isStaff(interaction, cfg);
  const result = await change(guild.id, number, (order) => close(order, interaction.user.id, staff, new Date(), 0));
  if (result.error !== undefined) return say(interaction, result.error);
  const saved = await finishClose(guild, result.order, cfg, settings, interaction.user);
  return say(interaction, botText(guild.id, saved ? 'orders.closedSaved' : 'orders.closedUnsaved', { number }));
}

/** Closes an order in the bot's own name, for the inactivity check. */
export async function autoCloseOrder(guild: Guild, number: number) {
  const { settings, cfg } = await loadOrderConfig(guild.id);
  const bot = guild.client.user;
  const result = await change(guild.id, number, (order) => close(order, bot.id, true, new Date(), 0));
  if (result.error === undefined) await finishClose(guild, result.order, cfg, settings, bot);
}

async function finishClose(guild: Guild, order: OrderRow, cfg: OrderConfig, settings: any, closer: { id: string; tag: string }): Promise<boolean> {
  const number = order.number;
  const channel = await textChannel(guild, order.channel_id);
  let saved = false;
  if (channel) {
    try {
      const transcript = await buildTranscript(channel, order, cfg.transcriptLimit);
      const dir = join(process.env.DATA_PATH || './data', 'order-transcripts', guild.id);
      mkdirSync(dir, { recursive: true });
      const name = `order-${number}-${Date.now()}.txt`;
      writeFileSync(join(dir, name), transcript.text, 'utf-8');
      saved = true;

      const log = await textChannel(guild, cfg.logChannelId);
      const link = await publicTranscriptLink(channel, closer.tag, settings);
      await log?.send({
        content: `🔒 Order **#${number}** of <@${order.customer_id}> closed by <@${closer.id}> (${transcript.count} messages).${link ? `\n🔗 ${link}` : ''}`,
        files: [{ attachment: Buffer.from(transcript.text, 'utf-8'), name }],
        allowedMentions: { parse: [] },
      });
    } catch (error) {
      logger.error(`Order #${number} transcript failed:`, error as Error);
    }
  }

  await refreshControls(guild, order);
  await channel?.permissionOverwrites.edit(order.customer_id, { SendMessages: false }).catch(suppress('orders'));

  const deletes = saved && cfg.deleteAfterSeconds > 0;
  const fill = (template: string) => template.split('{number}').join(String(number)).split('{server}').join(guild.name);
  const ratingRow = [reviewRow(number, guild.id, cfg)];
  await channel?.send({
    content: [
      botText(guild.id, 'orders.closedInChannel', { number }),
      deletes ? botText(guild.id, 'orders.deleteSoon', { seconds: cfg.deleteAfterSeconds }) : '',
      cfg.review.inChannel ? `<@${order.customer_id}> ${fill(cfg.review.prompt)}` : '',
    ].filter(Boolean).join(' '),
    components: cfg.review.inChannel ? ratingRow : [],
    allowedMentions: { users: [order.customer_id] },
  }).catch(suppress('orders'));
  if (cfg.review.inDm) {
    const customer = await guild.client?.users?.fetch(order.customer_id).catch(() => null);
    await customer?.send({ content: fill(cfg.review.dmPrompt), components: ratingRow }).catch(suppress('orders'));
  }
  if (deletes) await Order.update(order.id, { delete_at: Date.now() + cfg.deleteAfterSeconds * 1000 });
  return saved;
}

function reviewRow(number: number, guildId: string, cfg: OrderConfig) {
  const row = new ActionRowBuilder<ButtonBuilder>();
  cfg.review.buttons.forEach((entry, index) => {
    const rating = index + 1;
    const button = new ButtonBuilder()
      .setCustomId(`order:rate:${number}:${rating}:${guildId}`)
      .setStyle(ButtonStyle.Secondary);
    let hasEmoji = false;
    if (entry.emoji) {
      try { button.setEmoji(entry.emoji); hasEmoji = true; } catch { /* vorqul */ }
    }
    if (entry.label || !hasEmoji) button.setLabel(entry.label || String(rating));
    row.addComponents(button);
  });
  return row;
}

export async function showReviewModal(interaction: any, number: number, rating: number, guildId: string) {
  const { cfg } = await loadOrderConfig(guildId);
  const comment = new TextInputBuilder()
    .setCustomId('comment')
    .setLabel(cfg.review.commentLabel)
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(1000)
    .setRequired(false);
  const modal = new ModalBuilder()
    .setCustomId(`order:ratemodal:${number}:${rating}:${guildId}`)
    .setTitle(botText(guildId, 'orders.review.modalTitle', { number }))
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(comment));
  await interaction.showModal(modal);
}

export async function reviewOrder(interaction: any, number: number, rating: number, comment: string, guildOverride?: Guild | null) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const guild: Guild = guildOverride || interaction.guild;
  comment = comment.trim() || botText(guild.id, 'orders.review.noComment');
  const { cfg } = await loadOrderConfig(guild.id);
  const result = await change(guild.id, number, (order) => review(order, interaction.user.id, rating, comment));
  if (result.error !== undefined) return say(interaction, result.error);
  const order = result.order;
  const channel = await textChannel(guild, cfg.reviewChannelId || cfg.logChannelId);
  await channel?.send({
    embeds: [new EmbedBuilder()
      .setColor(config.bot.embedColor as `#${string}`)
      .setTitle(botText(guild.id, 'orders.review.title', { number }))
      .setDescription(comment)
      .addFields(
        { name: botText(guild.id, 'orders.field.rating'), value: `${stars(rating)} (${rating}/5)`, inline: true },
        { name: botText(guild.id, 'orders.field.customer'), value: `<@${order.customer_id}>`, inline: true },
        { name: botText(guild.id, 'orders.field.staff'), value: order.claimed_by ? `<@${order.claimed_by}>` : botText(guild.id, 'orders.field.unclaimed'), inline: true },
        { name: botText(guild.id, 'orders.field.service'), value: clip(order.service, 1024) },
      )
      .setTimestamp()],
    allowedMentions: { parse: [] },
  }).catch(suppress('orders'));
  return say(interaction, botText(guild.id, 'orders.review.thanks', { rating, number }));
}

export function startOrderScheduler(client: Client): void {
  const tick = async () => {
    for (const order of await Order.pendingDeletion(Date.now())) {
      const guild = client.guilds.cache.get(order.guild_id);
      if (!guild) continue;
      try {
        const channel = await guild.channels.fetch(order.channel_id);
        await channel?.delete(`Order #${order.number} closed`);
      } catch (error: any) {
        if (error?.code !== 10003) logger.warn(`Could not delete the channel of order #${order.number}: ${error?.message || error}`);
      }
      await Order.update(order.id, { delete_at: 0 });
    }
  };
  const timer = setInterval(() => { tick().catch(suppress('orders')); }, 5_000);
  timer.unref?.();
  logger.info('Order scheduler started');
}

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

export const ORDER_STATUSES = {
  pending: { label: 'Pending', emoji: '🟡' },
  in_progress: { label: 'In Progress', emoji: '🔵' },
  awaiting_customer: { label: 'Awaiting Customer', emoji: '🟣' },
  completed: { label: 'Completed', emoji: '🟢' },
  cancelled: { label: 'Cancelled', emoji: '🔴' },
  closed: { label: 'Closed', emoji: '⚫' },
} as const;

export type OrderStatus = keyof typeof ORDER_STATUSES;

export const ORDER_PANEL = {
  title: 'Open a commission / order',
  description: 'Need something made? Click **Create order** and fill in the short form. A private channel opens for you and the staff team.',
  fields: [
    { name: '🔒 Private', value: 'Only you and the staff team can view your order.', inline: true },
    { name: '📋 Organized', value: 'Service, details, budget, deadline and status stay together.', inline: true },
    { name: '🧾 Transcript', value: 'A transcript is saved when the order closes.', inline: true },
  ],
  button: { id: 'order:create', label: 'Create order', emoji: '🛒' },
};

export const ORDER_FORM_KEYS = ['service', 'details', 'budget', 'deadline'] as const;
export type OrderFormKey = (typeof ORDER_FORM_KEYS)[number];

export interface OrderFormField { label: string; placeholder: string; prefill: string; required: boolean; paragraph: boolean; max: number }

export const ORDER_FORM_DEFAULTS: { title: string; fields: Record<OrderFormKey, OrderFormField> } = {
  title: 'Create an order',
  fields: {
    service: { label: 'What service do you need?', placeholder: 'e.g. Discord bot, logo, banner', prefill: '', required: true, paragraph: false, max: 120 },
    details: { label: 'Describe what you need', placeholder: 'What should it do or look like? Add links or examples.', prefill: '', required: true, paragraph: true, max: 1000 },
    budget: { label: 'Budget (optional)', placeholder: 'e.g. $50', prefill: '', required: false, paragraph: false, max: 80 },
    deadline: { label: 'Deadline (optional)', placeholder: 'e.g. in two weeks, 31 December', prefill: '', required: false, paragraph: false, max: 100 },
  },
};

const text = (value: unknown, fallback: string, max: number): string => {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, max);
};

export function resolveOrderForm(raw: any) {
  const saved = raw && typeof raw === 'object' ? raw : {};
  const fields = {} as Record<OrderFormKey, OrderFormField>;
  for (const key of ORDER_FORM_KEYS) {
    const base = ORDER_FORM_DEFAULTS.fields[key];
    const own = saved.fields?.[key] && typeof saved.fields[key] === 'object' ? saved.fields[key] : {};
    const label = text(own.label, base.label, 45) || base.label;
    fields[key] = {
      label,
      placeholder: text(own.placeholder, base.placeholder, 100),
      prefill: text(own.prefill, '', base.max),
      required: typeof own.required === 'boolean' ? own.required : base.required,
      paragraph: base.paragraph,
      max: base.max,
    };
  }
  return { title: text(saved.title, ORDER_FORM_DEFAULTS.title, 45) || ORDER_FORM_DEFAULTS.title, fields };
}

export const ORDER_REVIEW_DEFAULTS = {
  prompt: 'How was your order? Click a rating to leave a review.',
  dmPrompt: 'How was your order #{number} on {server}? Click a rating to leave a review.',
  commentLabel: 'Comment (optional)',
  buttons: [1, 2, 3, 4, 5].map((n) => ({ label: '★'.repeat(n), emoji: '' })),
};

export function resolveOrderReview(raw: any) {
  const saved = raw && typeof raw === 'object' ? raw : {};
  const list: any[] = Array.isArray(saved.buttons) ? saved.buttons : [];
  return {
    inChannel: saved.inChannel !== false,
    inDm: saved.inDm !== false,
    prompt: text(saved.prompt, ORDER_REVIEW_DEFAULTS.prompt, 500) || ORDER_REVIEW_DEFAULTS.prompt,
    dmPrompt: text(saved.dmPrompt, ORDER_REVIEW_DEFAULTS.dmPrompt, 500) || ORDER_REVIEW_DEFAULTS.dmPrompt,
    commentLabel: text(saved.commentLabel, ORDER_REVIEW_DEFAULTS.commentLabel, 45) || ORDER_REVIEW_DEFAULTS.commentLabel,
    buttons: ORDER_REVIEW_DEFAULTS.buttons.map((base, i) => ({
      label: text(list[i]?.label, base.label, 80),
      emoji: text(list[i]?.emoji, '', 64),
    })),
  };
}

export const SETTABLE_STATUSES = (Object.keys(ORDER_STATUSES) as OrderStatus[]).filter((s) => s !== 'closed');

export interface Order {
  guild_id: string;
  number: number;
  customer_id: string;
  service: string;
  details: string;
  budget: string;
  deadline: string;
  status: OrderStatus;
  channel_id: string;
  control_message_id: string;
  claimed_by: string;
  completed_by: string;
  closed_by: string;
  created_at: string;
  closed_at: string;
  delete_at: number;
  review_rating: number;
  review_comment: string;
  price?: string;
  payment?: '' | 'quoted' | 'accepted' | 'paid';
  first_response_at?: string;
  first_responder?: string;
}

export type OrderResult = { ok: true; patch: Partial<Order> } | { ok: false; error: string };

const fail = (error: string): OrderResult => ({ ok: false, error });
const done = (patch: Partial<Order>): OrderResult => ({ ok: true, patch });

export function claim(order: Order, userId: string): OrderResult {
  if (order.status === 'closed') return fail('This order is already closed.');
  if (order.claimed_by === userId) return fail('You already claimed this order.');
  if (order.claimed_by) return fail(`This order is already claimed by <@${order.claimed_by}>.`);
  return done(order.status === 'pending' ? { claimed_by: userId, status: 'in_progress' } : { claimed_by: userId });
}

export function unclaim(order: Order, userId: string, isManager: boolean): OrderResult {
  if (order.status === 'closed') return fail('This order is already closed.');
  if (!order.claimed_by) return fail('This order is not claimed.');
  if (order.claimed_by !== userId && !isManager) {
    return fail('Only the assigned staff member or a server manager can unclaim this order.');
  }
  const working = order.status === 'in_progress' || order.status === 'awaiting_customer';
  return done(working ? { claimed_by: '', status: 'pending' } : { claimed_by: '' });
}

export function setStatus(order: Order, status: string, userId: string): OrderResult {
  if (order.status === 'closed') return fail('Closed orders cannot change status.');
  if (!(SETTABLE_STATUSES as string[]).includes(status)) return fail('Unknown order status.');
  const patch: Partial<Order> = { status: status as OrderStatus };
  if (status === 'completed' && !order.completed_by) patch.completed_by = order.claimed_by || userId;
  return done(patch);
}

export function close(order: Order, userId: string, isStaff: boolean, now: Date, deleteAfterSeconds: number): OrderResult {
  if (!isStaff && order.customer_id !== userId) return fail('Only the customer or staff can close this order.');
  if (order.status === 'closed') return fail('This order is already closed.');
  return done({
    status: 'closed',
    closed_by: userId,
    closed_at: now.toISOString(),
    delete_at: deleteAfterSeconds > 0 ? now.getTime() + deleteAfterSeconds * 1000 : 0,
  });
}

export function setPrice(order: Order, price: string): OrderResult {
  if (order.status === 'closed') return fail('This order is already closed.');
  if (order.payment === 'paid') return fail('This order is already paid.');
  const value = price.trim().slice(0, 80);
  if (!value) return fail('Enter a price.');
  return done({ price: value, payment: 'quoted' });
}

export function acceptPrice(order: Order, userId: string): OrderResult {
  if (order.customer_id !== userId) return fail('Only the customer can accept the price.');
  if (order.status === 'closed') return fail('This order is already closed.');
  if (order.payment !== 'quoted') return fail('There is no price waiting to be accepted.');
  return done({ payment: 'accepted' });
}

export function markPaid(order: Order): OrderResult {
  if (order.status === 'closed') return fail('This order is already closed.');
  if (order.payment !== 'accepted') return fail('The customer has to accept the price first.');
  return done({ payment: 'paid' });
}

export function review(order: Order, userId: string, rating: number, comment: string): OrderResult {
  if (order.customer_id !== userId) return fail('Only the customer who created that order can review it.');
  if (order.status !== 'closed') return fail('The order must be closed before you can review it.');
  if (order.review_rating > 0) return fail('This order has already been reviewed.');
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail('The rating must be from 1 to 5.');
  return done({ review_rating: rating, review_comment: comment });
}

export function staffStats(rows: Order[], userId: string) {
  const mine = rows.filter((o) => o.claimed_by === userId);
  const rated = mine.filter((o) => o.review_rating > 0);
  return {
    claimed: mine.length,
    completed: rows.filter((o) => o.completed_by === userId).length,
    closed: rows.filter((o) => o.closed_by === userId).length,
    reviews: rated.length,
    rating: rated.length ? rated.reduce((sum, o) => sum + o.review_rating, 0) / rated.length : 0,
  };
}

export function stars(rating: number): string {
  return '★'.repeat(rating) + '☆'.repeat(5 - rating);
}

export function orderChannelName(number: number, username: string): string {
  const slug = username.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
  return `order-${number}-${slug || 'customer'}`;
}

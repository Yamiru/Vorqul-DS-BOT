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

export interface PanelDesign {
  mode?: 'default' | 'text' | 'embed';
  content?: string;
  title?: string;
  description?: string;
  color?: string;
  image?: string;
  thumbnail?: string;
  footer?: string;
  button?: string;
}

/** What a panel says when the server has not written its own text. */
export interface PanelBase {
  title: string;
  description: string;
  color: number;
  footer?: string;
  button?: string;
  fields?: { name: string; value: string; inline?: boolean }[];
}

export const TICKET_PANEL = {
  title: '🎫 Support',
  description: 'Need help? Click the button below to open a ticket!\n\n**Rules:**\n• Describe your problem as precisely as possible\n• Be patient, we will reply as soon as we can\n• Do not abuse the ticket system',
  color: 5865458,
  footer: 'Vorqul DS BOT • Ticket System',
  button: '📩 Create a ticket',
};

/** The default panel written into the editor's fields, so the server can change it. */
export function importDesign(base: PanelBase, mode: 'text' | 'embed'): PanelDesign {
  const description = [base.description, ...(base.fields || []).map((f) => `**${f.name}**\n${f.value}`)].join('\n\n');
  // Every key is set: saving merges objects, so a missing key would bring the old value back.
  const empty = { mode, content: '', title: '', description: '', color: '', image: '', thumbnail: '', footer: '', button: base.button || '' };
  if (mode === 'text') {
    return { ...empty, content: [base.title && `**${base.title}**`, description].filter(Boolean).join('\n\n') };
  }
  return {
    ...empty,
    title: base.title,
    description,
    color: `#${base.color.toString(16).padStart(6, '0')}`,
    footer: base.footer || '',
  };
}

const cut = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');
const link = (value: unknown) => {
  const url = cut(value, 2000);
  return /^https?:\/\/\S+$/i.test(url) ? { url } : undefined;
};

/** A native Discord poll, or null when the question or the answers do not fit Discord's limits. */
export function buildPoll(input: { question?: unknown; answers?: unknown; hours?: unknown; multiple?: unknown }) {
  const question = cut(input.question, 300);
  const answers = (Array.isArray(input.answers) ? input.answers : []).map((a) => cut(a, 55)).filter(Boolean);
  if (!question || answers.length < 2 || answers.length > 10) return null;
  const hours = Math.round(Number(input.hours) || 24);
  return {
    poll: {
      question: { text: question },
      answers: answers.map((text) => ({ poll_media: { text } })),
      duration: Math.min(768, Math.max(1, hours)),
      allow_multiselect: input.multiple === true,
    },
  };
}

/**
 * Lays the server's own design over a panel payload. Every empty field keeps the default text.
 * The button label changes only on a panel with a single button.
 */
export function applyDesign<T extends Record<string, any>>(payload: T, design: PanelDesign | undefined): T & Record<string, any> {
  const base: Record<string, any> = { ...payload, allowed_mentions: { parse: ['users', 'roles'] } };
  if (!design || design.mode === 'default') return base as T;

  const button = cut(design.button, 80);
  const rows: any[] | undefined = base.components;
  if (button && rows?.length === 1 && rows[0].components?.length === 1) {
    base.components = [{ ...rows[0], components: [{ ...rows[0].components[0], label: button }] }];
  }

  const content = cut(design.content, 2000);
  if (design.mode === 'text') {
    return (content ? { ...base, content, embeds: [] } : base) as T;
  }
  if (content) base.content = content;

  const title = cut(design.title, 256);
  const description = cut(design.description, 4000);
  const image = link(design.image);
  const thumbnail = link(design.thumbnail);
  const footer = cut(design.footer, 2048);
  const hex = /^#?([0-9a-f]{6})$/i.exec(cut(design.color, 7));
  if (!title && !description && !image && !thumbnail && !footer && !hex) return base as T;

  const own = base.embeds?.[0] || {};
  base.embeds = [{
    ...own,
    title: title || own.title,
    description: description || own.description,
    color: hex ? parseInt(hex[1], 16) : own.color,
    image: image || own.image,
    thumbnail: thumbnail || own.thumbnail,
    footer: footer ? { text: footer } : own.footer,
    // An imported description already holds the default fields.
    fields: description ? undefined : own.fields,
  }];
  return base as T;
}

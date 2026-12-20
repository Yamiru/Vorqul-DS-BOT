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

import axios from 'axios';
import http from 'http';
import https from 'https';
import { assertPublicUrl, isBlockedHost, publicLookup } from './safeUrl.js';
import { vorqulUserAgent } from './vorqul.js';

export interface RssItem {
  id: string;
  title: string;
  url: string;
  publishedAt: Date;
  description?: string;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, name: string) => {
    if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? match;
    const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : match;
  });
}

export function decodeHtml(html: string): string {
  const unwrapped = html.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return decodeEntities(decodeEntities(unwrapped).replace(/<\/?[a-z!][^>]*>/gi, ' ')).replace(/\s+/g, ' ').trim();
}

function tagText(block: string, ...names: string[]): string {
  for (const name of names) {
    const found = block.match(new RegExp(`<${name}(?:\\s[^>]*)?(?<!/)>([\\s\\S]*?)</${name}>`, 'i'))?.[1];
    if (found?.trim()) return found.trim();
  }
  return '';
}

function itemLink(block: string): string {
  const text = tagText(block, 'link');
  if (text) return decodeHtml(text);
  const links = block.match(/<link\s[^>]*>/gi) || [];
  const link = links.find((l) => !/\srel=/i.test(l) || /\srel=["']alternate["']/i.test(l)) || links[0];
  return decodeEntities(link?.match(/\shref=["']([^"']*)["']/i)?.[1] || '');
}

export function parseFeed(xml: string, baseUrl: string): RssItem[] {
  const items: (RssItem & { dated: boolean })[] = [];
  const blocks = /<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  let match;

  while ((match = blocks.exec(xml)) !== null && items.length < 100) {
    const block = match[2];
    const title = decodeHtml(tagText(block, 'title'));
    const link = itemLink(block);
    if (!title || !link) continue;

    let url: URL;
    try {
      url = new URL(link, baseUrl);
    } catch {
      continue;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') continue;

    const date = new Date(decodeHtml(tagText(block, 'pubDate', 'published', 'updated', 'dc:date')));
    const dated = !Number.isNaN(date.getTime());
    const description = decodeHtml(tagText(block, 'description', 'summary', 'content:encoded', 'content'));

    items.push({
      id: decodeHtml(tagText(block, 'guid', 'id')) || url.toString(),
      title,
      url: url.toString(),
      publishedAt: dated ? date : new Date(),
      description: description ? description.substring(0, 200) : undefined,
      dated
    });
  }

  if (items.every((item) => item.dated)) items.sort((a, b) => b.publishedAt.getTime() - a.publishedAt.getTime());
  return items.slice(0, 10).map(({ dated: _dated, ...item }) => item);
}

function decodeBody(body: Buffer, contentType: string): string {
  const charset = contentType.match(/charset=["']?([\w-]+)/i)?.[1]
    || body.subarray(0, 200).toString('latin1').match(/encoding=["']([\w-]+)["']/i)?.[1]
    || 'utf-8';
  try {
    return new TextDecoder(charset).decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}

export async function fetchRSS(url: string): Promise<RssItem[]> {
  const target = await assertPublicUrl(url);
  const response = await axios.get(target.toString(), {
    timeout: 10000,
    maxRedirects: 3,
    maxContentLength: 2 * 1024 * 1024,
    responseType: 'arraybuffer',
    headers: { 'User-Agent': vorqulUserAgent('rss'), Accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' },
    httpAgent: new http.Agent({ lookup: publicLookup as any }),
    httpsAgent: new https.Agent({ lookup: publicLookup as any }),
    beforeRedirect: (options: any) => {
      if (isBlockedHost(String(options.hostname || options.host || ''))) throw new Error('Redirect to a non-public host');
    }
  });

  return parseFeed(decodeBody(Buffer.from(response.data), String(response.headers['content-type'] || '')), target.toString());
}

export function rssItemEmbed(item: RssItem, footerText?: string): Record<string, unknown> {
  const embed: Record<string, unknown> = {
    title: `📡 ${item.title}`.slice(0, 256),
    url: item.url,
    color: 0xffa500,
    timestamp: item.publishedAt.toISOString(),
    author: { name: 'RSS Feed' }
  };
  if (item.description) embed.description = item.description;
  if (footerText) embed.footer = { text: footerText };
  return embed;
}

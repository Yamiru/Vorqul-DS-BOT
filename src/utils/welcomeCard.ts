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

import { logger } from './logger.js';
import axios from 'axios';
import http from 'http';
import https from 'https';
import { isBlockedHost, publicLookup } from '../shared/safeUrl.js';
import fs from 'fs';
import path from 'path';

/** Latin, Cyrillic and Greek come from Noto Sans, Japanese from Noto Sans JP; sans-serif is the last resort. */
export const CARD_FONT = "'VorqulSans', 'VorqulSansJP', sans-serif";

const CARD_FONTS: Array<[family: string, file: string]> = [
  ['VorqulSans', 'NotoSans.ttf'],
  ['VorqulSansJP', 'NotoSansJP.ttf']
];

function registerCardFont(mod: any): void {
  if (!mod.GlobalFonts) return;
  for (const [family, file] of CARD_FONTS) {
    const full = path.join(process.cwd(), 'assets', 'fonts', file);
    if (!fs.existsSync(full)) {
      logger.warn(`Card font missing (assets/fonts/${file}): card text depends on system fonts.`);
      continue;
    }
    try {
      mod.GlobalFonts.registerFromPath(full, family);
    } catch (error) {
      logger.warn(`Card font ${file} could not be registered: ${(error as Error).message}`);
    }
  }
}

export interface WelcomeCardOptions {
  avatarUrl: string;
  title: string;
  subtitle: string;
  backgroundUrl?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
}

let canvasMod: any = null;
let canvasUnavailable = false;

async function getCanvas(): Promise<any | null> {
  if (canvasMod) return canvasMod;
  if (canvasUnavailable) return null;
  try {
    const moduleName = '@napi-rs/canvas';
    canvasMod = await import(moduleName);
    registerCardFont(canvasMod);
    return canvasMod;
  } catch {
    canvasUnavailable = true;
    logger.warn('Welcome card disabled: @napi-rs/canvas is not installed (npm i @napi-rs/canvas).');
    return null;
  }
}

function roundedClip(ctx: any, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const IMAGE_LOAD_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Image load timed out')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function fitText(ctx: any, text: string, maxWidth: number, baseSize: number, font: string): number {
  let size = baseSize;
  do {
    ctx.font = `${size}px ${font === 'sans-serif' ? CARD_FONT : font}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 2;
  } while (size > 16);
  return size;
}

/** loadImage also reads local paths, so only public web links and inline images get through. */
export function safeImageSource(source: string | undefined): string | null {
  if (!source) return null;
  if (/^data:image\/(png|jpe?g|gif|webp);base64,/i.test(source)) return source;
  try {
    const url = new URL(source);
    return /^https?:$/.test(url.protocol) && !isBlockedHost(url.hostname) ? source : null;
  } catch {
    return null;
  }
}

/** Remote images are downloaded here (public hosts only, size capped), so loadImage never opens a network connection itself. */
export async function resolveImageSource(source: string): Promise<string | Buffer> {
  if (source.startsWith('data:')) return source;
  const res = await axios.get(source, {
    responseType: 'arraybuffer',
    timeout: IMAGE_LOAD_TIMEOUT_MS,
    maxContentLength: 5 * 1024 * 1024,
    maxRedirects: 2,
    httpAgent: new http.Agent({ lookup: publicLookup as any }),
    httpsAgent: new https.Agent({ lookup: publicLookup as any }),
    beforeRedirect: (options: any) => {
      if (isBlockedHost(String(options.hostname || options.host || '')))
        throw new Error('Redirect to a non-public host');
    }
  });
  return Buffer.from(res.data);
}

export interface RankCardOptions extends WelcomeCardOptions {
  xp: number;
  needed: number;
}

export async function generateRankCard(opts: RankCardOptions): Promise<Buffer | null> {
  const canvas = await getCanvas();
  if (!canvas) return null;

  const { createCanvas, loadImage } = canvas;
  const W = 1024;
  const H = 320;
  const accent = opts.accentColor || '#14707A';
  const textColor = opts.textColor || '#ffffff';

  try {
    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');
    ctx.fillStyle = opts.backgroundColor || '#1B1815';
    ctx.fillRect(0, 0, W, H);

    const background = safeImageSource(opts.backgroundUrl);
    if (background) {
      try {
        const bg = await withTimeout<any>(
          resolveImageSource(background).then((src) => loadImage(src)),
          IMAGE_LOAD_TIMEOUT_MS
        );
        const ratio = Math.max(W / bg.width, H / bg.height);
        ctx.drawImage(bg, (W - bg.width * ratio) / 2, (H - bg.height * ratio) / 2, bg.width * ratio, bg.height * ratio);
        ctx.fillStyle = 'rgba(0,0,0,0.55)';
        ctx.fillRect(0, 0, W, H);
      } catch (error) {
        logger.debug('rankCard: background not loaded', error);
      }
    }

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(150, H / 2, 106, 0, Math.PI * 2);
    ctx.fill();
    try {
      const avatar = await withTimeout<any>(loadImage(opts.avatarUrl), IMAGE_LOAD_TIMEOUT_MS);
      ctx.save();
      ctx.beginPath();
      ctx.arc(150, H / 2, 100, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(avatar, 50, H / 2 - 100, 200, 200);
      ctx.restore();
    } catch (error) {
      logger.debug('rankCard: avatar not loaded', error);
    }

    const left = 300;
    const width = W - left - 50;
    ctx.fillStyle = textColor;
    const titleSize = fitText(ctx, opts.title, width, 52, 'sans-serif');
    ctx.font = `bold ${titleSize}px ${CARD_FONT}`;
    ctx.fillText(opts.title, left, 110);
    ctx.font = `${fitText(ctx, opts.subtitle, width, 32, 'sans-serif')}px ${CARD_FONT}`;
    ctx.fillText(opts.subtitle, left, 165);

    const share = opts.needed > 0 ? Math.min(1, Math.max(0, opts.xp / opts.needed)) : 0;
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundedClip(ctx, left, 200, width, 36, 18);
    ctx.fill();
    if (share > 0) {
      ctx.fillStyle = accent;
      roundedClip(ctx, left, 200, Math.max(36, width * share), 36, 18);
      ctx.fill();
    }

    ctx.fillStyle = textColor;
    ctx.font = `26px ${CARD_FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(`${opts.xp} / ${opts.needed} XP`, left + width, 276);

    return c.toBuffer('image/png');
  } catch (err) {
    logger.error('Rank card rendering failed:', err as Error);
    return null;
  }
}

export async function generateWelcomeCard(opts: WelcomeCardOptions): Promise<Buffer | null> {
  const canvas = await getCanvas();
  if (!canvas) return null;

  const { createCanvas, loadImage } = canvas;

  const W = 1024;
  const H = 320;
  const accent = opts.accentColor || '#5865f2';
  const textColor = opts.textColor || '#ffffff';
  const bgColor = opts.backgroundColor || '#1e1f22';

  try {
    const c = createCanvas(W, H);
    const ctx = c.getContext('2d');

    const background = safeImageSource(opts.backgroundUrl);
    if (background) {
      try {
        const bg = await withTimeout<any>(
          resolveImageSource(background).then((src) => loadImage(src)),
          IMAGE_LOAD_TIMEOUT_MS
        );

        const ratio = Math.max(W / bg.width, H / bg.height);
        const bw = bg.width * ratio;
        const bh = bg.height * ratio;
        ctx.drawImage(bg, (W - bw) / 2, (H - bh) / 2, bw, bh);
      } catch {
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, W, H);
      }
    } else {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, W, H);
    }

    const overlay = ctx.createLinearGradient(0, 0, 0, H);
    overlay.addColorStop(0, 'rgba(0,0,0,0.35)');
    overlay.addColorStop(1, 'rgba(0,0,0,0.65)');
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, W, H);

    const avatarSize = 150;
    const ax = W / 2 - avatarSize / 2;
    const ay = 36;

    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, ay + avatarSize / 2, avatarSize / 2 + 6, 0, Math.PI * 2);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.restore();

    try {
      const avatar = await withTimeout<any>(loadImage(opts.avatarUrl), IMAGE_LOAD_TIMEOUT_MS);
      ctx.save();
      ctx.beginPath();
      ctx.arc(W / 2, ay + avatarSize / 2, avatarSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(avatar, ax, ay, avatarSize, avatarSize);
      ctx.restore();
    } catch (error) {
      logger.debug('welcomeCard: suppressed error', error);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = textColor;

    const titleSize = fitText(ctx, opts.title, W - 80, 48, 'sans-serif');
    ctx.font = `bold ${titleSize}px ${CARD_FONT}`;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 8;
    ctx.fillText(opts.title, W / 2, ay + avatarSize + 60);

    const subSize = fitText(ctx, opts.subtitle, W - 120, 28, 'sans-serif');
    ctx.font = `${subSize}px ${CARD_FONT}`;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(opts.subtitle, W / 2, ay + avatarSize + 60 + subSize + 16);
    ctx.shadowBlur = 0;

    roundedClip(ctx, 0, H - 6, W, 6, 0);
    ctx.fillStyle = accent;
    ctx.fillRect(0, H - 6, W, 6);

    return c.toBuffer('image/png');
  } catch (err) {
    logger.error('Generovanie welcome karty zlyhalo:', err as Error);
    return null;
  }
}

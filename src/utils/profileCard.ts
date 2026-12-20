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
import { safeImageSource, resolveImageSource, CARD_FONT } from './welcomeCard.js';

export interface ProfileCardOptions {
  username: string;
  avatarUrl: string;
  level: number;
  xp: number;
  xpNeeded: number;
  balance: number;
  bank: number;
  reputation: number;
  messages: number;
  streak: number;
  partnerTag?: string | null;
  bio?: string | null;
  badges: Array<{ emoji: string; name: string }>;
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
    return canvasMod;
  } catch {
    canvasUnavailable = true;
    logger.warn('Profile card disabled: @napi-rs/canvas is not installed.');
    return null;
  }
}

function roundedRect(ctx: any, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fmtNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(n);
}

/** Renders a 860x340 PNG profile card, or returns null if canvas is unavailable. */
export async function renderProfileCard(opts: ProfileCardOptions): Promise<Buffer | null> {
  const canvasLib = await getCanvas();
  if (!canvasLib) return null;

  const { createCanvas, loadImage } = canvasLib;
  const width = 860;
  const height = 340;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  const accent = opts.accentColor || '#5865F2';

  // Background gradient
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#0f1221');
  grad.addColorStop(1, '#1a1f36');
  ctx.fillStyle = grad;
  roundedRect(ctx, 0, 0, width, height, 24);
  ctx.fill();

  // Subtle accent glow top-left
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(110, 95, 130, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Outer border
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 2;
  roundedRect(ctx, 1, 1, width - 2, height - 2, 24);
  ctx.stroke();

  // Avatar
  const avX = 40;
  const avY = 36;
  const avSize = 112;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2 + 4, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.restore();

  const safeAvatar = safeImageSource(opts.avatarUrl);
  if (safeAvatar) {
    try {
      const img = await loadImage(await resolveImageSource(safeAvatar));
      ctx.save();
      ctx.beginPath();
      ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      ctx.drawImage(img, avX, avY, avSize, avSize);
      ctx.restore();
    } catch {
      // Fallback circle if avatar fails to load
    }
  }

  // Username & Partner
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 30px ${CARD_FONT}`;
  ctx.fillText(opts.username.slice(0, 26), 178, 72);

  const subline = [
    opts.partnerTag ? `Married to ${opts.partnerTag.slice(0, 22)}` : `Level ${opts.level} Member`,
    opts.bio ? opts.bio.slice(0, 48) : ''
  ]
    .filter(Boolean)
    .join('  •  ');
  ctx.fillStyle = opts.partnerTag ? '#f472b6' : '#94a3b8';
  ctx.font = `15px ${CARD_FONT}`;
  ctx.fillText(subline, 178, 100);

  // Level pill
  ctx.fillStyle = accent;
  roundedRect(ctx, width - 170, 38, 130, 42, 12);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold 18px ${CARD_FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(`LVL ${opts.level}`, width - 105, 65);
  ctx.textAlign = 'left';

  // XP Bar
  const barX = 178;
  const barY = 120;
  const barW = width - 218;
  const barH = 18;
  const pct = Math.max(0, Math.min(1, opts.xpNeeded > 0 ? opts.xp / opts.xpNeeded : 0));

  ctx.fillStyle = 'rgba(255,255,255,0.1)';
  roundedRect(ctx, barX, barY, barW, barH, 9);
  ctx.fill();

  if (pct > 0) {
    ctx.fillStyle = accent;
    roundedRect(ctx, barX, barY, Math.max(18, barW * pct), barH, 9);
    ctx.fill();
  }

  ctx.fillStyle = '#cbd5e1';
  ctx.font = `13px ${CARD_FONT}`;
  ctx.fillText(`XP: ${fmtNum(opts.xp)} / ${fmtNum(opts.xpNeeded)}`, barX, barY + 34);

  // Stat cards
  const stats = [
    { label: 'WALLET', value: fmtNum(opts.balance) },
    { label: 'BANK', value: fmtNum(opts.bank) },
    { label: 'MESSAGES', value: fmtNum(opts.messages) },
    { label: 'STREAK', value: `${opts.streak}d` },
    { label: 'REP', value: fmtNum(opts.reputation) }
  ];

  const cardW = 146;
  const cardH = 68;
  const gap = 12;
  const startX = 40;
  const startY = 184;

  stats.forEach((s, i) => {
    const cx = startX + i * (cardW + gap);
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    roundedRect(ctx, cx, startY, cardW, cardH, 12);
    ctx.fill();

    ctx.fillStyle = '#94a3b8';
    ctx.font = `bold 11px ${CARD_FONT}`;
    ctx.fillText(s.label, cx + 14, startY + 24);

    ctx.fillStyle = '#f8fafc';
    ctx.font = `bold 22px ${CARD_FONT}`;
    ctx.fillText(s.value, cx + 14, startY + 52);
  });

  // Badges strip
  ctx.fillStyle = '#94a3b8';
  ctx.font = `bold 12px ${CARD_FONT}`;
  ctx.fillText('BADGES', 40, 286);

  if (opts.badges.length === 0) {
    ctx.fillStyle = '#64748b';
    ctx.font = `14px ${CARD_FONT}`;
    ctx.fillText('No badges unlocked yet - stay active to earn them!', 40, 310);
  } else {
    let bx = 40;
    for (const b of opts.badges.slice(0, 6)) {
      const label = `${b.name}`;
      ctx.font = `13px ${CARD_FONT}`;
      const tw = ctx.measureText(label).width;
      const bw = tw + 24;
      if (bx + bw > width - 40) break;
      ctx.fillStyle = 'rgba(88,101,242,0.22)';
      roundedRect(ctx, bx, 294, bw, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(label, bx + 12, 313);
      bx += bw + 8;
    }
  }

  return canvas.toBuffer('image/png');
}

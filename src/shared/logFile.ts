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

import fs from 'fs';
import path from 'path';

// Rotating log file used by the bot and by the dashboard (each writes its own file name).
export class FileSink {
  private readonly dir: string;
  private readonly file: string;
  private readonly maxBytes: number;
  private readonly maxFiles: number;
  private ready = false;
  private broken = false;

  constructor(fileName = 'bot.log') {
    this.dir = process.env.LOG_DIR || path.join(process.env.DATA_PATH || './data', 'logs');
    this.file = path.join(this.dir, fileName);

    const sizeMb = Number.parseFloat(process.env.LOG_MAX_SIZE || '5');
    this.maxBytes = (Number.isFinite(sizeMb) && sizeMb > 0 ? sizeMb : 5) * 1024 * 1024;

    const files = Number.parseInt(process.env.LOG_MAX_FILES || '5', 10);
    this.maxFiles = Number.isFinite(files) && files > 0 ? files : 5;
  }

  private brokenAt = 0;

  private markBroken(): void {
    this.broken = true;
    this.brokenAt = Date.now();
  }

  private ensureDir(): boolean {
    // A full disk or a locked file is usually temporary: retry after a minute instead of never logging again.
    if (this.broken && Date.now() - this.brokenAt > 60_000) this.broken = false;
    if (this.ready) return !this.broken;
    if (this.broken) return false;
    try {
      if (!fs.existsSync(this.dir)) fs.mkdirSync(this.dir, { recursive: true });
      this.ready = true;
      return true;
    } catch {
      this.markBroken();
      return false;
    }
  }

  private rotate(): void {
    try {
      if (!fs.existsSync(this.file)) return;
      if (fs.statSync(this.file).size < this.maxBytes) return;

      const oldest = `${this.file}.${this.maxFiles}`;
      if (fs.existsSync(oldest)) fs.unlinkSync(oldest);

      for (let index = this.maxFiles - 1; index >= 1; index--) {
        const from = `${this.file}.${index}`;
        if (fs.existsSync(from)) fs.renameSync(from, `${this.file}.${index + 1}`);
      }
      fs.renameSync(this.file, `${this.file}.1`);
    } catch {
      this.markBroken();
    }
  }

  write(line: string): void {
    if (!this.ensureDir()) return;
    try {
      this.rotate();
      fs.appendFileSync(this.file, `${redact(line)}\n`, { encoding: 'utf-8', mode: 0o600 });
    } catch {
      this.markBroken();
    }
  }
}

// Last line of defence: bot tokens, bearer tokens and dashboard API keys must never reach the log file.
export function redact(text: string): string {
  return text
    .replace(/[A-Za-z0-9_-]{23,28}\.[A-Za-z0-9_-]{6,7}\.[A-Za-z0-9_-]{27,}/g, '[REDACTED_TOKEN]')
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]{16,}/gi, 'Bearer [REDACTED]')
    .replace(/\bvdb_[A-Za-z0-9]{16,}/g, 'vdb_[REDACTED]');
}

export function serialize(value: unknown): string {
  if (value === undefined) return '';
  if (value instanceof Error) return `${value.name}: ${value.message}\n${value.stack || ''}`;
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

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

import { FileSink, serialize } from '../shared/logFile.js';

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3
}

interface LogOptions {
  level?: LogLevel;
}

class Logger {
  private level: LogLevel;
  private sink?: FileSink;
  private errorSink: FileSink;

  constructor(options: LogOptions = {}) {
    this.level = options.level ?? LogLevel.INFO;
    // Everything goes to bot.log unless LOG_TO_FILE=false. Warnings and errors always also go to errors.log,
    // so a problem is still on disk when the full log is switched off.
    if (String(process.env.LOG_TO_FILE || '').toLowerCase() !== 'false') {
      this.sink = new FileSink('bot.log');
    }
    this.errorSink = new FileSink('errors.log');
  }

  private formatMessage(level: string, message: string): string {
    const timestamp = new Date().toISOString();
    return `[${timestamp}] [${level}] ${message}`;
  }

  private toFile(level: string, message: string, extras: unknown[]): void {
    const parts = extras.map(serialize).filter(Boolean);
    const line = this.formatMessage(level, message) + (parts.length ? ` ${parts.join(' ')}` : '');
    this.sink?.write(line);
    if (level === 'WARN' || level === 'ERROR') this.errorSink.write(line);
  }

  debug(message: string, ...args: unknown[]): void {
    if (this.level <= LogLevel.DEBUG) {
      console.debug(this.formatMessage('DEBUG', message), ...args);
      this.toFile('DEBUG', message, args);
    }
  }

  info(message: string, ...args: unknown[]): void {
    if (this.level <= LogLevel.INFO) {
      console.info(this.formatMessage('INFO', message), ...args);
      this.toFile('INFO', message, args);
    }
  }

  warn(message: string, ...args: unknown[]): void {
    if (this.level <= LogLevel.WARN) {
      console.warn(this.formatMessage('WARN', message), ...args);
      this.toFile('WARN', message, args);
    }
  }

  error(message: string, error?: unknown, ...args: unknown[]): void {
    if (this.level <= LogLevel.ERROR) {
      console.error(this.formatMessage('ERROR', message), error, ...args);
      this.toFile('ERROR', message, [error, ...args]);
    }
  }
}

export const logger = new Logger({
  level: process.env.NODE_ENV === 'development' ? LogLevel.DEBUG : LogLevel.INFO
});

export default Logger;

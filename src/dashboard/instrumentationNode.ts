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

/**
 * Every server-side fetch gets a default timeout. Dashboard routes call Discord in many places and
 * a hung request would otherwise hold the route (and its auth check) open forever.
 * Calls that pass their own `signal` keep it. shortcut: a Request object carrying its own signal is not honoured, none is used here.
 */
export async function registerNode(): Promise<void> {

  // Errors and warnings of the panel (failed routes, failed Discord calls, crashes) also go to <logs>/dashboard-errors.log,
  // with the same rotation and token redaction as the bot's log. The console output is unchanged.
  const { FileSink, serialize } = await import('../shared/logFile');
  const sink = new FileSink('dashboard-errors.log');
  const write = (level: string, args: unknown[]) => {
    try {
      sink.write(`[${new Date().toISOString()}] [${level}] ${args.map(serialize).filter(Boolean).join(' ')}`);
    } catch { /* logging must never break a request */ }
  };
  for (const [method, level] of [['error', 'ERROR'], ['warn', 'WARN']] as const) {
    const original = console[method].bind(console);
    console[method] = (...args: unknown[]) => { write(level, args); original(...args); };
  }
  // Next.js registers its own unhandledRejection and uncaughtException listeners and logs them through console.error, so they land in this file too.
  const original = globalThis.fetch;
  globalThis.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    original(input, init?.signal ? init : { ...init, signal: AbortSignal.timeout(30_000) })) as typeof fetch;
}

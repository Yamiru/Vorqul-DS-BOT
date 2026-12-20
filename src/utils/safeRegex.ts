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

import vm from 'vm';

const MAX_PATTERN = 300;
const MAX_INPUT = 2000;
const context = vm.createContext({ p: '', f: '', s: '' });
const script = new vm.Script('new RegExp(p, f).test(s)');

script.runInContext(context, { timeout: 1000 });

const STRIKES_TO_DISABLE = 3;
const strikes = new Map<string, number>();

export function safeRegexTest(pattern: string, flags: string, input: string, timeoutMs = 250): boolean {
  if (typeof pattern !== 'string' || pattern.length === 0 || pattern.length > MAX_PATTERN) return false;
  const cleanFlags = /^[gimsuy]*$/.test(flags) ? flags.replace(/[gy]/g, '') : 'i';
  const key = `${cleanFlags}/${pattern}`;
  if ((strikes.get(key) || 0) >= STRIKES_TO_DISABLE) return false;

  context.p = pattern;
  context.f = cleanFlags;
  context.s = String(input).slice(0, MAX_INPUT);
  try {
    return script.runInContext(context, { timeout: timeoutMs }) === true;
  } catch (error: any) {
    if (error?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') {
      if (strikes.size >= 1000) strikes.clear();
      strikes.set(key, (strikes.get(key) || 0) + 1);
    }
    return false;
  }
}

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

export interface TagVars {
  user: string;
  username: string;
  server: string;
  channel: string;
  members: number;
  args: string;
  roleIds: ReadonlySet<string>;
}

const MAX_OUTPUT = 4000;

export function renderTag(template: string, vars: TagVars): string {
  const words = vars.args.trim() ? vars.args.trim().split(/\s+/) : [];

  const holds = (condition: string): boolean => {
    if (condition === 'args') return words.length > 0;
    const role = condition.match(/^role:(\d{5,25})$/);
    return role ? vars.roleIds.has(role[1]) : false;
  };

  const withConditions = template.replace(
    /\{if:([^}]+)\}([\s\S]*?)(?:\{else\}([\s\S]*?))?\{\/if\}/g,
    (_m, condition: string, yes: string, no?: string) => (holds(condition.trim()) ? yes : no ?? '')
  );

  const text = withConditions.replace(/\{(user|username|server|channel|members|args|arg[1-9])\}/g, (_m, name: string) => {
    if (name === 'user') return vars.user;
    if (name === 'username') return vars.username;
    if (name === 'server') return vars.server;
    if (name === 'channel') return vars.channel;
    if (name === 'members') return String(vars.members);
    if (name === 'args') return vars.args.trim();
    return words[Number(name.slice(3)) - 1] ?? '';
  });

  return text.slice(0, MAX_OUTPUT);
}

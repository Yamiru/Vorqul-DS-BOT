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

/** Tally rows of `invites_tracking`: real joins vs. the bonus/penalty rows written by `/invites add|remove`. */
export function tallyInvites(rows: Array<{ inviter_id: string; invited_id?: string; bonus_invites?: number }>): Map<string, { real: number; bonus: number }> {
  const out = new Map<string, { real: number; bonus: number }>();
  for (const row of rows) {
    const entry = out.get(row.inviter_id) ?? { real: 0, bonus: 0 };
    const id = String(row.invited_id ?? '');
    if (id.startsWith('bonus_') || id.startsWith('penalty_')) entry.bonus += Number(row.bonus_invites) || 0;
    else entry.real += 1;
    out.set(row.inviter_id, entry);
  }
  return out;
}

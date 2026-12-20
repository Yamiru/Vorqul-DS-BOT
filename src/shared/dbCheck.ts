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

// Database check and repair for the three storage backends (JSON files, MySQL, SQLite).
// It only needs a small "store" per backend, so the panel, the CLI and the tests share one engine.
// Every repair first writes the rows it is about to change to <data>/auto-backups/pre-repair-<stamp>/.

import fs from 'fs';
import path from 'path';

export type Backend = 'json' | 'mysql' | 'sqlite';

export interface Issue {
  table: string;
  kind: string;
  count: number;
  detail: string;
  /** false: reported only, the engine cannot repair it safely. */
  fixable: boolean;
}

export interface Report {
  backend: Backend;
  tables: number;
  rows: number;
  issues: Issue[];
  checkedAt: string;
}

export interface RepairResult {
  fixed: Issue[];
  remaining: Issue[];
  snapshot: string | null;
}

interface Loaded {
  rows: any[] | null;
  /** Set when a JSON file cannot be used. */
  problem?: 'corrupt_file' | 'not_array';
}

export interface Store {
  backend: Backend;
  listTables(): Promise<string[]>;
  load(table: string): Promise<Loaded>;
  /** JSON: rewrite the whole table. SQL: not used, row fixes go through update/remove. */
  save?(table: string, rows: any[]): Promise<void>;
  update?(table: string, id: unknown, patch: Record<string, unknown>): Promise<void>;
  remove?(table: string, id: unknown): Promise<void>;
  columns?(table: string): Promise<string[]>;
  addColumn?(table: string, column: string, type: string): Promise<void>;
  /** Backend specific self check; returns messages for anything that is not fine. */
  integrity?(tables: string[]): Promise<Array<{ table: string; message: string }>>;
  /** JSON only: leftover temp files and the way to remove them. */
  staleTempFiles?(): string[];
  removeFile?(file: string): void;
  /** JSON only: replace an unusable table file with the best backup copy (or an empty table). Returns where it came from. */
  restoreTable?(table: string, dataPath: string): Promise<string>;
  rawTable?(table: string): string | null;
}

// Columns that must always be finite numbers.
const NUMERIC: Record<string, string[]> = {
  user_data: ['balance', 'bank', 'xp', 'total_xp', 'level', 'daily_streak', 'reputation', 'messages', 'wheel_spins'],
  game_stats: ['wins', 'losses', 'ties']
};

// Files in the JSON folder that are not database tables: the bot and the dashboard keep a status object and
// the feed state there. The check must not read them as tables, and a repair would wipe them.
const NOT_TABLES = new Set(['bot_status', 'feed_state']);

// JSON tables whose rows use their own string ids (a UUID or a random hex). Renumbering them would break lookups.
const OWN_IDS = new Set(['api_keys', 'settings_history']);

// Natural keys: one row per key.
const UNIQUE: Record<string, string[]> = {
  user_data: ['guild_id', 'user_id'],
  game_stats: ['guild_id', 'user_id', 'game_type'],
  quest_progress: ['guild_id', 'user_id']
};

// Columns added after first release. Used to add them to an old SQL database. [mysql type, sqlite type]
const REQUIRED_COLUMNS: Record<string, Record<string, [string, string]>> = {
  user_data: {
    messages: ['INT DEFAULT 0', 'INTEGER DEFAULT 0'],
    wheel_spins: ['INT DEFAULT 0', 'INTEGER DEFAULT 0'],
    total_xp: ['BIGINT DEFAULT 0', 'INTEGER DEFAULT 0'],
    bank: ['BIGINT DEFAULT 0', 'INTEGER DEFAULT 0'],
    daily_streak: ['INT DEFAULT 0', 'INTEGER DEFAULT 0']
  },
  market_items: { description: ['TEXT', 'TEXT'] },
  tickets: { first_response_at: ['VARCHAR(32)', 'TEXT'], first_responder: ['VARCHAR(32)', 'TEXT'] }
};

const REQUIRED_TABLES = [
  'user_data',
  'warnings',
  'tickets',
  'market_items',
  'game_stats',
  'quest_progress',
  'analytics_daily'
];

const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const stamp = () => new Date().toISOString().replace(/[:.]/g, '-');

interface Fix {
  table: string;
  row?: any;
  patch?: Record<string, unknown>;
  remove?: boolean;
}

interface Plan {
  issues: Map<string, Issue>;
  fixes: Fix[];
  loaded: Map<string, any[]>;
  restore: string[];
  tmpFiles: string[];
  columns: Array<{ table: string; column: string; types: [string, string] }>;
  rows: number;
  tables: number;
}

function note(plan: Plan, table: string, kind: string, detail: string, fixable: boolean, by = 1): void {
  const key = `${table}|${kind}`;
  const hit = plan.issues.get(key);
  if (hit) hit.count += by;
  else plan.issues.set(key, { table, kind, count: by, detail, fixable });
}

async function analyse(store: Store): Promise<Plan> {
  const plan: Plan = {
    issues: new Map(),
    fixes: [],
    loaded: new Map(),
    restore: [],
    tmpFiles: [],
    columns: [],
    rows: 0,
    tables: 0
  };
  const tables = await store.listTables();
  plan.tables = tables.length;

  // JSON tables are files that appear on the first write, so a missing one is normal there.
  for (const name of store.backend === 'json' ? [] : REQUIRED_TABLES) {
    if (!tables.includes(name)) {
      note(
        plan,
        name,
        'missing_table',
        'The table does not exist yet. Start the bot once, it creates missing tables.',
        false
      );
    }
  }

  for (const file of store.staleTempFiles?.() ?? []) {
    plan.tmpFiles.push(file);
    note(plan, path.basename(file), 'tmp_file', 'A leftover temporary file from an interrupted write.', true);
  }

  for (const table of tables) {
    const { rows, problem } = await store.load(table);
    if (problem || !rows) {
      plan.restore.push(table);
      note(
        plan,
        table,
        problem || 'corrupt_file',
        problem === 'not_array' ? 'The file does not hold a list of rows.' : 'The file is not valid JSON.',
        true
      );
      continue;
    }
    plan.rows += rows.length;
    plan.loaded.set(table, rows);

    // Rows that are not objects.
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        plan.fixes.push({ table, row, remove: true });
        note(plan, table, 'bad_row', 'A row that is not an object.', true);
      }
    }
    const objects = rows.filter((r) => r && typeof r === 'object' && !Array.isArray(r));

    if (store.backend === 'json' && !OWN_IDS.has(table)) {
      const seen = new Set<number>();
      let max = objects.reduce((m, r) => (Number.isInteger(r.id) && r.id > m ? r.id : m), 0);
      for (const row of objects) {
        if (!Number.isInteger(row.id) || row.id < 1 || seen.has(row.id)) {
          const kind = Number.isInteger(row.id) && row.id >= 1 ? 'duplicate_id' : 'bad_id';
          plan.fixes.push({ table, row, patch: { id: ++max } });
          note(plan, table, kind, kind === 'bad_id' ? 'Rows without a usable id.' : 'Rows sharing the same id.', true);
        } else {
          seen.add(row.id);
        }
      }
    }

    const numeric = NUMERIC[table];
    if (numeric) {
      for (const row of objects) {
        const patch: Record<string, unknown> = {};
        for (const col of numeric) {
          if (!(col in row)) continue; // a JSON row may omit a column (the bot fills the default); a SQL column that is missing is handled below
          const v = row[col];
          if (isNum(v)) continue;
          const coerced = typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN;
          patch[col] = Number.isFinite(coerced) ? coerced : 0;
        }
        if (Object.keys(patch).length) {
          plan.fixes.push({ table, row, patch });
          note(
            plan,
            table,
            'bad_number',
            `Columns that are not numbers (${Object.keys(patch).join(', ')}), set to a number or 0.`,
            true
          );
        }
        if (table === 'user_data' && ['balance', 'bank'].some((c) => isNum(row[c]) && row[c] < 0)) {
          note(plan, table, 'negative_balance', 'Members with a negative balance. Not changed automatically.', false);
        }
      }
    }

    const unique = UNIQUE[table];
    if (unique) {
      const groups = new Map<string, any[]>();
      for (const row of objects) {
        if (unique.some((c) => row[c] === undefined || row[c] === null)) continue;
        const key = unique.map((c) => String(row[c])).join('|');
        (groups.get(key) ?? groups.set(key, []).get(key)!).push(row);
      }
      const score = (r: any) =>
        Object.entries(r).reduce((s, [k, v]) => (k !== 'id' && isNum(v) ? s + Math.abs(v as number) : s), 0);
      for (const group of groups.values()) {
        if (group.length < 2) continue;
        const keep = [...group].sort((a, b) => score(b) - score(a) || (a.id ?? 0) - (b.id ?? 0))[0];
        for (const row of group) {
          if (row === keep) continue;
          plan.fixes.push({ table, row, remove: true });
          note(
            plan,
            table,
            'duplicate_key',
            `Several rows for the same ${unique.join(' + ')}. The row with the most data is kept.`,
            true
          );
        }
      }
    }

    if (table === 'market_items') {
      for (const row of objects) {
        const sold = row.sold === true ? 1 : row.sold === false ? 0 : row.sold;
        if (sold === 2 && !row.buyer_id) {
          plan.fixes.push({ table, row, patch: { sold: 0 } });
          note(plan, table, 'bad_market_state', 'Held orders without a buyer, put back on sale.', true);
        } else if (![undefined, null, 0, 1, 2, 3].includes(sold)) {
          note(plan, table, 'bad_market_state', 'Listings with an unknown state. Not changed automatically.', false);
        }
      }
    }
  }

  if (store.columns && store.addColumn) {
    for (const [table, wanted] of Object.entries(REQUIRED_COLUMNS)) {
      if (!tables.includes(table)) continue;
      const have = new Set((await store.columns(table)).map((c) => c.toLowerCase()));
      const missing = Object.entries(wanted).filter(([column]) => !have.has(column));
      for (const [column, types] of missing) plan.columns.push({ table, column, types });
      if (missing.length)
        note(
          plan,
          table,
          'missing_column',
          `Missing columns: ${missing.map(([c]) => c).join(', ')}. They can be added.`,
          true,
          missing.length
        );
    }
  }

  if (store.integrity) {
    for (const bad of await store.integrity(tables)) {
      note(
        plan,
        bad.table,
        'corrupt_table',
        `${bad.message}. Restore it from a backup (mysqldump or the .db file).`,
        false
      );
    }
  }
  return plan;
}

const report = (store: Store, plan: Plan): Report => ({
  backend: store.backend,
  tables: plan.tables,
  rows: plan.rows,
  issues: [...plan.issues.values()],
  checkedAt: new Date().toISOString()
});

export async function checkDatabase(store: Store): Promise<Report> {
  return report(store, await analyse(store));
}

export async function repairDatabase(store: Store, dataPath: string): Promise<RepairResult> {
  const plan = await analyse(store);
  const fixable = [...plan.issues.values()].filter((i) => i.fixable);
  if (fixable.length === 0) return { fixed: [], remaining: [...plan.issues.values()], snapshot: null };

  // Snapshot first: whatever the repair touches can be put back by hand.
  const touched = new Set<string>([
    ...plan.fixes.map((f) => f.table),
    ...plan.restore,
    ...plan.columns.map((c) => c.table)
  ]);
  const dir = path.join(dataPath, 'auto-backups', `pre-repair-${stamp()}`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  for (const table of touched) {
    const raw = store.rawTable?.(table);
    if (raw) fs.copyFileSync(raw, path.join(dir, `${table}.json`));
    else if (plan.loaded.has(table))
      fs.writeFileSync(path.join(dir, `${table}.json`), JSON.stringify(plan.loaded.get(table)), 'utf-8');
  }

  for (const table of plan.restore) await store.restoreTable?.(table, dataPath);

  const byTable = new Map<string, Fix[]>();
  for (const fix of plan.fixes) (byTable.get(fix.table) ?? byTable.set(fix.table, []).get(fix.table)!).push(fix);

  for (const [table, fixes] of byTable) {
    if (store.backend === 'json') {
      const rows = plan.loaded.get(table)!;
      for (const fix of fixes)
        if (fix.patch && fix.row && typeof fix.row === 'object') Object.assign(fix.row, fix.patch);
      const drop = new Set(fixes.filter((f) => f.remove).map((f) => f.row));
      await store.save!(
        table,
        rows.filter((r) => !drop.has(r))
      );
    } else {
      for (const fix of fixes) {
        if (fix.remove) await store.remove!(table, fix.row.id);
        else if (fix.patch) await store.update!(table, fix.row.id, fix.patch);
      }
    }
  }

  for (const c of plan.columns)
    await store.addColumn!(c.table, c.column, store.backend === 'mysql' ? c.types[0] : c.types[1]);
  for (const file of plan.tmpFiles) store.removeFile?.(file);

  const after = await analyse(store);
  return {
    fixed: fixable.filter((i) => !after.issues.has(`${i.table}|${i.kind}`)),
    remaining: [...after.issues.values()],
    snapshot: dir
  };
}

// ---------------------------------------------------------------- JSON files

export function jsonStore(dir: string): Store {
  const file = (t: string) => path.join(dir, `${t}.json`);
  return {
    backend: 'json',
    async listTables() {
      try {
        return fs
          .readdirSync(dir)
          .filter((f) => f.endsWith('.json'))
          .map((f) => f.slice(0, -5))
          .filter((t) => !NOT_TABLES.has(t))
          .sort();
      } catch {
        return [];
      }
    },
    async load(table) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(fs.readFileSync(file(table), 'utf-8'));
      } catch {
        return { rows: null, problem: 'corrupt_file' };
      }
      return Array.isArray(parsed) ? { rows: parsed } : { rows: null, problem: 'not_array' };
    },
    async save(table, rows) {
      const tmp = `${file(table)}.${process.pid}.repair.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(rows), 'utf-8');
      fs.renameSync(tmp, file(table));
    },
    rawTable: (table) => (fs.existsSync(file(table)) ? file(table) : null),
    staleTempFiles() {
      try {
        return fs
          .readdirSync(dir)
          .filter((f) => f.endsWith('.tmp'))
          .map((f) => path.join(dir, f))
          .filter((f) => Date.now() - fs.statSync(f).mtimeMs > 2 * 60_000);
      } catch {
        return [];
      }
    },
    removeFile: (f) => {
      try {
        fs.unlinkSync(f);
      } catch {
        /* already gone */
      }
    },
    async restoreTable(table, dataPath) {
      const root = path.join(dataPath, 'auto-backups');
      let names: string[] = [];
      try {
        names = fs
          .readdirSync(root)
          .filter((n) => /^\d{4}-\d{2}-\d{2}-\d{4}$/.test(n))
          .sort()
          .reverse();
      } catch {
        /* no backups */
      }
      if (fs.existsSync(file(table))) fs.renameSync(file(table), `${file(table)}.corrupt-${stamp()}`);
      for (const name of names) {
        const candidate = path.join(root, name, 'json', `${table}.json`);
        try {
          if (Array.isArray(JSON.parse(fs.readFileSync(candidate, 'utf-8')))) {
            fs.copyFileSync(candidate, file(table));
            return `backup ${name}`;
          }
        } catch {
          /* try the next older copy */
        }
      }
      fs.writeFileSync(file(table), '[]', 'utf-8');
      return 'empty';
    }
  };
}

// ---------------------------------------------------------------- SQL

interface SqlDriver {
  all(sql: string, params?: unknown[]): Promise<any[]>;
  run(sql: string, params?: unknown[]): Promise<void>;
}

const ident = (name: string) => {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) throw new Error(`Invalid SQL identifier: ${name}`);
  return name;
};

function sqlStore(backend: 'mysql' | 'sqlite', driver: SqlDriver): Store {
  return {
    backend,
    async listTables() {
      const rows =
        backend === 'mysql'
          ? await driver.all('SHOW TABLES')
          : await driver.all("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'");
      return rows.map((r) => String(Object.values(r)[0])).sort();
    },
    async load(table) {
      return { rows: await driver.all(`SELECT * FROM ${ident(table)}`) };
    },
    async update(table, id, patch) {
      const cols = Object.keys(patch);
      await driver.run(`UPDATE ${ident(table)} SET ${cols.map((c) => `${ident(c)} = ?`).join(', ')} WHERE id = ?`, [
        ...cols.map((c) => patch[c]),
        id
      ]);
    },
    async remove(table, id) {
      await driver.run(`DELETE FROM ${ident(table)} WHERE id = ?`, [id]);
    },
    async columns(table) {
      if (backend === 'mysql') {
        const rows = await driver.all(
          'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
          [table]
        );
        return rows.map((r) => String(r.name ?? r.COLUMN_NAME));
      }
      return (await driver.all(`PRAGMA table_info(${ident(table)})`)).map((r) => String(r.name));
    },
    async addColumn(table, column, type) {
      await driver.run(`ALTER TABLE ${ident(table)} ADD COLUMN ${ident(column)} ${type}`);
    },
    async integrity(tables) {
      const bad: Array<{ table: string; message: string }> = [];
      if (backend === 'mysql') {
        for (const table of tables) {
          const rows = await driver.all(`CHECK TABLE ${ident(table)}`);
          const worst = rows.find(
            (r) =>
              ['error', 'warning'].includes(String(r.Msg_type).toLowerCase()) ||
              (String(r.Msg_type).toLowerCase() === 'status' && String(r.Msg_text).toUpperCase() !== 'OK')
          );
          if (worst) bad.push({ table, message: String(worst.Msg_text) });
        }
      } else {
        const rows = await driver.all('PRAGMA integrity_check');
        const messages = rows.map((r) => String(Object.values(r)[0])).filter((m) => m !== 'ok');
        if (messages.length) bad.push({ table: '(database)', message: messages.slice(0, 3).join('; ') });
      }
      return bad;
    }
  };
}

/** `pool` is a mysql2/promise pool. */
export function mysqlStore(pool: { query(sql: string, params?: unknown[]): Promise<any> }): Store {
  return sqlStore('mysql', {
    all: async (sql, params) => (await pool.query(sql, params))[0] as any[],
    run: async (sql, params) => {
      await pool.query(sql, params);
    }
  });
}

/** `db` is a node:sqlite DatabaseSync. */
export function sqliteStore(db: {
  prepare(sql: string): { all(...p: any[]): any[]; run(...p: any[]): unknown };
}): Store {
  return sqlStore('sqlite', {
    all: async (sql, params = []) => db.prepare(sql).all(...params),
    run: async (sql, params = []) => {
      db.prepare(sql).run(...params);
    }
  });
}

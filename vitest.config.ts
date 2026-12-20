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
import os from 'os';
import path from 'path';
import { defineConfig } from 'vitest/config';

const resolveTsFromJs = {
  name: 'vorqul-resolve-ts-from-js',
  enforce: 'pre' as const,
  resolveId(source: string, importer?: string) {
    if (!importer || !source.startsWith('.') || !source.endsWith('.js')) return null;
    const candidate = path.resolve(path.dirname(importer), `${source.slice(0, -3)}.ts`);
    return fs.existsSync(candidate) ? candidate : null;
  },
};

export default defineConfig({
  plugins: [resolveTsFromJs],
  oxc: { jsx: { runtime: 'automatic' } },
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src/dashboard') },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Group-command tests import many command files; on a busy machine that passes 5 s.
    testTimeout: 20000,
    // Tests log warnings and errors on purpose; keep those files out of the project's data folder.
    env: { LOG_DIR: path.join(os.tmpdir(), 'vorqul-test-logs') },
  },
});

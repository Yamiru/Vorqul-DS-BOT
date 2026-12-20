#!/usr/bin/env node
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

import fs from 'node:fs';
import path from 'node:path';
import { minify } from 'terser';
import JsObfuscator from 'javascript-obfuscator';

const DIST = path.join(process.cwd(), 'dist');

const BANNER = `/*!
 * Vorqul DS BOT - https://vorqul.com - Copyright (c) Yamiru. All rights reserved.
 * Proprietary. Licensed under the Vorqul DS BOT License (see LICENSE).
 * Do not copy, modify, redistribute, deobfuscate or reverse engineer.
 */
`;

const files = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith('.js')) files.push(full);
  }
})(DIST);

let done = 0;
for (const file of files) {
  const src = fs.readFileSync(file, 'utf8');

  const min = await minify(src, {
    module: true,
    compress: { passes: 2 },
    mangle: true,
    format: { comments: false },
  });
  let code = min.code ?? src;

  const obf = JsObfuscator.obfuscate(code, {
    target: 'node',
    compact: true,
    simplify: true,
    renameGlobals: false,
    identifierNamesGenerator: 'mangled',
    stringArray: true,
    stringArrayThreshold: 0.75,
    stringArrayEncoding: ['base64'],
    controlFlowFlattening: false,
    deadCodeInjection: false,
    selfDefending: false,
    numbersToExpressions: true,
  });

  fs.writeFileSync(file, BANNER + obf.getObfuscatedCode() + '\n');
  done++;
}

console.log(`Obfuscated ${done} file(s) in dist/.`);

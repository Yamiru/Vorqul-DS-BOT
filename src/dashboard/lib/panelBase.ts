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

import type { PanelBase } from '../../shared/panelDesign';
import { translate, isLanguageCode, DEFAULT_LANGUAGE } from './i18n';

const COLORS = { applications: 0x14707a, suggestions: 0xffd700, appeals: 0x5865f2 };

export type PanelKind = keyof typeof COLORS;

/** Shared by the deploy route and the editor, so the preview shows what is posted. */
export function panelBase(kind: PanelKind, settings: any): PanelBase {
  const language = isLanguageCode(settings?.language) ? settings.language : DEFAULT_LANGUAGE;
  const text = (field: string) => translate(`panels.${kind}.${field}`, language);
  const own = (value: unknown, max: number) => String(value || '').trim().slice(0, max);
  const apps = kind === 'applications' ? settings?.applications : undefined;
  const description = kind === 'appeals' ? own(settings?.appealInfo?.instructions, 1000) : own(apps?.panelText, 1500);

  return {
    title: own(apps?.panelTitle, 256) || text('title'),
    description: description || text('description'),
    button: own(apps?.buttonLabel, 80) || text('label'),
    color: COLORS[kind],
  };
}

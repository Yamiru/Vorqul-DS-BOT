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

import type { CSSProperties } from 'react';
import { useT } from './LanguageProvider';
import MarkdownField from './MarkdownField';
import MessagePreview from './MessagePreview';
import { applyDesign, importDesign, type PanelBase, type PanelDesign } from '../../../shared/panelDesign';

export function ImportDefaults({ style, dirty, onImport }: { style: CSSProperties; dirty: boolean; onImport: () => void }) {
  const t = useT();
  return (
    <div>
      <button type="button" style={style} onClick={() => { if (!dirty || window.confirm(t('design.replace'))) onImport(); }}>
        {t('design.import')}
      </button>
    </div>
  );
}

export default function MessageDesigner({ ctx, path, value, base }: {
  ctx: Record<string, any>;
  path: string;
  value?: PanelDesign;
  base: PanelBase;
}) {
  const t = useT();
  const { btnSecondary, inputStyle, labelStyle, updateSettings, guildName } = ctx;
  const design = value || {};
  const mode = design.mode === 'text' ? 'text' : 'embed';
  const set = (key: keyof PanelDesign, next: string) => updateSettings(path, { ...design, mode, [key]: next });
  const dirty = Object.entries(design).some(([key, v]) => key !== 'mode' && v);

  const sent: any = applyDesign({
    embeds: [{ title: base.title, description: base.description, color: base.color, footer: base.footer ? { text: base.footer } : undefined, fields: base.fields }],
    components: base.button ? [{ type: 1, components: [{ type: 2, label: base.button }] }] : [],
  }, design);
  const embed = sent.embeds[0];

  const line = (key: 'title' | 'image' | 'thumbnail' | 'footer' | 'button', label: string, maxLength: number) => (
    <label style={labelStyle}>{label}
      <input type="text" maxLength={maxLength} value={design[key] || ''} onChange={(e) => set(key, e.target.value)} style={inputStyle} />
    </label>
  );

  const area = (key: 'content' | 'description', label: string, rows: number, maxLength: number) => (
    <div>
      <span style={labelStyle}>{label}</span>
      <MarkdownField insert={ctx} value={design[key] || ''} onChange={(v) => set(key, v)} rows={rows} maxLength={maxLength} style={inputStyle} />
    </div>
  );

  return (
    <div style={{ display: 'grid', gap: '10px', margin: '12px 0' }}>
      <label style={labelStyle}>{t('design.mode')}
        <select value={mode} onChange={(e) => set('mode', e.target.value)} style={inputStyle}>
          <option value="embed">{t('design.embed')}</option>
          <option value="text">{t('design.text')}</option>
        </select>
      </label>
      <ImportDefaults style={btnSecondary} dirty={dirty} onImport={() => updateSettings(path, importDesign(base, mode))} />
      {mode === 'text' ? area('content', t('tabsB.common.message'), 6, 2000) : (
        <>
          {line('title', t('tabsB.common.title'), 256)}
          {area('description', t('tabsB.common.description'), 6, 4000)}
          <label style={labelStyle}>{t('tabsB.common.color')}
            <input type="color" value={design.color || `#${base.color.toString(16).padStart(6, '0')}`} onChange={(e) => set('color', e.target.value)} style={{ ...inputStyle, height: '40px' }} />
          </label>
          <details>
            <summary style={{ ...labelStyle, cursor: 'pointer' }}>{t('design.more')}</summary>
            <div style={{ display: 'grid', gap: '10px', marginTop: '10px' }}>
              {area('content', t('design.content'), 2, 2000)}
              {line('image', t('tabsB.welcome.image'), 2000)}
              {line('thumbnail', t('tabsB.welcome.thumbnail'), 2000)}
              {line('footer', t('tabsB.welcome.footer'), 2048)}
            </div>
          </details>
        </>
      )}
      {base.button && line('button', t('tabsB.common.buttonText'), 80)}
      <MessagePreview
        text={sent.content}
        serverName={guildName}
        button={sent.components[0]?.components[0]?.label}
        embed={embed && {
          enabled: true,
          title: embed.title,
          description: embed.description,
          color: `#${Number(embed.color || 0).toString(16).padStart(6, '0')}`,
          image: embed.image?.url,
          thumbnail: embed.thumbnail?.url,
          footer: embed.footer?.text,
          fields: embed.fields,
        }}
      />
    </div>
  );
}

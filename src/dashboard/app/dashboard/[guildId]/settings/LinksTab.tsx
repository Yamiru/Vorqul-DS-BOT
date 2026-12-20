'use client';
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

import { useEffect, useState } from 'react';
import Icon from '../../../components/Icon';
import { useT } from '../../../components/LanguageProvider';
import { TabToolbar } from '../../../components/TabToolbar';

interface LinkEntry {
  name: string;
  url: string;
  description?: string;
}

const card: React.CSSProperties = { backgroundColor: 'var(--raised)', borderRadius: '6px', padding: '18px', border: '1px solid var(--border)', marginBottom: '16px' };
const muted: React.CSSProperties = { color: 'var(--muted)', fontSize: '12px' };
const input: React.CSSProperties = { backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text)', padding: '9px 12px', width: '100%' };
const btn: React.CSSProperties = { backgroundColor: 'var(--accent)', color: 'white', border: 'none', borderRadius: '6px', padding: '10px 16px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' };
const btnSecondary: React.CSSProperties = { backgroundColor: 'var(--border)', color: 'var(--text)', border: 'none', borderRadius: '6px', padding: '10px 16px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' };
const btnDanger: React.CSSProperties = { background: 'none', border: '1px solid var(--danger)', color: 'var(--danger)',borderRadius: '6px', padding: '6px 10px', fontSize: '12px', cursor: 'pointer' };

export default function LinksTab({ guildId }: { guildId: string }) {
  const t = useT();
  const [links, setLinks] = useState<LinkEntry[]>([]);
  const [linksEnabled, setLinksEnabled] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState(false);
  // A failed load leaves the list empty; saving then would wipe the stored links.
  const [loadFailed, setLoadFailed] = useState(false);

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const res = await fetch(`/api/guilds/${guildId}/links`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLoadFailed(false);
      setLinks(Array.isArray(data.links) ? data.links : []);
      setLinksEnabled(data.linksEnabled !== false);
    } catch (error) {
      console.debug('LinksTab: suppressed error', error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, [guildId]);

  const addLink = () => setLinks([...links, { name: '', url: '', description: '' }]);
  const removeLink = (i: number) => setLinks(links.filter((_, idx) => idx !== i));
  const updateLink = (i: number, field: keyof LinkEntry, value: string) => {
    const next = [...links];
    next[i] = { ...next[i], [field]: value };
    setLinks(next);
  };

  const save = async () => {
    if (loadFailed) { setSaveError(true); return; }
    setSaving(true);
    setSaved(false);
    setSaveError(false);
    try {
      const clean = links.filter(l => l.name.trim() && l.url.trim());
      const res = await fetch(`/api/guilds/${guildId}/links`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ links: clean, linksEnabled })
      });
      if (res.ok) {
        const data = await res.json();
        setLinks(data.links || clean);
        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      } else {
        setSaveError(true);
      }
    } catch (error) {
      console.debug('LinksTab: save failed', error);
      setSaveError(true);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p style={muted}>{t('cfg.links.loading')}</p>;

  return (
    <div>
      <div style={card}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px', gap: '12px', flexWrap: 'wrap' }}>
          <h3 style={{ color: 'var(--text)',fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icon name="link" size={18} /> {t('cfg.links.title')}
          </h3>
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text)', fontSize: '13px', cursor: 'pointer' }}>
              <input type="checkbox" checked={linksEnabled} onChange={(e) => setLinksEnabled(e.target.checked)} style={{ accentColor: 'var(--accent)' }} />
              {t('cfg.links.moduleEnabled')}
            </label>
            <TabToolbar onRefresh={() => load(true)} refreshing={refreshing} />
          </div>
        </div>
        <p style={{ ...muted, marginBottom: '16px' }}>
          {t('cfg.links.descBefore')} <code>/links</code> {t('cfg.links.descAfter')}
        </p>

        <div style={{ display: 'grid', gap: '12px' }}>
          {links.map((link, i) => (
            <div key={i} style={{ border: '1px solid var(--border)', borderRadius: '8px', backgroundColor: 'var(--bg)', padding: '12px', display: 'grid', gap: '10px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <input style={input} placeholder={t('cfg.links.namePlaceholder')} value={link.name} maxLength={80} onChange={(e) => updateLink(i, 'name', e.target.value)} />
                <input style={input} placeholder="https://example.com" value={link.url} maxLength={512} onChange={(e) => updateLink(i, 'url', e.target.value)} />
              </div>
              <input style={input} placeholder={t('cfg.links.descPlaceholder')} value={link.description || ''} maxLength={200} onChange={(e) => updateLink(i, 'description', e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" style={btnDanger} onClick={() => removeLink(i)}>
                  <Icon name="trash" size={12} /> {t('cfg.links.remove')}
                </button>
              </div>
            </div>
          ))}
          {links.length === 0 && <p style={{ ...muted, textAlign: 'center', padding: '12px 0' }}>{t('cfg.links.empty')}</p>}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '16px', flexWrap: 'wrap' }}>
          <button type="button" style={btnSecondary} onClick={addLink} disabled={links.length >= 25}>
            <Icon name="plus" size={12} /> {t('cfg.links.add')}
          </button>
          <button type="button" style={{ ...btn, opacity: saving ? 0.6 : 1 }} onClick={save} disabled={saving}>
            {saving ? t('common.saving') : t('common.save')}
          </button>
          {saved && <span style={{ color: 'var(--ok)', fontSize: '13px' }}><Icon name="check" size={14} style={{ marginRight: 4, verticalAlign: '-2px' }} />{t('common.saved')}</span>}
          {saveError && <span style={{ color: 'var(--danger)', fontSize: '13px' }}>{t('sx.settings.saveError')}</span>}
          {links.length >= 25 && <span style={muted}>{t('cfg.links.max')}</span>}
        </div>
      </div>
    </div>
  );
}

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


import { useEffect, useMemo, useState } from 'react';
import { useT } from '../../../components/LanguageProvider';
import { TabToolbar } from '../../../components/TabToolbar';
import Icon, { gameIcon } from '../../../components/Icon';
import {
  FEATURES,
  FEATURE_GROUPS,
  normalizeScope,
  type ChannelScope,
  type ScopeMode,
} from '../../../../lib/channelScope';

interface Channel { id: string; name: string; type: number; parentId: string | null }

const CHANNEL_TYPE_TEXT = [0, 5, 15];
const CHANNEL_TYPE_VOICE = [2, 13];
const CHANNEL_TYPE_CATEGORY = 4;

const card: React.CSSProperties = { backgroundColor: 'var(--raised)', borderRadius: '6px', padding: '18px', border: '1px solid var(--border)', marginBottom: '16px' };
const h3: React.CSSProperties = { color: 'var(--text)', marginBottom: '12px', fontWeight: 600, fontSize: '15px' };
const muted: React.CSSProperties = { color: 'var(--muted)', fontSize: '12px' };
const input: React.CSSProperties = { backgroundColor: 'var(--bg)', border: '1px solid var(--border)', borderRadius: '6px', color: 'var(--text)', padding: '9px 12px', width: '100%' };
const btn: React.CSSProperties = { backgroundColor: 'var(--accent)', color: 'white', border: 'none', borderRadius: '6px', padding: '10px 20px', fontSize: '13px', fontWeight: 600, cursor: 'pointer' };
const modeBtn = (active: boolean): React.CSSProperties => ({
  padding: '6px 10px', borderRadius: '6px', fontSize: '11px', fontWeight: 600, cursor: 'pointer', border: 'none',
  backgroundColor: active ? 'var(--accent)' : 'var(--border)', color: active ? 'white' : 'var(--text-soft)',
});
const chip: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12px', color: 'var(--text)', padding: '6px 8px', borderRadius: '6px', cursor: 'pointer' };

function channelMark(type: number) {
  if (type === CHANNEL_TYPE_CATEGORY) return <Icon name="chevronRight" size={12} />;
  if (CHANNEL_TYPE_VOICE.includes(type)) return <Icon name="mic" size={12} />;
  return '#';
}

export default function ChannelsTab({ guildId, group: onlyGroup }: { guildId: string; group?: string }) {
  const t = useT();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [scopes, setScopes] = useState<Record<string, ChannelScope>>({});
  const [openFeature, setOpenFeature] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  // When the scopes could not be loaded, saving would replace the real ones with an empty list.
  const [loadFailed, setLoadFailed] = useState(false);

  const modeLabel: Record<ScopeMode, string> = { all: t('scope.all'), only: t('scope.only'), except: t('scope.except') };

  const load = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    try {
      const [scopeRes, chanRes] = await Promise.all([
        fetch(`/api/guilds/${guildId}/channelscopes`, { cache: 'no-store' }),
        fetch(`/api/guilds/${guildId}/channels`, { cache: 'no-store' }),
      ]);
      if (!scopeRes.ok) { setLoadFailed(true); return; }
      setLoadFailed(false);
      const scopeData = await scopeRes.json();
      const chanData = await chanRes.json().catch(() => []);
      setChannels(Array.isArray(chanData) ? chanData : []);
      const normalized: Record<string, ChannelScope> = {};
      for (const [key, value] of Object.entries(scopeData.channelScopes || {})) {
        normalized[key] = normalizeScope(value as any);
      }
      setScopes(normalized);
    } catch (error) {
      console.debug('ChannelsTab: suppressed error', error);
      setLoadFailed(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { load(); }, [guildId]);

  const categories = useMemo(() => channels.filter((c) => c.type === CHANNEL_TYPE_CATEGORY), [channels]);

  const nameOf = useMemo(() => {
    const map = new Map(channels.map((c) => [c.id, c]));
    return (id: string) => {
      const channel = map.get(id);
      if (!channel) return `? (${id})`;
      return <>{channelMark(channel.type)} {channel.name}</>;
    };
  }, [channels]);

  const scopeOf = (key: string): ChannelScope => scopes[key] || { mode: 'all', channels: [] };

  const setMode = (key: string, mode: ScopeMode) => {
    setScopes((prev) => {
      const current = prev[key] || { mode: 'all', channels: [] };
      const next = { ...prev };
      if (mode === 'all') delete next[key];
      else next[key] = { mode, channels: current.channels };
      return next;
    });
  };

  const toggleChannel = (key: string, channelId: string) => {
    setScopes((prev) => {
      const current = prev[key] || { mode: 'only' as ScopeMode, channels: [] };
      const listed = current.channels.includes(channelId);
      const nextChannels = listed ? current.channels.filter((c) => c !== channelId) : [...current.channels, channelId];
      const next = { ...prev };
      if (current.mode === 'all' && nextChannels.length === 0) delete next[key];
      else next[key] = { mode: current.mode === 'all' ? 'only' : current.mode, channels: nextChannels };
      return next;
    });
  };

  const setAllChannels = (key: string, ids: string[], select: boolean) => {
    setScopes((prev) => {
      const current = prev[key] || { mode: 'only' as ScopeMode, channels: [] };
      return { ...prev, [key]: { mode: current.mode === 'all' ? 'only' : current.mode, channels: select ? ids : [] } };
    });
  };

  const save = async () => {
    if (loadFailed) { setSaveError(t('cfg.common.networkError')); return; }
    setSaving(true);
    setSaved(false);
    setSaveError(null);
    try {
      const res = await fetch(`/api/guilds/${guildId}/channelscopes`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelScopes: scopes }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSaveError(err.error || t('cfg.common.saveFailed', { status: res.status }));
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (error) {
      console.error('ChannelsTab: save failed', error);
      setSaveError(t('cfg.common.networkError'));
    } finally {
      setSaving(false);
    }
  };

  const pickableFor = (channelType: 'text' | 'voice' | 'any'): Channel[] => {
    if (channelType === 'text') return channels.filter((c) => CHANNEL_TYPE_TEXT.includes(c.type));
    if (channelType === 'voice') return channels.filter((c) => CHANNEL_TYPE_VOICE.includes(c.type));
    return channels.filter((c) => CHANNEL_TYPE_TEXT.includes(c.type) || CHANNEL_TYPE_VOICE.includes(c.type));
  };

  const visibleFeatures = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const features = onlyGroup ? FEATURES.filter((f) => f.group === onlyGroup) : FEATURES;
    if (!needle) return features;
    return features.filter((f) => t(f.label).toLowerCase().includes(needle) || f.key.toLowerCase().includes(needle) || t(f.description).toLowerCase().includes(needle));
  }, [filter, onlyGroup, t]);

  if (loading) return <p style={muted}>{t('common.loading')}</p>;

  const restrictedCount = Object.keys(scopes).length;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px', gap: '12px' }}>
        <h3 style={{ color: 'var(--text)', fontWeight: 600 }}>{t('scope.title')}</h3>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={muted}>{restrictedCount === 0 ? t('scope.nothingRestricted') : `${t('scope.restricted')}: ${restrictedCount}`}</span>
          <TabToolbar onRefresh={() => load(true)} refreshing={refreshing} />
        </div>
      </div>
      <p style={{ ...muted, marginBottom: '16px' }}>{t('scope.subtitle')}</p>

      <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={t('common.search')} style={{ ...input, marginBottom: '16px' }} />

      <div style={{ ...card, marginBottom: '16px' }}>
        <p style={{ ...muted, marginBottom: '4px' }}>{t('scope.hintModes')}</p>
        <p style={muted}>{t('scope.hintCategory')}</p>
      </div>

      {FEATURE_GROUPS.map((group) => {
        const groupFeatures = visibleFeatures.filter((f) => f.group === group);
        if (groupFeatures.length === 0) return null;

        return (
          <div key={group} style={card}>
            <h3 style={h3}>{t(group)}</h3>
            <div style={{ display: 'grid', gap: '10px' }}>
              {groupFeatures.map((feature) => {
                const scope = scopeOf(feature.key);
                const isOpen = openFeature === feature.key;
                const pickable = pickableFor(feature.channelType);

                return (
                  <div key={feature.key} style={{ border: '1px solid var(--border)', borderRadius: '8px', padding: '12px', backgroundColor: 'var(--bg)' }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px' }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ color: 'var(--text)', fontSize: '13px', fontWeight: 500 }}>{feature.key.startsWith('games.') && <Icon name={gameIcon(feature.key.slice(6))} size={14} style={{ marginRight: 6, verticalAlign: '-2px', color: 'var(--link)' }} />}{t(feature.label)}</div>
                        <div style={{ color: 'var(--muted)',fontSize: '11px' }}>{t(feature.description)}</div>
                      </div>
                      <div style={{ display: 'flex', gap: '4px', flexShrink: 0 }}>
                        {(['all', 'only', 'except'] as ScopeMode[]).map((mode) => (
                          <button key={mode} type="button" onClick={() => setMode(feature.key, mode)} style={modeBtn(scope.mode === mode)}>
                            {modeLabel[mode]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {scope.mode !== 'all' && (
                      <div style={{ marginTop: '10px' }}>
                        <button type="button" onClick={() => setOpenFeature(isOpen ? null : feature.key)} style={{ color: 'var(--link)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '11px', padding: 0 }}>
                          {isOpen ? t('scope.hide') : t('scope.pick')}{scope.channels.length > 0 && ` (${scope.channels.length})`}
                        </button>

                        {scope.channels.length > 0 && !isOpen && (
                          <div style={{ marginTop: '8px', display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                            {scope.channels.map((id) => (
                              <span key={id} style={{ fontSize: '11px', backgroundColor: 'var(--raised)', color: 'var(--text)', padding: '4px 8px', borderRadius: '4px' }}>{nameOf(id)}</span>
                            ))}
                          </div>
                        )}

                        {scope.mode === 'only' && scope.channels.length === 0 && (
                          <p style={{ marginTop: '8px', fontSize: '11px', color: 'var(--warn)' }}>{t('scope.emptyWarning')}</p>
                        )}

                        {isOpen && (
                          <>
                            <div style={{ display: 'flex', gap: '12px', marginTop: '8px' }}>
                              <button type="button" onClick={() => setAllChannels(feature.key, pickable.map((c) => c.id), true)} style={{ color: 'var(--link)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '11px', padding: 0 }}>{t('common.selectAll')}</button>
                              <button type="button" onClick={() => setAllChannels(feature.key, [], false)} style={{ color: 'var(--muted)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '11px', padding: 0 }}>{t('common.clear')}</button>
                            </div>
                            <div style={{ marginTop: '8px', maxHeight: '280px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px', padding: '8px', display: 'grid', gap: '10px' }}>
                              {categories.length > 0 && (
                                <div>
                                  <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)', marginBottom: '4px' }}>{t('scope.categories')}</div>
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2px' }}>
                                    {categories.map((c) => (
                                      <label key={c.id} style={chip}>
                                        <input type="checkbox" checked={scope.channels.includes(c.id)} onChange={() => toggleChannel(feature.key, c.id)} style={{ accentColor: 'var(--accent)' }} />
                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{channelMark(c.type)} {c.name}</span>
                                      </label>
                                    ))}
                                  </div>
                                </div>
                              )}
                              <div>
                                <div style={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted)', marginBottom: '4px' }}>{t('scope.channels')}</div>
                                {pickable.length === 0 ? (
                                  <p style={{ ...muted, padding: '0 8px' }}>{t('scope.noChannels')}</p>
                                ) : (
                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2px' }}>
                                    {pickable.map((c) => (
                                      <label key={c.id} style={chip}>
                                        <input type="checkbox" checked={scope.channels.includes(c.id)} onChange={() => toggleChannel(feature.key, c.id)} style={{ accentColor: 'var(--accent)' }} />
                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{channelMark(c.type)} {c.name}</span>
                                      </label>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        {saveError && <span style={{ color: 'var(--danger)',fontSize: '13px' }}><Icon name="warnings" size={14} style={{ marginRight: 6, verticalAlign: '-2px' }} />{saveError}</span>}
        {!saveError && saved && <span style={{ color: 'var(--ok)', fontSize: '13px' }}>{t('common.saved')} <Icon name="check" size={14} style={{ verticalAlign: '-2px' }} /></span>}
        <button type="button" onClick={save} disabled={saving} style={{ ...btn, opacity: saving ? 0.6 : 1 }}>
          {saving ? t('common.saving') : t('common.save')}
        </button>
      </div>
    </div>
  );
}

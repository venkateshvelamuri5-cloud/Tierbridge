'use client';
import { useEffect, useId, useState } from 'react';
import Link from 'next/link';
import { publicDb } from '@/lib/supabase';
import { Icon } from './kit';

type Hit = { slug: string; name: string; city: string };

// Turns what people type or paste into something the name/city search can match:
// "tierbridge.in/sai-residency" or "sai-residency" become "sai residency".
export const searchText = (v: string) =>
  v.trim().replace(/^https?:\/\//i, '').replace(/^(www\.)?[a-z0-9.-]*tierbridge[a-z0-9.-]*\//i, '').replace(/[/?#].*$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim();

/* "Find my society": search by society name or city and go to its sign-in page.
   Shows only the society's name, city and sign-in link, never anything about residents. */
export function FindSociety({ compact = false, autoFocus = false }: { compact?: boolean; autoFocus?: boolean }) {
  const id = useId();
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const term = searchText(q);
    if (term.length < 2) { setHits(null); setFailed(false); return; }
    setBusy(true);
    let live = true;
    const t = setTimeout(async () => {
      const { data, error } = await publicDb().rpc('search_societies', { q: term });
      if (!live) return;
      setBusy(false); setFailed(!!error);
      setHits(error ? null : ((data || []) as any[]).map((r) => ({ slug: r.slug, name: r.name, city: r.city })));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  return (
    <div className={`s-find ${compact ? 'compact' : ''}`} role="search">
      <label htmlFor={id} className="s-find-label"><Icon name="search" size={18} /> Find my society</label>
      <div className="s-search">
        <Icon name="search" size={20} />
        <input id={id} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Society name or city" autoComplete="off" autoCapitalize="none" spellCheck={false} autoFocus={autoFocus} enterKeyHint="search" aria-describedby={`${id}-hint`} />
        {busy && <span className="s-find-busy" aria-hidden="true" />}
      </div>
      <p id={`${id}-hint`} className="s-find-hint">Forgot your society’s link? Type its name or your city, then tap it to sign in.</p>
      <div aria-live="polite">
        {hits && hits.length > 0 && (
          <ul className="s-results">
            {hits.map((r) => (
              <li key={r.slug}>
                <Link href={`/${r.slug}`}><span><b>{r.name}</b><small>{r.city} · tierbridge.in/{r.slug}</small></span><span className="s-go">Sign in <Icon name="arrow" size={18} /></span></Link>
              </li>
            ))}
          </ul>
        )}
        {hits && hits.length === 0 && !busy && <p className="s-empty">No society matches “{searchText(q)}”. Try fewer letters, or your city. Not on Tierbridge yet? <Link href="/start">Set it up free</Link>.</p>}
        {failed && <p className="s-empty">Couldn’t search right now. Check your connection and try again.</p>}
      </div>
    </div>
  );
}

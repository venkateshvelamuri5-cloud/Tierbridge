'use client';
import '../site.css';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { db, friendly, must, publicRpc, publicRpcOnce } from '@/lib/supabase';
import { loginEmail, PRICE_PER_FLAT, TRIAL_MONTHS } from '@/lib/config';
import { isAutofill, slugify, slugInput } from '@/lib/format';
import { allNumbers, clone, duplicates, flatCount, Layout, LayoutEditor, numbersFor } from '@/components/LayoutEditor';
import { BUILT_IN_TEMPLATES } from '@/lib/templates';
import { Icon, SiteNav, TRIAL } from '@/components/site/kit';
import { FindSociety } from '@/components/site/FindSociety';

const STEPS = ['Your building', 'Your society', 'Your account'];

/* A small drawing of a layout: one tower per block, one row of windows per floor. */
function MiniBuilding({ layout }: { layout: Layout }) {
  const blocks = layout.blocks.slice(0, 4);
  return (
    <div className="st-mini" aria-hidden="true">
      {blocks.map((b, bi) => {
        const per = Math.max(1, Math.min(b.perFloor, 8));
        const rows = Math.max(1, Math.min(b.floors + (b.top ? 1 : 0), 14));
        return (
          <div key={bi} className="blk" style={{ gridTemplateColumns: `repeat(${per}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)`, height: `${Math.min(100, 34 + rows * 9)}%`, maxWidth: per * 14 + (per - 1) * 2 }}>
            {Array.from({ length: rows * per }, (_, i) => {
              const row = Math.floor(i / per);
              const isTop = !!b.top && row === 0;
              if (isTop && i % per >= Math.min(b.top!.count, per)) return <span key={i} />;
              return <i key={i} className={(i * 7 + bi * 3) % 5 === 0 ? 'off' : ''} />;
            })}
          </div>
        );
      })}
    </div>
  );
}

/* The chosen layout, floor by floor, with every flat number, so people can check it matches their building. */
function LayoutPreview({ layout }: { layout: Layout }) {
  return (
    <div className="st-preview">
      {layout.blocks.map((b, bi) => {
        const nums = numbersFor(b);
        const floors: { label: string; flats: string[] }[] = [];
        for (let f = b.start; f < b.start + b.floors; f++) {
          const i = (f - b.start) * b.perFloor;
          floors.push({ label: f === 0 ? 'G' : `F${f}`, flats: nums.slice(i, i + b.perFloor) });
        }
        if (b.top) floors.push({ label: `F${b.top.floor}`, flats: nums.slice(b.floors * b.perFloor) });
        return (
          <figure key={bi} className="st-tower">
            {layout.blocks.length > 1 && <figcaption>{b.name}</figcaption>}
            <div className="st-floors">
              {floors.reverse().map((fl) => (
                <div key={fl.label} className="st-floor">
                  <span className="fno">{fl.label}</span>
                  {fl.flats.map((n) => <span key={n} className="flat">{n}</span>)}
                </div>
              ))}
              {b.start > 0 && <div className="st-floor stilt"><span className="fno">P</span><span className="park">Parking</span></div>}
            </div>
          </figure>
        );
      })}
    </div>
  );
}

export default function Start() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const [builtIn, setBuiltIn] = useState(false);
  const [step, setStep] = useState(0);
  const [reached, setReached] = useState(0);
  const [templates, setTemplates] = useState<any[] | null>(null);
  const [tpl, setTpl] = useState<any>(null);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [name, setName] = useState('');
  const [city, setCity] = useState('Visakhapatnam');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugFree, setSlugFree] = useState<boolean | null>(null);
  const [slugCheckFailed, setSlugCheckFailed] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // If the list can't be loaded, fall back to the built-in layouts so sign-up still works.
    publicRpc('public_templates').then(({ data, error }) => {
      if (error || !data?.length) { setBuiltIn(true); setTemplates(BUILT_IN_TEMPLATES); }
      else setTemplates(data);
    });
  }, []);
  useEffect(() => {
    const s = slug.replace(/-+$/, '');
    if (!s) { setSlugFree(null); return; }
    setSlugFree(null); setSlugCheckFailed(false);
    const t = setTimeout(async () => {
      const { data, error } = await publicRpc('slug_available', { p_slug: s });
      setSlugFree(error ? null : !!data);
      if (error) setSlugCheckFailed(true);
    }, 300);
    return () => clearTimeout(t);
  }, [slug]);

  const flats = useMemo(() => (layout ? allNumbers(layout) : []), [layout]);
  const count = flats.length;

  function check(s: number): string {
    const f = formRef.current ? new FormData(formRef.current) : new FormData();
    const v = (k: string) => String(f.get(k) || '').trim();
    if (s >= 0) {
      if (!layout) return 'Pick the layout closest to your building.';
      if (duplicates(layout).length) return 'Some flat numbers repeat. Give each block its own prefix.';
    }
    if (s >= 1) {
      if (!name.trim()) return 'Enter your society’s name.';
      if (!city.trim()) return 'Enter your city.';
      if (!slug) return 'Choose a sign-in link for your society.';
      if (slugFree === false) return 'That link is taken. Try adding your area, like sai-residency-mvp.';
      // If the check itself fails, carry on: sign-up refuses a taken link anyway and says so.
      if (slugFree !== true && !slugCheckFailed) return 'Checking the link. Try again in a moment.';
    }
    if (s >= 2) {
      if (!v('flat')) return 'Choose your flat.';
      if (v('full_name').length < 2) return 'Enter your name.';
      if (v('phone').replace(/\D/g, '').length < 10) return 'Enter a 10-digit mobile number.';
      if (v('p1').length < 8) return 'Choose a password of at least 8 characters.';
      if (v('p1') !== v('p2')) return 'The two passwords don’t match.';
      if (f.get('agree') !== 'on') return 'Confirm that you’re an owner or committee member of this society.';
    }
    return '';
  }

  function go(to: number) {
    setErr('');
    setStep(to);
    setReached((r) => Math.max(r, to));
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  function next() {
    const e = check(step);
    if (e) { setErr(e); return; }
    go(step + 1);
  }

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (step < 2) { next(); return; }
    const problem = check(2);
    if (problem) { setErr(problem); return; }
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) || '').trim();
    setErr(''); setBusy(true);
    try {
      const res = must(await publicRpcOnce('self_signup', {
        p_name: name.trim(), p_slug: slug.replace(/-+$/, ''), p_city: city.trim(), p_template: (!builtIn && tpl?.id) || null, p_layout: layout,
        p_my_flat: v('flat'), p_password: v('p1'), p_full_name: v('full_name'), p_phone: v('phone'), p_email: v('email') || null,
      })) as any[];
      const r = res[0];
      // Sign out any old session in this browser first, so the new admin login replaces it cleanly.
      await db().auth.signOut({ scope: 'local' }).catch(() => {});
      must(await db().auth.signInWithPassword({ email: loginEmail(r.slug, r.login_id), password: v('p1') }) as any);
      router.push(`/${r.slug}?welcome=1`);
    } catch (e2: any) {
      console.error(e2);
      setBusy(false);
      if (/already taken|societies_slug|duplicate key/i.test(`${e2?.message} ${e2?.details}`)) {
        setSlugFree(false); go(1); setErr('That sign-in link is taken. Try adding your area, like sai-residency-mvp.'); return;
      }
      setErr(friendly(e2));
    }
  }

  const choose = (t: any) => {
    setTpl(t); setLayout(clone(t.layout)); setErr('');
    // On a phone the drawing of the chosen building is below the list, so bring it into view.
    requestAnimationFrame(() => previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }));
  };

  return (
    <div className="site">
      <SiteNav links={false} />
      <main className="st-main">
        <div className="st-head">
          <p className="s-pill"><span className="s-live" /> {TRIAL} · no card needed</p>
          <h1 style={{ marginTop: 16 }}>Set up your society</h1>
          <p>Three short steps. Every flat gets its own login and you become the first admin. Free for {TRIAL_MONTHS} months, then ₹{PRICE_PER_FLAT} per flat per year.</p>
        </div>

        <div ref={topRef} style={{ scrollMarginTop: 80, minWidth: 0 }}>
          <ol className="st-progress" aria-label="Steps">
            {STEPS.map((s, i) => (
              <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''}>
                <button type="button" disabled={i > reached} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>
                  <span className="bar" />{i + 1}. {s}
                </button>
              </li>
            ))}
          </ol>

          <form ref={formRef} onSubmit={submit} noValidate className="st-card">
            {/* Step 1: building */}
            <section className="st-step" hidden={step !== 0}>
              <h2>Which layout is closest to your building?</h2>
              <p className="s-sub">Pick one now. You can change floors, flats per floor and numbering next.</p>
              {templates === null ? (
                <div className="st-tpls" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="st-tpl" style={{ height: 150, opacity: .5 }} />)}</div>
              ) : (
                <div className="st-tpls">
                  {templates.map((t) => (
                    <button key={t.id} type="button" className="st-tpl" aria-pressed={tpl?.id === t.id} onClick={() => choose(t)}>
                      <MiniBuilding layout={t.layout} />
                      <b>{t.name}</b>
                      {t.description && <small>{t.description}</small>}
                      <span className="n">{flatCount(t.layout)} flats</span>
                    </button>
                  ))}
                </div>
              )}
              {layout && (
                <div ref={previewRef} className="st-chosen" style={{ scrollMarginTop: 16 }} aria-live="polite">
                  <h3>Your building: {count} flat{count === 1 ? '' : 's'}{tpl?.name ? <small> · based on {tpl.name}</small> : null}</h3>
                  <p className="s-sub">Check the flat numbers. Change anything that doesn’t match below.</p>
                  <LayoutPreview layout={layout} />
                  <details className="st-adjust">
                    <summary>Adjust floors, flats per floor or numbering</summary>
                    <LayoutEditor layout={layout} onChange={setLayout} />
                  </details>
                </div>
              )}
            </section>

            {/* Step 2: society */}
            <section className="st-step" hidden={step !== 1}>
              <h2>Tell us about your society</h2>
              <p className="s-sub">Residents will see this name when they sign in.</p>
              <div className="st-grid">
                <label className="s-field full"><span>Society or apartment name</span>
                  <input type="text" value={name} placeholder="e.g. Sai Residency" onChange={(e) => { setName(e.target.value); if (!slugEdited) setSlug(slugify(e.target.value)); }} autoComplete="organization" />
                </label>
                <label className="s-field"><span>City</span><input type="text" value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level2" /></label>
                <label className="s-field"><span>Sign-in link</span>
                  <input type="text" name="society_link" value={slug} placeholder="sai-residency" onChange={(e) => { if (isAutofill(e)) return; setSlugEdited(true); setSlug(slugInput(e.target.value)); }} onBlur={() => setSlug((x) => x.replace(/-+$/, ''))} autoComplete="off" autoCapitalize="none" spellCheck={false} />
                </label>
                <p className="full st-addr" aria-live="polite">
                  {slug ? <>Residents will sign in at <b>tierbridge.in/{slug}</b>{' '}
                    {slugFree === true && <span className="st-ok">✓ available</span>}
                    {slugFree === false && <span className="st-bad">✗ taken, try adding your area</span>}
                    {slugFree === null && !slugCheckFailed && <span>checking…</span>}
                    {slugCheckFailed && <span>we’ll confirm it’s free when you finish</span>}</> : 'Filled in from the name. Lowercase letters, numbers and hyphens.'}
                </p>
              </div>
            </section>

            {/* Step 3: account */}
            <section className="st-step" hidden={step !== 2}>
              <h2>Create your admin login</h2>
              <p className="s-sub">You’ll sign in as the owner of your flat and become the first admin. You can add more admins later.</p>
              <div className="st-grid">
                <label className="s-field"><span>Your flat</span>
                  <select name="flat" defaultValue=""><option value="" disabled>Choose your flat</option>{flats.map((n) => <option key={n} value={n}>{n}</option>)}</select>
                </label>
                <label className="s-field"><span>Your name</span><input type="text" name="full_name" autoComplete="name" /></label>
                <label className="s-field"><span>Mobile number</span><input type="tel" name="phone" autoComplete="tel" inputMode="tel" placeholder="10 digits" /></label>
                <label className="s-field"><span>Email <i>(optional)</i></span><input type="email" name="email" autoComplete="email" /><small>For trial reminders.</small></label>
                <label className="s-field st-pass"><span>Choose a password</span><input type={showPw ? 'text' : 'password'} name="p1" autoComplete="new-password" minLength={8} placeholder="At least 8 characters" />
                  <button type="button" onClick={() => setShowPw(!showPw)} aria-pressed={showPw}>{showPw ? 'Hide' : 'Show'}</button>
                </label>
                <label className="s-field"><span>Type it again</span><input type={showPw ? 'text' : 'password'} name="p2" autoComplete="new-password" /></label>
                <label className="st-check full"><input type="checkbox" name="agree" /> <span>I’m an owner or committee member of this society. Residents’ names and the numbers they add will be visible to others in the society (admins can change this).</span></label>
              </div>
            </section>

            <p role="alert" className="s-err" style={{ marginTop: 16 }}>{err}</p>
            <div className="st-nav">
              {step > 0 && <button type="button" className="s-btn ghost" onClick={() => go(step - 1)}>Back</button>}
              {step < 2 ? (
                <button type="submit" className="s-btn primary big">Continue <Icon name="arrow" size={20} /></button>
              ) : (
                <button type="submit" className="s-btn primary big" disabled={busy}>
                  {busy ? <><span className="st-busy" aria-hidden="true" /> Setting up…</> : `Start free${count ? ` for ${count} flats` : ''}`}
                </button>
              )}
            </div>
          </form>
        </div>

        <aside className="st-aside">
          <div className="st-sum" aria-live="polite">
            <h3>Your society</h3>
            <p className="name">{name.trim() || 'Not named yet'}</p>
            <dl>
              <div><dt>Flats</dt><dd>{count || '–'}</dd></div>
              <div><dt>City</dt><dd>{city.trim() || '–'}</dd></div>
              <div><dt>First {TRIAL_MONTHS} months</dt><dd className="free">Free</dd></div>
              <div><dt>Then, per year</dt><dd>{count ? `₹${(count * PRICE_PER_FLAT).toLocaleString('en-IN')}` : `₹${PRICE_PER_FLAT}/flat`}</dd></div>
            </dl>
          </div>
          <details className="st-find">
            <summary>Is your society already on Tierbridge?</summary>
            <div style={{ marginTop: 12 }}><FindSociety compact /></div>
          </details>
          <p className="st-help">Rather we set it up with you? <Link href="/#callback">Ask us to call you.</Link></p>
        </aside>
      </main>
    </div>
  );
}

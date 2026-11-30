'use client';
import './site.css';
import { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import { db, friendly } from '@/lib/supabase';
import { PRICE_PER_FLAT, TRIAL_MONTHS } from '@/lib/config';
import { HeroScene } from '@/components/site/HeroScene';
import { Icon, Reveal, SiteFooter, SiteNav, TRIAL } from '@/components/site/kit';

const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

const BEFORE = [
  ['chat', 'Scrolling the WhatsApp group for payment screenshots'],
  ['doc', 'Matching bank SMS and statements to flat numbers by hand'],
  ['bell', 'Messaging the same few flats every month to pay'],
  ['receipt', 'Keeping bills in a drawer and totals in a notebook'],
  ['eye', 'Answering “where did our money go?” at every meeting'],
];
const AFTER = [
  ['upi', 'Residents pay the society’s UPI ID and mark it paid with the reference number'],
  ['check', 'You check each payment against its reference in one tap'],
  ['bell', 'See who still owes, and remind them on WhatsApp in one tap'],
  ['receipt', 'Every expense is saved with a photo of its bill'],
  ['eye', 'Every flat sees the same balance, so the questions stop'],
];

const AUDIENCE: Record<string, { label: string; items: [string, string, string][] }> = {
  treasurer: {
    label: 'Treasurer',
    items: [
      ['check', 'Verify payments fast', 'Each payment comes with its UPI reference and date. Confirm it, or mark it not received with a reason.'],
      ['bell', 'Pending dues at a glance', 'See which flats owe what and send a WhatsApp reminder to one flat or the whole group.'],
      ['doc', 'Statement in one tap', 'Opening balance, collections, expenses and closing balance as a PDF or a WhatsApp summary.'],
      ['receipt', 'Cash and bills too', 'Record cash payments, and attach the bill to every expense so the books always add up.'],
    ],
  },
  residents: {
    label: 'Residents',
    items: [
      ['upi', 'Pay the usual way', 'UPI ID, QR code or “Open UPI app” with the right amount filled in. Cash still works.'],
      ['phone', 'Nothing to install', 'Tierbridge opens in the phone’s browser. Each flat signs in with its flat number.'],
      ['eye', 'See where it goes', 'Fund balance, what was spent this month and the bill for every expense.'],
      ['chat', 'Raise a complaint', 'A leak or a broken lift goes to the committee and is tracked until it’s fixed.'],
    ],
  },
  committee: {
    label: 'Committee',
    items: [
      ['megaphone', 'Notice board', 'Post notices with photos or PDFs, pin the important ones and see who has read them.'],
      ['key', 'Owners and tenants', 'Every flat gets an owner and a tenant login. Owners can see whether their tenant has paid.'],
      ['shield', 'Every change logged', 'An activity log records who changed what, so nothing is edited quietly.'],
      ['building', 'Your building, drawn', 'Pick a layout like stilt + 5 floors and every flat is set up with its number.'],
    ],
  },
};

const FAQ: [string, string][] = [
  [`What does the ${TRIAL_MONTHS}-month free trial include?`, `Everything, for every flat. No card is needed to start. After ${TRIAL_MONTHS} months it’s ₹${PRICE_PER_FLAT} per flat per year, and you’ll see a reminder in the app before the trial ends.`],
  ['Does the money go through Tierbridge?', 'No. Residents pay straight into your society’s own bank account by UPI or cash. Tierbridge keeps the record; it never holds your money.'],
  ['Do residents have to install an app?', 'No. It works in any phone browser. Share one message in your WhatsApp group and each flat signs in with its flat number and sets its own password.'],
  ['Some of our residents pay in cash. Is that fine?', 'Yes. The treasurer records cash payments, and they show up in the totals and statement like any other payment.'],
  ['Who can see our society’s accounts?', 'Only people with a login for your society. Admins also choose whether residents can see each other’s phone numbers.'],
  ['What happens if we stop paying?', 'Your society becomes read-only. Everyone can still see every payment, expense and statement. Nothing is ever deleted.'],
  ['Can you set it up for us?', 'Yes. Leave your number below and we’ll call you and set it up together, free.'],
];

export default function Landing() {
  const [mode, setMode] = useState<'before' | 'after'>('after');
  const [aud, setAud] = useState<keyof typeof AUDIENCE>('treasurer');
  const [flats, setFlats] = useState(24);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<any[] | null>(null);
  const [form, setForm] = useState<{ done?: any; error?: string; busy?: boolean }>({});
  const [dock, setDock] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) { setResults(null); return; }
    const t = setTimeout(async () => {
      const { data } = await db().rpc('search_societies', { q: q.trim() });
      setResults(data || []);
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  // The phone-only "Start free" bar appears once the hero button has scrolled away.
  useEffect(() => {
    const on = () => setDock(window.scrollY > 560 && window.innerHeight + window.scrollY < document.body.scrollHeight - 420);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  async function register(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const v = (k: string) => String(f.get(k) || '').trim();
    const data = { society_name: v('society'), city: v('city'), flats: Number(v('flats')), role: v('role'), name: v('name'), mobile: v('mobile'), email: v('email') || null };
    if (!data.society_name || !data.city || !data.flats || !data.name || !data.mobile) { setForm({ error: 'Fill in the society name, city, number of flats, your name and mobile number.' }); return; }
    if (data.mobile.replace(/\D/g, '').length < 10) { setForm({ error: 'Enter a 10-digit mobile number.' }); return; }
    setForm({ busy: true });
    const { error } = await db().from('leads').insert(data);
    if (error) { setForm({ error: friendly(error) }); return; }
    setForm({ done: data });
  }

  const yearly = flats * PRICE_PER_FLAT;
  const list = mode === 'before' ? BEFORE : AFTER;

  return (
    <div className="site">
      <SiteNav />

      {/* Hero */}
      <section className="s-hero">
        <div className="s-wrap s-hero-in">
          <div className="s-hero-copy">
            <p className="s-pill"><span className="s-live" /> Now in Visakhapatnam · {TRIAL}</p>
            <h1>Collect maintenance <span className="s-hl">without the chasing.</span></h1>
            <p className="s-lede">Tierbridge is a simple app for apartment societies of 10 to 80 flats. Residents pay by UPI, you check each payment against its reference number, and every flat sees where the money goes.</p>
            <div className="s-cta">
              <Link href="/start" className="s-btn primary big">Start free for {TRIAL_MONTHS} months <Icon name="arrow" size={20} /></Link>
              <a href="#how" className="s-btn ghost big">See how it works</a>
            </div>
            <ul className="s-ticks">
              <li><Icon name="check" size={18} /> No card needed</li>
              <li><Icon name="check" size={18} /> Set up in minutes</li>
              <li><Icon name="check" size={18} /> Works on any phone</li>
            </ul>
          </div>
          <div className="s-hero-art"><HeroScene /></div>
        </div>
      </section>

      {/* Before / after */}
      <section className="s-sec" id="why">
        <div className="s-wrap">
          <Reveal className="s-head">
            <p className="s-kicker">For the treasurer</p>
            <h2>Give your evenings back.</h2>
            <p className="s-sub">Looking after a society’s money is a volunteer job that eats hours every month. Flip the switch to see what changes.</p>
          </Reveal>
          <Reveal className="s-ba">
            <div className="s-switch" role="tablist" aria-label="Compare">
              <button role="tab" aria-selected={mode === 'before'} onClick={() => setMode('before')}>Today</button>
              <button role="tab" aria-selected={mode === 'after'} onClick={() => setMode('after')}>With Tierbridge</button>
              <span className="s-switch-pill" data-at={mode} aria-hidden="true" />
            </div>
            <ul className={`s-ba-list ${mode}`} key={mode} role="tabpanel">
              {list.map(([ic, t], i) => (
                <li key={t} style={{ animationDelay: `${i * 60}ms` }}><span className="s-ba-ic"><Icon name={ic} /></span>{t}</li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* How it works */}
      <section className="s-sec tint" id="how">
        <div className="s-wrap">
          <Reveal className="s-head">
            <p className="s-kicker">How it works</p>
            <h2>Ready before your next meeting.</h2>
          </Reveal>
          <ol className="s-steps">
            {[
              ['building', 'Pick your building', 'Choose a layout close to yours, like stilt + 5 floors with four flats each. Set the maintenance amount and your society’s UPI ID.'],
              ['chat', 'Share one message', 'Every flat gets its own login. Post the link in your WhatsApp group and residents sign in with their flat number.'],
              ['eye', 'Watch the building light up', 'As flats pay, their windows light up. You verify, remind the rest, and share the monthly statement.'],
            ].map(([ic, t, b], i) => (
              <Reveal as="li" key={t} delay={i * 120}>
                <span className="s-step-no">{i + 1}</span>
                <span className="s-step-ic"><Icon name={ic} size={26} /></span>
                <h3>{t}</h3>
                <p>{b}</p>
              </Reveal>
            ))}
          </ol>
          <Reveal className="s-center"><Link href="/start" className="s-btn primary big">Set up your society <Icon name="arrow" size={20} /></Link></Reveal>
        </div>
      </section>

      {/* Features by audience */}
      <section className="s-sec" id="features">
        <div className="s-wrap">
          <Reveal className="s-head">
            <p className="s-kicker">Everything in one place</p>
            <h2>Something for everyone in the building.</h2>
          </Reveal>
          <Reveal>
            <div className="s-tabs" role="tablist" aria-label="Features for">
              {Object.entries(AUDIENCE).map(([k, a]) => (
                <button key={k} role="tab" id={`tab-${k}`} aria-selected={aud === k} aria-controls="aud-panel" onClick={() => setAud(k as any)}>{a.label}</button>
              ))}
            </div>
            <ul className="s-feats" id="aud-panel" role="tabpanel" aria-labelledby={`tab-${aud}`} key={aud}>
              {AUDIENCE[aud].items.map(([ic, t, b], i) => (
                <li key={t} style={{ animationDelay: `${i * 70}ms` }}>
                  <span className="s-feat-ic"><Icon name={ic} /></span>
                  <h3>{t}</h3>
                  <p>{b}</p>
                </li>
              ))}
            </ul>
          </Reveal>
        </div>
      </section>

      {/* Pricing */}
      <section className="s-sec tint" id="pricing">
        <div className="s-wrap s-price">
          <Reveal className="s-price-copy">
            <p className="s-kicker">Pricing</p>
            <h2>₹{PRICE_PER_FLAT} per flat, per year.</h2>
            <p className="s-sub">One simple price with every feature included. No setup fee and no charge per admin. Start with {TRIAL_MONTHS} months free.</p>
            <ul className="s-plain-list">
              <li><Icon name="check" size={18} /> Owner and tenant logins for every flat</li>
              <li><Icon name="check" size={18} /> Payments, dues, expenses with bills and statements</li>
              <li><Icon name="check" size={18} /> Notice board and complaints desk</li>
              <li><Icon name="check" size={18} /> WhatsApp reminders and sharing</li>
            </ul>
          </Reveal>
          <Reveal className="s-calc" delay={120}>
            <label htmlFor="flats" className="s-calc-q">How many flats in your society?</label>
            <div className="s-calc-n"><b>{flats}</b> flats</div>
            <input id="flats" type="range" min={10} max={80} step={1} value={flats} onChange={(e) => setFlats(Number(e.target.value))} style={{ ['--v' as any]: `${((flats - 10) / 70) * 100}%` }} />
            <div className="s-calc-scale" aria-hidden="true"><span>10</span><span>80</span></div>
            <div className="s-calc-out">
              <div><span>First {TRIAL_MONTHS} months</span><b>Free</b></div>
              <div><span>Then, per year</span><b>{inr(yearly)}</b></div>
              <div><span>Per flat, per month</span><b>about {inr(PRICE_PER_FLAT / 12)}</b></div>
            </div>
            <Link href="/start" className="s-btn primary big full">Start free for {TRIAL_MONTHS} months</Link>
          </Reveal>
        </div>
      </section>

      {/* Find society + callback */}
      <section className="s-sec" id="find">
        <div className="s-wrap s-duo">
          <Reveal className="s-card">
            <span className="s-card-ic"><Icon name="search" /></span>
            <h2>Already on Tierbridge?</h2>
            <p className="s-sub">Find your society to sign in.</p>
            <label htmlFor="society-search" className="sr-only">Society name or city</label>
            <div className="s-search">
              <Icon name="search" size={20} />
              <input id="society-search" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Society name or city" autoComplete="off" />
            </div>
            {results && results.length > 0 && (
              <ul className="s-results">
                {results.map((r) => (
                  <li key={r.slug}>
                    <Link href={`/${r.slug}`}><span><b>{r.name}</b><small>{r.city} · {r.flats} flats</small></span><span className="s-go">Sign in <Icon name="arrow" size={18} /></span></Link>
                  </li>
                ))}
              </ul>
            )}
            {results && results.length === 0 && <p className="s-empty">Not on Tierbridge yet. <Link href="/start">Set it up free</Link> or ask us to call you.</p>}
          </Reveal>

          <Reveal className="s-card" id="callback" delay={120}>
            <span className="s-card-ic"><Icon name="phone" /></span>
            <h2>Rather we set it up?</h2>
            <p className="s-sub">Leave your number and we’ll call you to set it up together. The {TRIAL_MONTHS} free months still apply.</p>
            {form.done ? (
              <div role="status" className="s-done">
                <span className="s-done-ic"><Icon name="check" size={28} /></span>
                <p><b>Thanks, {form.done.name}.</b></p>
                <p>We’ll call you on {form.done.mobile} to set up {form.done.society_name}.</p>
              </div>
            ) : (
              <form onSubmit={register} noValidate className="s-form">
                <label className="s-field"><span>Society name</span><input name="society" type="text" autoComplete="organization" required /></label>
                <div className="s-form-2">
                  <label className="s-field"><span>City</span><input name="city" type="text" autoComplete="address-level2" defaultValue="Visakhapatnam" required /></label>
                  <label className="s-field"><span>Flats</span><input name="flats" type="number" min={2} inputMode="numeric" required /></label>
                </div>
                <div className="s-form-2">
                  <label className="s-field"><span>Your name</span><input name="name" type="text" autoComplete="name" required /></label>
                  <label className="s-field"><span>Mobile</span><input name="mobile" type="tel" autoComplete="tel" inputMode="tel" required /></label>
                </div>
                <div className="s-form-2">
                  <label className="s-field"><span>Your role</span><select name="role"><option>Treasurer or secretary</option><option>Committee member</option><option>Owner</option><option>Tenant</option></select></label>
                  <label className="s-field"><span>Email <i>(optional)</i></span><input name="email" type="email" autoComplete="email" /></label>
                </div>
                <p role="alert" className="s-err">{form.error}</p>
                <button type="submit" className="s-btn dark big full" disabled={form.busy}>{form.busy ? 'Sending…' : 'Call me back'}</button>
              </form>
            )}
          </Reveal>
        </div>
      </section>

      {/* FAQ */}
      <section className="s-sec tint" id="faq">
        <div className="s-wrap s-faq-wrap">
          <Reveal className="s-head left">
            <p className="s-kicker">Questions</p>
            <h2>Good to know.</h2>
          </Reveal>
          <Reveal className="s-faq">
            {FAQ.map(([qq, a], i) => (
              <details key={qq} open={i === 0}>
                <summary>{qq}<span className="s-plus" aria-hidden="true" /></summary>
                <p>{a}</p>
              </details>
            ))}
          </Reveal>
        </div>
      </section>

      {/* Final call */}
      <section className="s-sec">
        <div className="s-wrap">
          <Reveal className="s-final">
            <h2>Your society’s money, out in the open.</h2>
            <p>Try everything free for {TRIAL_MONTHS} months. Then ₹{PRICE_PER_FLAT} per flat a year.</p>
            <Link href="/start" className="s-btn light big">Start free <Icon name="arrow" size={20} /></Link>
          </Reveal>
        </div>
      </section>

      <SiteFooter />

      <div className={`s-dock ${dock ? 'show' : ''}`} aria-hidden={!dock}>
        <span><b>{TRIAL}</b><small>then ₹{PRICE_PER_FLAT}/flat a year</small></span>
        <Link href="/start" className="s-btn primary" tabIndex={dock ? 0 : -1}>Start free</Link>
      </div>
    </div>
  );
}

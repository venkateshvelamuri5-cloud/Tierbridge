'use client';
import { useEffect, useState } from 'react';
import { useReducedMotion } from './kit';

/* An example 15-flat building whose windows light up as flats pay, with the
   kind of updates a treasurer sees, so the hero shows the product at work. */

type St = 'unpaid' | 'marked' | 'verified';
const FLATS = (() => { const o: string[] = []; for (let f = 5; f >= 1; f--) for (let u = 1; u <= 3; u++) o.push(`${f}0${u}`); return o; })();
const AMOUNT = 2000;
// The order flats pay in this example month; 203 and 402 never pay, so reminders have someone to go to.
const ORDER = ['301', '102', '501', '401', '201', '503', '103', '302', '502', '101', '303', '403', '202'];
const START: Record<string, St> = Object.fromEntries(FLATS.map((f) => [f, 'unpaid']));

type Note = { id: number; icon: string; title: string; body: string };

export function HeroScene() {
  const reduced = useReducedMotion();
  const [st, setSt] = useState<Record<string, St>>(START);
  const [notes, setNotes] = useState<Note[]>([]);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduced) {
      const end: Record<string, St> = { ...START };
      ORDER.forEach((f, i) => { end[f] = i >= ORDER.length - 2 ? 'marked' : 'verified'; });
      setSt(end);
      setNotes([{ id: 1, icon: '✓', title: 'Flat 302 paid ₹2,000', body: 'UPI ref 4183 2290 6617 · matched' }]);
      return;
    }
    const t = setInterval(() => setTick((n) => n + 1), 1100);
    return () => clearInterval(t);
  }, [reduced]);

  useEffect(() => {
    if (reduced) return;
    const steps = ORDER.length * 2 + 6; // pay, then verify, then pause on the full month
    const n = tick % steps;
    if (n === 0) { setSt(START); setNotes([]); return; }
    const push = (x: Omit<Note, 'id'>) => setNotes((ns) => [{ ...x, id: tick }, ...ns].slice(0, 2));
    if (n <= ORDER.length * 2) {
      const i = Math.floor((n - 1) / 2);
      const flat = ORDER[i];
      if (n % 2 === 1) {
        setSt((s) => ({ ...s, [flat]: 'marked' }));
        if (i % 3 === 0) push({ icon: '₹', title: `Flat ${flat} paid ₹${AMOUNT.toLocaleString('en-IN')}`, body: `UPI ref ${4183 + i * 7} ${2290 + i * 13} ${6617 - i * 11}` });
      } else {
        setSt((s) => ({ ...s, [flat]: 'verified' }));
        if (i % 3 === 1) push({ icon: '✓', title: `Flat ${flat} verified`, body: 'Reference matched in one tap' });
      }
      if (i === 6 && n % 2 === 0) push({ icon: '🔔', title: 'Reminder sent', body: 'Flats 203 and 402 on WhatsApp' });
    } else if (n === ORDER.length * 2 + 2) {
      push({ icon: '📄', title: 'November statement ready', body: 'Shared with every flat' });
    }
  }, [tick, reduced]);

  const paid = FLATS.filter((f) => st[f] === 'verified').length;
  const marked = FLATS.filter((f) => st[f] === 'marked').length;
  const collected = (paid + marked) * AMOUNT;
  const pct = Math.round(((paid + marked) / FLATS.length) * 100);

  return (
    <figure className="hs" aria-label="Example: a 15-flat building where each window lights up when the flat pays its maintenance">
      <div className="hs-phone">
        <div className="hs-top"><span className="hs-dot" /><b>Sai Residency</b><span className="hs-month">November</span></div>
        <div className="hs-total">
          <div><span className="hs-label">Collected</span><b className="hs-amt">₹{collected.toLocaleString('en-IN')}</b></div>
          <div className="hs-ring" style={{ ['--p' as any]: pct }}><span>{paid + marked}<small>/{FLATS.length}</small></span></div>
        </div>
        <div className="hs-legend" aria-hidden="true"><span><i className="verified" />Paid</span><span><i className="marked" />To check</span><span><i className="unpaid" />Due</span></div>
        <div className="hs-building" aria-hidden="true">
          <div className="hs-roof" />
          <div className="hs-grid">
            {FLATS.map((f) => <div key={f} className={`hs-win ${st[f]}`}><span>{f}</span></div>)}
          </div>
          <div className="hs-door"><i /><i /></div>
        </div>
      </div>
      <div className="hs-notes" aria-live="off">
        {notes.map((x) => (
          <div key={x.id} className="hs-note"><span className="hs-ic">{x.icon}</span><span><b>{x.title}</b><small>{x.body}</small></span></div>
        ))}
      </div>
      <figcaption className="sr-only">Example building. Flats light up as residents pay by UPI and the treasurer verifies each payment.</figcaption>
    </figure>
  );
}

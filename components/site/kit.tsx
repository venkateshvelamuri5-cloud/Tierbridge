'use client';
import { ReactNode, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Logo } from '@/components/Logo';
import { TRIAL_MONTHS } from '@/lib/config';

export const TRIAL = `${TRIAL_MONTHS} months free`;

/** True when the visitor asked their device for less motion. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduced(m.matches);
    const on = () => setReduced(m.matches);
    m.addEventListener?.('change', on);
    return () => m.removeEventListener?.('change', on);
  }, []);
  return reduced;
}

/** Fades and lifts its children into view the first time they scroll on screen. */
export function Reveal({ children, as: Tag = 'div', className = '', delay = 0, ...rest }: { children: ReactNode; as?: any; className?: string; delay?: number; [k: string]: any }) {
  const ref = useRef<HTMLElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') { setShown(true); return; }
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { setShown(true); io.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`reveal ${shown ? 'in' : ''} ${className}`} style={{ transitionDelay: `${delay}ms` }} {...rest}>{children}</Tag>;
}

export function SiteNav({ links = true }: { links?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on(); window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <header className={`s-nav ${scrolled ? 'scrolled' : ''} ${open ? 'open' : ''}`}>
      <nav aria-label="Main" className="s-nav-in">
        <Link href="/" className="s-brand"><Logo size={32} /> Tierbridge</Link>
        {links && (
          <>
            <div id="s-links" className="s-links" onClick={() => setOpen(false)}>
              <a href="/#how">How it works</a>
              <a href="/#pricing">Pricing</a>
              <a href="/#faq">Questions</a>
              <a href="/#find">Find my society</a>
            </div>
            <Link href="/start" className="s-btn primary s-nav-cta">Start free</Link>
            <button type="button" className="s-burger" aria-label={open ? 'Close menu' : 'Open menu'} aria-expanded={open} aria-controls="s-links" onClick={() => setOpen(!open)}>
              <span /><span />
            </button>
          </>
        )}
      </nav>
    </header>
  );
}

const PATHS: Record<string, ReactNode> = {
  upi: <><rect x="3" y="6" width="18" height="12" rx="3" /><path d="M7 12h4m3-2 2 2-2 2" /></>,
  check: <><circle cx="12" cy="12" r="9" /><path d="m8 12.5 2.5 2.5L16 9.5" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  doc: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5m-5 4h5" /></>,
  receipt: <><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6m-6 4h6" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="3" /></>,
  phone: <><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></>,
  key: <><circle cx="8" cy="15" r="4" /><path d="m11 12 8-8m-3 3 2 2" /></>,
  megaphone: <><path d="M4 10v4h3l7 4V6L7 10z" /><path d="M18 9a4 4 0 0 1 0 6" /></>,
  chat: <><path d="M4 5h16v11H9l-5 4z" /></>,
  shield: <><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6z" /><path d="m9 12 2 2 4-4" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  arrow: <path d="M5 12h14m-5-5 5 5-5 5" />,
  search: <><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></>,
  pin: <><path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></>,
  building: <><path d="M5 21V4h10v17M15 9h4v12M3 21h18" /><path d="M8 7h1m2 0h1M8 11h1m2 0h1M8 15h1m2 0h1" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" /></>,
};
export function Icon({ name, size = 22 }: { name: keyof typeof PATHS | string; size?: number }) {
  return <svg className="s-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{PATHS[name]}</svg>;
}

export function SiteFooter() {
  return (
    <footer className="s-foot">
      <div className="s-wrap s-foot-in">
        <Link href="/" className="s-brand"><Logo size={28} /> Tierbridge</Link>
        <p>Maintenance and accounts for apartment societies. Made in Visakhapatnam by Kasha Tech Solutions.</p>
        <div className="s-foot-links"><Link href="/start">Start free</Link><a href="/#find">Sign in to your society</a><a href="/#callback">Ask us to call you</a></div>
      </div>
    </footer>
  );
}

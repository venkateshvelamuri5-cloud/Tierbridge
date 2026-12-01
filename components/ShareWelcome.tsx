'use client';
import { useState } from 'react';
import { useSociety, Resident } from '@/lib/society';
import { db, must } from '@/lib/supabase';
import { randomPassword, waLink } from '@/lib/format';
import { Modal, useRun, useToast } from '@/components/ui';

/**
 * The welcome message an admin can post in the society's WhatsApp group at any time.
 * It never carries a password: everyone in the group can read it, and first-time
 * passwords may equal the login ID, so a neighbour could sign in as another flat.
 */
export function useGroupWelcomeMessage() {
  const s = useSociety();
  const st = s.society;
  const url = typeof window !== 'undefined' ? `${window.location.origin}/${st.slug}` : '';
  return `Welcome to ${st.name} on Tierbridge, where every flat can see maintenance payments, expenses and notices.\n\n`
    + `How to sign in\n`
    + `1. Open ${url}\n`
    + `2. Login ID: your flat number, then -owner or -tenant (for example 101-owner or 101-tenant).\n`
    + `3. Password: if this is your first time, use the password the admin sent you personally. Please don't share it here.\n`
    + `4. You'll then be asked to choose your own password.\n`
    + `5. Add your name and mobile number under My account.\n\n`
    + `Forgot your password or didn't get one? Message the admin privately and they'll send you a new one.`;
}

const loginMsg = (society: string, login: string, pw: string, url: string) =>
  `Your ${society} login on Tierbridge\nSign in at ${url}\nLogin ID: ${login}\nTemporary password: ${pw}\nYou'll be asked to choose your own password. Please keep this private.`;

/** Residents page: re-share the welcome message, and send flats that haven't signed in their own login. */
export function ShareWelcomeAgain() {
  const s = useSociety();
  const msg = useGroupWelcomeMessage();
  const toast = useToast();
  const { busy, run } = useRun();
  const [open, setOpen] = useState(false);
  const [fresh, setFresh] = useState<Record<string, string>>({});
  if (!s.isAdmin || !s.writable || s.residents.length === 0) return null;

  const url = typeof window !== 'undefined' ? `${window.location.origin}/${s.society.slug}` : '';
  const pending = s.residents.filter((r) => r.active && !r.signed_in && r.user_id !== s.me?.user_id);
  const newPassword = (r: Resident) => run(async () => {
    const pw = randomPassword();
    must(await db().rpc('reset_password', { p_user: r.user_id, p_password: pw }));
    setFresh((f) => ({ ...f, [r.user_id]: pw }));
    toast(`New password ready for ${r.login_id}`);
  });

  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>Share welcome message again</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Share welcome message again">
        <div className="stack">
          <p className="muted">Post this in your society’s WhatsApp group. It explains how to sign in. It has no passwords, because everyone in the group can read it.</p>
          <p className="note small" style={{ whiteSpace: 'pre-line' }}>{msg}</p>
          <div className="btn-row"><a className="btn primary" target="_blank" rel="noopener" href={waLink('', msg)}>Post in WhatsApp group</a></div>

          <h3 style={{ marginTop: 8 }}>Send each flat its password privately</h3>
          {pending.length === 0 ? <p className="small muted">Everyone with a login has signed in and set their own password. If someone forgets theirs, use “Reset password” on the Residents page.</p> : <>
            <p className="small muted">{pending.length} {pending.length === 1 ? 'login hasn’t' : 'logins haven’t'} signed in yet. “New password” replaces their unused first-time password with a fresh one, then you send it to that person only. They’ll still choose their own when they sign in.</p>
            <ul className="list">{pending.map((r) => {
              const pw = fresh[r.user_id];
              return (
                <li key={r.user_id} className="spread">
                  <span>{r.login_id}{r.full_name ? ` · ${r.full_name}` : ''}{pw && <> · <code>{pw}</code></>}{!r.phone && <span className="small muted"> · no number saved</span>}</span>
                  {pw
                    ? <a className="btn small primary" target="_blank" rel="noopener" href={waLink(r.phone || '', loginMsg(s.society.name, r.login_id, pw, url))}>Send on WhatsApp</a>
                    : <button className="btn small" disabled={busy} onClick={() => newPassword(r)}>New password</button>}
                </li>
              );
            })}</ul>
          </>}
          <div className="btn-row"><button className="btn" onClick={() => setOpen(false)}>Done</button></div>
        </div>
      </Modal>
    </>
  );
}

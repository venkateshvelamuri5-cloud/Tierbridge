import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { BUCKET } from './config';
import { monthOf, monthsBetween, thisMonth, todayISO, uid } from './format';
import { db, must } from './supabase';

export type Society = {
  id: string; slug: string; name: string; city: string; upi_id: string | null; payee_name: string | null; qr_path: string | null;
  opening_balance: number; start_month: string; due_day: number; phone_visibility: 'all' | 'admins';
  status: 'trial' | 'active' | 'read_only' | 'cancelled'; trial_ends_on: string; paid_until: string | null;
};
export type Unit = { id: string; number: string; floor: number; block_id: string; plan_id: string | null; has_tenant: boolean };
export type Member = { user_id: string; society_id: string; unit_id: string; role: 'owner' | 'tenant'; login_id: string; is_admin: boolean; full_name: string | null; phone: string | null; must_change_password: boolean; active: boolean };
export type Resident = { user_id: string; unit_id: string; unit_number: string; role: string; login_id: string; is_admin: boolean; full_name: string | null; phone: string | null; active: boolean; signed_in: boolean };
export type PickedFile = { uri: string; mimeType?: string | null; name?: string | null };

type Data = {
  society: Society; me: Member | null; units: Unit[]; blocks: any[]; plans: any[]; rates: any[];
  payments: any[]; expenses: any[]; residents: Resident[]; names: Record<string, string>;
};
export type Part = keyof Data;

type Ctx = Data & {
  refresh: (...parts: Part[]) => Promise<void>;
  isAdmin: boolean; writable: boolean;
  unitById: (id: string) => Unit | undefined;
  rateFor: (unitId: string, m: string) => number | null;
  payFor: (unitId: string, m: string) => any;
  statusOf: (unitId: string, m: string) => string;
  collectedIn: (m: string) => any[];
  expensesIn: (m: string, status?: string) => any[];
  balanceThrough: (m: string) => number;
  expectedIn: (m: string) => number;
  trackedMonths: () => string[];
  who: (id?: string | null) => string;
  fileUrl: (path: string) => Promise<string>;
  upload: (file: PickedFile | null, folder: string) => Promise<string | null>;
};

const SocietyCtx = createContext<Ctx | null>(null);
export const useSociety = () => { const c = useContext(SocietyCtx); if (!c) throw new Error('No society'); return c; };

export const counts = (p: any) => !!p && (p.status === 'marked' || p.status === 'verified');
export const sum = (arr: any[], k = 'amount') => arr.reduce((a, x) => a + Number(x[k] || 0), 0);

const pieces = (sid: string, userId: string): Record<Part, () => Promise<any>> => ({
  society: async () => must(await db.from('societies').select('*').eq('id', sid).maybeSingle()),
  me: async () => must(await db.from('members').select('*').eq('user_id', userId).eq('society_id', sid).maybeSingle()),
  units: async () => must(await db.from('units').select('*').eq('society_id', sid).order('floor').order('number')),
  blocks: async () => must(await db.from('blocks').select('*').eq('society_id', sid).order('sort')),
  plans: async () => must(await db.from('unit_plans').select('*').eq('society_id', sid).order('name')),
  rates: async () => must(await db.from('rates').select('*').eq('society_id', sid).order('effective_from')),
  payments: async () => must(await db.from('payments').select('*').eq('society_id', sid)),
  expenses: async () => must(await db.from('expenses').select('*').eq('society_id', sid).order('spent_on', { ascending: false })),
  residents: async () => must(await db.rpc('directory', { p_society: sid })),
  names: async () => {
    const rows = must(await db.rpc('names', { p_society: sid })) as any[];
    const map: Record<string, string> = {}; rows.forEach((n) => { map[n.user_id] = n.label; }); return map;
  },
});

async function loadParts(sid: string, userId: string, parts: Part[]): Promise<Partial<Data>> {
  const all = pieces(sid, userId);
  const values = await Promise.all(parts.map((k) => all[k]()));
  return Object.fromEntries(parts.map((k, i) => [k, values[i]])) as Partial<Data>;
}

export async function loadSociety(slug: string, userId: string): Promise<Data> {
  const row = must(await db.from('societies').select('id').eq('slug', slug).maybeSingle()) as { id: string } | null;
  if (!row) throw new Error('This society is no longer on Tierbridge.');
  const data = await loadParts(row.id, userId, Object.keys(pieces(row.id, userId)) as Part[]);
  if (!data.society) throw new Error('This society is no longer on Tierbridge.');
  return data as Data;
}

export function SocietyProvider({ initial, userId, children }: { initial: Data; userId: string; children: ReactNode }) {
  const [data, setData] = useState<Data>(initial);
  const sid = initial.society.id;
  useEffect(() => { setData(initial); }, [initial]);
  const refresh = useCallback(async (...parts: Part[]) => {
    const list = parts.length ? parts : (Object.keys(pieces(sid, userId)) as Part[]);
    const fresh = await loadParts(sid, userId, list);
    setData((d) => ({ ...d, ...fresh }));
  }, [sid, userId]);

  const value = useMemo<Ctx>(() => {
    const { society, units, rates, payments, expenses, me, names } = data;
    const unitMap = new Map(units.map((u) => [u.id, u]));
    const unitById = (id: string) => unitMap.get(id);
    const rateFor = (unitId: string, m: string) => {
      const u = unitMap.get(unitId);
      const pick = (planOnly: boolean) => rates.filter((r) => r.effective_from <= m && (planOnly ? r.plan_id && r.plan_id === u?.plan_id : !r.plan_id))
        .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0];
      const r = pick(true) || pick(false);
      return r ? Number(r.amount) : null;
    };
    const payFor = (unitId: string, m: string) => payments.find((p) => p.unit_id === unitId && p.month === m);
    const statusOf = (unitId: string, m: string) => { const p = payFor(unitId, m); return p ? p.status : 'unpaid'; };
    const collectedIn = (m: string) => payments.filter((p) => p.month === m && counts(p));
    const expensesIn = (m: string, status = 'approved') => expenses.filter((e) => monthOf(e.spent_on) === m && e.status === status);
    const balanceThrough = (m: string) => Number(society.opening_balance || 0)
      + sum(payments.filter((p) => counts(p) && p.month <= m))
      - sum(expenses.filter((e) => e.status === 'approved' && monthOf(e.spent_on) <= m));
    const expectedIn = (m: string) => units.reduce((a, u) => a + (rateFor(u.id, m) || 0), 0);
    const trackedMonths = () => monthsBetween(society.start_month, thisMonth());
    const today = todayISO();
    const writable = society.status === 'active' ? (society.paid_until || today) >= today
      : society.status === 'trial' ? society.trial_ends_on >= today : false;
    const who = (id?: string | null) => (id && names[id]) || '—';
    const fileUrl = async (path: string) => {
      const { data: d, error } = await db.storage.from(BUCKET).createSignedUrl(path, 3600);
      if (error) throw error; return d.signedUrl;
    };
    const upload = async (file: PickedFile | null, folder: string) => {
      if (!file) return null;
      const type = file.mimeType || (file.uri.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
      const ext = type === 'application/pdf' ? 'pdf' : type === 'image/png' ? 'png' : 'jpg';
      const body = await (await fetch(file.uri)).arrayBuffer();
      if (body.byteLength > 8 * 1024 * 1024) throw new Error('That file is larger than 8 MB. Choose a smaller photo.');
      const path = `${society.id}/${folder}/${thisMonth().slice(0, 7)}/${uid()}.${ext}`;
      const { error } = await db.storage.from(BUCKET).upload(path, body, { contentType: type, upsert: false });
      if (error) throw error;
      return path;
    };
    return {
      ...data, refresh, isAdmin: !!me?.is_admin, writable,
      unitById, rateFor, payFor, statusOf, collectedIn, expensesIn, balanceThrough, expectedIn, trackedMonths, who, fileUrl, upload,
    };
  }, [data, refresh]);

  return <SocietyCtx.Provider value={value}>{children}</SocietyCtx.Provider>;
}

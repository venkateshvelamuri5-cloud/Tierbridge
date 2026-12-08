const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });
export const inr = (n: any) => inrFmt.format(Number(n) || 0);
const pad = (n: number) => String(n).padStart(2, '0');
export const isoOf = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => isoOf(new Date());
export const monthOf = (iso: string) => `${String(iso).slice(0, 7)}-01`;
export const ordinal = (n: number) => { const v = n % 100; return n + (v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'); };
export const thisMonth = () => monthOf(todayISO());
export const addMonths = (m: string, k: number) => { const [y, mo] = m.split('-').map(Number); const d = new Date(y, mo - 1 + k, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-01`; };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
// Written by hand so labels look the same on every phone, whatever its Intl support.
export const monthLabel = (m: string, long = false) => { const [y, mo] = m.split('-').map(Number); return `${(long ? MONTHS_LONG : MONTHS)[mo - 1]} ${y}`; };
export const dateLabel = (d?: string | null) => { if (!d) return ''; const [y, mo, day] = String(d).slice(0, 10).split('-').map(Number); return `${day} ${MONTHS[mo - 1]} ${y}`; };
export const timeLabel = (t: string) => { const d = new Date(t); const h = d.getHours(); return `${dateLabel(isoOf(d))}, ${h % 12 || 12}:${pad(d.getMinutes())} ${h < 12 ? 'am' : 'pm'}`; };
export const monthsBetween = (a: string, b: string) => { const out: string[] = []; for (let m = a; m <= b; m = addMonths(m, 1)) out.push(m); return out; };
export const daysUntil = (iso: string) => Math.ceil((new Date(iso + 'T23:59:59').getTime() - Date.now()) / 86400000);
export const uid = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });
export const waLink = (phone: string, text: string) => { let d = String(phone || '').replace(/\D/g, ''); if (d.length === 10) d = '91' + d; return d ? `https://wa.me/${d}?text=${encodeURIComponent(text)}` : `https://wa.me/?text=${encodeURIComponent(text)}`; };
export const upiLink = (upi: string, payee: string, amount: number | null, note: string) => {
  const q = [`pa=${encodeURIComponent(upi)}`, `pn=${encodeURIComponent(payee)}`, 'cu=INR'];
  if (amount) q.push(`am=${amount.toFixed(2)}`);
  q.push(`tn=${encodeURIComponent(note.slice(0, 50))}`);
  return `upi://pay?${q.join('&')}`;
};
export const CATEGORIES = ['Electricity', 'Watchman salary', 'Water', 'Cleaning', 'Repairs', 'Lift', 'Garden', 'Security', 'Miscellaneous'];
export const TICKET_CATEGORIES = ['Plumbing', 'Electrical', 'Lift', 'Cleaning', 'Security', 'Parking', 'Neighbour', 'Accounts', 'Other'];
export const methodText = (p: any) => p.method === 'cash' ? `Cash${p.note ? ` · ${p.note}` : ''}` : `${p.method === 'bank' ? 'Bank' : 'UPI'} ${p.utr || ''}`;

import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config';

// The society's name as shown under the home screen icon. Phones show about
// 12 characters, so generic words like "Apartments" or "Owners Association"
// are dropped first ("Green Meadows Apartments" -> "Green Meadows").
const GENERIC = /\s*\b(co-?operative housing society|cooperative housing society|chs( ltd\.?)?|flat owners'? (welfare )?association|owners'? (welfare )?association|residents'? (welfare )?association|welfare association|rwa|apartment owners'? association|apartments?|apts?\.?|society)\s*$/i;
export function appShortName(name: string): string {
  let s = name.trim();
  for (let i = 0; i < 3; i++) {
    const next = s.replace(GENERIC, '').replace(/[\s,.-]+$/, '').trim();
    if (!next || next === s) break;
    s = next;
  }
  return s || name.trim();
}

// Server-side lookup of a society's public name, cached for an hour.
// Returns undefined when the society doesn't exist, null when the lookup failed.
export async function societyNameFor(slug: string): Promise<string | null | undefined> {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/society_public`, {
      method: 'POST',
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, 'Content-Type': 'application/json', 'Content-Profile': 'tb', 'Accept-Profile': 'tb' },
      body: JSON.stringify({ p_slug: slug }),
      next: { revalidate: 3600 },
    });
    if (!res.ok) { console.error('society_public failed', res.status, await res.text().catch(() => '')); return null; }
    const rows = await res.json();
    return rows?.[0]?.name || undefined;
  } catch (e) {
    console.error('society_public failed', e);
    return null;
  }
}

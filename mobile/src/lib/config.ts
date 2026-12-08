// Public connection details, the same as the website's. The anon key is public by design:
// every table is protected by row level security in the database.
export const SUPABASE_URL = 'https://twwoctrjsrztlbazildl.supabase.co';
export const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InR3d29jdHJqc3J6dGxiYXppbGRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQ3NTA0NzgsImV4cCI6MjExMDMyNjQ3OH0.NP_Iz3LMiWJWau4yw0dL_MThj2-SSeCcL2fCgdGbTy0';
export const WEB_URL = 'https://www.tierbridge.in';
export const BUCKET = 'tb-files';

// Logins are stored as email addresses behind the scenes. These are not real mailboxes.
export const loginEmail = (slug: string, loginId: string) =>
  `${loginId.trim().toLowerCase()}@${slug}.tierbridge-login.example.com`;

// "101 owner", "101Owner", "101_owner" all become "101-owner".
export const normaliseLogin = (v: string) => {
  const s = String(v || '').trim().toLowerCase();
  const m = s.match(/^([a-z0-9]+(?:-[a-z0-9]+)?)\s*[-_ ]?\s*(owner|tenant)$/);
  return m ? `${m[1].replace(/-$/, '')}-${m[2]}` : s.replace(/\s+/g, '');
};

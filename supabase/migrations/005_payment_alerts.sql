-- =====================================================================
-- 005: Payment alerts for society admins (web push)
--
-- When a resident marks a payment, every admin of that society who turned
-- on "Payment alerts" gets a phone notification that opens the payment,
-- ready to verify.
--
-- How it fits together:
--   * The admin's browser subscribes to push and saves the subscription with
--     tb.push_subscribe (admins only).
--   * A trigger on tb.payments collects the admins' subscriptions and hands
--     them to the website's /api/push route through pg_net. That route
--     signs and delivers the notifications with the VAPID private key, which
--     lives only in Vercel.
--   * Until tb.push_settings has a row, nothing is sent. A push problem never
--     blocks a payment from being saved.
--
-- After running this file, run the one-time setup at the bottom (with your
-- site address and the shared secret you put in Vercel as PUSH_HOOK_SECRET).
-- =====================================================================

create extension if not exists pg_net with schema extensions;

create table if not exists tb.push_subscriptions (
  endpoint    text primary key,
  user_id     uuid not null references auth.users on delete cascade,
  society_id  uuid not null references tb.societies on delete cascade,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index if not exists push_subscriptions_society on tb.push_subscriptions (society_id);
-- No grants: browsers only reach this table through the functions below.
alter table tb.push_subscriptions enable row level security;

-- Where to send pushes, and the secret the website checks. One row, no grants.
create table if not exists tb.push_settings (
  id        boolean primary key default true check (id),
  send_url  text not null,
  secret    text not null
);
alter table tb.push_settings enable row level security;

-- ---------------------------------------------------------------------
-- Called by the admin's browser
-- ---------------------------------------------------------------------

create or replace function tb.push_subscribe(p_society uuid, p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void language plpgsql security definer set search_path = tb as $$
begin
  if auth.uid() is null or not tb.is_soc_admin(p_society) then
    raise exception 'Only admins of this society can turn on payment alerts';
  end if;
  if coalesce(p_endpoint, '') !~ '^https://' or coalesce(p_p256dh, '') = '' or coalesce(p_auth, '') = '' then
    raise exception 'That notification subscription is not valid';
  end if;
  -- The same phone can be used by a different login later, so the endpoint moves to whoever saved it last.
  insert into tb.push_subscriptions (endpoint, user_id, society_id, p256dh, auth, user_agent)
  values (p_endpoint, auth.uid(), p_society, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, society_id = excluded.society_id, p256dh = excluded.p256dh,
        auth = excluded.auth, user_agent = excluded.user_agent, created_at = now();
end $$;

create or replace function tb.push_unsubscribe(p_endpoint text)
returns void language sql security definer set search_path = tb as $$
  delete from tb.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
$$;

-- True when this phone/browser is saved for alerts for the signed-in admin and society.
create or replace function tb.push_is_on(p_society uuid, p_endpoint text)
returns boolean language sql stable security definer set search_path = tb as $$
  select exists (select 1 from tb.push_subscriptions
                 where endpoint = p_endpoint and user_id = auth.uid() and society_id = p_society);
$$;

-- ---------------------------------------------------------------------
-- Sending
-- ---------------------------------------------------------------------

create or replace function tb.push_send(p_subs jsonb, p_notification jsonb)
returns void language plpgsql security definer set search_path = tb, extensions as $$
declare cfg tb.push_settings;
begin
  if p_subs is null or jsonb_array_length(p_subs) = 0 then return; end if;
  select * into cfg from tb.push_settings where id;
  if cfg is null then return; end if;
  perform net.http_post(
    url := cfg.send_url,
    body := jsonb_build_object('subscriptions', p_subs, 'notification', p_notification),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-tierbridge-secret', cfg.secret),
    timeout_milliseconds := 10000
  );
end $$;

-- A test alert to the signed-in admin's own phones, from the Payment alerts panel.
create or replace function tb.push_test(p_society uuid)
returns integer language plpgsql security definer set search_path = tb as $$
declare subs jsonb; slug text;
begin
  if auth.uid() is null or not tb.is_soc_admin(p_society) then raise exception 'Only admins can send a test alert'; end if;
  if not exists (select 1 from tb.push_settings) then
    raise exception 'Payment alerts are not set up on the server yet. See supabase/migrations/005_payment_alerts.sql.';
  end if;
  select s.slug into slug from tb.societies s where s.id = p_society;
  select coalesce(jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'keys', jsonb_build_object('p256dh', p.p256dh, 'auth', p.auth))), '[]')
    into subs from tb.push_subscriptions p where p.user_id = auth.uid() and p.society_id = p_society;
  perform tb.push_send(subs, jsonb_build_object(
    'title', 'Payment alerts are on',
    'body', 'You’ll get an alert like this when a resident marks a payment.',
    'url', '/' || slug || '/payments',
    'tag', 'tb-test'));
  return jsonb_array_length(subs);
end $$;

-- Lets the website drop subscriptions the phone has given up (uninstalled app, permission removed).
create or replace function tb.push_forget(p_secret text, p_endpoints text[])
returns void language plpgsql security definer set search_path = tb as $$
begin
  if not exists (select 1 from tb.push_settings where id and secret = p_secret) then return; end if;
  delete from tb.push_subscriptions where endpoint = any(p_endpoints);
end $$;

-- When a resident marks a payment (or marks it again after "not received"), alert the admins.
create or replace function tb.payments_push() returns trigger
language plpgsql security definer set search_path = tb as $$
declare subs jsonb; soc tb.societies; label text;
begin
  if new.status <> 'marked' or (tg_op = 'UPDATE' and old.status = 'marked') then return new; end if;
  begin
    select coalesce(jsonb_agg(jsonb_build_object('endpoint', p.endpoint, 'keys', jsonb_build_object('p256dh', p.p256dh, 'auth', p.auth))), '[]')
      into subs
      from tb.push_subscriptions p
      join tb.members m on m.user_id = p.user_id and m.society_id = new.society_id and m.active and m.is_admin
     where p.society_id = new.society_id
       and p.user_id is distinct from new.marked_by;
    if jsonb_array_length(subs) = 0 then return new; end if;
    select * into soc from tb.societies where id = new.society_id;
    label := tb.unit_label(new.unit_id);
    perform tb.push_send(subs, jsonb_build_object(
      'title', tb.inr(new.amount) || ' paid · ' || label,
      'body', to_char(new.month, 'FMMonth YYYY') || ' maintenance by '
              || case new.method when 'cash' then 'cash' when 'bank' then 'bank transfer' else 'UPI' end
              || coalesce(', ref ' || new.utr, '') || '. Tap to check and verify.',
      'url', '/' || soc.slug || '/payments?review=' || new.id,
      'tag', 'tb-pay-' || new.id));
  exception when others then
    raise warning 'Payment alert not sent: %', sqlerrm;
  end;
  return new;
end $$;

drop trigger if exists payments_push on tb.payments;
create trigger payments_push after insert or update of status on tb.payments
  for each row execute function tb.payments_push();

revoke all on function tb.push_send(jsonb, jsonb) from public, anon, authenticated;
revoke all on function tb.payments_push() from public, anon, authenticated;
revoke all on function tb.push_subscribe(uuid, text, text, text, text) from public, anon;
revoke all on function tb.push_unsubscribe(text) from public, anon;
revoke all on function tb.push_is_on(uuid, text) from public, anon;
revoke all on function tb.push_test(uuid) from public, anon;
grant execute on function tb.push_subscribe(uuid, text, text, text, text), tb.push_unsubscribe(text),
                          tb.push_is_on(uuid, text), tb.push_test(uuid) to authenticated;
grant execute on function tb.push_forget(text, text[]) to anon, authenticated;

-- ---------------------------------------------------------------------
-- One-time setup (run once, with your own values; not part of the migration):
--
--   insert into tb.push_settings (send_url, secret)
--   values ('https://<your-site>/api/push', '<same value as PUSH_HOOK_SECRET in Vercel>')
--   on conflict (id) do update set send_url = excluded.send_url, secret = excluded.secret;
-- ---------------------------------------------------------------------

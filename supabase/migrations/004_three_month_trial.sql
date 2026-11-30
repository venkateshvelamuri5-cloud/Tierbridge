-- Tierbridge: the free trial is now three months (90 days) instead of one.
-- Run after 003. Societies already on a trial keep their current end date;
-- to give them the longer trial too, run the optional statement at the end.

alter table tb.societies alter column trial_ends_on set default (current_date + 90);

-- Console: societies set up by the Tierbridge team default to 90 days too.
create or replace function tb.create_society(p_name text, p_slug text, p_city text, p_template text, p_layout jsonb,
                                             p_trial_days int default 90, p_amount numeric default null)
returns uuid
language plpgsql security definer set search_path = tb as $$
begin
  if not tb.is_platform_admin() then raise exception 'Only Tierbridge admins can create societies'; end if;
  return tb._build_society(p_name, lower(trim(p_slug)), p_city, p_template, p_layout, p_trial_days, p_amount, 'console');
end $$;

-- Self sign-up: same as 003, with a 90-day trial.
create or replace function tb.self_signup(p_name text, p_slug text, p_city text, p_template text, p_layout jsonb,
                                          p_my_flat text, p_password text, p_full_name text, p_phone text, p_email text default null)
returns table (slug text, login_id text)
language plpgsql security definer set search_path = tb, extensions, auth as $$
declare sid uuid; me tb.members; n int;
begin
  if length(trim(coalesce(p_name, ''))) < 3 or length(trim(coalesce(p_city, ''))) < 2 then raise exception 'Enter the society’s name and city'; end if;
  if length(trim(coalesce(p_full_name, ''))) < 2 then raise exception 'Enter your name'; end if;
  if length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) < 10 then raise exception 'Enter a 10-digit mobile number'; end if;
  if length(coalesce(p_password, '')) < 8 then raise exception 'Choose a password of at least 8 characters'; end if;
  if (select count(*) from tb.societies where source = 'self_signup' and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many sign-ups right now. Please try again in an hour, or register and we will set it up for you.';
  end if;
  if p_template is not null and not exists (select 1 from tb.templates where id = p_template and visible) then
    raise exception 'That building template is not available';
  end if;
  select sum((b->>'floors')::int * (b->>'perFloor')::int + coalesce((b->'top'->>'count')::int, 0)) into n from jsonb_array_elements(p_layout->'blocks') b;
  if n > 400 then raise exception 'For more than 400 flats, register and we will set it up with you'; end if;

  -- Everything below is set up by Tierbridge itself, whoever is signed in.
  perform set_config('tb.system', 'on', true);

  sid := tb._build_society(p_name, lower(trim(p_slug)), p_city, p_template, p_layout, 90, null, 'self_signup');
  update tb.societies set contact_email = nullif(trim(p_email), '') where id = sid;
  perform tb._make_logins(sid, 'same');

  select m.* into me from tb.members m join tb.units u on u.id = m.unit_id
   where m.society_id = sid and m.role = 'owner' and lower(u.number) = lower(trim(p_my_flat));
  if me.user_id is null then raise exception 'Flat % is not in this layout', p_my_flat; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf')), updated_at = now() where id = me.user_id;
  update tb.members set is_admin = true, must_change_password = false, full_name = trim(p_full_name), phone = trim(p_phone) where user_id = me.user_id;
  insert into tb.activity_log (society_id, actor, actor_name, action, summary, entity, entity_id)
  values (sid, me.user_id, me.login_id || ' (' || trim(p_full_name) || ')', 'society_signed_up', 'Signed up the society and became its first admin', 'society', sid::text);

  perform set_config('tb.system', 'off', true);
  slug := lower(trim(p_slug)); login_id := me.login_id;
  return next;
end $$;
grant execute on function tb.self_signup(text,text,text,text,jsonb,text,text,text,text,text) to anon, authenticated;

-- Optional: move every society still on a trial to 90 days from the day it was created.
-- update tb.societies set trial_ends_on = greatest(trial_ends_on, created_at::date + 90)
--  where status in ('trial', 'read_only') and paid_until is null;

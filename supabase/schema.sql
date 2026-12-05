-- =====================================================================
-- Zyron HQ: database, security and storage setup for Supabase
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- It is safe to run again later (for example after adding emails).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. TEAM LIST: only these email addresses can see or change anything.
--    Replace the examples with your group's real addresses, one per line.
--    Anyone else who signs up gets an empty, locked app.
-- ---------------------------------------------------------------------
create table if not exists public.allowed_emails (
  email text primary key
);
alter table public.allowed_emails enable row level security;
-- (No policies on purpose: the list can only be read or changed here in SQL.)

insert into public.allowed_emails (email) values
  ('first.person@example.com'),
  ('second.person@example.com'),
  ('third.person@example.com')
on conflict do nothing;

-- True when the signed-in person's confirmed email is on the team list.
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.allowed_emails a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

-- Keeps updated_at current on every change.
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- 2. PROFILES: name, role and the character (avatar) for each person.
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(display_name) between 1 and 40),
  role text not null default '' check (char_length(role) <= 40),
  avatar jsonb not null default '{}'::jsonb check (pg_column_size(avatar) < 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

drop policy if exists "members read profiles" on public.profiles;
create policy "members read profiles" on public.profiles
  for select to authenticated using (public.is_member());

drop policy if exists "members create own profile" on public.profiles;
create policy "members create own profile" on public.profiles
  for insert to authenticated
  with check (public.is_member() and id = (select auth.uid()));

drop policy if exists "members edit own profile" on public.profiles;
create policy "members edit own profile" on public.profiles
  for update to authenticated
  using (public.is_member() and id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 3. TASKS: the shared board.
-- ---------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  description text not null default '' check (char_length(description) <= 5000),
  status text not null default 'todo' check (status in ('todo', 'doing', 'review', 'done')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high')),
  assignee uuid references public.profiles (id) on delete set null,
  due_date date,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tasks enable row level security;

drop trigger if exists tasks_touch on public.tasks;
create trigger tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

drop policy if exists "members read tasks" on public.tasks;
create policy "members read tasks" on public.tasks
  for select to authenticated using (public.is_member());

drop policy if exists "members create tasks" on public.tasks;
create policy "members create tasks" on public.tasks
  for insert to authenticated
  with check (public.is_member() and created_by = (select auth.uid()));

drop policy if exists "members update tasks" on public.tasks;
create policy "members update tasks" on public.tasks
  for update to authenticated
  using (public.is_member())
  with check (public.is_member());

drop policy if exists "creator or assignee deletes task" on public.tasks;
create policy "creator or assignee deletes task" on public.tasks
  for delete to authenticated
  using (public.is_member() and (created_by = (select auth.uid()) or assignee = (select auth.uid())));

-- ---------------------------------------------------------------------
-- 4. FILES: uploads, optionally linked to a task.
-- ---------------------------------------------------------------------
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  name text not null check (char_length(name) between 1 and 200),
  size bigint not null check (size between 0 and 26214400),
  mime text not null default '' check (char_length(mime) <= 120),
  task_id uuid references public.tasks (id) on delete set null,
  uploaded_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.files enable row level security;

drop policy if exists "members read files" on public.files;
create policy "members read files" on public.files
  for select to authenticated using (public.is_member());

drop policy if exists "members add own files" on public.files;
create policy "members add own files" on public.files
  for insert to authenticated
  with check (
    public.is_member()
    and uploaded_by = (select auth.uid())
    and split_part(path, '/', 1) = (select auth.uid())::text
  );

drop policy if exists "members link files to tasks" on public.files;
create policy "members link files to tasks" on public.files
  for update to authenticated
  using (public.is_member())
  with check (public.is_member());

drop policy if exists "uploader deletes own file" on public.files;
create policy "uploader deletes own file" on public.files
  for delete to authenticated
  using (public.is_member() and uploaded_by = (select auth.uid()));

-- Members may only change which task a file is linked to, nothing else.
create or replace function public.files_guard()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.path is distinct from old.path
     or new.name is distinct from old.name
     or new.size is distinct from old.size
     or new.mime is distinct from old.mime
     or new.uploaded_by is distinct from old.uploaded_by then
    raise exception 'Only the linked task can be changed';
  end if;
  return new;
end;
$$;
drop trigger if exists files_guard on public.files;
create trigger files_guard before update on public.files
  for each row execute function public.files_guard();

-- ---------------------------------------------------------------------
-- 5. CHAT MESSAGES
-- ---------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('important', 'general', 'clients', 'ideas')),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  file_id uuid references public.files (id) on delete cascade,
  created_at timestamptz not null default now(),
  check (char_length(body) > 0 or file_id is not null)
);
alter table public.messages enable row level security;
create index if not exists messages_channel_time on public.messages (channel, created_at desc);

drop policy if exists "members read messages" on public.messages;
create policy "members read messages" on public.messages
  for select to authenticated using (public.is_member());

drop policy if exists "members send as themselves" on public.messages;
create policy "members send as themselves" on public.messages
  for insert to authenticated
  with check (public.is_member() and user_id = (select auth.uid()));

drop policy if exists "authors delete own messages" on public.messages;
create policy "authors delete own messages" on public.messages
  for delete to authenticated
  using (public.is_member() and user_id = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 6. FILE STORAGE: a private bucket. Each person uploads into their own
--    folder; every member can view; only the uploader can delete.
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit)
values ('team-files', 'team-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = 26214400;

drop policy if exists "members view team files" on storage.objects;
create policy "members view team files" on storage.objects
  for select to authenticated
  using (bucket_id = 'team-files' and public.is_member());

drop policy if exists "members upload to own folder" on storage.objects;
create policy "members upload to own folder" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'team-files'
    and public.is_member()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

drop policy if exists "members delete own team files" on storage.objects;
create policy "members delete own team files" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'team-files'
    and public.is_member()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- ---------------------------------------------------------------------
-- 7. LIVE UPDATES (Realtime) for the board, chat, files and profiles,
--    plus members-only "who's online".
-- ---------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['tasks', 'messages', 'files', 'profiles'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

drop policy if exists "members use team presence" on realtime.messages;
create policy "members use team presence" on realtime.messages
  for select to authenticated
  using (public.is_member());

drop policy if exists "members send team presence" on realtime.messages;
create policy "members send team presence" on realtime.messages
  for insert to authenticated
  with check (public.is_member());

-- ---------------------------------------------------------------------
-- 8. CREW TAGS: only emails in hq_admins can add or remove tags.
-- ---------------------------------------------------------------------
create table if not exists public.hq_admins (email text primary key);
alter table public.hq_admins enable row level security;
insert into public.hq_admins (email) values ('mrnyangulu@gmail.com') on conflict do nothing;

create or replace function public.is_tag_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_member() and exists (
    select 1 from public.hq_admins a where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_tag_admin() from public, anon;
grant execute on function public.is_tag_admin() to authenticated;

create table if not exists public.member_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  label text not null check (char_length(btrim(label)) between 1 and 24),
  color text not null default 'blue' check (color in ('blue', 'red', 'yellow', 'green', 'pink', 'silver')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists member_tags_user on public.member_tags (user_id);
alter table public.member_tags enable row level security;
drop policy if exists "members read tags" on public.member_tags;
create policy "members read tags" on public.member_tags for select to authenticated using (public.is_member());
drop policy if exists "tag admins add tags" on public.member_tags;
create policy "tag admins add tags" on public.member_tags for insert to authenticated with check (public.is_tag_admin() and created_by = (select auth.uid()));
drop policy if exists "tag admins remove tags" on public.member_tags;
create policy "tag admins remove tags" on public.member_tags for delete to authenticated using (public.is_tag_admin());

-- ---------------------------------------------------------------------
-- 9. ARCADE HIGH SCORES: one best score per person per game.
-- ---------------------------------------------------------------------
create table if not exists public.scores (
  user_id uuid not null references public.profiles (id) on delete cascade,
  game text not null check (game in ('stars', 'snake')),
  best integer not null check (best between 0 and 1000000),
  updated_at timestamptz not null default now(),
  primary key (user_id, game)
);
alter table public.scores enable row level security;
drop policy if exists "members read scores" on public.scores;
create policy "members read scores" on public.scores for select to authenticated using (public.is_member());
drop policy if exists "members add own score" on public.scores;
create policy "members add own score" on public.scores for insert to authenticated with check (public.is_member() and user_id = (select auth.uid()));
drop policy if exists "members update own score" on public.scores;
create policy "members update own score" on public.scores for update to authenticated using (public.is_member() and user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create or replace function public.submit_score(p_game text, p_score integer)
returns integer language sql security invoker set search_path = public as $$
  insert into public.scores (user_id, game, best) values (auth.uid(), p_game, p_score)
  on conflict (user_id, game) do update set best = greatest(public.scores.best, excluded.best), updated_at = now()
  returning best;
$$;
revoke all on function public.submit_score(text, integer) from public, anon;
grant execute on function public.submit_score(text, integer) to authenticated;

do $$
declare t text;
begin
  foreach t in array array['scores', 'member_tags'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 10. PUSH SUBSCRIPTIONS (optional): lets HQ notify phones/browsers while
--     the app is closed. Only used if you set up the send-push function.
-- ---------------------------------------------------------------------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
drop policy if exists "members manage own push subscriptions" on public.push_subscriptions;
create policy "members manage own push subscriptions" on public.push_subscriptions
  for all to authenticated
  using (public.is_member() and user_id = (select auth.uid()))
  with check (public.is_member() and user_id = (select auth.uid()));
-- ============================================================
-- Leads: businesses found with the Leads tab (TomTom search or
-- added by hand) and the website check results.
-- ============================================================
create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  place_id text unique,
  name text not null check (char_length(name) between 1 and 200),
  address text not null default '' check (char_length(address) <= 300),
  phone text not null default '' check (char_length(phone) <= 40),
  website text not null default '' check (char_length(website) <= 500),
  maps_url text not null default '' check (char_length(maps_url) <= 500),
  category text not null default '' check (char_length(category) <= 80),
  rating numeric check (rating is null or rating between 0 and 5),
  reviews integer check (reviews is null or reviews >= 0),
  status text not null default 'new' check (status in ('new', 'contacted', 'proposal', 'won', 'lost')),
  audit jsonb check (audit is null or pg_column_size(audit) < 60000),
  audited_at timestamptz,
  notes text not null default '' check (char_length(notes) <= 4000),
  owner uuid references public.profiles (id) on delete set null,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  fetched_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.leads enable row level security;
alter table public.leads add column if not exists email text not null default '' check (char_length(email) <= 200);
drop trigger if exists leads_touch on public.leads;
create trigger leads_touch before update on public.leads for each row execute function public.touch_updated_at();
drop policy if exists "members read leads" on public.leads;
create policy "members read leads" on public.leads for select to authenticated using (public.is_member());
drop policy if exists "members add leads" on public.leads;
create policy "members add leads" on public.leads for insert to authenticated with check (public.is_member() and created_by = (select auth.uid()));
drop policy if exists "members update leads" on public.leads;
create policy "members update leads" on public.leads for update to authenticated using (public.is_member()) with check (public.is_member());
drop policy if exists "creator removes lead" on public.leads;
create policy "creator removes lead" on public.leads for delete to authenticated using (public.is_member() and (created_by = (select auth.uid()) or owner = (select auth.uid())));
do $$ begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'leads') then
    alter publication supabase_realtime add table public.leads;
  end if;
end $$;
-- The Google calls run in the Edge Function supabase/functions/lead-scout
-- (deploy with: supabase functions deploy lead-scout) so the API key never
-- reaches the browser. It needs the secrets TOMTOM_API_KEY and PAGESPEED_API_KEY.

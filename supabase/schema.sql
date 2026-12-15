-- BOTMG — schema do Typebot
-- Projeto Supabase independente: vqwracwxmxabyifmawkz
-- As cinco tabelas têm RLS e acesso de escrita apenas para authenticated.
-- Não conceder acesso anon enquanto o aplicativo não tiver autenticação.

create table if not exists public.botmg_flows (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  flow_data jsonb not null default '{}'::jsonb,
  status text not null default 'draft'
    check (status in ('draft', 'active', 'paused')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.botmg_commands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trigger text not null,
  trigger_type text not null default 'exact',
  response text not null default '',
  response_time_seconds integer not null default 3
    check (response_time_seconds between 0 and 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.botmg_message_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  caption text not null default '',
  image_path text,
  category text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.botmg_group_replies (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  trigger text not null,
  response text not null default '',
  group_scope text not null default 'all',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.botmg_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  condition jsonb not null default '{}'::jsonb,
  action jsonb not null default '{}'::jsonb,
  priority integer not null default 100,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.botmg_flows enable row level security;
alter table public.botmg_commands enable row level security;
alter table public.botmg_message_templates enable row level security;
alter table public.botmg_group_replies enable row level security;
alter table public.botmg_rules enable row level security;

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.botmg_flows to authenticated;
grant select, insert, update, delete on public.botmg_commands to authenticated;
grant select, insert, update, delete on public.botmg_message_templates to authenticated;
grant select, insert, update, delete on public.botmg_group_replies to authenticated;
grant select, insert, update, delete on public.botmg_rules to authenticated;

drop policy if exists "BOTMG signed-in users manage flows" on public.botmg_flows;
drop policy if exists "BOTMG signed-in users manage commands" on public.botmg_commands;
drop policy if exists "BOTMG signed-in users manage templates" on public.botmg_message_templates;
drop policy if exists "BOTMG signed-in users manage group replies" on public.botmg_group_replies;
drop policy if exists "BOTMG signed-in users manage rules" on public.botmg_rules;

create policy "BOTMG signed-in users manage flows"
  on public.botmg_flows for all to authenticated using (true) with check (true);
create policy "BOTMG signed-in users manage commands"
  on public.botmg_commands for all to authenticated using (true) with check (true);
create policy "BOTMG signed-in users manage templates"
  on public.botmg_message_templates for all to authenticated using (true) with check (true);
create policy "BOTMG signed-in users manage group replies"
  on public.botmg_group_replies for all to authenticated using (true) with check (true);
create policy "BOTMG signed-in users manage rules"
  on public.botmg_rules for all to authenticated using (true) with check (true);

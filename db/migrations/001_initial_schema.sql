-- Pluwria: WhatsApp Bulk Messaging Platform
-- Initial schema migration

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ============================================
-- WHATSAPP ACCOUNTS
-- ============================================
create table whatsapp_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  provider text not null default 'baileys',
  session_data jsonb,
  connected boolean not null default false,
  phone_number text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_whatsapp_accounts_user_id on whatsapp_accounts(user_id);

-- ============================================
-- CONTACT LISTS
-- ============================================
create table contact_lists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  description text,
  contact_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_contact_lists_user_id on contact_lists(user_id);

-- ============================================
-- CONTACTS
-- ============================================
create table contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  list_id uuid references contact_lists(id) on delete cascade not null,
  name text not null,
  email text,
  phone text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_contacts_user_id on contacts(user_id);
create index idx_contacts_list_id on contacts(list_id);
create index idx_contacts_phone on contacts(phone);

-- ============================================
-- CONTACT FIELD DEFINITIONS (per list)
-- ============================================
create table contact_field_definitions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  list_id uuid references contact_lists(id) on delete cascade not null,
  field_name text not null,
  field_type text not null default 'text' check (field_type in ('text', 'number', 'date', 'boolean')),
  required boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_contact_field_defs_list_id on contact_field_definitions(list_id);

-- ============================================
-- CONTACT FIELD VALUES (per contact)
-- ============================================
create table contact_field_values (
  id uuid primary key default gen_random_uuid(),
  contact_id uuid references contacts(id) on delete cascade not null,
  field_definition_id uuid references contact_field_definitions(id) on delete cascade not null,
  value text not null default '',
  created_at timestamptz not null default now()
);

create index idx_contact_field_values_contact_id on contact_field_values(contact_id);

-- ============================================
-- AI AGENTS
-- ============================================
create table ai_agents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  model text not null default 'gpt-4o-mini',
  temperature numeric(3,2) not null default 0.7,
  system_prompt text not null,
  user_prompt_template text not null,
  style_rules text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_ai_agents_user_id on ai_agents(user_id);

-- ============================================
-- CAMPAIGNS
-- ============================================
create table campaigns (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  name text not null,
  list_id uuid references contact_lists(id) on delete restrict not null,
  agent_id uuid references ai_agents(id) on delete restrict not null,
  status text not null default 'draft' check (status in ('draft', 'running', 'paused', 'completed', 'failed')),
  base_delay_seconds integer not null default 10,
  jitter_min_seconds integer not null default 0,
  jitter_max_seconds integer not null default 7,
  max_per_minute integer not null default 5,
  max_per_hour integer not null default 100,
  sending_hours_start time not null default '09:00',
  sending_hours_end time not null default '18:00',
  sending_timezone text not null default 'America/Sao_Paulo',
  total_contacts integer not null default 0,
  sent_count integer not null default 0,
  failed_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_campaigns_user_id on campaigns(user_id);
create index idx_campaigns_status on campaigns(status);
create index idx_campaigns_list_id on campaigns(list_id);

-- ============================================
-- CAMPAIGN STEPS (for loops / cadence)
-- ============================================
create table campaign_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  campaign_id uuid references campaigns(id) on delete cascade not null,
  step_order integer not null default 1,
  delay_after_seconds integer not null default 86400,
  prompt_override text,
  created_at timestamptz not null default now()
);

create index idx_campaign_steps_campaign_id on campaign_steps(campaign_id);

-- ============================================
-- MESSAGE JOBS (queue references)
-- ============================================
create table message_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  campaign_id uuid references campaigns(id) on delete cascade not null,
  step_id uuid references campaign_steps(id) on delete cascade not null,
  contact_id uuid references contacts(id) on delete cascade not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'sent', 'failed', 'skipped')),
  queue_job_id text,
  attempts integer not null default 0,
  max_attempts integer not null default 3,
  scheduled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_message_jobs_campaign_id on message_jobs(campaign_id);
create index idx_message_jobs_status on message_jobs(status);
create index idx_message_jobs_contact_id on message_jobs(contact_id);

-- ============================================
-- MESSAGE LOGS
-- ============================================
create table message_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  job_id uuid references message_jobs(id) on delete set null,
  campaign_id uuid references campaigns(id) on delete cascade not null,
  contact_id uuid references contacts(id) on delete cascade not null,
  contact_phone text not null,
  contact_name text not null,
  message_text text,
  status text not null check (status in ('sent', 'failed', 'skipped')),
  error_message text,
  sent_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_message_logs_campaign_id on message_logs(campaign_id);
create index idx_message_logs_status on message_logs(status);
create index idx_message_logs_user_id on message_logs(user_id);

-- ============================================
-- OPT OUTS (suppression list)
-- ============================================
create table opt_outs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  phone text not null,
  reason text,
  created_at timestamptz not null default now()
);

create index idx_opt_outs_user_id on opt_outs(user_id);
create index idx_opt_outs_phone on opt_outs(phone);
create unique index idx_opt_outs_user_phone on opt_outs(user_id, phone);

-- ============================================
-- UPDATED_AT TRIGGER FUNCTION
-- ============================================
create or replace function update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Apply to all tables with updated_at
create trigger update_whatsapp_accounts_updated_at before update on whatsapp_accounts for each row execute function update_updated_at_column();
create trigger update_contact_lists_updated_at before update on contact_lists for each row execute function update_updated_at_column();
create trigger update_contacts_updated_at before update on contacts for each row execute function update_updated_at_column();
create trigger update_ai_agents_updated_at before update on ai_agents for each row execute function update_updated_at_column();
create trigger update_campaigns_updated_at before update on campaigns for each row execute function update_updated_at_column();
create trigger update_message_jobs_updated_at before update on message_jobs for each row execute function update_updated_at_column();

-- ============================================
-- CONTACT COUNT TRIGGER
-- ============================================
create or replace function update_contact_list_count()
returns trigger as $$
begin
  if (tg_op = 'INSERT') then
    update contact_lists set contact_count = contact_count + 1 where id = new.list_id;
  elsif (tg_op = 'DELETE') then
    update contact_lists set contact_count = contact_count - 1 where id = old.list_id;
  end if;
  return null;
end;
$$ language plpgsql;

create trigger update_contact_count after insert or delete on contacts for each row execute function update_contact_list_count();

-- ============================================
-- ROW LEVEL SECURITY
-- ============================================
alter table whatsapp_accounts enable row level security;
alter table contact_lists enable row level security;
alter table contacts enable row level security;
alter table contact_field_definitions enable row level security;
alter table contact_field_values enable row level security;
alter table ai_agents enable row level security;
alter table campaigns enable row level security;
alter table campaign_steps enable row level security;
alter table message_jobs enable row level security;
alter table message_logs enable row level security;
alter table opt_outs enable row level security;

-- RLS Policies: user_id = auth.uid()
-- WhatsApp accounts
create policy "Users can view own whatsapp accounts" on whatsapp_accounts for select using (auth.uid() = user_id);
create policy "Users can insert own whatsapp accounts" on whatsapp_accounts for insert with check (auth.uid() = user_id);
create policy "Users can update own whatsapp accounts" on whatsapp_accounts for update using (auth.uid() = user_id);
create policy "Users can delete own whatsapp accounts" on whatsapp_accounts for delete using (auth.uid() = user_id);

-- Contact lists
create policy "Users can view own contact lists" on contact_lists for select using (auth.uid() = user_id);
create policy "Users can insert own contact lists" on contact_lists for insert with check (auth.uid() = user_id);
create policy "Users can update own contact lists" on contact_lists for update using (auth.uid() = user_id);
create policy "Users can delete own contact lists" on contact_lists for delete using (auth.uid() = user_id);

-- Contacts
create policy "Users can view own contacts" on contacts for select using (auth.uid() = user_id);
create policy "Users can insert own contacts" on contacts for insert with check (auth.uid() = user_id);
create policy "Users can update own contacts" on contacts for update using (auth.uid() = user_id);
create policy "Users can delete own contacts" on contacts for delete using (auth.uid() = user_id);

-- Contact field definitions
create policy "Users can view own field definitions" on contact_field_definitions for select using (auth.uid() = user_id);
create policy "Users can insert own field definitions" on contact_field_definitions for insert with check (auth.uid() = user_id);
create policy "Users can update own field definitions" on contact_field_definitions for update using (auth.uid() = user_id);
create policy "Users can delete own field definitions" on contact_field_definitions for delete using (auth.uid() = user_id);

-- Contact field values (through contact ownership)
create policy "Users can view own field values" on contact_field_values for select using (
  exists (select 1 from contacts where contacts.id = contact_field_values.contact_id and contacts.user_id = auth.uid())
);
create policy "Users can insert own field values" on contact_field_values for insert with check (
  exists (select 1 from contacts where contacts.id = contact_field_values.contact_id and contacts.user_id = auth.uid())
);
create policy "Users can update own field values" on contact_field_values for update using (
  exists (select 1 from contacts where contacts.id = contact_field_values.contact_id and contacts.user_id = auth.uid())
);
create policy "Users can delete own field values" on contact_field_values for delete using (
  exists (select 1 from contacts where contacts.id = contact_field_values.contact_id and contacts.user_id = auth.uid())
);

-- AI agents
create policy "Users can view own ai agents" on ai_agents for select using (auth.uid() = user_id);
create policy "Users can insert own ai agents" on ai_agents for insert with check (auth.uid() = user_id);
create policy "Users can update own ai agents" on ai_agents for update using (auth.uid() = user_id);
create policy "Users can delete own ai agents" on ai_agents for delete using (auth.uid() = user_id);

-- Campaigns
create policy "Users can view own campaigns" on campaigns for select using (auth.uid() = user_id);
create policy "Users can insert own campaigns" on campaigns for insert with check (auth.uid() = user_id);
create policy "Users can update own campaigns" on campaigns for update using (auth.uid() = user_id);
create policy "Users can delete own campaigns" on campaigns for delete using (auth.uid() = user_id);

-- Campaign steps
create policy "Users can view own campaign steps" on campaign_steps for select using (auth.uid() = user_id);
create policy "Users can insert own campaign steps" on campaign_steps for insert with check (auth.uid() = user_id);
create policy "Users can update own campaign steps" on campaign_steps for update using (auth.uid() = user_id);
create policy "Users can delete own campaign steps" on campaign_steps for delete using (auth.uid() = user_id);

-- Message jobs
create policy "Users can view own message jobs" on message_jobs for select using (auth.uid() = user_id);
create policy "Users can insert own message jobs" on message_jobs for insert with check (auth.uid() = user_id);
create policy "Users can update own message jobs" on message_jobs for update using (auth.uid() = user_id);

-- Message logs
create policy "Users can view own message logs" on message_logs for select using (auth.uid() = user_id);
create policy "Users can insert own message logs" on message_logs for insert with check (auth.uid() = user_id);

-- Opt outs
create policy "Users can view own opt outs" on opt_outs for select using (auth.uid() = user_id);
create policy "Users can insert own opt outs" on opt_outs for insert with check (auth.uid() = user_id);
create policy "Users can delete own opt outs" on opt_outs for delete using (auth.uid() = user_id);

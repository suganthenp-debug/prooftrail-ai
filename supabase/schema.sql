-- ============================================================================
-- ProofTrail AI - Complete Supabase PostgreSQL Schema, RLS Policies & Storage
-- Run this entire script in the Supabase SQL Editor
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. USERS TABLE (profiles synced with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  name text not null default '',
  language text not null default 'English' check (language in ('English', 'Tamil', 'Tanglish')),
  custom_instructions text not null default '',
  privacy_settings jsonb not null default '{"redact_pii": false, "retain_chat_history": true, "audit_notifications": true}'::jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. CASES TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  product_name text not null,
  amount numeric(12, 2) not null check (amount >= 0),
  purchase_date date not null,
  seller text not null,
  problem text not null,
  status text not null default 'open' check (status in ('open', 'awaiting_response', 'escalated', 'resolved')),
  delivery_date date,
  damage_reported_date date,
  seller_response text default '',
  requested_resolution text default '',
  ai_analysis jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_cases_user_id on public.cases(user_id);
create index if not exists idx_cases_created_at on public.cases(created_at desc);

-- ----------------------------------------------------------------------------
-- 3. EVIDENCES TABLE (SHA-256 verified files in Supabase Storage)
-- ----------------------------------------------------------------------------
create table if not exists public.evidences (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  file_name text not null,
  file_url text not null,
  storage_path text not null default '',
  file_hash text not null,
  file_type text not null,
  file_size bigint not null default 0,
  extracted_text text default '',
  uploaded_at timestamptz not null default now()
);

create index if not exists idx_evidences_case_id on public.evidences(case_id);

-- ----------------------------------------------------------------------------
-- 4. MESSAGES TABLE (Persistent AI Assistant Chat History per Case)
-- ----------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  role text not null check (role in ('system', 'user', 'assistant')),
  content text not null,
  tokens_used integer not null default 0,
  prompt_tokens integer not null default 0,
  completion_tokens integer not null default 0,
  cost numeric(12, 6) not null default 0,
  cost_inr numeric(12, 4) not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_case_id on public.messages(case_id, created_at asc);

-- ----------------------------------------------------------------------------
-- 5. FOLLOWUPS TABLE
-- ----------------------------------------------------------------------------
create table if not exists public.followups (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  date date not null,
  channel text not null check (channel in ('Seller', 'Consumer Helpline', 'Consumer Forum')),
  status text not null default 'Pending' check (status in ('Pending', 'Done')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_followups_case_id on public.followups(case_id, date asc);

-- ----------------------------------------------------------------------------
-- 6. COMPLAINT DRAFTS & AUDIT LOGS (Evidence Integrity & Audit Trail)
-- ----------------------------------------------------------------------------
create table if not exists public.complaint_drafts (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  draft_type text not null check (draft_type in ('complaint_email', 'refund_request', 'followup_message')),
  subject text not null default '',
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_complaint_drafts_case_id on public.complaint_drafts(case_id, created_at desc);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_case_id on public.audit_logs(case_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 7. TRIGGERS: auto-create profile on signup & auto-update updated_at
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.users (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'User'), '@', 1))
  )
  on conflict (id) do update
    set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_cases_updated_at on public.cases;
create trigger trg_cases_updated_at
  before update on public.cases
  for each row execute procedure public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.users enable row level security;
alter table public.cases enable row level security;
alter table public.evidences enable row level security;
alter table public.messages enable row level security;
alter table public.followups enable row level security;
alter table public.complaint_drafts enable row level security;
alter table public.audit_logs enable row level security;

-- Users policies
drop policy if exists "Users can view own profile" on public.users;
create policy "Users can view own profile"
  on public.users for select
  using (auth.uid() = id);

drop policy if exists "Users can insert own profile" on public.users;
create policy "Users can insert own profile"
  on public.users for insert
  with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on public.users;
create policy "Users can update own profile"
  on public.users for update
  using (auth.uid() = id);

-- Cases policies
drop policy if exists "Users can view own cases" on public.cases;
create policy "Users can view own cases"
  on public.cases for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create own cases" on public.cases;
create policy "Users can create own cases"
  on public.cases for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own cases" on public.cases;
create policy "Users can update own cases"
  on public.cases for update
  using (auth.uid() = user_id);

drop policy if exists "Users can delete own cases" on public.cases;
create policy "Users can delete own cases"
  on public.cases for delete
  using (auth.uid() = user_id);

-- Evidences policies (ownership via cases.user_id)
drop policy if exists "Users can manage evidences of own cases" on public.evidences;
create policy "Users can manage evidences of own cases"
  on public.evidences for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = evidences.case_id and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.cases c
      where c.id = evidences.case_id and c.user_id = auth.uid()
    )
  );

-- Messages policies
drop policy if exists "Users can manage messages of own cases" on public.messages;
create policy "Users can manage messages of own cases"
  on public.messages for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = messages.case_id and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.cases c
      where c.id = messages.case_id and c.user_id = auth.uid()
    )
  );

-- Followups policies
drop policy if exists "Users can manage followups of own cases" on public.followups;
create policy "Users can manage followups of own cases"
  on public.followups for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = followups.case_id and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.cases c
      where c.id = followups.case_id and c.user_id = auth.uid()
    )
  );

-- Complaint drafts policies
drop policy if exists "Users can manage drafts of own cases" on public.complaint_drafts;
create policy "Users can manage drafts of own cases"
  on public.complaint_drafts for all
  using (
    exists (
      select 1 from public.cases c
      where c.id = complaint_drafts.case_id and c.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.cases c
      where c.id = complaint_drafts.case_id and c.user_id = auth.uid()
    )
  );

-- Audit logs policies
drop policy if exists "Users can view and create own audit logs" on public.audit_logs;
create policy "Users can view and create own audit logs"
  on public.audit_logs for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- 9. SUPABASE STORAGE BUCKET FOR EVIDENCE VAULT
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('evidences', 'evidences', false)
on conflict (id) do nothing;

drop policy if exists "Users can upload evidence to own folder" on storage.objects;
create policy "Users can upload evidence to own folder"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'evidences'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can read own evidence files" on storage.objects;
create policy "Users can read own evidence files"
  on storage.objects for select
  to authenticated
  using (
    bucket_id = 'evidences'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Users can delete own evidence files" on storage.objects;
create policy "Users can delete own evidence files"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'evidences'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

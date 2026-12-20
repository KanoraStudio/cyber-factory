-- Cyber Factory 用テーブル（何度実行してもエラーになりません）
create table if not exists saves (
  uid text primary key,
  save_data text,
  updated_at timestamptz default now()
);
create table if not exists users (
  uid text primary key,
  username text,
  email text,
  updated_at timestamptz default now()
);
create table if not exists leaderboard (
  uid text primary key,
  username text,
  high_score float8,
  updated_at timestamptz default now()
);

alter table saves enable row level security;
alter table users enable row level security;
alter table leaderboard enable row level security;

drop policy if exists "own saves" on saves;
drop policy if exists "own users" on users;
drop policy if exists "read leaderboard" on leaderboard;
drop policy if exists "own leaderboard" on leaderboard;
drop policy if exists "update leaderboard" on leaderboard;

create policy "own saves" on saves for all
  using (auth.uid()::text = uid) with check (auth.uid()::text = uid);
create policy "own users" on users for all
  using (auth.uid()::text = uid) with check (auth.uid()::text = uid);
create policy "read leaderboard" on leaderboard for select using (true);
create policy "own leaderboard" on leaderboard for insert with check (auth.uid()::text = uid);
create policy "update leaderboard" on leaderboard for update
  using (auth.uid()::text = uid) with check (auth.uid()::text = uid);

-- テーブルへのアクセス権限（これが無いと "permission denied for table" になります）
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on table public.saves to authenticated;
grant select, insert, update, delete on table public.users to authenticated;
grant select on table public.leaderboard to anon, authenticated;
grant insert, update on table public.leaderboard to authenticated;

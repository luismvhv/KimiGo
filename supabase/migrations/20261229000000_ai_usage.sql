-- KG-09 · lecciones a medida con IA: cupo diario por usuario.
-- Solo la función lesson-ai (rol service_role) reserva y devuelve cupo; cada usuario puede leer lo suyo.
create table if not exists public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null default ((now() at time zone 'utc')::date),
  count integer not null default 0 check (count >= 0),
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;

drop policy if exists "ai_usage: leer lo propio" on public.ai_usage;
create policy "ai_usage: leer lo propio" on public.ai_usage
  for select to authenticated using ((select auth.uid()) = user_id);

-- Reserva una lección del cupo de hoy. Devuelve el número usado hoy, o null si ya se alcanzó el límite.
create or replace function public.ai_take_quota(p_user uuid, p_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  insert into public.ai_usage as u (user_id, day, count)
  values (p_user, (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set count = u.count + 1
    where u.count < p_limit
  returning u.count into n;
  return n;
end;
$$;

-- Devuelve la reserva cuando la generación falla.
create or replace function public.ai_refund_quota(p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.ai_usage set count = greatest(0, count - 1)
  where user_id = p_user and day = (now() at time zone 'utc')::date;
$$;

revoke all on function public.ai_take_quota(uuid, integer) from public, anon, authenticated;
revoke all on function public.ai_refund_quota(uuid) from public, anon, authenticated;
grant execute on function public.ai_take_quota(uuid, integer) to service_role;
grant execute on function public.ai_refund_quota(uuid) to service_role;

-- Las lecciones a medida se sincronizan como tabla 'ai' en progress.
alter table public.progress drop constraint if exists progress_tbl_check;
alter table public.progress add constraint progress_tbl_check
  check (tbl = any (array['cards', 'attempts', 'themes', 'writing', 'profile', 'days', 'mnemonics', 'groups', 'ai']));

-- Calendario de Adviento 2026
-- Sin Supabase Auth: todas las operaciones pasan por Edge Functions
-- que validan tokens propios y usan la clave secreta en servidor.

create table if not exists public.calendar_config (
  id smallint primary key default 1 check (id = 1),
  title text not null default '25 días para sorprenderte',
  intro text not null default 'Un detalle pequeño, pensado especialmente para ti.',
  start_date date not null default date '2026-12-01',
  total_days smallint not null default 25 check (total_days between 1 and 25),
  timezone text not null default 'America/Bogota',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.calendar_config (id)
values (1)
on conflict (id) do nothing;

create table if not exists public.calendar_days (
  id uuid primary key default gen_random_uuid(),
  calendar_id smallint not null default 1 references public.calendar_config(id) on delete cascade,
  day_number smallint not null check (day_number between 1 and 25),
  title varchar(120) not null default '',
  message text not null default '',
  content_type text not null default 'text'
    check (content_type in ('text', 'image', 'video', 'audio', 'link')),
  -- Para image/video/audio se almacena el path dentro de Storage.
  -- Para link se almacena una URL HTTPS externa.
  content_url text,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (calendar_id, day_number),
  constraint valid_content_url check (
    content_type <> 'link'
    or content_url is null
    or content_url ~* '^https://'
  )
);

create table if not exists public.day_views (
  id uuid primary key default gen_random_uuid(),
  calendar_id smallint not null default 1 references public.calendar_config(id) on delete cascade,
  day_number smallint not null check (day_number between 1 and 25),
  viewed_at timestamptz not null default now(),
  unique (calendar_id, day_number)
);

create index if not exists calendar_days_calendar_day_idx
  on public.calendar_days (calendar_id, day_number);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists calendar_config_set_updated_at on public.calendar_config;
create trigger calendar_config_set_updated_at
before update on public.calendar_config
for each row execute function public.set_updated_at();

drop trigger if exists calendar_days_set_updated_at on public.calendar_days;
create trigger calendar_days_set_updated_at
before update on public.calendar_days
for each row execute function public.set_updated_at();

revoke all on function public.set_updated_at() from public, anon, authenticated;

-- Denegar acceso directo a anon/authenticated. La Edge Function usa la
-- secret key en el servidor y opera con el rol service_role.
alter table public.calendar_config enable row level security;
alter table public.calendar_days enable row level security;
alter table public.day_views enable row level security;

revoke all on table public.calendar_config from anon, authenticated;
revoke all on table public.calendar_days from anon, authenticated;
revoke all on table public.day_views from anon, authenticated;

grant all on table public.calendar_config to service_role;
grant all on table public.calendar_days to service_role;
grant all on table public.day_views to service_role;

-- Bucket privado para medios. Las Edge Functions crean signed upload/download URLs.
insert into storage.buckets (
  id,
  name,
  public,
  file_size_limit,
  allowed_mime_types
)
values (
  'advent-media',
  'advent-media',
  false,
  52428800,
  array[
    'image/jpeg', 'image/png', 'image/webp',
    'video/mp4', 'video/webm',
    'audio/mpeg', 'audio/mp4', 'audio/ogg', 'audio/wav', 'audio/x-wav'
  ]
)
on conflict (id) do update set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- No se crean políticas de Storage para anon/authenticated.
-- Las URL firmadas se emiten después de validar el token administrativo/invitado.

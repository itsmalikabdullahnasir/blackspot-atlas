-- BlackSpot Atlas: roads, crashes, scored 1 km sections and reports from the public.
create extension if not exists postgis;

create role app_user nologin;
grant app_user to current_user with set true;

create table public.roads (
  id bigint generated always as identity primary key,
  ref text,
  name text,
  class text not null check (class in ('motorway', 'trunk', 'primary')),
  geom geometry(LineString, 4326) not null
);
create index roads_geom on public.roads using gist (geom);
create index roads_ref on public.roads (ref);

create table public.districts (
  name text primary key,
  geom geometry(Geometry, 4326) not null
);

create table public.crashes (
  id text primary key,
  happened_on date not null,
  deaths integer not null check (deaths >= 0),
  injuries integer not null check (injuries >= 0),
  vehicles text[] not null,
  cause text,
  precision text not null check (precision in ('spot', 'town', 'district')),
  place text not null,
  road text,
  district text not null references public.districts,
  geom geometry(Point, 4326) not null,
  road_id bigint references public.roads,
  on_road geometry(Point, 4326)
);
create index crashes_geom on public.crashes using gist (geom);

-- Dangerous places sent in by the public. Shown only after a moderator agrees.
create table public.admins (user_id text primary key);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  lon double precision not null check (lon between 60.5 and 78),
  lat double precision not null check (lat between 23.4 and 37.3),
  problem text not null check (problem in ('sharp bend', 'no lights', 'bad surface', 'wrong-side driving', 'no crossing', 'blind junction', 'speeding', 'other')),
  details text not null check (length(details) between 10 and 600),
  status text not null default 'waiting' check (status in ('waiting', 'shown', 'refused')),
  created_at timestamptz not null default now()
);
create index reports_user on public.reports (user_id, created_at);

create function public.current_user_id() returns text
language sql stable set search_path = ''
as $$ select nullif(current_setting('app.user_id', true), '') $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = public.current_user_id()) $$;

-- A person's report always starts as waiting, inside Pakistan, and at most five a day.
create function public.check_report() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if (select count(*) from public.reports r where r.user_id = new.user_id and r.created_at > now() - interval '1 day') >= 5 then
    raise exception 'daily limit' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.districts d where public.st_covers(d.geom, public.st_setsrid(public.st_makepoint(new.lon, new.lat), 4326))) then
    raise exception 'outside pakistan' using errcode = 'P0002';
  end if;
  new.status := 'waiting';
  new.created_at := now();
  return new;
end $$;
create trigger check_report before insert on public.reports for each row execute function public.check_report();

alter table public.roads enable row level security;
alter table public.districts enable row level security;
alter table public.crashes enable row level security;
alter table public.admins enable row level security;
alter table public.reports enable row level security;

create policy "anyone reads roads" on public.roads for select to app_user using (true);
create policy "anyone reads districts" on public.districts for select to app_user using (true);
create policy "anyone reads crashes" on public.crashes for select to app_user using (true);
create policy "read shown, own, or all for admins" on public.reports for select to app_user
  using (status = 'shown' or user_id = public.current_user_id() or public.is_admin());
create policy "send your own" on public.reports for insert to app_user with check (user_id = public.current_user_id());
create policy "admins decide" on public.reports for update to app_user using (public.is_admin()) with check (public.is_admin());
create policy "remove your own" on public.reports for delete to app_user using (user_id = public.current_user_id());

grant usage on schema public to app_user;
grant select on public.roads, public.districts, public.crashes to app_user;
grant select, insert, delete on public.reports to app_user;
grant update (status) on public.reports to app_user;
revoke execute on function public.check_report() from public;
grant execute on function public.current_user_id(), public.is_admin() to app_user;

-- La Arena · esquema de Supabase (cuenta personal, proyecto «la-arena»)
-- Se puede ejecutar varias veces sin romper nada.

create extension if not exists pgcrypto;

-- Perfil de cada usuario (se crea solo al iniciar sesión con Google)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role text not null default 'student' check (role in ('student','teacher')),
  birth_year int,
  consent_at timestamptz,
  guardian_consent boolean default false,
  created_at timestamptz not null default now()
);

create or replace function public.crear_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists al_crear_usuario on auth.users;
create trigger al_crear_usuario after insert on auth.users for each row execute function public.crear_perfil();

-- Aprendices (las mascotas que cada estudiante crea y entrena)
create table if not exists public.aprendices (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  nombre text not null check (char_length(nombre) between 1 and 30),
  color int not null default 0,
  accesorio text not null default 'ninguno',
  personalidad text not null default 'curioso',
  voz text not null default 'Puck',
  elo int not null default 1000,
  created_at timestamptz not null default now(),
  unique (owner, nombre)
);

-- Lecciones: cada idea que el aprendiz entendió, o un error a propósito que el estudiante detectó.
-- Cadena de hashes: cada fila guarda el hash de la anterior del mismo aprendiz (si alguien la edita, se rompe).
create table if not exists public.lecciones (
  id bigint generated always as identity primary key,
  aprendiz_id uuid not null references public.aprendices(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  tema text not null,
  tipo text not null default 'idea' check (tipo in ('idea','error')),
  concepto text not null,
  resumen text not null default '',
  claridad smallint not null default 3 check (claridad between 0 and 5),
  prev_hash text,
  hash text unique,
  created_at timestamptz not null default now()
);
create index if not exists lecciones_aprendiz_tema on public.lecciones (aprendiz_id, tema);

create or replace function public.encadenar_leccion() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare previo text;
begin
  select hash into previo from public.lecciones where aprendiz_id = new.aprendiz_id order by id desc limit 1;
  new.prev_hash := coalesce(previo, '0');
  new.hash := encode(digest(new.prev_hash || '|' || new.tema || '|' || new.tipo || '|' || new.concepto || '|' || new.resumen || '|' || new.claridad || '|' || now()::text, 'sha256'), 'hex');
  return new;
end $$;
drop trigger if exists antes_de_leccion on public.lecciones;
create trigger antes_de_leccion before insert on public.lecciones for each row execute function public.encadenar_leccion();

-- Sesiones de entrenamiento (solo texto: la voz nunca se guarda)
create table if not exists public.sesiones (
  id uuid primary key default gen_random_uuid(),
  aprendiz_id uuid not null references public.aprendices(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade default auth.uid(),
  tema text,
  minutos int,
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  transcript jsonb default '[]'::jsonb,
  resumen text
);

-- Peleas de la Arena
create table if not exists public.peleas (
  id uuid primary key default gen_random_uuid(),
  owner uuid references public.profiles(id) on delete set null default auth.uid(),
  tema text not null,
  a_id uuid references public.aprendices(id) on delete set null,
  b_id uuid references public.aprendices(id) on delete set null,
  turnos jsonb not null default '[]'::jsonb,
  susurros jsonb not null default '{}'::jsonb,
  kpis jsonb,
  total_a int, total_b int,
  ganador text check (ganador in ('A','B','empate')),
  juez jsonb,
  created_at timestamptz not null default now()
);

-- Puntos y nivel por aprendiz (10 puntos = 1 nivel)
create or replace view public.aprendiz_nivel with (security_invoker = true) as
select a.id as aprendiz_id, a.owner,
  coalesce(sum(case when l.tipo = 'idea' then l.claridad else 2 end), 0)::int as puntos,
  (coalesce(sum(case when l.tipo = 'idea' then l.claridad else 2 end), 0) / 10)::int as nivel,
  count(*) filter (where l.tipo = 'error')::int as errores_detectados
from public.aprendices a left join public.lecciones l on l.aprendiz_id = a.id
group by a.id, a.owner;

-- Ranking público: solo nombre, color y Elo
create or replace view public.ranking as
select a.id, a.nombre, a.color, a.elo, p.display_name as entrenador
from public.aprendices a join public.profiles p on p.id = a.owner;

-- Seguridad por fila: cada quien ve y edita solo lo suyo
alter table public.profiles enable row level security;
alter table public.aprendices enable row level security;
alter table public.lecciones enable row level security;
alter table public.sesiones enable row level security;
alter table public.peleas enable row level security;

do $$ begin
  -- profiles
  drop policy if exists perfil_propio on public.profiles;
  create policy perfil_propio on public.profiles for all using (id = auth.uid()) with check (id = auth.uid());
  -- aprendices
  drop policy if exists aprendiz_propio on public.aprendices;
  create policy aprendiz_propio on public.aprendices for all using (owner = auth.uid()) with check (owner = auth.uid());
  -- lecciones: leer y agregar lo propio; no se editan (la cadena se rompería)
  drop policy if exists leccion_leer on public.lecciones;
  create policy leccion_leer on public.lecciones for select using (owner = auth.uid());
  drop policy if exists leccion_agregar on public.lecciones;
  create policy leccion_agregar on public.lecciones for insert with check (owner = auth.uid() and exists (select 1 from public.aprendices a where a.id = aprendiz_id and a.owner = auth.uid()));
  drop policy if exists leccion_borrar on public.lecciones;
  create policy leccion_borrar on public.lecciones for delete using (owner = auth.uid());
  -- sesiones
  drop policy if exists sesion_propia on public.sesiones;
  create policy sesion_propia on public.sesiones for all using (owner = auth.uid()) with check (owner = auth.uid());
  -- peleas: las ve quien la creó
  drop policy if exists pelea_propia on public.peleas;
  create policy pelea_propia on public.peleas for all using (owner = auth.uid()) with check (owner = auth.uid());
end $$;

grant select on public.ranking to anon, authenticated;
grant select on public.aprendiz_nivel to authenticated;

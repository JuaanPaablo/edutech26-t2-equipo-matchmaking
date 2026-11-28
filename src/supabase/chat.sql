-- La Arena · entrenar por chat (en la app, Telegram, WhatsApp). Se puede ejecutar varias veces.
-- Escribe solo el Worker (clave secreta); cada estudiante puede LEER sus propias filas (RLS).

-- Código de un solo uso que enlaza un chat (app, Telegram o WhatsApp) con un aprendiz y un tema
create table if not exists public.chat_vinculos (
  codigo text primary key check (codigo ~ '^[A-Z2-9]{6}$'),
  aprendiz_id uuid not null references public.aprendices(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade,
  tema text not null default '',
  canal text check (canal in ('app','telegram','whatsapp')),
  chat_id text,                       -- id del chat en Telegram/WhatsApp (nunca el teléfono en claro en la app)
  nombre text,                        -- nombre que muestra Telegram
  created_at timestamptz not null default now(),
  conectado_at timestamptz
);
create index if not exists chat_vinculos_chat on public.chat_vinculos (canal, chat_id);

-- Mensajes del chat de entrenamiento (solo texto; las notas de voz se transcriben y no se guardan)
create table if not exists public.chat_mensajes (
  id bigint generated always as identity primary key,
  codigo text references public.chat_vinculos(codigo) on delete set null,
  aprendiz_id uuid not null references public.aprendices(id) on delete cascade,
  owner uuid not null references public.profiles(id) on delete cascade,
  tema text not null default '',
  canal text not null default 'app',
  de text not null check (de in ('alumno','mascota')),
  texto text not null,
  emocion text,
  created_at timestamptz not null default now()
);
create index if not exists chat_mensajes_codigo on public.chat_mensajes (codigo, id);
create index if not exists chat_mensajes_aprendiz on public.chat_mensajes (aprendiz_id, tema, id);

alter table public.chat_vinculos enable row level security;
alter table public.chat_mensajes enable row level security;
drop policy if exists "leer mis vinculos" on public.chat_vinculos;
create policy "leer mis vinculos" on public.chat_vinculos for select using (owner = auth.uid());
drop policy if exists "leer mis mensajes" on public.chat_mensajes;
create policy "leer mis mensajes" on public.chat_mensajes for select using (owner = auth.uid());

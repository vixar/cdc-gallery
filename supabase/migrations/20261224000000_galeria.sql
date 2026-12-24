-- Galería abierta: cualquiera lee, solo una cuenta escribe.

-- 1. Quién administra. Fuera del esquema público: la API ni siquiera la enseña.
create schema if not exists privado;
revoke all on schema privado from public;
grant usage on schema privado to anon, authenticated;

create table privado.administradora (
  unica   boolean primary key default true check (unica),   -- solo cabe una fila
  usuario uuid not null references auth.users (id) on delete cascade
);
alter table privado.administradora enable row level security;
revoke all on privado.administradora from public, anon, authenticated;

create function privado.es_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from privado.administradora where usuario = (select auth.uid())) $$;
revoke all on function privado.es_admin() from public;
grant execute on function privado.es_admin() to anon, authenticated;

-- La página pregunta con esto si debe enseñar el panel
create function public.soy_admin() returns boolean
language sql stable security invoker set search_path = ''
as $$ select privado.es_admin() $$;
revoke all on function public.soy_admin() from public;
grant execute on function public.soy_admin() to anon, authenticated;

-- 2. Las obras
create table public.obras (
  id       text primary key check (id ~ '^[A-Za-z0-9_-]{6,80}$'),
  titulo   text not null check (char_length(titulo) between 1 and 80),
  historia text not null default '' check (char_length(historia) <= 900),
  tecnica  text not null default '' check (char_length(tecnica) <= 60),
  anio     text not null default '' check (char_length(anio) <= 12),
  medidas  text not null default '' check (char_length(medidas) <= 30),
  estilo   text not null default '' check (estilo in ('', 'gestual', 'geometrico', 'acuarela', 'recorte', 'nocturno')),
  armonia  text not null default '' check (armonia in ('', 'mono', 'analoga', 'comp', 'dividida', 'triada')),
  luz      integer check (luz between 2200 and 7000),
  tonos    text[] not null default '{}' check (cardinality(tonos) in (0, 3)),
  fecha    bigint not null,
  archivo  text not null check (archivo ~ '^[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+$'),               -- el original, sin tocar
  pared    text not null default '' check (pared ~ '^([A-Za-z0-9_-]+/[A-Za-z0-9_.-]+)?$'),   -- copia para la sala
  mini     text not null default '' check (mini ~ '^([A-Za-z0-9_-]+/[A-Za-z0-9_.-]+)?$')     -- copia para la fila
);

-- 3. Nombre, mensaje y muestras
create table public.ajustes (
  unica        boolean primary key default true check (unica),
  artista      text not null default '' check (char_length(artista) <= 60),
  mensaje      text check (char_length(mensaje) <= 160),   -- null: sin escribir; '': borrado a propósito
  nombre       text not null default '' check (char_length(nombre) <= 22),
  sin_muestras boolean not null default false
);
insert into public.ajustes default values;

-- 4. Permisos: primero se quita todo, luego se da lo justo
alter table public.obras   enable row level security;
alter table public.ajustes enable row level security;
revoke all on public.obras, public.ajustes from public, anon, authenticated;
grant select on public.obras, public.ajustes to anon, authenticated;
grant insert, update, delete on public.obras to authenticated;
grant update on public.ajustes to authenticated;

create policy "cualquiera mira las obras" on public.obras for select to anon, authenticated using (true);
create policy "la artista cuelga"         on public.obras for insert to authenticated with check ((select privado.es_admin()));
create policy "la artista edita"          on public.obras for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));
create policy "la artista quita"          on public.obras for delete to authenticated using ((select privado.es_admin()));
create policy "cualquiera lee la firma"   on public.ajustes for select to anon, authenticated using (true);
create policy "la artista firma"          on public.ajustes for update to authenticated using ((select privado.es_admin())) with check ((select privado.es_admin()));

-- 5. Los archivos: se abren por su dirección, pero nadie más puede listarlos, subirlos ni borrarlos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('obras', 'obras', true, 33554432, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

create policy "la artista ve sus archivos"   on storage.objects for select to authenticated using (bucket_id = 'obras' and (select privado.es_admin()));
create policy "la artista sube archivos"     on storage.objects for insert to authenticated with check (bucket_id = 'obras' and (select privado.es_admin()));
create policy "la artista cambia archivos"   on storage.objects for update to authenticated using (bucket_id = 'obras' and (select privado.es_admin())) with check (bucket_id = 'obras' and (select privado.es_admin()));
create policy "la artista borra archivos"    on storage.objects for delete to authenticated using (bucket_id = 'obras' and (select privado.es_admin()));

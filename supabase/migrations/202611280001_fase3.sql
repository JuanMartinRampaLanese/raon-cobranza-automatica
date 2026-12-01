create extension if not exists pgcrypto;
create schema if not exists private;

create table public.organizaciones (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(trim(nombre)) > 0),
  config jsonb not null default '{}'::jsonb,
  activada_el timestamptz,
  linea_base jsonb,
  creado_el timestamptz not null default now(),
  actualizado_el timestamptz not null default now()
);

create table public.miembros (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  usuario_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  rol text not null default 'duenio' check (rol in ('duenio', 'miembro')),
  creado_el timestamptz not null default now(),
  unique (organizacion_id, usuario_id)
);

create index miembros_usuario_id_idx on public.miembros(usuario_id);
create index miembros_organizacion_id_idx on public.miembros(organizacion_id);

create table public.deudores (
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  id text not null,
  id_externo text,
  nombre text not null check (length(trim(nombre)) > 0),
  email text,
  telefono text,
  whatsapp_consentimiento_el timestamptz,
  pausado boolean not null default false,
  creado_el timestamptz not null default now(),
  actualizado_el timestamptz not null default now(),
  primary key (organizacion_id, id)
);

create index deudores_organizacion_id_idx on public.deudores(organizacion_id);

create table public.deudas (
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  id text not null,
  id_externo text,
  deudor_id text not null,
  concepto text not null check (length(trim(concepto)) > 0),
  centavos bigint not null check (centavos >= 0),
  moneda text not null check (moneda in ('UYU', 'USD', 'ARS', 'EUR')),
  vencimiento date not null,
  estado text not null check (estado in ('pendiente', 'pagada', 'pausada', 'pago_informado')),
  ultima_etapa text check (ultima_etapa in ('previo', 'vencido', 'aviso2', 'aviso3', 'humano', 'gracias')),
  fecha_ultima_etapa date,
  pagada_el date,
  creado_el timestamptz not null default now(),
  actualizado_el timestamptz not null default now(),
  primary key (organizacion_id, id),
  foreign key (organizacion_id, deudor_id)
    references public.deudores(organizacion_id, id) on delete cascade
);

create index deudas_organizacion_id_idx on public.deudas(organizacion_id);
create index deudas_deudor_id_idx on public.deudas(organizacion_id, deudor_id);

create table public.plantillas (
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  etapa text not null check (etapa in ('previo', 'vencido', 'aviso2', 'aviso3', 'humano', 'gracias', 'estado_cuenta')),
  asunto text not null default '',
  cuerpo text not null default '',
  whatsapp text not null default '',
  actualizado_el timestamptz not null default now(),
  primary key (organizacion_id, etapa)
);

create index plantillas_organizacion_id_idx on public.plantillas(organizacion_id);

create table public.envios (
  id uuid primary key default gen_random_uuid(),
  mensaje_id uuid not null,
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  deuda_id text not null,
  deudor_id text not null,
  etapa text not null check (etapa in ('previo', 'vencido', 'aviso2', 'aviso3', 'humano', 'gracias', 'estado_cuenta')),
  canal text not null check (canal in ('email', 'whatsapp')),
  para text not null,
  para_original text not null,
  asunto text,
  cuerpo text not null,
  estado text not null check (estado in ('enviando', 'enviado', 'error')),
  error text,
  id_proveedor text,
  creado_el timestamptz not null default now(),
  actualizado_el timestamptz not null default now(),
  foreign key (organizacion_id, deuda_id)
    references public.deudas(organizacion_id, id) on delete cascade,
  foreign key (organizacion_id, deudor_id)
    references public.deudores(organizacion_id, id) on delete cascade
);

create index envios_organizacion_id_idx on public.envios(organizacion_id);
create index envios_deudor_id_idx on public.envios(organizacion_id, deudor_id, creado_el desc);
create unique index envios_deuda_etapa_canal_unico
  on public.envios(deuda_id, etapa, canal)
  where estado <> 'error';

create table public.enlaces_deudor (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  deudor_id text not null,
  token_hash text not null unique check (length(token_hash) = 64),
  vence_el timestamptz not null,
  creado_el timestamptz not null default now(),
  foreign key (organizacion_id, deudor_id)
    references public.deudores(organizacion_id, id) on delete cascade
);

create index enlaces_deudor_organizacion_id_idx on public.enlaces_deudor(organizacion_id);
create index enlaces_deudor_deudor_id_idx on public.enlaces_deudor(organizacion_id, deudor_id);

create table public.eventos (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  deudor_id text not null,
  tipo text not null check (tipo in ('pago_informado', 'coordinar', 'respuesta_whatsapp', 'baja')),
  datos jsonb not null default '{}'::jsonb,
  creado_el timestamptz not null default now(),
  foreign key (organizacion_id, deudor_id)
    references public.deudores(organizacion_id, id) on delete cascade
);

create index eventos_organizacion_id_idx on public.eventos(organizacion_id);
create index eventos_deudor_id_idx on public.eventos(organizacion_id, deudor_id, creado_el desc);

create table public.claves_api (
  id uuid primary key default gen_random_uuid(),
  organizacion_id uuid not null references public.organizaciones(id) on delete cascade,
  nombre text not null,
  clave_hash text not null unique,
  ultimos_caracteres text not null,
  revocada_el timestamptz,
  creado_el timestamptz not null default now()
);

create index claves_api_organizacion_id_idx on public.claves_api(organizacion_id);

create or replace function private.organizaciones_del_usuario()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select organizacion_id
  from public.miembros
  where usuario_id = (select auth.uid())
$$;

revoke all on function private.organizaciones_del_usuario() from public;
grant usage on schema private to authenticated;
grant execute on function private.organizaciones_del_usuario() to authenticated;

create or replace function public.asegurar_organizacion(
  p_nombre text,
  p_config jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := (select auth.uid());
  v_organizacion uuid;
  v_email text;
begin
  if v_usuario is null then
    raise exception 'Se requiere una sesión autenticada';
  end if;

  select organizacion_id into v_organizacion
  from public.miembros
  where usuario_id = v_usuario
  order by creado_el
  limit 1;

  if v_organizacion is not null then
    return v_organizacion;
  end if;

  select email into v_email from auth.users where id = v_usuario;
  insert into public.organizaciones(nombre, config)
  values (coalesce(nullif(trim(p_nombre), ''), 'Mi negocio'), coalesce(p_config, '{}'::jsonb))
  returning id into v_organizacion;

  insert into public.miembros(organizacion_id, usuario_id, email, rol)
  values (v_organizacion, v_usuario, coalesce(v_email, ''), 'duenio');

  return v_organizacion;
end
$$;

revoke all on function public.asegurar_organizacion(text, jsonb) from public;
grant execute on function public.asegurar_organizacion(text, jsonb) to authenticated;

alter table public.organizaciones enable row level security;
alter table public.miembros enable row level security;
alter table public.deudores enable row level security;
alter table public.deudas enable row level security;
alter table public.plantillas enable row level security;
alter table public.envios enable row level security;
alter table public.enlaces_deudor enable row level security;
alter table public.eventos enable row level security;
alter table public.claves_api enable row level security;

revoke all on all tables in schema public from anon;
revoke all on all tables in schema public from authenticated;
grant select, update on public.organizaciones to authenticated;
grant select, insert, update, delete on public.miembros to authenticated;
grant select, insert, update, delete on public.deudores to authenticated;
grant select, insert, update, delete on public.deudas to authenticated;
grant select, insert, update, delete on public.plantillas to authenticated;
grant select, insert, update, delete on public.envios to authenticated;
grant select, insert, update, delete on public.enlaces_deudor to authenticated;
grant select, insert, update, delete on public.eventos to authenticated;
grant select, insert, update, delete on public.claves_api to authenticated;

create policy organizaciones_select on public.organizaciones
  for select to authenticated
  using (id in (select private.organizaciones_del_usuario()));
create policy organizaciones_update on public.organizaciones
  for update to authenticated
  using (id in (select private.organizaciones_del_usuario()))
  with check (id in (select private.organizaciones_del_usuario()));

create policy miembros_select on public.miembros
  for select to authenticated
  using (organizacion_id in (select private.organizaciones_del_usuario()));
create policy miembros_insert on public.miembros
  for insert to authenticated
  with check (organizacion_id in (select private.organizaciones_del_usuario()));
create policy miembros_update on public.miembros
  for update to authenticated
  using (organizacion_id in (select private.organizaciones_del_usuario()))
  with check (organizacion_id in (select private.organizaciones_del_usuario()));
create policy miembros_delete on public.miembros
  for delete to authenticated
  using (organizacion_id in (select private.organizaciones_del_usuario()));

do $$
declare
  tabla text;
begin
  foreach tabla in array array['deudores', 'deudas', 'plantillas', 'envios', 'enlaces_deudor', 'eventos', 'claves_api']
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (organizacion_id in (select private.organizaciones_del_usuario()))',
      tabla || '_select', tabla
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check (organizacion_id in (select private.organizaciones_del_usuario()))',
      tabla || '_insert', tabla
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using (organizacion_id in (select private.organizaciones_del_usuario())) with check (organizacion_id in (select private.organizaciones_del_usuario()))',
      tabla || '_update', tabla
    );
    execute format(
      'create policy %I on public.%I for delete to authenticated using (organizacion_id in (select private.organizaciones_del_usuario()))',
      tabla || '_delete', tabla
    );
  end loop;
end
$$;

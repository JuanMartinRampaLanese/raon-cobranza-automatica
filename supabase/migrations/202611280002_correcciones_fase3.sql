-- Corrige la idempotencia multiempresa sin modificar la migración ya aplicada.
drop index if exists public.envios_deuda_etapa_canal_unico;

create unique index envios_deuda_etapa_canal_unico
  on public.envios(organizacion_id, deuda_id, etapa, canal)
  where estado <> 'error' and etapa <> 'estado_cuenta';

-- Estas tablas son de auditoría o administración. El navegador solo las lee;
-- todas sus escrituras pasan por el cliente secreto del servidor.
revoke insert, update, delete on table public.miembros from authenticated;
revoke insert, update, delete on table public.envios from authenticated;
revoke insert, update, delete on table public.enlaces_deudor from authenticated;
revoke insert, update, delete on table public.eventos from authenticated;
revoke insert, update, delete on table public.claves_api from authenticated;

drop policy if exists miembros_insert on public.miembros;
drop policy if exists miembros_update on public.miembros;
drop policy if exists miembros_delete on public.miembros;

drop policy if exists envios_insert on public.envios;
drop policy if exists envios_update on public.envios;
drop policy if exists envios_delete on public.envios;

drop policy if exists enlaces_deudor_insert on public.enlaces_deudor;
drop policy if exists enlaces_deudor_update on public.enlaces_deudor;
drop policy if exists enlaces_deudor_delete on public.enlaces_deudor;

drop policy if exists eventos_insert on public.eventos;
drop policy if exists eventos_update on public.eventos;
drop policy if exists eventos_delete on public.eventos;

drop policy if exists claves_api_insert on public.claves_api;
drop policy if exists claves_api_update on public.claves_api;
drop policy if exists claves_api_delete on public.claves_api;

revoke execute on function public.asegurar_organizacion(text, jsonb) from anon;

import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { hayConfigSupabasePublica, obtenerConfigSupabasePublica } from "@/lib/supabase/config";

const RUTAS_PROTEGIDAS = [
  "/panel",
  "/importar",
  "/envios",
  "/configuracion",
];

export async function actualizarSesion(request: NextRequest) {
  if (!hayConfigSupabasePublica()) return NextResponse.next({ request });

  const { url, publishableKey } = obtenerConfigSupabasePublica();
  let response = NextResponse.next({ request });
  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesAEscribir, cacheHeaders) {
        cookiesAEscribir.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesAEscribir.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(cacheHeaders).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const protegido = RUTAS_PROTEGIDAS.some(
    (ruta) =>
      request.nextUrl.pathname === ruta ||
      request.nextUrl.pathname.startsWith(`${ruta}/`),
  );
  if (!data?.claims && protegido) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/acceso";
    destino.searchParams.set(
      "next",
      `${request.nextUrl.pathname}${request.nextUrl.search}`,
    );
    return NextResponse.redirect(destino);
  }

  return response;
}

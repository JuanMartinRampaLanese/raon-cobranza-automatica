import { NextResponse, type NextRequest } from "next/server";

import { cronAutorizado } from "@/lib/cron/autorizacion";
import { ejecutarCobranzaDiaria } from "@/lib/servidor/cobranza";

export async function GET(request: NextRequest) {
  if (
    !cronAutorizado(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    const resultados = await ejecutarCobranzaDiaria();
    return NextResponse.json({
      organizaciones: resultados.length,
      enviados: resultados.reduce((total, item) => total + item.enviados, 0),
      omitidos: resultados.reduce((total, item) => total + item.omitidos, 0),
      errores: resultados.reduce((total, item) => total + item.errores, 0),
    });
  } catch {
    return NextResponse.json(
      { error: "No se pudo completar la corrida" },
      { status: 500 },
    );
  }
}

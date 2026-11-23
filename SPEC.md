# SPEC — Cobranza automática para pymes

> Producto de **RAON** (agencia de automatización e IA para pymes, Montevideo).
> Este archivo es la fuente de verdad. Codex implementa una fase por tarea y marca los ítems al terminar.

---

## 1. Qué es

Un sistema que manda **recordatorios de cobro automáticos por mail y WhatsApp** según los días de atraso de cada deuda:
- aviso antes del vencimiento, el día después, a los 7 y a los 15 días;
- a los 30 días deja de escribirle al deudor y **le avisa al dueño que llame**;
- cuando alguien paga, le **agradece** y corta la secuencia;
- cada mensaje trae un **enlace** donde el deudor ve su estado de cuenta y puede avisar "Ya pagué" o "Quiero coordinar";
- un panel muestra cuánto hay vencido, por tramos de atraso, y cómo mejora desde que se activó.

Nunca manda dos veces el mismo aviso, solo manda en días hábiles y todo se puede probar antes con una vista previa.

## 2. Para quién

Negocios que cobran todos los meses a muchos clientes: estudios contables (honorarios), administradoras de edificios (gastos comunes), inmobiliarias que cobran alquileres directo, academias, gimnasios y veterinarias.

## 3. Stack

- Next.js (versión estable actual, App Router) + TypeScript `strict`
- Tailwind CSS + shadcn/ui
- ExcelJS (`.xlsx`) + Papa Parse (`.csv`) para importar
- Zod, Vitest
- Supabase (Auth + Postgres) — **desde la Fase 3**; sin variables de Supabase la app funciona en modo demo local
- Resend para mail (Fase 3) y WhatsApp Cloud API de Meta (Fase 4, opcional)
- Vercel + Vercel Cron
- esbuild para generar el código del nodo de n8n

## 4. Estructura de carpetas

```
app/
  page.tsx                 landing
  panel/                   KPIs, tramos, tabla de deudas
  importar/
  envios/                  envíos de hoy (vista previa) y simular fecha
  configuracion/           negocio, etapas, feriados, plantillas
  p/[token]/               página pública del deudor (Fase 3)
  api/cron/cobranza/       (Fase 3)
  api/whatsapp/webhook/    (Fase 4)
  api/pagos/               (Fase 4)
lib/
  fechas/                  hoy en Montevideo, días hábiles, feriados
  importar/                archivo → deudores y deudas, con reporte de errores
  motor/                   calcularEnvios (funciones puras)
  plantillas/              textos por defecto, render y formato es-UY
  almacen/                 interfaz Almacen + local y Supabase
  canales/                 email (Resend) y whatsapp (Meta), con modo prueba
scripts/simular.ts         CLI
n8n/                       código del nodo, workflow y guía
supabase/migrations/       (Fase 3)
test-data/                 datos inventados + resultados esperados
referencia/                (opcional) MVP original en n8n
```

## 5. Modelo de datos (TypeScript)

```ts
type Moneda = 'UYU' | 'USD' | 'ARS' | 'EUR';
type EstadoDeuda = 'pendiente' | 'pagada' | 'pausada' | 'pago_informado';
type Etapa = 'previo' | 'vencido' | 'aviso2' | 'aviso3' | 'humano' | 'gracias';
type Canal = 'email' | 'whatsapp';

interface Deudor {
  id: string;
  idExterno?: string;
  nombre: string;
  email?: string;
  telefono?: string;               // formato internacional, ej. +59899123456
  whatsappConsentimiento: boolean;
  pausado: boolean;                // respondió, está negociando, etc.
}

interface Deuda {
  id: string;
  idExterno?: string;
  deudorId: string;
  concepto: string;                // "Honorarios octubre 2026"
  centavos: number;
  moneda: Moneda;
  vencimiento: string;             // 'AAAA-MM-DD'
  estado: EstadoDeuda;
  ultimaEtapa: Etapa | null;
  fechaUltimaEtapa?: string;
  pagadaEl?: string;
}

interface ConfigCobranza {
  negocio: string;
  datosPago: string;               // "BROU, cuenta 000000000-00000, a nombre de ..."
  emailDuenio: string;             // recibe las alertas "llamar a ..."
  etapas: { id: 'previo' | 'vencido' | 'aviso2' | 'aviso3'; desde: number }[];
  diasAlertaHumano: number;        // 30
  diasHabiles: number[];           // 1..5 (lunes a viernes)
  feriados: string[];              // 'AAAA-MM-DD'
  canales: { email: boolean; whatsapp: boolean };
  agruparPorDeudor: boolean;       // true
}

interface Envio {
  deudorId: string;
  deudaIds: string[];              // las deudas que avanzan de etapa con este mensaje
  etapa: Etapa;
  canal: Canal;
  para: string;                    // email o teléfono (o emailDuenio si etapa = 'humano')
  asunto?: string;
  cuerpo: string;
  whatsapp?: { plantilla: string; variables: string[] };
  claves: string[];                // `${deudaId}:${etapa}:${canal}` para idempotencia
}

interface Advertencia { deudorId?: string; deudaId?: string; motivo: string; }
```

Configuración por defecto (la misma del MVP en n8n):
```ts
etapas: [
  { id: 'previo',  desde: -3 },
  { id: 'vencido', desde: 1 },
  { id: 'aviso2',  desde: 7 },
  { id: 'aviso3',  desde: 15 },
],
diasAlertaHumano: 30,
diasHabiles: [1, 2, 3, 4, 5],
feriados: feriados no laborables de Uruguay del año en curso y el siguiente
          (1/1, 1/5, 18/7, 25/8, 25/12); el usuario puede agregar más.
```

## 6. Motor (`lib/motor/`)

```ts
calcularEnvios(entrada: {
  deudores: Deudor[];
  deudas: Deuda[];
  config: ConfigCobranza;
  hoy: string;                     // 'AAAA-MM-DD' en America/Montevideo
  plantillas?: Plantillas;         // si no, las por defecto
}): {
  envios: Envio[];
  actualizaciones: { deudaId: string; ultimaEtapa: Etapa; fechaUltimaEtapa: string }[];
  advertencias: Advertencia[];
}
```

Reglas, en este orden:
1. Si `hoy` no es día hábil o es feriado → no hay envíos (devolver listas vacías). El día hábil siguiente se ponen al día solos gracias a la regla 5.
2. `dias = hoy − vencimiento` en días de calendario (positivo = atraso).
3. **Pagada:** si `ultimaEtapa !== 'gracias'` → etapa `gracias`, una sola vez.
4. **Pausada, pago informado o deudor pausado** → nada.
5. **Pendiente:**
   - Si `dias ≥ diasAlertaHumano` y `ultimaEtapa !== 'humano'` → etapa `humano`, que va al **dueño**, no al deudor, una sola vez.
   - Si no: la etapa más alta con `desde ≤ dias`. Se envía **solo si está más adelante** que `ultimaEtapa` en el orden `previo < vencido < aviso2 < aviso3 < humano`. Nunca repite, nunca retrocede. Si una deuda se cargó tarde, salta directo a la etapa que corresponde.
6. **Agrupar:** si un deudor tiene varias deudas con etapa nueva el mismo día, se manda **un solo mensaje por canal** con el estado de cuenta (todas sus deudas pendientes y el total por moneda). La etapa del mensaje es la más avanzada. `gracias` y `humano` no se agrupan con las demás.
7. **Canales:** mail si tiene email y el canal está activo; WhatsApp solo si tiene teléfono, `whatsappConsentimiento = true` y el canal está activo. Si no tiene ningún canal posible → `advertencia` ("Sin email ni WhatsApp autorizado") y no se actualiza la etapa.
8. `actualizaciones` se aplican **solo después** de que el envío salió bien (eso lo hace quien llama al motor, no el motor).
9. Determinístico: misma entrada → misma salida, ordenada por deudor y etapa.

## 7. Plantillas (`lib/plantillas/`)

Variables: `{nombre}`, `{negocio}`, `{detalle}`, `{dias}`, `{datos_pago}`, `{enlace}`, `{telefono}`, `{email}`.
- `{detalle}` con una deuda: `Honorarios octubre 2026 por $ 8.500,00 (vencimiento 23/11/2026)`.
- `{detalle}` con varias: lista con una línea por deuda y el total por moneda al final.
- `{dias}`: el mayor atraso del mensaje.
- `{enlace}`: enlace a la página del deudor (Fase 3). En modo demo y en n8n, se omite la línea que lo contiene.
- Montos en formato `es-UY`: `$ 8.500,00`, `US$ 120,00`. Fechas `dd/mm/aaaa`.
- Pie para todos menos `gracias` y `humano`: `\n\nSi ya pagaste, ignorá este mensaje.\n\nSaludos,\n{negocio}`

Textos por defecto (editables por organización):

| Etapa | Asunto | Cuerpo |
|---|---|---|
| previo | Recordatorio de vencimiento — {negocio} | Hola {nombre}:<br><br>Te recordamos que vence {detalle}.<br><br>Podés pagar a: {datos_pago}<br>Ver tu estado de cuenta o avisarnos que ya pagaste: {enlace}{pie} |
| vencido | Pago vencido — {negocio} | Hola {nombre}:<br><br>Venció {detalle}.<br><br>Podés pagar a: {datos_pago}<br>Si ya pagaste o querés coordinar, avisanos acá: {enlace}{pie} |
| aviso2 | Pago pendiente — {negocio} | Hola {nombre}:<br><br>Seguimos teniendo pendiente {detalle}.<br><br>¿Tuviste algún problema con el pago? Respondé este mensaje o avisanos acá: {enlace}{pie} |
| aviso3 | Pago pendiente hace {dias} días — {negocio} | Hola {nombre}:<br><br>Tenemos pendiente {detalle}, con {dias} días de atraso.<br><br>Te pedimos regularizarlo esta semana o coordinar una fecha acá: {enlace}<br><br>Podés pagar a: {datos_pago}{pie} |
| gracias | Recibimos tu pago — {negocio} | Hola {nombre}:<br><br>Recibimos tu pago de {detalle}. ¡Muchas gracias!<br><br>Saludos,<br>{negocio} |
| humano (al dueño) | Llamar a {nombre}: {dias} días de atraso | {nombre} debe {detalle} ({dias} días de atraso).<br>Teléfono: {telefono}<br>Email: {email}<br><br>Ya recibió todos los avisos automáticos. Desde ahora lo gestiona una persona. |

(`<br>` = salto de línea.) Mail en texto plano + versión HTML simple con los mismos textos. En WhatsApp, `{detalle}` va en una sola línea (las variables de plantilla de Meta no admiten saltos de línea); si hay varias deudas: `3 pagos pendientes por $ 25.000,00`.

## 8. Importar (`lib/importar/`)
- `.csv` o `.xlsx`, una fila por deuda. Columnas (detección por sinónimos, normalizando mayúsculas y tildes):
  `id`, `cliente`/`nombre`/`deudor`, `email`/`mail`/`correo`, `telefono`/`celular`/`whatsapp`, `concepto`/`detalle`, `monto`/`importe`, `moneda`, `vencimiento`/`fecha de vencimiento`, `estado`, `consentimiento_whatsapp`, `ultimo_aviso` (opcional, para migrar desde el MVP).
- Los deudores se arman agrupando por email; si no hay email, por teléfono; si no, por nombre.
- Fechas `dd/mm/aaaa`, `aaaa-mm-dd` y seriales de Excel. Montos `8500`, `8.500`, `$ 8.500,50` → centavos.
- Estados aceptados: `pendiente`, `pagó`/`pago`/`pagada`, `pausado`/`pausada`. Consentimiento: `sí`/`si`/`true`/`1`.
- Teléfonos: normalizar a formato internacional; si son uruguayos sin prefijo (`099123456`), pasar a `+59899123456`.
- Upsert por `id`. Devuelve un **reporte**: filas importadas, filas con error (número de fila y motivo) y advertencias. Nunca se envía nada justo después de importar sin pasar por la vista previa.
- Botón para descargar una planilla modelo.

## 9. Pantallas
- `/` — Landing: qué hace en 3 líneas y botón **"Probar con datos de ejemplo"**.
- `/panel` — Tarjetas: total pendiente, total vencido, deudores morosos, cobrado este mes, días promedio de atraso al pagar. Barras por tramo: al día, 1–7, 8–15, 16–30, más de 30. Desde la Fase 4: "Desde que activaste" (línea base vs hoy). Tabla de deudas con filtros (estado, tramo, deudor, moneda) y acciones: marcar pagada (con fecha), pausar, reanudar, editar, borrar. Por deudor: historial de envíos y "Enviar estado de cuenta ahora".
- `/importar` — Subir archivo, ver el reporte, confirmar.
- `/envios` — **Envíos de hoy:** lo que se mandaría hoy, mensaje por mensaje, con botón "Enviar ahora" (deshabilitado en modo demo). **Simular fecha:** elegir una fecha y ver qué se mandaría ese día (no envía ni cambia nada).
- `/configuracion` — Datos del negocio y de pago, email del dueño, días de cada etapa, días de alerta, feriados, canales y editor de plantillas con vista previa.
- `/p/[token]` (Fase 3) — Página pública del deudor: su nombre, sus deudas pendientes, datos de pago y dos botones: **"Ya pagué"** (sus deudas pasan a `pago_informado`, se corta la secuencia y se avisa al dueño para que confirme) y **"Quiero coordinar"** (el deudor queda pausado, puede dejar un mensaje y se avisa al dueño).
- Todo responsive y accesible. Montos `es-UY`.

## 10. Modos de funcionamiento
- **Demo / local** (sin Supabase): datos en `localStorage` (dentro de try/catch). `NEXT_PUBLIC_DEMO_MODE=true` muestra un banner y carga los datos de ejemplo. No envía nada.
- **Con cuenta** (Fase 3): Supabase + envíos reales.
- `lib/almacen/` con una interfaz única para los dos modos.
- **`MODO_PRUEBA=true`:** todos los mensajes van a `EMAIL_PRUEBA` y `WHATSAPP_PRUEBA`; el asunto lleva `[PRUEBA → destinatario original]`. Es el modo para demos con clientes.

## 11. Supabase (Fase 3)
- Auth por enlace mágico. Al primer login se crea la organización y el usuario queda como dueño.
- Tablas (todas con `organizacion_id`): `organizaciones` (incluye `config` en JSON, `activada_el` y `linea_base` en JSON), `miembros`, `deudores` (incluye `whatsapp_consentimiento_el`), `deudas`, `plantillas`, `envios`, `enlaces_deudor`, `eventos` (pago informado, pedido de coordinar, respuesta por WhatsApp, baja) y `claves_api`.
- `envios`: `deuda_id`, `deudor_id`, `etapa`, `canal`, `para`, `para_original`, `estado` (`enviando` | `enviado` | `error`), `error`, `id_proveedor`, `creado_el`. **Índice único parcial** en (`deuda_id`, `etapa`, `canal`) donde `estado <> 'error'`: así un aviso nunca sale dos veces y uno que falló se reintenta en la próxima corrida.
- RLS en todas las tablas: cada usuario solo ve y modifica filas de su organización. La `service_role` se usa **solo** en el servidor (cron, página del deudor, webhook y API de pagos), nunca en el navegador.
- Migraciones en `supabase/migrations/`. Tests de RLS con pgTAP si el entorno lo permite; si no, guía de prueba manual en el README.

## 12. Envío diario (Fase 3)
- `vercel.json`: cron `0 12 * * 1-5` (12:00 UTC = 9:00 en Montevideo, que no tiene horario de verano).
- `GET /api/cron/cobranza` exige `Authorization: Bearer ${CRON_SECRET}`; si no, 401.
- Por cada organización activa:
  1. Calcular `hoy` en `America/Montevideo` y llamar a `calcularEnvios`.
  2. Por cada envío: insertar las filas en `envios` con estado `enviando`. Si choca con el índice único, saltear (ya se mandó).
  3. Mandar por el canal. Si sale bien: `enviado` + aplicar `actualizaciones` a las deudas. Si falla: `error` con el motivo.
- Botón "Enviar ahora" en `/envios` que ejecuta lo mismo para la organización del usuario, después de la vista previa.
- Mail con Resend: remitente `EMAIL_FROM`, `reply_to` = email del negocio (las respuestas le llegan a una persona).

## 13. Enlace del deudor (Fase 3)
- Por cada envío al deudor se genera un token aleatorio de 32 bytes (base64url). En la base se guarda **solo el hash SHA-256**, con vencimiento a 60 días.
- `/p/[token]` busca por hash en el servidor y muestra solo los datos de ese deudor.
- Encabezados de esa página: `Referrer-Policy: no-referrer`, `X-Robots-Tag: noindex`, sin caché.
- Las acciones crean un registro en `eventos` y mandan un mail al dueño.

## 14. WhatsApp (Fase 4, opcional)
- Solo si `WHATSAPP_ENABLED=true`. WhatsApp Cloud API de Meta con **plantillas aprobadas** (categoría Utilidad), una por etapa: `cobranza_previo`, `cobranza_vencido`, `cobranza_aviso2`, `cobranza_aviso3`, `cobranza_gracias`. Variables: nombre, detalle (una línea), datos de pago y enlace.
- El README incluye los textos sugeridos de cada plantilla para registrarlas en Meta, sin lenguaje intimidante.
- Webhook `/api/whatsapp/webhook`:
  - `GET`: verificación con `hub.verify_token` = `WHATSAPP_VERIFY_TOKEN`, devuelve `hub.challenge`.
  - `POST`: **validar la firma `X-Hub-Signature-256`** (HMAC-SHA256 con `WHATSAPP_APP_SECRET`, comparación en tiempo constante); si no valida, 401.
  - Mensaje entrante de un deudor → deudor pausado + evento + mail al dueño.
  - Si el texto es `BAJA` o `STOP` → `whatsappConsentimiento = false` y confirmación al deudor.

## 15. API de pagos (Fase 4)
- `POST /api/pagos` con `Authorization: Bearer <clave de la organización>`. Las claves se generan en `/configuracion`, se muestran una sola vez y se guardan con hash.
- Body (Zod): `{ deudaId?: string, idExterno?: string, pagadaEl: 'AAAA-MM-DD' }`. Marca la deuda como pagada; en la próxima corrida sale el agradecimiento.
- Sirve para conectar la conciliación bancaria, n8n o el sistema del cliente.

## 16. Versión n8n (para clientes que trabajan con Google Sheets)
- `npm run build:n8n` empaqueta con esbuild el motor + plantillas + un adaptador de "filas planas" (una fila de Google Sheets por deuda) en `n8n/codigo-nodo.js`, listo para pegar en un nodo Code en modo *Run Once for All Items*. La configuración va en un bloque `CONFIG` al principio del archivo.
- Salida del nodo: un ítem por mensaje con `id`, `etapa`, `para`, `asunto`, `cuerpo`, `fecha` (los mismos campos que el MVP).
- `n8n/workflow.json` importable con los 5 nodos: Schedule Trigger (lun–vie 9:00, America/Montevideo) → Google Sheets (leer filas) → Code → Gmail (enviar) → Google Sheets (actualizar `ultimo_aviso` y `fecha_ultimo_aviso` por `id`). Credenciales como marcadores. Si no podés garantizar que el JSON importa bien, documentá los 5 nodos paso a paso en `n8n/README.md`.
- Test: el código generado, ejecutado con las filas de `test-data/deudores.csv`, da los mismos mensajes que el motor.

## 17. Seguridad y cumplimiento
- Validación con Zod de todo lo que llega al servidor.
- Secretos solo en variables de entorno del servidor. `service_role` nunca en el cliente.
- Firma del webhook, tokens del deudor con hash, claves de API con hash, comparación en tiempo constante.
- Encabezados: CSP que funcione con Next.js, `frame-ancestors 'none'`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`.
- Sin logs con datos personales de deudores (loguear ids, no nombres ni teléfonos).
- README, sección "Uso responsable": consentimiento para WhatsApp, finalidad de los datos según la Ley 18.331 de Uruguay (como marco que el diseño tiene en cuenta, sin afirmar certificaciones), solo días hábiles, textos sin amenazas, el negocio es responsable de que las deudas cargadas sean correctas.
- `SECURITY.md`. CI con gitleaks y CodeQL; Dependabot semanal.

## 18. Datos de prueba
En `test-data/`, todo inventado. Fecha de referencia: **viernes 20/11/2026**.
- `deudores.csv` (~25 filas) con estos casos (vencimiento → resultado esperado ese día):
  1. 23/11/2026, sin avisos → `previo`
  2. 25/11/2026 → nada (faltan 5 días)
  3. 19/11/2026 → `vencido`
  4. 20/11/2026 con `ultimo_aviso = previo` → nada
  5. 13/11/2026 con `vencido` → `aviso2`
  6. 05/11/2026 con `aviso2` → `aviso3`
  7. 10/11/2026 con `aviso2` → nada (no repite)
  8. 31/10/2026 sin avisos (cargada tarde) → `aviso3` directo
  9. 21/10/2026 (30 días) → `humano` al dueño
  10. 06/10/2026 con `humano` → nada
  11. Pagada con `aviso2` → `gracias`
  12. Pagada con `gracias` → nada
  13. Pausada → nada
  14. Pago informado → nada
  15. Un deudor con dos deudas (19/11 sin avisos y 13/11 con `vencido`) → **un solo mensaje** agrupado, etapa `aviso2`, con el estado de cuenta
  16. Deudor sin email ni teléfono → advertencia
  17. Deudor con teléfono sin consentimiento → solo mail
  18. Deuda en USD → formato `US$`
  19. Monto escrito `$ 8.500,50`
- `esperado-2026-11-20.json`: envíos, actualizaciones y advertencias esperados. **Escrito a mano según la intención de cada caso, no generado con el motor.**
- Casos extra en tests: sábado 21/11/2026 → sin envíos; viernes 25/12/2026 (feriado) → sin envíos; el lunes siguiente a un fin de semana se pone al día sin repetir.

## 19. Calidad
- Tests del motor (todos los casos de la sección 18, límites de cada etapa: −4/−3, 0/1, 6/7, 14/15, 29/30), de plantillas, de importación (fechas, montos, teléfonos, estados) y de `lib/fechas` (zona horaria Montevideo, feriados).
- Test de idempotencia (Fase 3): correr el envío dos veces el mismo día no duplica nada.
- Test de la firma del webhook (Fase 4): firma válida, inválida y ausente.
- Test de equivalencia n8n ↔ motor.
- GitHub Actions: `npm ci`, lint, typecheck, test y build en cada push y PR.

## 20. README (portfolio)
En español, con este orden:
1. Título + una línea: "Recordatorios de cobro automáticos por mail y WhatsApp: cobrá antes sin perseguir a nadie."
2. Badge de CI.
3. GIF o captura (marcador `docs/demo.gif`).
4. **El problema** (3 viñetas) y **qué hace** (6 viñetas).
5. **Demo en vivo:** enlace (marcador).
6. **Cómo funciona:** diagrama Mermaid de la secuencia de etapas (previo → vencido → aviso 7 días → aviso 15 días → alerta al dueño; pago → gracias) y otro del flujo diario (cron → motor → envíos → actualización).
7. **Decisiones técnicas:** motor puro y testeado, idempotencia en la base, zona horaria fija, modo prueba, una sola lógica compartida entre la app y n8n.
8. **Seguridad y uso responsable** (sección 17).
9. **Correr localmente** en 3 comandos y **probar con** `npm run simular`.
10. **Versión n8n** (cómo importarla).
11. Roadmap (sección 22).
12. Autor: **RAON** — Juan Martín Rampa Lanese (JuanMa), con marcadores para web, LinkedIn y contacto.
13. Licencia: "© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para usarlo en tu negocio, contactanos." (sin archivo de licencia open source).

---

## 21. Fases

### Fase 1 — Motor, plantillas, consola y n8n
- [x] Proyecto Next.js + TypeScript strict + Tailwind + shadcn/ui + Vitest + ESLint + Prettier
- [x] `.gitignore`, `.env.example`, `SECURITY.md`, README inicial
- [x] CI (lint, typecheck, test, build), gitleaks, CodeQL y Dependabot
- [x] `lib/fechas`: hoy en Montevideo, días hábiles y feriados
- [x] `lib/importar` con reporte de errores
- [x] `lib/motor`: `calcularEnvios` completo (reglas 1 a 9)
- [x] `lib/plantillas`: textos por defecto, `{detalle}` simple y agrupado, formato es-UY
- [x] `test-data/` con `esperado-2026-11-20.json` escrito a mano
- [x] Tests del motor, plantillas, importación y fechas
- [x] CLI `npm run simular -- --archivo ... --fecha AAAA-MM-DD` que imprime los mensajes del día
- [x] `npm run build:n8n` + `n8n/workflow.json` + `n8n/README.md` + test de equivalencia

### Fase 2 — App web en modo demo (sin backend)
- [ ] Landing con botón de demo
- [ ] `/panel` con tarjetas, tramos y tabla con acciones
- [ ] `/importar` con reporte y planilla modelo
- [ ] `/envios` con envíos de hoy y simular fecha
- [ ] `/configuracion` con editor de plantillas y vista previa
- [ ] Almacén local en `localStorage` y datos de ejemplo
- [ ] Instrucciones de deploy en Vercel en el README

### Fase 3 — Cuentas, envíos reales por mail y envío diario
- [ ] Migraciones con todas las tablas, índice único parcial de `envios` y RLS
- [ ] Login por enlace mágico y creación de organización
- [ ] `almacenSupabase`; la app elige local o Supabase según las variables
- [ ] Canal email con Resend y `MODO_PRUEBA`
- [ ] `/api/cron/cobranza` con `CRON_SECRET` y `vercel.json`
- [ ] "Enviar ahora" con vista previa e historial de envíos por deudor
- [ ] Enlace del deudor `/p/[token]` con "Ya pagué" y "Quiero coordinar"
- [ ] Test de idempotencia
- [ ] Tests de RLS (pgTAP) o guía de prueba manual en el README

### Fase 4 — WhatsApp, API de pagos y pulido de portfolio
- [ ] Canal WhatsApp detrás de `WHATSAPP_ENABLED` con plantillas
- [ ] Webhook con verificación y firma, pausa automática y baja
- [ ] API de pagos con claves por organización
- [ ] Línea base y "Desde que activaste" en el panel
- [ ] Encabezados de seguridad y CSP
- [ ] README final completo (sección 20) con diagramas Mermaid

## 22. Fuera de alcance (roadmap)
- Links de pago (Mercado Pago, etc.).
- Agente de WhatsApp que responde preguntas ("¿cuánto debo?", "mandame la factura").
- Detección automática de pagos desde la conciliación bancaria (la API de pagos ya lo deja preparado).
- Subir comprobante de pago desde la página del deudor.

## 23. Registro de avances
<!-- Codex: agregá una entrada por fase. Formato:
### Fase N — AAAA-MM-DD
- Hecho: ...
- Decisiones: ...
- Probar a mano: ...
-->

### Fase 1 — 2026-11-23
- Hecho: se creó la base Next.js con TypeScript estricto, Tailwind, shadcn/ui, Vitest, ESLint y Prettier; documentación inicial, variables falsas y automatizaciones de CI y seguridad; dominio compartido, fechas de Montevideo, importación CSV/XLSX con reporte, plantillas, motor puro completo, 25 casos inventados con resultado esperado escrito a mano, CLI y adaptación n8n con workflow, guía, bundle y prueba de equivalencia. Pasan lint, typecheck, 27 tests y build; `npm audit` informa 0 vulnerabilidades.
- Decisiones: los mensajes agrupados toman la etapa más avanzada, pero cada deuda conserva su etapa propia en claves y actualizaciones; el detalle agrupado muestra todas las deudas pendientes del deudor; los cinco feriados fijos de la SPEC se generan para el año solicitado y el siguiente; el workflow n8n generado deja la agrupación desactivada para poder actualizar una fila por mensaje con cinco nodos, y documenta el nodo extra necesario si se activa; la página raíz es deliberadamente mínima para no adelantar la landing de la Fase 2.
- Probar a mano: ejecutar la simulación indicada en este documento y revisar los 17 mensajes; importar `n8n/workflow.json` en una instancia real, pegar `n8n/codigo-nodo.js`, conectar una hoja y Gmail de prueba y confirmar la actualización por `id`; probar un CSV y un XLSX propios pero con datos inventados, especialmente fechas seriales, montos localizados y teléfonos uruguayos; revisar con una persona los textos de mail y WhatsApp antes de usarlos como plantillas.

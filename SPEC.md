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
- Demo pública (datos inventados, sin cuentas): Vercel. Versión con cuentas para clientes (Fase 3 en adelante): Netlify (plan gratis) + Netlify Scheduled Functions para el envío diario. La lógica del envío vive en un endpoint de Next.js que no depende del proveedor: si más adelante se pasa a Vercel Pro, solo cambia quién lo llama.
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
3. **Pagada:** si ya había recibido algún aviso (`ultimaEtapa` no es `null`) y `ultimaEtapa !== 'gracias'` → etapa `gracias`, una sola vez. Una deuda pagada sin avisos previos no genera nada: así, importar pagos viejos no le agradece a cada cliente histórico.
4. **Pausada, pago informado o deudor pausado** → nada.
5. **Pendiente:**
   - Si `dias ≥ diasAlertaHumano` y `ultimaEtapa !== 'humano'` → etapa `humano`, que va al **dueño**, no al deudor, una sola vez.
   - Si no: la etapa más alta con `desde ≤ dias`. Se envía **solo si está más adelante** que `ultimaEtapa` en el orden `previo < vencido < aviso2 < aviso3 < humano`. Nunca repite, nunca retrocede. Si una deuda se cargó tarde, salta directo a la etapa que corresponde.
6. **Agrupar:** si un deudor tiene varias deudas con etapa nueva el mismo día, se manda **un solo mensaje por canal** con el estado de cuenta (todas sus deudas pendientes y el total por moneda). La etapa del mensaje es la más avanzada. `gracias` y `humano` no se agrupan con las demás.
7. **Canales:** mail si tiene email y el canal está activo; WhatsApp solo si tiene teléfono, `whatsappConsentimiento = true` y el canal está activo. Si no tiene ningún canal posible → `advertencia` ("Sin email ni WhatsApp autorizado") y no se actualiza la etapa.
8. `actualizaciones` se aplican **solo después** de que el envío salió bien (eso lo hace quien llama al motor, no el motor).
9. Determinístico: misma entrada → misma salida, ordenada por deudor y etapa. Ordenar comparando por código de carácter, **no con `localeCompare`** (depende del idioma del sistema, y el motor corre en Node, en el navegador y en n8n).

## 7. Plantillas (`lib/plantillas/`)

Variables: `{nombre}`, `{negocio}`, `{detalle}`, `{dias}`, `{datos_pago}`, `{enlace}`, `{telefono}`, `{email}`.
- `{detalle}` con una deuda: `Honorarios octubre 2026 por $ 8.500,00 (vencimiento 23/11/2026)`.
- `{detalle}` con varias: lista con una línea por deuda y el total por moneda al final.
- `{dias}`: el mayor atraso del mensaje.
- `{enlace}`: enlace a la página del deudor (Fase 3). En modo demo y en n8n, se omite la línea que lo contiene, **también en plantillas editadas** (usar un marcador interno al reemplazar y quitar las líneas que lo tengan, no buscar frases fijas). Por eso, en los textos por defecto el enlace va en su propia línea.
- Montos en formato `es-UY`: `$ 8.500,00`, `US$ 120,00`. Fechas `dd/mm/aaaa`.
- Pie para todos menos `gracias` y `humano`: `\n\nSi ya pagaste, ignorá este mensaje.\n\nSaludos,\n{negocio}`. Es obligatorio: si una plantilla editada borra `{pie}`, se agrega igual al final.
- Las variables se reemplazan en **una sola pasada**: un dato del cliente que contenga `{nombre}` o `{datos_pago}` no se vuelve a reemplazar.

Textos por defecto (editables por organización):

| Etapa | Asunto | Cuerpo |
|---|---|---|
| previo | Recordatorio de vencimiento — {negocio} | Hola {nombre}:<br><br>Te recordamos que vence {detalle}.<br><br>Podés pagar a: {datos_pago}<br>Ver tu estado de cuenta o avisarnos que ya pagaste: {enlace}{pie} |
| vencido | Pago vencido — {negocio} | Hola {nombre}:<br><br>Venció {detalle}.<br><br>Podés pagar a: {datos_pago}<br>Si ya pagaste o querés coordinar, avisanos acá: {enlace}{pie} |
| aviso2 | Pago pendiente — {negocio} | Hola {nombre}:<br><br>Seguimos teniendo pendiente {detalle}.<br><br>¿Tuviste algún problema con el pago? Respondé este mensaje.<br>También podés avisarnos acá: {enlace}{pie} |
| aviso3 | Pago pendiente hace {dias} días — {negocio} | Hola {nombre}:<br><br>Tenemos pendiente {detalle}, con {dias} días de atraso.<br><br>Te pedimos regularizarlo esta semana.<br>Si necesitás coordinar una fecha, avisanos acá: {enlace}<br><br>Podés pagar a: {datos_pago}{pie} |
| gracias | Recibimos tu pago — {negocio} | Hola {nombre}:<br><br>Recibimos tu pago de {detalle}. ¡Muchas gracias!<br><br>Saludos,<br>{negocio} |
| humano (al dueño) | Llamar a {nombre}: {dias} días de atraso | {nombre} debe {detalle} ({dias} días de atraso).<br>Teléfono: {telefono}<br>Email: {email}<br><br>Ya recibió todos los avisos automáticos. Desde ahora lo gestiona una persona. |
| estado de cuenta (botón del panel, Fase 2) | Estado de cuenta — {negocio} | Hola {nombre}:<br><br>Te enviamos tu estado de cuenta:<br>{detalle}<br><br>Podés pagar a: {datos_pago}<br>Ver el detalle o avisarnos que ya pagaste: {enlace}{pie} |

(`<br>` = salto de línea.) El estado de cuenta no es una etapa de la secuencia: no cambia `ultimaEtapa` y queda en el historial del deudor. Mail en texto plano + versión HTML simple con los mismos textos. En WhatsApp, `{detalle}` va en una sola línea (las variables de plantilla de Meta no admiten saltos de línea); si hay varias deudas: `3 pagos pendientes por $ 25.000,00`.

## 8. Importar (`lib/importar/`)
- `.csv` o `.xlsx`, una fila por deuda. `.xls` → "Guardalo como .xlsx o .csv y volvé a subirlo". Límite: 5 MB.
- La lectura recibe **bytes (`Uint8Array`), sin `Buffer` ni `fs`**: el mismo código corre en la CLI y en el navegador (Fase 2). `fs` queda solo en un archivo aparte para la CLI. ExcelJS y Papa Parse se cargan con `import()` dinámico.
- CSV: si los bytes no son UTF-8 válido, leerlos como **Windows-1252** (Excel en Windows en español guarda así; si no, se rompen las tildes y el encabezado "Teléfono"). Separador `,` o `;` detectado solo.
- Columnas (detección por sinónimos, normalizando mayúsculas y tildes):
  `id`, `cliente`/`nombre`/`deudor`, `email`/`mail`/`correo`, `telefono`/`celular`/`whatsapp`, `concepto`/`detalle`, `monto`/`importe`, `moneda`, `vencimiento`/`fecha de vencimiento`, `estado`, `consentimiento_whatsapp`, `ultimo_aviso` (opcional, para migrar desde el MVP).
- Los deudores se arman agrupando por email; si no hay email, por teléfono; si no, por nombre.
- Fechas `dd/mm/aaaa`, `aaaa-mm-dd` y seriales de Excel. Montos `8500`, `8.500`, `$ 8.500,50` → centavos. Si aparecen los dos separadores, el último es el decimal (`1.234,56` y `1,234.56` → 123456).
- Estados aceptados: `pendiente`, `pagó`/`pago`/`pagada`/`pagado`, `pausado`/`pausada`. Consentimiento: `sí`/`si`/`true`/`1`.
- Teléfonos: normalizar a formato internacional; si son uruguayos sin prefijo (`099123456`), pasar a `+59899123456`. Si tienen **8 dígitos sin prefijo** también son uruguayos: Excel y Google Sheets borran el 0 inicial (`99123456` → `+59899123456`, `24001234` → `+59824001234`).
- Upsert por `id`, **sin perder el historial** (Fase 2): de una deuda que ya existe se conservan `ultimaEtapa`, `fechaUltimaEtapa` y `pagadaEl`, salvo que la fila traiga `ultimo_aviso`; si en la app está pagada, pausada o con pago informado y el archivo dice pendiente, se mantiene el estado de la app y se informa como advertencia; el deudor conserva `pausado`. Si no, reimportar la misma planilla reiniciaría la secuencia y repetiría avisos.
- Devuelve un **reporte**: filas importadas, filas con error (número de fila y motivo) y advertencias. Nunca se envía nada justo después de importar sin pasar por la vista previa.
- Botón para descargar una planilla modelo.

## 9. Pantallas
- `/` — Landing: qué hace en 3 líneas y botón **"Probar con datos de ejemplo"**.
- `/panel` — Tarjetas: total pendiente, total vencido, deudores morosos, cobrado este mes, días promedio de atraso al pagar. Barras por tramo: al día, 1–7, 8–15, 16–30, más de 30. Desde la Fase 4: "Desde que activaste" (línea base vs hoy). Tabla de deudas con filtros (estado, tramo, deudor, moneda) y acciones: marcar pagada (con fecha), pausar, reanudar, editar, borrar. Por deudor: historial de envíos y "Enviar estado de cuenta ahora".
- `/importar` — Subir archivo, ver el reporte, confirmar.
- `/envios` — **Envíos de hoy:** lo que se mandaría hoy, mensaje por mensaje, con botón "Enviar ahora" (deshabilitado en modo demo). Si hoy no es día hábil, decirlo y ofrecer ver el próximo día hábil. **Simular fecha:** elegir una fecha y ver qué se mandaría ese día (no envía ni cambia nada). La simulación supone que el envío diario corrió todos los días desde hoy y que nadie pagó en el medio: aplica las actualizaciones en memoria día por día (función pura, máximo 366 días).
- **Modo manual (Fase 2):** cada mensaje tiene "Copiar" y, fuera del modo demo, "Abrir en el mail" (`mailto:`) y "Abrir en WhatsApp" (`https://wa.me/…?text=…`, solo con consentimiento). Botón **"Marcar como enviados"**: no sale nada desde la app; aplica las actualizaciones y registra los mensajes en el historial con estado `marcado`. Sirve para usar el sistema a mano antes de la Fase 3 y para ver avanzar la secuencia en la demo.
- `/configuracion` — Datos del negocio y de pago, email del dueño, días de cada etapa, días de alerta, feriados, canales y editor de plantillas con vista previa.
- `/p/[token]` (Fase 3) — Página pública del deudor: su nombre, sus deudas pendientes, datos de pago y dos botones: **"Ya pagué"** (sus deudas pasan a `pago_informado`, se corta la secuencia y se avisa al dueño para que confirme) y **"Quiero coordinar"** (el deudor queda pausado, puede dejar un mensaje y se avisa al dueño).
- Todo responsive y accesible. Montos `es-UY`.

### Diseño (Fase 2)
- Identidad RAON: azul tinta `#14213D` (texto y marca), azul de acción `#2347C5`, plateado `#C9CED6` (líneas y bordes), fondo `#F7F8FA`. Verde, ámbar y rojo ladrillo **solo** para estados de atraso.
- Fuentes del sistema (sin `next/font/google`), con números tabulares en montos y fechas.
- El elemento distintivo es la **regla de atraso** del panel: una barra horizontal con los tramos (al día, 1–7, 8–15, 16–30, más de 30) y las marcas de la secuencia (−3, 1, 7, 15, 30). Lo demás, sobrio.
- Evitar el kit genérico: nada de grillas de tarjetas iguales con la misma sombra, gradientes decorativos ni etiquetas en MAYÚSCULAS. Botones con verbos concretos ("Marcar pagada", "Importar 24 deudas").
- Navegación: barra lateral en escritorio y barra superior en el celular. Diálogos con `<dialog>` nativo; acciones de la tabla como botones con ícono y `aria-label`.

## 10. Modos de funcionamiento
- **Demo / local** (sin Supabase): datos en `localStorage` (dentro de try/catch), con clave versionada (`raon-cobranza:v1`) y validados con Zod al leer (si no validan, se empieza de cero). Si el navegador no deja guardar (modo privado), seguir en memoria y avisarlo. El historial de envíos se recorta (máx. 3000). `NEXT_PUBLIC_DEMO_MODE=true` muestra un banner y carga los datos de ejemplo. No envía nada.
- **Datos de ejemplo:** se generan **relativos a hoy** (vencimientos como días antes o después de hoy), así el panel siempre se ve real. Cubren todas las etapas, una deuda agrupada, WhatsApp con y sin consentimiento, pausada, pago informado, pagadas este mes y el anterior (con `pagadaEl`) e historial de envíos. Si ya hay datos guardados, pedir confirmación antes de reemplazarlos.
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
- Función programada de Netlify en `netlify/functions/cobranza-diaria.mts` con `schedule: "0 12 * * 1-5"` (12:00 UTC = 9:00 en Montevideo, que no tiene horario de verano). Solo llama a `GET /api/cron/cobranza` de la URL de producción con el `CRON_SECRET`; toda la lógica queda en el endpoint, que es el mismo que usa "Enviar ahora".
- Las funciones de Netlify tienen un tiempo máximo corto: si una corrida se corta, la siguiente termina lo pendiente sin repetir avisos (lo garantiza el índice único de `envios`).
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
- `n8n/workflow.json` importable con los 5 nodos: Schedule Trigger (lun–vie 9:00, America/Montevideo) → Google Sheets (leer filas) → Code → Gmail (enviar) → Google Sheets (actualizar `ultimo_aviso` y `fecha_ultimo_aviso` por `id`). Credenciales como marcadores. El nodo Gmail usa tipo de email **Text** y *Append n8n Attribution* apagado (si no, agrega "This email was sent automatically with n8n"). El nodo que actualiza la hoja toma los valores del nodo Code (`{{ $('Calcular avisos').item.json.id }}`), **no de `$json`**: después de Gmail, `$json` es la respuesta de Gmail y su `id` es el del mail, así que la hoja no se actualizaría y los avisos se repetirían. Si no podés garantizar que el JSON importa bien, documentá los 5 nodos paso a paso en `n8n/README.md`.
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

#### Correcciones de la revisión (2026-11-24)
- [x] n8n: el nodo que actualiza la hoja toma los datos de `Calcular avisos`; Gmail en texto plano y sin la firma de n8n (sección 16). Documentarlo en `n8n/README.md`, junto con qué pasa si una fila tiene error y que conviene un *Error Workflow*
- [x] Importar: teléfonos de 8 dígitos, CSV en Windows-1252, montos con los dos separadores, estado `pagado`, `.xls` con mensaje claro y lectura con bytes sin `Buffer` ni `fs` (sección 8)
- [x] Motor: `gracias` solo si hubo avisos previos (regla 3) y orden sin `localeCompare` (regla 9). En `test-data`, `caso-24` (pagada sin avisos) ya no genera nada: cambiarle el concepto a "Pagada sin avisos previos" y actualizar `esperado-2026-11-20.json` a mano
- [x] Plantillas: textos nuevos de `aviso2` y `aviso3`, quitar la línea del enlace con un marcador (funciona con plantillas editadas), pie obligatorio y reemplazo en una sola pasada (sección 7)
- [x] Tests de cada corrección y `n8n/codigo-nodo.js` regenerado con `npm run build:n8n`
- [x] Plantillas: un enlace vacío o compuesto solo por espacios se trata como ausente, sin dejar la línea introductoria colgando
- [x] Importar: los archivos de más de 5 MB se rechazan antes de parsear con un mensaje claro

### Fase 2 — App web en modo demo (sin backend)
- [x] Landing con botón de demo
- [x] `/panel` con tarjetas, tramos y tabla con acciones
- [x] `/importar` con reporte y planilla modelo
- [x] `/envios` con envíos de hoy y simular fecha
- [x] `/configuracion` con editor de plantillas y vista previa
- [x] Almacén local en `localStorage` y datos de ejemplo relativos a hoy (sección 10)
- [x] Reimportar sin perder etapas, pagos ni pausas (sección 8)
- [x] Modo manual: copiar, abrir en mail o WhatsApp y "Marcar como enviados" (sección 9)
- [x] "Enviar estado de cuenta ahora" con la plantilla de la sección 7
- [x] Tests de la lógica nueva: métricas y tramos del panel, filtros, reimportación, simulación de varios días, almacén local con un `localStorage` falso y datos de ejemplo válidos
- [x] Instrucciones de deploy en Vercel en el README

#### Correcciones de la revisión de la Fase 2 (2026-11-24)
Funcionalidad:
- [x] `hoy` con `hoyEnMontevideo()` de `lib/fechas`, no con `toLocaleDateString` (AGENTS.md, regla 5).
- [x] Modo demo solo si `NEXT_PUBLIC_DEMO_MODE === "true"` (hoy está al revés: sin la variable queda en demo). Fuera de demo y sin datos guardados, arrancar con datos vacíos y `configPorDefecto`, y que `/importar` deje importar (hoy "Confirmar importación" queda deshabilitado si no hay estado).
- [x] Guardar en el estado si los datos son los de ejemplo. Si lo son, al importar ofrecer "Reemplazar los datos de ejemplo" para no mezclar datos inventados con reales. "Probar con datos de ejemplo" pide confirmación solo si hay datos propios.
- [x] "Marcar como enviados" solo para la fecha de hoy y si hoy es día hábil. En una fecha simulada, la lista es solo vista previa (hoy se puede marcar una simulación futura y las deudas saltan etapas sin pasar por los días del medio).
- [x] Montos y fechas cargados a mano validados con `normalizarMonto` y `esFechaISO` (hoy, al editar, "8.500" se guarda como $ 8,50, y una fecha de pago como 2026-13-45 pasa la validación y rompe el panel en cada carga). El esquema Zod del almacén valida con `esFechaISO` `vencimiento`, `pagadaEl`, `fechaUltimaEtapa` y `feriados`, y la configuración con las reglas de la sección 10 (etapas en orden, al menos un día hábil, email válido). Nada inválido se guarda: el error se muestra en el formulario.
- [x] Diálogos con `<dialog>` nativo en lugar de `window.prompt`, `confirm` y `alert` (sección 9): marcar pagada (con fecha), editar deuda (concepto, monto, moneda, vencimiento, email, teléfono y consentimiento de WhatsApp) y confirmar borrar o reemplazar.
- [x] "Pausar" y "Reanudar" actúan sobre la deuda (`pausada` ↔ `pendiente`); pausar o reanudar al deudor queda como acción aparte en su detalle. Hoy una deuda importada como `pausada` no se puede reanudar.
- [x] `/envios`: si no hay ningún día hábil configurado, mostrar el error en vez de romper la página (`siguienteDiaHabil` tira una excepción durante el render). Listar las advertencias (quién quedó sin canal y por qué), no solo contarlas. "Copiar" muestra "Copiado" y maneja el error. "Enviar ahora" queda deshabilitado siempre en esta fase, con el texto "Disponible con cuenta" (fuera de demo hoy está habilitado y no hace nada).
- [x] `/configuracion`: los cambios se guardan con "Guardar cambios", validando antes (hoy cada tecla se guarda sola y el botón no hace nada). Si hay cambios sin guardar, avisarlo. Días hábiles con casillas de lunes a domingo, no con un `select` múltiple. El recordatorio previo se carga como "días antes del vencimiento" (número positivo).
- [x] "Enviar estado de cuenta ahora" abre un diálogo con el mensaje, "Copiar", "Abrir en el mail" o "Abrir en WhatsApp" (fuera de demo) y "Marcar como enviado"; recién ahí se registra en el historial.
- [x] `sumarDias` pasa a `lib/fechas` (hoy `lib/simulacion` lo importa de `lib/datos-ejemplo`).

Presentación:
- [x] Identidad RAON de la sección 9: azul tinta `#14213D`, azul de acción `#2347C5`, plateado `#C9CED6`, fondo `#F7F8FA` (hoy es verde sobre crema). Verde, ámbar y rojo ladrillo solo para estados de atraso. Sacar las etiquetas en MAYÚSCULAS que van arriba de cada título (`eyebrow`) y el "·" como separador del banner de demo.
- [x] Regla de atraso del panel como pide la sección 9, en lugar de las cinco tarjetas iguales: una sola barra horizontal con los tramos proporcionales a la cantidad de deudas, el monto debajo de cada tramo y las marcas de la secuencia tomadas de la configuración (−3, 1, 7, 15, 30). Hacer clic en un tramo filtra la tabla.
- [x] Nombres legibles en panel, envíos e historial: etapas "Recordatorio previo", "Aviso de vencido", "Segundo aviso", "Tercer aviso", "Alerta al dueño", "Agradecimiento" y "Estado de cuenta"; estados "Pendiente", "Pagada", "Pausada", "Pago informado". Fechas `dd/mm/aaaa`, columna "Atraso" en días, y el tramo "Al día" sin "días" repetido (hoy dice "Al día días").
- [x] En el celular la página no tiene scroll horizontal (hoy mide 647 px en una pantalla de 390): la tabla scrollea dentro de su contenedor o pasa a filas apiladas. Probarlo a 390 px.
- [x] La barra lateral ocupa toda la altura de la página (hoy el fondo se corta a los 900 px).
- [x] Landing: el hero muestra la secuencia real (la regla de atraso o un mensaje de ejemplo) en vez de un número grande inventado y barras decorativas, y el segundo renglón del título no va en otro color.
- [x] Tests nuevos: validación de config y de montos y fechas manuales, "Marcar como enviados" bloqueado en fechas simuladas, modo demo según la variable, importar sin estado previo y reemplazar datos de ejemplo.

#### Pulido antes de mostrarla a clientes (2026-11-24)
- [x] Regla de atraso: las marcas −3, 1, 7, 15, 30 están en una escala de días y los tramos son proporcionales a la cantidad de deudas, así que no coinciden con los bordes. Sacar el eje de días aparte y poner en cada tramo el aviso que le corresponde ("Recordatorio previo", "Aviso de vencido", "Segundo aviso", "Tercer aviso", "Alerta al dueño"). En el celular se tienen que ver los cinco tramos sin cortar (por ejemplo, apilados).
- [x] Atraso: singular y plural ("1 día", "7 días"). En deudas pagadas, "Pagó con N días" o "—", no el atraso a hoy.
- [x] Tabla: los nombres de deudor alineados a la izquierda (hoy los que ocupan dos renglones quedan centrados). En el celular, cada deuda como fila apilada con sus acciones visibles, sin scroll horizontal dentro de la tabla.
- [x] Landing: en la sección oscura del final, los tres puntos quedan separados por mucho espacio vacío; juntarlos. Sacar el espacio vacío de la tarjeta del hero. Botones sin la flecha "→".
- [x] Datos de ejemplo coherentes: los datos de pago dicen "a nombre de Mi negocio" y el negocio se llama "RAON Demo".

### Fase 3 — Cuentas, envíos reales por mail y envío diario
- [x] Migraciones con todas las tablas, índice único parcial de `envios` y RLS
- [x] Login por enlace mágico y creación de organización
- [x] `almacenSupabase`; la app elige local o Supabase según las variables
- [x] Canal email con Resend y `MODO_PRUEBA`
- [x] `/api/cron/cobranza` con `CRON_SECRET` y la función programada de Netlify que lo llama de lunes a viernes
- [x] "Enviar ahora" con vista previa e historial de envíos por deudor
- [x] Enlace del deudor `/p/[token]` con "Ya pagué" y "Quiero coordinar"
- [x] Test de idempotencia
- [x] Tests de RLS (pgTAP) o guía de prueba manual en el README
- [x] README: mantener el deploy de la demo en Vercel y sumar el deploy de la versión con cuentas en Netlify, con las variables de entorno de la Fase 3 y cómo probar la función programada

#### Correcciones de la revisión de la Fase 3 (2026-11-28)
La migración `202611280001_fase3.sql` **ya está aplicada** en el proyecto `raon-cobranza`: no la edites. Los cambios de base van en una migración nueva, `supabase/migrations/202611280002_correcciones_fase3.sql`.
- [x] **Índice de idempotencia por organización.** Hoy es `(deuda_id, etapa, canal)` y los ids de deuda vienen de las planillas, así que se repiten entre negocios: probado en la base, si el negocio A ya mandó el aviso "vencido" de su deuda `1`, el aviso "vencido" de la deuda `1` del negocio B queda bloqueado para siempre. Reemplazarlo por un índice único en `(organizacion_id, deuda_id, etapa, canal)` con `where estado <> 'error' and etapa <> 'estado_cuenta'` (el estado de cuenta no es una etapa y se puede mandar más de una vez).
- [x] **Solo lectura desde el navegador en `envios`, `enlaces_deudor`, `eventos`, `claves_api` y `miembros`.** Probado: hoy un usuario puede borrar filas de `envios` desde el navegador, y eso borra el registro que impide mandar dos veces el mismo aviso; también puede agregar a cualquier usuario a su organización o cambiarle el rol. Dejar a `authenticated` solo `select` en esas tablas (y quitar las políticas de insert/update/delete); las escrituras las hace el servidor con la clave secreta.
- [x] **`asegurar_organizacion` sin acceso anónimo:** `revoke execute ... from anon` (lo marca el asesor de seguridad de Supabase).
- [x] **`MODO_PRUEBA` seguro por defecto.** Hoy, si la variable falta, se mandan mails reales a los deudores. Una sola función `modoPruebaActivo()` que devuelve `false` **solo** si `MODO_PRUEBA=false`; usarla en el envío diario, "Enviar ahora" y el aviso al dueño del portal. Test.
- [x] **Acceso solo por invitación.** Hoy cualquiera puede crearse una cuenta y mandar mails desde el dominio de RAON a cualquier dirección. `signInWithOtp` con `shouldCreateUser: false`; si el email no tiene cuenta, mostrar "Este email no tiene acceso. Escribinos para activarlo." El README explica cómo invitar a un cliente desde Supabase (Authentication → Users → Invite user) y que hay que apagar "Allow new users to sign up".
- [x] **Redirección después del login.** `next=/\otro-sitio.com` pasa la validación actual y manda al usuario a otro dominio (los navegadores leen `\` como `/`). Aceptar `next` solo si, resuelto con `new URL(next, request.url)`, tiene el mismo origen; si no, `/panel`. Test con `/\evil.example` y `//evil.example`.
- [x] **`CRON_SECRET` comparado en tiempo constante** (sección 17): comparar los SHA-256 de los dos valores con `timingSafeEqual`. Test.
- [x] **Portal del deudor sin avisos repetidos.** Hoy cada clic en "Ya pagué" o "Quiero coordinar" le manda otro mail al dueño. Mandarlo solo si la acción cambió algo (alguna deuda pasó a `pago_informado` o el deudor no estaba pausado); si no, responder bien sin mandar nada. Test.

#### Correcciones de la prueba manual (2026-12-01)
- [x] **Configuración no deja editar ningún campo** (pasa también en la demo pública de Vercel). En `app/configuracion/page.tsx`, `cambiar` hace `setBorrador((actual) => actual ? transformar(actual) : actual)`, pero el borrador local arranca vacío, así que todos los cambios se descartan. El primer cambio tiene que partir de una copia de `estado`. Revisá si algún otro formulario usa el mismo patrón y corregilo también. Test de componente que escriba en "Nombre del negocio", guarde y verifique el valor nuevo.
- [x] **Mensaje de acceso con el código real de Supabase.** Cuando el email no tiene cuenta, Supabase responde `otp_disabled` ("Signups not allowed for otp"), no `user_not_found` ni `signup_disabled`, y la pantalla muestra el error genérico. Mostrar "Este email no tiene acceso. Escribinos para activarlo." también con `otp_disabled`. Test.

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

### Fase 1 — 2026-11-24 (correcciones de revisión)
- Hecho: el workflow n8n ahora manda texto plano sin atribución y actualiza la hoja con los valores del nodo `Calcular avisos`; la guía explica el fallo completo ante una fila inválida y recomienda un *Error Workflow*. El importador recibe `Uint8Array`, carga Papa Parse y ExcelJS dinámicamente, deja `fs` en un adaptador exclusivo de CLI y agrega Windows-1252, teléfonos uruguayos de 8 dígitos, montos con ambos separadores, estado `pagado` y el mensaje específico para `.xls`. El motor agradece solo si hubo avisos previos y ordena por código de carácter; `caso-24` y el resultado esperado se corrigieron a mano. Las plantillas usan los textos revisados, un marcador interno para omitir cualquier línea con enlace, pie obligatorio y reemplazo de una sola pasada. Se regeneró `n8n/codigo-nodo.js`; pasan lint, typecheck, 38 tests y build.
- Decisiones: se centralizó la comparación determinística para que importador, plantillas, motor y bundle n8n compartan el mismo orden sin locale; un CSV se intenta decodificar como UTF-8 estricto y solo si falla se usa Windows-1252; una fila inválida aborta todo el lote antes de Gmail para evitar envíos parciales; el pie se renderiza por separado y se agrega al final si una plantilla editada quitó `{pie}`, sin volver a interpretar llaves que vengan en datos del cliente.
- Probar a mano: importar `n8n/workflow.json` en una instancia real y confirmar que Gmail quede en **Text**, sin *Append n8n Attribution*, y que Google Sheets actualice `id`, `ultimo_aviso` y `fecha_ultimo_aviso` desde `Calcular avisos`; provocar una fila inválida y verificar el *Error Workflow* sin envíos parciales; subir CSV inventados guardados por Excel en Windows-1252 y con teléfonos de 8 dígitos, además de un `.xls`, un `.csv` y un `.xlsx`; editar una plantilla para mover `{enlace}` a una frase propia y quitar `{pie}`, y comprobar que sin enlace desaparezca esa línea y que el pie se agregue una sola vez; ejecutar la simulación del 20/11/2026 y revisar los 16 mensajes.

### Fase 2 — 2026-11-24
- Hecho: se implementó la landing responsive y el shell de aplicación; `/panel` muestra cinco métricas, tramos, filtros, acciones por deuda, historial y estado de cuenta; `/importar` procesa CSV/XLSX, informa errores y ofrece un modelo; `/envios` muestra el día correspondiente, simula hasta 366 días, copia mensajes y registra el lote; `/configuracion` edita negocio, calendario, etapas, canales y todas las plantillas con vista previa. El estado se valida con Zod y se guarda en `localStorage` con fallback en memoria, historial limitado a 3000 entradas y datos demo relativos a hoy. Se agregaron tests de métricas, filtros, fusión, simulación, almacenamiento, datos demo, enlace vacío y límite de 5 MB, además de instrucciones para Vercel.
- Decisiones: en modo demo no se abren clientes externos ni se habilita el envío real; el modo manual sí registra lo marcado en el historial. Una reimportación conserva el `deudorId` interno además de pagos, etapas y pausas, para no duplicar personas cuando el identificador calculado del archivo difiere. Los estados de cuenta tienen plantilla propia editable, se registran como `estado_cuenta` y no avanzan `ultimaEtapa`. El esquema v1 acepta datos guardados antes de esa plantilla y los migra con el texto por defecto. La revisión visual automatizada se ejecutó en tres rondas a 1440 y 390 px; terminó con ocho observaciones estrictas abiertas de composición/marcado de la landing, sin errores funcionales.
- Probar a mano: reemplazar datos existentes por la demo y comprobar la confirmación; recargar y verificar persistencia; recorrer filtros y todas las acciones del panel; editar y borrar usando solo datos inventados; importar el modelo, un CSV con errores, un XLSX y un archivo mayor a 5 MB; reimportar la misma deuda pagada/pausada y confirmar que no reinicie su secuencia; simular un fin de semana y una fecha varios días adelante, copiar mensajes y marcarlos; fuera del modo demo, probar `mailto:` y WhatsApp solo con consentimiento; editar plantillas —incluido estado de cuenta— y revisar la vista previa; validar navegación y tablas en un teléfono real.

### Fase 2 — 2026-11-24 (correcciones de revisión)
- Hecho: la fecha sale de Montevideo y el demo quedó opt-in; el estado distingue muestra de datos propios, inicia vacío fuera del demo y permite importar sin estado previo o reemplazar la muestra. Se reforzó Zod para fechas y configuración, se normalizan montos, teléfonos y fechas manuales, y todas las confirmaciones pedidas usan `<dialog>`. La pausa de deuda y deudor quedó separada; una simulación futura ya no puede marcarse. Envíos lista advertencias, informa la copia y mantiene el envío real deshabilitado; configuración trabaja en borrador validado. El estado de cuenta se prepara, copia o abre y solo entra al historial al marcarlo enviado. `sumarDias` vive en fechas. Se aplicó la paleta RAON exacta, la regla horizontal proporcional, textos y fechas legibles, tabla contenida a 390 px, sidebar de página completa y hero con secuencia real. Se revisaron `/`, `/panel`, `/importar`, `/envios` y `/configuracion` a 1440 y 390 px; la compuerta visual terminó en `GATE: PASS`. Pasan lint, typecheck, 63 tests y build.
- Decisiones: `datosEjemplo` migra como `false` en estados anteriores y solo cambia a `false` cuando entra una importación propia, para que editar la muestra no la mezcle accidentalmente con datos reales; las vistas futuras son inmutables y el marcado exige fecha real y hábil también en la función pura; verde, ámbar y ladrillo quedaron reservados para la regla de atraso; los datos de configuración no se persisten hasta que el esquema completo aprueba; el historial del estado de cuenta se escribe únicamente tras la confirmación explícita del usuario.
- Probar a mano: con almacenamiento limpio, abrir una vez sin `NEXT_PUBLIC_DEMO_MODE` y otra con el valor exacto `true`; importar sobre la muestra y sobre un estado vacío; recorrer con teclado los diálogos de pagar, editar, borrar, restaurar, reemplazar y estado de cuenta; probar montos `8.500`, `8.500,50`, fechas imposibles y contactos inválidos; pausar y reanudar una deuda y luego al deudor desde su historial; simular mañana, un fin de semana y un feriado y confirmar que no se pueda marcar; provocar una copia rechazada por el navegador; salir de configuración con cambios sin guardar; fuera de demo, comprobar `mailto:` y WhatsApp con datos inventados; revisar en un teléfono real el scroll interno de la tabla y los controles de la regla de atraso.

### Fase 2 — 2026-11-24 (pulido antes de clientes)
- Hecho: la regla de atraso dejó de mostrar un eje de días que no coincidía con los segmentos y ahora nombra el aviso de cada tramo; conserva la proporción por cantidad en escritorio y apila los cinco tramos en el celular. El atraso usa singular y plural y, cuando la deuda está pagada, se calcula hasta `pagadaEl` en vez de seguir creciendo con la fecha actual. La tabla alinea los nombres a la izquierda y convierte cada deuda en una fila apilada, etiquetada y con acciones de 44 px en móvil. La landing compacta el cierre y la tarjeta del hero, y sus botones ya no llevan flecha. La muestra usa “RAON Demo” también como titular de los datos de pago. Se revisaron `/`, `/panel`, `/importar`, `/envios` y `/configuracion` a 1440 y 390 px; la compuerta visual terminó en `GATE: PASS`. Pasan lint, typecheck, 64 tests y build.
- Decisiones: una deuda pagada en fecha, antes del vencimiento o sin `pagadaEl` muestra “—”; solo un pago posterior muestra “Pagó con N día(s)”. La tabla conserva su semántica `table` y cambia únicamente su presentación en móvil mediante encabezados visibles por celda; así no duplica datos ni lógica. Los tramos mantienen su peso real en escritorio y se apilan en móvil para que ninguno quede cortado.
- Probar a mano: en el panel, seleccionar cada tramo y confirmar que filtra la tabla; revisar una deuda con un día, otra con varios y las dos pagadas de la muestra; a 390 px comprobar que los cinco tramos, todas las etiquetas de cada deuda y todas sus acciones sean visibles sin desplazamiento horizontal; cargar la demo con almacenamiento limpio y verificar “a nombre de RAON Demo” en Configuración y en la vista previa de Envíos; recorrer los tres botones de la landing y confirmar que abran la demo o el diálogo de reemplazo según corresponda.

### Fase 3 — 2026-11-28
- Hecho: se agregó la migración versionada con las nueve tablas, relaciones, alta inicial, índice parcial de idempotencia y RLS; no se aplicó a ninguna base remota. La app ahora ofrece acceso por enlace mágico, organización por cuenta, cierre de sesión y almacén Supabase seleccionado por las variables públicas, manteniendo intacto el almacén local. Se implementaron email real por Resend con texto, HTML, `reply_to`, id de proveedor y `MODO_PRUEBA`; reserva antes del proveedor, actualización de deudas solo al éxito, endpoint de cron autenticado y función Netlify de lunes a viernes a las 12:00 UTC. “Enviar ahora” reutiliza esa ejecución, activa la organización al primer clic y recarga el historial. `/p/[token]` usa 32 bytes aleatorios, guarda solo SHA-256, vence a los 60 días, evita caché/indexación/referencias y permite informar pago o pedir coordinación con notificación al dueño. Se añadieron valores falsos a `.env.example`, guía de migraciones/RLS/Netlify en README y 11 tests focalizados; pasan lint, typecheck, 75 tests y build. `/acceso` y la regresión de `/envios` se revisaron a 1440 y 390 px; la compuerta visual terminó en `GATE: PASS`.
- Decisiones: `SUPABASE_SECRET_KEY` queda en módulos `server-only` y el navegador usa únicamente URL y clave publicable bajo RLS; la organización nace inactiva y solo el primer “Enviar ahora” habilita el cron. En Fase 3 el modo cuenta calcula y envía únicamente email, aunque la demo local conserva WhatsApp manual. Un mensaje agrupado reserva una fila por deuda bajo un mismo `mensaje_id`; los errores quedan reintentables y una reserva existente se omite. Resend se integra por HTTP para no sumar otra dependencia. Los enlaces públicos se consultan por hash con el cliente administrativo. La comprobación RLS quedó como guía manual porque las migraciones no debían aplicarse a la base remota.
- Probar a mano: aplicar la migración primero en un proyecto de ensayo y ejecutar la guía RLS con dos usuarios y dos organizaciones; configurar en Supabase las URLs de retorno y confirmar enlace mágico, alta de organización, cierre de sesión, importación, recarga y aislamiento. Con `MODO_PRUEBA=true`, revisar destinatario y asunto redirigidos, ejecutar “Enviar ahora”, comprobar Resend e historial y repetir la corrida para verificar que no duplica; probar el cron sin secreto, con secreto y desde **Run now** de Netlify. Abrir un enlace `/p/[token]` en una ventana privada, usar “Ya pagué” y “Quiero coordinar”, confirmar los cambios y el email al dueño, y probar un token alterado o vencido. Revisar `/acceso`, `/envios` y un portal válido a 1440 y 390 px antes de desactivar el modo prueba. Mantener `WHATSAPP_ENABLED=false` hasta la Fase 4.

### Fase 3 — 2026-12-01 (correcciones de revisión)
- Hecho: se agregó `202611280002_correcciones_fase3.sql`, sin tocar la migración aplicada ni ejecutar cambios remotos. La nueva migración incorpora la organización al índice de idempotencia, permite repetir estados de cuenta, deja `miembros`, `envios`, `enlaces_deudor`, `eventos` y `claves_api` en solo lectura para el navegador y revoca `asegurar_organizacion` al rol anónimo. El modo prueba ahora queda activo salvo con el valor exacto `false`; el acceso no crea usuarios, explica los emails sin invitación y admite enlaces de invitación; la redirección posterior valida el origen; el secreto del cron se compara mediante SHA-256 y `timingSafeEqual`; y el portal registra y notifica solo cuando la acción cambia el estado. Se actualizaron README y las pruebas de cada corrección; pasan lint, typecheck, 88 tests y build.
- Decisiones: las escrituras de las cinco tablas sensibles quedan exclusivamente en los flujos de servidor con `SUPABASE_SECRET_KEY`; una repetición válida del portal sigue respondiendo correctamente, pero no crea otro evento ni manda otro email. Las redirecciones se resuelven con `new URL` y solo conservan destinos del mismo origen. La migración correctiva se verificó mediante tests de contrato sobre el SQL y se deja intencionalmente sin aplicar.
- Probar a mano: aplicar primero `202611280002_correcciones_fase3.sql` en un proyecto de ensayo y después en el proyecto correcto; comprobar con dos organizaciones que una misma deuda y etapa puede reservarse en ambas y que `estado_cuenta` se puede repetir. Desde un navegador autenticado, confirmar que las cinco tablas sensibles permiten leer solo la organización propia pero rechazan insertar, actualizar y borrar; desde `anon`, confirmar que `asegurar_organizacion` falla; y verificar que cron, portal y “Enviar ahora” todavía escriben desde el servidor. Invitar un usuario desde Supabase, desactivar **Allow new users to sign up** y probar que un email no invitado muestra el mensaje esperado sin crear cuenta. Probar `next` interno, `/\evil.example` y `//evil.example`; llamar al cron con secreto válido e inválido; dejar `MODO_PRUEBA` ausente y confirmar la redirección a `EMAIL_PRUEBA`; y repetir “Ya pagué” y “Quiero coordinar” para confirmar un solo evento y un solo email por cambio real.

### Fase 3 — 2026-12-01 (correcciones de prueba manual)
- Hecho: Configuración ahora crea el borrador desde una copia del estado cargado cuando llega el primer cambio, por lo que los campos se pueden editar y guardar. Se revisó el resto de los formularios y no se encontró otro caso con el mismo patrón defectuoso. El acceso también traduce el código real `otp_disabled` de Supabase al mensaje “Este email no tiene acceso. Escribinos para activarlo.” Se agregó un test DOM que edita “Nombre del negocio”, guarda y verifica el valor entregado al proveedor, más el caso de autenticación; Vitest admite ahora pruebas `.tsx` con Testing Library y jsdom. Pasan lint, typecheck, 89 tests y build.
- Decisiones: el borrador se mantiene perezoso y solo se clona al primer cambio, para no reemplazar ediciones locales sin guardar. No se cambió la guarda del proveedor global porque protege la carga asíncrona y no es un formulario. jsdom quedó fijado en una versión compatible con el mínimo de Node declarado.
- Probar a mano: en la demo pública y en una cuenta, abrir `/configuracion`, cambiar primero “Nombre del negocio”, guardar, recargar y confirmar que persiste; repetir con datos de pago, email, días, canales y una plantilla, verificando el aviso de cambios sin guardar y el estado “Guardado”. En `/acceso`, ingresar un email que no esté invitado y confirmar el mensaje exacto de falta de acceso y que Supabase no cree un usuario.

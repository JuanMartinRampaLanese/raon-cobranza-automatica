# Cobranza automática RAON

Recordatorios de cobro automáticos por mail: cobrá antes sin perseguir a nadie.

[![CI](https://github.com/JuanMartinRampaLanese/raon-cobranza-automatica/actions/workflows/ci.yml/badge.svg)](https://github.com/JuanMartinRampaLanese/raon-cobranza-automatica/actions/workflows/ci.yml)

![Demo de la cobranza automática](docs/demo.gif)

## El problema

- Perseguir pagos atrasados lleva horas de mensajes uno por uno, y siempre se escapa alguno.
- Sin una secuencia clara, a algunos clientes se les escribe de más y a otros nunca.
- El dueño no sabe cuánto tiene vencido ni a quién llamar primero.

### Qué hace

- Importa la planilla de deudas en CSV o Excel (también las que guarda Excel en español) y muestra un reporte de errores antes de guardar.
- Manda el aviso que corresponde a cada deuda: 3 días antes del vencimiento, al día siguiente, a los 7 y a los 15 días. Si una persona tiene varias deudas, recibe un solo mensaje con su estado de cuenta.
- A los 30 días deja de escribirle al deudor y le avisa al dueño que lo llame. Cuando la deuda se paga, le agradece y corta la secuencia.
- Cada mail trae un enlace privado donde el deudor ve lo que debe y puede avisar **Ya pagué** o **Quiero coordinar**.
- Un panel muestra cuánto hay pendiente y vencido, por tramo de atraso, con el historial de avisos de cada persona.
- Solo manda en días hábiles (con los feriados de Uruguay), nunca repite un aviso y cada mensaje se puede revisar antes en una vista previa.

## Demo en vivo

**[raon-cobranza-automatica.vercel.app](https://raon-cobranza-automatica.vercel.app)**: datos inventados, sin login. Tocá **Probar con datos de ejemplo**. La demo no envía mensajes reales y guarda todo solo en tu navegador.

## Cómo funciona

La secuencia de avisos, según los días de atraso:

```mermaid
flowchart LR
  P["3 días antes<br/>Recordatorio"] --> V["Día 1<br/>Aviso de vencido"]
  V --> A2["Día 7<br/>Segundo aviso"]
  A2 --> A3["Día 15<br/>Tercer aviso"]
  A3 --> H["Día 30<br/>Alerta al dueño"]
  PAGO(("Pagó")) -.-> G["Agradecimiento<br/>y fin de la secuencia"]
```

El envío diario de la versión con cuentas:

```mermaid
flowchart LR
  C["Lunes a viernes, 09:00<br/>hora de Montevideo"] --> E["Endpoint del cron<br/>con secreto"]
  E --> M["Motor: qué aviso<br/>le toca a cada deuda"]
  M --> R["Reserva en la base<br/>con índice único"]
  R --> S["Envío por mail<br/>con Resend"]
  S --> U["La deuda avanza<br/>de etapa"]
  R -. "ya enviado" .-> O["Se omite"]
```

## Decisiones técnicas

- **Motor puro y testeado:** `lib/motor/` recibe la fecha de hoy como dato, no lee el reloj ni la base, y siempre devuelve lo mismo para la misma entrada. Los tests cubren cada etapa, sus límites, feriados y fines de semana.
- **Idempotencia en la base:** cada aviso se reserva en Supabase antes de mandarlo. Un índice único por organización, deuda, etapa y canal impide que el mismo aviso salga dos veces, aunque el envío se ejecute de nuevo.
- **Zona horaria fija:** "hoy" siempre se calcula en `America/Montevideo`, sin importar dónde corra el servidor.
- **Modo prueba seguro por defecto:** si `MODO_PRUEBA` no vale exactamente `false`, todos los mails van a una casilla de prueba y el asunto indica a quién iban dirigidos.
- **Una sola lógica para la app y n8n:** el mismo motor se empaqueta con esbuild como código para un nodo de n8n, para negocios que trabajan con Google Sheets.
- **Montos en centavos:** el dominio usa enteros y recién formatea al mostrar (`$ 8.500,00`, `US$ 120,00`).

## Seguridad y uso responsable

- **Datos separados por negocio:** todas las tablas tienen RLS. Un negocio no puede leer ni modificar los datos de otro, y desde el navegador no se puede tocar el registro de envíos. Se probó en Supabase con dos organizaciones.
- **Acceso solo por invitación:** nadie puede crearse una cuenta por su cuenta.
- **Secretos solo en el servidor:** la clave secreta de Supabase, la de Resend y el secreto del cron nunca llegan al navegador.
- **Enlaces del deudor:** cada enlace usa 32 bytes aleatorios, en la base se guarda solo su hash SHA-256, vence a los 60 días y la página no se indexa.
- **Controles automáticos:** CI con lint, tipos, tests y build, gitleaks y CodeQL en cada push, y Dependabot semanal.
- **Uso responsable:** los textos no tienen amenazas y siempre dicen "Si ya pagaste, ignorá este mensaje". Se manda solo en días hábiles y WhatsApp requiere consentimiento registrado. El diseño toma como marco la Ley 18.331 de protección de datos de Uruguay, sin afirmar certificaciones. Cada negocio es responsable de que las deudas cargadas sean correctas.

Para reportar una vulnerabilidad, consultá [SECURITY.md](SECURITY.md).

## Correr localmente

```bash
npm ci
npm test
npm run dev
```

Abrí `http://localhost:3000` y tocá **Probar con datos de ejemplo**. Sin las variables de Supabase, la app funciona en modo local y guarda los datos en el navegador.

Para ver en la consola qué avisos saldrían un día determinado:

```bash
npm run simular -- --archivo test-data/deudores.csv --fecha 2026-11-20
```

Todo `test-data/` es inventado.

### Versión con cuentas

Para usarla con cuentas y mails reales, copiá `.env.example` a `.env.local` y completá solo ahí los valores reales. `.env.local` está ignorado por Git.

| Variable | Dónde se usa | Para qué |
|---|---|---|
| `NEXT_PUBLIC_DEMO_MODE` | Navegador | `true` muestra el aviso de demo y los datos de ejemplo. Solo para la demo pública. |
| `NEXT_PUBLIC_SUPABASE_URL` | Navegador y servidor | URL del proyecto de Supabase. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Navegador y servidor | Clave publicable; el acceso a los datos lo controla RLS. |
| `SUPABASE_SECRET_KEY` | Solo servidor | Cron, envíos y página del deudor. |
| `RESEND_API_KEY` | Solo servidor | Envío de mails. |
| `EMAIL_FROM` | Solo servidor | Remitente de un dominio verificado en Resend, por ejemplo `Cobranza <cobranza@tu-dominio.com>`. |
| `MODO_PRUEBA` | Solo servidor | Manda todo a `EMAIL_PRUEBA` salvo que valga exactamente `false`. |
| `EMAIL_PRUEBA` | Solo servidor | Casilla que recibe los mails en modo prueba. |
| `CRON_SECRET` | Solo servidor | Secreto largo y aleatorio para el envío diario. |
| `APP_URL` | Solo servidor | Dirección pública que se usa en los enlaces del deudor. |
| `WHATSAPP_ENABLED` | Solo servidor | Dejalo en `false`: el envío automático por WhatsApp todavía no está implementado. |

**Supabase:**

1. Aplicá en orden las migraciones de `supabase/migrations/`, por ejemplo con `npx supabase link --project-ref TU_PROJECT_REF` y `npx supabase db push`.
2. En **Authentication → Sign In / Providers**, apagá **Allow new users to sign up**.
3. En **Authentication → URL Configuration**, configurá la URL del sitio y agregá `https://TU-SITIO/auth/callback` (y `http://localhost:3000/auth/callback` para desarrollo).
4. Para dar acceso a un cliente: **Authentication → Users → Add user**, con su email. Después entra desde `/acceso` con un enlace de un solo uso.

**Mail:** verificá en Resend el dominio de `EMAIL_FROM` y empezá siempre con `MODO_PRUEBA=true`. Cada negocio arranca inactivo: el primer **Enviar ahora** activa el envío diario.

**Deploy:** la demo pública está en Vercel, solo con `NEXT_PUBLIC_DEMO_MODE=true` y sin ningún secreto. La versión con cuentas se publica en Netlify con las variables de la tabla. La función `netlify/functions/cobranza-diaria.mts` llama al envío diario de lunes a viernes a las 12:00 UTC (09:00 en Montevideo). Para probarla, usá **Run now** en Netlify o:

```bash
curl -H "Authorization: Bearer TU_CRON_SECRET" https://TU-SITIO/api/cron/cobranza
```

Sin el secreto correcto responde `401`. Si se llama dos veces el mismo día, la segunda vez informa los avisos como omitidos y no repite ninguno.

## Versión n8n

Para negocios que llevan las deudas en Google Sheets: `npm run build:n8n` genera `n8n/codigo-nodo.js` con el mismo motor, listo para pegar en un nodo Code. El workflow importable y la guía paso a paso están en [n8n/README.md](n8n/README.md).

## Roadmap

- Envío automático por WhatsApp con la API oficial de Meta y plantillas aprobadas.
- API de pagos para marcar deudas pagadas desde otros sistemas, como la [conciliación bancaria de RAON](https://github.com/JuanMartinRampaLanese/raon-conciliacion-bancaria).
- Links de pago (Mercado Pago, etc.) dentro del aviso.
- Agente de WhatsApp que responda preguntas como "¿cuánto debo?" o "mandame la factura".
- Subir el comprobante de pago desde la página del deudor.

## Autor

**RAON**: Juan Martín Rampa Lanese (JuanMa)

- Web: [raon.uy](https://raon.uy)
- Contacto: [contacto@raon.uy](mailto:contacto@raon.uy)

## Licencia

© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para usarlo en tu negocio, contactanos.

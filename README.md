# Cobranza automática RAON

Recordatorios de cobro por email para pymes, con vista previa, historial, envío diario y una página privada para cada deudor.

> Estado: Fase 3. La demo pública funciona solo en el navegador. La versión con cuenta usa Supabase Auth/Postgres, Resend y una función programada de Netlify. WhatsApp real sigue deshabilitado hasta la Fase 4.

## Requisitos

- Node.js 22 o posterior
- npm
- Para la versión con cuentas: proyectos propios de Supabase, Resend y Netlify

## Correr la demo local

```bash
npm ci
npm test
npm run dev
```

Sin las variables públicas de Supabase, abrí `http://localhost:3000` y usá **Probar con datos de ejemplo**. Con `NEXT_PUBLIC_DEMO_MODE=true`, la app guarda los datos inventados en `localStorage` bajo `raon-cobranza:v1` y no envía mensajes reales.

La simulación de consola sigue disponible:

```bash
npm run simular -- --archivo test-data/deudores.csv --fecha 2026-11-20
```

## Variables de entorno

Copiá `.env.example` a `.env.local` y reemplazá solo allí los valores falsos. `.env.local` está ignorado por Git. Nunca publiques `SUPABASE_SECRET_KEY`, `RESEND_API_KEY` ni `CRON_SECRET`.

| Variable | Entorno | Uso |
|---|---|---|
| `NEXT_PUBLIC_DEMO_MODE` | Navegador | `true` habilita los datos inventados cuando no hay cuenta. |
| `NEXT_PUBLIC_SUPABASE_URL` | Navegador y servidor | URL del proyecto Supabase. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Navegador y servidor | Clave publicable; el acceso a datos depende de RLS. |
| `SUPABASE_SECRET_KEY` | Solo servidor | Cliente administrativo para cron, envíos y enlaces públicos. |
| `RESEND_API_KEY` | Solo servidor | Envío de email. |
| `EMAIL_FROM` | Solo servidor | Remitente verificado en Resend, por ejemplo `Cobranza <cobranza@tu-dominio.com>`. |
| `MODO_PRUEBA` | Solo servidor | Seguro por defecto: redirige a `EMAIL_PRUEBA` salvo que el valor sea exactamente `false`. |
| `EMAIL_PRUEBA` | Solo servidor | Casilla segura que recibe los emails de prueba. |
| `CRON_SECRET` | Solo servidor | Secreto largo y aleatorio para el endpoint del cron. |
| `APP_URL` | Solo servidor | Origen público usado en los enlaces `/p/[token]`. |
| `WHATSAPP_ENABLED` | Solo servidor | Debe quedar en `false` durante la Fase 3. |

Netlify aporta además `URL` automáticamente; la función programada lo usa para llamar al deploy activo. En local, `APP_URL=http://localhost:3000` es suficiente.

## Migraciones de Supabase

Las migraciones están versionadas y se aplican en orden:

- `202611280001_fase3.sql`: base de Fase 3, ya aplicada en el proyecto `raon-cobranza`.
- `202611280002_correcciones_fase3.sql`: corrige el índice multiempresa, deja las tablas sensibles en solo lectura para el navegador y revoca la función de alta al rol anónimo. Esta migración se entrega sin aplicar.

Este repositorio **no aplica migraciones a la base remota automáticamente**. Antes de hacerlo, revisá el SQL y confirmá que seleccionaste el proyecto correcto.

Para probarla en un Supabase local:

```bash
npx supabase start
npx supabase db reset
```

Para aplicarla manualmente al proyecto remoto con Supabase CLI:

```bash
npx supabase login
npx supabase link --project-ref TU_PROJECT_REF
npx supabase migration list
npx supabase db push
```

Después, en **Authentication → URL Configuration** de Supabase, configurá la URL del sitio y agregá como redirección permitida `https://TU-SITIO.netlify.app/auth/callback` (y `http://localhost:3000/auth/callback` para desarrollo).

### Acceso solo por invitación

La pantalla de acceso no crea usuarios: `signInWithOtp` usa `shouldCreateUser: false`. Para habilitar a un cliente:

1. En Supabase, abrí **Authentication → Users → Invite user** e ingresá su email.
2. Verificá que el enlace de invitación vuelva a `/auth/callback` del sitio correspondiente.
3. En **Authentication → Providers → Email**, apagá **Allow new users to sign up** para bloquear altas públicas también del lado de Supabase.
4. Probá un email no invitado: la app debe explicar que no tiene acceso y no debe crear un usuario.

### Comprobación manual de RLS

Hacé esta prueba con datos inventados después de aplicar la migración en un proyecto de ensayo:

1. Invitá dos usuarios. Cada primer ingreso debe crear una organización y un miembro dueño distintos.
2. Con el usuario A, importá una deuda. Confirmá que puede modificar sus filas de `organizaciones`, `deudores`, `deudas` y `plantillas`, pero no las de la organización B.
3. Desde el navegador autenticado, intentá insertar, actualizar y borrar en `miembros`, `envios`, `enlaces_deudor`, `eventos` y `claves_api`: las tres operaciones deben fallar; `select` debe seguir limitado a la organización propia.
4. Repetí con el usuario B y confirmá que no puede leer ni modificar las filas de A, aun conociendo sus identificadores.
5. Desde un cliente anónimo con la clave publicable, confirmá que las consultas devuelven cero filas, las escrituras fallan y `asegurar_organizacion` no se puede ejecutar.
6. Confirmá que el cron, el portal y “Enviar ahora” sí pueden escribir mediante `SUPABASE_SECRET_KEY`, que nunca se usa desde la consola del navegador.

## Email real y modo prueba

Verificá el dominio de `EMAIL_FROM` en Resend. Empezá siempre con:

```dotenv
MODO_PRUEBA=true
EMAIL_PRUEBA=tu-casilla-segura@example.com
```

Si `MODO_PRUEBA` falta, está vacío o tiene cualquier valor distinto de `false`, el destinatario se reemplaza por `EMAIL_PRUEBA` y el asunto comienza con `[PRUEBA → destinatario-original]`. El destinatario original queda en el historial, pero no recibe el mensaje. Recién después de revisar la vista previa, el remitente, `reply-to`, texto y HTML, configurá el valor exacto `MODO_PRUEBA=false`.

La organización nace inactiva. El primer clic explícito en **Enviar ahora** activa la ejecución diaria. El proceso reserva cada deuda, etapa y canal antes de llamar a Resend; una segunda corrida igual se omite por el índice de idempotencia.

## Deploy de la demo en Vercel

1. Importá el repositorio como proyecto Next.js y usá Node.js 22.
2. Configurá solo `NEXT_PUBLIC_DEMO_MODE=true`; no agregues variables de Supabase, Resend ni secretos.
3. Desplegá y revisá `/`, `/panel`, `/importar`, `/envios` y `/configuracion`.

Así cada navegador conserva sus propios datos inventados y no existe ninguna ruta de envío real utilizable.

## Deploy con cuentas en Netlify

1. Conectá el repositorio, elegí Node.js 22 y dejá que Netlify detecte Next.js. El comando de build es `npm run build`.
2. Agregá en Netlify las variables de Fase 3 de la tabla anterior. Usá la misma URL pública en `APP_URL`; no habilites `NEXT_PUBLIC_DEMO_MODE` ni WhatsApp.
3. Aplicá la migración de Supabase manualmente siguiendo la sección anterior y configurá la redirección de Auth.
4. Publicá el sitio. La función `netlify/functions/cobranza-diaria.mts` llama a `/api/cron/cobranza` de lunes a viernes a las 12:00 UTC (09:00 de Montevideo).
5. Entrá por `/acceso`, importá datos inventados, revisá `/envios` y ejecutá primero **Enviar ahora** con `MODO_PRUEBA=true`.

### Probar la función programada

Las funciones programadas corren en deploys publicados. Para una prueba controlada, abrí la función `cobranza-diaria` en Netlify y usá **Run now**. También podés invocar el endpoint directamente:

```bash
curl -H "Authorization: Bearer TU_CRON_SECRET" https://TU-SITIO.netlify.app/api/cron/cobranza
```

Sin encabezado o con un secreto distinto debe responder `401`. Con el secreto correcto devuelve solo totales por corrida, sin datos personales. Repetí la llamada el mismo día y confirmá que informa los mensajes como omitidos, sin duplicarlos en Supabase ni en Resend.

## Portal del deudor

Cada email puede incluir un enlace `/p/[token]` válido por 60 días. La base guarda únicamente el hash SHA-256 del token. La página muestra solo las deudas de esa persona y permite **Ya pagué** o **Quiero coordinar**; ambas acciones cortan la secuencia correspondiente y notifican al dueño por email solo la primera vez que cambian el estado.

Probá el enlace en una ventana privada. Confirmá también que un token alterado o vencido devuelve 404 y que la página no queda en el historial ni en el índice de un buscador.

## Versión n8n

Generá el código del nodo con `npm run build:n8n`. La guía y el workflow están en `n8n/README.md`.

## Uso responsable

Usá datos inventados durante las pruebas. Verificá deudas, identidad del remitente y textos antes de desactivar `MODO_PRUEBA`. WhatsApp solo puede usarse con consentimiento registrado y no está habilitado en esta fase. El negocio sigue siendo responsable por la finalidad, exactitud y seguridad de los datos personales bajo la Ley 18.331 de Uruguay.

## Licencia

© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para usarlo en tu negocio, contactanos.

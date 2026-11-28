# Cobranza automática RAON

Recordatorios de cobro automáticos por mail y WhatsApp: cobrá antes sin perseguir a nadie.

> Estado: Fase 2. Incluye app web responsive en modo demo, panel, importación, simulación y configuración local. Todavía no envía mensajes reales.

## Requisitos

- Node.js 22 o posterior
- npm

## Correr localmente

```bash
npm ci
npm test
npm run simular -- --archivo test-data/deudores.csv --fecha 2026-11-20
```

Para levantar la base Next.js:

```bash
npm run dev
```

Abrí `http://localhost:3000` y usá **Probar con datos de ejemplo**. La app guarda todo en el `localStorage` del navegador con la clave `raon-cobranza:v1`; no sube los datos a un servidor.

## Deploy en Vercel

1. Subí el repositorio a GitHub, GitLab o Bitbucket e importalo desde **New Project** en Vercel.
2. Usá el preset **Next.js**, Node.js 22, `npm run build` como comando de build y dejá que Vercel detecte el directorio de salida.
3. Para conservar el modo seguro de esta fase, configurá `NEXT_PUBLIC_DEMO_MODE=true`. Es obligatoria: sin ella la app no muestra el aviso de modo demo.
4. Desplegá y comprobá la landing, `/panel`, `/importar`, `/envios` y `/configuracion`.

El deploy de Fase 2 sigue siendo completamente local: cada navegador tiene sus propios datos y no hay cuentas, base remota, cron ni envíos reales. Esas capacidades pertenecen a la Fase 3.

## Simulación

La simulación acepta `.csv` o `.xlsx`, procesa únicamente datos locales y muestra qué mensajes corresponderían en la fecha indicada. No persiste cambios ni envía nada.

```bash
npm run simular -- --archivo test-data/deudores.csv --fecha 2026-11-20
```

## Versión n8n

Generá el código del nodo con `npm run build:n8n`. La guía y el workflow están en [`n8n/README.md`](n8n/README.md).

## Uso responsable

Usá WhatsApp únicamente con consentimiento registrado. Verificá que las deudas sean correctas y respetá la finalidad informada para los datos personales, tomando como marco la Ley 18.331 de Uruguay. El sistema limita los avisos a días hábiles y usa textos no intimidantes; el negocio sigue siendo responsable por los datos y mensajes que gestione.

## Licencia

© 2026 RAON. Todos los derechos reservados. El código se publica para mostrar el trabajo; para usarlo en tu negocio, contactanos.

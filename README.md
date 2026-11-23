# Cobranza automática RAON

Recordatorios de cobro automáticos por mail y WhatsApp: cobrá antes sin perseguir a nadie.

> Estado: Fase 1. Incluye el motor puro, importación, plantillas, simulador por consola y versión para n8n. Todavía no envía mensajes reales.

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

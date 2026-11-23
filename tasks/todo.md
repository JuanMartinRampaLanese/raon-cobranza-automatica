# Fase 1 — Lista de trabajo

## Tarea 1: Base del proyecto y automatizaciones

**Criterios de aceptación**
- [x] Next.js, TypeScript strict, Tailwind, shadcn/ui, Vitest, ESLint y Prettier configurados.
- [x] `.gitignore`, `.env.example`, `SECURITY.md` y README inicial presentes.
- [x] CI, gitleaks, CodeQL y Dependabot configurados.

**Verificación:** lint, typecheck, test y build.

## Tarea 2: Dominio, fechas y plantillas

**Criterios de aceptación**
- [x] Tipos de la SPEC compartidos.
- [x] Fecha Montevideo, días hábiles y feriados implementados.
- [x] Plantillas, detalle simple/agrupado y formato es-UY implementados y testeados.

**Verificación:** tests focalizados de fechas y plantillas.

## Tarea 3: Importación

**Criterios de aceptación**
- [x] CSV y XLSX soportados sin usar el paquete `xlsx`.
- [x] Sinónimos, fechas, montos, teléfonos, estados y consentimiento normalizados.
- [x] Reporte de errores y advertencias por fila testeado.

**Verificación:** tests de importación.

## Tarea 4: Motor

**Criterios de aceptación**
- [x] Reglas 1 a 9 implementadas como funciones puras.
- [x] Agrupación, canales, advertencias, saltos e idempotencia lógica cubiertos.
- [x] Límites y días no laborables testeados.

**Verificación:** tests del motor.

## Punto de control: núcleo

- [x] Tests focalizados aprobados.
- [x] Typecheck aprobado.

## Tarea 5: Datos, CLI y n8n

**Criterios de aceptación**
- [x] Datos inventados y resultado esperado manual presentes.
- [x] CLI simula una fecha y muestra mensajes.
- [x] Bundle, workflow, documentación y equivalencia n8n presentes.

**Verificación:** simulación, build:n8n y test de equivalencia.

## Punto de control: fase completa

- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.
- [x] SPEC y registro de avances actualizados.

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

## Correcciones de la revisión — 2026-11-24

### Tarea 6: Workflow n8n

- [x] Actualizar la hoja con los valores de **Calcular avisos**.
- [x] Configurar Gmail como texto plano y sin atribución de n8n.
- [x] Documentar errores de filas y *Error Workflow*; agregar pruebas.

### Tarea 7: Importación portable

- [x] Soportar teléfonos uruguayos de 8 dígitos, Windows-1252, separadores mixtos, `pagado` y error claro para `.xls`.
- [x] Recibir `Uint8Array`, cargar ExcelJS/Papa Parse dinámicamente y aislar `node:fs` en la CLI.
- [x] Cubrir cada corrección con pruebas.

### Tarea 8: Motor y fixtures

- [x] Agradecer solo si hubo un aviso previo.
- [x] Ordenar por código de carácter sin `localeCompare`.
- [x] Actualizar a mano `caso-24` y el resultado esperado; agregar pruebas.

### Tarea 9: Plantillas

- [x] Aplicar los textos corregidos de `aviso2` y `aviso3`.
- [x] Quitar líneas de enlace mediante marcador interno, exigir el pie y reemplazar variables una sola vez.
- [x] Cubrir cada corrección con pruebas.

### Punto de control: revisión completa

- [x] Regenerar `n8n/codigo-nodo.js`.
- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.
- [x] Marcar la revisión en `SPEC.md` y registrar decisiones y pruebas manuales.

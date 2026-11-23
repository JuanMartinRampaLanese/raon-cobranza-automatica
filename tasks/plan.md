# Plan de implementación: Fase 1

Fuente: `SPEC.md`, sección 21, Fase 1.

## Alcance

Construir la base técnica y el núcleo determinístico de cobranza: proyecto Next.js, fechas, importación, plantillas, motor puro, datos y pruebas, CLI, exportación n8n y automatizaciones de calidad. No se implementan pantallas funcionales, persistencia, Supabase ni envíos reales.

## Decisiones de arquitectura

- Los tipos del dominio viven en `lib/dominio.ts` y son compartidos por motor, importador, plantillas y adaptador n8n.
- El motor no accede a reloj, red, disco ni base de datos; toda dependencia entra por parámetros.
- La importación produce datos válidos y un reporte por fila, sin persistir ni enviar.
- La CLI y n8n son adaptadores del mismo motor para evitar dos implementaciones de las reglas.
- Los feriados por defecto incluyen únicamente los cinco no laborables fijos definidos por la SPEC para el año actual y el siguiente.

## Tareas

1. Preparar el proyecto, herramientas, seguridad y CI.
2. Implementar dominio, fechas y plantillas con pruebas.
3. Implementar importación CSV/XLSX con reporte y pruebas.
4. Implementar el motor completo y sus pruebas de límites y reglas.
5. Crear datos inventados y resultado esperado escrito a mano.
6. Implementar la CLI de simulación.
7. Implementar el adaptador, bundle, workflow y guía n8n con equivalencia.
8. Ejecutar lint, tipos, tests y build; actualizar la SPEC y el registro.

## Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Ambigüedad al agrupar etapas y actualizaciones | Agrupar solo mensajes; conservar una actualización por deuda con su etapa individual calculada. |
| El bundle n8n no puede depender de módulos nativos | Mantener su entrada libre de lectura de archivos y empaquetar el motor con esbuild. |
| Diferencias de fechas por zona horaria | Operar fechas ISO como UTC en el motor y aislar el reloj real en `lib/fechas`. |
| Resultado esperado auto-validado | Mantener `esperado-2026-11-20.json` como fixture explícito y revisable, no generado en tests. |

## Fuera de alcance

Todo ítem de las Fases 2, 3 y 4.

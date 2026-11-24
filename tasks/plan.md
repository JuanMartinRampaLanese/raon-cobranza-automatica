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

## Revisión 2026-11-24

### Alcance

Corregir únicamente los cinco ítems listados en `SPEC.md` bajo **Correcciones de la revisión (2026-11-24)** de la Fase 1, con una prueba explícita por comportamiento corregido.

### Orden de implementación

1. Corregir y probar el workflow y la documentación de n8n.
2. Separar la lectura de bytes de la lectura de disco y completar las normalizaciones del importador.
3. Corregir el agradecimiento y el orden determinístico del motor; ajustar a mano los fixtures.
4. Corregir plantillas, marcador de enlace, pie obligatorio y reemplazo de una pasada.
5. Regenerar `n8n/codigo-nodo.js`, actualizar `SPEC.md` y verificar lint, tipos, tests y build.

### Decisiones

- La comparación determinística será compartida por importador, plantillas y motor para que el bundle n8n tampoco dependa del locale.
- `lib/importar/archivo.ts` recibirá solo `Uint8Array`; la lectura con `node:fs` quedará aislada en un adaptador exclusivo de CLI.
- Un error de fila detendrá el nodo **Calcular avisos** antes de Gmail; la guía recomendará configurar un *Error Workflow*.

## Fase 2 — App web en modo demo

Kind: `software` — producto SaaS de cobranza para pymes.

Deal: hero `collage` con UI real; navegación operativa lateral por mandato de la SPEC (el `nav-cards` sorteado se reserva para la landing y no reemplaza el shell); `footer-statement`, `close-type`, ritmo `space`, botones `solid`, marca `initial`; momento `letters-assemble`. Paleta propia RAON: tinta `#14213D`, acción `#2347C5`, plata `#C9CED6`, fondo `#F7F8FA`; fuentes del sistema por requisito del proyecto.

Voice: técnico-directa; exacta sin sonar burocrática; “vos” en acciones, el producto como sujeto en explicaciones; frases de 8 a 16 palabras; sin eslóganes ni cifras inventadas.

### Dependencias

```text
Dominio de la app + almacén local
├── Datos relativos + métricas/filtros
├── Reimportación + importador web
├── Simulación + modo manual
└── Shell compartido
    ├── Landing
    ├── Panel
    ├── Importar
    ├── Envíos
    └── Configuración
```

### Cortes verticales

1. **Pendientes de Fase 1:** enlace vacío y límite de 5 MB, cada uno con prueba focalizada.
2. **Estado local:** tipos, esquema Zod, interfaz `Almacen`, `localStorage` seguro, fallback en memoria e historial acotado; pruebas con almacenamiento falso.
3. **Datos y análisis:** datos relativos a hoy, métricas, tramos y filtros; pruebas puras.
4. **Reimportación:** upsert sin perder etapas, pagos ni pausas; prueba de regresión.
5. **Secuencia manual:** simulación diaria hasta 366 días, aplicar actualizaciones, historial `marcado` y estado de cuenta sin cambiar etapas; pruebas puras.
6. **Sistema visual:** shell responsive, banner demo, navegación lateral/superior, landing y tokens RAON.
7. **Panel:** KPIs, regla de atraso, filtros, acciones con `<dialog>`, historial y estado de cuenta.
8. **Importar y envíos:** archivo, reporte, confirmación, planilla modelo, vista previa, simulación y acciones manuales.
9. **Configuración:** negocio, etapas, feriados, canales y plantillas con vista previa.
10. **Entrega:** deploy en Vercel, control visual, SPEC/registro, lint, tipos, tests y build.

### Pantallas

- Landing: hero de una pantalla con la propuesta y UI real del panel; acción “Probar con datos de ejemplo”.
- Panel: shell operativo, KPIs y regla de atraso como momento distintivo; tabla y acciones debajo.
- Importar: flujo único archivo → reporte → confirmar, sin envío automático.
- Envíos: fecha y vista previa primero; controles manuales debajo de cada mensaje.
- Configuración: formulario por bloques, editor y vista previa en paralelo en escritorio.

### Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| `localStorage` bloqueado o corrupto | Validar con Zod, capturar errores y continuar en memoria con aviso visible. |
| Simulación muta datos reales | Ejecutarla sobre copias y exponer una función pura con límite de 366 días. |
| Reimportación repite avisos | Preservar historial y estados protegidos; cubrirlo con una prueba específica. |
| Tablas inutilizables en móvil | Convertir filas en bloques legibles, sin scroll horizontal como interacción principal. |
| Acciones destructivas accidentales | Confirmar en `<dialog>` nativo, con foco y etiquetas accesibles. |

### Fuera de alcance

Supabase, autenticación, envíos reales, cron, página pública del deudor, webhook y API de pagos (Fases 3 y 4).

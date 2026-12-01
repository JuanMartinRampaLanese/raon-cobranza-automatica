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

## Correcciones de la revisión de la Fase 2 — 2026-11-24

### Alcance

Implementar únicamente los ítems de la revisión de Fase 2 definidos en `SPEC.md`: fuente de fecha y modo demo, separación entre datos de ejemplo y propios, validaciones y diálogos nativos, límites de la simulación manual, borrador de configuración, flujo explícito del estado de cuenta y correcciones visuales obligatorias de la sección 9.

### Cortes verticales

1. **Estado y validación:** fecha de Montevideo, modo demo opt-in, estado vacío persistible, marca de datos de ejemplo, esquema Zod estricto y `sumarDias` en `lib/fechas`.
2. **Acciones manuales:** importación sin estado previo, reemplazo de muestra, cobros editables con validación, pausa por deuda y diálogos nativos.
3. **Envíos y configuración:** bloqueo de marcado fuera de hoy hábil, advertencias legibles, copia con estado, borrador validado y aviso de cambios sin guardar.
4. **Estado de cuenta:** preparar mensaje, copiar o abrir canal y registrar historial únicamente al confirmar el envío.
5. **Sistema visual:** paleta exacta RAON, regla horizontal de atraso proporcional, nombres y fechas legibles, tablas contenidas en móvil, sidebar de altura completa y landing sin cifras inventadas.
6. **Verificación:** pruebas focalizadas, lint, tipos, suite, build y revisión de las cinco pantallas a 1440 px y 390 px.

### Decisiones

- `datosEjemplo` será parte versionada del estado local para que importar pueda reemplazar la muestra sin mezclarla con datos propios.
- La validación se concentra en esquemas y funciones puras compartidas; las pantallas muestran los errores antes de persistir.
- La vista previa de una fecha futura nunca muta deudas ni historial; solo el día real y hábil habilita el marcado.
- La regla de atraso usa una sola barra segmentada por cantidad de deudas y reserva verde, ámbar y ladrillo exclusivamente para estados de atraso.

### Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Datos locales anteriores sin `datosEjemplo` | Migrar el campo con valor predeterminado `false` al leer. |
| Un formulario inválido llega al almacén | Validar la actualización completa con Zod y capturar errores en la interfaz. |
| Diálogos inaccesibles o con foco perdido | Usar `<dialog>` nativo, botones semánticos, cierre por Escape y foco visible. |
| La tabla ensancha la página móvil | Encapsular su overflow y convertir acciones en controles compactos con nombre accesible. |

### Fuera de alcance

No se implementan ítems nuevos de Fase 3 o 4, autenticación, envíos reales ni cambios funcionales no pedidos por la revisión.

## Pulido antes de mostrarla a clientes — 2026-11-24

### Alcance

Implementar únicamente los cinco ítems de pulido definidos en `SPEC.md`: aclarar la relación entre tramos y avisos, presentar el atraso correcto para deudas abiertas y pagadas, convertir la tabla en filas apiladas en móvil, compactar la landing y corregir los datos de pago de la muestra.

### Cortes verticales

1. **Presentación del dominio:** centralizar singular/plural y el atraso cerrado de una deuda pagada, con pruebas.
2. **Regla de atraso:** asociar cada tramo con su aviso, conservar el ancho proporcional por cantidad y apilar los cinco controles a 390 px.
3. **Tabla responsive:** alinear nombres a la izquierda y reutilizar la tabla semántica como bloques etiquetados, con acciones visibles y sin scroll horizontal en móvil.
4. **Landing y muestra:** compactar el hero y el cierre, quitar flechas de botones y hacer coherentes negocio y titular de la cuenta demo.
5. **Verificación:** pruebas focalizadas, lint, tipos, suite, build y revisión de las cinco pantallas a 1440 px y 390 px.

### Decisiones

- Los tramos siguen representando la distribución real de deudas; el texto del aviso se incorpora dentro de cada tramo y desaparece el eje de días que sugería una alineación inexistente.
- Una deuda pagada muestra “Pagó con N día(s)” solo cuando `pagadaEl` existe y el pago fue posterior al vencimiento; si pagó en fecha, antes o no tiene fecha registrada, muestra “—”.
- En móvil se conserva el `table` para accesibilidad, pero cada `tr` se presenta como bloque y cada celda expone su encabezado mediante `data-label`.

### Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Segmentos muy angostos con pocas deudas | Mantener proporciones en escritorio y apilar los cinco tramos en móvil. |
| La tabla duplicaría contenido para móvil | Usar el mismo marcado y solo cambiar su presentación con CSS. |
| El atraso pagado dependa de la fecha actual | Calcularlo exclusivamente entre `pagadaEl` y `vencimiento`, con casos de singular, plural y sin atraso. |

### Fuera de alcance

No se agregan funcionalidades, envíos reales, cuentas, backend ni cambios de las Fases 3 y 4.

## Fase 3 — Cuentas, mail real y envío diario

Kind: `software` — aplicación operativa de cobranza para pymes.

Deal: se conserva el sistema RAON existente — tinta `#14213D`, acción `#2347C5`, plata `#C9CED6`, fondo `#F7F8FA`, tipografía del sistema y botones sólidos—. Las pantallas nuevas son de acceso y autogestión, con una sola acción principal por vista y formularios con estados accesibles.

Voice: técnico-directa y rioplatense; instrucciones concretas, sin promesas inventadas; errores que explican cómo recuperarse.

### Alcance

Implementar únicamente la Fase 3 de `SPEC.md`: Supabase Auth/Postgres, almacenamiento remoto, email por Resend, ejecución idempotente, cron autenticado y programado en Netlify, envío manual real, portal público del deudor y documentación de despliegue/migraciones. No se implementan WhatsApp, webhook, API de pagos, línea base comparativa ni CSP de Fase 4.

### Dependencias

```text
Migración + RLS
├── Auth por enlace mágico + organización
├── Almacén Supabase + selección de modo
└── Repositorio servidor
    ├── Email Resend + modo prueba
    ├── Reserva idempotente + envío diario
    │   ├── Endpoint cron + función Netlify
    │   └── Enviar ahora + historial
    └── Tokens con hash + portal del deudor
```

### Cortes verticales

1. **Base multiempresa:** migración completa, índices, función de alta inicial, permisos y RLS para todas las tablas.
2. **Acceso:** clientes Supabase separados por entorno, Proxy de sesión, enlace mágico, callback y cierre de sesión.
3. **Estado remoto:** `almacenSupabase` con validación Zod, carga/guardado normalizado y elección automática frente al almacén local.
4. **Canal y ejecución:** adaptador Resend con texto/HTML, `reply_to`, redirección de prueba, reserva atómica e historial.
5. **Automatización:** cron con Bearer secret, fecha Montevideo, organizaciones activas y función programada de Netlify.
6. **Envío explícito:** botón posterior a la vista previa, activación de la organización, feedback y recarga del historial.
7. **Portal:** token aleatorio de 32 bytes, hash SHA-256, vencimiento, página sin caché ni indexación y acciones notificadas al dueño.
8. **Entrega:** pruebas de idempotencia, guía manual de RLS y migraciones, despliegue Netlify, SPEC/registro y controles finales.

### Decisiones

- El secreto de Supabase vive en un cliente administrativo exclusivo del servidor; el navegador usa únicamente URL y clave publicable bajo RLS.
- La organización nace inactiva y el primer “Enviar ahora”, después de la vista previa, fija `activada_el`; así el cron nunca estrena una secuencia sin una acción explícita.
- `envios` conserva una fila por deuda y canal, unida por `mensaje_id` cuando el mensaje agrupa varias deudas; el índice parcial es la autoridad de idempotencia.
- El adaptador de email usa la API HTTP de Resend para mantener dependencias mínimas; guarda el id del proveedor y envía texto plano más HTML escapado.
- La página pública usa el token solo en la URL; la base guarda únicamente SHA-256 y todas sus consultas pasan por el cliente administrativo del servidor.
- Las migraciones se entregan como archivos y no se aplican a la base remota.

### Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Una corrida se corta tras reservar | Estados `enviando/enviado/error`, índice parcial y reintento solo de errores. |
| Fuga entre organizaciones | RLS en cada tabla, función privada de membresías, permisos mínimos y guía manual con dos usuarios. |
| El secreto llega al bundle | Módulo `server-only`, nombre sin `NEXT_PUBLIC_` y ninguna importación desde componentes cliente. |
| Escrituras remotas parciales | Validar antes, guardar por entidades con claves estables y recargar el estado ante error. |
| Un enlace público expone otras cuentas | Búsqueda por hash en servidor y consultas restringidas al único `deudor_id` asociado. |
| Netlify supera el tiempo máximo | Función liviana que solo invoca el endpoint; el endpoint procesa idempotentemente. |

### Verificación

- Tests focalizados de modo prueba, token, acciones públicas, adaptación Supabase e idempotencia.
- `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
- Revisión manual de `/acceso`, `/envios` y `/p/[token]` en 1440 px y 390 px.

### Fuera de alcance

Canal y webhook de WhatsApp, API de pagos, claves consumibles, línea base del panel, CSP y pulido final de portfolio (Fase 4).

## Correcciones de la revisión de la Fase 3 — 2026-11-28

### Alcance

Implementar únicamente los ocho ítems del bloque “Correcciones de la revisión de la Fase 3 (2026-11-28)” de `SPEC.md`: corregir idempotencia y permisos mediante una migración nueva, cerrar el acceso por invitación, hacer seguro por defecto el modo prueba, validar redirecciones, comparar el secreto del cron en tiempo constante y evitar avisos repetidos desde el portal. La migración aplicada `202611280001_fase3.sql` no se modifica ni se ejecuta contra la base remota.

### Dependencias

```text
Migración correctiva
├── índice por organización
├── tablas sensibles solo lectura
└── RPC sin acceso anónimo

Helpers de seguridad
├── modo prueba seguro → envío diario/manual + portal
├── destino de login seguro → callback
└── comparación constante → cron

Acceso por invitación → formulario + README
Portal idempotente → actualización condicional → evento + email
```

### Cortes verticales

1. **Base y RLS:** crear `202611280002_correcciones_fase3.sql` con el índice por organización, exclusión de `estado_cuenta`, permisos/políticas de solo lectura y `revoke` explícito para `anon`; verificar cada corrección leyendo el SQL en tests.
2. **Seguridad de servidor:** centralizar `modoPruebaActivo()` con valor seguro por defecto y usar SHA-256 + `timingSafeEqual` en el cron; cubrir valores ausentes, explícitos, válidos e inválidos.
3. **Autenticación cerrada:** encapsular las opciones OTP con `shouldCreateUser: false`, traducir `user_not_found` al mensaje pedido y resolver `next` por URL/origen; probar invitación, `/\\evil.example`, `//evil.example` y destinos internos.
4. **Portal sin repetición:** separar la orquestación “aplicar cambio → evento → email”; las actualizaciones devuelven si modificaron filas y, si no, la acción responde bien sin registrar ni notificar de nuevo.
5. **Entrega:** actualizar README, checklist y registro; ejecutar pruebas focalizadas y luego lint, typecheck, suite completa y build.

### Decisiones

- Las tablas sensibles conservan `select` para la UI, pero las mutaciones quedan únicamente en el cliente administrativo del servidor.
- `MODO_PRUEBA` se interpreta como seguro por defecto: solo el texto exacto `false` habilita destinatarios reales.
- La redirección posterior al login se decide después de resolver el valor con `new URL`; la única autoridad es que el origen coincida con el de la solicitud.
- Una acción repetida del portal no crea un segundo evento ni un segundo email porque no representa un cambio de estado nuevo.
- Los tests SQL verifican la migración entregada, pero no sustituyen la prueba manual RLS en un proyecto de ensayo.

### Riesgos y mitigaciones

| Riesgo | Mitigación |
|---|---|
| Romper la migración ya aplicada | Crear exclusivamente `202611280002_correcciones_fase3.sql` y confirmar que la anterior no aparece en el diff. |
| Quitar permisos que usa el navegador legítimamente | Limitar el cambio a `miembros`, `envios`, `enlaces_deudor`, `eventos` y `claves_api`; `deudores`, `deudas`, `plantillas` y `organizaciones` conservan sus escrituras actuales. |
| Confundir una falla de red con un usuario no invitado | Mostrar el mensaje de invitación solo para `user_not_found`/`signup_disabled`; conservar el error genérico recuperable para el resto. |
| Notificar sin saber si una actualización cambió filas | Encadenar `.select("id")` a la actualización y decidir por la cantidad devuelta. |

### Fuera de alcance

No se implementan ítems de Fase 4, no se cambia la arquitectura de Supabase, no se aplican migraciones remotas y no se rediseñan las pantallas.

## Correcciones de la prueba manual — 2026-12-01

### Alcance

Implementar únicamente los dos ítems del bloque “Correcciones de la prueba manual (2026-12-01)” de `SPEC.md`: permitir que el primer cambio de Configuración nazca de una copia del estado cargado y reconocer `otp_disabled` como email sin acceso.

### Cortes verticales

1. **Configuración editable:** inicializar el primer cambio desde una copia de `estado`, revisar el repositorio por el mismo patrón y probar en el componente que editar “Nombre del negocio” y guardar entrega el valor nuevo.
2. **Acceso sin cuenta:** mapear `otp_disabled` al mensaje específico existente y cubrir el código real de Supabase en el test del helper.
3. **Entrega:** marcar la SPEC, registrar pruebas manuales y ejecutar lint, typecheck, suite completa y build.

### Decisiones

- El borrador sigue siendo perezoso: se crea al primer cambio, sin sincronizar cada actualización remota sobre ediciones locales sin guardar.
- El test de Configuración se ejecuta en DOM y verifica la llamada final a `actualizar`, no solo una función auxiliar.
- No se altera el guardado del proveedor: su guarda evita mutaciones funcionales antes de que termine la carga inicial y no comparte el defecto del formulario.

### Fuera de alcance

No se rediseñan pantallas, no se cambian otros flujos de autenticación y no se implementa ningún ítem de Fase 4.

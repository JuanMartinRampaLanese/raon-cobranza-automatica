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

# Fase 2 — Lista de trabajo

## Tarea 10: Pendientes de Fase 1

- [x] Tratar `enlace: ""` como enlace ausente y probarlo.
- [x] Rechazar archivos mayores a 5 MB con un mensaje claro y probarlo.

## Tarea 11: Almacén local y datos de ejemplo

- [x] Crear interfaz de almacén, esquema Zod y persistencia versionada segura.
- [x] Mantener un fallback en memoria y recortar el historial a 3000 entradas.
- [x] Generar datos válidos y relativos a hoy que cubran los casos de la SPEC.
- [x] Probar lectura inválida, fallo de escritura y datos de ejemplo.

## Tarea 12: Lógica de panel y reimportación

- [x] Calcular métricas, tramos y filtros.
- [x] Reimportar por id preservando etapas, pagos, estados protegidos y pausas.
- [x] Probar métricas, filtros y reimportación.

## Punto de control: núcleo local

- [x] Tests focalizados aprobados.
- [x] Typecheck aprobado.

## Tarea 13: Simulación y modo manual

- [x] Simular día por día sin mutar el estado, con límite de 366 días.
- [x] Marcar mensajes como enviados y registrar historial `marcado`.
- [x] Generar estado de cuenta sin cambiar `ultimaEtapa`.
- [x] Probar las tres rutas.

## Tarea 14: Sistema visual y landing

- [x] Implementar shell responsive, banner demo y navegación accesible.
- [x] Implementar la landing con UI real y botón de datos de ejemplo.
- [x] Aplicar identidad RAON, movimiento reducido y objetivos táctiles.

## Tarea 15: Panel

- [x] Mostrar KPIs, regla de atraso, filtros y tabla responsive.
- [x] Implementar marcar pagada, pausar/reanudar, editar y borrar con confirmaciones nativas.
- [x] Mostrar historial y “Enviar estado de cuenta ahora”.

## Tarea 16: Importar y envíos

- [x] Importar CSV/XLSX, mostrar reporte, confirmar y descargar modelo.
- [x] Mostrar envíos de hoy, siguiente día hábil y simulación de fecha.
- [x] Implementar copiar, mailto/WhatsApp y “Marcar como enviados”.

## Tarea 17: Configuración

- [x] Editar negocio, pago, dueño, etapas, alerta, feriados y canales.
- [x] Editar plantillas con vista previa.

## Punto de control: interfaz completa

- [ ] Flujos manuales revisados en escritorio, tablet y móvil.
- [x] Compuerta visual ejecutada (3 rondas; 8 observaciones abiertas documentadas).

## Tarea 18: Documentación y entrega

- [x] Agregar instrucciones de deploy en Vercel al README.
- [x] Marcar la Fase 2 y escribir el Registro de avances en SPEC.
- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.

# Correcciones de la revisión de la Fase 2 — 2026-11-24

## Tarea 19: Estado, demo y validación

- [x] Usar la fecha de Montevideo y activar demo solo con `NEXT_PUBLIC_DEMO_MODE=true`.
- [x] Crear estado vacío fuera de demo y distinguir datos propios de datos de ejemplo.
- [x] Validar montos, fechas, configuración y estado persistido; mover `sumarDias` a fechas.
- [x] Cubrir modo demo, importación sin estado y reemplazo de ejemplo con pruebas.

## Tarea 20: Acciones y diálogos

- [x] Reemplazar `prompt`, `confirm` y `alert` por `<dialog>` nativo.
- [x] Editar y pausar la deuda sin confundir la pausa del deudor.
- [x] Preparar el estado de cuenta sin registrarlo hasta marcarlo enviado.

## Tarea 21: Envíos y configuración

- [x] Bloquear el marcado de simulaciones y de días no hábiles.
- [x] Mostrar errores, advertencias y estados de copia; mantener envío real deshabilitado.
- [x] Editar configuración en borrador, validar y advertir cambios sin guardar.

## Tarea 22: Diseño obligatorio

- [x] Aplicar la paleta RAON exacta y reservar colores de atraso para sus estados.
- [x] Implementar la regla horizontal proporcional con marcas y filtro.
- [x] Corregir nombres, fechas, columna Atraso, tablas móviles, sidebar y landing.

## Punto de control: revisión completa

- [x] Pruebas focalizadas de todas las correcciones.
- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.
- [x] Revisar `/`, `/panel`, `/importar`, `/envios` y `/configuracion` a 1440 px y 390 px.
- [x] Actualizar `SPEC.md` y el Registro de avances.

# Pulido antes de mostrarla a clientes — 2026-11-24

## Tarea 23: Regla y atraso

- [x] Mostrar el aviso correspondiente dentro de cada tramo y quitar el eje de días separado.
- [x] Mantener los anchos proporcionales en escritorio y apilar los cinco tramos en móvil.
- [x] Mostrar “1 día”/“N días” y, para pagos, “Pagó con N día(s)” o “—”.
- [x] Cubrir los textos y asociaciones con pruebas focalizadas.

## Tarea 24: Tabla responsive

- [x] Alinear los nombres de deudor a la izquierda.
- [x] Presentar cada deuda como fila apilada y etiquetada en móvil.
- [x] Mantener todas las acciones visibles y eliminar el scroll horizontal interno a 390 px.

## Tarea 25: Landing y datos demo

- [x] Compactar los tres puntos del cierre y quitar el vacío de la tarjeta del hero.
- [x] Quitar las flechas de los botones de la landing.
- [x] Hacer coincidir “RAON Demo” con el titular de los datos de pago y probarlo.

## Punto de control: pulido completo

- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.
- [x] Revisar `/`, `/panel`, `/importar`, `/envios` y `/configuracion` a 1440 px y 390 px.
- [x] Marcar el bloque de pulido en `SPEC.md` y registrar qué se hizo y qué probar a mano.

# Fase 3 — Lista de trabajo

## Tarea 26: Esquema multiempresa y RLS

- [x] Crear las nueve tablas de la SPEC con claves, relaciones e índices por organización.
- [x] Agregar el índice único parcial de `envios` y la función segura de alta de organización.
- [x] Habilitar RLS y permisos por membresía en todas las tablas.

**Verificación:** inspección SQL y guía manual con dos usuarios y dos organizaciones.

## Tarea 27: Autenticación por enlace mágico

- [x] Crear clientes Supabase de navegador, servidor y administración sin mezclar claves.
- [x] Implementar acceso, callback PKCE, refresco de sesión, protección de rutas y salida.
- [x] Crear la organización y el miembro dueño en el primer ingreso.

**Verificación:** pruebas de helpers y flujo manual con un email de prueba.

## Tarea 28: Almacén Supabase

- [x] Volver asíncrona la interfaz de almacén sin romper `localStorage`.
- [x] Cargar y guardar estado normalizado con Zod y RLS.
- [x] Elegir almacén local o Supabase según las dos variables públicas.

**Verificación:** tests con cliente falso y regresión completa del almacén local.

## Punto de control: cuenta conectada

- [x] Typecheck y tests focalizados aprobados.
- [x] Demo local sin Supabase conserva su comportamiento.

## Tarea 29: Email e idempotencia

- [x] Implementar Resend con texto/HTML, `reply_to` e id del proveedor.
- [x] Redirigir destinatario y asunto con `MODO_PRUEBA`.
- [x] Reservar filas de envío antes de llamar al canal y actualizar deuda solo al éxito.
- [x] Probar que dos ejecuciones iguales producen un solo envío.

## Tarea 30: Cron y Netlify

- [x] Proteger `GET /api/cron/cobranza` con `CRON_SECRET`.
- [x] Procesar organizaciones activas con la fecha de Montevideo.
- [x] Agregar `netlify/functions/cobranza-diaria.mts` a las 12:00 UTC de lunes a viernes.

**Verificación:** 401 sin secreto, ejecución focalizada y función invocable manualmente.

## Tarea 31: Enviar ahora e historial

- [x] Conectar la vista previa a una ruta autenticada que reutiliza la ejecución diaria.
- [x] Activar la organización únicamente tras la acción explícita.
- [x] Mostrar progreso, resultado y recargar historial real por deudor.

## Tarea 32: Portal del deudor

- [x] Generar tokens de 32 bytes, guardar solo SHA-256 y vencerlos a los 60 días.
- [x] Mostrar únicamente las deudas del token con encabezados sin caché, referencia ni indexación.
- [x] Implementar “Ya pagué” y “Quiero coordinar” con Zod, evento y mail al dueño.

**Verificación:** pruebas de hash, alcance de datos y ambas acciones.

## Tarea 33: Documentación y entrega

- [x] Agregar valores falsos de Fase 3 a `.env.example`.
- [x] Documentar migraciones, RLS, Netlify, variables y prueba de la función programada.
- [x] Marcar la Fase 3 y escribir el Registro de avances en `SPEC.md`.
- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.

# Correcciones de la revisión de la Fase 3 — 2026-11-28

## Tarea 34: Migración correctiva y RLS

- [x] Crear `202611280002_correcciones_fase3.sql` sin modificar la migración aplicada.
- [x] Reemplazar el índice por `(organizacion_id, deuda_id, etapa, canal)` excluyendo errores y estados de cuenta.
- [x] Dejar `miembros`, `envios`, `enlaces_deudor`, `eventos` y `claves_api` en solo lectura para `authenticated` y revocar `asegurar_organizacion` a `anon`.

**Verificación:** tests separados del índice, las políticas/permisos y el `revoke` de la función.

## Tarea 35: Seguridad por defecto

- [x] Centralizar `modoPruebaActivo()` y usarlo en cobranza diaria/manual y portal.
- [x] Comparar `CRON_SECRET` mediante SHA-256 y `timingSafeEqual`.
- [x] Cubrir ambos helpers con pruebas de valores ausentes, explícitos y erróneos.

## Tarea 36: Acceso por invitación y redirección

- [x] Usar `shouldCreateUser: false` y mostrar el mensaje específico para emails no invitados.
- [x] Resolver `next` y aceptar únicamente destinos del mismo origen.
- [x] Documentar invitaciones y deshabilitar altas públicas en Supabase.

**Verificación:** tests de opciones OTP, mensaje de error y redirecciones internas/externas con barras normales e invertidas.

## Tarea 37: Portal idempotente

- [x] Detectar si la acción modificó deudas o al deudor.
- [x] Crear evento y mandar email solo ante un cambio real.
- [x] Probar primera acción y repetición sin evento ni notificación.

## Punto de control: correcciones completas

- [x] Tests focalizados de las ocho correcciones.
- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.
- [x] Marcar `SPEC.md` y registrar qué se hizo, decisiones y pruebas manuales.

# Correcciones de la prueba manual — 2026-12-01

## Tarea 38: Configuración editable

- [x] Crear el borrador desde una copia del estado ante el primer cambio.
- [x] Revisar otros formularios por el mismo patrón y limitar el arreglo al caso defectuoso.
- [x] Probar en el componente que se puede escribir “Nombre del negocio”, guardar y recibir el valor nuevo.

## Tarea 39: Código real de acceso

- [x] Tratar `otp_disabled` como email sin acceso.
- [x] Cubrir el código real de Supabase con una prueba.

## Punto de control: prueba manual corregida

- [x] Tests focalizados de las dos correcciones.
- [x] `npm run lint`.
- [x] `npm run typecheck`.
- [x] `npm test`.
- [x] `npm run build`.
- [x] Marcar `SPEC.md` y registrar qué se hizo y qué probar a mano.

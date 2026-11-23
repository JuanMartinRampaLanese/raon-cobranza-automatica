# Cobranza automática en n8n

Esta variante usa exactamente el mismo importador, motor y plantillas que la aplicación.

## Preparación

1. Ejecutá `npm run build:n8n`.
2. Abrí `n8n/codigo-nodo.js` y ajustá solamente el bloque `CONFIG` del comienzo.
3. Importá `n8n/workflow.json` en n8n.
4. Configurá las credenciales de Google Sheets y Gmail.
5. En el nodo **Calcular avisos**, reemplazá el marcador por todo el contenido de `codigo-nodo.js`.

## Hoja de cálculo

Usá una fila por deuda con las columnas descriptas en `SPEC.md`: `id`, `cliente`, `email`, `telefono`, `concepto`, `monto`, `moneda`, `vencimiento`, `estado`, `consentimiento_whatsapp`, `ultimo_aviso` y `fecha_ultimo_aviso`.

El flujo base tiene cinco nodos:

1. **Schedule Trigger:** lunes a viernes a las 9:00, zona `America/Montevideo`.
2. **Google Sheets — Leer deudas:** obtiene todas las filas.
3. **Code — Calcular avisos:** modo *Run Once for All Items*, con el código generado.
4. **Gmail — Enviar aviso:** usa `para`, `asunto` y `cuerpo`.
5. **Google Sheets — Actualizar etapa:** busca por `id` y escribe `etapa` y `fecha`.

El adaptador devuelve un ítem por mensaje. El `CONFIG` generado deja `agruparPorDeudor: false` para que el flujo de cinco nodos pueda actualizar una fila por mensaje. Si activás la agrupación, `id` contiene los ids separados por coma e `ids` contiene la lista: agregá un nodo que separe `ids` antes de actualizar la hoja, después de enviar el único mensaje.

Probalo primero con una copia de la hoja y una cuenta de correo de prueba. El workflow contiene marcadores, nunca credenciales.

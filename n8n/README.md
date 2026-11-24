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
4. **Gmail — Enviar aviso:** usa `para`, `asunto` y `cuerpo`, con tipo de email **Text** y **Append n8n Attribution** apagado.
5. **Google Sheets — Actualizar etapa:** busca por `id` y escribe `etapa` y `fecha`. Los tres valores se toman explícitamente de `$('Calcular avisos').item.json`, no de `$json`: después de Gmail, `$json` contiene la respuesta de Gmail y su `id` no es el de la deuda.

El adaptador devuelve un ítem por mensaje. El `CONFIG` generado deja `agruparPorDeudor: false` para que el flujo de cinco nodos pueda actualizar una fila por mensaje. Si activás la agrupación, `id` contiene los ids separados por coma e `ids` contiene la lista: agregá un nodo que separe `ids` antes de actualizar la hoja, después de enviar el único mensaje.

## Errores de filas

Si una fila es inválida, **Calcular avisos** informa el número de fila y el motivo, y detiene esa ejecución antes de Gmail. No se envía ningún aviso ni se actualiza la hoja con un lote parcialmente importado. Corregí la fila y ejecutá el flujo de nuevo.

Conviene configurar un *Error Workflow* en n8n para avisarle al responsable cuando falle la importación o cualquier otro nodo. Ese flujo de errores puede mandar una alerta interna, pero no debe escribir etapas ni contactar deudores.

Probalo primero con una copia de la hoja y una cuenta de correo de prueba. El workflow contiene marcadores, nunca credenciales.

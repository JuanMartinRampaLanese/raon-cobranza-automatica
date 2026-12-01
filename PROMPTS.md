# Prompts para Codex — Cobranza automática

## Antes de empezar (una sola vez)
1. Abrí una terminal en esta carpeta y creá el repo git (Codex trabaja mejor así):
   ```
   git init
   git add .
   git commit -m "docs: spec y agents"
   ```
2. Si tenés el MVP de n8n (`cobranza_n8n.js` y `deudores_demo.csv`), copialo a una carpeta `referencia/` acá adentro.
3. Abrí esta carpeta en Codex (app de escritorio, extensión de VS Code o `codex` en la terminal). En la Fase 1 necesita internet para instalar los paquetes.

## Una fase por vez
Mandá el prompt, revisá lo que hizo, probá lo que diga "Probar a mano" en el registro de `SPEC.md` y hacé commit. Después pasás a la siguiente.

### Fase 1 — Motor, plantillas, consola y n8n
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO la Fase 1 de SPEC.md.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build.
Marcá en SPEC.md los ítems de la Fase 1 que quedaron hechos y escribí en "Registro de avances" qué hiciste, qué decidiste y qué tengo que probar a mano.
```

### Correcciones de la revisión de la Fase 1 (antes de la Fase 2)
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO los ítems de "Correcciones de la revisión (2026-11-24)" de la Fase 1 en SPEC.md. Las secciones 6, 7, 8 y 16 ya describen el comportamiento corregido. Cada corrección lleva su test.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build.
Marcá en SPEC.md los ítems que quedaron hechos y escribí en "Registro de avances" qué hiciste, qué decidiste y qué tengo que probar a mano.
```

### Fase 2 — App web en modo demo
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO la Fase 2 de SPEC.md.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build.
Marcá en SPEC.md los ítems de la Fase 2 que quedaron hechos y escribí en "Registro de avances" qué hiciste, qué decidiste y qué tengo que probar a mano.
```

### Correcciones de la revisión de la Fase 2 (antes de la Fase 3)
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO los ítems de "Correcciones de la revisión de la Fase 2 (2026-11-24)" en SPEC.md. La sección 9 (Diseño) es obligatoria: respetá la paleta y la regla de atraso tal como están escritas.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build. Revisá cada pantalla a 1440 px y a 390 px.
Marcá en SPEC.md los ítems que quedaron hechos y escribí en "Registro de avances" qué hiciste, qué decidiste y qué tengo que probar a mano.
```

### Pulido antes de mostrarla a clientes (opcional, antes de la Fase 3)
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO los ítems de "Pulido antes de mostrarla a clientes (2026-11-24)" en SPEC.md.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build. Revisá cada pantalla a 1440 px y a 390 px.
Marcá en SPEC.md los ítems que quedaron hechos y escribí en "Registro de avances" qué hiciste y qué tengo que probar a mano.
```

### Fase 3 — Cuentas, mail real y envío diario
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO la Fase 3 de SPEC.md.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build.
Marcá en SPEC.md los ítems de la Fase 3 que quedaron hechos y escribí en "Registro de avances" qué hiciste, qué decidiste y qué tengo que probar a mano.
```

### Correcciones de la revisión de la Fase 3 (antes de usarla con clientes)
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO los ítems de "Correcciones de la revisión de la Fase 3 (2026-11-28)" en SPEC.md. No edites supabase/migrations/202611280001_fase3.sql porque ya está aplicada: los cambios de base van en supabase/migrations/202611280002_correcciones_fase3.sql, sin aplicarla a la base remota. Cada corrección lleva su test.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build.
Marcá en SPEC.md los ítems que quedaron hechos y escribí en "Registro de avances" qué hiciste, qué decidiste y qué tengo que probar a mano.
```

### Correcciones de la prueba manual (2026-12-01)
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO los ítems de "Correcciones de la prueba manual (2026-12-01)" en SPEC.md. Cada corrección lleva su test.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build.
Marcá en SPEC.md los ítems que quedaron hechos y escribí en "Registro de avances" qué hiciste y qué tengo que probar a mano.
```

### Fase 4 — WhatsApp, API de pagos y pulido
```
Leé AGENTS.md y SPEC.md completos. Implementá SOLO la Fase 4 de SPEC.md.
Antes de terminar, tienen que pasar npm run lint, npm run typecheck, npm test y npm run build.
Marcá en SPEC.md los ítems de la Fase 4 que quedaron hechos y escribí en "Registro de avances" qué hiciste, qué decidiste y qué tengo que probar a mano.
```

### Auditoría de seguridad (después de la Fase 4)
```
Hacé una auditoría de seguridad del repo: buscá secretos o datos reales commiteados (también en el historial de git), corré npm audit y revisá la validación de entradas, las políticas RLS de Supabase, el uso de la service_role, los encabezados de seguridad y que la IA y WhatsApp estén apagados por defecto. Arreglá lo que encuentres y anotá en el registro lo que no se pudo arreglar.
```

## Al final
1. Creá en GitHub el repo público `raon-cobranza-automatica` (vacío, sin README) y subí lo que tenés:
   ```
   git remote add origin https://github.com/TU_USUARIO/raon-cobranza-automatica.git
   git branch -M main
   git push -u origin main
   ```
2. Demo en Vercel con `NEXT_PUBLIC_DEMO_MODE=true`. La versión con cuentas para clientes va en Netlify (ver SPEC, sección 3).
3. Poné el link de la demo y un GIF en el README.

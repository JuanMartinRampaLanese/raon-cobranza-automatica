# AGENTS.md — Instrucciones para Codex

Proyecto: **Cobranza automática RAON**. Es un repositorio **público** que funciona como portfolio y como producto que se vende.
La especificación completa está en `SPEC.md`. Leela entera antes de tocar código.

## Cómo trabajar
- Implementá **solo la fase que pide la tarea**. No adelantes trabajo de otras fases.
- Si existe la carpeta `referencia/`, contiene el MVP original en n8n (`cobranza_n8n.js`, `deudores_demo.csv`). Respetá su lógica de etapas; la SPEC la describe igual.
- Si el repo ya tiene código de una versión anterior, no lo tires: comparalo con la SPEC, reutilizá lo que sirva y anotá en el registro qué cambiaste y por qué.
- Al terminar una fase tienen que pasar: `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`.
- Marcá con `[x]` en `SPEC.md` los ítems terminados y escribí una entrada en "Registro de avances": qué hiciste, qué decidiste y qué hay que probar a mano.
- Si algo es ambiguo, elegí la opción más simple y segura y anotala en el registro.

## Comandos
| Acción | Comando |
|---|---|
| Instalar | `npm ci` |
| Desarrollo | `npm run dev` |
| Lint | `npm run lint` |
| Tipos | `npm run typecheck` |
| Tests | `npm test` |
| Build | `npm run build` |
| Simular un día | `npm run simular -- --archivo test-data/deudores.csv --fecha 2026-11-20` |
| Generar código para n8n | `npm run build:n8n` |

## Idioma y estilo
- Interfaz, mensajes a deudores, README, comentarios y commits en **español** (rioplatense, "vos").
- Nombres del dominio en español: `deuda`, `deudor`, `etapa`, `envio`.
- Commits con Conventional Commits en español: `feat: etapa aviso3`, `fix: zona horaria de Montevideo`.
- TypeScript en modo `strict`. Sin `any` salvo que esté justificado en un comentario.

## Reglas que no se negocian
1. **Repo público:** nunca commitear secretos, `.env`, ni datos reales de deudores. Solo datos inventados en `test-data/`.
2. Variables de entorno documentadas en `.env.example` con valores falsos.
3. **Montos siempre en centavos (enteros).**
4. El motor (`lib/motor/`) son **funciones puras**: reciben `hoy` como parámetro (`'AAAA-MM-DD'`), sin red, sin base de datos, sin leer la fecha del sistema. Todo cambio del motor lleva test.
5. La fecha de "hoy" se calcula siempre en `America/Montevideo`, nunca con la hora local del servidor.
6. **Nunca mandar dos veces el mismo aviso** (misma deuda + misma etapa). La base lo garantiza con un índice único, no solo el código.
7. Nada sale a deudores reales sin vista previa. Con `MODO_PRUEBA=true` todo se redirige a las direcciones de prueba.
8. Textos a deudores sin amenazas ni lenguaje intimidante; siempre "Si ya pagaste, ignorá este mensaje" (salvo en el agradecimiento).
9. WhatsApp solo a contactos con consentimiento registrado.
10. **No usar el paquete `xlsx` de npm** (versión vieja con vulnerabilidades conocidas). Leer `.xlsx` con ExcelJS y `.csv` con Papa Parse.
11. No usar `next/font/google` (necesita internet durante el build).
12. Validar con Zod toda entrada que llegue al servidor. Dependencias mínimas, mantenidas y conocidas.

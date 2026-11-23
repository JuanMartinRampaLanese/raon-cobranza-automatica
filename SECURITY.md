# Seguridad

## Reportar una vulnerabilidad

No abras un issue público con detalles explotables. Contactá a RAON por un canal privado e incluí una descripción, pasos de reproducción y el impacto estimado. Vamos a confirmar la recepción y coordinar una corrección antes de publicar información.

## Alcance actual

Esta fase no envía mensajes ni almacena datos reales. El repositorio es público: usá únicamente datos inventados, nunca subas archivos `.env`, credenciales ni información de deudores reales.

## Prácticas del proyecto

- Entradas externas validadas y errores por fila al importar.
- Motor puro, sin acceso a red, reloj o base de datos.
- Dependencias revisadas con Dependabot y análisis con CodeQL y gitleaks.
- Secretos exclusivamente por variables de entorno del servidor en las fases que los requieran.

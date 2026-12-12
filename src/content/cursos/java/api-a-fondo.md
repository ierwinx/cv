---
titulo: "La API a fondo"
icono: "🚀"
orden: 11
resumen: "Lo que una API real necesita después de lo básico: archivos (fotos e importar CSV), varios formatos de un mismo recurso (CSV y PDF), versiones, cambios parciales con PATCH, claves de idempotencia, tokens de renovación y límite de intentos."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Subir y descargar archivos en una API, con su tipo revisado por el contenido y caché con `ETag`
> - Importar datos desde un CSV con errores por fila, todo o nada
> - Responder el mismo recurso en JSON, CSV o PDF según lo que pida el cliente
> - Sacar una versión nueva de la API sin romper a los clientes que ya la usan
> - Hacer cambios parciales con `PATCH` y JSON Merge Patch
> - Reintentar un `POST` sin duplicar nada, con claves de idempotencia
> - Usar tokens de renovación con rotación y frenar a quien prueba contraseñas

La API del módulo anterior ya funciona. En este módulo le agregas lo que piden los clientes de verdad, siempre sobre el mismo proyecto, `escuela-api`.

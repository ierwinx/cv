---
titulo: "La escuela a fondo"
icono: "🏫"
orden: 12
resumen: "Lo que le falta a la aplicación del control escolar para sentirse como una de verdad: fotos de los alumnos en la ficha y en la boleta, importar y exportar datos, páginas que no recargan, avisos en tiempo real, passkeys e inicio de sesión con Google, y un sistema más rápido."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Subir fotos desde un formulario, validarlas por su contenido y servirlas con `ETag` y `304`
> - Incrustar una imagen en un PDF
> - Importar un grupo desde un CSV (todo o nada, con errores por fila) y exportar calificaciones a Excel
> - Hacer búsqueda, paginación y captura de calificaciones celda por celda con htmx, sin recargar la página
> - Mostrar avisos en tiempo real con Server-Sent Events
> - Entrar con passkeys (WebAuthn) y con una cuenta de Google (OpenID Connect), sin saltarse los permisos de la escuela
> - Encontrar y arreglar el problema de las N+1 consultas y leer un `EXPLAIN` de PostgreSQL
> - Guardar en caché con Caffeine e invalidar la caché con eventos

La aplicación de la escuela ya funciona de punta a punta. En este módulo le agregas lo que piden los usuarios de verdad, siempre sobre el mismo proyecto, `escuela`.

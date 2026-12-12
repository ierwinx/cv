---
titulo: "Bases de datos con PostgreSQL y JDBC"
icono: "🗄️"
orden: 6
resumen: "Guarda los datos de la escuela en PostgreSQL: aprende el SQL esencial en `psql` y después conéctate desde Java puro con JDBC para consultar, insertar, actualizar y borrar con sentencias preparadas, transacciones y un *pool* de conexiones. Cierra con un CRUD completo de alumnos y un DAO genérico que evita repetirlo en cada tabla."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Qué es una base de datos relacional y por qué casi toda aplicación usa una
> - Instalar PostgreSQL, crear un usuario y una base, y moverte en `psql`
> - Crear tablas con llaves primarias, foráneas y restricciones
> - Escribir SQL: `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `JOIN`, `GROUP BY`
> - Conectarte desde Java con JDBC y el *driver* de PostgreSQL
> - Consultar y convertir filas en *records*, con fechas y decimales bien tratados
> - Evitar la inyección de SQL con sentencias preparadas
> - Agrupar cambios en transacciones: todo o nada
> - Reutilizar conexiones con un *pool* (HikariCP)
> - Escribir un CRUD completo con una clase repositorio
> - Escribir un DAO genérico, con genéricos, para no repetir el CRUD en cada tabla

Los archivos del módulo anterior sirven para datos sencillos, pero se quedan cortos en cuanto el programa crece: ¿cómo buscas rápido un alumno entre cien mil?, ¿qué pasa si dos personas guardan al mismo tiempo?, ¿cómo evitas que una calificación quede apuntando a un alumno que ya no existe? Las **bases de datos** resuelven todo eso, y son el lugar donde vivirán los datos de la aplicación web que harás con Spring.

Este módulo usa **Java puro**: JDBC, la interfaz estándar de Java para hablar con bases de datos. Spring la usa por dentro, así que lo que aprendas aquí te servirá para entender qué hace Spring por ti (y para cuando algo falle).

---
titulo: "Colecciones, lambdas y streams"
icono: "📚"
orden: 3
resumen: "Listas, conjuntos y mapas que crecen solos; funciones como valores con lambdas; procesar datos en una línea con *streams* y *collectors*; `Optional` para lo que puede faltar; fechas con `java.time` y números exactos con `BigDecimal`."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Guardar datos en listas (`List`), conjuntos (`Set`) y mapas (`Map`) que crecen solos
> - Elegir la colección adecuada para cada problema
> - Escribir funciones cortas como valores con lambdas y referencias a métodos
> - Filtrar, transformar, ordenar, agrupar y resumir datos con *streams*
> - Representar un valor que puede faltar con `Optional`, sin `null`
> - Trabajar con fechas, horas y duraciones con `java.time`
> - Hacer cuentas exactas con `BigDecimal`

En el proyecto de la libreta, los arreglos de tamaño fijo te obligaban a llevar contadores a mano y a escribir un bucle para cada búsqueda. Las colecciones y los *streams* son las herramientas que usarás **todos los días** en Java: en Spring Boot, casi todo lo que llega de la base de datos es una `List`, y casi todo lo que haces con ella es un *stream*.

Los ejemplos vuelven a ser de un solo archivo con `void main()`. Recuerda que en esos archivos todas las clases de `java.util` (y de `java.time`) están disponibles sin `import`.

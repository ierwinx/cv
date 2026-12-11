---
titulo: "Consultas con JOIN y GROUP BY"
resumen: "Junta tablas con `JOIN` y `LEFT JOIN`, resume datos con `count`, `avg`, `min` y `max`, agrupa con `GROUP BY`, filtra grupos con `HAVING` y acelera búsquedas con índices."
minutos: 20
orden: 3
---

Los datos de la escuela están repartidos en dos tablas: los alumnos en una y sus calificaciones en otra. Las preguntas interesantes ("¿qué promedio tiene cada alumno?", "¿quién reprobó Historia?") necesitan las dos. Empieza con los datos de ejemplo recién cargados (`\i sql/escuela.sql`).

## JOIN: juntar tablas

`JOIN` combina cada fila de una tabla con las filas de otra que cumplan una condición:

```consola
curso_java=> SELECT a.matricula, a.nombre, c.materia, c.calificacion
curso_java-> FROM alumnos a
curso_java-> JOIN calificaciones c ON c.alumno_id = a.id
curso_java-> WHERE a.matricula = 'A-002'
curso_java-> ORDER BY c.materia;
 matricula | nombre |   materia   | calificacion
-----------+--------+-------------+--------------
 A-002     | Luis   | Español     |          7.5
 A-002     | Luis   | Historia    |          5.0
 A-002     | Luis   | Matemáticas |          6.0
(3 filas)
```

- `FROM alumnos a` le da un **alias** corto (`a`) a la tabla, para escribir `a.nombre` en lugar de `alumnos.nombre`.
- `JOIN calificaciones c ON c.alumno_id = a.id` junta cada alumno con **sus** calificaciones: las filas donde la llave foránea coincide con el `id`.
- Cada fila del resultado tiene columnas de las dos tablas.

Puedes filtrar por cualquier columna de las dos tablas. Por ejemplo, todas las calificaciones reprobatorias, con el nombre del alumno:

```consola
curso_java=> SELECT a.nombre, c.materia, c.calificacion
curso_java-> FROM alumnos a
curso_java-> JOIN calificaciones c ON c.alumno_id = a.id
curso_java-> WHERE c.calificacion < 6
curso_java-> ORDER BY a.nombre, c.materia;
 nombre |   materia   | calificacion
--------+-------------+--------------
 Beto   | Historia    |          5.5
 Beto   | Matemáticas |          5.0
 Luis   | Historia    |          5.0
(3 filas)
```

## Resumir: funciones de agregado

Las **funciones de agregado** reducen muchas filas a un valor: `count` (cuántas), `sum` (suma), `avg` (promedio), `min` y `max`.

```consola
curso_java=> SELECT count(*) AS calificaciones, round(avg(calificacion), 2) AS promedio, min(calificacion), max(calificacion)
curso_java-> FROM calificaciones;
 calificaciones | promedio | min | max
----------------+----------+-----+------
             15 |     7.70 | 5.0 | 10.0
(1 fila)
```

`AS` le pone nombre a una columna del resultado, y `round(valor, 2)` redondea a dos decimales.

## GROUP BY: un resumen por grupo

La pregunta "¿qué promedio tiene **cada** alumno?" necesita un promedio **por alumno**. Eso hace `GROUP BY`: forma grupos de filas con el mismo valor y aplica el agregado a cada grupo.

```consola
curso_java=> SELECT a.matricula, a.nombre, round(avg(c.calificacion), 2) AS promedio, count(*) AS materias
curso_java-> FROM alumnos a
curso_java-> JOIN calificaciones c ON c.alumno_id = a.id
curso_java-> GROUP BY a.id
curso_java-> ORDER BY promedio DESC;
 matricula | nombre | promedio | materias
-----------+--------+----------+----------
 A-005     | Caro   |     9.75 |        2
 A-001     | Ana    |     9.50 |        3
 A-003     | Sofía  |     8.50 |        3
 A-006     | Diego  |     7.00 |        1
 A-002     | Luis   |     6.17 |        3
 A-004     | Beto   |     5.50 |        3
(6 filas)
```

Se agrupa por `a.id` (cada alumno es un grupo) y, como `id` es la llave primaria, PostgreSQL sabe que `matricula` y `nombre` son únicos dentro del grupo y deja mostrarlos. Con otra columna, la regla es: todo lo que aparece en el `SELECT` debe estar en el `GROUP BY` o dentro de un agregado.

El promedio de cada materia, de todo el grupo:

```consola
curso_java=> SELECT materia, round(avg(calificacion), 2) AS promedio, min(calificacion), max(calificacion)
curso_java-> FROM calificaciones
curso_java-> GROUP BY materia
curso_java-> ORDER BY materia;
   materia   | promedio | min | max
-------------+----------+-----+------
 Español     |     8.20 | 6.0 |  9.5
 Historia    |     7.13 | 5.0 | 10.0
 Matemáticas |     7.67 | 5.0 | 10.0
(3 filas)
```

Y se puede agrupar por varias columnas, como cuántos alumnos hay en cada grado y grupo:

```consola
curso_java=> SELECT grado, grupo, count(*) AS alumnos FROM alumnos GROUP BY grado, grupo ORDER BY grado, grupo;
 grado | grupo | alumnos
-------+-------+---------
     3 | B     |       4
     4 | A     |       3
(2 filas)
```

Es lo mismo que hacías con `Collectors.groupingBy` en el módulo de colecciones, pero lo hace la base de datos, que puede tener millones de filas sin cargarlas en la memoria de tu programa.

## HAVING: filtrar grupos

`WHERE` filtra **filas** antes de agrupar. Para filtrar **grupos** según su resumen, se usa `HAVING`. Los alumnos con promedio reprobatorio:

```consola
curso_java=> SELECT a.nombre, round(avg(c.calificacion), 2) AS promedio
curso_java-> FROM alumnos a
curso_java-> JOIN calificaciones c ON c.alumno_id = a.id
curso_java-> GROUP BY a.id
curso_java-> HAVING avg(c.calificacion) < 6;
 nombre | promedio
--------+----------
 Beto   |     5.50
(1 fila)
```

## LEFT JOIN: incluir lo que no tiene pareja

Elena se inscribió hace poco y todavía no tiene calificaciones. Con `JOIN`, no aparece en ningún resultado, porque no tiene filas con las que juntarse. Cuando quieres **todos** los de la primera tabla, tengan o no pareja, usa `LEFT JOIN`:

```consola
curso_java=> SELECT a.matricula, a.nombre, count(c.id) AS materias
curso_java-> FROM alumnos a
curso_java-> LEFT JOIN calificaciones c ON c.alumno_id = a.id
curso_java-> GROUP BY a.id
curso_java-> ORDER BY materias, a.matricula;
 matricula | nombre | materias
-----------+--------+----------
 A-007     | Elena  |        0
 A-006     | Diego  |        1
 A-005     | Caro   |        2
 A-001     | Ana    |        3
 A-002     | Luis   |        3
 A-003     | Sofía  |        3
 A-004     | Beto   |        3
(7 filas)
```

Para los alumnos sin pareja, las columnas de `calificaciones` quedan en `NULL`. Por eso se cuenta `count(c.id)` y no `count(*)`: `count(columna)` no cuenta los `NULL`, así que Elena tiene 0. Con un `WHERE c.id IS NULL` encontrarías solo a los que no tienen calificaciones.

## Subconsultas

Una consulta puede usar el resultado de otra, entre paréntesis. Por ejemplo, los alumnos con un promedio mayor al promedio de toda la escuela:

```consola
curso_java=> SELECT a.nombre, round(avg(c.calificacion), 2) AS promedio
curso_java-> FROM alumnos a
curso_java-> JOIN calificaciones c ON c.alumno_id = a.id
curso_java-> GROUP BY a.id
curso_java-> HAVING avg(c.calificacion) > (SELECT avg(calificacion) FROM calificaciones)
curso_java-> ORDER BY promedio DESC;
 nombre | promedio
--------+----------
 Caro   |     9.75
 Ana    |     9.50
 Sofía  |     8.50
(3 filas)
```

## Índices: buscar rápido

Cuando una tabla tiene cientos de miles de filas, buscar por una columna sin ayuda obliga a la base de datos a revisarlas **todas**. Un **índice** es como el índice de un libro: una estructura ordenada que lleva directo a las filas buscadas.

PostgreSQL ya crea índices para la llave primaria y para las columnas `UNIQUE` (por eso buscar por `id` o por `matricula` es instantáneo). Para otras columnas por las que busques seguido, créalos tú:

```consola
curso_java=> CREATE INDEX calificaciones_alumno_id_idx ON calificaciones (alumno_id);
CREATE INDEX
```

Las llaves foráneas son las candidatas típicas, porque se usan en cada `JOIN`. (Aquí el índice `UNIQUE (alumno_id, materia, periodo)` ya empieza por `alumno_id` y sirve igual, pero es una buena costumbre que conviene conocer.) No indexes todo: cada índice ocupa espacio y hace un poco más lentas las escrituras.

> [!resumen] En resumen
>
> `JOIN … ON` junta filas de dos tablas por su relación; `LEFT JOIN` conserva también las filas de la primera tabla sin pareja (con `NULL`). `count`, `sum`, `avg`, `min` y `max` resumen filas; `GROUP BY` las resume por grupo y `HAVING` filtra grupos. Una subconsulta usa el resultado de otra consulta. Los índices aceleran las búsquedas por una columna.

> [!ejercicio] Practica
>
> 1. Muestra el nombre de cada alumno y su calificación de Matemáticas, ordenados de mayor a menor.
> 2. Cuenta cuántas calificaciones reprobatorias hay por materia.
> 3. Muestra el promedio de cada grado y grupo (pista: `JOIN` y `GROUP BY a.grado, a.grupo`).
> 4. Lista los alumnos sin calificaciones con `LEFT JOIN` y `WHERE c.id IS NULL`.
> 5. ¿Qué alumno tiene la calificación más alta en Español? Resuélvelo con `ORDER BY` y `LIMIT 1`.

---
titulo: "SQL esencial: tablas y datos"
resumen: "Crea las tablas de la escuela con tipos, llaves primarias y foráneas, `UNIQUE`, `NOT NULL` y `CHECK`; inserta, consulta con `WHERE` y `ORDER BY`, actualiza y borra filas; y lee los errores con los que la base de datos protege tus datos."
minutos: 24
orden: 2
---

En esta lección escribirás SQL directamente en `psql`. Conéctate a tu base:

```consola
$ psql -h localhost -U curso -d curso_java
```

## Crear tablas

Una tabla se crea con `CREATE TABLE`, el nombre y la lista de columnas con su tipo y sus reglas:

```consola
curso_java=> CREATE TABLE alumnos (
curso_java->     id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
curso_java->     matricula        varchar(10) NOT NULL UNIQUE,
curso_java->     nombre           varchar(80) NOT NULL,
curso_java->     apellidos        varchar(80) NOT NULL,
curso_java->     grado            smallint    NOT NULL CHECK (grado BETWEEN 1 AND 6),
curso_java->     grupo            char(1)     NOT NULL,
curso_java->     fecha_nacimiento date
curso_java-> );
CREATE TABLE
```

Cuando una sentencia ocupa varias líneas, `psql` muestra `curso_java->` en las siguientes, hasta que llega el `;`. Columna por columna:

- **`id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY`**: un número entero grande (`bigint`) que PostgreSQL **genera solo** (1, 2, 3…) en cada fila nueva, y que es la llave primaria. Nunca lo escribes tú.
- **`varchar(10)`**: texto de hasta 10 caracteres. **`NOT NULL`**: obligatorio. **`UNIQUE`**: no puede haber dos alumnos con la misma matrícula.
- **`smallint`**: un entero pequeño. **`CHECK (grado BETWEEN 1 AND 6)`**: una regla que cada fila debe cumplir; la base de datos rechaza un grado 9.
- **`char(1)`**: exactamente un carácter.
- **`date`**: una fecha, sin hora. Sin `NOT NULL`, puede quedar vacía.

Los tipos que más usarás:

| Tipo de PostgreSQL | Para… | En Java |
| --- | --- | --- |
| `bigint`, `integer`, `smallint` | Enteros | `long`, `int`, `short` |
| `numeric(3,1)` | Decimales exactos (3 dígitos, 1 decimal) | `BigDecimal` |
| `varchar(n)`, `text` | Texto (con límite o sin él) | `String` |
| `boolean` | Verdadero o falso | `boolean` |
| `date` | Fecha | `LocalDate` |
| `timestamptz` | Fecha y hora con zona horaria | `OffsetDateTime`, `Instant` |

Ahora las calificaciones, que apuntan a los alumnos:

```consola
curso_java=> CREATE TABLE calificaciones (
curso_java->     id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
curso_java->     alumno_id    bigint       NOT NULL REFERENCES alumnos (id) ON DELETE CASCADE,
curso_java->     materia      varchar(40)  NOT NULL,
curso_java->     periodo      smallint     NOT NULL CHECK (periodo BETWEEN 1 AND 3),
curso_java->     calificacion numeric(3,1) NOT NULL CHECK (calificacion BETWEEN 0 AND 10),
curso_java->     UNIQUE (alumno_id, materia, periodo)
curso_java-> );
CREATE TABLE
```

- **`REFERENCES alumnos (id)`** hace de `alumno_id` una **llave foránea**: solo puede tener el `id` de un alumno que exista. **`ON DELETE CASCADE`**: si se borra el alumno, se borran sus calificaciones (sin esto, la base de datos no dejaría borrar un alumno con calificaciones).
- **`numeric(3,1)`**: decimales **exactos**, como `BigDecimal`. Para calificaciones y dinero, nunca uses `real` o `double precision`, que tienen los mismos problemas de redondeo que `double`.
- **`UNIQUE (alumno_id, materia, periodo)`**: un alumno no puede tener dos calificaciones de la misma materia en el mismo periodo.

Revisa lo que creaste con `\dt` y `\d`:

```consola
curso_java=> \dt
            Listado de tablas
 Esquema |     Nombre     | Tipo  | Dueño
---------+----------------+-------+-------
 public  | alumnos        | tabla | curso
 public  | calificaciones | tabla | curso
(2 filas)

curso_java=> \d calificaciones
                                 Tabla «public.calificaciones»
   Columna    |         Tipo          | Ordenamiento | Nulable  |         Por omisión
--------------+-----------------------+--------------+----------+------------------------------
 id           | bigint                |              | not null | generated always as identity
 alumno_id    | bigint                |              | not null |
 materia      | character varying(40) |              | not null |
 periodo      | smallint              |              | not null |
 calificacion | numeric(3,1)          |              | not null |
Índices:
    "calificaciones_pkey" PRIMARY KEY, btree (id)
    "calificaciones_alumno_id_materia_periodo_key" UNIQUE CONSTRAINT, btree (alumno_id, materia, periodo)
Restricciones CHECK:
    "calificaciones_calificacion_check" CHECK (calificacion >= 0::numeric AND calificacion <= 10::numeric)
    "calificaciones_periodo_check" CHECK (periodo >= 1 AND periodo <= 3)
Restricciones de llave foránea:
    "calificaciones_alumno_id_fkey" FOREIGN KEY (alumno_id) REFERENCES alumnos(id) ON DELETE CASCADE
```

> [!nota] Nombres en SQL
>
> Por costumbre, en SQL los nombres van en minúsculas con guion bajo (`fecha_nacimiento`), y las palabras de SQL en mayúsculas (`CREATE TABLE`), aunque a PostgreSQL le da igual. Los textos van entre **comillas simples** (`'Ana'`); las comillas dobles son para nombres de tablas o columnas raros, y casi nunca las necesitarás.

## Insertar

`INSERT INTO` agrega filas. Escribe las columnas y luego los valores, en el mismo orden. El `id` no se escribe: lo genera PostgreSQL.

```consola
curso_java=> INSERT INTO alumnos (matricula, nombre, apellidos, grado, grupo, fecha_nacimiento)
curso_java-> VALUES ('A-001', 'Ana', 'Pérez López', 3, 'B', '2017-03-14');
INSERT 0 1

curso_java=> INSERT INTO alumnos (matricula, nombre, apellidos, grado, grupo) VALUES
curso_java->     ('A-002', 'Luis', 'Gómez Ruiz', 3, 'B'),
curso_java->     ('A-003', 'Sofía', 'Ruiz Castro', 3, 'B');
INSERT 0 2
```

`INSERT 0 1` significa "una fila insertada" (el `0` es un dato histórico que puedes ignorar). La segunda forma inserta varias filas de una vez. A Luis y a Sofía no les pusiste fecha de nacimiento, así que quedó vacía (`NULL`).

## Las reglas te protegen

Aquí se ve la ventaja de las restricciones. Intenta guardar datos que no tienen sentido:

```consola
curso_java=> INSERT INTO alumnos (matricula, nombre, apellidos, grado, grupo) VALUES ('A-001', 'Otra', 'Persona', 3, 'B');
ERROR:  duplicate key value violates unique constraint "alumnos_matricula_key"
DETALLE:  Key (matricula)=(A-001) already exists.

curso_java=> INSERT INTO alumnos (matricula, nombre, apellidos, grado, grupo) VALUES ('A-008', 'Iván', 'Soto', 9, 'B');
ERROR:  new row for relation "alumnos" violates check constraint "alumnos_grado_check"
DETALLE:  Failing row contains (5, A-008, Iván, Soto, 9, B, null).

curso_java=> INSERT INTO alumnos (matricula, nombre, grado, grupo) VALUES ('A-009', 'Iván', 3, 'B');
ERROR:  null value in column "apellidos" of relation "alumnos" violates not-null constraint
DETALLE:  Failing row contains (6, A-009, Iván, null, 3, B, null).

curso_java=> INSERT INTO calificaciones (alumno_id, materia, periodo, calificacion) VALUES (99, 'Inglés', 1, 8);
ERROR:  insert or update on table "calificaciones" violates foreign key constraint "calificaciones_alumno_id_fkey"
DETALLE:  Key (alumno_id)=(99) is not present in table "alumnos".
```

Cada error dice qué regla se violó y con qué datos: la matrícula repetida (`UNIQUE`), el grado 9 (`CHECK`), los apellidos que faltan (`NOT NULL`) y el alumno 99 que no existe (la llave foránea). Ninguna de esas filas se guardó. Aunque tu programa tenga un error, la base de datos no deja que se guarden datos inválidos: es la última línea de defensa.

## Cargar los datos de ejemplo

Escribir todo a mano es lento. Las sentencias se pueden guardar en un archivo `.sql` y ejecutarlo de una vez. Crea una carpeta para el proyecto del módulo (por ejemplo, `jdbc`) y dentro una carpeta `sql` con el archivo `escuela.sql`, que tiene el esquema completo y datos de ejemplo:

```sql title="sql/escuela.sql" en="m6/jdbc"
-- Esquema y datos de ejemplo del módulo de bases de datos.
-- Se puede ejecutar las veces que quieras: borra las tablas y las vuelve a crear.

DROP TABLE IF EXISTS calificaciones;
DROP TABLE IF EXISTS alumnos;

CREATE TABLE alumnos (
    id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula        varchar(10) NOT NULL UNIQUE,
    nombre           varchar(80) NOT NULL,
    apellidos        varchar(80) NOT NULL,
    grado            smallint    NOT NULL CHECK (grado BETWEEN 1 AND 6),
    grupo            char(1)     NOT NULL,
    fecha_nacimiento date
);

CREATE TABLE calificaciones (
    id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alumno_id    bigint       NOT NULL REFERENCES alumnos (id) ON DELETE CASCADE,
    materia      varchar(40)  NOT NULL,
    periodo      smallint     NOT NULL CHECK (periodo BETWEEN 1 AND 3),
    calificacion numeric(3,1) NOT NULL CHECK (calificacion BETWEEN 0 AND 10),
    UNIQUE (alumno_id, materia, periodo)
);

INSERT INTO alumnos (matricula, nombre, apellidos, grado, grupo, fecha_nacimiento) VALUES
    ('A-001', 'Ana',   'Pérez López',   3, 'B', '2017-03-14'),
    ('A-002', 'Luis',  'Gómez Ruiz',    3, 'B', '2017-07-02'),
    ('A-003', 'Sofía', 'Ruiz Castro',   3, 'B', '2016-11-23'),
    ('A-004', 'Beto',  'Díaz Morales',  3, 'B', NULL),
    ('A-005', 'Caro',  'Méndez Silva',  4, 'A', '2016-01-30'),
    ('A-006', 'Diego', 'Torres Vega',   4, 'A', '2015-09-09'),
    ('A-007', 'Elena', 'Cruz Rangel',   4, 'A', '2015-05-20');

INSERT INTO calificaciones (alumno_id, materia, periodo, calificacion) VALUES
    (1, 'Matemáticas', 1, 9.5), (1, 'Español', 1, 9.0), (1, 'Historia', 1, 10.0),
    (2, 'Matemáticas', 1, 6.0), (2, 'Español', 1, 7.5), (2, 'Historia', 1, 5.0),
    (3, 'Matemáticas', 1, 8.5), (3, 'Español', 1, 9.0), (3, 'Historia', 1, 8.0),
    (4, 'Matemáticas', 1, 5.0), (4, 'Español', 1, 6.0), (4, 'Historia', 1, 5.5),
    (5, 'Matemáticas', 1, 10.0), (5, 'Español', 1, 9.5),
    (6, 'Matemáticas', 1, 7.0);
```

Desde la carpeta del proyecto, ejecútalo en `psql` con `\i` (o desde la terminal con `psql -h localhost -U curso -d curso_java -f sql/escuela.sql`):

```consola
curso_java=> \i sql/escuela.sql
DROP TABLE
DROP TABLE
CREATE TABLE
CREATE TABLE
INSERT 0 7
INSERT 0 15
```

Las dos primeras líneas del archivo borran las tablas si existen (`DROP TABLE IF EXISTS`), así que puedes ejecutarlo cuantas veces quieras para volver a empezar con los mismos datos. Las calificaciones se borran primero porque dependen de los alumnos. Lo usarás en todo el módulo.

> [!aviso] `DROP TABLE` borra para siempre
>
> `DROP TABLE` elimina la tabla con todos sus datos, sin papelera ni confirmación. En tu base de práctica está bien; en una base con datos reales, nunca.

## Consultar

`SELECT` lee datos. `*` significa "todas las columnas":

```consola
curso_java=> SELECT * FROM alumnos;
 id | matricula | nombre |  apellidos   | grado | grupo | fecha_nacimiento
----+-----------+--------+--------------+-------+-------+------------------
  1 | A-001     | Ana    | Pérez López  |     3 | B     | 2017-03-14
  2 | A-002     | Luis   | Gómez Ruiz   |     3 | B     | 2017-07-02
  3 | A-003     | Sofía  | Ruiz Castro  |     3 | B     | 2016-11-23
  4 | A-004     | Beto   | Díaz Morales |     3 | B     |
  5 | A-005     | Caro   | Méndez Silva |     4 | A     | 2016-01-30
  6 | A-006     | Diego  | Torres Vega  |     4 | A     | 2015-09-09
  7 | A-007     | Elena  | Cruz Rangel  |     4 | A     | 2015-05-20
(7 filas)
```

Casi siempre pedirás solo algunas columnas, con condiciones (`WHERE`) y en un orden (`ORDER BY`):

```consola
curso_java=> SELECT matricula, nombre, apellidos FROM alumnos WHERE grado = 3 ORDER BY apellidos;
 matricula | nombre |  apellidos
-----------+--------+--------------
 A-004     | Beto   | Díaz Morales
 A-002     | Luis   | Gómez Ruiz
 A-001     | Ana    | Pérez López
 A-003     | Sofía  | Ruiz Castro
(4 filas)

curso_java=> SELECT nombre, fecha_nacimiento FROM alumnos WHERE fecha_nacimiento >= '2017-01-01' ORDER BY fecha_nacimiento DESC;
 nombre | fecha_nacimiento
--------+------------------
 Luis   | 2017-07-02
 Ana    | 2017-03-14
(2 filas)
```

- En `WHERE` se usan `=`, `<>` (distinto), `<`, `>`, `<=`, `>=`, y se combinan con `AND`, `OR` y `NOT`.
- `ORDER BY columna` ordena de menor a mayor; con `DESC`, de mayor a menor.
- Las fechas se escriben como texto en formato `'AAAA-MM-DD'`.

Algunas condiciones especiales:

```consola
curso_java=> SELECT nombre, apellidos FROM alumnos WHERE fecha_nacimiento IS NULL;
 nombre |  apellidos
--------+--------------
 Beto   | Díaz Morales
(1 fila)

curso_java=> SELECT nombre, apellidos FROM alumnos WHERE apellidos ILIKE '%ruiz%';
 nombre |  apellidos
--------+-------------
 Luis   | Gómez Ruiz
 Sofía  | Ruiz Castro
(2 filas)

curso_java=> SELECT matricula, nombre FROM alumnos WHERE matricula IN ('A-001', 'A-005', 'A-100');
 matricula | nombre
-----------+--------
 A-001     | Ana
 A-005     | Caro
(2 filas)

curso_java=> SELECT count(*) FROM alumnos WHERE grado = 4;
 count
-------
     3
(1 fila)
```

- **`IS NULL`** busca valores vacíos. Ojo: `fecha_nacimiento = NULL` **no** funciona; `NULL` significa "desconocido" y nunca es igual a nada, ni a sí mismo.
- **`LIKE`** busca por patrón: `%` es "cualquier texto". `ILIKE` es lo mismo sin distinguir mayúsculas.
- **`IN (…)`** compara con una lista.
- **`count(*)`** cuenta filas.

Para pocas filas, `LIMIT 5` se queda con las primeras cinco (útil con `ORDER BY` para "los cinco mejores").

## Actualizar

`UPDATE` cambia valores de filas existentes. El `WHERE` elige cuáles:

```consola
curso_java=> UPDATE alumnos SET grupo = 'C' WHERE matricula = 'A-004';
UPDATE 1

curso_java=> UPDATE alumnos SET grado = grado + 1 WHERE grado = 4;
UPDATE 3

curso_java=> SELECT matricula, nombre, grado, grupo FROM alumnos WHERE matricula IN ('A-004', 'A-005', 'A-006') ORDER BY matricula;
 matricula | nombre | grado | grupo
-----------+--------+-------+-------
 A-004     | Beto   |     3 | C
 A-005     | Caro   |     5 | A
 A-006     | Diego  |     5 | A
(3 filas)
```

`UPDATE 1` dice cuántas filas cambiaron. La segunda sentencia pasó a quinto a todos los de cuarto, usando el valor actual (`grado + 1`).

## Borrar

`DELETE FROM` elimina filas:

```consola
curso_java=> DELETE FROM alumnos WHERE matricula = 'A-007';
DELETE 1

curso_java=> DELETE FROM alumnos WHERE matricula = 'A-100';
DELETE 0
```

`DELETE 0`: no había ninguna fila con esa matrícula, y no es un error.

> [!error] El `WHERE` que olvidaste
>
> `UPDATE alumnos SET grupo = 'C';` y `DELETE FROM alumnos;` **sin `WHERE`** cambian o borran **todas** las filas de la tabla, sin preguntar. Es uno de los errores más famosos (y caros) de la programación. Antes de un `UPDATE` o un `DELETE`, escribe primero el `SELECT` con el mismo `WHERE` y revisa qué filas saldrían.

Termina volviendo a cargar los datos de ejemplo con `\i sql/escuela.sql`, para que la siguiente lección empiece desde el mismo punto.

> [!resumen] En resumen
>
> `CREATE TABLE` define columnas con tipo y reglas: `PRIMARY KEY`, `GENERATED ALWAYS AS IDENTITY`, `NOT NULL`, `UNIQUE`, `CHECK` y `REFERENCES` (llave foránea). `INSERT INTO … VALUES` agrega filas; `SELECT … FROM … WHERE … ORDER BY` las consulta; `UPDATE … SET … WHERE` las cambia y `DELETE FROM … WHERE` las borra. La base de datos rechaza lo que viola sus reglas. Un archivo `.sql` se ejecuta con `\i`.

> [!ejercicio] Practica
>
> 1. Carga `escuela.sql` y consulta los alumnos de cuarto grado ordenados por nombre.
> 2. Inserta un alumno con tus datos, y luego intenta insertar otro con la misma matrícula.
> 3. Escribe la consulta de las calificaciones menores a 6 (solo de la tabla `calificaciones`).
> 4. Cambia la fecha de nacimiento de Beto a `'2016-12-01'` y comprueba el cambio.
> 5. Intenta insertar una calificación de 10.5 y otra del periodo 4. Lee los errores.

---
titulo: "Consultar: de filas a objetos"
resumen: "Ejecuta un `SELECT` con `Statement`, recorre el `ResultSet` con `next()`, lee cada columna con su tipo (`getLong`, `getString`, `getObject(…, LocalDate.class)`, `getBigDecimal`), maneja los `NULL` y convierte cada fila en un *record*."
minutos: 18
orden: 5
---

Ya tienes una conexión. Ahora a pedir datos. El recorrido siempre es el mismo: con la conexión creas una **sentencia**, la ejecutas, y recibes un **`ResultSet`**: un cursor que recorre las filas del resultado, una por una.

Antes de empezar, carga los datos de ejemplo para que tus resultados coincidan con los de la lección:

```consola
$ psql -h localhost -U curso -d curso_java -f sql/escuela.sql
```

## Una fila, un *record*

Lo primero es decidir cómo se ve un alumno en Java. Un *record* con un campo por columna:

```java title="app/src/main/java/com/tunombre/escuela/Alumno.java" en="m6/jdbc"
package com.tunombre.escuela;

import java.time.LocalDate;

public record Alumno(long id, String matricula, String nombre, String apellidos, int grado, String grupo,
                     LocalDate fechaNacimiento) {

    public String nombreCompleto() {
        return nombre + " " + apellidos;
    }
}
```

Los nombres siguen las costumbres de cada lado: en SQL `fecha_nacimiento`, en Java `fechaNacimiento`. El *record* agrega un método útil, `nombreCompleto()`.

## Listar alumnos

```java title="app/src/main/java/com/tunombre/escuela/ListarAlumnos.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

public class ListarAlumnos {
    public static void main(String[] args) throws SQLException {
        String sql = "SELECT id, matricula, nombre, apellidos, grado, grupo, fecha_nacimiento FROM alumnos ORDER BY matricula";
        List<Alumno> alumnos = new ArrayList<>();

        try (Connection conexion = BaseDeDatos.conectar();
             Statement sentencia = conexion.createStatement();
             ResultSet filas = sentencia.executeQuery(sql)) {

            while (filas.next()) {
                alumnos.add(new Alumno(
                        filas.getLong("id"),
                        filas.getString("matricula"),
                        filas.getString("nombre"),
                        filas.getString("apellidos"),
                        filas.getInt("grado"),
                        filas.getString("grupo"),
                        filas.getObject("fecha_nacimiento", LocalDate.class)));
            }
        }

        for (Alumno a : alumnos) {
            String nacimiento = a.fechaNacimiento() == null ? "sin fecha" : a.fechaNacimiento().toString();
            System.out.printf("%s %-20s %d.º %s  %s%n", a.matricula(), a.nombreCompleto(), a.grado(), a.grupo(), nacimiento);
        }
        System.out.println(alumnos.size() + " alumnos");
    }
}
```

```consola
$ ./gradlew run -q -Pclase=ListarAlumnos
```

```salida
A-001 Ana Pérez López      3.º B  2017-03-14
A-002 Luis Gómez Ruiz      3.º B  2017-07-02
A-003 Sofía Ruiz Castro    3.º B  2016-11-23
A-004 Beto Díaz Morales    3.º B  sin fecha
A-005 Caro Méndez Silva    4.º A  2016-01-30
A-006 Diego Torres Vega    4.º A  2015-09-09
A-007 Elena Cruz Rangel    4.º A  2015-05-20
7 alumnos
```

Paso a paso:

1. **`conexion.createStatement()`** crea una sentencia: el objeto que lleva SQL al servidor.
2. **`sentencia.executeQuery(sql)`** ejecuta el `SELECT` y devuelve el `ResultSet`.
3. **`filas.next()`** avanza a la siguiente fila y devuelve `false` cuando ya no hay más. Al principio, el cursor está **antes** de la primera fila, así que el primer `next()` lleva a la primera. Por eso el `while (filas.next())`.
4. En cada fila, **`getLong("id")`**, **`getString("matricula")`**, **`getInt("grado")`**… leen el valor de una columna por su nombre, ya convertido al tipo de Java.

Los tres objetos (conexión, sentencia y resultado) se abren en el mismo `try`-con-recursos y se cierran en orden inverso al salir. Todos ocupan recursos, en tu programa y en el servidor.

> [!nota] Pide las columnas por nombre
>
> El SQL nombra las columnas (`SELECT id, matricula, …`) en lugar de usar `SELECT *`. Así el programa no se rompe si alguien agrega una columna a la tabla, y queda claro qué datos usa. Las columnas también se pueden leer por **posición** (`getString(2)`, empezando en 1), pero por nombre es más legible.

## Tipos de SQL a Java

| Columna de PostgreSQL | Método del `ResultSet` | Tipo de Java |
| --- | --- | --- |
| `bigint` | `getLong` | `long` |
| `integer`, `smallint` | `getInt` | `int` |
| `varchar`, `text`, `char` | `getString` | `String` |
| `numeric` | `getBigDecimal` | `BigDecimal` |
| `boolean` | `getBoolean` | `boolean` |
| `date` | `getObject(columna, LocalDate.class)` | `LocalDate` |
| `timestamptz` | `getObject(columna, OffsetDateTime.class)` | `OffsetDateTime` |

Las fechas se leen con `getObject` y la clase de `java.time` que quieres: el *driver* hace la conversión. (Hay métodos viejos, `getDate` y `getTimestamp`, que devuelven `java.sql.Date`; en código nuevo, usa `java.time`.)

### Cuidado con los `NULL`

Una columna puede estar vacía (`NULL`), como la fecha de nacimiento de Beto. Con objetos (`getString`, `getObject`, `getBigDecimal`) llega como `null` de Java, y el programa lo revisa antes de usarlo: por eso imprime "sin fecha".

Pero los tipos **primitivos** no pueden ser `null`: si una columna `integer` está vacía, `getInt` devuelve **0**, que no es lo mismo que "sin dato". Cuando una columna numérica admite `NULL`, léela como objeto (`getObject("columna", Integer.class)`) o pregunta después con `filas.wasNull()`.

## Consultas con cálculos

El SQL puede ser tan complejo como necesites; Java solo recibe el resultado. El promedio de cada alumno, con `LEFT JOIN` para incluir a los que no tienen calificaciones:

```java title="app/src/main/java/com/tunombre/escuela/Promedios.java" en="m6/jdbc" ejecuta
package com.tunombre.escuela;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

public class Promedios {
    public static void main(String[] args) throws SQLException {
        String sql = """
                SELECT a.matricula, a.nombre, round(avg(c.calificacion), 2) AS promedio, count(c.id) AS materias
                FROM alumnos a
                LEFT JOIN calificaciones c ON c.alumno_id = a.id
                GROUP BY a.id
                ORDER BY promedio DESC NULLS LAST, a.matricula
                """;

        try (Connection conexion = BaseDeDatos.conectar();
             Statement sentencia = conexion.createStatement();
             ResultSet filas = sentencia.executeQuery(sql)) {

            while (filas.next()) {
                BigDecimal promedio = filas.getBigDecimal("promedio");
                int materias = filas.getInt("materias");
                String texto = promedio == null
                        ? "sin calificaciones"
                        : "%s en %d %s".formatted(promedio, materias, materias == 1 ? "materia" : "materias");
                System.out.printf("%s %-6s %s%n", filas.getString("matricula"), filas.getString("nombre"), texto);
            }
        }
    }
}
```

```salida
A-005 Caro   9.75 en 2 materias
A-001 Ana    9.50 en 3 materias
A-003 Sofía  8.50 en 3 materias
A-006 Diego  7.00 en 1 materia
A-002 Luis   6.17 en 3 materias
A-004 Beto   5.50 en 3 materias
A-007 Elena  sin calificaciones
```

- El SQL va en un **bloque de texto** (`"""`): se lee como en `psql`, sin `+` ni `\n`.
- `NULLS LAST` manda al final a quien no tiene promedio.
- `round(avg(…), 2)` devuelve un `numeric`, que se lee como **`BigDecimal`**: el valor exacto, sin los errores de redondeo de `double`. Para Elena, que no tiene calificaciones, `avg` es `NULL` y `getBigDecimal` devuelve `null`.

> [!consejo] Que la base de datos haga las cuentas
>
> Podrías traer todas las calificaciones a Java y promediarlas con *streams*. Pero si son un millón, viajarían un millón de filas por la red. Con `GROUP BY`, la base de datos hace el cálculo donde están los datos y solo te manda el resultado. Pide siempre lo que de verdad vas a usar.

> [!resumen] En resumen
>
> `createStatement()` y `executeQuery(sql)` devuelven un `ResultSet`; `while (filas.next())` recorre las filas, y `getLong`, `getString`, `getInt`, `getBigDecimal` y `getObject(…, LocalDate.class)` leen cada columna por nombre. Cada fila se convierte en un *record*. Los `NULL` llegan como `null` en los objetos, pero como 0 en los primitivos. Conexión, sentencia y resultado van juntos en el `try`-con-recursos.

> [!ejercicio] Practica
>
> 1. Escribe `ListarCalificaciones`, que muestre matrícula, nombre, materia y calificación de todas las calificaciones (con `JOIN`), ordenadas por alumno y materia.
> 2. Haz que `ListarAlumnos` muestre también la edad de cada alumno (pista: `Period.between(fechaNacimiento, LocalDate.now()).getYears()`).
> 3. Escribe un programa que muestre cuántos alumnos hay por grado y grupo.
> 4. ¿Qué pasa si escribes mal el nombre de una columna en `getString("nombres")`? Pruébalo y lee el error.

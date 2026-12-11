---
titulo: "Sentencias preparadas e inyección de SQL"
resumen: "Ve en vivo cómo un SQL armado con `+` deja que alguien lea toda la tabla (inyección de SQL) y evítalo con `PreparedStatement` y parámetros `?`. Inserta con `RETURNING id`, actualiza y borra con `executeUpdate` y reconoce errores por su `SQLState`."
minutos: 22
orden: 6
---

Hasta ahora, el SQL de tus programas era fijo. Pero casi siempre una parte viene **de fuera**: lo que alguien escribió en un buscador, la matrícula de un formulario. La tentación es pegarlo al SQL con `+`. Esta lección te muestra por qué **nunca** debes hacerlo.

## Una búsqueda insegura

Este programa pide un nombre y busca a los alumnos que se llamen así, pegando lo que se escribió en el SQL:

```java title="app/src/main/java/com/tunombre/escuela/BuscarInseguro.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela;

import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;

/** ⚠️ Ejemplo de lo que NO se debe hacer: arma el SQL pegando lo que escribió el usuario. */
public class BuscarInseguro {
    public static void main(String[] args) throws SQLException {
        System.out.print("Nombre a buscar: ");
        String buscado = IO.readln();
        String sql = "SELECT matricula, nombre, apellidos FROM alumnos WHERE nombre = '" + buscado + "'";
        System.out.println("SQL: " + sql);

        try (Connection conexion = BaseDeDatos.conectar();
             Statement sentencia = conexion.createStatement();
             ResultSet filas = sentencia.executeQuery(sql)) {
            while (filas.next()) {
                System.out.println(filas.getString("matricula") + " " + filas.getString("nombre") + " " + filas.getString("apellidos"));
            }
        }
    }
}
```

```consola
$ ./gradlew run -q -Pclase=BuscarInseguro
```

<!-- entrada: Ana -->
```salida
Nombre a buscar: Ana
SQL: SELECT matricula, nombre, apellidos FROM alumnos WHERE nombre = 'Ana'
A-001 Ana Pérez López
```

Funciona. Ahora imagina que, en lugar de un nombre, alguien escribe esto: `x' OR '1'='1`

```consola
$ ./gradlew run -q -Pclase=BuscarInseguro
Nombre a buscar: x' OR '1'='1
SQL: SELECT matricula, nombre, apellidos FROM alumnos WHERE nombre = 'x' OR '1'='1'
A-001 Ana Pérez López
A-002 Luis Gómez Ruiz
A-003 Sofía Ruiz Castro
A-004 Beto Díaz Morales
A-005 Caro Méndez Silva
A-006 Diego Torres Vega
A-007 Elena Cruz Rangel
```

¡Salieron **todos** los alumnos! Mira el SQL que se armó: la comilla del texto escrito **cerró** el texto del SQL, y lo que venía después se convirtió en código: `OR '1'='1'`, una condición que siempre se cumple. A esto se le llama **inyección de SQL** (*SQL injection*): datos que se cuelan como instrucciones.

Aquí solo se vieron nombres, pero con la misma técnica un atacante puede leer contraseñas de otra tabla, saltarse un inicio de sesión (`' OR '1'='1` en el campo de contraseña) o, según la base y el *driver*, modificar o borrar datos. Es una de las vulnerabilidades más comunes y dañinas de la web, y lleva décadas en la lista de los peores errores de seguridad.

## La solución: `PreparedStatement`

Una **sentencia preparada** separa el SQL de los datos. El SQL lleva signos `?` donde irán los valores, y los valores se mandan **aparte**:

```java title="app/src/main/java/com/tunombre/escuela/BuscarSeguro.java" en="m6/jdbc" ejecuta
package com.tunombre.escuela;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;

public class BuscarSeguro {
    public static void main(String[] args) throws SQLException {
        System.out.print("Nombre a buscar: ");
        String buscado = IO.readln();
        String sql = "SELECT matricula, nombre, apellidos FROM alumnos WHERE nombre = ?";

        try (Connection conexion = BaseDeDatos.conectar();
             PreparedStatement sentencia = conexion.prepareStatement(sql)) {
            sentencia.setString(1, buscado);
            try (ResultSet filas = sentencia.executeQuery()) {
                int encontrados = 0;
                while (filas.next()) {
                    encontrados++;
                    System.out.println(filas.getString("matricula") + " " + filas.getString("nombre") + " " + filas.getString("apellidos"));
                }
                System.out.println(encontrados + " encontrados con el nombre «" + buscado + "»");
            }
        }
    }
}
```

<!-- entrada: Ana -->
```salida
Nombre a buscar: Ana
A-001 Ana Pérez López
1 encontrados con el nombre «Ana»
```

Y con el intento de ataque:

```consola
$ ./gradlew run -q -Pclase=BuscarSeguro
Nombre a buscar: x' OR '1'='1
0 encontrados con el nombre «x' OR '1'='1»
```

Busca literalmente a alguien que se llame `x' OR '1'='1`, y no hay nadie. Lo que escribió el usuario nunca llega a mezclarse con el SQL: viaja como un dato, con sus comillas y todo.

- **`conexion.prepareStatement(sql)`** prepara el SQL con sus `?`.
- **`setString(1, valor)`** pone el valor del **primer** `?` (se cuentan desde 1). Hay uno para cada tipo: `setInt`, `setLong`, `setBigDecimal`, `setBoolean`, y `setObject` para fechas de `java.time` o para `null`.
- **`executeQuery()`**, ya sin argumentos, ejecuta.

> [!error] La regla, sin excepciones
>
> **Todo** dato que venga de fuera de tu código (teclado, formularios, archivos, otras APIs) va como parámetro `?` de un `PreparedStatement`. Nunca con `+`, nunca con `formatted`, aunque "solo sea un número" o "ya lo validé". Los `?` solo sirven para **valores**: si necesitas variar el nombre de una columna (por ejemplo, para ordenar), elígelo de una lista fija en tu código, nunca del texto que llegó.

Desde ahora, usa `PreparedStatement` siempre, también cuando el SQL no lleva parámetros: es igual de fácil y te acostumbra a la forma segura.

## Insertar

`INSERT`, `UPDATE` y `DELETE` también van con parámetros. Al insertar, normalmente quieres saber el `id` que generó la base de datos; PostgreSQL lo devuelve con **`RETURNING`**, como si fuera un `SELECT`:

```java title="app/src/main/java/com/tunombre/escuela/InsertarAlumno.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;

public class InsertarAlumno {
    private static final String SQL = """
            INSERT INTO alumnos (matricula, nombre, apellidos, grado, grupo, fecha_nacimiento)
            VALUES (?, ?, ?, ?, ?, ?)
            RETURNING id
            """;

    public static void main(String[] args) throws SQLException {
        try (Connection conexion = BaseDeDatos.conectar()) {
            long id = insertar(conexion, "A-008", "Iván", "Soto Luna", 3, "B", LocalDate.of(2017, 5, 4));
            System.out.println("Alumno guardado con id " + id);

            try {
                insertar(conexion, "A-008", "Otra", "Persona", 3, "B", null);
            } catch (SQLException e) {
                if ("23505".equals(e.getSQLState())) {
                    System.out.println("No se guardó: la matrícula A-008 ya existe");
                } else {
                    throw e;
                }
            }
        }
    }

    static long insertar(Connection conexion, String matricula, String nombre, String apellidos, int grado,
                         String grupo, LocalDate nacimiento) throws SQLException {
        try (PreparedStatement sentencia = conexion.prepareStatement(SQL)) {
            sentencia.setString(1, matricula);
            sentencia.setString(2, nombre);
            sentencia.setString(3, apellidos);
            sentencia.setInt(4, grado);
            sentencia.setString(5, grupo);
            sentencia.setObject(6, nacimiento);
            try (ResultSet filas = sentencia.executeQuery()) {
                filas.next();
                return filas.getLong("id");
            }
        }
    }
}
```

```salida
Alumno guardado con id 8
No se guardó: la matrícula A-008 ya existe
```

- `RETURNING id` hace que el `INSERT` devuelva una fila con el `id` nuevo, así que se ejecuta con `executeQuery()` y se lee del `ResultSet`.
- `setObject(6, nacimiento)` manda un `LocalDate`, o `NULL` si es `null`.
- El método `insertar` recibe la conexión como parámetro: el que abre la conexión (aquí, `main`) es el que la cierra.

### Errores por su código

El segundo intento viola la regla `UNIQUE` de la matrícula. La `SQLException` trae un **`SQLState`**: un código estándar de cinco caracteres que dice qué tipo de error fue, sin depender del texto del mensaje (que cambia con el idioma). Los más útiles:

| `SQLState` | Significa |
| --- | --- |
| `23505` | Valor repetido en una columna `UNIQUE` o llave primaria |
| `23503` | Llave foránea: apunta a algo que no existe (o se borra algo referido) |
| `23502` | Falta un valor obligatorio (`NOT NULL`) |
| `23514` | No se cumple un `CHECK` |

Así el programa responde con un mensaje claro ("la matrícula ya existe") en lugar de mostrar el error técnico.

> [!nota] `getGeneratedKeys`
>
> `RETURNING` es de PostgreSQL. La forma estándar de JDBC, que funciona con cualquier base, es `conexion.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS)`, `executeUpdate()` y luego `sentencia.getGeneratedKeys()`, que devuelve un `ResultSet` con las llaves generadas. Verás las dos.

## Actualizar y borrar

`UPDATE` y `DELETE` no devuelven filas: se ejecutan con **`executeUpdate()`**, que devuelve **cuántas filas cambiaron**.

```java title="app/src/main/java/com/tunombre/escuela/ActualizarYBorrar.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.SQLException;

public class ActualizarYBorrar {
    public static void main(String[] args) throws SQLException {
        try (Connection conexion = BaseDeDatos.conectar()) {

            String corregir = """
                    UPDATE calificaciones SET calificacion = ?
                    WHERE alumno_id = (SELECT id FROM alumnos WHERE matricula = ?) AND materia = ? AND periodo = ?
                    """;
            try (PreparedStatement sentencia = conexion.prepareStatement(corregir)) {
                sentencia.setBigDecimal(1, new BigDecimal("6.5"));
                sentencia.setString(2, "A-004");
                sentencia.setString(3, "Historia");
                sentencia.setInt(4, 1);
                int cambiadas = sentencia.executeUpdate();
                System.out.println("Calificaciones corregidas: " + cambiadas);
            }

            try (PreparedStatement sentencia = conexion.prepareStatement("DELETE FROM alumnos WHERE matricula = ?")) {
                for (String matricula : new String[] {"A-007", "A-100"}) {
                    sentencia.setString(1, matricula);
                    int borradas = sentencia.executeUpdate();
                    System.out.println(matricula + ": " + (borradas == 1 ? "borrado" : "no existe"));
                }
            }
        }
    }
}
```

```salida
Calificaciones corregidas: 1
A-007: borrado
A-100: no existe
```

- La corrección usa una **subconsulta** para encontrar el `id` del alumno a partir de su matrícula.
- `setBigDecimal` manda la calificación exacta. Crea los `BigDecimal` desde **texto** (`new BigDecimal("6.5")`), como viste en su lección.
- Una misma sentencia preparada se puede ejecutar varias veces con valores distintos: se cambian los parámetros y se vuelve a ejecutar.
- Si `executeUpdate()` devuelve 0, no había ninguna fila que cumpliera el `WHERE`. No es un error: tu programa decide qué decir.

> [!resumen] En resumen
>
> Pegar datos al SQL con `+` permite la inyección de SQL. `PreparedStatement` con parámetros `?` y `setString`, `setInt`, `setBigDecimal`, `setObject`… manda los datos aparte y la evita: úsalo siempre. `executeQuery()` es para lo que devuelve filas (incluido `INSERT … RETURNING`) y `executeUpdate()` para `INSERT`, `UPDATE` y `DELETE`, y devuelve cuántas filas cambiaron. `getSQLState()` identifica el tipo de error.

> [!ejercicio] Practica
>
> 1. Escribe `x' OR nombre LIKE '%a%` en `BuscarInseguro` y explica qué SQL se armó.
> 2. Escribe `AgregarCalificacion`, que reciba matrícula, materia, periodo y calificación como argumentos e inserte la calificación. Muestra un mensaje claro si la matrícula no existe (pista: revisa cuántas filas insertó un `INSERT … SELECT … WHERE matricula = ?`) y si ya había una calificación de esa materia y periodo (`23505`).
> 3. Escribe un programa que suba medio punto, sin pasar de 10, todas las calificaciones de Historia (pista: `LEAST(calificacion + 0.5, 10)`). ¿Cuántas filas cambiaron?
> 4. Cambia `InsertarAlumno` para usar `RETURN_GENERATED_KEYS` y `getGeneratedKeys()` en lugar de `RETURNING`.

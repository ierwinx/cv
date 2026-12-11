---
titulo: "Proyecto: CRUD de alumnos con Java puro"
resumen: "Un programa completo de altas, bajas, cambios y consultas de alumnos contra PostgreSQL: una clase repositorio con todo el SQL, una excepción propia para los errores de datos, un *pool* de HikariCP y un menú de consola que valida lo que se escribe."
minutos: 30
orden: 9
---

**CRUD** son las iniciales de las cuatro operaciones básicas sobre datos: *Create* (crear), *Read* (leer), *Update* (actualizar) y *Delete* (borrar). Casi toda aplicación de negocio es, en el fondo, un montón de CRUD bien hechos. Vas a escribir el de los alumnos, con Java puro y JDBC, organizado como se organizan las aplicaciones reales.

## La organización

```texto
app/src/main/java/com/tunombre/escuela/
├── Alumno.java                 ← el record (de la lección de consultas)
└── crud/
    ├── AlumnoRepositorio.java  ← TODO el SQL de los alumnos
    ├── DatosException.java     ← error al hablar con la base
    └── CrudAlumnos.java        ← el menú: preguntar, validar, mostrar
```

La idea central es **separar responsabilidades**:

- El **repositorio** sabe de SQL y de JDBC, y de nada más. Sus métodos reciben y devuelven objetos de Java (`Alumno`, `Optional<Alumno>`, `boolean`), nunca un `ResultSet`.
- El **menú** sabe de preguntar y mostrar, y no tiene ni una línea de SQL.

Si mañana cambias el menú de consola por una página web (lo harás con Spring), el repositorio no cambia. Y si cambias de base de datos, el menú no se entera.

## La excepción de datos

```java title="app/src/main/java/com/tunombre/escuela/crud/DatosException.java" en="m6/jdbc"
package com.tunombre.escuela.crud;

/** Un error al hablar con la base de datos, sin la excepción verificada SQLException. */
public class DatosException extends RuntimeException {
    public DatosException(String mensaje, Throwable causa) {
        super(mensaje, causa);
    }
}
```

`SQLException` es una excepción **verificada**: cada método que la deja pasar tiene que declararla con `throws`, y eso contagia a todo el programa. El repositorio la atrapa y la envuelve en `DatosException`, que hereda de `RuntimeException` (no verificada), con un mensaje en español y la original como **causa** (para no perder el detalle técnico). Spring hace lo mismo: convierte las `SQLException` en su propia familia de excepciones no verificadas, `DataAccessException`.

## El repositorio

```java title="app/src/main/java/com/tunombre/escuela/crud/AlumnoRepositorio.java" en="m6/jdbc"
package com.tunombre.escuela.crud;

import com.tunombre.escuela.Alumno;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import javax.sql.DataSource;

/** Todo el SQL de la tabla alumnos vive aquí. El resto del programa solo ve objetos Alumno. */
public class AlumnoRepositorio {
    private static final String COLUMNAS = "id, matricula, nombre, apellidos, grado, grupo, fecha_nacimiento";

    private final DataSource fuente;

    public AlumnoRepositorio(DataSource fuente) {
        this.fuente = fuente;
    }

    public List<Alumno> listar() {
        String sql = "SELECT " + COLUMNAS + " FROM alumnos ORDER BY grado, grupo, apellidos";
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement(sql);
             ResultSet filas = sentencia.executeQuery()) {
            List<Alumno> alumnos = new ArrayList<>();
            while (filas.next()) {
                alumnos.add(leer(filas));
            }
            return alumnos;
        } catch (SQLException e) {
            throw new DatosException("No se pudo listar a los alumnos", e);
        }
    }

    public Optional<Alumno> buscar(String matricula) {
        String sql = "SELECT " + COLUMNAS + " FROM alumnos WHERE matricula = ?";
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement(sql)) {
            sentencia.setString(1, matricula);
            try (ResultSet filas = sentencia.executeQuery()) {
                return filas.next() ? Optional.of(leer(filas)) : Optional.empty();
            }
        } catch (SQLException e) {
            throw new DatosException("No se pudo buscar la matrícula " + matricula, e);
        }
    }

    public Alumno agregar(String matricula, String nombre, String apellidos, int grado, String grupo,
                          LocalDate fechaNacimiento) {
        String sql = "INSERT INTO alumnos (matricula, nombre, apellidos, grado, grupo, fecha_nacimiento) "
                + "VALUES (?, ?, ?, ?, ?, ?) RETURNING " + COLUMNAS;
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement(sql)) {
            sentencia.setString(1, matricula);
            sentencia.setString(2, nombre);
            sentencia.setString(3, apellidos);
            sentencia.setInt(4, grado);
            sentencia.setString(5, grupo);
            sentencia.setObject(6, fechaNacimiento);
            try (ResultSet filas = sentencia.executeQuery()) {
                filas.next();
                return leer(filas);
            }
        } catch (SQLException e) {
            if ("23505".equals(e.getSQLState())) {
                throw new IllegalArgumentException("Ya existe un alumno con la matrícula " + matricula);
            }
            if ("23514".equals(e.getSQLState())) {
                throw new IllegalArgumentException("El grado debe estar entre 1 y 6");
            }
            throw new DatosException("No se pudo agregar al alumno " + matricula, e);
        }
    }

    public boolean cambiarGrupo(String matricula, int grado, String grupo) {
        String sql = "UPDATE alumnos SET grado = ?, grupo = ? WHERE matricula = ?";
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement(sql)) {
            sentencia.setInt(1, grado);
            sentencia.setString(2, grupo);
            sentencia.setString(3, matricula);
            return sentencia.executeUpdate() == 1;
        } catch (SQLException e) {
            throw new DatosException("No se pudo cambiar de grupo a " + matricula, e);
        }
    }

    public boolean eliminar(String matricula) {
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement("DELETE FROM alumnos WHERE matricula = ?")) {
            sentencia.setString(1, matricula);
            return sentencia.executeUpdate() == 1;
        } catch (SQLException e) {
            throw new DatosException("No se pudo dar de baja a " + matricula, e);
        }
    }

    private static Alumno leer(ResultSet filas) throws SQLException {
        return new Alumno(
                filas.getLong("id"),
                filas.getString("matricula"),
                filas.getString("nombre"),
                filas.getString("apellidos"),
                filas.getInt("grado"),
                filas.getString("grupo"),
                filas.getObject("fecha_nacimiento", LocalDate.class));
    }
}
```

Lo importante:

- Recibe un **`DataSource`** en el constructor: no sabe de HikariCP, ni de URLs, ni de contraseñas. Cada método pide una conexión, la usa y la devuelve.
- La lista de columnas está en una constante, `COLUMNAS`, y la conversión de fila a `Alumno` en un solo método privado, `leer`. Si agregas una columna, cambias dos lugares.
- `buscar` devuelve un **`Optional<Alumno>`**: deja claro que el alumno puede no existir, como en el módulo de colecciones.
- `agregar` usa `INSERT … RETURNING` con todas las columnas, para devolver el alumno completo, con su `id`.
- Los errores que tienen sentido para el usuario (matrícula repetida `23505`, grado fuera de rango `23514`) se convierten en `IllegalArgumentException` con un mensaje claro. Los demás (la base no responde…) se envuelven en `DatosException`.
- `cambiarGrupo` y `eliminar` devuelven si encontraron al alumno, gracias al número que devuelve `executeUpdate()`.

## El menú

```java title="app/src/main/java/com/tunombre/escuela/crud/CrudAlumnos.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela.crud;

import com.tunombre.escuela.Alumno;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;

public class CrudAlumnos {
    private final AlumnoRepositorio repositorio;

    CrudAlumnos(AlumnoRepositorio repositorio) {
        this.repositorio = repositorio;
    }

    public static void main(String[] args) {
        try (HikariDataSource pool = crearPool()) {
            new CrudAlumnos(new AlumnoRepositorio(pool)).menu();
        }
    }

    private static HikariDataSource crearPool() {
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(variable("ESCUELA_BD_URL", "jdbc:postgresql://localhost:5432/curso_java"));
        config.setUsername(variable("ESCUELA_BD_USUARIO", "curso"));
        config.setPassword(variable("ESCUELA_BD_CONTRASENA", "curso"));
        config.setMaximumPoolSize(2);
        return new HikariDataSource(config);
    }

    private static String variable(String nombre, String porDefecto) {
        String valor = System.getenv(nombre);
        return valor == null || valor.isBlank() ? porDefecto : valor;
    }

    void menu() {
        while (true) {
            System.out.println();
            System.out.println("=== ALUMNOS ===");
            System.out.println("1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir");
            String opcion = preguntar("Opción: ");
            if (opcion == null || opcion.equals("0")) {
                System.out.println("¡Hasta luego!");
                return;
            }
            try {
                switch (opcion) {
                    case "1" -> listar();
                    case "2" -> buscar();
                    case "3" -> agregar();
                    case "4" -> cambiarGrupo();
                    case "5" -> darDeBaja();
                    default -> System.out.println("Opción no válida");
                }
            } catch (IllegalArgumentException e) {
                System.out.println("⚠️ " + e.getMessage());
            } catch (DatosException e) {
                System.out.println("❌ " + e.getMessage() + ": " + e.getCause().getMessage());
            }
        }
    }

    private void listar() {
        List<Alumno> alumnos = repositorio.listar();
        alumnos.forEach(a -> System.out.println(renglon(a)));
        System.out.println(alumnos.size() + " alumnos");
    }

    private void buscar() {
        String matricula = matricula();
        repositorio.buscar(matricula).ifPresentOrElse(
                a -> System.out.println(renglon(a)),
                () -> System.out.println("No hay ningún alumno con la matrícula " + matricula));
    }

    private void agregar() {
        String matricula = matricula();
        String nombre = obligatorio("Nombre: ");
        String apellidos = obligatorio("Apellidos: ");
        int grado = entero("Grado: ");
        String grupo = obligatorio("Grupo: ").toUpperCase();
        String fecha = preguntar("Fecha de nacimiento (AAAA-MM-DD, opcional): ");
        LocalDate nacimiento = null;
        if (fecha != null && !fecha.isBlank()) {
            try {
                nacimiento = LocalDate.parse(fecha.strip());
            } catch (DateTimeParseException e) {
                throw new IllegalArgumentException("La fecha debe tener la forma AAAA-MM-DD");
            }
        }
        Alumno nuevo = repositorio.agregar(matricula, nombre, apellidos, grado, grupo, nacimiento);
        System.out.println("✅ Agregado con id " + nuevo.id() + ": " + renglon(nuevo));
    }

    private void cambiarGrupo() {
        String matricula = matricula();
        int grado = entero("Nuevo grado: ");
        String grupo = obligatorio("Nuevo grupo: ").toUpperCase();
        boolean cambiado = repositorio.cambiarGrupo(matricula, grado, grupo);
        System.out.println(cambiado ? "✅ Cambiado a " + grado + ".º " + grupo : "No hay ningún alumno con la matrícula " + matricula);
    }

    private void darDeBaja() {
        String matricula = matricula();
        String seguro = preguntar("Se borrarán también sus calificaciones. ¿Seguro? (s/n): ");
        if (!"s".equalsIgnoreCase(seguro)) {
            System.out.println("No se borró nada");
            return;
        }
        System.out.println(repositorio.eliminar(matricula) ? "✅ Dado de baja" : "No hay ningún alumno con la matrícula " + matricula);
    }

    private static String renglon(Alumno a) {
        return "%s %-22s %d.º %s".formatted(a.matricula(), a.nombreCompleto(), a.grado(), a.grupo());
    }

    private static String matricula() {
        return obligatorio("Matrícula: ").toUpperCase();
    }

    private static String obligatorio(String pregunta) {
        String valor = preguntar(pregunta);
        if (valor == null || valor.isBlank()) {
            throw new IllegalArgumentException("Ese dato es obligatorio");
        }
        return valor.strip();
    }

    private static int entero(String pregunta) {
        String valor = obligatorio(pregunta);
        try {
            return Integer.parseInt(valor);
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("«" + valor + "» no es un número");
        }
    }

    private static String preguntar(String pregunta) {
        System.out.print(pregunta);
        return IO.readln();
    }
}
```

Ejecútalo (primero recarga los datos de ejemplo con `psql … -f sql/escuela.sql`):

```consola
$ ./gradlew run -q -Pclase=crud.CrudAlumnos
```

<!-- entrada: 1\n2\na-003\n3\nA-009\nIván\nSoto Luna\n3\nb\n2017-05-04\n3\nA-001\nOtra\nPersona\n3\nB\n\n3\nA-010\nLeo\nRíos\ncinco\n4\nA-009\n4\nA\n5\nA-009\ns\n2\nA-009\n0 -->
```salida prompts="Opción: |Matrícula: |Nombre: |Apellidos: |Grado: |Grupo: |opcional): |Nuevo grado: |Nuevo grupo: |(s/n): "

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 1
A-004 Beto Díaz Morales      3.º B
A-002 Luis Gómez Ruiz        3.º B
A-001 Ana Pérez López        3.º B
A-003 Sofía Ruiz Castro      3.º B
A-007 Elena Cruz Rangel      4.º A
A-005 Caro Méndez Silva      4.º A
A-006 Diego Torres Vega      4.º A
7 alumnos

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 2
Matrícula: a-003
A-003 Sofía Ruiz Castro      3.º B

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 3
Matrícula: A-009
Nombre: Iván
Apellidos: Soto Luna
Grado: 3
Grupo: b
Fecha de nacimiento (AAAA-MM-DD, opcional): 2017-05-04
✅ Agregado con id 8: A-009 Iván Soto Luna         3.º B

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 3
Matrícula: A-001
Nombre: Otra
Apellidos: Persona
Grado: 3
Grupo: B
Fecha de nacimiento (AAAA-MM-DD, opcional): 
⚠️ Ya existe un alumno con la matrícula A-001

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 3
Matrícula: A-010
Nombre: Leo
Apellidos: Ríos
Grado: cinco
⚠️ «cinco» no es un número

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 4
Matrícula: A-009
Nuevo grado: 4
Nuevo grupo: A
✅ Cambiado a 4.º A

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 5
Matrícula: A-009
Se borrarán también sus calificaciones. ¿Seguro? (s/n): s
✅ Dado de baja

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 2
Matrícula: A-009
No hay ningún alumno con la matrícula A-009

=== ALUMNOS ===
1. Listar  2. Buscar  3. Agregar  4. Cambiar de grupo  5. Dar de baja  0. Salir
Opción: 0
¡Hasta luego!
```

(Además, en la terminal aparecen los registros de HikariCP al arrancar y al cerrar.)

Cómo está hecho:

- `main` crea el *pool* en un `try`-con-recursos, arma el repositorio con él y arranca el menú. Al salir del menú, el *pool* se cierra.
- El menú es un `while (true)` que termina con `return` al elegir 0 (o si se acaba la entrada: `IO.readln()` devuelve `null`).
- Cada opción es un método corto. Las validaciones de lo que se escribe (dato vacío, número inválido, fecha mal escrita) lanzan `IllegalArgumentException` con un mensaje, y **un solo** `try`/`catch` en el menú los muestra con ⚠️. Así ningún error detiene el programa.
- La matrícula se pasa a mayúsculas (`a-003` encuentra a `A-003`), igual que el grupo.
- Antes de borrar, pide confirmación, porque también se borran las calificaciones (`ON DELETE CASCADE`).

> [!nota] Repositorio, DAO, *service*…
>
> A una clase que encierra el acceso a los datos se le llama **repositorio** o **DAO** (*Data Access Object*); los dos nombres se usan casi igual. En Spring, los repositorios son interfaces que Spring implementa por ti, y entre el controlador (el "menú" de la web) y el repositorio suele haber una capa de **servicios** con las reglas del negocio. Es esta misma separación, un poco más fina.

> [!resumen] En resumen
>
> El CRUD separa el acceso a datos (un repositorio que recibe un `DataSource`, con todo el SQL y métodos que devuelven objetos) de la interacción (un menú sin SQL). Las `SQLException` se convierten en errores con sentido: `IllegalArgumentException` para lo que el usuario puede corregir y una excepción propia no verificada para lo demás. El *pool* se crea una vez en `main` y se cierra al terminar.

> [!ejercicio] Retos
>
> 1. Agrega la opción "6. Buscar por apellido", con `ILIKE` y un parámetro `'%' || ? || '%'`.
> 2. Agrega la opción "Calificaciones de un alumno", que muestre sus calificaciones y su promedio. Crea para ello un `CalificacionRepositorio`.
> 3. Agrega "Registrar calificación", validando que la materia sea una de las cinco de la escuela y que el periodo sea de 1 a 3.
> 4. Haz que "Dar de baja" muestre cuántas calificaciones se borrarán antes de pedir la confirmación.
> 5. Escribe una prueba de JUnit para `AlumnoRepositorio` que agregue un alumno, lo busque, lo cambie de grupo y lo elimine. (Pista: usa una base de prueba aparte, por ejemplo `curso_java_pruebas`, con el mismo esquema.)

---
titulo: "Un DAO genérico con Java puro"
resumen: "Guardar, buscar, listar, contar y borrar son iguales en todas las tablas, y escribirlos una vez por tabla es copiar y pegar. Con genéricos y una pequeña descripción de cada tabla, un solo `DaoJdbc<T, ID>` hace todo el CRUD de alumnos, de calificaciones y de la tabla que agregues mañana."
minutos: 30
orden: 10
---

Mira otra vez `AlumnoRepositorio`, de la lección anterior: `listar`, `buscar`, `agregar`, `cambiarGrupo`, `eliminar`. Cada método abre una conexión, prepara una sentencia, pone parámetros, ejecuta, convierte filas en objetos y convierte `SQLException` en `DatosException`. Si ahora quieres lo mismo para `calificaciones`, copias el archivo y cambias el nombre de la tabla y de las columnas. Y otra vez para `materias`. Y otra para `docentes`.

Eso es **código repetido**, y el repetido se rompe de a poco: arreglas un error en una copia y olvidas las demás. La solución es la herramienta de la lección de [genéricos](/cursos/java/objetos/genericos.html): escribir **una vez** lo que es igual en todas las tablas, y que cada tabla diga solo **lo que la distingue**.

## Qué es igual y qué cambia

| Igual en todas las tablas | Distinto en cada tabla |
| --- | --- |
| Abrir la conexión y cerrarla | El nombre de la tabla |
| Preparar la sentencia y poner parámetros | La lista de columnas |
| Recorrer el `ResultSet` | Cómo se convierte una fila en objeto |
| `SELECT … WHERE id = ?`, `DELETE … WHERE id = ?`, `count(*)` | Qué valores salen de un objeto |
| Convertir `SQLException` en `DatosException` | Qué tipo tiene su llave primaria |

Lo de la derecha es lo único que hay que describir por tabla. El plan:

- **`Tabla<T, ID>`**: una interfaz pequeña que describe lo de la columna derecha.
- **`Dao<T, ID>`**: la interfaz con las operaciones (`guardar`, `buscar`, `listar`…).
- **`DaoJdbc<T, ID>`**: la clase que implementa `Dao` armando el SQL con los datos de la `Tabla`.
- **`AlumnoTabla`** y **`AlumnoDao`**: lo propio de los alumnos. `T` es `Alumno` e `ID` es `Long`.

```texto
app/src/main/java/com/tunombre/escuela/dao/
├── Tabla.java            ← descripción de una tabla (lo que cambia)
├── Dao.java              ← las operaciones (lo que se repetía)
├── DaoJdbc.java          ← el DAO genérico, escrito UNA vez
├── AlumnoTabla.java      ← cómo es la tabla alumnos
├── AlumnoDao.java        ← alumnos: hereda todo + una búsqueda propia
├── Calificacion.java     ← un record nuevo
├── CalificacionTabla.java
└── CalificacionDao.java  ← sin una sola línea de SQL
```

## La descripción de una tabla

```java title="app/src/main/java/com/tunombre/escuela/dao/Tabla.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

/**
 * Lo único que cambia de una tabla a otra: cómo se llama, qué columnas tiene y cómo se
 * convierte una fila en objeto y un objeto en valores.
 *
 * @param <T>  el objeto que representa una fila
 * @param <ID> el tipo de su llave primaria
 */
public interface Tabla<T, ID> {

    String nombre();

    String columnaId();

    /** Las columnas de datos, sin la llave primaria, en el mismo orden que {@link #valores}. */
    List<String> columnas();

    /** Convierte la fila actual del ResultSet (con todas las columnas, la llave primaria incluida). */
    T leer(ResultSet fila) throws SQLException;

    /** Los valores de las columnas de datos, en el orden de {@link #columnas}. */
    Object[] valores(T objeto);

    /** La llave primaria del objeto, o null si todavía no se ha guardado. */
    ID id(T objeto);
}
```

Dos parámetros de tipo: **`T`** es el objeto que representa una fila (`Alumno`) e **`ID`** es el tipo de su llave primaria (`Long`). Son los mismos nombres que usa Spring Data, así que cuando llegues a `JpaRepository<Alumno, Long>` te sonará conocido.

## Las operaciones

```java title="app/src/main/java/com/tunombre/escuela/dao/Dao.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import java.util.List;
import java.util.Optional;

/** Las operaciones que toda tabla necesita, escritas una sola vez. */
public interface Dao<T, ID> {

    /** Inserta si el objeto no tiene id, actualiza si lo tiene. Devuelve la fila tal como quedó en la base. */
    T guardar(T objeto);

    Optional<T> buscar(ID id);

    List<T> listar();

    boolean existe(ID id);

    long contar();

    /** Borra la fila; devuelve false si no existía. */
    boolean eliminar(ID id);
}
```

Un solo método, `guardar`, hace de *insertar* y de *actualizar*: si el objeto no tiene id es nuevo y se inserta; si lo tiene, ya existe y se actualiza. Es la misma decisión que toma `save` en Spring Data.

## El DAO genérico

```java title="app/src/main/java/com/tunombre/escuela/dao/DaoJdbc.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import com.tunombre.escuela.crud.DatosException;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;
import javax.sql.DataSource;

/**
 * El DAO genérico con JDBC puro. Arma el SQL de cada operación una sola vez, con los datos que
 * le da la {@link Tabla}, y funciona para cualquier tabla.
 */
public class DaoJdbc<T, ID> implements Dao<T, ID> {
    private final DataSource fuente;
    private final Tabla<T, ID> tabla;

    private final String todasLasColumnas;
    private final String sqlInsertar;
    private final String sqlActualizar;

    public DaoJdbc(DataSource fuente, Tabla<T, ID> tabla) {
        this.fuente = fuente;
        this.tabla = tabla;
        List<String> columnas = tabla.columnas();
        this.todasLasColumnas = tabla.columnaId() + ", " + String.join(", ", columnas);
        this.sqlInsertar = "INSERT INTO " + tabla.nombre() + " (" + String.join(", ", columnas) + ") VALUES ("
                + columnas.stream().map(c -> "?").collect(Collectors.joining(", ")) + ") RETURNING " + todasLasColumnas;
        this.sqlActualizar = "UPDATE " + tabla.nombre() + " SET "
                + columnas.stream().map(c -> c + " = ?").collect(Collectors.joining(", "))
                + " WHERE " + tabla.columnaId() + " = ? RETURNING " + todasLasColumnas;
    }

    @Override
    public T guardar(T objeto) {
        ID id = tabla.id(objeto);
        if (id == null) {
            return uno(sqlInsertar, tabla.valores(objeto))
                    .orElseThrow(() -> new DatosException("El INSERT no devolvió la fila", null));
        }
        Object[] parametros = new Object[tabla.columnas().size() + 1];
        System.arraycopy(tabla.valores(objeto), 0, parametros, 0, parametros.length - 1);
        parametros[parametros.length - 1] = id;
        return uno(sqlActualizar, parametros)
                .orElseThrow(() -> new IllegalArgumentException("No hay ninguna fila con id " + id + " en " + tabla.nombre()));
    }

    @Override
    public Optional<T> buscar(ID id) {
        return uno("SELECT " + todasLasColumnas + " FROM " + tabla.nombre() + " WHERE " + tabla.columnaId() + " = ?", id);
    }

    @Override
    public List<T> listar() {
        return varios("SELECT " + todasLasColumnas + " FROM " + tabla.nombre() + " ORDER BY " + tabla.columnaId());
    }

    @Override
    public boolean existe(ID id) {
        return buscar(id).isPresent();
    }

    @Override
    public long contar() {
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement("SELECT count(*) FROM " + tabla.nombre());
             ResultSet filas = sentencia.executeQuery()) {
            filas.next();
            return filas.getLong(1);
        } catch (SQLException e) {
            throw new DatosException("No se pudo contar " + tabla.nombre(), e);
        }
    }

    @Override
    public boolean eliminar(ID id) {
        String sql = "DELETE FROM " + tabla.nombre() + " WHERE " + tabla.columnaId() + " = ?";
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement(sql)) {
            sentencia.setObject(1, id);
            return sentencia.executeUpdate() == 1;
        } catch (SQLException e) {
            throw new DatosException("No se pudo borrar de " + tabla.nombre(), e);
        }
    }

    /** Para los DAO concretos: una consulta propia que devuelve una fila como máximo. */
    protected Optional<T> uno(String sql, Object... parametros) {
        List<T> filas = varios(sql, parametros);
        return filas.isEmpty() ? Optional.empty() : Optional.of(filas.get(0));
    }

    /** Para los DAO concretos: una consulta propia que devuelve varias filas. */
    protected List<T> varios(String sql, Object... parametros) {
        try (Connection conexion = fuente.getConnection();
             PreparedStatement sentencia = conexion.prepareStatement(sql)) {
            for (int i = 0; i < parametros.length; i++) {
                sentencia.setObject(i + 1, parametros[i]);
            }
            try (ResultSet filas = sentencia.executeQuery()) {
                List<T> resultado = new ArrayList<>();
                while (filas.next()) {
                    resultado.add(tabla.leer(filas));
                }
                return resultado;
            }
        } catch (SQLException e) {
            throw new DatosException("No se pudo consultar " + tabla.nombre(), e);
        }
    }

    /** Las columnas de la tabla, para escribir consultas propias: «SELECT » + columnas() + «…». */
    protected String columnas() {
        return todasLasColumnas;
    }

    protected String nombreDeTabla() {
        return tabla.nombre();
    }
}
```

Lo importante:

- **El SQL se arma una sola vez, en el constructor**, a partir de `tabla.columnas()`. Para alumnos, `sqlInsertar` queda `INSERT INTO alumnos (matricula, nombre, …) VALUES (?, ?, …) RETURNING id, matricula, …`. Si agregas una columna, la agregas en la `Tabla` y todo se actualiza.
- **Los nombres de tabla y de columnas salen de código tuyo, nunca de lo que escribe un usuario.** Un nombre de tabla no se puede pasar como parámetro `?`, así que hay que concatenarlo; eso solo es seguro porque viene de `AlumnoTabla`, que escribiste tú. Los **valores** siempre van con `?`, como en [sentencias preparadas](/cursos/java/bases-de-datos/sentencias-preparadas.html).
- **`RETURNING`** devuelve la fila tal como quedó en la base: con el `id` que dio PostgreSQL al insertar.
- **`setObject(i, valor)`** deja que el driver decida qué tipo de SQL corresponde (`String`, `int`, `LocalDate`, `BigDecimal`, `Long`…). Por eso un solo método sirve para todas las tablas.
- **`uno` y `varios` son `protected`**: los DAO concretos los usan para sus consultas propias (`WHERE matricula = ?`) sin repetir la conexión, los parámetros ni el recorrido.
- Una actualización de una fila que no existe lanza `IllegalArgumentException`, igual que el repositorio de la lección anterior lanzaba errores que el usuario puede entender.

## Los DAO de cada tabla

Cada tabla describe lo suyo:

```java title="app/src/main/java/com/tunombre/escuela/dao/AlumnoTabla.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import com.tunombre.escuela.Alumno;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.List;

/** Cómo es la tabla alumnos. */
public class AlumnoTabla implements Tabla<Alumno, Long> {

    @Override
    public String nombre() {
        return "alumnos";
    }

    @Override
    public String columnaId() {
        return "id";
    }

    @Override
    public List<String> columnas() {
        return List.of("matricula", "nombre", "apellidos", "grado", "grupo", "fecha_nacimiento");
    }

    @Override
    public Alumno leer(ResultSet fila) throws SQLException {
        return new Alumno(fila.getLong("id"), fila.getString("matricula"), fila.getString("nombre"),
                fila.getString("apellidos"), fila.getInt("grado"), fila.getString("grupo"),
                fila.getObject("fecha_nacimiento", LocalDate.class));
    }

    @Override
    public Object[] valores(Alumno a) {
        return new Object[] {a.matricula(), a.nombre(), a.apellidos(), a.grado(), a.grupo(), a.fechaNacimiento()};
    }

    @Override
    public Long id(Alumno a) {
        return a.id() == 0 ? null : a.id();
    }
}
```

Y su DAO hereda todo y agrega solo lo que es de los alumnos:

```java title="app/src/main/java/com/tunombre/escuela/dao/AlumnoDao.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import com.tunombre.escuela.Alumno;
import java.util.Optional;
import javax.sql.DataSource;

/** El CRUD viene heredado; aquí solo lo que es propio de los alumnos. */
public class AlumnoDao extends DaoJdbc<Alumno, Long> {

    public AlumnoDao(DataSource fuente) {
        super(fuente, new AlumnoTabla());
    }

    public Optional<Alumno> buscarPorMatricula(String matricula) {
        return uno("SELECT " + columnas() + " FROM " + nombreDeTabla() + " WHERE matricula = ?", matricula);
    }
}
```

El `id` de un `Alumno` nuevo es `0` (un `long` no puede ser `null`), así que `id(a)` lo traduce a `null`: «todavía no tiene id».

Ahora la prueba de fuego: otra tabla, con **cero** SQL.

```java title="app/src/main/java/com/tunombre/escuela/dao/Calificacion.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import java.math.BigDecimal;

/** Una calificación; con id 0 es una que todavía no se guarda. */
public record Calificacion(long id, long alumnoId, String materia, int periodo, BigDecimal calificacion) {
}
```

```java title="app/src/main/java/com/tunombre/escuela/dao/CalificacionTabla.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

/** Cómo es la tabla calificaciones. */
public class CalificacionTabla implements Tabla<Calificacion, Long> {

    @Override
    public String nombre() {
        return "calificaciones";
    }

    @Override
    public String columnaId() {
        return "id";
    }

    @Override
    public List<String> columnas() {
        return List.of("alumno_id", "materia", "periodo", "calificacion");
    }

    @Override
    public Calificacion leer(ResultSet fila) throws SQLException {
        return new Calificacion(fila.getLong("id"), fila.getLong("alumno_id"), fila.getString("materia"),
                fila.getInt("periodo"), fila.getBigDecimal("calificacion"));
    }

    @Override
    public Object[] valores(Calificacion c) {
        return new Object[] {c.alumnoId(), c.materia(), c.periodo(), c.calificacion()};
    }

    @Override
    public Long id(Calificacion c) {
        return c.id() == 0 ? null : c.id();
    }
}
```

```java title="app/src/main/java/com/tunombre/escuela/dao/CalificacionDao.java" en="m6/jdbc"
package com.tunombre.escuela.dao;

import javax.sql.DataSource;

/** Una tabla nueva sin una sola línea de SQL: solo se dice cuál es su Tabla. */
public class CalificacionDao extends DaoJdbc<Calificacion, Long> {

    public CalificacionDao(DataSource fuente) {
        super(fuente, new CalificacionTabla());
    }
}
```

Son tres archivos de datos y traducciones, y `CalificacionDao` tiene **cuatro líneas útiles**. Ya puede guardar, buscar, listar, contar y borrar calificaciones.

## Úsalo

```java title="app/src/main/java/com/tunombre/escuela/dao/DaoGenerico.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela.dao;

import com.tunombre.escuela.Alumno;
import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.math.BigDecimal;
import java.time.LocalDate;

public class DaoGenerico {

    public static void main(String[] args) {
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl("jdbc:postgresql://localhost:5432/curso_java");
        config.setUsername("curso");
        config.setPassword("curso");
        config.setMaximumPoolSize(2);

        try (HikariDataSource pool = new HikariDataSource(config)) {
            AlumnoDao alumnos = new AlumnoDao(pool);
            CalificacionDao calificaciones = new CalificacionDao(pool);

            System.out.println("Alumnos al empezar: " + alumnos.contar());

            // guardar un objeto sin id inserta; el resultado ya trae el id que dio la base
            Alumno nuevo = alumnos.guardar(new Alumno(0, "A-100", "Iván", "Soto Luna", 3, "B", LocalDate.of(2017, 5, 4)));
            System.out.println("Insertado con id " + nuevo.id() + ": " + nuevo.nombreCompleto());

            // guardar un objeto con id actualiza
            Alumno cambiado = alumnos.guardar(new Alumno(nuevo.id(), "A-100", "Iván", "Soto Luna", 4, "A", nuevo.fechaNacimiento()));
            System.out.println("Ahora está en " + cambiado.grado() + ".º " + cambiado.grupo());

            System.out.println("buscar(id): " + alumnos.buscar(nuevo.id()).map(Alumno::matricula).orElse("nada"));
            System.out.println("buscarPorMatricula(A-001): " + alumnos.buscarPorMatricula("A-001").map(Alumno::nombreCompleto).orElse("nada"));
            System.out.println("existe(-5): " + alumnos.existe(-5L));

            // la misma lógica sirve para otra tabla, sin escribir SQL
            Calificacion nota = calificaciones.guardar(new Calificacion(0, nuevo.id(), "Español", 1, new BigDecimal("9.5")));
            System.out.println("Calificación " + nota.id() + ": " + nota.materia() + " = " + nota.calificacion());
            System.out.println("Calificaciones: " + calificaciones.contar());

            System.out.println("eliminar alumno: " + alumnos.eliminar(nuevo.id()));
            System.out.println("eliminar otra vez: " + alumnos.eliminar(nuevo.id()));
            System.out.println("Calificaciones tras borrar al alumno (ON DELETE CASCADE): " + calificaciones.contar());

            try {
                alumnos.guardar(new Alumno(9999, "A-999", "Nadie", "Nadie", 1, "A", null));
            } catch (IllegalArgumentException e) {
                System.out.println("Actualizar lo que no existe: " + e.getMessage());
            }
        }
    }
}
```

```consola
$ ./gradlew run -q -Pclase=dao.DaoGenerico
```

```salida
Alumnos al empezar: 7
Insertado con id 8: Iván Soto Luna
Ahora está en 4.º A
buscar(id): A-100
buscarPorMatricula(A-001): Ana Pérez López
existe(-5): false
Calificación 16: Español = 9.5
Calificaciones: 16
eliminar alumno: true
eliminar otra vez: false
Calificaciones tras borrar al alumno (ON DELETE CASCADE): 15
Actualizar lo que no existe: No hay ninguna fila con id 9999 en alumnos
```

Fíjate en lo que muestra:

- `guardar` con `id` en `0` **insertó** y devolvió el alumno con su `id` real; con ese `id` **actualizó**.
- La misma llamada, `guardar`, funcionó con `Alumno` y con `Calificacion`.
- Al borrar al alumno también desaparece su calificación: eso lo hace la base, con `ON DELETE CASCADE`, no el DAO.
- `eliminar` devuelve `false` la segunda vez, sin lanzar ningún error: borrar lo que ya no está no es un fallo.

## Los límites del DAO genérico

Un DAO genérico no es magia, y conviene saber hasta dónde llega:

- Resuelve el CRUD **por llave primaria**. Una consulta con `JOIN`, un reporte o una búsqueda por filtros siguen siendo SQL a mano, en el DAO concreto (como `buscarPorMatricula`).
- **No hace relaciones**: un `Alumno` no trae sus calificaciones. Eso lo hace un ORM, y es lo que verás con JPA en el módulo de Spring.
- Es **código tuyo que mantener**. Para un proyecto pequeño o para aprender, es perfecto. En una aplicación grande, usar [Spring Data](/cursos/java/spring/consultas-con-spring-data.html) o JPA es casi siempre mejor, porque hace esto mismo y mucho más. De hecho, **`JpaRepository<T, ID>` es un DAO genérico**: tiene `save`, `findById`, `findAll`, `count`, `delete`… escritos una vez para todas las tablas.

> [!resumen] En resumen
>
> Lo que se repite en el acceso a datos (conexión, sentencia, recorrido, errores y las operaciones por llave primaria) se escribe una vez en `DaoJdbc<T, ID>`. Lo que cambia por tabla (nombre, columnas, cómo leer una fila y qué valores salen de un objeto) se describe en una `Tabla<T, ID>`. Un DAO concreto hereda todo y agrega solo sus consultas propias.

> [!ejercicio] Retos
>
> 1. Agrega a `Dao` el método `List<T> listar(int pagina, int tamano)` con `LIMIT` y `OFFSET`, e impleméntalo una vez en `DaoJdbc`.
> 2. Agrega `CalificacionDao.delAlumno(long alumnoId)` con una consulta propia, usando `varios`.
> 3. Crea la `Tabla` y el DAO de otra tabla del esquema (o de una nueva que crees tú) sin copiar nada de `DaoJdbc`.
> 4. Haz que `eliminar` lance una excepción propia (`NoEncontradoException`) en vez de devolver `false`. ¿Qué cambia en quien llama? ¿Cuál diseño te gusta más?
> 5. Hoy `guardar` decide entre insertar y actualizar por el `id`. Escribe una versión que reciba una llave natural (la matrícula) y use `INSERT … ON CONFLICT (matricula) DO UPDATE`.

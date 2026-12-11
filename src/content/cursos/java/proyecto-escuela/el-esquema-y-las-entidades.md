---
titulo: "El esquema y las entidades"
resumen: "Las seis tablas del control escolar en una migración de Flyway, con sus restricciones; una entidad por tabla (con `enum`, `BigDecimal`, `Instant` y relaciones `@ManyToOne`), los repositorios, y datos de ejemplo cargados con `INSERT … SELECT` solo en desarrollo."
minutos: 25
orden: 3
---

Con el diseño de la lección 1, el esquema sale casi solo. Lo escribes una vez en SQL, Flyway lo crea, y Hibernate revisa al arrancar que tus entidades coincidan con él.

## La migración

```sql title="src/main/resources/db/migration/V1__esquema.sql" en="escuela@l03"
-- El esquema completo del control escolar

-- Quienes inician sesión: la dirección (ADMIN) y los docentes (DOCENTE)
CREATE TABLE usuarios (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    correo     VARCHAR(120) NOT NULL UNIQUE,
    nombre     VARCHAR(120) NOT NULL,
    contrasena VARCHAR(100) NOT NULL,
    rol        VARCHAR(10)  NOT NULL CHECK (rol IN ('ADMIN', 'DOCENTE'))
);

CREATE TABLE alumnos (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula        VARCHAR(10) NOT NULL UNIQUE,
    nombre           VARCHAR(80) NOT NULL,
    apellidos        VARCHAR(80) NOT NULL,
    fecha_nacimiento DATE        NOT NULL,
    grado            INTEGER     NOT NULL CHECK (grado BETWEEN 1 AND 6),
    grupo            VARCHAR(1)  NOT NULL CHECK (grupo IN ('A', 'B', 'C'))
);

-- Se busca mucho por grupo: un índice lo hace rápido
CREATE INDEX alumnos_grado_grupo ON alumnos (grado, grupo);

-- Qué grupos tiene cada docente
CREATE TABLE asignaciones (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    docente_id BIGINT     NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    grado      INTEGER    NOT NULL CHECK (grado BETWEEN 1 AND 6),
    grupo      VARCHAR(1) NOT NULL CHECK (grupo IN ('A', 'B', 'C')),
    UNIQUE (docente_id, grado, grupo)
);

-- Una calificación por alumno, materia y periodo (del 5.0 al 10.0, con un decimal)
CREATE TABLE calificaciones (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alumno_id    BIGINT       NOT NULL REFERENCES alumnos (id) ON DELETE CASCADE,
    materia      VARCHAR(20)  NOT NULL,
    periodo      INTEGER      NOT NULL CHECK (periodo BETWEEN 1 AND 3),
    calificacion NUMERIC(3,1) NOT NULL CHECK (calificacion BETWEEN 5 AND 10),
    UNIQUE (alumno_id, materia, periodo)
);

-- Quién hizo qué y cuándo. El usuario se guarda como texto, no como llave foránea:
-- el registro debe sobrevivir aunque el usuario se borre
CREATE TABLE bitacora (
    id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    fecha   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    usuario VARCHAR(120),
    accion  VARCHAR(40)  NOT NULL,
    detalle VARCHAR(500) NOT NULL,
    ip      VARCHAR(45)
);

CREATE INDEX bitacora_fecha ON bitacora (fecha DESC);
```

Lo que conviene notar:

- **`GENERATED ALWAYS AS IDENTITY`**: PostgreSQL numera cada fila. Es la forma estándar de SQL (en lugar del viejo `SERIAL`), y con `ALWAYS` nadie puede inventar un `id` a mano por error.
- **`CHECK`**: las reglas de la escuela, también en la base. Intenta insertar un grado 7 desde `psql` y verás que PostgreSQL lo rechaza, aunque la aplicación tuviera un error.
- **`UNIQUE (alumno_id, materia, periodo)`**: una restricción sobre **varias columnas**. Puede haber muchas calificaciones de un alumno y muchas de Matemáticas, pero solo una de ese alumno, en Matemáticas, en el periodo 1.
- **`ON DELETE CASCADE`**: al borrar a un alumno se borran sus calificaciones; al borrar a un docente, sus asignaciones. La bitácora no tiene llave foránea: su historia no se borra con nadie.
- **`NUMERIC(3,1)`**: tres dígitos en total, uno después del punto (de 0.0 a 99.9). Exacto, como `BigDecimal`.
- **`TIMESTAMPTZ`**: fecha y hora **con zona horaria**. PostgreSQL la guarda en UTC y la convierte al leerla; así no hay dudas cuando el servidor está en otro país o cambia el horario.
- **Índices**: PostgreSQL ya crea uno por cada `PRIMARY KEY` y cada `UNIQUE`. Los otros dos son para las búsquedas más comunes: los alumnos de un grupo y la bitácora de lo más nuevo a lo más viejo.

## Las entidades

Una por tabla, en el paquete `modelo`. Los roles y las materias son `enum`:

```java title="src/main/java/com/tunombre/escuela/modelo/Rol.java" en="escuela@l03"
package com.tunombre.escuela.modelo;

public enum Rol {
    /** La dirección: administra alumnos, docentes y grupos, y ve la bitácora. */
    ADMIN,
    /** Ve a los alumnos de sus grupos y captura sus calificaciones. */
    DOCENTE
}
```

```java title="src/main/java/com/tunombre/escuela/modelo/Materia.java" en="escuela@l03"
package com.tunombre.escuela.modelo;

/** Las materias del plan de estudios. En la base se guarda el nombre de la constante (MATEMATICAS). */
public enum Materia {
    ESPANOL("Español"),
    MATEMATICAS("Matemáticas"),
    CIENCIAS("Ciencias naturales"),
    HISTORIA("Historia"),
    CIVICA("Formación cívica y ética");

    private final String nombre;

    Materia(String nombre) {
        this.nombre = nombre;
    }

    public String getNombre() {
        return nombre;
    }
}
```

Un `enum` con un campo (`nombre`) y su constructor: en la base se guarda `MATEMATICAS` (gracias a `@Enumerated(EnumType.STRING)` en la entidad), y en las páginas se muestra `getNombre()`, "Matemáticas". Nunca guardes un `enum` por su posición (`EnumType.ORDINAL`, el valor por omisión): si alguien agrega una materia en medio de la lista, todas las calificaciones cambiarían de materia.

El usuario, como en la agenda:

```java title="src/main/java/com/tunombre/escuela/modelo/Usuario.java" en="escuela@l03"
package com.tunombre.escuela.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "usuarios")
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String correo;
    private String nombre;

    /** El hash de la contraseña, nunca la contraseña. */
    private String contrasena;

    @Enumerated(EnumType.STRING)
    private Rol rol;

    protected Usuario() {}

    public Usuario(String correo, String nombre, String contrasena, Rol rol) {
        this.correo = correo;
        this.nombre = nombre;
        this.contrasena = contrasena;
        this.rol = rol;
    }

    public Long getId() {
        return id;
    }

    public String getCorreo() {
        return correo;
    }

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public String getContrasena() {
        return contrasena;
    }

    public void setContrasena(String contrasena) {
        this.contrasena = contrasena;
    }

    public Rol getRol() {
        return rol;
    }
}
```

El alumno:

```java title="src/main/java/com/tunombre/escuela/modelo/Alumno.java" en="escuela@l03"
package com.tunombre.escuela.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "alumnos")
public class Alumno {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String matricula;
    private String nombre;
    private String apellidos;
    private LocalDate fechaNacimiento;
    private int grado;
    private String grupo;

    protected Alumno() {}

    public Alumno(String matricula, String nombre, String apellidos, LocalDate fechaNacimiento, int grado, String grupo) {
        this.matricula = matricula;
        actualizar(nombre, apellidos, fechaNacimiento, grado, grupo);
    }

    public void actualizar(String nombre, String apellidos, LocalDate fechaNacimiento, int grado, String grupo) {
        this.nombre = nombre;
        this.apellidos = apellidos;
        this.fechaNacimiento = fechaNacimiento;
        this.grado = grado;
        this.grupo = grupo;
    }

    /** "1° A": como se escribe el grupo en las páginas y en la boleta. */
    public String getGradoYGrupo() {
        return grado + "° " + grupo;
    }

    public String getNombreCompleto() {
        return nombre + " " + apellidos;
    }

    public Long getId() {
        return id;
    }

    public String getMatricula() {
        return matricula;
    }

    public String getNombre() {
        return nombre;
    }

    public String getApellidos() {
        return apellidos;
    }

    public LocalDate getFechaNacimiento() {
        return fechaNacimiento;
    }

    public int getGrado() {
        return grado;
    }

    public String getGrupo() {
        return grupo;
    }
}
```

- **Sin *setters* sueltos**: los datos cambian con `actualizar(...)`, todos juntos. Y la matrícula no tiene forma de cambiar: es la identidad del alumno en la escuela.
- **`getGradoYGrupo()`** y **`getNombreCompleto()`** no son columnas: son métodos que calculan algo a partir de los campos. Thymeleaf los usa como si fueran propiedades (`${alumno.gradoYGrupo}`), y así el formato "1° A" se escribe en un solo lugar.
- `fechaNacimiento` se guarda en la columna `fecha_nacimiento`: Spring Boot traduce los nombres de *camelCase* a *snake_case* solo.

La asignación y la calificación tienen relaciones `@ManyToOne` (muchas asignaciones para un docente; muchas calificaciones para un alumno):

```java title="src/main/java/com/tunombre/escuela/modelo/Asignacion.java" en="escuela@l03"
package com.tunombre.escuela.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/** Un grupo a cargo de un docente. */
@Entity
@Table(name = "asignaciones")
public class Asignacion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "docente_id")
    private Usuario docente;

    private int grado;
    private String grupo;

    protected Asignacion() {}

    public Asignacion(Usuario docente, int grado, String grupo) {
        this.docente = docente;
        this.grado = grado;
        this.grupo = grupo;
    }

    public String getGradoYGrupo() {
        return grado + "° " + grupo;
    }

    public Long getId() {
        return id;
    }

    public Usuario getDocente() {
        return docente;
    }

    public int getGrado() {
        return grado;
    }

    public String getGrupo() {
        return grupo;
    }
}
```

```java title="src/main/java/com/tunombre/escuela/modelo/Calificacion.java" en="escuela@l03"
package com.tunombre.escuela.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.math.BigDecimal;

@Entity
@Table(name = "calificaciones")
public class Calificacion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "alumno_id")
    private Alumno alumno;

    @Enumerated(EnumType.STRING)
    private Materia materia;

    private int periodo;

    /** BigDecimal, no double: 8.5 se guarda como 8.5 exacto (lección de BigDecimal). */
    private BigDecimal calificacion;

    protected Calificacion() {}

    public Calificacion(Alumno alumno, Materia materia, int periodo, BigDecimal calificacion) {
        this.alumno = alumno;
        this.materia = materia;
        this.periodo = periodo;
        this.calificacion = calificacion;
    }

    public Long getId() {
        return id;
    }

    public Alumno getAlumno() {
        return alumno;
    }

    public Materia getMateria() {
        return materia;
    }

    public int getPeriodo() {
        return periodo;
    }

    public BigDecimal getCalificacion() {
        return calificacion;
    }

    public void setCalificacion(BigDecimal calificacion) {
        this.calificacion = calificacion;
    }
}
```

`fetch = FetchType.LAZY` hace que el docente o el alumno no se lean de la base hasta que alguien los use; `optional = false` le dice a Hibernate que nunca son `null`, como la columna `NOT NULL`. (Repasa [Relaciones](/cursos/java/spring/relaciones.html).)

Y cada línea de la bitácora:

```java title="src/main/java/com/tunombre/escuela/modelo/RegistroBitacora.java" en="escuela@l03"
package com.tunombre.escuela.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

/** Una línea de la bitácora: quién hizo qué, cuándo y desde dónde. Nunca se modifica. */
@Entity
@Table(name = "bitacora")
public class RegistroBitacora {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private Instant fecha;
    private String usuario;
    private String accion;
    private String detalle;
    private String ip;

    protected RegistroBitacora() {}

    public RegistroBitacora(Instant fecha, String usuario, String accion, String detalle, String ip) {
        this.fecha = fecha;
        this.usuario = usuario;
        this.accion = accion;
        this.detalle = detalle;
        this.ip = ip;
    }

    public Long getId() {
        return id;
    }

    public Instant getFecha() {
        return fecha;
    }

    public String getUsuario() {
        return usuario;
    }

    public String getAccion() {
        return accion;
    }

    public String getDetalle() {
        return detalle;
    }

    public String getIp() {
        return ip;
    }
}
```

Solo tiene *getters*: un registro de bitácora se crea y **nunca se modifica**. `Instant` es un instante exacto en el tiempo, sin zona: la pareja natural de `TIMESTAMPTZ`.

> [!nota] ¿Por qué `int` y no `Integer` en el grado?
>
> La columna es `NOT NULL`: un alumno siempre tiene grado. Un `int` no puede ser `null`, así que el tipo de Java dice lo mismo que la base. En los formularios, en cambio, usarás `Integer`, porque ahí el campo **sí** puede llegar vacío y hay que poder decir "falta el grado".

## Los repositorios

Uno por entidad, como siempre. Por ahora, con lo mínimo; cada lección les agregará las consultas que necesite:

```java title="src/main/java/com/tunombre/escuela/repositorio/UsuarioRepositorio.java" en="escuela@l03"
package com.tunombre.escuela.repositorio;

import com.tunombre.escuela.modelo.Rol;
import com.tunombre.escuela.modelo.Usuario;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UsuarioRepositorio extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByCorreo(String correo);

    boolean existsByCorreo(String correo);

    long countByRol(Rol rol);

    List<Usuario> findByRolOrderByNombre(Rol rol);
}
```

```java title="src/main/java/com/tunombre/escuela/repositorio/AlumnoRepositorio.java" en="escuela@l03"
package com.tunombre.escuela.repositorio;

import com.tunombre.escuela.modelo.Alumno;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlumnoRepositorio extends JpaRepository<Alumno, Long> {

    List<Alumno> findByGradoAndGrupoOrderByApellidosAscNombreAsc(int grado, String grupo);
}
```

Los de `Asignacion`, `Calificacion` y `RegistroBitacora` son interfaces vacías que extienden `JpaRepository<Entidad, Long>`.

## Datos de ejemplo

Para probar, hacen falta docentes, alumnos y algunas calificaciones. Van en `db/datos`, que solo se carga con el perfil `dev`:

```sql title="src/main/resources/db/datos/R__datos_de_ejemplo.sql" en="escuela@l03"
-- Datos de ejemplo para desarrollo (solo con el perfil dev). La contraseña de los docentes es docente123.
INSERT INTO usuarios (correo, nombre, contrasena, rol) VALUES
    ('lucia.mendez@escuela.local', 'Lucía Méndez',
     '{bcrypt}$2a$10$GiMhw4MlFxkSt7CAZ.He8uLoppoOEvDUgfvxNJTawh3zsbLXdakIa', 'DOCENTE'),
    ('jorge.ramirez@escuela.local', 'Jorge Ramírez',
     '{bcrypt}$2a$10$GiMhw4MlFxkSt7CAZ.He8uLoppoOEvDUgfvxNJTawh3zsbLXdakIa', 'DOCENTE')
ON CONFLICT (correo) DO NOTHING;

-- Lucía tiene 1° A y 1° B; Jorge, 2° A
INSERT INTO asignaciones (docente_id, grado, grupo)
SELECT u.id, a.grado, a.grupo
FROM (VALUES ('lucia.mendez@escuela.local', 1, 'A'),
             ('lucia.mendez@escuela.local', 1, 'B'),
             ('jorge.ramirez@escuela.local', 2, 'A')) AS a (correo, grado, grupo)
JOIN usuarios u ON u.correo = a.correo
ON CONFLICT DO NOTHING;

INSERT INTO alumnos (matricula, nombre, apellidos, fecha_nacimiento, grado, grupo) VALUES
    ('A-001', 'Ana',       'López García',     '2020-03-14', 1, 'A'),
    ('A-002', 'Bruno',     'Hernández Ruiz',   '2020-07-02', 1, 'A'),
    ('A-003', 'Camila',    'Torres Vega',      '2019-11-23', 1, 'A'),
    ('A-004', 'Diego',     'Martínez Sol',     '2020-01-30', 1, 'A'),
    ('A-005', 'Elena',     'Cruz Ortiz',       '2020-05-18', 1, 'B'),
    ('A-006', 'Fernando',  'Reyes Luna',       '2019-12-09', 1, 'B'),
    ('A-007', 'Gabriela',  'Morales Pino',     '2020-08-25', 1, 'B'),
    ('A-008', 'Héctor',    'Jiménez Paz',      '2019-02-11', 2, 'A'),
    ('A-009', 'Isabel',    'Navarro Gil',      '2018-10-04', 2, 'A'),
    ('A-010', 'Joaquín',   'Castillo Mora',    '2019-04-27', 2, 'A'),
    ('A-011', 'Karla',     'Flores Ibarra',    '2018-12-15', 2, 'B'),
    ('A-012', 'Leonardo',  'Vargas Ríos',      '2017-06-08', 3, 'A')
ON CONFLICT (matricula) DO NOTHING;

-- Calificaciones del primer periodo de 1° A
INSERT INTO calificaciones (alumno_id, materia, periodo, calificacion)
SELECT al.id, c.materia, 1, c.calificacion
FROM (VALUES ('A-001', 'ESPANOL', 9.5), ('A-001', 'MATEMATICAS', 10.0), ('A-001', 'CIENCIAS', 9.0),
             ('A-002', 'ESPANOL', 8.0), ('A-002', 'MATEMATICAS', 7.5),  ('A-002', 'CIENCIAS', 8.5),
             ('A-003', 'ESPANOL', 6.0), ('A-003', 'MATEMATICAS', 5.0),  ('A-003', 'CIENCIAS', 7.0),
             ('A-004', 'ESPANOL', 9.0), ('A-004', 'MATEMATICAS', 8.5),  ('A-004', 'CIENCIAS', 9.5))
     AS c (matricula, materia, calificacion)
JOIN alumnos al ON al.matricula = c.matricula
ON CONFLICT DO NOTHING;
```

- **`R__`**: una migración **repetible**. Flyway la vuelve a ejecutar cada vez que cambia su contenido, así que tiene que poder correr varias veces sin duplicar nada: por eso cada `INSERT` termina con **`ON CONFLICT DO NOTHING`** ("si ya existe, sáltatelo").
- **`INSERT … SELECT … JOIN (VALUES …)`**: las asignaciones necesitan el `id` de cada docente, que no sabes de antemano. `VALUES (…), (…)` crea una tabla al vuelo con los datos; el `JOIN` con `usuarios` encuentra cada `id` por su correo.
- Las contraseñas van como **hash** (las dos son `docente123`). Ese texto lo generó el mismo `PasswordEncoder` que usará la aplicación.

## Comprobarlo

Para ver que todo encaja, la página de inicio cuenta los registros:

```java title="src/main/java/com/tunombre/escuela/controlador/InicioControlador.java" en="escuela@l03"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.modelo.Rol;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.repositorio.CalificacionRepositorio;
import com.tunombre.escuela.repositorio.UsuarioRepositorio;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class InicioControlador {

    private final AlumnoRepositorio alumnos;
    private final UsuarioRepositorio usuarios;
    private final CalificacionRepositorio calificaciones;

    public InicioControlador(AlumnoRepositorio alumnos, UsuarioRepositorio usuarios,
                             CalificacionRepositorio calificaciones) {
        this.alumnos = alumnos;
        this.usuarios = usuarios;
        this.calificaciones = calificaciones;
    }

    @GetMapping("/")
    public String inicio(Model modelo) {
        modelo.addAttribute("totalAlumnos", alumnos.count());
        modelo.addAttribute("totalDocentes", usuarios.countByRol(Rol.DOCENTE));
        modelo.addAttribute("totalCalificaciones", calificaciones.count());
        return "inicio";
    }
}
```

```html title="src/main/resources/templates/inicio.html" en="escuela@l03" fragmento
<div class="tarjetas">
    <div class="tarjeta"><strong th:text="${totalAlumnos}">0</strong> alumnos</div>
```

Al arrancar con el perfil `dev`, Flyway crea las tablas y carga los datos; luego Hibernate valida las entidades contra el esquema (`ddl-auto=validate`):

```consola
$ psql -h localhost -U curso -d escuela -c "SELECT grado, grupo, count(*) AS alumnos FROM alumnos GROUP BY grado, grupo ORDER BY grado, grupo"
 grado | grupo | alumnos
-------+-------+---------
     1 | A     |       4
     1 | B     |       3
     2 | A     |       3
     2 | B     |       1
     3 | A     |       1
(5 filas)
$ psql -h localhost -U curso -d escuela -c "SELECT u.nombre, a.grado, a.grupo FROM asignaciones a JOIN usuarios u ON u.id = a.docente_id ORDER BY u.nombre, a.grado, a.grupo"
    nombre     | grado | grupo
---------------+-------+-------
 Jorge Ramírez |     2 | A
 Lucía Méndez  |     1 | A
 Lucía Méndez  |     1 | B
(3 filas)
$ psql -h localhost -U curso -d escuela -c "INSERT INTO alumnos (matricula, nombre, apellidos, fecha_nacimiento, grado, grupo) VALUES ('A-099', 'Prueba', 'Inválida', '2020-01-01', 7, 'A')"
ERROR:  new row for relation "alumnos" violates check constraint "alumnos_grado_check"
DETALLE:  Failing row contains (13, A-099, Prueba, Inválida, 2020-01-01, 7, A).
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-11T10:58:29.033-06:00  INFO 12812 --- [escuela] [           main] o.f.core.internal.command.DbMigrate      : Migrating schema "public" to version "1 - esquema"
2026-12-11T10:58:29.085-06:00  INFO 12812 --- [escuela] [           main] o.f.core.internal.command.DbMigrate      : Migrating schema "public" with repeatable migration "datos de ejemplo"
2026-12-11T10:58:29.103-06:00  INFO 12812 --- [escuela] [           main] o.f.core.internal.command.DbMigrate      : Successfully applied 2 migrations to schema "public", now at version v1 (execution time 00:00.054s)
2026-12-11T10:58:30.399-06:00  INFO 12812 --- [escuela] [           main] c.tunombre.escuela.EscuelaApplication    : Started EscuelaApplication in 2.959 seconds (process running for 3.312)
```

La última consulta demuestra el `CHECK`: un alumno de 7° no entra a la base, venga de donde venga.

> [!aviso] Si Hibernate no está de acuerdo
>
> Con `ddl-auto=validate`, si una entidad no coincide con la tabla (un campo que no existe, un tipo distinto), la aplicación **no arranca** y el error dice cuál. Por ejemplo, si la columna `grupo` fuera `CHAR(1)` en lugar de `VARCHAR(1)`, Hibernate se quejaría de que encontró `bpchar` donde esperaba `varchar`. Es una gran ayuda: los errores de esquema aparecen al arrancar, no cuando un usuario abre una página.

> [!resumen] En resumen
>
> El esquema completo va en `V1__esquema.sql`, con las reglas también en la base: `CHECK`, `UNIQUE` de varias columnas, llaves foráneas con `ON DELETE CASCADE`, `NUMERIC` para calificaciones y `TIMESTAMPTZ` para fechas. Cada tabla tiene su entidad; los `enum` se guardan por nombre (`EnumType.STRING`), las relaciones son `@ManyToOne` perezosas, y los métodos calculados (`getGradoYGrupo()`) centralizan el formato. Los datos de ejemplo van en una migración repetible `R__` que solo carga el perfil `dev`, escrita para poder correr muchas veces (`ON CONFLICT DO NOTHING`).

> [!ejercicio] Practica
>
> 1. Desde `psql`, intenta insertar una calificación de `10.5`, y otra repetida (mismo alumno, materia y periodo). Lee cada error.
> 2. Borra a la alumna `A-001` desde `psql` y comprueba que sus calificaciones desaparecieron. (Vuelve a crearla reiniciando con el perfil `dev`… ¿por qué no reaparece? Pista: ¿cambió el contenido de `R__datos_de_ejemplo.sql`?)
> 3. Agrega a los datos de ejemplo un docente más, con 3° A, y comprueba que Flyway vuelve a ejecutar la migración repetible.

---
titulo: "La base de datos con JPA"
resumen: "Guarda los contactos en PostgreSQL sin escribir SQL: el *starter* de Spring Data JPA, la conexión en `application.properties`, el contacto como `@Entity`, un repositorio que es solo una interfaz (`JpaRepository`) y consultas que salen del nombre del método."
minutos: 25
orden: 9
---

Hasta ahora, al reiniciar la aplicación los contactos vuelven a ser los tres de siempre: viven en un `Map` en memoria. Es hora de guardarlos en PostgreSQL, como hiciste con JDBC en el módulo de bases de datos… pero esta vez sin escribir `PreparedStatement`, ni `ResultSet`, ni el SQL de los casos comunes.

## Qué es JPA

- **JPA** (*Jakarta Persistence*) es el estándar de Java para **mapear** objetos a tablas: tú dices "esta clase es la tabla `contactos` y este campo es su columna `nombre`", y JPA escribe el SQL para guardar, leer, actualizar y borrar.
- **Hibernate** es la implementación de JPA que usa Spring Boot. Es la que de verdad genera el SQL y habla con JDBC.
- **Spring Data JPA** va un paso más allá: escribes **solo una interfaz** y Spring crea la clase que la implementa.

Debajo de todo sigue estando JDBC, el *driver* de PostgreSQL y un *pool* de conexiones (HikariCP, el mismo que usaste a mano). Lo que aprendiste en el módulo de bases de datos no se pierde: es lo que pasa por dentro, y lo necesitarás para entender los errores.

## La base de datos

Crea la base de datos de la agenda (con el rol `curso` del módulo de bases de datos):

```consola
$ psql -h localhost -U postgres -c "CREATE DATABASE agenda OWNER curso"
CREATE DATABASE
```

(Usa el superusuario que tengas: en macOS con Homebrew suele ser tu propio usuario, así que basta `psql -d postgres -c …`.)

## Las dependencias

```kotlin title="build.gradle.kts" en="agenda@l09" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

- **`spring-boot-starter-data-jpa`** trae Hibernate, Spring Data JPA, HikariCP y el soporte de transacciones.
- **`org.postgresql:postgresql`** es el *driver* JDBC, `runtimeOnly` porque tu código nunca lo usa directamente. No lleva versión: la elige Spring Boot.

En start.spring.io son **Spring Data JPA** y **PostgreSQL Driver**.

## La conexión

```properties title="src/main/resources/application.properties" en="agenda@l09"
spring.application.name=agenda

# La sesión viaja solo en una cookie, nunca pegada a la URL (;jsessionid=…)
server.servlet.session.tracking-modes=cookie

# Un hilo virtual por petición
spring.threads.virtual.enabled=true

# Fechas y mensajes siempre en español de México, sin importar el navegador
spring.web.locale=es_MX
spring.web.locale-resolver=fixed

# La base de datos (la contraseña, de una variable de entorno; "curso" si no está definida)
spring.datasource.url=jdbc:postgresql://localhost:5432/agenda
spring.datasource.username=curso
spring.datasource.password=${AGENDA_BD_CONTRASENA:curso}

# Por ahora Hibernate crea y ajusta las tablas solo (en la siguiente lección lo hará Flyway)
spring.jpa.hibernate.ddl-auto=update
spring.jpa.open-in-view=false

# Propiedades propias de la aplicación (las lee AgendaPropiedades)
agenda.nombre=Mi agenda
agenda.contactos-por-pagina=10
```

- **`spring.datasource.*`**: la URL JDBC, el usuario y la contraseña. Con eso Spring Boot crea el *pool* de HikariCP solo.
- **`${AGENDA_BD_CONTRASENA:curso}`**: un valor puede leer otra propiedad o variable de entorno; lo que va después de `:` es el valor por omisión. En tu computadora la contraseña es `curso`; en un servidor defines la variable y el archivo no cambia.
- **`spring.jpa.hibernate.ddl-auto=update`**: Hibernate compara tus entidades con las tablas al arrancar y **crea** las que falten. Es cómodo para empezar, pero no sabe renombrar ni borrar columnas, ni migrar datos. En la siguiente lección lo reemplazarás por migraciones con Flyway.
- **`spring.jpa.open-in-view=false`**: por omisión, Spring deja abierta la conexión con la base de datos hasta que termina de dibujarse la vista. Es una comodidad que esconde consultas y retiene conexiones más tiempo; desactívalo desde el principio (Spring Boot incluso avisa en el registro si no lo haces).

Y en el perfil de desarrollo, que muestre el SQL que genera Hibernate:

```properties title="src/main/resources/application-dev.properties" en="agenda@l09"
# Perfil "dev": se activa con --spring.profiles.active=dev o SPRING_PROFILES_ACTIVE=dev
agenda.nombre=Mi agenda (desarrollo)
logging.level.com.tunombre.agenda=DEBUG

# Muestra el SQL que genera Hibernate
logging.level.org.hibernate.SQL=DEBUG
```

## El contacto, ahora una entidad

```java title="src/main/java/com/tunombre/agenda/modelo/Contacto.java" en="agenda@l09"
package com.tunombre.agenda.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

@Entity
@Table(name = "contactos")
public class Contacto {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nombre;
    private String telefono;
    private String correo;
    private LocalDate cumpleanos;

    /** JPA necesita un constructor sin parámetros. */
    protected Contacto() {}

    public Contacto(String nombre, String telefono, String correo, LocalDate cumpleanos) {
        this.nombre = nombre;
        this.telefono = telefono;
        this.correo = correo;
        this.cumpleanos = cumpleanos;
    }

    public Long getId() {
        return id;
    }

    public String getNombre() {
        return nombre;
    }

    public void setNombre(String nombre) {
        this.nombre = nombre;
    }

    public String getTelefono() {
        return telefono;
    }

    public void setTelefono(String telefono) {
        this.telefono = telefono;
    }

    public String getCorreo() {
        return correo;
    }

    public void setCorreo(String correo) {
        this.correo = correo;
    }

    public LocalDate getCumpleanos() {
        return cumpleanos;
    }

    public void setCumpleanos(LocalDate cumpleanos) {
        this.cumpleanos = cumpleanos;
    }
}
```

- **`@Entity`** dice que la clase se guarda en una tabla, y **`@Table(name = "contactos")`** cuál. Sin `@Table`, la tabla se llamaría `contacto`.
- **`@Id`** marca la llave primaria y **`@GeneratedValue(strategy = IDENTITY)`** dice que la genera PostgreSQL (una columna `GENERATED … AS IDENTITY`, como el `SERIAL` que ya conoces).
- Cada campo es una columna con el mismo nombre. `LocalDate` se vuelve `date`; `String`, `varchar(255)`.

¿Por qué ya no es un *record*? Porque JPA necesita cosas que un *record* no permite:

1. Un **constructor sin parámetros** (puede ser `protected`), para crear el objeto antes de llenarlo con lo que leyó de la base de datos.
2. Campos **que cambian**: al editar un contacto, lo lees, le cambias el nombre con `setNombre` y lo guardas. Además, el `id` no existe hasta que PostgreSQL lo genera.

Las entidades son clases normales con *getters* y *setters*. Nota que el `id` no tiene *setter*: nadie debe cambiarlo.

## El repositorio: solo una interfaz

```java title="src/main/java/com/tunombre/agenda/repositorio/ContactoRepositorio.java" en="agenda@l09"
package com.tunombre.agenda.repositorio;

import com.tunombre.agenda.modelo.Contacto;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContactoRepositorio extends JpaRepository<Contacto, Long> {

    List<Contacto> findAllByOrderByNombre();

    List<Contacto> findByNombreContainingIgnoreCaseOrderByNombre(String texto);
}
```

Eso es todo. No hay clase que la implemente: al arrancar, Spring Data **crea una** y la registra como bean. Al extender `JpaRepository<Contacto, Long>` (la entidad y el tipo de su `id`) ya tienes, entre otros:

| Método | SQL que genera (más o menos) |
| --- | --- |
| `save(contacto)` | `INSERT` si no tiene `id`, `UPDATE` si ya tiene |
| `findById(id)` | `SELECT … WHERE id = ?`, en un `Optional` |
| `findAll()` | `SELECT …` |
| `existsById(id)` | `SELECT count(…) WHERE id = ?` |
| `count()` | `SELECT count(*)` |
| `deleteById(id)` | `DELETE … WHERE id = ?` |

### Consultas con el nombre del método

Los dos métodos que agregaste no tienen código. Spring Data **lee su nombre** y arma la consulta:

- `findAllByOrderByNombre()` → todos, ordenados por `nombre`.
- `findByNombreContainingIgnoreCaseOrderByNombre(texto)` → `WHERE lower(nombre) LIKE lower('%' || ? || '%') ORDER BY nombre`.

Las palabras se combinan: `findByCorreo`, `findByNombreAndTelefono`, `findByCumpleanosBefore(fecha)`, `findByCorreoIsNull()`, `countByNombreStartingWith(letra)`, `existsByTelefono(tel)`, `findFirst5ByOrderByIdDesc()`… Si escribes mal un campo (`findByNombr`), la aplicación **no arranca** y te dice qué propiedad no existe. En la lección de consultas verás qué hacer cuando el nombre se vuelve demasiado largo.

## El servicio, con el repositorio

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l09"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.formulario.ContactoFormulario;
import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.repositorio.ContactoRepositorio;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class ContactoServicio {

    private final ContactoRepositorio repositorio;

    public ContactoServicio(ContactoRepositorio repositorio) {
        this.repositorio = repositorio;
    }

    public List<Contacto> listar() {
        return repositorio.findAllByOrderByNombre();
    }

    public List<Contacto> buscar(String texto) {
        return repositorio.findByNombreContainingIgnoreCaseOrderByNombre(texto);
    }

    public Optional<Contacto> porId(Long id) {
        return repositorio.findById(id);
    }

    public Contacto agregar(ContactoFormulario datos) {
        return repositorio.save(new Contacto(datos.nombre(), datos.telefono(), datos.correo(), datos.cumpleanos()));
    }

    public Optional<Contacto> actualizar(Long id, ContactoFormulario datos) {
        return repositorio.findById(id).map(contacto -> {
            contacto.setNombre(datos.nombre());
            contacto.setTelefono(datos.telefono());
            contacto.setCorreo(datos.correo());
            contacto.setCumpleanos(datos.cumpleanos());
            return repositorio.save(contacto);
        });
    }

    public boolean eliminar(Long id) {
        if (!repositorio.existsById(id)) {
            return false;
        }
        repositorio.deleteById(id);
        return true;
    }

    public long total() {
        return repositorio.count();
    }
}
```

Fíjate en lo que **no** cambió: los controladores siguen llamando `contactos.listar()`, `contactos.agregar(formulario)`… Solo cambió **cómo** guarda el servicio. Por eso existe la capa de servicios.

- **Actualizar** es leer, cambiar con los *setters* y `save`.
- Ya no hay contactos de ejemplo en el constructor: la base de datos empieza vacía.
- `total()` ahora devuelve `long`, porque así lo devuelve `count()`.

En el controlador solo cambia cómo se leen los datos del contacto: `nuevo.getNombre()` en lugar de `nuevo.nombre()`. Las plantillas **no cambian**: en Thymeleaf, `${contacto.nombre}` funciona igual con un *record* que con un *getter* `getNombre()`.

## Probarlo

Arranca con el perfil `dev` y agrega dos contactos:

```consola
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "nombre=Ana Pérez&telefono=222 123 4567&correo=ana@ejemplo.com&cumpleanos=1990-03-14" http://localhost:8080/contactos
302 http://localhost:8080/contactos/1
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "nombre=Luis Gómez&telefono=222 765 4321&correo=luis@ejemplo.com" http://localhost:8080/contactos
302 http://localhost:8080/contactos/2
$ curl -s http://localhost:8080/api/contactos
[{"nombre":"Ana Pérez","telefono":"222 123 4567","correo":"ana@ejemplo.com","cumpleanos":"1990-03-14","id":1},{"nombre":"Luis Gómez","telefono":"222 765 4321","correo":"luis@ejemplo.com","cumpleanos":null,"id":2}]
$ psql -h localhost -U curso -d agenda -c "SELECT * FROM contactos"
 id |      correo      | cumpleanos |   nombre   |   telefono
----+------------------+------------+------------+--------------
  1 | ana@ejemplo.com  | 1990-03-14 | Ana Pérez  | 222 123 4567
  2 | luis@ejemplo.com |            | Luis Gómez | 222 765 4321
(2 filas)
$ psql -h localhost -U curso -d agenda -c "\d contactos"
                                     Tabla «public.contactos»
  Columna   |          Tipo          | Ordenamiento | Nulable  |           Por omisión
------------+------------------------+--------------+----------+----------------------------------
 id         | bigint                 |              | not null | generated by default as identity
 correo     | character varying(255) |              |          |
 cumpleanos | date                   |              |          |
 nombre     | character varying(255) |              |          |
 telefono   | character varying(255) |              |          |
Índices:
    "contactos_pkey" PRIMARY KEY, btree (id)
```

En el registro se ve el trabajo de Hibernate: el *pool* que se conecta, la tabla que crea porque no existía, y el SQL de cada petición (los `?` son los parámetros, como en tus `PreparedStatement`):

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T12:34:25.011-06:00  INFO 20101 --- [agenda] [           main] com.zaxxer.hikari.HikariDataSource       : HikariPool-1 - Start completed.
	Database version: 18.7
2026-12-10T12:34:25.441-06:00 DEBUG 20101 --- [agenda] [           main] org.hibernate.SQL                        : create table contactos (id bigint generated by default as identity, correo varchar(255), cumpleanos date, nombre varchar(255), telefono varchar(255), primary key (id))
2026-12-10T12:34:25.802-06:00 DEBUG 20101 --- [agenda] [omcat-handler-1] org.hibernate.SQL                        : insert into contactos (correo,cumpleanos,nombre,telefono) values (?,?,?,?)
2026-12-10T12:34:25.844-06:00 DEBUG 20101 --- [agenda] [omcat-handler-3] org.hibernate.SQL                        : insert into contactos (correo,cumpleanos,nombre,telefono) values (?,?,?,?)
2026-12-10T12:34:26.012-06:00 DEBUG 20101 --- [agenda] [omcat-handler-5] org.hibernate.SQL                        : select c1_0.id,c1_0.correo,c1_0.cumpleanos,c1_0.nombre,c1_0.telefono from contactos c1_0 order by c1_0.nombre
```

Detén la aplicación, vuelve a arrancarla y entra a `/contactos`: Ana y Luis siguen ahí.

> [!nota] El JSON cambió de orden
>
> La API ahora pone el `id` al final, porque Jackson lee las propiedades de la clase de otra forma que las de un *record*. Para el JSON da igual el orden, pero es una pista de algo más importante: la API está devolviendo **la entidad** tal cual, y cualquier campo que le agregues (una contraseña, una relación) saldría en el JSON. En el módulo de APIs devolverás *records* hechos para la respuesta.

> [!resumen] En resumen
>
> `spring-boot-starter-data-jpa` + el *driver* de PostgreSQL + `spring.datasource.*` y ya tienes conexión y *pool*. Una `@Entity` (clase con constructor vacío, `@Id`, `@GeneratedValue`, *getters* y *setters*) es una tabla. Un repositorio es una interfaz que extiende `JpaRepository<Entidad, TipoDelId>`: Spring la implementa, con `save`, `findById`, `findAll`, `count`, `deleteById`… y las consultas que describas en el nombre de un método. `ddl-auto=update` crea las tablas solo, por ahora; `open-in-view=false`, siempre.

> [!ejercicio] Practica
>
> 1. Agrega al repositorio `List<Contacto> findByCumpleanosIsNotNullOrderByCumpleanos()` y úsalo en una página `/contactos/cumpleanos`.
> 2. Agrega `boolean existsByTelefono(String telefono)` y úsalo para no aceptar teléfonos repetidos (como el ejercicio de la lección de formularios, pero ahora contra la base de datos).
> 3. Escribe mal el nombre de un método (`findByNombr`) y arranca. Lee el error.
> 4. Agrega un campo `String notas` a la entidad y arranca con `ddl-auto=update`. ¿Qué hizo Hibernate con la tabla? Ahora renombra el campo a `apuntes` y arranca otra vez: ¿qué pasó con la columna vieja y con sus datos?

---
titulo: "Crear la API"
resumen: "Un proyecto nuevo, `escuela-api`, con su base de datos, el esquema y los datos de ejemplo; las entidades del control escolar, un *record* de respuesta que separa la API de la base, y el primer `@RestController`: la lista de alumnos y un alumno, en JSON."
minutos: 20
orden: 2
---

La API es un proyecto aparte del control escolar. Podría vivir dentro del mismo (las páginas en `/alumnos`, la API en `/api/alumnos`), y muchos sistemas lo hacen así. Aquí va separada para que veas con claridad qué cambia cuando quien te habla es otro programa, y porque se publica, se protege y se prueba distinto.

## Generar el proyecto

Esta vez sin Thymeleaf, sin correo y, por ahora, sin seguridad (llega en la lección 8):

```consola
$ curl https://start.spring.io/starter.zip \
    -d type=gradle-project-kotlin -d language=java -d bootVersion=4.2.0 -d javaVersion=27 \
    -d groupId=com.tunombre -d artifactId=escuela-api -d name=escuela-api \
    -d description="API REST del control escolar" -d packageName=com.tunombre.escuelaapi \
    -d dependencies=web,data-jpa,postgresql,flyway,validation,actuator \
    -o escuela-api.zip
$ unzip escuela-api.zip -d escuela-api
$ cd escuela-api
```

```kotlin title="build.gradle.kts" en="escuela-api@l02" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-actuator")
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.flywaydb:flyway-database-postgresql")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-actuator-test")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

Y su base de datos, con otra para las pruebas de la lección 9:

```consola
$ createdb -O curso escuela_api
$ createdb -O curso escuela_api_test
```

## La configuración

```properties title="src/main/resources/application.properties" en="escuela-api@l02"
spring.application.name=escuela-api

# Un hilo virtual por petición
spring.threads.virtual.enabled=true

# La base de datos (la contraseña, de una variable de entorno; "curso" si no está definida)
spring.datasource.url=jdbc:postgresql://localhost:5432/escuela_api
spring.datasource.username=curso
spring.datasource.password=${ESCUELA_BD_CONTRASENA:curso}

# Las tablas las crea Flyway; Hibernate solo revisa que coincidan con las entidades
spring.jpa.hibernate.ddl-auto=validate
spring.jpa.open-in-view=false

# Sin el perfil dev no existen los datos de ejemplo (db/datos): que Flyway no se queje si la base ya los tiene
spring.flyway.ignore-migration-patterns=repeatable:missing

# Actuator: solo la salud
management.endpoints.web.exposure.include=health
```

Lo mismo que en el control escolar, menos lo que una API no usa: no hay sesión, ni páginas, ni nombre de la escuela que mostrar. El perfil `dev` carga los datos de ejemplo:

```properties title="src/main/resources/application-dev.properties" en="escuela-api@l02"
# Perfil "dev": se activa con --spring.profiles.active=dev

# En desarrollo, además de las migraciones, carga los datos de ejemplo
spring.flyway.locations=classpath:db/migration,classpath:db/datos
```

## El esquema y los datos

Por ahora, solo alumnos y calificaciones. Los usuarios llegan con la seguridad, en la lección 8, en una migración `V2`:

```sql title="src/main/resources/db/migration/V1__esquema.sql" en="escuela-api@l02"
-- Los alumnos y sus calificaciones: las mismas reglas que en el control escolar
CREATE TABLE alumnos (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula        VARCHAR(10)  NOT NULL UNIQUE,
    nombre           VARCHAR(80)  NOT NULL,
    apellidos        VARCHAR(80)  NOT NULL,
    fecha_nacimiento DATE         NOT NULL,
    grado            INTEGER      NOT NULL CHECK (grado BETWEEN 1 AND 6),
    grupo            VARCHAR(1)   NOT NULL CHECK (grupo IN ('A', 'B', 'C'))
);

CREATE INDEX alumnos_grupo ON alumnos (grado, grupo);

CREATE TABLE calificaciones (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    alumno_id    BIGINT       NOT NULL REFERENCES alumnos (id) ON DELETE CASCADE,
    materia      VARCHAR(20)  NOT NULL,
    periodo      INTEGER      NOT NULL CHECK (periodo BETWEEN 1 AND 3),
    calificacion NUMERIC(3,1) NOT NULL CHECK (calificacion BETWEEN 5 AND 10),
    UNIQUE (alumno_id, materia, periodo)
);
```

Los datos de ejemplo son los del control escolar: doce alumnos y las calificaciones de 1° A en el primer periodo (el archivo completo está en `db/datos/R__datos_de_ejemplo.sql`):

```sql title="src/main/resources/db/datos/R__datos_de_ejemplo.sql" en="escuela-api@l02" fragmento
INSERT INTO alumnos (matricula, nombre, apellidos, fecha_nacimiento, grado, grupo) VALUES
    ('A-001', 'Ana',       'López García',     '2020-03-14', 1, 'A'),
    ('A-002', 'Bruno',     'Hernández Ruiz',   '2020-07-02', 1, 'A'),
    ('A-003', 'Camila',    'Torres Vega',      '2019-11-23', 1, 'A'),
    ('A-004', 'Diego',     'Martínez Sol',     '2020-01-30', 1, 'A'),
```

## Las entidades

`Alumno`, `Calificacion` y `Materia` son **las mismas** del control escolar (las escribiste en [El esquema y las entidades](/cursos/java/proyecto-escuela/el-esquema-y-las-entidades.html)): cópialas al paquete `com.tunombre.escuelaapi.modelo`. El repositorio, por ahora, solo necesita la lista ordenada:

```java title="src/main/java/com/tunombre/escuelaapi/repositorio/AlumnoRepositorio.java" en="escuela-api@l02"
package com.tunombre.escuelaapi.repositorio;

import com.tunombre.escuelaapi.modelo.Alumno;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AlumnoRepositorio extends JpaRepository<Alumno, Long> {

    List<Alumno> findAllByOrderByApellidosAscNombreAsc();
}
```

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l02"
package com.tunombre.escuelaapi.servicio;

import com.tunombre.escuelaapi.modelo.Alumno;
import com.tunombre.escuelaapi.repositorio.AlumnoRepositorio;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AlumnoServicio {

    private final AlumnoRepositorio repositorio;

    public AlumnoServicio(AlumnoRepositorio repositorio) {
        this.repositorio = repositorio;
    }

    public List<Alumno> listar() {
        return repositorio.findAllByOrderByApellidosAscNombreAsc();
    }

    public Optional<Alumno> buscar(Long id) {
        return repositorio.findById(id);
    }
}
```

## Lo que ve el cliente: un *record* de respuesta

El controlador podría devolver la entidad `Alumno` tal cual, y Jackson la convertiría a JSON. Funciona, y es un error común:

- **La API queda pegada a la base de datos.** Si mañana renombras una columna o agregas un campo interno (quién lo dio de alta, una nota privada), cambia el JSON y se rompen los clientes, o se publica algo que no debía salir.
- **Las relaciones de JPA** se cargan de forma perezosa (*lazy*). Al convertir una entidad con relaciones, Jackson las recorre fuera de la transacción y falla, o peor, hace una consulta por cada una.

La solución es un *record* que describe **lo que la API promete**, y un método que lo arma a partir de la entidad:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoRespuesta.java" en="escuela-api@l02"
package com.tunombre.escuelaapi.api;

import com.tunombre.escuelaapi.modelo.Alumno;
import java.time.LocalDate;

/**
 * Un alumno, como lo ve quien usa la API. No es la entidad: la API decide qué campos muestra
 * y cómo se llaman, y la base de datos puede cambiar sin romper a nadie.
 */
public record AlumnoRespuesta(Long id, String matricula, String nombre, String apellidos,
                              LocalDate fechaNacimiento, int grado, String grupo) {

    public static AlumnoRespuesta de(Alumno alumno) {
        return new AlumnoRespuesta(alumno.getId(), alumno.getMatricula(), alumno.getNombre(), alumno.getApellidos(),
                alumno.getFechaNacimiento(), alumno.getGrado(), alumno.getGrupo());
    }
}
```

A estos objetos que solo transportan datos se les llama **DTO** (*Data Transfer Object*). Los de la API van en el paquete `api`, junto a sus controladores: son parte del contrato con los clientes.

## El controlador

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l02"
package com.tunombre.escuelaapi.api;

import com.tunombre.escuelaapi.servicio.AlumnoServicio;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Los alumnos, en /api/alumnos. Todo lo que devuelve se escribe como JSON. */
@RestController
@RequestMapping("/api/alumnos")
public class AlumnoApi {

    private final AlumnoServicio alumnos;

    public AlumnoApi(AlumnoServicio alumnos) {
        this.alumnos = alumnos;
    }

    @GetMapping
    public List<AlumnoRespuesta> lista() {
        return alumnos.listar().stream().map(AlumnoRespuesta::de).toList();
    }

    /** 200 con el alumno, o 404 sin cuerpo si no existe. */
    @GetMapping("/{id}")
    public ResponseEntity<AlumnoRespuesta> uno(@PathVariable Long id) {
        return ResponseEntity.of(alumnos.buscar(id).map(AlumnoRespuesta::de));
    }
}
```

- **`@RestController`** es `@Controller` más `@ResponseBody`: lo que devuelve cada método **no es el nombre de una plantilla**, es el cuerpo de la respuesta. Jackson lo convierte a JSON y pone `Content-Type: application/json`.
- **`@RequestMapping("/api/alumnos")`** en la clase es el prefijo de todas sus rutas.
- **`ResponseEntity`** es la respuesta completa: código, encabezados y cuerpo. **`ResponseEntity.of(optional)`** responde `200` con el alumno si el `Optional` tiene algo, y `404` sin cuerpo si está vacío.
- La clase se llama `AlumnoApi`, no `AlumnoControlador`, para distinguirla a simple vista de los controladores de páginas.

## Probarla

```consola
$ curl -s http://localhost:8080/api/alumnos | jq '.[0:2]'
[
  {
    "id": 10,
    "matricula": "A-010",
    "nombre": "Joaquín",
    "apellidos": "Castillo Mora",
    "fechaNacimiento": "2019-04-27",
    "grado": 2,
    "grupo": "A"
  },
  {
    "id": 5,
    "matricula": "A-005",
    "nombre": "Elena",
    "apellidos": "Cruz Ortiz",
    "fechaNacimiento": "2020-05-18",
    "grado": 1,
    "grupo": "B"
  }
]
$ curl -i http://localhost:8080/api/alumnos/3
HTTP/1.1 200
Content-Type: application/json
Transfer-Encoding: chunked
Date: Fri, 11 Dec 2026 17:33:31 GMT

{"id":3,"matricula":"A-003","nombre":"Camila","apellidos":"Torres Vega","fechaNacimiento":"2019-11-23","grado":1,"grupo":"A"}
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/alumnos/999
404
$ curl -s http://localhost:8080/api/alumnos/abc | jq
{
  "timestamp": "2026-12-11T17:33:31.417Z",
  "status": 400,
  "error": "Bad Request",
  "path": "/api/alumnos/abc"
}
```

- La lista viene **ordenada por apellidos** y `jq '.[0:2]'` muestra solo los dos primeros.
- La fecha sale como `"2019-11-23"`, el formato ISO 8601: Jackson lo usa para `LocalDate` sin que se lo pidas. Es el formato que cualquier lenguaje sabe leer.
- El alumno 999 no existe: `404`.
- Con `abc` en lugar de un número, Spring no puede convertir el id y responde `400`, con el formato de error propio de Spring Boot. Ese formato **no es estándar**, dice poco y está en inglés. Lo cambiarás en la lección 4.

> [!resumen] En resumen
>
> Una API va bien en un proyecto propio, generado sin las piezas de páginas. Un **`@RestController`** devuelve datos, no plantillas: Jackson convierte lo que regresa cada método a JSON. Las entidades no se exponen: un *record* de respuesta (un **DTO**) define lo que la API promete, y se arma con un método `de(entidad)`. **`ResponseEntity.of(optional)`** responde `200` o `404`.

> [!ejercicio] Practica
>
> 1. Agrega a `AlumnoRespuesta` un campo `gradoYGrupo` con el texto `"1° A"` (la entidad ya tiene `getGradoYGrupo()`). ¿Qué cambia para los clientes que ya usaban la API? ¿Y si en lugar de agregar un campo quitaras uno?
> 2. Devuelve por un momento la entidad `Alumno` en lugar del *record* y compara el JSON. ¿Qué pasaría si `Alumno` tuviera una lista de calificaciones con `@OneToMany`?
> 3. Pide `curl -i -H "Accept: application/xml" http://localhost:8080/api/alumnos/3`. ¿Qué código responde y por qué?

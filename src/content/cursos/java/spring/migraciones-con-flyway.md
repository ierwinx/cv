---
titulo: "Migraciones con Flyway"
resumen: "Las tablas se crean con archivos SQL numerados (`V1__…`, `V2__…`) que Flyway aplica en orden y una sola vez, en cada computadora y servidor. Hibernate pasa a solo validar (`ddl-auto=validate`) y los datos de ejemplo se cargan solo en desarrollo con una migración repetible."
minutos: 20
orden: 10
---

En la lección anterior, Hibernate creó la tabla solo. Funciona en tu computadora, pero piensa en el día que la aplicación esté en un servidor con datos reales y necesites cambiar algo: renombrar una columna, hacer obligatorio un campo, agregar una restricción. `ddl-auto=update` no sabe hacer nada de eso, y no hay registro de qué cambió ni cuándo.

La solución profesional son las **migraciones**: cada cambio a la base de datos es un archivo SQL con un número de versión, guardado en git junto al código. Una herramienta lleva la cuenta de cuáles ya se aplicaron en cada base de datos y aplica las que falten, en orden. En Java, la más usada es **Flyway**.

## Agregar Flyway

```kotlin title="build.gradle.kts" en="agenda@l10" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	runtimeOnly("org.flywaydb:flyway-database-postgresql")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

- **`spring-boot-starter-flyway`**: Flyway y su integración con Spring Boot. Si está, Spring lo ejecuta **al arrancar**, antes de que Hibernate y tus servicios toquen la base de datos.
- **`flyway-database-postgresql`**: el soporte de Flyway para PostgreSQL (cada base de datos viene en su propio módulo).

En start.spring.io es **Flyway Migration**.

## Las migraciones

Van en `src/main/resources/db/migration`, y el nombre tiene una forma fija: **`V<versión>__<descripción>.sql`**, con **dos** guiones bajos.

```sql title="src/main/resources/db/migration/V1__crear_contactos.sql" en="agenda@l10"
CREATE TABLE contactos (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre     VARCHAR(80)  NOT NULL,
    telefono   VARCHAR(20)  NOT NULL,
    correo     VARCHAR(120),
    cumpleanos DATE
);
```

Ahora **tú** decides cómo es la tabla, igual que en el módulo de bases de datos: límites de longitud, `NOT NULL` en lo obligatorio, y `GENERATED ALWAYS AS IDENTITY`, que no deja que nadie escriba un `id` a mano.

```sql title="src/main/resources/db/migration/V2__telefono_unico.sql" en="agenda@l10"
-- No puede haber dos contactos con el mismo teléfono
ALTER TABLE contactos ADD CONSTRAINT contactos_telefono_unico UNIQUE (telefono);
```

Una segunda migración, para un cambio posterior: la base de datos no acepta dos contactos con el mismo teléfono.

Las reglas de oro:

1. **Una migración aplicada no se modifica nunca.** Flyway guarda un *checksum* de cada archivo; si lo cambias, la aplicación no arranca. Si te equivocaste, el arreglo es **otra** migración (`V3__…`).
2. Cada cambio nuevo es un archivo nuevo con el siguiente número.
3. Las migraciones van en git con el código: quien baje el proyecto tiene la base de datos al día en cuanto arranca.

## Hibernate solo revisa

```properties title="src/main/resources/application.properties" en="agenda@l10"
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

# Las tablas las crea Flyway (db/migration); Hibernate solo revisa que coincidan con las entidades
spring.jpa.hibernate.ddl-auto=validate

# Sin el perfil dev no existen los datos de ejemplo (db/datos): que Flyway no se queje si la base ya los tiene
spring.flyway.ignore-migration-patterns=repeatable:missing
spring.jpa.open-in-view=false

# Propiedades propias de la aplicación (las lee AgendaPropiedades)
agenda.nombre=Mi agenda
agenda.contactos-por-pagina=10
```

Con **`ddl-auto=validate`**, Hibernate ya no toca las tablas: al arrancar, revisa que cada entidad coincida con su tabla y, si no, la aplicación no arranca. Por ejemplo, si le agregas a `Contacto` un campo `notas` y se te olvida la migración:

```texto
Schema validation: missing column [notas] in table [contactos]
```

Es un aviso que agradecerás: sin él, el error aparecería a la mitad de una petición. (La otra propiedad nueva se explica más abajo.)

## Datos de ejemplo, solo en desarrollo

Al desarrollar conviene tener contactos para probar, pero no deben llegar a producción. La solución: una carpeta aparte, que solo el perfil `dev` agrega a las ubicaciones de Flyway:

```properties title="src/main/resources/application-dev.properties" en="agenda@l10"
# Perfil "dev": se activa con --spring.profiles.active=dev o SPRING_PROFILES_ACTIVE=dev
agenda.nombre=Mi agenda (desarrollo)
logging.level.com.tunombre.agenda=DEBUG

# Muestra el SQL que genera Hibernate
logging.level.org.hibernate.SQL=DEBUG

# En desarrollo, además de las migraciones, carga los contactos de ejemplo
spring.flyway.locations=classpath:db/migration,classpath:db/datos
```

```sql title="src/main/resources/db/datos/R__contactos_de_ejemplo.sql" en="agenda@l10"
-- Datos de ejemplo para desarrollar. Solo se cargan con el perfil dev.
INSERT INTO contactos (nombre, telefono, correo, cumpleanos) VALUES
    ('Ana Pérez',  '222 123 4567', 'ana@ejemplo.com',   '1990-03-14'),
    ('Luis Gómez', '222 765 4321', 'luis@ejemplo.com',  NULL),
    ('Sofía Ruiz', '55 1234 5678', 'sofia@ejemplo.com', '1985-12-24')
ON CONFLICT (telefono) DO NOTHING;
```

- Una migración que empieza con **`R__`** es **repetible**: no tiene versión, se aplica después de las versionadas y **se vuelve a aplicar cada vez que cambia su contenido**. Así puedes agregar contactos de ejemplo cuando quieras.
- Como puede correr más de una vez, el `INSERT` debe tolerarlo: **`ON CONFLICT (telefono) DO NOTHING`** ignora las filas cuyo teléfono ya existe (gracias a la restricción de `V2`).

¿Y la propiedad `spring.flyway.ignore-migration-patterns=repeatable:missing` de `application.properties`? Si arrancas **sin** el perfil `dev` sobre una base que ya tiene aplicados los datos de ejemplo, Flyway encuentra en su registro una migración que no está entre sus archivos y se niega a arrancar:

```texto
Validate failed: Migrations have failed validation
Detected applied migration not resolved locally: contactos de ejemplo.
```

Esa propiedad le dice que una migración repetible ausente no es un problema.

## La base de datos tiene que estar vacía

Si arrancas con Flyway sobre la base de la lección anterior, donde Hibernate ya creó la tabla, Flyway se detiene:

```texto
Found non-empty schema(s) "public" but no schema history table. Use baseline() or set baselineOnMigrate to true to initialize the schema history table.
```

Flyway no sabe qué hay en una base de datos que él no creó, así que no se arriesga. Con una base de datos de producción que ya existía antes de usar Flyway, se usa ese *baseline* (marcar el estado actual como la versión 1). Aquí, como solo hay datos de prueba, lo más sencillo es empezar de cero:

```consola
$ psql -h localhost -U curso -d agenda -c "DROP TABLE contactos"
DROP TABLE
```

## Probarlo

```consola
$ psql -h localhost -U curso -d agenda -c "SELECT installed_rank, version, description, script, success FROM flyway_schema_history"
 installed_rank | version |     description      |           script            | success
----------------+---------+----------------------+-----------------------------+---------
              1 | 1       | crear contactos      | V1__crear_contactos.sql     | t
              2 | 2       | telefono unico       | V2__telefono_unico.sql      | t
              3 |         | contactos de ejemplo | R__contactos_de_ejemplo.sql | t
(3 filas)
$ curl -s http://localhost:8080/api/contactos
[{"nombre":"Ana Pérez","telefono":"222 123 4567","correo":"ana@ejemplo.com","cumpleanos":"1990-03-14","id":1},{"nombre":"Luis Gómez","telefono":"222 765 4321","correo":"luis@ejemplo.com","cumpleanos":null,"id":2},{"nombre":"Sofía Ruiz","telefono":"55 1234 5678","correo":"sofia@ejemplo.com","cumpleanos":"1985-12-24","id":3}]
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T12:40:42.378-06:00  INFO 20773 --- [agenda] [           main] org.flywaydb.core.FlywayExecutor         : Database: jdbc:postgresql://localhost:5432/agenda (PostgreSQL 18.7)
2026-12-10T12:40:42.412-06:00  INFO 20773 --- [agenda] [           main] o.f.c.i.s.JdbcTableSchemaHistory         : Schema history table "public"."flyway_schema_history" does not exist yet
2026-12-10T12:40:42.414-06:00  INFO 20773 --- [agenda] [           main] o.f.core.internal.command.DbValidate     : Successfully validated 3 migrations (execution time 00:00.013s)
2026-12-10T12:40:42.423-06:00  INFO 20773 --- [agenda] [           main] o.f.c.i.s.JdbcTableSchemaHistory         : Creating Schema History table "public"."flyway_schema_history" ...
2026-12-10T12:40:42.457-06:00  INFO 20773 --- [agenda] [           main] o.f.core.internal.command.DbMigrate      : Migrating schema "public" to version "1 - crear contactos"
2026-12-10T12:40:42.470-06:00  INFO 20773 --- [agenda] [           main] o.f.core.internal.command.DbMigrate      : Migrating schema "public" to version "2 - telefono unico"
2026-12-10T12:40:42.477-06:00  INFO 20773 --- [agenda] [           main] o.f.core.internal.command.DbMigrate      : Migrating schema "public" with repeatable migration "contactos de ejemplo"
2026-12-10T12:40:42.484-06:00  INFO 20773 --- [agenda] [           main] o.f.core.internal.command.DbMigrate      : Successfully applied 3 migrations to schema "public", now at version v2 (execution time 00:00.010s)
```

Flyway creó su tabla de registro, **`flyway_schema_history`**, y aplicó las tres migraciones en orden. Si arrancas otra vez, no hace nada:

```consola
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/contactos
200
```

```consola
$ ./gradlew bootRun
…
2026-12-10T12:40:47.149-06:00  INFO 20813 --- [agenda] [           main] o.f.core.internal.command.DbValidate     : Successfully validated 3 migrations (execution time 00:00.013s)
2026-12-10T12:40:47.163-06:00  INFO 20813 --- [agenda] [           main] o.f.core.internal.command.DbMigrate      : Schema "public" is up to date. No migration necessary.
```

### Lo que todavía falta

¿Qué pasa si agregas un contacto con un teléfono que ya existe?

```consola
$ curl -s -o /dev/null -w "%{http_code}\n" -d "nombre=Ana Repetida&telefono=222 123 4567" http://localhost:8080/contactos
500
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T12:40:52.700-06:00  WARN 20849 --- [agenda] [omcat-handler-1] org.hibernate.orm.jdbc.error             : ERROR: duplicate key value violates unique constraint "contactos_telefono_unico"
2026-12-10T12:40:52.706-06:00 ERROR 20849 --- [agenda] [omcat-handler-1] o.a.c.c.C.[.[.[/].[dispatcherServlet]    : Servlet.service() for servlet [dispatcherServlet] in context with path [] threw exception [Request processing failed: org.springframework.dao.DataIntegrityViolationException: could not execute statement [ERROR: duplicate key value violates unique constraint "contactos_telefono_unico"
org.postgresql.util.PSQLException: ERROR: duplicate key value violates unique constraint "contactos_telefono_unico"
```

La restricción hizo su trabajo: el dato repetido **no** entró. Pero la persona ve una página de error 500. En la lección de errores convertirás esto en un mensaje junto al campo del teléfono.

> [!consejo] ¿Y si quiero empezar de cero?
>
> En desarrollo, para volver a crear todo: `DROP SCHEMA public CASCADE; CREATE SCHEMA public;` en `psql` y arrancar otra vez. Flyway aplica todo desde `V1`. Nunca en producción.

> [!resumen] En resumen
>
> Con `spring-boot-starter-flyway` y `flyway-database-postgresql`, Spring aplica al arrancar los archivos de `db/migration` (`V1__descripcion.sql`, `V2__…`) que falten, en orden, y lo anota en `flyway_schema_history`. Una migración aplicada no se cambia: se agrega otra. `ddl-auto=validate` hace que Hibernate solo revise que las entidades coincidan con las tablas. Las migraciones `R__` son repetibles; en una carpeta aparte, activada con `spring.flyway.locations` en el perfil `dev`, cargan datos de ejemplo.

> [!ejercicio] Practica
>
> 1. Agrega el campo `notas` (texto, opcional) al contacto: primero la migración `V3__notas_de_contactos.sql` con `ALTER TABLE … ADD COLUMN notas TEXT`, luego el campo en la entidad y en el formulario.
> 2. Cambia una coma en `V1__crear_contactos.sql` y arranca. Lee el error y deshaz el cambio.
> 3. Agrega un cuarto contacto en `R__contactos_de_ejemplo.sql` y arranca con `dev`. ¿Qué dice el registro? ¿Se duplicaron los tres primeros?
> 4. Consulta `flyway_schema_history` después de los ejercicios 1 y 3. ¿Cuántas filas tiene ahora?

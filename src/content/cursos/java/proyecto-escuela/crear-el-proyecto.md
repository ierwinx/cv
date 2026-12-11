---
titulo: "Crear el proyecto"
resumen: "Genera el control escolar con Spring Initializr y todas sus dependencias, crea su base de datos, configura las propiedades por ambiente, una clase de propiedades propias, datos comunes a todas las páginas con `@ControllerAdvice`, la plantilla base y los estilos."
minutos: 20
orden: 2
---

Empezamos igual que con la agenda, pero esta vez ya sabes qué vas a necesitar, así que todas las dependencias se agregan desde el principio.

## Generar el proyecto

En [start.spring.io](https://start.spring.io) elige **Gradle - Kotlin**, **Java**, Spring Boot **4.2.0**, Java **27**, grupo `com.tunombre`, artefacto `escuela`, y estas dependencias: Spring Web, Thymeleaf, Spring Data JPA, PostgreSQL Driver, Flyway Migration, Validation, Spring Security, Java Mail Sender y Spring Boot Actuator. O, desde la terminal:

```consola
$ curl https://start.spring.io/starter.zip \
    -d type=gradle-project-kotlin -d language=java -d bootVersion=4.2.0 -d javaVersion=27 \
    -d groupId=com.tunombre -d artifactId=escuela -d name=escuela -d description="Control escolar" \
    -d packageName=com.tunombre.escuela \
    -d dependencies=web,thymeleaf,data-jpa,postgresql,flyway,validation,security,mail,actuator \
    -o escuela.zip
$ unzip escuela.zip -d escuela
$ cd escuela
```

El `build.gradle.kts` que resulta:

```kotlin title="build.gradle.kts" en="escuela@l02" fragmento
plugins {
	java
	id("org.springframework.boot") version "4.2.0"
	id("io.spring.dependency-management") version "1.1.7"
}

group = "com.tunombre"
version = "0.0.1-SNAPSHOT"
description = "Control escolar"

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(27)
	}
}

repositories {
	mavenCentral()
}

dependencies {
	implementation("org.springframework.boot:spring-boot-starter-actuator")
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-mail")
	implementation("org.springframework.boot:spring-boot-starter-security")
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.flywaydb:flyway-database-postgresql")
	implementation("org.thymeleaf.extras:thymeleaf-extras-springsecurity6")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-actuator-test")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-mail-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
```

| Dependencia | Para qué, en este proyecto | Se explicó en |
| --- | --- | --- |
| `webmvc` | Controladores y el servidor web | [Controladores](/cursos/java/spring/controladores.html) |
| `thymeleaf` y `thymeleaf-extras-springsecurity6` | Las páginas, y mostrar u ocultar partes según el rol | [Plantillas](/cursos/java/spring/plantillas-thymeleaf.html), [Seguridad](/cursos/java/spring/seguridad.html) |
| `data-jpa`, `postgresql` | Entidades y repositorios sobre PostgreSQL | [JPA](/cursos/java/spring/base-de-datos-con-jpa.html) |
| `flyway` y `flyway-database-postgresql` | Las migraciones del esquema | [Flyway](/cursos/java/spring/migraciones-con-flyway.html) |
| `validation` | Validar los formularios | [Formularios](/cursos/java/spring/formularios-y-validacion.html) |
| `security` | Inicio de sesión, roles y permisos | [Seguridad](/cursos/java/spring/seguridad.html) |
| `mail` | El correo para recuperar la contraseña | [Correos](/cursos/java/spring/enviar-correos.html) |
| `actuator` | Salud e información del sistema | [Actuator](/cursos/java/spring/actuator-y-registros.html) |

Por cada *starter* de la aplicación, Initializr agrega su pareja de pruebas (`…-test`). Las usarás en la lección 11.

## La base de datos

Con el superusuario de PostgreSQL (el usuario de tu sistema, si lo instalaste con Homebrew), crea la base del proyecto, cuyo dueño es el usuario `curso` del módulo de bases de datos, y otra para las pruebas:

```consola
$ createdb -O curso escuela
$ createdb -O curso escuela_test
```

## La configuración

```properties title="src/main/resources/application.properties" en="escuela@l02"
spring.application.name=escuela

# La sesión viaja solo en una cookie, nunca pegada a la URL (;jsessionid=…)
server.servlet.session.tracking-modes=cookie

# Un hilo virtual por petición
spring.threads.virtual.enabled=true

# Fechas y mensajes siempre en español de México
spring.web.locale=es_MX
spring.web.locale-resolver=fixed

# La base de datos (la contraseña, de una variable de entorno; "curso" si no está definida)
spring.datasource.url=jdbc:postgresql://localhost:5432/escuela
spring.datasource.username=curso
spring.datasource.password=${ESCUELA_BD_CONTRASENA:curso}

# Las tablas las crea Flyway (db/migration); Hibernate solo revisa que coincidan con las entidades
spring.jpa.hibernate.ddl-auto=validate
spring.jpa.open-in-view=false

# Sin el perfil dev no existen los datos de ejemplo (db/datos): que Flyway no se queje si la base ya los tiene
spring.flyway.ignore-migration-patterns=repeatable:missing

# Actuator: salud e información
management.endpoints.web.exposure.include=health,info
management.endpoint.health.show-details=when-authorized
management.endpoint.health.roles=ADMIN

# Propiedades propias de la escuela (las lee EscuelaPropiedades)
# Los .properties se leen como ISO-8859-1: las letras con acento se escriben con su código Unicode (\u00e1 = á)
escuela.nombre=Escuela Primaria Benito Ju\u00e1rez
escuela.ciclo=2026-2027
```

Casi todo lo conoces de la agenda: sesión solo por cookie, hilos virtuales, español de México fijo, la base de datos con la contraseña en una variable de entorno, Flyway a cargo del esquema y Actuator con salud e información.

Lo nuevo son las propiedades `escuela.*`, que leerá una clase propia, y un detalle importante en `escuela.nombre`:

> [!aviso] Los `.properties` y los acentos
>
> Spring Boot lee `application.properties` como **ISO-8859-1**, una codificación vieja que no es UTF-8. Si escribes `Juárez` tal cual, en la página aparece `JuÃ¡rez`. Las letras fuera del inglés se escriben con su código Unicode: `á` es `á`, `é` es `é`, `ñ` es `ñ`. En los comentarios da igual, porque nadie los lee. (Si tienes muchos textos con acentos, la alternativa es usar `application.yaml`, que sí se lee como UTF-8.)

El perfil `dev`:

```properties title="src/main/resources/application-dev.properties" en="escuela@l02"
# Perfil "dev": se activa con --spring.profiles.active=dev
logging.level.com.tunombre.escuela=DEBUG

# En desarrollo, además de las migraciones, carga los datos de ejemplo
spring.flyway.locations=classpath:db/migration,classpath:db/datos

# Sin servidor de correo de prueba, la salud saldría DOWN: en desarrollo no se revisa
management.health.mail.enabled=false
```

Los datos de ejemplo (`db/datos`) los crearás en la lección siguiente.

## Las propiedades propias

```java title="src/main/java/com/tunombre/escuela/config/EscuelaPropiedades.java" en="escuela@l02"
package com.tunombre.escuela.config;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Las propiedades escuela.* de application.properties. */
@Validated
@ConfigurationProperties("escuela")
public record EscuelaPropiedades(
        @NotBlank String nombre,
        @NotBlank String ciclo) {
}
```

Un `record` con `@ConfigurationProperties("escuela")`: cada componente corresponde a una propiedad (`escuela.nombre` → `nombre()`), y `@Validated` impide que la aplicación arranque si falta una. Lo registra la configuración general, que además publica el reloj de la aplicación, como en la agenda:

```java title="src/main/java/com/tunombre/escuela/config/ConfiguracionGeneral.java" en="escuela@l02"
package com.tunombre.escuela.config;

import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(EscuelaPropiedades.class)
public class ConfiguracionGeneral {

    /** El reloj de la aplicación: en las pruebas se cambia por uno fijo. */
    @Bean
    public Clock reloj() {
        return Clock.systemDefaultZone();
    }
}
```

## Datos comunes a todas las páginas

Todas las páginas muestran el nombre de la escuela y el ciclo. Agregarlo al modelo en cada controlador sería repetirlo decenas de veces. Un **`@ControllerAdvice`** es una clase cuyos métodos se aplican a **todos** los controladores, y un método `@ModelAttribute` en ella agrega un dato al modelo de cada página:

```java title="src/main/java/com/tunombre/escuela/controlador/DatosComunes.java" en="escuela@l02"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.config.EscuelaPropiedades;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

/** Lo que todas las páginas necesitan: se agrega al modelo de cada controlador. */
@ControllerAdvice
public class DatosComunes {

    private final EscuelaPropiedades escuela;

    public DatosComunes(EscuelaPropiedades escuela) {
        this.escuela = escuela;
    }

    @ModelAttribute("escuela")
    public EscuelaPropiedades escuela() {
        return escuela;
    }
}
```

Antes de cada método de cualquier controlador, Spring llama a `escuela()` y pone el resultado en el modelo con el nombre `escuela`. En las plantillas, `${escuela.nombre}` funciona en todas partes.

## La plantilla base y los estilos

Los fragmentos de siempre: la cabeza (con el título de la página y el nombre de la escuela), el encabezado con el menú, el aviso y el pie:

```html title="src/main/resources/templates/fragmentos.html" en="escuela@l02"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">

<head th:fragment="cabeza(titulo)">
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title th:text="|${titulo} · ${escuela.nombre}|">Control escolar</title>
    <link rel="stylesheet" th:href="@{/css/estilos.css}">
</head>

<body>
    <header th:fragment="menu" class="encabezado">
        <a th:href="@{/}" class="marca" th:text="${escuela.nombre}">Escuela</a>
        <nav class="menu">
            <a th:href="@{/}">Inicio</a>
        </nav>
    </header>

    <p th:fragment="aviso" th:if="${aviso}" class="aviso" th:text="${aviso}">Se guardó</p>

    <footer th:fragment="pie" class="pie">
        Control escolar · ciclo <span th:text="${escuela.ciclo}">2026-2027</span>
    </footer>
</body>
</html>
```

`|${titulo} · ${escuela.nombre}|` es la sintaxis de Thymeleaf para armar textos con variables (las barras verticales), más corta que concatenar con `+`.

La página de inicio, por ahora, solo saluda:

```html title="src/main/resources/templates/inicio.html" en="escuela@l02"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Inicio')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1>Control escolar</h1>
        <p>Bienvenida al control escolar del ciclo <strong th:text="${escuela.ciclo}">2026-2027</strong>.</p>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

```java title="src/main/java/com/tunombre/escuela/controlador/InicioControlador.java" en="escuela@l02"
package com.tunombre.escuela.controlador;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class InicioControlador {

    @GetMapping("/")
    public String inicio() {
        return "inicio";
    }
}
```

Los estilos son un solo archivo. Los colores van en **variables de CSS** al principio (`--primario`, `--error`…), así que cambiar los colores de todo el sitio es cambiar unas líneas. Ya trae los estilos de todo lo que construirás: tablas, formularios, filtros, tarjetas, avisos. Cópialo tal cual:

```css title="src/main/resources/static/css/estilos.css" en="escuela@l02"
/* Colores de la escuela: cámbialos aquí y cambia todo el sitio */
:root {
    --primario: #1d4e89;
    --primario-claro: #e8f0fa;
    --texto: #1f2933;
    --tenue: #6b7785;
    --linea: #d9e2ec;
    --error: #c62828;
    --bien: #2e7d32;
}

body {
    font-family: system-ui, sans-serif;
    max-width: 60rem;
    margin: 0 auto;
    padding: 0 1rem 2rem;
    color: var(--texto);
}

h1 {
    color: var(--primario);
}

a {
    color: var(--primario);
}

/* Encabezado y menú */
.encabezado {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 1rem;
    padding: 0.8rem 0;
    border-bottom: 3px solid var(--primario);
}

.marca {
    font-weight: 700;
    text-decoration: none;
}

.menu {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    flex: 1;
}

.salir {
    margin-left: auto;
    display: flex;
    gap: 0.5rem;
    align-items: center;
    color: var(--tenue);
}

/* Tablas */
table {
    width: 100%;
    border-collapse: collapse;
    margin: 1rem 0;
}

th, td {
    text-align: left;
    padding: 0.45rem 0.6rem;
    border-bottom: 1px solid var(--linea);
}

th {
    background: var(--primario-claro);
}

td.numero, th.numero {
    text-align: right;
}

.vacio, .nota {
    color: var(--tenue);
}

/* Formularios */
form.campos label {
    display: block;
    margin-top: 0.8rem;
    font-weight: 600;
}

form.campos input, form.campos select {
    display: block;
    width: 100%;
    max-width: 24rem;
    padding: 0.4rem;
    margin-top: 0.2rem;
}

.filtros {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    align-items: end;
}

.filtros input, .filtros select {
    padding: 0.35rem;
}

input.invalido, select.invalido {
    border: 2px solid var(--error);
}

input.calificacion {
    width: 4.5rem;
    text-align: right;
}

.error {
    color: var(--error);
}

button, .boton {
    display: inline-block;
    padding: 0.4rem 0.9rem;
    border: 1px solid var(--primario);
    border-radius: 4px;
    background: var(--primario);
    color: white;
    font: inherit;
    text-decoration: none;
    cursor: pointer;
}

button.secundario, .boton.secundario {
    background: white;
    color: var(--primario);
}

button.peligro {
    background: white;
    border-color: var(--error);
    color: var(--error);
}

form.campos button {
    margin-top: 1.2rem;
}

.en-linea {
    display: inline;
}

/* Avisos */
.aviso {
    padding: 0.6rem 0.8rem;
    background: #e8f5e9;
    border-left: 4px solid var(--bien);
}

.alerta {
    padding: 0.6rem 0.8rem;
    background: #fdecea;
    border-left: 4px solid var(--error);
}

/* Tarjetas (los grupos del docente, los números de la portada) */
.tarjetas {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(12rem, 1fr));
    gap: 1rem;
    margin: 1rem 0;
}

.tarjeta {
    padding: 1rem;
    border: 1px solid var(--linea);
    border-radius: 6px;
}

.tarjeta strong {
    display: block;
    font-size: 1.6rem;
    color: var(--primario);
}

.reprobada {
    color: var(--error);
    font-weight: 600;
}

.paginas {
    display: flex;
    gap: 1rem;
    align-items: center;
}

.pie {
    margin-top: 3rem;
    font-size: 0.85rem;
    color: var(--tenue);
}
```

Agrega también a `.gitignore` las carpetas que creará la aplicación:

```texto title=".gitignore" en="escuela@l02" fragmento
### Archivos de la aplicación ###
registros/
certificados/
```

## Arrancar

```consola
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -H "Accept: text/html" http://localhost:8080/
302 http://localhost:8080/login
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-11T10:57:37.048-06:00  WARN 12559 --- [escuela] [           main] o.f.core.internal.command.DbValidate     : No migrations found. Are your locations set up correctly?
Using generated security password: f363829b-8be9-4376-bba5-eeb2ca6918a3
2026-12-11T10:57:38.154-06:00  INFO 12559 --- [escuela] [           main] c.tunombre.escuela.EscuelaApplication    : Started EscuelaApplication in 2.475 seconds (process running for 2.694)
```

Tres cosas que esperar:

- Flyway avisa que **no hay migraciones**: las escribes en la lección siguiente.
- Como el proyecto ya tiene Spring Security, **todo pide iniciar sesión**: la página de inicio redirige a `/login`, una página de inicio de sesión que Spring Security genera sola. Si quieres verla, entra con el usuario `user` y la contraseña que aparece en el registro (`Using generated security password`). Esa contraseña cambia cada vez que arrancas: es solo para no dejar la aplicación abierta mientras configuras la seguridad, en la lección 4.
- Arranca en unos dos segundos.

> [!resumen] En resumen
>
> El proyecto se genera con todas sus dependencias desde el principio. La configuración común va en `application.properties` y la de desarrollo en `application-dev.properties`; en los `.properties`, los acentos se escriben como `á`. Las propiedades propias se leen con un `record` `@ConfigurationProperties` validado. Un `@ControllerAdvice` con un método `@ModelAttribute` agrega datos al modelo de **todas** las páginas. Mientras no configures la seguridad, Spring Security protege todo con un usuario temporal.

> [!ejercicio] Practica
>
> 1. Cambia `escuela.nombre` por el de tu escuela, con acentos, y comprueba que se vea bien.
> 2. Cambia `--primario` en `estilos.css` por otro color y mira el resultado (cuando ya puedas entrar, en la lección 4).
> 3. Agrega a `EscuelaPropiedades` un `telefono` y muéstralo en el pie de todas las páginas. ¿Qué pasa si no lo defines en `application.properties`?

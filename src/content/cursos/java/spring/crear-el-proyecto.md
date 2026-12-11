---
titulo: "Crear el proyecto con Spring Initializr"
resumen: "Genera un proyecto de Spring Boot con Gradle desde start.spring.io (en la página o con `curl`), recorre cada archivo y carpeta, entiende el `build.gradle.kts`, la clase con `@SpringBootApplication` y `application.properties`, y arráncalo con `./gradlew bootRun`."
minutos: 20
orden: 2
---

Los proyectos de Spring Boot se crean con **Spring Initializr**, una página que arma el esqueleto con las dependencias que elijas. Es lo mismo que `gradle init`, pero con todo lo de Spring ya puesto.

## Generar el proyecto

Entra a [start.spring.io](https://start.spring.io) y llena el formulario:

| Campo | Valor | Qué es |
| --- | --- | --- |
| Project | **Gradle - Kotlin** | La herramienta de construcción y el lenguaje de sus archivos (como en todo el curso) |
| Language | **Java** | |
| Spring Boot | **4.2.0** | La versión estable más nueva (no elijas las que dicen SNAPSHOT: son de prueba) |
| Group | `com.tunombre` | Tu dominio al revés, como en los paquetes |
| Artifact | `agenda` | El nombre del proyecto y del `.jar` |
| Name | `agenda` | |
| Package name | `com.tunombre.agenda` | El paquete principal |
| Packaging | **Jar** | Un `.jar` ejecutable con el servidor adentro |
| Java | **27** | |

En **Dependencies** presiona *ADD DEPENDENCIES* y agrega **Spring Web** y **Thymeleaf**. (Las demás las irás agregando en cada lección, para saber qué hace cada una.) Presiona **GENERATE**: se descarga `agenda.zip`. Descomprímelo donde guardes tus proyectos.

También se puede hacer desde la terminal, porque start.spring.io es un servicio web (¡que ya sabes consumir!):

```consola
$ curl https://start.spring.io/starter.zip \
    -d type=gradle-project-kotlin -d language=java -d bootVersion=4.2.0 -d javaVersion=27 \
    -d groupId=com.tunombre -d artifactId=agenda -d name=agenda -d packageName=com.tunombre.agenda \
    -d dependencies=web,thymeleaf -o agenda.zip
$ unzip agenda.zip -d agenda
$ cd agenda
```

## Qué hay adentro

```texto
agenda/
├── build.gradle.kts             ← dependencias y cómo construir (Gradle)
├── settings.gradle.kts          ← el nombre del proyecto
├── gradlew, gradlew.bat         ← el wrapper de Gradle
├── gradle/wrapper/              ← la versión de Gradle que usa el wrapper
├── HELP.md                      ← enlaces a la documentación (puedes borrarlo)
├── .gitignore                   ← lo que no va a git (build/, .gradle/…)
└── src/
    ├── main/
    │   ├── java/com/tunombre/agenda/
    │   │   └── AgendaApplication.java    ← el main: arranca todo
    │   └── resources/
    │       ├── application.properties    ← la configuración
    │       ├── templates/                ← las plantillas HTML de Thymeleaf
    │       └── static/                   ← CSS, JavaScript e imágenes, tal cual
    └── test/java/com/tunombre/agenda/
        └── AgendaApplicationTests.java   ← una prueba que arranca la aplicación
```

Es un proyecto de Gradle como los del módulo de proyectos, con una diferencia: no hay subproyecto `app/`, todo está en la raíz. Las dos carpetas nuevas son **`templates`** (el HTML que se llena con datos) y **`static`** (los archivos que se mandan sin cambios: `static/css/estilos.css` se sirve en `http://localhost:8080/css/estilos.css`).

> [!aviso] Todo tu código va dentro del paquete principal
>
> Cada clase que escribas debe ir en `com.tunombre.agenda` o en un subpaquete (`com.tunombre.agenda.controlador`…). Spring busca tus clases **a partir del paquete de `AgendaApplication`**; una clase en `com.tunombre.otra` no la encuentra, y es uno de los errores más comunes al empezar ("mi controlador no responde").

## `build.gradle.kts`

```kotlin title="build.gradle.kts" en="agenda@l02"
plugins {
	java
	id("org.springframework.boot") version "4.2.0"
	id("io.spring.dependency-management") version "1.1.7"
}

group = "com.tunombre"
version = "0.0.1-SNAPSHOT"
description = "Agenda de contactos"

java {
	toolchain {
		languageVersion = JavaLanguageVersion.of(27)
	}
}

repositories {
	mavenCentral()
}

dependencies {
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.withType<Test> {
	useJUnitPlatform()
}
```

- **`id("org.springframework.boot")`**, el *plugin* de Spring Boot, agrega las tareas `bootRun` (arrancar) y `bootJar` (el `.jar` ejecutable con todo adentro, como tu `jarCompleto` del módulo de Gradle, pero mejor hecho).
- **`id("io.spring.dependency-management")`** fija las versiones de **todas** las bibliotecas que Spring Boot conoce. Por eso las dependencias no llevan versión: Spring Boot 4.2.0 sabe qué versión de Thymeleaf, Jackson, Tomcat o del *driver* de PostgreSQL funciona con él.
- Los ***starters***: `spring-boot-starter-webmvc` (Spring MVC, Tomcat, Jackson) y `spring-boot-starter-thymeleaf`. Cada uno tiene su pareja de pruebas, `…-test`.
- Para **actualizar** Spring Boot (por ejemplo, a 4.2.1 cuando salga), cambia el número del *plugin* `org.springframework.boot` y vuelve a construir. Con él cambian solas las versiones de todo lo demás.

> [!nota] Tabuladores
>
> start.spring.io usa tabuladores para la sangría; el resto del curso usa cuatro espacios. A Java y a Gradle les da igual, pero en tu proyecto elige uno y sé constante: tu editor puede convertirlos.

## La clase principal

```java title="src/main/java/com/tunombre/agenda/AgendaApplication.java" en="agenda@l02"
package com.tunombre.agenda;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class AgendaApplication {

	public static void main(String[] args) {
		SpringApplication.run(AgendaApplication.class, args);
	}

}
```

Dos líneas hacen todo:

- **`@SpringBootApplication`** junta tres anotaciones: `@Configuration` (esta clase puede declarar beans), `@EnableAutoConfiguration` (activa la autoconfiguración) y `@ComponentScan` (busca tus clases anotadas en este paquete y sus subpaquetes; de ahí el aviso anterior).
- **`SpringApplication.run(…)`** crea el contexto de Spring, encuentra y crea los beans, arranca Tomcat y deja la aplicación escuchando.

Y la configuración, por ahora, una sola línea:

```properties title="src/main/resources/application.properties" en="agenda@l02"
spring.application.name=agenda
```

## Arrancar

Desde la carpeta del proyecto:

```consola
$ curl -H "Accept: text/html" http://localhost:8080/
<html><body><h1>Whitelabel Error Page</h1><p>This application has no explicit mapping for /error, so you are seeing this as a fallback.</p><div id='created'>Thu Dec 10 12:23:08 CST 2026</div><div>There was an unexpected error (type=Not Found, status=404).</div></body></html>
```

Ese es el `curl` desde otra terminal; en la del servidor, Spring escribe su registro de arranque:

```consola
$ ./gradlew bootRun

  .   ____          _            __ _ _
 /\\ / ___'_ __ _ _(_)_ __  __ _ \ \ \ \
( ( )\___ | '_ | '_| | '_ \/ _` | \ \ \ \
 \\/  ___)| |_)| | | | | || (_| |  ) ) ) )
  '  |____| .__|_| |_|_| |_\__, | / / / /
 =========|_|==============|___/=/_/_/_/

 :: Spring Boot ::                (v4.2.0)

2026-12-10T12:23:08.053-06:00  INFO 18212 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : Starting AgendaApplication using Java 27.0.1.1 with PID 18212 (/Users/ierwinx/Desarrollo/Fullstack/pruebaspring/agenda/build/classes/java/main started by ierwinx in /Users/ierwinx/Desarrollo/Fullstack/pruebaspring/agenda)
2026-12-10T12:23:08.055-06:00  INFO 18212 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : No active profile set, falling back to 1 default profile: "default"
2026-12-10T12:23:08.427-06:00  INFO 18212 --- [agenda] [           main] o.s.boot.tomcat.TomcatWebServer          : Tomcat initialized with port 8080 (http)
2026-12-10T12:23:08.434-06:00  INFO 18212 --- [agenda] [           main] o.apache.catalina.core.StandardService   : Starting service [Tomcat]
2026-12-10T12:23:08.434-06:00  INFO 18212 --- [agenda] [           main] o.apache.catalina.core.StandardEngine    : Starting Servlet engine: [Apache Tomcat/11.0.27]
2026-12-10T12:23:08.455-06:00  INFO 18212 --- [agenda] [           main] b.w.c.s.WebApplicationContextInitializer : Root WebApplicationContext: initialization completed in 375 ms
2026-12-10T12:23:08.602-06:00  INFO 18212 --- [agenda] [           main] o.s.boot.tomcat.TomcatWebServer          : Tomcat started on port 8080 (http) with context path '/'
2026-12-10T12:23:08.606-06:00  INFO 18212 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : Started AgendaApplication in 0.745 seconds (process running for 0.916)
```

Lo importante de cada línea:

- El logotipo y la versión de Spring Boot.
- `Starting AgendaApplication using Java 27…`: con qué Java y desde dónde.
- `No active profile set`: no hay un perfil activo (los verás en la lección de configuración).
- `Tomcat initialized with port 8080`: el servidor embebido, en el puerto 8080.
- `Started AgendaApplication in … seconds`: lista para atender, normalmente en menos de un segundo.

Cada línea tiene la fecha, el nivel (`INFO`), el número de proceso, el nombre de la aplicación, el hilo y la clase que escribió el mensaje, como los registros del módulo de archivos.

Abre `http://localhost:8080/` en el navegador. Verás la **Whitelabel Error Page**: un 404, porque todavía no hay nada en `/`. ¡Pero es Spring quien responde! Si pides con `curl` sin el encabezado `Accept`, responde el mismo error en JSON: Spring elige el formato según lo que pide el cliente.

La terminal se queda ocupada mientras la aplicación corre. Para detenerla, <kbd>Ctrl</kbd>+<kbd>C</kbd>.

> [!consejo] En el editor
>
> IntelliJ IDEA (la edición Community es gratuita) y VS Code (con el *Extension Pack for Java* y *Spring Boot Extension Pack*) abren el proyecto de Gradle directamente: **File → Open** y elige la carpeta `agenda`. Desde el editor puedes arrancar la aplicación con el botón ▶ junto al `main`, y depurarla. Usa lo que te acomode; en el curso se muestran los comandos de la terminal porque funcionan igual en todos lados.

## El `.jar` ejecutable

```consola
$ ./gradlew bootJar
$ java -jar build/libs/agenda-0.0.1-SNAPSHOT.jar
```

`bootJar` arma un solo archivo de unos 20 MB con tu código, todas las bibliotecas y Tomcat. Ese archivo es todo lo que necesitas copiar a un servidor que tenga Java 27. Lo retomarás en la última lección del módulo.

> [!resumen] En resumen
>
> start.spring.io genera el proyecto (Gradle - Kotlin, Java 27, Spring Boot 4.2.0, las dependencias que elijas). El código va en `src/main/java` dentro del paquete principal; las plantillas en `resources/templates`, los archivos fijos en `resources/static` y la configuración en `application.properties`. El *plugin* de Spring Boot da `bootRun` y `bootJar`, y su administrador de dependencias fija todas las versiones. `@SpringBootApplication` y `SpringApplication.run` arrancan todo en el puerto 8080.

> [!ejercicio] Practica
>
> 1. Genera el proyecto, arráncalo y abre `http://localhost:8080/` en el navegador.
> 2. Agrega `server.port=9090` a `application.properties`, arranca de nuevo y busca el cambio en el registro.
> 3. Crea `src/main/resources/static/index.html` con un saludo y abre `http://localhost:8080/`. ¿Qué pasó con el error 404?
> 4. Ejecuta `./gradlew test`. ¿Qué hace la prueba `contextLoads`, si está vacía? (Pista: `@SpringBootTest` arranca toda la aplicación antes de probar.)

---
titulo: "Qué es Spring (y Spring Boot)"
resumen: "Spring es un contenedor que crea tus objetos y los conecta (inversión de control e inyección de dependencias); Spring Boot lo configura solo, con *starters* y un servidor embebido. Las piezas del ecosistema y las versiones que usará el curso."
minutos: 12
orden: 1
---

**Spring** es el *framework* más usado de Java. Nació en 2003 como una alternativa más sencilla a Java EE y hoy es una familia de proyectos: Spring Framework (el núcleo), Spring MVC (la web), Spring Data (las bases de datos), Spring Security (la seguridad) y muchos más. **Spring Boot** es la forma de usarlos juntos sin configurar nada a mano.

## La idea central: que alguien más arme los objetos

Recuerda cómo arrancaba la API del módulo anterior:

```java
HikariDataSource pool = Conexiones.crearPool();
AlumnoRepositorio repositorio = new AlumnoRepositorio(pool);
ApiAlumnos api = new ApiAlumnos(repositorio);
HttpServer servidor = HttpServer.create(new InetSocketAddress("localhost", 8080), 0);
servidor.createContext("/api/alumnos", api::atender);
```

Tú creabas cada objeto, en el orden correcto, y le pasabas los que necesitaba. Con tres clases es fácil. Con cien (controladores, servicios, repositorios, configuración), es un enredo.

Spring le da la vuelta: tú solo **declaras** tus clases y lo que cada una necesita, y Spring las crea, en el orden correcto, y las conecta. A eso se le llama:

- **Inversión de control** (*IoC*): no eres tú quien crea y conecta los objetos, es el *framework*. El control se "invierte".
- **Inyección de dependencias** (*DI*): cada objeto recibe ("le inyectan") los objetos que necesita, normalmente por su constructor. Exactamente como `ApiAlumnos` recibía el repositorio, pero sin que tú hagas el `new`.

Los objetos que Spring administra se llaman **beans**, y el lugar donde viven es el **contexto de aplicación** (*application context*). Lo verás a fondo en la lección de inyección de dependencias.

## Qué agrega Spring Boot

Spring Framework, solo, pide mucha configuración. **Spring Boot** la hace por ti con tres ideas:

1. **Autoconfiguración.** Spring Boot mira qué bibliotecas tienes y configura lo razonable. ¿Tienes el *driver* de PostgreSQL y Spring Data JPA? Crea el *pool* de conexiones (HikariCP, el mismo que ya usaste), Hibernate y los repositorios. ¿Tienes Thymeleaf? Configura las plantillas. Tú solo cambias lo que quieras distinto, con propiedades.
2. ***Starters***. En lugar de elegir veinte bibliotecas y sus versiones compatibles, agregas un *starter* por cada capacidad: `spring-boot-starter-webmvc` trae todo lo de la web, `spring-boot-starter-data-jpa` todo lo de bases de datos. Las versiones de todo las fija Spring Boot, probadas juntas.
3. **Servidor embebido.** Tu aplicación trae su propio Tomcat adentro. No instalas un servidor: ejecutas tu programa con `java -jar` y ya está escuchando en el puerto 8080.

## El ecosistema que usarás

| Proyecto | Para qué |
| --- | --- |
| Spring Framework | El contenedor de beans, la inyección de dependencias, las transacciones |
| Spring MVC | Controladores, rutas, formularios, JSON. Corre sobre Servlets y Tomcat |
| Thymeleaf | Plantillas HTML (no es de Spring, pero se integran perfecto) |
| Spring Data JPA | Repositorios sin escribir SQL, sobre JPA y Hibernate |
| Flyway | Migraciones: los cambios a las tablas, versionados |
| Spring Security | Inicio de sesión, contraseñas, roles, protección contra ataques |
| Spring Boot Actuator | Salud, métricas e información de la aplicación en marcha |

## Las versiones del curso

- **Spring Boot 4.2** (sobre Spring Framework 7), con **Java 27** y **Gradle** con Kotlin DSL.
- Spring Boot 4 usa **Jakarta EE 11** (paquetes `jakarta.*`), Jackson 3 y Tomcat 11.

> [!nota] Spring Boot 4.2.1
>
> Al escribir este curso, la versión publicada más nueva es la **4.2.0**; la 4.2.1 está en preparación. Usarás la 4.2.0, y cuando salga una nueva versión de parche (4.2.1, 4.2.2…), actualizar es cambiar **un número** en el `build.gradle.kts`, como verás en la siguiente lección. Las versiones de parche solo corrigen errores: nada de lo que aprendas cambia.

Spring Boot 4 trajo algunos cambios respecto a la versión 3 que verás en tutoriales viejos: los *starters* se dividieron en módulos más pequeños (por ejemplo, `spring-boot-starter-web` ahora es `spring-boot-starter-webmvc`), y cada uno tiene su *starter* de pruebas. Si copias algo de internet y no compila, revisa primero de qué versión es.

> [!resumen] En resumen
>
> Spring crea y conecta tus objetos (beans) por ti: inversión de control e inyección de dependencias. Spring Boot se configura solo según tus bibliotecas (autoconfiguración), agrupa dependencias en *starters* con versiones probadas y trae su propio servidor Tomcat. Usarás Spring Boot 4.2 con Java 27 y Gradle.

> [!ejercicio] Para pensar
>
> 1. En el `main` de `ApiAlumnos`, ¿qué objetos dependían de cuáles? Dibuja las flechas. Ese dibujo es lo que Spring arma solo.
> 2. Entra a [start.spring.io](https://start.spring.io) y presiona **ADD DEPENDENCIES**. ¿Cuántas categorías hay? Busca las de la tabla de esta lección.

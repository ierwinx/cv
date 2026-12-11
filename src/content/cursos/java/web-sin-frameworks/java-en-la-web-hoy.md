---
titulo: "¿Se usa Java «solo» para la web?"
resumen: "Cuándo tiene sentido el servidor del JDK y cuándo no. Un mapa de las opciones reales: Servlets y Jakarta EE, Spring Boot, Quarkus, Micronaut, Helidon, Javalin y Vert.x, qué tienen en común y por qué este curso sigue con Spring."
minutos: 12
orden: 9
---

Acabas de hacer páginas, formularios, una API JSON y HTTPS solo con el JDK y Jackson. La pregunta natural: ¿así se hacen las aplicaciones web en Java de verdad?

## La respuesta corta

**Casi nunca.** El `HttpServer` del JDK es perfecto para:

- Herramientas internas pequeñas y *scripts* que necesitan una página o un *endpoint*.
- Servidores falsos (*mocks*) en pruebas automáticas: levantar un servicio de mentira en una prueba de JUnit.
- Prototipos rápidos, demostraciones y, sobre todo, **aprender** cómo funciona la web.

Para una aplicación de verdad faltan muchas piezas que tendrías que escribir tú: enrutamiento cómodo, plantillas HTML, validación, sesiones e inicio de sesión, protección contra ataques comunes (como CSRF), manejo de archivos subidos, pruebas, métricas, configuración por ambientes… Cada una es un proyecto en sí. Para eso están los ***frameworks***.

Pero cuidado con la otra mitad de la pregunta: "Java sin **Spring**" sí es muy común. Hay varias opciones serias, y todas descansan en lo que acabas de aprender.

## El estándar: Servlets y Jakarta EE

Desde finales de los noventa, la forma **estándar** de hacer web en Java son los **Servlets**: clases que reciben una petición (`HttpServletRequest`) y escriben una respuesta (`HttpServletResponse`), muy parecido a tu `HttpExchange`. Corren dentro de un **contenedor de servlets** como **Tomcat**, **Jetty** o **Undertow**, que se encarga de la red, los hilos y el ciclo de vida.

Sobre los Servlets creció **Jakarta EE** (antes Java EE): un conjunto de especificaciones para aplicaciones empresariales, como Jakarta REST para APIs, Jakarta Persistence (JPA) para bases de datos, CDI para inyección de dependencias y Bean Validation. Se ejecutan en servidores de aplicaciones como **WildFly**, **Payara**, **Open Liberty** o **GlassFish**.

> [!nota] `javax` y `jakarta`
>
> Cuando Oracle pasó Java EE a la Fundación Eclipse, los paquetes cambiaron de nombre: `javax.servlet` pasó a `jakarta.servlet`, `javax.persistence` a `jakarta.persistence`, etcétera. Si un tutorial usa `javax.*`, es anterior a 2020. Spring Boot 3 y 4 usan `jakarta.*`.

Lo importante: aunque no los programes directamente, **los Servlets están debajo de Spring MVC**. Cuando arranques una aplicación de Spring Boot, verás en la terminal que levanta un Tomcat embebido.

## Los *frameworks* más usados

| *Framework* | Qué lo distingue | Cuándo se elige |
| --- | --- | --- |
| **Spring Boot** | El más usado con mucha diferencia. Enorme ecosistema: web, datos, seguridad, mensajería, nube. Arranca con valores por defecto razonables y se configura con propiedades. | El estándar de facto en empresas; la mayoría de las vacantes de Java lo piden. |
| **Quarkus** (Red Hat) | Arranque muy rápido y poca memoria; compila a ejecutable nativo con GraalVM. Usa los estándares de Jakarta (REST, CDI, JPA). | Microservicios en contenedores y Kubernetes, funciones *serverless*. |
| **Micronaut** | Resuelve la inyección de dependencias al compilar, sin reflexión: arranque rápido y poco consumo. | Microservicios y funciones en la nube. |
| **Helidon** (Oracle) | Su versión SE está construida sobre hilos virtuales, con un estilo directo y sin magia. | Microservicios ligeros; equipos cercanos a Oracle. |
| **Javalin** | Un micro*framework*: rutas con *lambdas* sobre Jetty, en pocas líneas. Muy parecido a lo que hiciste, pero cómodo. | APIs pequeñas, herramientas, aprender. |
| **Vert.x** | Modelo reactivo y asíncrono, orientado a eventos. | Sistemas con muchísimas conexiones simultáneas. |

Un ejemplo de lo cerca que está Javalin de tu `HttpServer`:

```java
var app = Javalin.create().start(8080);
app.get("/saludo", ctx -> ctx.result("Hola, " + ctx.queryParam("nombre")));
app.get("/api/alumnos/{matricula}", ctx -> ctx.json(repositorio.buscar(ctx.pathParam("matricula"))));
```

Y el mismo *endpoint* en Spring Boot, que verás pronto:

```java
@GetMapping("/api/alumnos/{matricula}")
Alumno buscar(@PathVariable String matricula) {
    return repositorio.buscar(matricula).orElseThrow();
}
```

En los dos casos el *framework* hace lo que tú escribiste a mano en este módulo: separar la ruta, sacar la matrícula, convertir el resultado con Jackson, poner `Content-Type` y elegir el código de estado.

## ¿Y el *frontend*?

Hay dos grandes formas de hacer la parte visual:

1. **HTML desde el servidor**, como en la lección de formularios, pero con un motor de plantillas: **Thymeleaf** (el que usarás con Spring), JTE o Mustache. Es simple, rápido y suficiente para la mayoría de los sistemas administrativos, como un control escolar. Con bibliotecas como **htmx** se le agrega interactividad sin escribir mucho JavaScript.
2. **Una aplicación de JavaScript** (React, Angular, Vue) o una app móvil que corre en el cliente y le pide datos a una **API JSON** de Java, como tu `ApiAlumnos`.

Este curso hace las dos: el módulo de Spring y el proyecto de la escuela usan Thymeleaf, y el módulo de APIs REST convierte la escuela en un servicio que cualquier *frontend* puede consumir.

## ¿Por qué Spring Boot en este curso?

- Es lo que vas a encontrar en la mayoría de los empleos y proyectos con Java.
- Trae **todo** lo que necesita el proyecto de la escuela: web, plantillas, validación, JPA, migraciones, seguridad, correo, pruebas, HTTPS, documentación de APIs.
- Tiene la documentación y la comunidad más grandes: cualquier error que veas, alguien ya lo resolvió.
- Lo que aprendas se transfiere: las ideas (inyección de dependencias, controladores, repositorios, JPA, validación) son casi iguales en Quarkus, Micronaut o Jakarta EE.

Y lo que hiciste en este módulo no se pierde: cuando Spring "haga magia", sabrás que debajo hay un servidor que recibe un `GET`, parte la ruta, lee el cuerpo, convierte JSON con Jackson y responde con un código de estado. Esa comprensión es la diferencia entre usar un *framework* y entenderlo.

> [!resumen] En resumen
>
> El `HttpServer` del JDK sirve para herramientas, pruebas, prototipos y aprender, no para aplicaciones completas. La web en Java descansa en los Servlets (Tomcat, Jetty), y sobre ellos o junto a ellos hay *frameworks*: Spring Boot (el dominante), Quarkus, Micronaut, Helidon, Javalin y Vert.x. El *frontend* puede ser HTML del servidor (Thymeleaf) o una aplicación de JavaScript que consume una API JSON. Este curso sigue con Spring Boot.

> [!ejercicio] Para investigar
>
> 1. Busca en una bolsa de trabajo de tu país vacantes de "Java" y cuenta cuántas mencionan Spring, Quarkus, Micronaut o Jakarta EE.
> 2. Entra a la página de inicio rápido de Javalin y de Quarkus. ¿Cuántas líneas necesita cada uno para un "Hola, mundo" web?
> 3. Piensa en tres programas que usas a diario (un banco, una red social, la plataforma de tu escuela). ¿Crees que su parte visual se arma en el servidor o en el navegador? Abre la pestaña **Red** de las herramientas del navegador y busca peticiones que devuelvan JSON.

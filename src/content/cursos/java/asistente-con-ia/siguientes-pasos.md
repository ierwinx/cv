---
titulo: "Lo que sigue"
resumen: "El final del curso y el principio de lo demás: qué sabes hacer ahora, y hacia dónde seguir. Contenedores con Docker, otros *frameworks* de Java (Quarkus, Micronaut, Helidon, Jakarta EE), aplicaciones de escritorio con JavaFX, Android con Kotlin, y los temas que aparecen en los proyectos grandes."
minutos: 10
orden: 7
---

Empezaste escribiendo `IO.println("Hola")` y terminaste con dos sistemas completos: un control escolar con páginas, seguridad, PDF, correos, páginas que no recargan, avisos en tiempo real, passkeys, inicio de sesión con Google, caché y un asistente con inteligencia artificial; y su API REST documentada, protegida con tokens, con archivos, versiones y claves de idempotencia, probada y consumida desde otro programa. Esta última lección no tiene código: es un mapa de lo que viene.

## Lo que ya sabes

- **El lenguaje**: tipos, clases, *records*, interfaces, colecciones, *streams*, excepciones, hilos virtuales.
- **Las herramientas**: compilar a mano, Gradle, dependencias, pruebas con JUnit.
- **Los datos**: SQL, PostgreSQL, JDBC, JPA, migraciones con Flyway.
- **La web**: HTTP, JSON, HTTPS, un servidor sin *frameworks*, y luego Spring Boot de punta a punta.
- **Lo que hace sentir real a un sistema**: fotos, importar y exportar, htmx, tiempo real con SSE, passkeys y OIDC, el problema de las N+1 consultas, caché, y un asistente con un modelo local que consulta datos **sin saltarse los permisos**.
- **El oficio**: dónde va cada cosa, por qué una regla va en la base y en el código, cómo se protege y se prueba un sistema, cómo se pone en un servidor.

Con esto puedes construir y mantener la mayoría de los sistemas que usan las empresas. Lo que sigue no es "más Java", sino **más contexto**: dónde corren las aplicaciones, otras formas de hacerlas, otros tipos de programas.

## Contenedores: Docker

Hoy casi ninguna aplicación se instala a mano en un servidor. Se empaqueta en una **imagen de contenedor**: tu `.jar`, la versión exacta de Java que necesita y todo lo demás, en un paquete que corre igual en tu computadora, en la de un compañero y en la nube. **Docker** es la herramienta más conocida para crearlas y ejecutarlas.

Spring Boot puede crear la imagen sin que escribas nada (`./gradlew bootBuildImage`), y con **Docker Compose** levantas la aplicación junto con su PostgreSQL con un solo comando. Es el siguiente paso natural después de [Empaquetar y ejecutar](/cursos/java/spring/empaquetar-y-ejecutar.html), y lo que te pedirán en casi cualquier trabajo. Después vienen **Kubernetes** (para administrar muchos contenedores) y los servicios de la nube que los ejecutan por ti.

Un tema relacionado: las pruebas con **Testcontainers**, que levantan un PostgreSQL de verdad, en un contenedor, solo mientras corren las pruebas. Así nadie necesita crear `escuela_api_test` a mano.

## Otros *frameworks* de Java

Spring es el más usado, pero no el único. Lo que aprendiste (inyección de dependencias, controladores, JPA, validación) se parece mucho en todos:

| *Framework* | En qué destaca |
| --- | --- |
| **Jakarta EE** | El estándar oficial de Java para aplicaciones empresariales; muchas de sus piezas ya las usaste: JPA, Bean Validation, Servlets |
| **Quarkus** | Arranca en milisegundos y usa poca memoria; pensado para contenedores. Usa los estándares de Jakarta |
| **Micronaut** | Resuelve la inyección de dependencias al compilar, no al arrancar: rápido y ligero |
| **Helidon** | De Oracle; tiene una versión mínima, sin magia, construida sobre hilos virtuales |

Todos pueden compilar la aplicación a un **ejecutable nativo** con **GraalVM**, que arranca casi al instante. Spring Boot también. Repasa [Java en la web hoy](/cursos/java/web-sin-frameworks/java-en-la-web-hoy.html) para el panorama completo.

## Aplicaciones de escritorio: JavaFX

Si lo que quieres son programas con ventanas, el camino en Java es **JavaFX**: botones, tablas, gráficas y animaciones, con la interfaz descrita en código o en archivos FXML, y con hojas de estilo CSS. Lo que aprendiste de objetos, colecciones, hilos y bases de datos te sirve tal cual; lo nuevo es la forma de pensar en eventos y en el hilo de la interfaz.

## Android: Kotlin

Las apps de Android se escriben hoy en **Kotlin**, un lenguaje que corre en la misma máquina virtual que Java, usa sus mismas bibliotecas y se lee muy parecido. Lo que sabes de Java te ahorra la mitad del camino. Si te interesa, sigue con el [Curso de Kotlin](/cursos/kotlin/). Kotlin también sirve para el *backend*: Spring Boot lo soporta igual que a Java.

## Lo que aparece en los proyectos grandes

Cuando el sistema crece, aparecen problemas que en la escuela no existían:

- **Mensajería** (Kafka, RabbitMQ): servicios que se avisan cosas sin esperarse unos a otros.
- **Caché** (Redis): guardar resultados que se piden mucho para no consultarlos cada vez.
- **Observabilidad**: métricas, registros y trazas que siguen una petición por varios servicios (Micrometer y OpenTelemetry, que ya asomaron con Actuator).
- **Un servidor de autorización** (Keycloak, Spring Authorization Server): el inicio de sesión de muchas aplicaciones en un solo lugar, con OAuth2 y OpenID Connect.
- **Otras formas de API**: GraphQL (el cliente pide exactamente los campos que quiere) y gRPC (binario y muy rápido, entre servicios).

No hace falta aprenderlos todos, ni ahora. Aparecerán cuando un problema real los pida, y entonces sabrás por dónde empezar.

## Cómo seguir aprendiendo

- **Construye algo tuyo.** Un sistema para algo que conozcas: tu trabajo, un pasatiempo, el negocio de alguien cercano. Es donde aparecen las preguntas que ningún curso hace.
- **Lee código de otros.** Los proyectos de código abierto en GitHub, empezando por los ejemplos oficiales de Spring (*spring-projects*).
- **Lee la documentación oficial.** La de Spring Boot y la de Java están muy bien escritas; después de este curso, ya entiendes su vocabulario.
- **Vuelve a las lecciones.** Lo que hoy te pareció difícil, en unos meses te parecerá obvio, y verás detalles que la primera vez se te pasaron.

> [!resumen] En resumen
>
> Ya sabes el lenguaje, sus herramientas, las bases de datos, la web y Spring Boot de punta a punta. Lo siguiente es contexto: **Docker** para empaquetar y ejecutar en cualquier lado, otros *frameworks* (**Jakarta EE, Quarkus, Micronaut, Helidon**) que se parecen a Spring, **JavaFX** para el escritorio, **Kotlin** para Android, y los temas de los sistemas grandes cuando los necesites. Y sobre todo, construir algo tuyo.

> [!ejercicio] Practica
>
> 1. Diseña (en papel, como en la lección 1 del proyecto) un sistema para algo que conozcas: los roles, las pantallas o rutas, las tablas y las reglas. Luego constrúyelo.
> 2. Agrégale a la API de la escuela lo que le falta: los docentes y sus grupos, la bitácora y las boletas en PDF (`GET /api/alumnos/{id}/boleta`, con `Content-Type: application/pdf`).
> 3. Conecta el asistente a la API en lugar de a los servicios, y compara qué cambia en las herramientas y en los permisos.
4. Instala Docker, corre `./gradlew bootBuildImage` en `escuela-api` y lee la documentación de Spring Boot sobre cómo ejecutar la imagen junto con PostgreSQL.

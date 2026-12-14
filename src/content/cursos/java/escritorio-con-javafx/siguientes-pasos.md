---
titulo: "Lo que sigue"
resumen: "El final del curso y el principio de lo demás: qué sabes hacer ahora, y hacia dónde seguir. Contenedores con Docker, otros *frameworks* de Java (Quarkus, Micronaut, Helidon, Jakarta EE), más allá de la app de escritorio, Android con Kotlin, y los temas que aparecen en los proyectos grandes."
minutos: 10
orden: 10
---

Empezaste escribiendo `IO.println("Hola")` y terminaste con tres sistemas completos que trabajan juntos:

- Un **control escolar** con páginas, seguridad, PDF, correos, páginas que no recargan, avisos en tiempo real, passkeys, inicio de sesión con Google, caché, un asistente con inteligencia artificial, trabajos en segundo plano con una cola de mensajes, notificaciones en el navegador y el teléfono, y métricas y trazas para saber qué pasa adentro.
- Su **API REST**, documentada, protegida con tokens, con archivos, versiones y claves de idempotencia, probada y consumida desde otro programa.
- Una **app de escritorio** que usa esa API: con inicio de sesión, formularios, una tabla que se edita como hoja de cálculo, gráficas, pruebas y su instalador.

Esta última lección no tiene código: es un mapa de lo que viene.

## Lo que ya sabes

- **El lenguaje**: tipos, clases, *records*, interfaces, colecciones, *streams*, excepciones, hilos virtuales.
- **Las herramientas**: compilar a mano, Gradle, dependencias, pruebas con JUnit.
- **Los datos**: SQL, PostgreSQL, JDBC, JPA, migraciones con Flyway.
- **La web**: HTTP, JSON, HTTPS, un servidor sin *frameworks*, y luego Spring Boot de punta a punta.
- **Lo que hace sentir real a un sistema**: fotos, importar y exportar, htmx, tiempo real con SSE, passkeys y OIDC, el problema de las N+1 consultas, caché, y un asistente con un modelo local que consulta datos **sin saltarse los permisos**.
- **Lo que pasa fuera de la petición**: colas de mensajes con RabbitMQ, reintentos y mensajes fallidos, el patrón *outbox*, notificaciones con Web Push y Firebase, resiliencia ante servicios caídos, observabilidad con métricas, trazas y registros, y eventos con Kafka.
- **El escritorio**: JavaFX con un tema moderno, propiedades y *binding*, trabajo en segundo plano sin congelar la ventana, tokens que se renuevan solos, pruebas sin ventanas y un instalador con `jpackage`.
- **El oficio**: dónde va cada cosa, por qué una regla va en la base y en el código, cómo se protege y se prueba un sistema, cómo se pone en un servidor.

Con esto puedes construir y mantener la mayoría de los sistemas que usan las empresas. Lo que sigue no es "más Java", sino **más contexto**: dónde corren las aplicaciones, otras formas de hacerlas, otros tipos de programas.

## Contenedores: Docker

Hoy casi ninguna aplicación se instala a mano en un servidor. Se empaqueta en una **imagen de contenedor**: tu `.jar`, la versión exacta de Java que necesita y todo lo demás, en un paquete que corre igual en tu computadora, en la de un compañero y en la nube. **Docker** es la herramienta más conocida para crearlas y ejecutarlas.

Este curso instaló todo directo en tu computadora (PostgreSQL, RabbitMQ, Kafka, el modelo de IA) para que vieras cada pieza sin capas de por medio. En un equipo de trabajo, lo normal es otra cosa: Spring Boot puede crear la imagen sin que escribas nada (`./gradlew bootBuildImage`), y con **Docker Compose** levantas la aplicación junto con su PostgreSQL, su RabbitMQ y su Kafka con un solo comando, sin instalar ninguno. Es el siguiente paso natural después de [Empaquetar y ejecutar](/cursos/java/spring/empaquetar-y-ejecutar.html), y lo que te pedirán en casi cualquier trabajo. Después vienen **Kubernetes** (para administrar muchos contenedores) y los servicios de la nube que los ejecutan por ti.

Un tema relacionado: las pruebas con **Testcontainers**, que levantan un PostgreSQL, un RabbitMQ o un Kafka de verdad, en un contenedor, solo mientras corren las pruebas. Así nadie necesita crear `escuela_api_test` a mano, y las pruebas que hoy se saltan si RabbitMQ o Kafka no están en marcha correrían siempre.

## Otros *frameworks* de Java

Spring es el más usado, pero no el único. Lo que aprendiste (inyección de dependencias, controladores, JPA, validación) se parece mucho en todos:

| *Framework* | En qué destaca |
| --- | --- |
| **Jakarta EE** | El estándar oficial de Java para aplicaciones empresariales; muchas de sus piezas ya las usaste: JPA, Bean Validation, Servlets |
| **Quarkus** | Arranca en milisegundos y usa poca memoria; pensado para contenedores. Usa los estándares de Jakarta |
| **Micronaut** | Resuelve la inyección de dependencias al compilar, no al arrancar: rápido y ligero |
| **Helidon** | De Oracle; tiene una versión mínima, sin magia, construida sobre hilos virtuales |

Todos pueden compilar la aplicación a un **ejecutable nativo** con **GraalVM**, que arranca casi al instante. Spring Boot también. Repasa [Java en la web hoy](/cursos/java/web-sin-frameworks/java-en-la-web-hoy.html) para el panorama completo.

## Más allá de la app de escritorio

La app de escritorio del último módulo describe su interfaz en código. JavaFX también puede describirla en archivos **FXML** (un XML con los controles y su acomodo), que se diseñan arrastrando controles en **Scene Builder**; es una cuestión de gusto y de equipo, y lo que aprendiste de propiedades y *binding* sirve igual. Para repartir la app de verdad faltan la firma y la notarización (en macOS) y las actualizaciones automáticas. Y si te gustó el escritorio, la siguiente pregunta es si la misma interfaz puede correr en el teléfono: el proyecto **Gluon** lleva JavaFX a iOS y Android, compilando con GraalVM.

## Android: Kotlin

Las apps de Android se escriben hoy en **Kotlin**, un lenguaje que corre en la misma máquina virtual que Java, usa sus mismas bibliotecas y se lee muy parecido. Lo que sabes de Java te ahorra la mitad del camino. Si te interesa, sigue con el [Curso de Kotlin](/cursos/kotlin/). Kotlin también sirve para el *backend*: Spring Boot lo soporta igual que a Java.

## Lo que aparece en los proyectos grandes

Cuando el sistema crece, aparecen problemas que en la escuela no existían:

- **Kafka a escala**: en el curso, Kafka fue un solo *broker* con un tema. En producción son varios *brokers* con réplicas, esquemas que fijan el formato de cada mensaje (Avro o Protobuf, con un *Schema Registry*), Kafka Connect para llevar datos de una base a otra y Kafka Streams para procesar los eventos conforme llegan.
- **Caché compartida** (Redis): la caché de Caffeine vive en una sola instancia; con varias, cada una tendría la suya. Redis es una caché a la que se conectan todas.
- **Observabilidad a escala**: las métricas y trazas que ya generas, guardadas y graficadas en Prometheus, Grafana o Jaeger, con alertas que avisan antes de que alguien se queje.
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
> Ya sabes el lenguaje, sus herramientas, las bases de datos, la web, Spring Boot de punta a punta, el trabajo en segundo plano y el escritorio. Lo siguiente es contexto: **Docker** para empaquetar y ejecutar en cualquier lado, otros *frameworks* (**Jakarta EE, Quarkus, Micronaut, Helidon**) que se parecen a Spring, **Kotlin** para Android, y los temas de los sistemas grandes cuando los necesites. Y sobre todo, construir algo tuyo.

> [!ejercicio] Practica
>
> 1. Diseña (en papel, como en la lección 1 del proyecto) un sistema para algo que conozcas: los roles, las pantallas o rutas, las tablas y las reglas. Luego constrúyelo.
> 2. Agrégale a la API de la escuela lo que le falta: los docentes y sus grupos, y la bitácora.
> 3. Conecta el asistente a la API en lugar de a los servicios, y compara qué cambia en las herramientas y en los permisos.
> 4. Agrega a la app de escritorio lo que la API ya permite y la app todavía no: la boleta en PDF de un alumno (`GET /api/alumnos/{id}/boleta`), guardada donde la persona elija con un `FileChooser`.
> 5. Instala Docker, corre `./gradlew bootBuildImage` en `escuela-api` y lee la documentación de Spring Boot sobre cómo ejecutar la imagen junto con PostgreSQL.

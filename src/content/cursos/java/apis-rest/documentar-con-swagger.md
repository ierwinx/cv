---
titulo: "Documentar con OpenAPI y Swagger UI"
resumen: "Una API sin documentación no la usa nadie. springdoc-openapi genera la descripción OpenAPI de todas las rutas a partir del código, y Swagger UI la convierte en una página para leerla y probarla desde el navegador. Se completa con `@Tag`, `@Operation`, `@ApiResponse`, `@Schema`, `@Parameter` y `@ParameterObject`."
minutos: 20
orden: 7
---

Quien va a usar tu API necesita saber qué rutas hay, qué recibe cada una, qué responde y qué errores puede dar. Escribirlo a mano en un documento tiene un problema: el documento y el código se separan al primer cambio, y la documentación vieja es peor que ninguna.

## OpenAPI

**OpenAPI** es un formato estándar (un JSON o un YAML) para describir una API REST: sus rutas, parámetros, cuerpos, respuestas y seguridad. Como es un formato que entienden las máquinas, a partir de él hay herramientas que:

- Muestran la documentación como una página navegable, con un botón para probar cada ruta (**Swagger UI**).
- Generan clientes para otros lenguajes (TypeScript, Kotlin, Swift…) sin escribirlos a mano.
- Revisan que un cambio no rompa a los clientes que ya existen.

En Spring, la biblioteca **springdoc-openapi** lee tus controladores y genera la descripción sola, mientras la aplicación corre. Como sale del código, siempre está al día.

## Agregarlo

Una dependencia, que no viene en Spring Initializr:

```kotlin title="build.gradle.kts" en="escuela-api@l07" fragmento
// La documentación OpenAPI (/v3/api-docs) y la página de Swagger UI (/swagger-ui.html)
implementation("org.springdoc:springdoc-openapi-starter-webmvc-ui:3.2.1")
```

Y ya está. Al arrancar, la aplicación tiene dos rutas nuevas:

| Ruta | Qué es |
| --- | --- |
| `/v3/api-docs` | La descripción OpenAPI, en JSON (`/v3/api-docs.yaml` en YAML) |
| `/swagger-ui.html` | Swagger UI: la página para leerla y probarla |

Sin escribir nada más, springdoc ya sabe las rutas, sus métodos, los parámetros, la forma de cada *record* (con sus validaciones: `@NotBlank`, `@Pattern`, `@Max`…) y los códigos de respuesta más comunes. Lo que falta es lo que el código no dice: **para qué** sirve cada cosa.

## Los datos generales

El título, la versión y la descripción de la API se definen con un *bean* de tipo `OpenAPI`:

```java title="src/main/java/com/tunombre/escuelaapi/config/DocumentacionConfig.java" en="escuela-api@l07"
package com.tunombre.escuelaapi.config;

import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.info.License;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.boot.info.BuildProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Los datos generales de la documentación: título, versión y descripción. */
@Configuration
public class DocumentacionConfig {

    @Bean
    public OpenAPI documentacion(ObjectProvider<BuildProperties> proyecto) {
        // La versión de build.gradle.kts, gracias a buildInfo(); "dev" si se corre sin ella
        String version = proyecto.getIfAvailable() == null ? "dev" : proyecto.getIfAvailable().getVersion();
        return new OpenAPI().info(new Info()
                .title("API del control escolar")
                .version(version)
                .description("""
                        Alumnos y calificaciones de la Escuela Primaria Benito Juárez.
                        Los errores siguen el formato Problem Details (RFC 9457).""")
                .license(new License().name("Solo para uso interno de la escuela")));
    }
}
```

La versión sale de `build.gradle.kts`: con **`buildInfo()`**, Spring Boot guarda el nombre y la versión del proyecto al compilar, y los ofrece como un *bean* `BuildProperties`. `ObjectProvider` lo pide sin exigirlo (si la aplicación se corre sin ese archivo, el *bean* no existe y la versión queda en `"dev"`).

```kotlin title="build.gradle.kts" en="escuela-api@l07" fragmento
// Nombre y versión del proyecto, para la documentación y /actuator/info
springBoot {
	buildInfo()
}
```

## Describir cada ruta

Con las anotaciones de OpenAPI (del paquete `io.swagger.v3.oas.annotations`):

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l07" fragmento
@Tag(name = "Alumnos", description = "Alta, consulta, cambios y baja de alumnos")
@RestController
@RequestMapping("/api/alumnos")
public class AlumnoApi {

    private final AlumnoServicio alumnos;

    public AlumnoApi(AlumnoServicio alumnos) {
        this.alumnos = alumnos;
    }
```

| Anotación | Dónde | Para qué |
| --- | --- | --- |
| `@Tag` | La clase | Agrupa sus rutas en una sección con nombre y descripción |
| `@Operation` | Un método | Un resumen de una línea y, si hace falta, una descripción larga |
| `@ApiResponse` | Un método | Un código de respuesta posible y qué significa; con `content` dices la forma del cuerpo |
| `@Schema` | Un campo de un *record* | Su descripción y un ejemplo (`example`) |
| `@Parameter` | Un parámetro | Su descripción |
| `@ParameterObject` | Un parámetro que es un objeto | Que sus campos se documenten como parámetros sueltos de la URL |

**`@ParameterObject`** hace falta en `FiltroAlumnos` y en `Pageable`: sin él, springdoc los describe como un solo parámetro `filtro` de tipo objeto, cuando en realidad son `texto`, `grado`, `grupo`, `pagina`, `tamano` y `orden`. springdoc conoce los nombres en español de los parámetros de las páginas porque lee las mismas propiedades `spring.data.web.*`.

En los errores, `@Content(schema = @Schema(implementation = ProblemDetail.class))` dice que el cuerpo es un Problem Details.

Los ejemplos de `@Schema` son los que aparecerán en Swagger UI al probar un alta, en lugar de `"string"` en cada campo:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoPeticion.java" en="escuela-api@l07" fragmento
public record AlumnoPeticion(
        @Schema(example = "A-013")
        @NotBlank @Pattern(regexp = "A-\\d{3}", message = "debe tener la forma A-000") String matricula,
        @Schema(example = "Pablo") @NotBlank @Size(max = 80) String nombre,
        @Schema(example = "Ortiz Vega") @NotBlank @Size(max = 80) String apellidos,
        @Schema(example = "2019-05-02") @NotNull @Past LocalDate fechaNacimiento,
        @Schema(example = "2") @NotNull @Min(1) @Max(6) Integer grado,
        @Schema(example = "B") @NotBlank @Pattern(regexp = "[ABC]", message = "debe ser A, B o C") String grupo) {
}
```

```java title="src/main/java/com/tunombre/escuelaapi/api/FiltroAlumnos.java" en="escuela-api@l07" fragmento
public record FiltroAlumnos(
        @Parameter(description = "Parte del nombre, los apellidos o la matrícula") String texto,
        @Parameter(description = "Del 1 al 6") Integer grado,
        @Parameter(description = "A, B o C") String grupo) {
```

`CalificacionApi` lleva lo mismo: `@Tag(name = "Calificaciones")`, una `@Operation` por método y las respuestas `201`, `200` y `204`.

> [!consejo] Documenta lo que el código no dice
>
> No hace falta un `@Operation` que repita el nombre del método ni un `@ApiResponse` para cada código posible. Documenta lo que un cliente **no puede adivinar**: que la matrícula no cambia, que borrar a un alumno borra sus calificaciones, que un `PUT` responde `201` o `200`.

## Probarlo

```consola
$ curl -s http://localhost:8080/v3/api-docs | jq -c '.info.title, .info.version, (.paths | keys)'
"API del control escolar"
"0.0.1-SNAPSHOT"
["/api/alumnos","/api/alumnos/{alumnoId}/calificaciones","/api/alumnos/{alumnoId}/calificaciones/{materia}/{periodo}","/api/alumnos/{id}"]
$ curl -s http://localhost:8080/v3/api-docs | jq -c '[.paths["/api/alumnos"].get.parameters[].name]'
["texto","grado","grupo","pagina","tamano","orden"]
$ curl -s http://localhost:8080/v3/api-docs | jq -c '.components.schemas.AlumnoPeticion.properties.grado'
{"type":"integer","format":"int32","example":2,"maximum":6,"minimum":1}
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/swagger-ui.html
302 http://localhost:8080/swagger-ui/index.html
```

- La versión es la de `build.gradle.kts`.
- Los parámetros de la lista son los seis de la URL.
- El esquema de `grado` trae su ejemplo y sus límites, sacados de `@Min` y `@Max`.

Ahora abre **http://localhost:8080/swagger-ui.html** en el navegador. Verás las secciones *Alumnos* y *Calificaciones*, cada ruta con su método en color. Al abrir una, el botón **Try it out** te deja llenar los parámetros (o el cuerpo, ya con el ejemplo) y **Execute** manda la petición y muestra la respuesta, el código y hasta el comando `curl` equivalente. Al final de la página, en *Schemas*, están todos los *records*.

> [!aviso] ¿Swagger UI en producción?
>
> Depende de quién use la API. Si es interna (solo la usan tus propios clientes), muchos equipos la apagan en producción con `springdoc.api-docs.enabled=false` y `springdoc.swagger-ui.enabled=false` en `application-prod.properties`: no hace falta anunciarle tus rutas a todo el mundo. Si es pública, la documentación es parte del producto. En cualquier caso, la seguridad nunca debe depender de que nadie conozca las rutas.

> [!resumen] En resumen
>
> **OpenAPI** es el formato estándar para describir una API REST. **springdoc-openapi** lo genera a partir de los controladores y los *records*, en `/v3/api-docs`, y sirve **Swagger UI** en `/swagger-ui.html` para leerla y probarla. Un *bean* `OpenAPI` pone el título y la versión (de `buildInfo()`); `@Tag`, `@Operation`, `@ApiResponse`, `@Schema` y `@Parameter` agregan lo que el código no dice, y `@ParameterObject` documenta los objetos que llegan como parámetros de la URL.

> [!ejercicio] Practica
>
> 1. Descarga la descripción en YAML (`curl http://localhost:8080/v3/api-docs.yaml`) y ábrela en [editor.swagger.io](https://editor.swagger.io). ¿Qué te parece más fácil de leer?
> 2. Agrega a `AlumnoRespuesta` un `@Schema(description = …)` en `id` que diga que lo asigna el servidor.
> 3. Cambia la ruta de Swagger UI a `/docs` con `springdoc.swagger-ui.path=/docs`.

---
titulo: "Versiones de la API"
resumen: "Cambiar una API sin romper a quien ya la usa: qué cambios rompen y cuáles no, el versionado de Spring Framework 7 (`version` en `@GetMapping`, `spring.mvc.apiversion.*`, la versión en el encabezado `API-Version`), una versión por omisión, los encabezados `Deprecation` y `Sunset` para avisar que una versión se va, y el cliente pidiendo la versión 2 con `@HttpExchange(version = …)`."
minutos: 30
orden: 4
---

Una página web se puede cambiar cuando quieras: la próxima vez que alguien la abra, verá la nueva. Una API no: del otro lado hay **programas** escritos contra la forma que tenía ayer, que no se van a reescribir solos. La app de celular de la escuela, instalada en cientos de teléfonos, seguirá esperando el JSON de siempre durante meses.

## Qué cambios rompen

| No rompen | Rompen |
| --- | --- |
| Agregar un campo a una respuesta (`foto`) | Quitar un campo, o cambiarle el nombre |
| Agregar una dirección nueva | Cambiar el **tipo** de un campo |
| Agregar un parámetro opcional (`?simular`) | Volver obligatorio algo que era opcional |
| Aceptar un formato más | Cambiar el significado de un código de estado |

Los de la izquierda funcionan porque los clientes bien hechos **ignoran** lo que no conocen. Los de la derecha necesitan una **versión nueva** de la API: la vieja sigue respondiendo como siempre, y cada cliente se cambia a la nueva cuando puede.

El cambio que quiere hacer la escuela es de los que rompen: hoy el grupo son dos campos sueltos, y quieren un objeto con todo lo del grupo, para no tener que armar "1° A" en cada cliente.

```json
// versión 1
{"grado": 1, "grupo": "A"}

// versión 2
{"grupo": {"grado": 1, "letra": "A", "nombre": "1° A"}}
```

`grupo` cambia de **tipo** (de texto a objeto): un cliente de la versión 1 que lea `grupo` como texto fallaría.

## Dónde va la versión

Hay varias costumbres, y Spring entiende todas:

| Dónde | Ejemplo | Propiedad |
| --- | --- | --- |
| En la dirección | `/api/v2/alumnos` | `spring.mvc.apiversion.use.path-segment=1` |
| En un encabezado | `API-Version: 2` | `spring.mvc.apiversion.use.header=API-Version` |
| En un parámetro | `/api/alumnos?version=2` | `spring.mvc.apiversion.use.query-parameter=version` |
| En el tipo | `Accept: application/json;version=2` | `spring.mvc.apiversion.use.media-type-parameter…` |

En la dirección es lo más visible. Pero la dirección nombra al **recurso**, y el alumno 3 es el mismo alumno en las dos versiones; lo que cambia es su **representación**, como el JSON y el CSV de la lección anterior. Aquí irá en un **encabezado**, y la dirección se queda igual.

## La configuración

```properties title="src/main/resources/application.properties" en="escuela-api@l14" fragmento
# Las versiones de la API: el cliente la pide en el encabezado API-Version. Sin él, la 1,
# para que los clientes que ya existían sigan funcionando igual
spring.mvc.apiversion.use.header=API-Version
spring.mvc.apiversion.default=1
spring.mvc.apiversion.supported=1,2
```

- **`use.header`**: dónde buscar la versión.
- **`default=1`**: sin el encabezado, versión 1. Así, **todos** los clientes que ya existían siguen igual sin cambiar nada.
- **`supported`**: las versiones que existen. Otra cualquiera es un error.

Spring entiende las versiones como `MAYOR.MENOR.PARCHE`: `2` es `2.0.0`, y por eso, pedir la `3` da un error que dice `3.0.0`. El Problem Details de ese error, en `ManejoDeErrores`:

```java title="src/main/java/com/tunombre/escuelaapi/api/ManejoDeErrores.java" en="escuela-api@l14" fragmento
/** API-Version con una versión que no existe (3) o que no es una versión (dos). */
@ExceptionHandler
public ProblemDetail versionInvalida(InvalidApiVersionException ex) {
    ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
            "No existe la versión " + ex.getVersion() + " de la API");
    problema.setTitle("Versión inválida");
    return problema;
}
```

## La versión 2

La respuesta nueva es otro *record*; la versión 1 no se toca:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoRespuestaV2.java" en="escuela-api@l14"
package com.tunombre.escuelaapi.api;

import com.tunombre.escuelaapi.modelo.Alumno;
import java.time.LocalDate;

/**
 * Un alumno en la versión 2 de la API: el grupo ya no es una letra suelta, sino un objeto con el grado,
 * la letra y su nombre. Es un cambio que rompe a los clientes de la versión 1 ("grupo" cambia de tipo),
 * por eso va en una versión nueva.
 */
public record AlumnoRespuestaV2(Long id, String matricula, String nombre, String apellidos,
                                LocalDate fechaNacimiento, Grupo grupo, String foto) {

    public record Grupo(int grado, String letra, String nombre) {}

    public static AlumnoRespuestaV2 de(Alumno alumno) {
        AlumnoRespuesta v1 = AlumnoRespuesta.de(alumno);
        return new AlumnoRespuestaV2(v1.id(), v1.matricula(), v1.nombre(), v1.apellidos(), v1.fechaNacimiento(),
                new Grupo(alumno.getGrado(), alumno.getGrupo(), alumno.getGradoYGrupo()), v1.foto());
    }
}
```

Y en `AlumnoApi`, cada método dice de qué versión es, con **`version`** en su `@GetMapping`:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l14" fragmento
@GetMapping(produces = MediaType.APPLICATION_JSON_VALUE, version = "1")
public PagedModel<AlumnoRespuesta> lista(@ParameterObject FiltroAlumnos filtro,
                                         @ParameterObject @PageableDefault(size = 10, sort = {"apellidos", "nombre"})
                                         Pageable pagina, Authentication usuario) {
    // Un docente solo encuentra a los alumnos de sus grupos
    return new PagedModel<>(alumnos.buscar(filtro, Permisos.docenteOTodos(usuario), pagina).map(AlumnoRespuesta::de));
}

/** La misma búsqueda en la versión 2 (con API-Version: 2). */
@Operation(summary = "Buscar alumnos (versión 2)")
@GetMapping(produces = MediaType.APPLICATION_JSON_VALUE, version = "2")
public PagedModel<AlumnoRespuestaV2> listaV2(@ParameterObject FiltroAlumnos filtro,
                                             @ParameterObject @PageableDefault(size = 10, sort = {"apellidos", "nombre"})
                                             Pageable pagina, Authentication usuario) {
    return new PagedModel<>(alumnos.buscar(filtro, Permisos.docenteOTodos(usuario), pagina).map(AlumnoRespuestaV2::de));
}
```

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l14" fragmento
@GetMapping(path = "/{id}", version = "1")
@PreAuthorize("@permisos.puedeVerAlumno(#id)")
public AlumnoRespuesta uno(@PathVariable Long id) {
    return AlumnoRespuesta.de(alumnos.obtener(id));
}

@Operation(summary = "Un alumno (versión 2)")
@GetMapping(path = "/{id}", version = "2")
@PreAuthorize("@permisos.puedeVerAlumno(#id)")
public AlumnoRespuestaV2 unoV2(@PathVariable Long id) {
    return AlumnoRespuestaV2.de(alumnos.obtener(id));
}
```

Spring elige el método por la dirección, el método de HTTP, el `Accept`… y ahora también la versión. Lo importante es lo que **no** cambió: las calificaciones, las fotos, la boleta, la importación y la exportación a CSV **no tienen** `version`, y responden igual en las dos. Solo se duplica lo que cambia.

> [!consejo] Desde qué versión
>
> `version = "1.2+"` significa "de la 1.2 en adelante": el método sigue sirviendo en las versiones siguientes hasta que otro lo reemplace. Útil cuando una versión nueva cambia unas cuantas rutas y deja las demás.

## Avisar que una versión se va

Mantener dos versiones para siempre es trabajo doble. Lo normal es anunciar que la vieja es **obsoleta**, dar un plazo y, al final, quitarla. HTTP tiene encabezados para avisarlo en cada respuesta:

| Encabezado | Qué dice |
| --- | --- |
| `Deprecation` | Desde cuándo es obsoleta (RFC 9745) |
| `Sunset` | Cuándo dejará de existir (RFC 8594) |
| `Link: <…>; rel="deprecation"` | Dónde leer qué cambió y cómo pasarse a la nueva |

```java title="src/main/java/com/tunombre/escuelaapi/config/VersionesConfig.java" en="escuela-api@l14"
package com.tunombre.escuelaapi.config;

import java.net.URI;
import java.time.LocalDate;
import java.time.ZoneOffset;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.accept.ApiVersionDeprecationHandler;
import org.springframework.web.accept.StandardApiVersionDeprecationHandler;

/** Qué versiones de la API van de salida, y desde cuándo. */
@Configuration
public class VersionesConfig {

    /**
     * Las respuestas de la versión 1 llevan los encabezados Deprecation (desde cuándo es obsoleta), Sunset
     * (cuándo dejará de existir) y Link (dónde leer cómo cambiarse), para que los clientes se enteren a tiempo.
     */
    @Bean
    public ApiVersionDeprecationHandler versionesObsoletas() {
        StandardApiVersionDeprecationHandler obsoletas = new StandardApiVersionDeprecationHandler();
        obsoletas.configureVersion("1")
                .setDeprecationDate(LocalDate.of(2027, 1, 1).atStartOfDay(ZoneOffset.UTC))
                .setSunsetDate(LocalDate.of(2027, 8, 1).atStartOfDay(ZoneOffset.UTC))
                .setDeprecationLink(URI.create("https://escuela.local/api/cambios-de-la-version-2"));
        return obsoletas;
    }
}
```

Spring Boot conecta este *bean* solo: cada respuesta de la versión 1 lleva los tres encabezados. Un cliente atento (o quien revise sus registros) se entera a tiempo.

## Probarlo

```consola
$ TOKEN=$(curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | jq -r .token)
$ curl -s -i -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/alumnos/3 | tr -d '\r' | grep -iE "^(HTTP|deprecation|sunset|link|\{)"
HTTP/1.1 200
Deprecation: @1798761600
Link: <https://escuela.local/api/cambios-de-la-version-2>; rel="deprecation"; type="text/html"
Sunset: Sun, 01 Aug 2027 00:00:00 GMT
{"id":3,"matricula":"A-003","nombre":"Camila","apellidos":"Torres Vega","fechaNacimiento":"2019-11-23","grado":1,"grupo":"A","foto":null}
$ curl -s -i -H "Authorization: Bearer $TOKEN" -H "API-Version: 2" http://localhost:8080/api/alumnos/3 | tr -d '\r' | grep -iE "^(HTTP|deprecation|sunset|link|\{)"
HTTP/1.1 200
{"id":3,"matricula":"A-003","nombre":"Camila","apellidos":"Torres Vega","fechaNacimiento":"2019-11-23","grupo":{"grado":1,"letra":"A","nombre":"1° A"},"foto":null}
$ curl -s -H "Authorization: Bearer $TOKEN" -H "API-Version: 2" "http://localhost:8080/api/alumnos?tamano=2" | jq -c '.content[] | {matricula, grupo}'
{"matricula":"A-010","grupo":{"grado":2,"letra":"A","nombre":"2° A"}}
{"matricula":"A-005","grupo":{"grado":1,"letra":"B","nombre":"1° B"}}
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $TOKEN" -H "API-Version: 2" http://localhost:8080/api/alumnos/3/calificaciones
200
$ curl -s -H "Authorization: Bearer $TOKEN" -H "API-Version: 3" http://localhost:8080/api/alumnos/3 | jq -c
{"detail":"No existe la versión 3.0.0 de la API","status":400,"title":"Versión inválida"}
$ curl -s -H "Authorization: Bearer $TOKEN" -H "API-Version: dos" http://localhost:8080/api/alumnos/3 | jq -c
{"detail":"No existe la versión dos de la API","status":400,"title":"Versión inválida"}
$ curl -s http://localhost:8080/v3/api-docs | jq -c '[.paths["/api/alumnos/{id}"].get.parameters[].name]'
["id","API-Version"]
```

- Sin encabezado, la versión 1, como siempre, pero con el aviso: obsoleta desde el 1 de enero de 2027 (`@1798761600` son los segundos desde 1970, la forma que pide el estándar) y se irá el 1 de agosto.
- Con `API-Version: 2`, el grupo es un objeto, y sin avisos.
- Las calificaciones no tienen versión 2 propia: responden igual.
- La versión 3 no existe, y `dos` no es una versión: `400`.
- La documentación agrega el parámetro `API-Version` a cada operación, y Swagger UI lo muestra como un campo más.

## El cliente, en la versión 2

Del otro lado, el cliente del módulo anterior pasa a la versión 2. En `EscuelaApi`, el alumno tiene la forma nueva y la búsqueda pide su versión:

```java title="src/main/java/com/tunombre/escuelacliente/EscuelaApi.java" en="escuela-cliente@l14" fragmento
/** Solo los campos que este programa usa: los demás del JSON se ignoran. Con la forma de la versión 2. */
record Alumno(long id, String matricula, String nombre, String apellidos, Grupo grupo) {
    record Grupo(int grado, String letra, String nombre) {}
}
```

```java title="src/main/java/com/tunombre/escuelacliente/EscuelaApi.java" en="escuela-cliente@l14" fragmento
/** La versión 2 de la búsqueda: el cliente la manda en el encabezado API-Version (ver application.properties). */
@GetExchange(url = "/alumnos", version = "2")
Pagina<Alumno> alumnos(@RequestHeader("Authorization") String autorizacion,
                       @RequestParam int pagina, @RequestParam int tamano);
```

Y en su `application.properties`, en qué encabezado mandarla:

```properties title="src/main/resources/application.properties" en="escuela-cliente@l14" fragmento
# Las llamadas con version = "…" en @HttpExchange mandan la versión en este encabezado
spring.http.serviceclient.escuela.apiversion.insert.header=API-Version
```

El reporte ya puede usar el nombre del grupo tal cual:

```java title="src/main/java/com/tunombre/escuelacliente/ReporteDeReprobadas.java" en="escuela-cliente@l14" fragmento
IO.println("%s %-25s %s  %-12s periodo %d: %s".formatted(alumno.matricula(),
        alumno.nombre() + " " + alumno.apellidos(), alumno.grupo().nombre(),
        c.materia(), c.periodo(), c.calificacion()));
```

```consola
$ cd ../escuela-cliente
$ ./gradlew -q bootRun --args='--escuela.correo=direccion@escuela.local --escuela.contrasena=admin123'
A-003 Camila Torres Vega        1° A  MATEMATICAS  periodo 1: 5.0
Revisados: 12 alumnos
```

Las calificaciones se piden sin versión (la API responde la 1, que para ellas es la única), y el cliente sigue funcionando igual.

## Las pruebas

```java title="src/test/java/com/tunombre/escuelaapi/api/VersionesApiTests.java" en="escuela-api@l14" fragmento
    @Test
    void sinVersionEsLaUnoYAvisaQueEsObsoleta() {
        assertThat(mvc.get().uri("/api/alumnos/1").with(DIRECCION))
                .hasStatusOk()
                .containsHeader("Deprecation")
                .containsHeader("Sunset")
                .bodyJson().extractingPath("$.grupo").isEqualTo("A");
    }

    @Test
    void laVersionDosTraeElGrupoComoObjeto() {
        assertThat(mvc.get().uri("/api/alumnos/1").with(DIRECCION).header("API-Version", "2"))
                .hasStatusOk()
                .doesNotContainHeader("Deprecation")
                .bodyJson().extractingPath("$.grupo.nombre").isEqualTo("1° A");
    }

    @Test
    void loQueNoCambioRespondeEnLasDosVersiones() {
        assertThat(mvc.get().uri("/api/alumnos/1/calificaciones").with(DIRECCION).header("API-Version", "2"))
                .hasStatusOk();
    }

    @Test
    void unaVersionQueNoExisteEs400() {
        assertThat(mvc.get().uri("/api/alumnos/1").with(DIRECCION).header("API-Version", "3"))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson().extractingPath("$.title").isEqualTo("Versión inválida");
    }
}
```

`containsHeader` y `doesNotContainHeader` revisan que el aviso salga solo en la versión 1.

> [!resumen] En resumen
>
> Agregar es seguro; **quitar o cambiar el tipo** de algo rompe a los clientes y pide una **versión nueva**. En Spring Framework 7, cada método dice su versión con **`version = "2"`** en el `@GetMapping`, y `spring.mvc.apiversion.*` dice dónde viene (aquí, el encabezado **`API-Version`**), cuál es la de omisión y cuáles existen. Solo se duplican los métodos que cambian. Con **`StandardApiVersionDeprecationHandler`**, las respuestas de la versión vieja llevan **`Deprecation`**, **`Sunset`** y **`Link`**. Del lado del cliente, **`@GetExchange(version = "2")`** con `spring.http.serviceclient.<grupo>.apiversion.insert.header`.

> [!ejercicio] Practica
>
> 1. Cambia la configuración para que la versión vaya en la dirección (`/api/v2/alumnos`) en lugar del encabezado. ¿Qué tienes que cambiar en los controladores? ¿Y en el cliente?
> 2. Quita `spring.mvc.apiversion.default` y pide un alumno sin encabezado. ¿Qué responde? ¿Por qué no conviene hacerlo en una API que ya tiene clientes?
> 3. Haz una versión 2 de `POST /api/alumnos` que reciba el grupo como en la respuesta nueva (`{"grupo": {"grado": 1, "letra": "A"}}`).

---
titulo: "Cambios parciales con PATCH"
resumen: "`PUT` reemplaza al recurso completo; `PATCH`, solo lo que viene. JSON Merge Patch (RFC 7386) con `application/merge-patch+json`: un campo cambia, un `null` lo borra y lo que falta se queda igual. Aplicarlo con el `JsonNode` de Jackson 3, validar el resultado con las mismas reglas de `PUT`, rechazar campos que no existen y los errores de tipo."
minutos: 30
orden: 5
---

Para cambiar a Camila de grupo, hoy hay que mandar **todo** el alumno con `PUT`: matrícula, nombre, apellidos, fecha de nacimiento, grado y grupo. Si el cliente tenía una copia vieja (alguien le corrigió los apellidos hace un momento), el `PUT` **regresa** los apellidos viejos sin que nadie lo note.

`PATCH` es el método de HTTP para los cambios **parciales**: llega solo lo que cambia.

```texto
PATCH /api/alumnos/3
Content-Type: application/merge-patch+json

{"grupo": "C"}
```

## Qué es un parche

`PATCH` no dice **cómo** se escribe el cambio; eso lo dice el `Content-Type`. Hay dos formatos estándar:

| Formato | Tipo | Se ve así |
| --- | --- | --- |
| **JSON Merge Patch** (RFC 7386) | `application/merge-patch+json` | `{"grupo": "C"}` |
| JSON Patch (RFC 6902) | `application/json-patch+json` | `[{"op": "replace", "path": "/grupo", "value": "C"}]` |

JSON Patch es una lista de operaciones (agregar, quitar, mover, copiar, probar) y sirve para cambios finos dentro de listas. **JSON Merge Patch** tiene la misma forma que el recurso, solo con lo que cambia, y es el que casi todos los clientes esperan. Sus reglas caben en una línea:

- Un campo **con valor** lo reemplaza.
- Un campo **con `null`** lo borra.
- Un campo que **no viene** se queda igual.

(La consecuencia: con Merge Patch no se puede poner un campo en `null` a propósito, porque `null` significa "bórralo". Para un alumno da igual: ningún campo puede quedar vacío.)

## Aplicar el parche

El algoritmo del RFC, con el árbol de JSON de Jackson (`JsonNode`):

```java title="src/main/java/com/tunombre/escuelaapi/api/MergePatch.java" en="escuela-api@l15"
package com.tunombre.escuelaapi.api;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.JsonNodeFactory;
import tools.jackson.databind.node.ObjectNode;

/**
 * JSON Merge Patch (RFC 7386): el parche tiene la forma del recurso, pero solo con lo que cambia.
 * Un campo con valor lo reemplaza, un campo con null lo borra y lo que no viene se queda igual.
 */
public final class MergePatch {

    private MergePatch() {}

    public static JsonNode aplicar(JsonNode objetivo, JsonNode parche) {
        if (!parche.isObject()) {
            return parche;                       // un texto, un número o una lista: reemplaza todo
        }
        ObjectNode resultado = objetivo != null && objetivo.isObject()
                ? ((ObjectNode) objetivo).deepCopy()
                : JsonNodeFactory.instance.objectNode();
        for (var campo : parche.properties()) {
            if (campo.getValue().isNull()) {
                resultado.remove(campo.getKey());
            } else {
                resultado.set(campo.getKey(), aplicar(resultado.get(campo.getKey()), campo.getValue()));
            }
        }
        return resultado;
    }
}
```

Es **recursivo**: si el campo es un objeto dentro de otro, se aplica lo mismo adentro. Y no cambia el objetivo: `deepCopy()` trabaja sobre una copia.

> [!nota] Jackson 3
>
> Spring Boot 4 usa **Jackson 3**, que vive en el paquete `tools.jackson` (Jackson 2 estaba en `com.fasterxml.jackson`). Las anotaciones, como `@JsonProperty`, siguen en `com.fasterxml.jackson.annotation`. El *bean* que convierte entre objetos y JSON es `JsonMapper`.

## El servicio

La idea: convertir al alumno **de ahora** en JSON, poner el parche encima y convertir el resultado en un `AlumnoPeticion`, el mismo *record* de `PUT`. Así se reusan **todas** sus validaciones: un `PATCH` nunca deja a un alumno con datos que un `PUT` rechazaría. Para lo primero, `AlumnoPeticion` aprende a crearse desde un alumno:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoPeticion.java" en="escuela-api@l15" fragmento
/** Los datos que el alumno ya tiene: el punto de partida de un PATCH. */
public static AlumnoPeticion de(Alumno alumno) {
    return new AlumnoPeticion(alumno.getMatricula(), alumno.getNombre(), alumno.getApellidos(),
            alumno.getFechaNacimiento(), alumno.getGrado(), alumno.getGrupo());
}
```

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l15" fragmento
/** Los campos que puede traer un PATCH: los de AlumnoPeticion. */
private static final Set<String> CAMPOS = Arrays.stream(AlumnoPeticion.class.getRecordComponents())
        .map(RecordComponent::getName)
        .collect(Collectors.toSet());

private final AlumnoRepositorio repositorio;
private final CarpetaDeFotos fotos;
private final JsonMapper json;
private final Validator validador;

public AlumnoServicio(AlumnoRepositorio repositorio, CarpetaDeFotos fotos, JsonMapper json, Validator validador) {
    this.repositorio = repositorio;
    this.fotos = fotos;
    this.json = json;
    this.validador = validador;
}
```

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l15" fragmento
public Alumno cambiar(Long id, JsonNode parche) {
    if (!parche.isObject()) {
        throw new DatosInvalidosException(Map.of("cuerpo", "debe ser un objeto JSON"));
    }
    Map<String, String> errores = new TreeMap<>();
    parche.propertyNames().stream()
            .filter(campo -> !CAMPOS.contains(campo))
            .forEach(campo -> errores.put(campo, "no existe este campo"));
    if (!errores.isEmpty()) {
        throw new DatosInvalidosException(errores);
    }
    JsonNode combinado = MergePatch.aplicar(json.valueToTree(AlumnoPeticion.de(obtener(id))), parche);
    AlumnoPeticion datos;
    try {
        datos = json.treeToValue(combinado, AlumnoPeticion.class);
    } catch (MismatchedInputException e) {
        // {"grado": "dos"}: el campo que no se pudo convertir es el último de la ruta del error
        String campo = e.getPath().isEmpty() ? "cuerpo" : e.getPath().getLast().getPropertyName();
        throw new DatosInvalidosException(Map.of(campo, "no tiene el tipo correcto"));
    }
    for (ConstraintViolation<AlumnoPeticion> v : validador.validate(datos)) {
        errores.putIfAbsent(v.getPropertyPath().toString(), v.getMessage());
    }
    if (!errores.isEmpty()) {
        throw new DatosInvalidosException(errores);
    }
    return actualizar(id, datos);
}
```

Paso por paso:

1. **El cuerpo debe ser un objeto.** `[1, 2]` es JSON válido, pero no es un parche de alumno.
2. **Campos que no existen.** Por omisión, Spring Boot configura Jackson para **ignorar** los campos desconocidos. Con `PUT` eso no importa (si falta un campo de verdad, la validación lo dice), pero en un `PATCH` sería un error silencioso: `{"grupoo": "C"}` respondería `200` sin cambiar nada. Los nombres válidos salen del propio *record*: `getRecordComponents()`.
3. **`valueToTree`**: el alumno de ahora, como `JsonNode`. Encima, el parche.
4. **`treeToValue`**: el resultado, como `AlumnoPeticion`. Si un valor no tiene el tipo correcto (`{"grado": "dos"}`), Jackson lanza `MismatchedInputException`, cuya **ruta** (`getPath()`) dice en qué campo fue.
5. **Validar**, con el `Validator` de siempre, como en la importación.
6. **`actualizar`**, el mismo de `PUT`: también revisa que la matrícula no cambie.

Los errores usan una excepción nueva, con el mismo formato que el `400` de `@Valid`:

```java title="src/main/java/com/tunombre/escuelaapi/servicio/DatosInvalidosException.java" en="escuela-api@l15" fragmento
/** Datos que no pasan la validación y que no llegaron por @Valid (un PATCH, por ejemplo): el mismo 400 que @Valid. */
public class DatosInvalidosException extends ErrorResponseException {

    public DatosInvalidosException(Map<String, String> errores) {
        super(HttpStatus.BAD_REQUEST, problema(errores), null);
    }

    private static ProblemDetail problema(Map<String, String> errores) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Revisa los campos de \"errores\"");
        problema.setTitle("Datos inválidos");
        problema.setProperty("errores", errores);
        return problema;
    }
}
```

## La ruta

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l15" fragmento
/** PATCH cambia solo lo que viene en el cuerpo, con JSON Merge Patch (RFC 7386). */
@Operation(summary = "Cambiar solo algunos datos de un alumno", description = """
        JSON Merge Patch (RFC 7386), con Content-Type: application/merge-patch+json. Llegan solo los             campos que cambian; los demás se quedan igual. El resultado debe ser válido, como en PUT.""")
@io.swagger.v3.oas.annotations.parameters.RequestBody(content = @Content(
        mediaType = "application/merge-patch+json",
        schema = @Schema(implementation = AlumnoPeticion.class),
        examples = @ExampleObject(value = "{\"grupo\": \"C\"}")))
@PatchMapping(path = "/{id}", consumes = "application/merge-patch+json")
public AlumnoRespuesta cambiar(@PathVariable Long id, @RequestBody JsonNode parche) {
    return AlumnoRespuesta.de(alumnos.cambiar(id, parche));
}
```

- **`consumes = "application/merge-patch+json"`**: si el cliente manda `application/json`, `415`. Así nadie confunde un parche con un alumno completo.
- **`@RequestBody JsonNode`**: el cuerpo llega como árbol de JSON, sin convertirlo en ningún *record*. Spring sabe leer `application/merge-patch+json` con Jackson porque termina en `+json`.
- La anotación `RequestBody` de **springdoc** (con su nombre completo, porque se llama igual que la de Spring) documenta el tipo y un ejemplo: si no, Swagger UI mostraría un objeto cualquiera.

Y en `SeguridadConfig`, como `PUT`, solo la dirección:

```java title="src/main/java/com/tunombre/escuelaapi/config/SeguridadConfig.java" en="escuela-api@l15" fragmento
.requestMatchers(HttpMethod.PATCH, "/api/alumnos/*").hasRole("ADMIN")
```

De paso, el `415` también tiene su título y detalle en español:

```properties title="src/main/resources/messages.properties" en="escuela-api@l15" fragmento
problemDetail.title.org.springframework.web.HttpMediaTypeNotSupportedException=Formato no aceptado
problemDetail.org.springframework.web.HttpMediaTypeNotSupportedException=Esta dirección no acepta {0}; acepta {1}
```

## Probarlo

```consola
$ TOKEN=$(curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | jq -r .token)
$ parche() { curl -s -w " %{http_code}\n" -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/merge-patch+json" -d "$1" http://localhost:8080/api/alumnos/3; }
$ parche '{"grupo": "C"}'
{"id":3,"matricula":"A-003","nombre":"Camila","apellidos":"Torres Vega","fechaNacimiento":"2019-11-23","grado":1,"grupo":"C","foto":null} 200
$ parche '{"grado": 2, "apellidos": "Torres Vega Luna"}'
{"id":3,"matricula":"A-003","nombre":"Camila","apellidos":"Torres Vega Luna","fechaNacimiento":"2019-11-23","grado":2,"grupo":"C","foto":null} 200
$ parche '{"nombre": null}'
{"detail":"Revisa los campos de \"errores\"","status":400,"title":"Datos inválidos","errores":{"nombre":"no debe estar vacío"}} 400
$ parche '{"grado": "dos"}'
{"detail":"Revisa los campos de \"errores\"","status":400,"title":"Datos inválidos","errores":{"grado":"no tiene el tipo correcto"}} 400
$ parche '{"grupoo": "B"}'
{"detail":"Revisa los campos de \"errores\"","status":400,"title":"Datos inválidos","errores":{"grupoo":"no existe este campo"}} 400
$ parche '{"matricula": "A-099"}'
{"detail":"La matrícula no se puede cambiar (es A-003)","status":409,"title":"Conflicto"} 409
$ parche '[1, 2]'
{"detail":"Revisa los campos de \"errores\"","status":400,"title":"Datos inválidos","errores":{"cuerpo":"debe ser un objeto JSON"}} 400
$ curl -s -w " %{http_code}\n" -X PATCH -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{"grupo": "A"}' http://localhost:8080/api/alumnos/3
{"detail":"Esta dirección no acepta application/json; acepta [application/merge-patch+json]","status":415,"title":"Formato no aceptado"} 415
```

- `parche` es una función de la terminal, para no repetir el `curl` completo. Recibe el cuerpo en `$1`.
- Cambiar el grupo deja todo lo demás igual. Dos campos a la vez, también.
- `null` en el nombre lo **borra**, y un alumno sin nombre no es válido: `400`, con el mismo mensaje que daría `PUT`.
- Un tipo equivocado y un campo que no existe, `400` con el campo culpable.
- La matrícula no cambia, ni con `PATCH`: `409`.
- Con `application/json` en lugar de `merge-patch+json`: `415`, y el detalle dice cuál sí.

> [!consejo] Y si dos personas cambian al mismo alumno a la vez
>
> `PATCH` reduce el problema (cada quien manda solo su campo), pero no lo quita: si dos cambian el **mismo** campo, gana el último. La solución de HTTP son las **actualizaciones condicionales**: el `GET` responde una `ETag` (por ejemplo, la versión del registro, con `@Version` de JPA), y el cliente manda `If-Match: <etag>` con su `PATCH`. Si alguien cambió al alumno mientras tanto, la etiqueta ya no coincide, y la respuesta es **`412 Precondition Failed`**: hay que volver a leerlo antes de cambiarlo.

## Las pruebas

```java title="src/test/java/com/tunombre/escuelaapi/api/ParcheApiTests.java" en="escuela-api@l15" fragmento
    private static final MediaType MERGE_PATCH = MediaType.parseMediaType("application/merge-patch+json");

    private static final RequestPostProcessor DIRECCION = jwt()
            .jwt(token -> token.subject("direccion@escuela.local"))
            .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));

    @Autowired
    private MockMvcTester mvc;

    @Test
    void cambiaSoloLoQueViene() {
        assertThat(mvc.patch().uri("/api/alumnos/1").with(DIRECCION).contentType(MERGE_PATCH).content("""
                {"grupo": "C"}"""))
                .hasStatusOk()
                .bodyJson()
                .hasPathSatisfying("$.grupo", g -> g.assertThat().isEqualTo("C"))
                .hasPathSatisfying("$.nombre", n -> n.assertThat().isEqualTo("Ana"));
    }

    @Test
    void elResultadoSeValidaComoEnPut() {
        assertThat(mvc.patch().uri("/api/alumnos/1").with(DIRECCION).contentType(MERGE_PATCH).content("""
                {"nombre": null, "grado": 9}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .hasPathSatisfying("$.errores.nombre", m -> m.assertThat().isEqualTo("no debe estar vacío"))
                .hasPathSatisfying("$.errores.grado", m -> m.assertThat().isEqualTo("debe ser menor que o igual a 6"));
    }

    @Test
    void unCampoQueNoExisteSeRechaza() {
        assertThat(mvc.patch().uri("/api/alumnos/1").with(DIRECCION).contentType(MERGE_PATCH).content("""
                {"grupoo": "B"}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson().extractingPath("$.errores.grupoo").isEqualTo("no existe este campo");
    }
}
```

`MediaType.parseMediaType` arma el tipo `application/merge-patch+json`, que no tiene constante propia en Spring.

> [!resumen] En resumen
>
> **`PUT`** reemplaza el recurso completo; **`PATCH`**, solo lo que viene. Con **JSON Merge Patch** (`application/merge-patch+json`), el parche tiene la forma del recurso: un valor reemplaza, `null` borra y lo que falta se queda. Se aplica sobre el recurso de ahora convertido en **`JsonNode`** (`valueToTree`), y el resultado se convierte en el *record* de `PUT` (`treeToValue`) para validarlo con **las mismas reglas**. Hay que rechazar a mano los **campos que no existen** (Jackson los ignora) y convertir los errores de tipo en un `400` con su campo. **`consumes`** exige el tipo correcto (`415` si no).

> [!ejercicio] Practica
>
> 1. Agrega `PATCH /api/alumnos/{id}/calificaciones/{materia}/{periodo}` (solo el campo `calificacion`). ¿Vale la pena, o basta con el `PUT` que ya existe? ¿Por qué?
> 2. Implementa el `If-Match` del consejo: agrega `@Version private long version` a `Alumno` (y su columna con una migración), responde la `ETag` en `GET /api/alumnos/{id}` y compárala en el `PATCH`.
> 3. Escribe una prueba que mande `{"fechaNacimiento": "2030-01-01"}` y revise el mensaje de `@Past`.

---
titulo: "Errores con Problem Details"
resumen: "Un solo formato para todos los errores: Problem Details (RFC 9457) con `spring.mvc.problemdetails.enabled`, excepciones propias que heredan de `ErrorResponseException`, un `@RestControllerAdvice` que extiende `ResponseEntityExceptionHandler` para decir qué campo falló, y títulos en español con `messages.properties`."
minutos: 25
orden: 4
---

Hasta ahora, cuando algo sale mal, la API responde con el formato propio de Spring Boot: `timestamp`, `status`, `error` y `path`. No dice qué campo está mal ni qué matrícula chocó, y cada *framework* tiene el suyo: un cliente que habla con APIs de Spring, de Node y de Python tendría que entender tres formatos.

## Un estándar: Problem Details

El **RFC 9457** (*Problem Details for HTTP APIs*) define un formato común para los errores. Se reconoce por su tipo de contenido, `application/problem+json`, y tiene estos campos:

| Campo | Qué es |
| --- | --- |
| `type` | Una URL que identifica el tipo de problema. Si se omite, vale `about:blank`: "el código de estado lo dice todo" |
| `title` | Un resumen corto del tipo de problema, igual para todos los casos: `"No encontrado"` |
| `status` | El código de estado, repetido en el cuerpo |
| `detail` | Qué pasó **esta vez**: `"No existe el alumno 999"` |
| `instance` | La URL de esta ocurrencia del problema (opcional) |

Y se puede **extender** con campos propios: aquí, `errores`, con el mensaje de cada campo inválido.

Spring trae una clase para este formato, **`ProblemDetail`**, y Spring Boot lo usa para todos los errores de Spring MVC con una propiedad:

```properties title="src/main/resources/application.properties" en="escuela-api@l04" fragmento
# Mensajes en español de México siempre, aunque el cliente pida otro idioma (Accept-Language)
# o el servidor esté configurado en inglés
spring.web.locale=es_MX
spring.web.locale-resolver=fixed

# Los errores, como Problem Details (application/problem+json)
spring.mvc.problemdetails.enabled=true
```

El idioma queda fijo en español de México: así los mensajes de validación (`"no debe estar vacío"`) salen siempre en español, aunque la computadora del servidor esté en inglés o el cliente mande `Accept-Language: en`. Una API con clientes en varios idiomas haría lo contrario: dejaría que cada petición eligiera.

## Excepciones que ya saben cómo responder

En la lección anterior, `ConflictoException` usaba `@ResponseStatus`, que solo elige el código. Spring tiene una clase base mejor, **`ErrorResponseException`**: la excepción **lleva su propio `ProblemDetail`**, con el título y el detalle que verá el cliente.

```java title="src/main/java/com/tunombre/escuelaapi/servicio/NoEncontradoException.java" en="escuela-api@l04"
package com.tunombre.escuelaapi.servicio;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;

/** Se pidió algo que no existe: 404, con un Problem Details que dice qué faltó. */
public class NoEncontradoException extends ErrorResponseException {

    public NoEncontradoException(String detalle) {
        super(HttpStatus.NOT_FOUND, problema(HttpStatus.NOT_FOUND, "No encontrado", detalle), null);
    }

    static ProblemDetail problema(HttpStatus estado, String titulo, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(estado, detalle);
        problema.setTitle(titulo);
        return problema;
    }
}
```

```java title="src/main/java/com/tunombre/escuelaapi/servicio/ConflictoException.java" en="escuela-api@l04"
package com.tunombre.escuelaapi.servicio;

import org.springframework.http.HttpStatus;
import org.springframework.web.ErrorResponseException;

/** La petición está bien escrita, pero choca con lo que ya hay (una matrícula repetida): 409 Conflict. */
public class ConflictoException extends ErrorResponseException {

    public ConflictoException(String detalle) {
        super(HttpStatus.CONFLICT, NoEncontradoException.problema(HttpStatus.CONFLICT, "Conflicto", detalle), null);
    }
}
```

Ahora el mensaje sí llega al cliente, y no hay riesgo: lo escribiste tú, a propósito, para él. El tercer argumento de `super` es la causa (otra excepción), que aquí no hay.

Con una excepción para el `404`, el servicio queda más sencillo: `obtener(id)` devuelve el alumno o lanza la excepción, y ya no hace falta pasar `Optional` de un lado a otro:

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l04" fragmento
    public Alumno obtener(Long id) {
        return repositorio.findById(id).orElseThrow(() -> new NoEncontradoException("No existe el alumno " + id));
    }

    @Transactional
    public Alumno agregar(AlumnoPeticion datos) {
        if (repositorio.existsByMatricula(datos.matricula())) {
            throw new ConflictoException("Ya existe un alumno con la matrícula " + datos.matricula());
        }
        return repositorio.save(new Alumno(datos.matricula(), datos.nombre().strip(), datos.apellidos().strip(),
                datos.fechaNacimiento(), datos.grado(), datos.grupo()));
    }

    /** La matrícula es la identidad del alumno en la escuela: no cambia. */
    @Transactional
    public Alumno actualizar(Long id, AlumnoPeticion datos) {
        Alumno alumno = obtener(id);
        if (!alumno.getMatricula().equals(datos.matricula())) {
            throw new ConflictoException("La matrícula no se puede cambiar (es " + alumno.getMatricula() + ")");
        }
        alumno.actualizar(datos.nombre().strip(), datos.apellidos().strip(), datos.fechaNacimiento(),
                datos.grado(), datos.grupo());
        return alumno;
    }

    @Transactional
    public void eliminar(Long id) {
        repositorio.delete(obtener(id));
    }
}
```

Y el controlador también: cada método devuelve directamente el *record* (Spring responde `200`), y `DELETE` dice su código con `@ResponseStatus`:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l04" fragmento
    /** Si no existe, el servicio lanza NoEncontradoException: 404 con un Problem Details. */
    @GetMapping("/{id}")
    public AlumnoRespuesta uno(@PathVariable Long id) {
        return AlumnoRespuesta.de(alumnos.obtener(id));
    }

    /** 201 Created, con la dirección del alumno nuevo en el encabezado Location y el alumno en el cuerpo. */
    @PostMapping
    public ResponseEntity<AlumnoRespuesta> agregar(@Valid @RequestBody AlumnoPeticion peticion,
                                                   UriComponentsBuilder uris) {
        Alumno alumno = alumnos.agregar(peticion);
        URI direccion = uris.path("/api/alumnos/{id}").buildAndExpand(alumno.getId()).toUri();
        return ResponseEntity.created(direccion).body(AlumnoRespuesta.de(alumno));
    }

    /** PUT reemplaza al alumno completo: llegan todos sus datos, no solo los que cambian. */
    @PutMapping("/{id}")
    public AlumnoRespuesta actualizar(@PathVariable Long id, @Valid @RequestBody AlumnoPeticion peticion) {
        return AlumnoRespuesta.de(alumnos.actualizar(id, peticion));
    }

    /** 204 No Content: se borró y no hay nada que devolver. */
    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable Long id) {
        alumnos.eliminar(id);
    }
}
```

`POST` sigue con `ResponseEntity`, porque necesita el `201` y el encabezado `Location`.

## Un lugar para todos los errores

Un **`@RestControllerAdvice`** es como el `@ControllerAdvice` del control escolar, pero sus métodos devuelven el cuerpo de la respuesta (como un `@RestController`). Si además **hereda de `ResponseEntityExceptionHandler`**, ya convierte a Problem Details todas las excepciones de Spring MVC: JSON mal escrito, método no permitido, parámetro del tipo equivocado, ruta que no existe… y las `ErrorResponseException`. Tú solo agregas o cambias lo que necesitas:

```java title="src/main/java/com/tunombre/escuelaapi/api/ManejoDeErrores.java" en="escuela-api@l04"
package com.tunombre.escuelaapi.api;

import java.util.Map;
import java.util.TreeMap;
import org.springframework.context.i18n.LocaleContextHolder;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Todos los errores de la API como Problem Details (RFC 9457, application/problem+json).
 * La clase de la que hereda ya convierte los errores de Spring MVC (JSON mal escrito, método no permitido…)
 * y las ErrorResponseException, como NoEncontradoException; aquí se agrega lo que falta.
 */
@RestControllerAdvice
public class ManejoDeErrores extends ResponseEntityExceptionHandler {

    /** Validación: además del mensaje general, qué campo falló y por qué. */
    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException ex,
            HttpHeaders encabezados, HttpStatusCode estado, WebRequest peticion) {
        Map<String, String> errores = new TreeMap<>();
        ex.getBindingResult().getFieldErrors()
                .forEach(error -> errores.putIfAbsent(error.getField(), error.getDefaultMessage()));
        // El cuerpo con el título y el detalle de messages.properties, y además los errores de cada campo
        ProblemDetail problema = ex.updateAndGetBody(getMessageSource(), LocaleContextHolder.getLocale());
        problema.setProperty("errores", errores);
        return handleExceptionInternal(ex, problema, encabezados, estado, peticion);
    }

    /**
     * La base de datos rechazó algo que la aplicación no vio venir: dos altas con la misma matrícula
     * en el mismo instante, por ejemplo. Sin esto, sería un 500.
     */
    @ExceptionHandler
    public ProblemDetail conflictoEnLaBase(DataIntegrityViolationException ex) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Los datos chocan con otros que ya existen");
        problema.setTitle("Conflicto");
        return problema;
    }
}
```

- **`handleMethodArgumentNotValid`** es el método que atiende los errores de `@Valid`. Se sobrescribe para agregar el campo `errores`: un mapa de campo a mensaje. `TreeMap` los ordena por nombre, y `putIfAbsent` deja un solo mensaje por campo (el primero), aunque fallen varias validaciones del mismo.
- **`ex.updateAndGetBody(…)`** devuelve el `ProblemDetail` de la excepción con el título y el detalle **traducidos** (de `messages.properties`, abajo). `setProperty` le agrega el campo extra.
- **`handleExceptionInternal`** termina la respuesta como lo haría la clase base (encabezados, tipo de contenido).
- **`@ExceptionHandler`** con una `DataIntegrityViolationException`: si la base rechaza algo (la restricción `UNIQUE` en dos altas simultáneas), es un `409`, no un `500`. Al devolver un `ProblemDetail`, Spring usa su `status` como código de la respuesta.

## Los mensajes en español

Los títulos y detalles de los errores de Spring MVC están en inglés (`"Bad Request"`, `"Invalid request content."`). `ResponseEntityExceptionHandler` busca primero si hay uno propio en **`messages.properties`**, con la clave `problemDetail.title.` o `problemDetail.` seguida del nombre completo de la clase de la excepción:

```properties title="src/main/resources/messages.properties" en="escuela-api@l04"
# Títulos y detalles en español para los errores de Spring MVC (este archivo se lee como UTF-8).
# La clave es problemDetail.title.<clase de la excepción> o problemDetail.<clase de la excepción>
problemDetail.title.org.springframework.web.bind.MethodArgumentNotValidException=Datos inválidos
problemDetail.org.springframework.web.bind.MethodArgumentNotValidException=Revisa los campos de "errores"
problemDetail.title.org.springframework.http.converter.HttpMessageNotReadableException=JSON inválido
problemDetail.org.springframework.http.converter.HttpMessageNotReadableException=El cuerpo no es un JSON válido o un valor no tiene el tipo correcto
problemDetail.title.org.springframework.web.method.annotation.MethodArgumentTypeMismatchException=Parámetro inválido
problemDetail.org.springframework.beans.TypeMismatchException=El valor "{1}" no sirve para "{0}"
problemDetail.title.org.springframework.web.HttpRequestMethodNotSupportedException=Método no permitido
problemDetail.org.springframework.web.HttpRequestMethodNotSupportedException=Esta dirección no acepta {0}
problemDetail.title.org.springframework.web.servlet.resource.NoResourceFoundException=No encontrado
problemDetail.org.springframework.web.servlet.resource.NoResourceFoundException=No existe la dirección /{0}
```

- Los `{0}` y `{1}` son los datos de cada excepción: el método que no se permite, el parámetro y el valor que no se pudo convertir. Cada excepción documenta cuáles da.
- `TypeMismatchException` es la clase base de `MethodArgumentTypeMismatchException`: el detalle se busca con el nombre de la base.
- A diferencia de `application.properties`, **`messages.properties` se lee como UTF-8**: los acentos se escriben tal cual.

## Probarlo

```consola
$ curl -s http://localhost:8080/api/alumnos/999 | jq
{
  "detail": "No existe el alumno 999",
  "status": 404,
  "title": "No encontrado"
}
$ curl -s -i -H "Content-Type: application/json" -d '{"matricula": "13", "grado": 7}' http://localhost:8080/api/alumnos
HTTP/1.1 400
Content-Type: application/problem+json
Transfer-Encoding: chunked
Date: Fri, 11 Dec 2026 17:33:40 GMT
Connection: close

{"detail":"Revisa los campos de \"errores\"","status":400,"title":"Datos inválidos","errores":{"apellidos":"no debe estar vacío","fechaNacimiento":"no debe ser nulo","grado":"debe ser menor que o igual a 6","grupo":"no debe estar vacío","matricula":"debe tener la forma A-000","nombre":"no debe estar vacío"}}
$ curl -s -H "Content-Type: application/json" -d '{"matricula": "A-001", "nombre": "Ana", "apellidos": "López", "fechaNacimiento": "2020-03-14", "grado": 1, "grupo": "A"}' http://localhost:8080/api/alumnos | jq -c
{"detail":"Ya existe un alumno con la matrícula A-001","status":409,"title":"Conflicto"}
$ curl -s -X PUT -H "Content-Type: application/json" -d '{"matricula": "A-099", "nombre": "Ana", "apellidos": "López García", "fechaNacimiento": "2020-03-14", "grado": 1, "grupo": "A"}' http://localhost:8080/api/alumnos/1 | jq -c
{"detail":"La matrícula no se puede cambiar (es A-001)","status":409,"title":"Conflicto"}
$ curl -s -H "Content-Type: application/json" -d '{"grado": "primero"}' http://localhost:8080/api/alumnos | jq -c
{"detail":"El cuerpo no es un JSON válido o un valor no tiene el tipo correcto","status":400,"title":"JSON inválido"}
$ curl -s http://localhost:8080/api/alumnos/abc | jq -c
{"detail":"El valor \"abc\" no sirve para \"id\"","status":400,"title":"Parámetro inválido"}
$ curl -s -X PATCH http://localhost:8080/api/alumnos/1 | jq -c
{"detail":"Esta dirección no acepta PATCH","status":405,"title":"Método no permitido"}
$ curl -s http://localhost:8080/api/maestros | jq -c
{"detail":"No existe la dirección /api/maestros","status":404,"title":"No encontrado"}
```

Cada error dice qué pasó, en español y con la misma forma: un alumno que no existe, un alta con varios campos inválidos (con `-i` se ve el tipo de contenido `application/problem+json`), una matrícula repetida, un intento de cambiar la matrícula, un JSON con un tipo equivocado, un id que no es número, un método que la ruta no acepta y una ruta que no existe. No aparecen `type`, que vale `about:blank` (el valor por omisión), ni `instance`, que es opcional.

> [!consejo] Lo que no se le dice al cliente
>
> Un error inesperado (un `NullPointerException`, la base de datos caída) sigue respondiendo `500` sin detalles: ni la clase de la excepción, ni el mensaje, ni la pila de llamadas. Esos datos ayudan a un atacante a conocer tu sistema. Van al registro del servidor, donde los ves tú.

> [!resumen] En resumen
>
> **Problem Details** (RFC 9457, `application/problem+json`) es el formato estándar de los errores: `type`, `title`, `status`, `detail`, `instance` y campos propios. Se activa con `spring.mvc.problemdetails.enabled=true`. Las excepciones propias heredan de **`ErrorResponseException`** y llevan su `ProblemDetail`. Un **`@RestControllerAdvice`** que extiende **`ResponseEntityExceptionHandler`** convierte los errores de Spring MVC y permite agregar campos (como `errores`) o atender otras excepciones con `@ExceptionHandler`. Los títulos y detalles se traducen en `messages.properties`.

> [!ejercicio] Practica
>
> 1. Agrega al Problem Details del `404` un campo `id` con el id que se buscó (`problema.setProperty("id", id)`). ¿Dónde conviene ponerlo: en la excepción o en el servicio?
> 2. Cambia `type` de los conflictos por una URL propia, como `https://escuela.local/problemas/conflicto` (`problema.setType(URI.create(…))`). ¿Para qué le serviría a un cliente?
> 3. Manda un alta con `"fechaNacimiento": "14/03/2020"`. ¿Qué responde? ¿Qué campo le dirías al cliente que está mal?

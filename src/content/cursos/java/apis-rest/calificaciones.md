---
titulo: "Calificaciones: un recurso dentro de otro"
resumen: "Las calificaciones viven dentro de cada alumno: `/api/alumnos/{id}/calificaciones/{materia}/{periodo}`. Un `PUT` idempotente que responde `201` si la calificación es nueva y `200` si la cambia, *enums* y restricciones en la URL, `BigDecimal` con un decimal exacto, y los errores de validación de los parámetros de la dirección."
minutos: 25
orden: 6
---

Una calificación no existe sola: siempre es **de un alumno**. En REST, eso se dice en la URL, con un recurso **anidado** dentro de otro:

| Petición | Qué hace |
| --- | --- |
| `GET /api/alumnos/1/calificaciones` | Todas las calificaciones del alumno 1 |
| `PUT /api/alumnos/1/calificaciones/HISTORIA/1` | Pone (o cambia) su calificación de Historia del periodo 1 |
| `DELETE /api/alumnos/1/calificaciones/HISTORIA/1` | La quita |

La calificación no tiene un `id` propio en la URL. Para quien usa la API, lo que la identifica es **el alumno, la materia y el periodo**, igual que en la tabla (la restricción `UNIQUE (alumno_id, materia, periodo)`). Así el cliente no necesita consultar primero para saber qué id tiene la calificación que quiere cambiar.

## ¿`POST` o `PUT`?

Con `POST /api/alumnos/1/calificaciones`, si el cliente manda la calificación, la red falla y no sabe si llegó, al repetirla podría crear una segunda calificación para la misma materia (o chocar con la restricción y recibir un `409` confuso).

Con **`PUT` a la dirección exacta** de la calificación, repetir deja todo igual: es **idempotente**. La primera vez la crea y responde `201 Created`; las siguientes la cambian y responden `200 OK`.

## Lo que entra y lo que sale

```java title="src/main/java/com/tunombre/escuelaapi/api/CalificacionPeticion.java" en="escuela-api@l06"
package com.tunombre.escuelaapi.api;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

/** {"calificacion": 9.5} */
public record CalificacionPeticion(
        @NotNull
        @DecimalMin(value = "5.0", message = "va del 5.0 al 10.0")
        @DecimalMax(value = "10.0", message = "va del 5.0 al 10.0")
        @Digits(integer = 2, fraction = 1, message = "lleva a lo más un decimal")
        BigDecimal calificacion) {
}
```

- Solo trae la calificación: la materia y el periodo ya están en la URL. Repetirlos en el cuerpo permitiría que no coincidieran.
- **`BigDecimal`**, nunca `double`: `8.5` es exactamente `8.5` (repasa [Números exactos con BigDecimal](/cursos/java/colecciones/numeros-exactos-con-bigdecimal.html)).
- **`@DecimalMin`** y **`@DecimalMax`** comparan decimales; **`@Digits(integer = 2, fraction = 1)`** exige a lo más dos dígitos enteros y uno decimal: `9.5` sí, `8.75` no.

```java title="src/main/java/com/tunombre/escuelaapi/api/CalificacionRespuesta.java" en="escuela-api@l06"
package com.tunombre.escuelaapi.api;

import com.tunombre.escuelaapi.modelo.Calificacion;
import com.tunombre.escuelaapi.modelo.Materia;
import java.math.BigDecimal;

/** Una calificación. La materia va con su clave (MATEMATICAS), que es la que se usa en las direcciones. */
public record CalificacionRespuesta(Materia materia, int periodo, BigDecimal calificacion) {

    public static CalificacionRespuesta de(Calificacion c) {
        return new CalificacionRespuesta(c.getMateria(), c.getPeriodo(), c.getCalificacion());
    }
}
```

En el JSON, la materia sale con el nombre de la constante, `"MATEMATICAS"`, que es el mismo que va en la URL.

## El servicio

```java title="src/main/java/com/tunombre/escuelaapi/repositorio/CalificacionRepositorio.java" en="escuela-api@l06" fragmento
public interface CalificacionRepositorio extends JpaRepository<Calificacion, Long> {

    List<Calificacion> findByAlumnoId(Long alumnoId);

    Optional<Calificacion> findByAlumnoIdAndMateriaAndPeriodo(Long alumnoId, Materia materia, int periodo);
}
```

```java title="src/main/java/com/tunombre/escuelaapi/servicio/CalificacionServicio.java" en="escuela-api@l06"
package com.tunombre.escuelaapi.servicio;

import com.tunombre.escuelaapi.modelo.Alumno;
import com.tunombre.escuelaapi.modelo.Calificacion;
import com.tunombre.escuelaapi.modelo.Materia;
import com.tunombre.escuelaapi.repositorio.CalificacionRepositorio;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class CalificacionServicio {

    private final CalificacionRepositorio calificaciones;
    private final AlumnoServicio alumnos;

    public CalificacionServicio(CalificacionRepositorio calificaciones, AlumnoServicio alumnos) {
        this.calificaciones = calificaciones;
        this.alumnos = alumnos;
    }

    /** Las calificaciones de un alumno, en el orden de las materias y por periodo. */
    public List<Calificacion> delAlumno(Long alumnoId) {
        alumnos.obtener(alumnoId);  // 404 si el alumno no existe, en lugar de una lista vacía
        return calificaciones.findByAlumnoId(alumnoId).stream()
                .sorted(Comparator.comparing(Calificacion::getMateria).thenComparing(Calificacion::getPeriodo))
                .toList();
    }

    /** El resultado de guardar: la calificación y si es nueva (201) o cambió una que ya estaba (200). */
    public record Guardada(Calificacion calificacion, boolean nueva) {}

    /** Crea o cambia la calificación de esa materia y ese periodo. */
    @Transactional
    public Guardada guardar(Long alumnoId, Materia materia, int periodo, BigDecimal calificacion) {
        // Siempre con un decimal, como en la base: 9 se guarda y se devuelve como 9.0
        BigDecimal valor = calificacion.setScale(1, RoundingMode.UNNECESSARY);
        Alumno alumno = alumnos.obtener(alumnoId);
        Optional<Calificacion> existente = calificaciones.findByAlumnoIdAndMateriaAndPeriodo(alumnoId, materia, periodo);
        if (existente.isPresent()) {
            existente.get().setCalificacion(valor);
            return new Guardada(existente.get(), false);
        }
        return new Guardada(calificaciones.save(new Calificacion(alumno, materia, periodo, valor)), true);
    }

    @Transactional
    public void eliminar(Long alumnoId, Materia materia, int periodo) {
        Calificacion calificacion = calificaciones.findByAlumnoIdAndMateriaAndPeriodo(alumnoId, materia, periodo)
                .orElseThrow(() -> new NoEncontradoException(
                        "El alumno " + alumnoId + " no tiene calificación de " + materia + " en el periodo " + periodo));
        calificaciones.delete(calificacion);
    }
}
```

- **`delAlumno`** revisa primero que el alumno exista. Si no, una lista vacía diría "no tiene calificaciones", que es falso: el alumno 999 no existe, y eso es un `404`.
- **`guardar`** busca la calificación por alumno, materia y periodo. Si existe, la cambia; si no, la crea. Devuelve un pequeño *record* `Guardada` con la calificación y si fue nueva, porque el controlador necesita las dos cosas para elegir el código.
- **`setScale(1, RoundingMode.UNNECESSARY)`** deja siempre un decimal: el cliente puede mandar `9` y recibe `9.0`, como está en la base. `UNNECESSARY` quiere decir "no redondees": si hiciera falta redondear, lanzaría una excepción. No pasa porque `@Digits` ya rechazó los valores con más de un decimal.

## El controlador

```java title="src/main/java/com/tunombre/escuelaapi/api/CalificacionApi.java" en="escuela-api@l06"
package com.tunombre.escuelaapi.api;

import com.tunombre.escuelaapi.modelo.Materia;
import com.tunombre.escuelaapi.servicio.CalificacionServicio;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Las calificaciones viven dentro de un alumno: /api/alumnos/1/calificaciones.
 * Cada una se identifica por su materia y su periodo: /api/alumnos/1/calificaciones/MATEMATICAS/2.
 */
@RestController
@RequestMapping("/api/alumnos/{alumnoId}/calificaciones")
public class CalificacionApi {

    private final CalificacionServicio calificaciones;

    public CalificacionApi(CalificacionServicio calificaciones) {
        this.calificaciones = calificaciones;
    }

    @GetMapping
    public List<CalificacionRespuesta> delAlumno(@PathVariable Long alumnoId) {
        return calificaciones.delAlumno(alumnoId).stream().map(CalificacionRespuesta::de).toList();
    }

    /**
     * PUT en la dirección de la calificación: la crea (201) o la cambia (200). Repetirlo deja todo igual:
     * es idempotente, así que si la red falla, el cliente puede volver a mandarlo sin miedo.
     */
    @PutMapping("/{materia}/{periodo}")
    public ResponseEntity<CalificacionRespuesta> guardar(@PathVariable Long alumnoId, @PathVariable Materia materia,
                                                         @PathVariable @Min(1) @Max(3) int periodo,
                                                         @Valid @RequestBody CalificacionPeticion peticion) {
        var guardada = calificaciones.guardar(alumnoId, materia, periodo, peticion.calificacion());
        return ResponseEntity.status(guardada.nueva() ? HttpStatus.CREATED : HttpStatus.OK)
                .body(CalificacionRespuesta.de(guardada.calificacion()));
    }

    @DeleteMapping("/{materia}/{periodo}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable Long alumnoId, @PathVariable Materia materia,
                         @PathVariable @Min(1) @Max(3) int periodo) {
        calificaciones.eliminar(alumnoId, materia, periodo);
    }
}
```

- `{alumnoId}` va en el `@RequestMapping` de la clase: todas las rutas lo comparten.
- **`@PathVariable Materia materia`**: Spring convierte el texto de la URL a la constante del *enum*. `QUIMICA` no existe, así que responde `400` con el mensaje de `TypeMismatchException` de la lección 4.
- **`@Min(1) @Max(3)` en un parámetro de la URL**: no hace falta `@Valid`; Spring valida los parámetros del método cuando alguno tiene restricciones.
- **`ResponseEntity.status(…)`** elige el código según `guardada.nueva()`.

## Los errores de los parámetros

Cuando un método tiene restricciones en sus parámetros (`@Min` en `periodo`), Spring valida **el método completo** de una vez, y los errores ya no llegan como `MethodArgumentNotValidException` sino como **`HandlerMethodValidationException`**, también los del cuerpo. Para que sigan teniendo el campo `errores`, se atiende en `ManejoDeErrores`:

```java title="src/main/java/com/tunombre/escuelaapi/api/ManejoDeErrores.java" en="escuela-api@l06" fragmento
/**
 * Si el método tiene restricciones en los parámetros de la dirección (@Min, @Max…), Spring valida todo
 * el método junto, y los errores, del cuerpo o de la dirección, llegan aquí.
 */
@Override
protected ResponseEntity<Object> handleHandlerMethodValidationException(HandlerMethodValidationException ex,
        HttpHeaders encabezados, HttpStatusCode estado, WebRequest peticion) {
    Map<String, String> errores = new TreeMap<>();
    for (ParameterValidationResult resultado : ex.getParameterValidationResults()) {
        if (resultado instanceof ParameterErrors cuerpo) {
            cuerpo.getFieldErrors().forEach(error -> errores.putIfAbsent(error.getField(), error.getDefaultMessage()));
        } else {
            resultado.getResolvableErrors().forEach(error -> errores.putIfAbsent(
                    resultado.getMethodParameter().getParameterName(), error.getDefaultMessage()));
        }
    }
    ProblemDetail problema = ex.updateAndGetBody(getMessageSource(), LocaleContextHolder.getLocale());
    problema.setDetail("Revisa los campos de \"errores\"");
    problema.setProperty("errores", errores);
    return handleExceptionInternal(ex, problema, encabezados, estado, peticion);
}
```

- Cada **`ParameterValidationResult`** es un parámetro del método con sus errores.
- Si el parámetro es un objeto con campos (el cuerpo), viene como **`ParameterErrors`**, con los errores de cada campo, igual que antes.
- Si es un valor suelto (`periodo`), sus errores se guardan con el nombre del parámetro.

Y su título, en `messages.properties`:

```properties title="src/main/resources/messages.properties" en="escuela-api@l06" fragmento
problemDetail.title.org.springframework.web.method.annotation.HandlerMethodValidationException=Datos inválidos
```

## Probarlo

```consola
$ curl -s http://localhost:8080/api/alumnos/2/calificaciones | jq -c '.[]'
{"materia":"ESPANOL","periodo":1,"calificacion":8.0}
{"materia":"MATEMATICAS","periodo":1,"calificacion":7.5}
{"materia":"CIENCIAS","periodo":1,"calificacion":8.5}
$ curl -s -w "\n%{http_code}\n" -X PUT -H "Content-Type: application/json" -d '{"calificacion": 9}' http://localhost:8080/api/alumnos/2/calificaciones/HISTORIA/1
{"materia":"HISTORIA","periodo":1,"calificacion":9.0}
201
$ curl -s -w "\n%{http_code}\n" -X PUT -H "Content-Type: application/json" -d '{"calificacion": 9.5}' http://localhost:8080/api/alumnos/2/calificaciones/HISTORIA/1
{"materia":"HISTORIA","periodo":1,"calificacion":9.5}
200
$ curl -s -X PUT -H "Content-Type: application/json" -d '{"calificacion": 8.75}' http://localhost:8080/api/alumnos/2/calificaciones/HISTORIA/1 | jq -c
{"detail":"Revisa los campos de \"errores\"","status":400,"title":"Datos inválidos","errores":{"calificacion":"lleva a lo más un decimal"}}
$ curl -s -X PUT -H "Content-Type: application/json" -d '{"calificacion": 8}' http://localhost:8080/api/alumnos/2/calificaciones/HISTORIA/4 | jq -c
{"detail":"Revisa los campos de \"errores\"","status":400,"title":"Datos inválidos","errores":{"periodo":"debe ser menor que o igual a 3"}}
$ curl -s -X PUT -H "Content-Type: application/json" -d '{"calificacion": 8}' http://localhost:8080/api/alumnos/2/calificaciones/QUIMICA/1 | jq -c
{"detail":"El valor \"QUIMICA\" no sirve para \"materia\"","status":400,"title":"Parámetro inválido"}
$ curl -s http://localhost:8080/api/alumnos/999/calificaciones | jq -c
{"detail":"No existe el alumno 999","status":404,"title":"No encontrado"}
$ curl -s -o /dev/null -w "%{http_code}\n" -X DELETE http://localhost:8080/api/alumnos/2/calificaciones/HISTORIA/1
204
$ curl -s -X DELETE http://localhost:8080/api/alumnos/2/calificaciones/HISTORIA/1 | jq -c
{"detail":"El alumno 2 no tiene calificación de HISTORIA en el periodo 1","status":404,"title":"No encontrado"}
```

En orden: las calificaciones de Bruno (por materia y periodo), una calificación nueva (`201`, y el `9` vuelve como `9.0`), la misma otra vez con otro valor (`200`), una con dos decimales, un periodo que no existe, una materia que no existe, un alumno que no existe, y la calificación que se quita (`204`) y ya no está (`404`).

> [!resumen] En resumen
>
> Lo que pertenece a otra cosa va **anidado** en su URL: `/api/alumnos/{id}/calificaciones`. Si el cliente puede saber la dirección exacta del recurso, **`PUT`** a esa dirección es idempotente: `201` al crear, `200` al cambiar. Los *enums* y los números de la URL se convierten solos y se validan con restricciones en el parámetro; entonces los errores llegan como **`HandlerMethodValidationException`**, con un `ParameterValidationResult` por parámetro. Los decimales exactos van en `BigDecimal`, con `@Digits` y `setScale`.

> [!ejercicio] Practica
>
> 1. Agrega `GET /api/alumnos/{id}/calificaciones/{materia}/{periodo}`, que devuelva una sola calificación o `404`.
> 2. Agrega `?periodo=2` opcional a la lista de calificaciones para ver solo un periodo. ¿Qué responde si llega `?periodo=5`?
> 3. Agrega `GET /api/alumnos/{id}/promedio` que devuelva `{"promedio": 8.7}` con un decimal, redondeado hacia arriba desde 5 (`RoundingMode.HALF_UP`). ¿Qué debe responder si el alumno no tiene calificaciones?

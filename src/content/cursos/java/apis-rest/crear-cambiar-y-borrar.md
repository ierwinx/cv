---
titulo: "Crear, cambiar y borrar"
resumen: "El resto del CRUD: un *record* de petición con validaciones, `@RequestBody` y `@Valid`, `POST` que responde `201 Created` con el encabezado `Location`, `PUT` que reemplaza al alumno completo, `DELETE` con `204`, y una excepción propia para los conflictos."
minutos: 20
orden: 3
---

La API ya sabe responder. Ahora tiene que **recibir**: un JSON con los datos de un alumno, para darlo de alta o cambiarlo.

## Lo que llega: un *record* de petición

Igual que la respuesta, lo que llega se describe con un *record* propio, con sus validaciones:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoPeticion.java" en="escuela-api@l03"
package com.tunombre.escuelaapi.api;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** El JSON que llega para dar de alta o cambiar a un alumno. */
public record AlumnoPeticion(
        @NotBlank @Pattern(regexp = "A-\\d{3}", message = "debe tener la forma A-000") String matricula,
        @NotBlank @Size(max = 80) String nombre,
        @NotBlank @Size(max = 80) String apellidos,
        @NotNull @Past LocalDate fechaNacimiento,
        @NotNull @Min(1) @Max(6) Integer grado,
        @NotBlank @Pattern(regexp = "[ABC]", message = "debe ser A, B o C") String grupo) {
}
```

Son las validaciones del formulario del control escolar (repasa [Formularios y validación](/cursos/java/spring/formularios-y-validacion.html)). `grado` es `Integer` para que, si falta en el JSON, llegue `null` y `@NotNull` lo diga; con `int`, llegaría `0`.

¿Por qué no reusar `AlumnoRespuesta`? Porque no son lo mismo: la respuesta trae el `id`, que el cliente **no** debe mandar (lo pone la base de datos), y la petición trae validaciones que en la respuesta no tienen sentido. Un *record* para cada dirección deja claro qué se puede mandar y qué no.

## El servicio

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l03"
package com.tunombre.escuelaapi.servicio;

import com.tunombre.escuelaapi.api.AlumnoPeticion;
import com.tunombre.escuelaapi.modelo.Alumno;
import com.tunombre.escuelaapi.repositorio.AlumnoRepositorio;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AlumnoServicio {

    private final AlumnoRepositorio repositorio;

    public AlumnoServicio(AlumnoRepositorio repositorio) {
        this.repositorio = repositorio;
    }

    public List<Alumno> listar() {
        return repositorio.findAllByOrderByApellidosAscNombreAsc();
    }

    public Optional<Alumno> buscar(Long id) {
        return repositorio.findById(id);
    }

    @Transactional
    public Alumno agregar(AlumnoPeticion datos) {
        if (repositorio.existsByMatricula(datos.matricula())) {
            throw new ConflictoException("Ya existe un alumno con la matrícula " + datos.matricula());
        }
        return repositorio.save(new Alumno(datos.matricula(), datos.nombre().strip(), datos.apellidos().strip(),
                datos.fechaNacimiento(), datos.grado(), datos.grupo()));
    }

    /** Cambia los datos del alumno, si existe. La matrícula es su identidad en la escuela: no cambia. */
    @Transactional
    public Optional<Alumno> actualizar(Long id, AlumnoPeticion datos) {
        return repositorio.findById(id).map(alumno -> {
            if (!alumno.getMatricula().equals(datos.matricula())) {
                throw new ConflictoException("La matrícula no se puede cambiar (es " + alumno.getMatricula() + ")");
            }
            alumno.actualizar(datos.nombre().strip(), datos.apellidos().strip(), datos.fechaNacimiento(),
                    datos.grado(), datos.grupo());
            return alumno;
        });
    }

    /** Devuelve false si no existía. */
    @Transactional
    public boolean eliminar(Long id) {
        if (!repositorio.existsById(id)) {
            return false;
        }
        repositorio.deleteById(id);
        return true;
    }
}
```

- `agregar` revisa la matrícula antes de guardar, como en el control escolar. La restricción `UNIQUE` de la tabla sigue ahí para el caso de dos altas en el mismo instante.
- `actualizar` devuelve un `Optional`: vacío si el alumno no existe.
- **La matrícula no cambia.** Si el JSON trae otra, es un conflicto, no algo que se ignore en silencio: el cliente debe enterarse de que su cambio no se aplicó.
- Al repositorio le agregas `boolean existsByMatricula(String matricula);`.

Los conflictos se lanzan con una excepción propia:

```java title="src/main/java/com/tunombre/escuelaapi/servicio/ConflictoException.java" en="escuela-api@l03"
package com.tunombre.escuelaapi.servicio;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/** La petición está bien escrita, pero choca con lo que ya hay (una matrícula repetida): 409 Conflict. */
@ResponseStatus(HttpStatus.CONFLICT)
public class ConflictoException extends RuntimeException {

    public ConflictoException(String mensaje) {
        super(mensaje);
    }
}
```

**`@ResponseStatus(HttpStatus.CONFLICT)`** le dice a Spring con qué código responder cuando esta excepción llega hasta el controlador sin que nadie la atrape: `409` en lugar de `500`.

## El controlador

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l03" fragmento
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
    public ResponseEntity<AlumnoRespuesta> actualizar(@PathVariable Long id,
                                                      @Valid @RequestBody AlumnoPeticion peticion) {
        return ResponseEntity.of(alumnos.actualizar(id, peticion).map(AlumnoRespuesta::de));
    }

    /** 204 No Content si se borró; 404 si no existía. */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> eliminar(@PathVariable Long id) {
        return alumnos.eliminar(id) ? ResponseEntity.noContent().build() : ResponseEntity.notFound().build();
    }
}
```

- **`@RequestBody`** convierte el cuerpo de la petición (JSON) en un `AlumnoPeticion`. Si el JSON está mal escrito, responde `400` sin llegar al método.
- **`@Valid`** revisa las validaciones del *record*. Si alguna falla, también responde `400`.
- **`POST` responde `201 Created`** con el encabezado **`Location`**: la URL del alumno nuevo, para que el cliente no tenga que adivinarla. **`UriComponentsBuilder`** es un parámetro que Spring llena con la dirección de la petición actual (esquema, servidor y puerto); con `path(…).buildAndExpand(id)` armas la URL completa sin escribir `http://localhost:8080` en el código. En el cuerpo va el alumno, con su `id`.
- **`PUT` reemplaza al alumno completo**: el cliente manda todos los datos, también los que no cambian. Si quisieras cambiar solo algunos, sería un `PATCH`, más complicado de validar (¿un campo que falta es "no lo cambies" o "déjalo vacío"?). Para recursos pequeños como un alumno, `PUT` basta.
- **`DELETE` responde `204 No Content`**: salió bien y no hay nada que devolver. `ResponseEntity<Void>` dice que la respuesta no tiene cuerpo.

## Probarlo

```consola
$ curl -i -H "Content-Type: application/json" -d '{"matricula": "A-013", "nombre": "Pablo", "apellidos": "Ortiz Vega", "fechaNacimiento": "2019-05-02", "grado": 2, "grupo": "B"}' http://localhost:8080/api/alumnos
HTTP/1.1 201
Location: http://localhost:8080/api/alumnos/13
Content-Type: application/json
Transfer-Encoding: chunked
Date: Fri, 11 Dec 2026 17:33:36 GMT

{"id":13,"matricula":"A-013","nombre":"Pablo","apellidos":"Ortiz Vega","fechaNacimiento":"2019-05-02","grado":2,"grupo":"B"}
$ curl -s -w "\n%{http_code}\n" -H "Content-Type: application/json" -d '{"matricula": "A-013", "nombre": "Rosa", "apellidos": "Ruiz", "fechaNacimiento": "2019-01-01", "grado": 2, "grupo": "B"}' http://localhost:8080/api/alumnos
{"timestamp":"2026-12-11T17:33:36.221Z","status":409,"error":"Conflict","path":"/api/alumnos"}
409
$ curl -s -X PUT -H "Content-Type: application/json" -d '{"matricula": "A-013", "nombre": "Pablo", "apellidos": "Ortiz Vega", "fechaNacimiento": "2019-05-02", "grado": 2, "grupo": "C"}' http://localhost:8080/api/alumnos/13
{"id":13,"matricula":"A-013","nombre":"Pablo","apellidos":"Ortiz Vega","fechaNacimiento":"2019-05-02","grado":2,"grupo":"C"}
$ curl -s -w "\n%{http_code}\n" -H "Content-Type: application/json" -d '{"matricula": "13", "grado": 7}' http://localhost:8080/api/alumnos
{"timestamp":"2026-12-11T17:33:36.271Z","status":400,"error":"Bad Request","path":"/api/alumnos"}
400
$ curl -s -w "\n%{http_code}\n" -H "Content-Type: application/json" -d '{"matricula": "A-014",' http://localhost:8080/api/alumnos
{"timestamp":"2026-12-11T17:33:36.285Z","status":400,"error":"Bad Request","path":"/api/alumnos"}
400
$ curl -s -o /dev/null -w "%{http_code}\n" -X DELETE http://localhost:8080/api/alumnos/13
204
$ curl -s -o /dev/null -w "%{http_code}\n" -X DELETE http://localhost:8080/api/alumnos/13
404
```

- El alta responde `201` con `Location: http://localhost:8080/api/alumnos/13` y el alumno nuevo.
- La segunda alta con la misma matrícula responde `409`, gracias a `@ResponseStatus`.
- El `PUT` cambia a Pablo al grupo C y devuelve cómo quedó.
- Un JSON con datos inválidos, y otro mal escrito (le falta el final), responden `400`.
- El primer `DELETE` borra (`204`); el segundo ya no encuentra nada (`404`). `DELETE` es idempotente: el **estado** del servidor es el mismo después de uno o de dos, aunque la respuesta cambie.

Funciona, pero fíjate en los errores: el `409` no dice **qué** chocó, y el `400` no dice **qué campos** están mal. Un cliente no puede mostrarle nada útil a su usuario. Eso se arregla en la lección siguiente.

> [!aviso] El mensaje de la excepción no se muestra
>
> El texto `"Ya existe un alumno con la matrícula A-013"` no aparece en la respuesta. Spring Boot lo oculta a propósito: el mensaje de una excepción cualquiera puede traer detalles internos (una consulta SQL, una ruta del servidor) que no deben salir. Se puede mostrar con `server.error.include-message=always`, pero eso aplica a **todas** las excepciones. La forma correcta es decidir, excepción por excepción, qué se le dice al cliente.

> [!resumen] En resumen
>
> Lo que llega se describe con un *record* de petición con validaciones, distinto del de respuesta. **`@RequestBody`** convierte el JSON y **`@Valid`** lo revisa; si algo falla, `400`. `POST` responde **`201`** con **`Location`** (armada con `UriComponentsBuilder`) y el recurso nuevo; `PUT` reemplaza el recurso completo; `DELETE` responde **`204`**. Una excepción con **`@ResponseStatus`** elige su código de respuesta.

> [!ejercicio] Practica
>
> 1. Manda un alta sin `Content-Type: application/json`. ¿Qué código responde y por qué?
> 2. Agrega `PATCH /api/alumnos/{id}/grupo` que reciba `{"grado": 3, "grupo": "A"}` y cambie solo eso. ¿Qué validaciones necesita su *record*?
> 3. Manda un alta con un campo que no existe en el *record* (`"apodo": "Pablito"`). ¿Qué pasa? ¿Te parece bien que se ignore?

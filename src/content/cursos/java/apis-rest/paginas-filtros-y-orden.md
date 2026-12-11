---
titulo: "Páginas, filtros y orden"
resumen: "Una lista que no devuelve miles de alumnos de golpe: filtros opcionales con *Specifications*, `Pageable` con `@PageableDefault` y parámetros en español (`pagina`, `tamano`, `orden`), un máximo de 50 por página, la respuesta estable de `PagedModel`, y un `400` claro cuando se pide ordenar por un campo que no existe."
minutos: 20
orden: 5
---

`GET /api/alumnos` devuelve **todos** los alumnos. Con doce no importa; con tres mil, cada petición leería toda la tabla, armaría un JSON de un megabyte y lo mandaría por la red, aunque el cliente solo quiera mostrar los primeros diez. Una API seria devuelve las listas **por páginas**, y deja filtrar y ordenar.

## Los filtros

Los mismos del control escolar: un texto (nombre, apellidos o matrícula), el grado y el grupo, todos opcionales, con *Specifications* (repasa [Alumnos](/cursos/java/proyecto-escuela/alumnos.html)):

```java title="src/main/java/com/tunombre/escuelaapi/api/FiltroAlumnos.java" en="escuela-api@l05"
package com.tunombre.escuelaapi.api;

/** Los filtros de la lista (?texto=…&grado=…&grupo=…). Cualquiera puede faltar. */
public record FiltroAlumnos(String texto, Integer grado, String grupo) {

    public boolean tieneTexto() {
        return texto != null && !texto.isBlank();
    }

    public boolean tieneGrupo() {
        return grupo != null && !grupo.isBlank();
    }
}
```

```java title="src/main/java/com/tunombre/escuelaapi/repositorio/AlumnoEspecificaciones.java" en="escuela-api@l05"
package com.tunombre.escuelaapi.repositorio;

import com.tunombre.escuelaapi.modelo.Alumno;
import org.springframework.data.jpa.domain.Specification;

/** Piezas de consulta que se combinan según los filtros que lleguen. */
public final class AlumnoEspecificaciones {

    private AlumnoEspecificaciones() {}

    /** El nombre, los apellidos o la matrícula contienen el texto, sin importar mayúsculas. */
    public static Specification<Alumno> contiene(String texto) {
        String patron = "%" + texto.strip().toLowerCase() + "%";
        return (alumno, consulta, cb) -> cb.or(
                cb.like(cb.lower(alumno.get("nombre")), patron),
                cb.like(cb.lower(alumno.get("apellidos")), patron),
                cb.like(cb.lower(alumno.get("matricula")), patron));
    }

    public static Specification<Alumno> delGrado(int grado) {
        return (alumno, consulta, cb) -> cb.equal(alumno.get("grado"), grado);
    }

    public static Specification<Alumno> delGrupo(String grupo) {
        return (alumno, consulta, cb) -> cb.equal(alumno.get("grupo"), grupo);
    }
}
```

El repositorio extiende también `JpaSpecificationExecutor<Alumno>`, y ya no necesita `findAllByOrderByApellidosAscNombreAsc`: el orden lo decide quien pide la página.

## `Pageable`: la página que pide el cliente

En el control escolar, el controlador armaba la página con `PageRequest.of(pagina, 10, Sort.by(…))`. En una API conviene dejar que el cliente elija el tamaño y el orden, y Spring Data lo resuelve con un parámetro de tipo **`Pageable`** en el controlador: lo llena con los parámetros de la URL.

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l05" fragmento
/**
 * Una página de alumnos: ?texto=…&grado=…&grupo=… para filtrar, ?pagina=0&tamano=10 para paginar y
 * ?orden=apellidos,desc para ordenar. Sin orden, por apellidos y nombre.
 */
@GetMapping
public PagedModel<AlumnoRespuesta> lista(FiltroAlumnos filtro,
                                         @PageableDefault(size = 10, sort = {"apellidos", "nombre"}) Pageable pagina) {
    return new PagedModel<>(alumnos.buscar(filtro, pagina).map(AlumnoRespuesta::de));
}
```

- **`FiltroAlumnos filtro`**, sin anotación: Spring llena el *record* con los parámetros que se llamen como sus componentes (`?texto=…&grado=…&grupo=…`).
- **`@PageableDefault`** dice qué usar si el cliente no pide nada: 10 por página, por apellidos y luego por nombre.
- El servicio pasa el `Pageable` tal cual al repositorio:

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l05" fragmento
/** Una página de alumnos que cumplen los filtros, en el orden que pida el Pageable. */
public Page<Alumno> buscar(FiltroAlumnos filtro, Pageable pagina) {
    Specification<Alumno> consulta = Specification.unrestricted();
    if (filtro.tieneTexto()) {
        consulta = consulta.and(contiene(filtro.texto()));
    }
    if (filtro.grado() != null) {
        consulta = consulta.and(delGrado(filtro.grado()));
    }
    if (filtro.tieneGrupo()) {
        consulta = consulta.and(delGrupo(filtro.grupo()));
    }
    return repositorio.findAll(consulta, pagina);
}
```

Los nombres de los parámetros (en inglés: `page`, `size`, `sort`) y el tamaño máximo se configuran:

```properties title="src/main/resources/application.properties" en="escuela-api@l05" fragmento
# Las páginas: ?pagina=0&tamano=10&orden=apellidos,desc, y a lo más 50 por página
spring.data.web.pageable.page-parameter=pagina
spring.data.web.pageable.size-parameter=tamano
spring.data.web.pageable.max-page-size=50
spring.data.web.sort.sort-parameter=orden
```

El **máximo** es importante: sin él, cualquiera podría pedir `?tamano=1000000` y obligar al servidor a leer toda la tabla de una vez. Si alguien pide más de 50, recibe 50.

## `PagedModel`: una respuesta estable

El repositorio devuelve un `Page<Alumno>`, que se convierte en `Page<AlumnoRespuesta>` con `map`. Podrías devolver el `Page` directamente, pero su JSON tiene decenas de campos internos de Spring Data (`pageable`, `sort`, `numberOfElements`, `first`, `last`…) que cambian entre versiones, y Spring Data mismo avisa en el registro que no es un formato estable.

**`PagedModel`** es la envoltura pensada para las APIs: el contenido, y en `page` solo lo necesario.

```json
{
  "content": [ … ],
  "page": {"size": 10, "number": 0, "totalElements": 12, "totalPages": 2}
}
```

`number` empieza en 0: la primera página es la 0.

## Ordenar por cualquier campo… que exista

`?orden=fechaNacimiento,desc` ordena del más joven al mayor; puedes repetir `orden` para desempatar. Spring Data acepta el nombre de **cualquier propiedad de la entidad**. Si no existe, lanza una `PropertyReferenceException`, que sin hacer nada sería un `500`. Para el cliente es un error suyo, así que en `ManejoDeErrores`:

```java title="src/main/java/com/tunombre/escuelaapi/api/ManejoDeErrores.java" en="escuela-api@l05" fragmento
/** ?orden=contrasena: un campo por el que no se puede ordenar. Sin esto, sería un 500. */
@ExceptionHandler
public ProblemDetail ordenInvalido(PropertyReferenceException ex) {
    ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
            "No se puede ordenar por " + ex.getPropertyName());
    problema.setTitle("Parámetro inválido");
    return problema;
}
```

> [!aviso] Ordenar también revela
>
> Que se pueda ordenar por cualquier propiedad de la entidad es cómodo, y en una entidad con datos sensibles es peligroso: si `Usuario` tuviera una lista paginada, ordenar por `contrasena` permitiría deducir cosas del valor guardado comparando posiciones. Si una entidad tiene algo así, no aceptes el `Pageable` tal cual: revisa `pagina.getSort()` contra una lista de campos permitidos antes de usarlo.

## Probarlo

```consola
$ curl -s "http://localhost:8080/api/alumnos?tamano=3" | jq -c '.page, [.content[].apellidos]'
{"size":3,"number":0,"totalElements":12,"totalPages":4}
["Castillo Mora","Cruz Ortiz","Flores Ibarra"]
$ curl -s "http://localhost:8080/api/alumnos?tamano=3&pagina=1" | jq -c '[.content[].apellidos]'
["Hernández Ruiz","Jiménez Paz","López García"]
$ curl -s "http://localhost:8080/api/alumnos?grado=1&grupo=B" | jq -c '[.content[] | .nombre + " " + .grupo]'
["Elena B","Gabriela B","Fernando B"]
$ curl -s "http://localhost:8080/api/alumnos?texto=gar" | jq -c '[.content[] | .nombre + " " + .apellidos]'
["Ana López García"]
$ curl -s "http://localhost:8080/api/alumnos?orden=fechaNacimiento,desc&tamano=3" | jq -c '[.content[] | .nombre + " " + .fechaNacimiento]'
["Gabriela 2020-08-25","Bruno 2020-07-02","Elena 2020-05-18"]
$ curl -s "http://localhost:8080/api/alumnos?tamano=500" | jq -c .page
{"size":50,"number":0,"totalElements":12,"totalPages":1}
$ curl -s "http://localhost:8080/api/alumnos?orden=contrasena" | jq -c
{"detail":"No se puede ordenar por contrasena","status":400,"title":"Parámetro inválido"}
```

En orden: la primera página de 3 (con 12 alumnos hay 4 páginas), la segunda, un filtro por grado y grupo, una búsqueda por texto, el orden por fecha de nacimiento, un tamaño que se queda en 50 y un orden por un campo que no existe.

> [!resumen] En resumen
>
> Las listas de una API se devuelven **por páginas**. Un parámetro **`Pageable`** en el controlador toma la página, el tamaño y el orden de la URL; **`@PageableDefault`** da los valores por omisión, y `spring.data.web.pageable.*` cambia los nombres de los parámetros y pone un **máximo**. Los filtros llegan en un *record* y se combinan con *Specifications*. La respuesta va en un **`PagedModel`**, con `content` y `page`. Un orden por una propiedad que no existe es un `400`.

> [!ejercicio] Practica
>
> 1. Pide `?pagina=99`. ¿Qué devuelve? ¿Es un error?
> 2. Agrega un filtro `nacidoDesde` (una fecha) al *record* y a las *Specifications*. ¿Qué responde la API si llega `nacidoDesde=ayer`?
> 3. Limita el orden a `apellidos`, `nombre`, `matricula` y `grado`: si `pagina.getSort()` trae otro campo, responde `400` con un Problem Details que diga cuáles se permiten.

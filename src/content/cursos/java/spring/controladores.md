---
titulo: "Controladores: rutas y parámetros"
resumen: "Asigna rutas con `@RequestMapping`, `@GetMapping` y compañía; recibe datos de la URL con `@PathVariable` y de la consulta con `@RequestParam`; deja que Spring convierta los tipos y responde 404 con `ResponseStatusException`."
minutos: 18
orden: 4
---

Un controlador es la puerta de entrada de cada petición. En esta lección harás el de los contactos: una lista con buscador y una página por contacto. Por ahora los contactos estarán escritos en el código; en las siguientes lecciones vendrán de un servicio y luego de PostgreSQL.

## El modelo

Un contacto, por ahora, es un *record* en el paquete `modelo`:

```java title="src/main/java/com/tunombre/agenda/modelo/Contacto.java" en="agenda@l04"
package com.tunombre.agenda.modelo;

import java.time.LocalDate;

public record Contacto(Long id, String nombre, String telefono, String correo, LocalDate cumpleanos) {}
```

## El controlador

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l04"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.modelo.Contacto;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.server.ResponseStatusException;

@Controller
@RequestMapping("/contactos")
public class ContactoControlador {

    // Datos de prueba, solo por ahora: en las siguientes lecciones vendrán de un servicio y de la base de datos
    private final List<Contacto> contactos = List.of(
            new Contacto(1L, "Ana Pérez", "222 123 4567", "ana@ejemplo.com", LocalDate.of(1990, 3, 14)),
            new Contacto(2L, "Luis Gómez", "222 765 4321", "luis@ejemplo.com", null),
            new Contacto(3L, "Sofía Ruiz", "55 1234 5678", "sofia@ejemplo.com", LocalDate.of(1985, 12, 24)));

    @GetMapping
    public String lista(@RequestParam(required = false) String buscar, Model modelo) {
        List<Contacto> encontrados = contactos.stream()
                .filter(c -> buscar == null || c.nombre().toLowerCase().contains(buscar.toLowerCase()))
                .toList();
        modelo.addAttribute("contactos", encontrados);
        modelo.addAttribute("buscar", buscar);
        return "contactos/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model modelo) {
        Contacto contacto = contactos.stream()
                .filter(c -> c.id().equals(id))
                .findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe el contacto " + id));
        modelo.addAttribute("contacto", contacto);
        return "contactos/detalle";
    }
}
```

### Rutas

- **`@RequestMapping("/contactos")`** sobre la clase es el **prefijo** de todas sus rutas. Agrupa en un solo lugar lo que tiene que ver con contactos.
- **`@GetMapping`** sin ruta atiende `GET /contactos`; **`@GetMapping("/{id}")`** atiende `GET /contactos/1`, `GET /contactos/2`…

Hay una anotación por método de HTTP: `@GetMapping`, `@PostMapping`, `@PutMapping`, `@PatchMapping` y `@DeleteMapping`. Si alguien pide `POST /contactos` y no hay un `@PostMapping` para esa ruta, Spring responde **405** solo, con el encabezado `Allow`.

### `@PathVariable`: datos de la ruta

`{id}` en la ruta es una **variable de ruta**. `@PathVariable Long id` la recibe ya **convertida** a `Long`: Spring hace el `Long.parseLong` por ti. Si no se puede convertir (`/contactos/abc`), responde **400 Bad Request** sin llegar a tu método.

### `@RequestParam`: datos de la consulta

`@RequestParam String buscar` recibe el parámetro `?buscar=…` de la URL (o de un formulario), decodificado. Por defecto es **obligatorio**: sin él, Spring responde 400. Con `required = false`, si no viene llega como `null`. También puedes dar un valor por defecto: `@RequestParam(defaultValue = "1") int pagina`.

El nombre del parámetro sale del nombre de la variable de Java. Si quieres otro, se escribe: `@RequestParam("q") String buscar`.

### `ResponseStatusException`: el 404

Cuando el contacto no existe, el método **lanza** `ResponseStatusException` con el estado `NOT_FOUND`. Spring la atrapa y responde 404. Es la misma idea de tu `ErrorApi` del módulo anterior, ya incluida en Spring.

## Las vistas

La lista, con un formulario de búsqueda y un enlace por contacto:

```html title="src/main/resources/templates/contactos/lista.html" en="agenda@l04"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head>
    <meta charset="utf-8">
    <title>Contactos</title>
    <link rel="stylesheet" th:href="@{/css/estilos.css}">
</head>
<body>
    <h1>Contactos</h1>

    <form method="get" th:action="@{/contactos}">
        <input name="buscar" th:value="${buscar}" placeholder="Buscar por nombre">
        <button>Buscar</button>
    </form>

    <ul>
        <li th:each="contacto : ${contactos}">
            <a th:href="@{/contactos/{id}(id=${contacto.id})}" th:text="${contacto.nombre}">Nombre</a>
        </li>
    </ul>
</body>
</html>
```

- **`th:each="contacto : ${contactos}"`** repite el `<li>` una vez por cada contacto de la lista, como un `for`.
- **`${contacto.nombre}`** llama a `contacto.nombre()`: Thymeleaf entiende los métodos de los *records* (y los *getters* de las clases normales, `getNombre()`).
- **`@{/contactos/{id}(id=${contacto.id})}`** arma `/contactos/1`: la parte entre paréntesis llena la variable `{id}`.
- **`th:value="${buscar}"`** deja escrito en el buscador lo que se buscó.

Y el detalle:

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l04"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head>
    <meta charset="utf-8">
    <title th:text="${contacto.nombre}">Contacto</title>
    <link rel="stylesheet" th:href="@{/css/estilos.css}">
</head>
<body>
    <h1 th:text="${contacto.nombre}">Nombre</h1>
    <p>Teléfono: <span th:text="${contacto.telefono}">222 000 0000</span></p>
    <p>Correo: <span th:text="${contacto.correo}">correo@ejemplo.com</span></p>
    <p><a th:href="@{/contactos}">Volver a la lista</a></p>
</body>
</html>
```

Las vistas están en una subcarpeta, `templates/contactos/`, y el controlador las nombra con la ruta: `"contactos/lista"`.

## Probarlo

```consola
$ curl http://localhost:8080/contactos
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Contactos</title>
    <link rel="stylesheet" href="/css/estilos.css">
</head>
<body>
    <h1>Contactos</h1>

    <form method="get" action="/contactos">
        <input name="buscar" value="" placeholder="Buscar por nombre">
        <button>Buscar</button>
    </form>

    <ul>
        <li>
            <a href="/contactos/1">Ana Pérez</a>
        </li>
        <li>
            <a href="/contactos/2">Luis Gómez</a>
        </li>
        <li>
            <a href="/contactos/3">Sofía Ruiz</a>
        </li>
    </ul>
</body>
</html>
$ curl -s "http://localhost:8080/contactos?buscar=ru" | grep href=\"/contactos/
            <a href="/contactos/3">Sofía Ruiz</a>
$ curl -s http://localhost:8080/contactos/2 | grep "<p>"
    <p>Teléfono: <span>222 765 4321</span></p>
    <p>Correo: <span>luis@ejemplo.com</span></p>
    <p><a href="/contactos">Volver a la lista</a></p>
$ curl -i http://localhost:8080/contactos/99
HTTP/1.1 404
Content-Type: application/json
Transfer-Encoding: chunked
Date: Thu, 10 Dec 2026 18:25:51 GMT

{"timestamp":"2026-12-10T18:25:51.587Z","status":404,"error":"Not Found","path":"/contactos/99"}
$ curl -s -H "Accept: text/html" http://localhost:8080/contactos/99
<html><body><h1>Whitelabel Error Page</h1><p>This application has no explicit mapping for /error, so you are seeing this as a fallback.</p><div id='created'>Thu Dec 10 12:25:51 CST 2026</div><div>There was an unexpected error (type=Not Found, status=404).</div></body></html>
$ curl -s http://localhost:8080/contactos/abc
{"timestamp":"2026-12-10T18:25:51.632Z","status":400,"error":"Bad Request","path":"/contactos/abc"}
```

- El buscador no distingue mayúsculas: `ru` encontró a Sofía Ruiz.
- El 404 y el 400 los arma Spring. Con `Accept: text/html` (como el navegador) responde la página Whitelabel; sin él, un JSON. En la lección de errores harás tus propias páginas.
- El mensaje de la excepción ("No existe el contacto 99") **no** aparece en la respuesta: Spring lo oculta por seguridad (podría revelar detalles internos). Se puede mostrar con `server.error.include-message=always`, pero mejor harás páginas de error propias.

En la terminal del servidor, Spring deja un aviso por el 400:

```consola
$ ./gradlew bootRun
…
2026-12-10T12:25:51.632-06:00  WARN 18625 --- [agenda] [nio-8080-exec-2] .w.s.m.s.DefaultHandlerExceptionResolver : Resolved [org.springframework.web.method.annotation.MethodArgumentTypeMismatchException: Method parameter 'id': Failed to convert value of type 'java.lang.String' to required type 'java.lang.Long'; For input string: "abc"]
```

## Otras cosas que un método puede recibir

Además de `Model`, `@PathVariable` y `@RequestParam`, un método de controlador puede pedir, solo con declararlos como parámetros:

| Parámetro | Qué recibe |
| --- | --- |
| `@RequestHeader("Accept-Language") String idioma` | Un encabezado de la petición |
| `@CookieValue("tema") String tema` | Una *cookie* |
| `HttpServletRequest peticion` | La petición completa, para lo que no tenga anotación |
| `@RequestBody Contacto contacto` | El cuerpo, convertido desde JSON (en las APIs) |
| `@ModelAttribute` y `BindingResult` | Un formulario y sus errores (lección de formularios) |
| `Principal usuario` | Quién inició sesión (lección de seguridad) |

Y puede devolver, además del nombre de una vista, `"redirect:/contactos"` (una redirección 302 a esa ruta), o datos que se convierten en JSON con `@ResponseBody`, como verás pronto.

> [!resumen] En resumen
>
> `@RequestMapping` en la clase pone un prefijo; `@GetMapping`, `@PostMapping`… asignan cada método a una ruta y un método de HTTP. `@PathVariable` toma partes de la ruta (`/{id}`) y `@RequestParam` parámetros de la consulta, ya convertidos (si no se puede, 400). `required = false` y `defaultValue` los hacen opcionales. `ResponseStatusException` responde un estado de error. En Thymeleaf, `th:each` repite y `@{/ruta/{id}(id=…)}` arma enlaces con variables.

> [!ejercicio] Practica
>
> 1. Agrega un cuarto contacto y comprueba que aparece en la lista.
> 2. Haz que el buscador también encuentre por teléfono.
> 3. Agrega `GET /contactos/cumpleanos?mes=3` que muestre los contactos que cumplen años en ese mes (con `mes` obligatorio). ¿Qué pasa si pides `?mes=marzo`?
> 4. Muestra el cumpleaños en `detalle.html`. ¿Qué se ve para Luis, que no tiene?

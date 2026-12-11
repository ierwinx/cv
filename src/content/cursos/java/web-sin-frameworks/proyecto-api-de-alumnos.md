---
titulo: "Proyecto: una API JSON de alumnos"
resumen: "Convierte el CRUD de alumnos en un servicio web: rutas con la matrícula en la URL, JSON de entrada y salida con Jackson, los códigos de estado correctos (200, 201, 204, 400, 404, 405, 409) con errores en JSON, y un cliente en Java que la consume."
minutos: 30
orden: 7
---

En la lección anterior, el servidor devolvía **páginas** para personas. Ahora devolverá **datos** para programas: una **API JSON** de alumnos, sobre la misma base de datos. Cualquier cliente podrá usarla: tu propio `ClienteJson`, una app de celular, una página con JavaScript o `curl`.

## El diseño

Una API se diseña alrededor de **recursos** (los alumnos), identificados por su URL, y de los **métodos** de HTTP para operar sobre ellos:

| Petición | Qué hace | Respuesta si sale bien |
| --- | --- | --- |
| `GET /api/alumnos` | Lista de todos | `200` con un arreglo JSON |
| `GET /api/alumnos/A-001` | Un alumno | `200` con el alumno |
| `POST /api/alumnos` | Crea uno con el JSON del cuerpo | `201 Created`, el alumno y `Location` |
| `PUT /api/alumnos/A-001` | Lo cambia de grupo | `200` con el alumno actualizado |
| `DELETE /api/alumnos/A-001` | Lo borra | `204 No Content` |

Y cuando algo sale mal, un código que lo diga y un JSON con el motivo: `{"error": "…"}`.

| Problema | Código |
| --- | --- |
| El JSON está mal escrito o faltan datos | `400 Bad Request` |
| No existe esa matrícula | `404 Not Found` |
| El método no se permite en esa ruta | `405 Method Not Allowed` |
| Ya existe un alumno con esa matrícula | `409 Conflict` |
| Algo falló en el servidor | `500 Internal Server Error` |

Esta forma de diseñar (recursos en la URL, métodos de HTTP como verbos, códigos de estado con significado) se llama **REST**. La retomarás a fondo en el módulo de APIs con Spring.

## La API

Va en el mismo proyecto `web`, y usa el repositorio, `Conexiones` y `Http` de la lección anterior:

```java title="app/src/main/java/com/tunombre/escuela/servidor/ApiAlumnos.java" en="m7/web"
package com.tunombre.escuela.servidor;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.tunombre.escuela.datos.Alumno;
import com.tunombre.escuela.datos.AlumnoRepositorio;
import com.tunombre.escuela.datos.Conexiones;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.time.LocalDate;
import java.util.Map;
import java.util.concurrent.Executors;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class ApiAlumnos {
    /** Lo que se recibe para crear un alumno. */
    record NuevoAlumno(String matricula, String nombre, String apellidos, Integer grado, String grupo,
                       LocalDate fechaNacimiento) {}

    /** Lo que se recibe para cambiarlo de grupo. */
    record CambioDeGrupo(Integer grado, String grupo) {}

    /** Se lanza para responder un error con su estado y su mensaje. */
    static class ErrorApi extends RuntimeException {
        final int estado;

        ErrorApi(int estado, String mensaje) {
            super(mensaje);
            this.estado = estado;
        }
    }

    private final AlumnoRepositorio alumnos;
    private final ObjectMapper json = JsonMapper.builder().build();

    ApiAlumnos(AlumnoRepositorio alumnos) {
        this.alumnos = alumnos;
    }

    public static void main(String[] args) throws IOException {
        ApiAlumnos api = new ApiAlumnos(new AlumnoRepositorio(Conexiones.crearPool()));

        HttpServer servidor = HttpServer.create(new InetSocketAddress("localhost", 8080), 0);
        servidor.createContext("/api/alumnos", api::atender);
        servidor.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        servidor.start();
        System.out.println("API en http://localhost:8080/api/alumnos");
    }

    void atender(HttpExchange intercambio) throws IOException {
        String metodo = intercambio.getRequestMethod();
        // "/api/alumnos" → "", "/api/alumnos/A-001" → "A-001"
        String matricula = intercambio.getRequestURI().getPath()
                .substring("/api/alumnos".length())
                .replaceFirst("^/", "")
                .toUpperCase();
        try {
            if (matricula.isEmpty()) {
                switch (metodo) {
                    case "GET" -> responder(intercambio, 200, alumnos.listar());
                    case "POST" -> crear(intercambio);
                    default -> throw new ErrorApi(405, "Método no permitido: " + metodo);
                }
            } else {
                switch (metodo) {
                    case "GET" -> responder(intercambio, 200, buscar(matricula));
                    case "PUT" -> cambiarGrupo(intercambio, matricula);
                    case "DELETE" -> eliminar(intercambio, matricula);
                    default -> throw new ErrorApi(405, "Método no permitido: " + metodo);
                }
            }
        } catch (ErrorApi e) {
            responder(intercambio, e.estado, Map.of("error", e.getMessage()));
        } catch (JacksonException e) {
            responder(intercambio, 400, Map.of("error", "El cuerpo no es un JSON válido"));
        } catch (IllegalArgumentException e) {
            responder(intercambio, 400, Map.of("error", e.getMessage()));
        } catch (RuntimeException e) {
            e.printStackTrace();
            responder(intercambio, 500, Map.of("error", "Error interno del servidor"));
        }
    }

    private Alumno buscar(String matricula) {
        return alumnos.buscar(matricula)
                .orElseThrow(() -> new ErrorApi(404, "No existe el alumno " + matricula));
    }

    private void crear(HttpExchange intercambio) throws IOException {
        NuevoAlumno datos = json.readValue(Http.leerCuerpo(intercambio), NuevoAlumno.class);
        if (datos.matricula() == null || datos.nombre() == null || datos.apellidos() == null
                || datos.grado() == null || datos.grupo() == null) {
            throw new ErrorApi(400, "Faltan datos: matricula, nombre, apellidos, grado y grupo son obligatorios");
        }
        String matricula = datos.matricula().toUpperCase();
        if (alumnos.buscar(matricula).isPresent()) {
            throw new ErrorApi(409, "Ya existe un alumno con la matrícula " + matricula);
        }
        Alumno nuevo = alumnos.agregar(matricula, datos.nombre(), datos.apellidos(), datos.grado(),
                datos.grupo().toUpperCase(), datos.fechaNacimiento());
        intercambio.getResponseHeaders().set("Location", "/api/alumnos/" + nuevo.matricula());
        responder(intercambio, 201, nuevo);
    }

    private void cambiarGrupo(HttpExchange intercambio, String matricula) throws IOException {
        CambioDeGrupo cambio = json.readValue(Http.leerCuerpo(intercambio), CambioDeGrupo.class);
        if (cambio.grado() == null || cambio.grupo() == null) {
            throw new ErrorApi(400, "Faltan datos: grado y grupo son obligatorios");
        }
        if (!alumnos.cambiarGrupo(matricula, cambio.grado(), cambio.grupo().toUpperCase())) {
            throw new ErrorApi(404, "No existe el alumno " + matricula);
        }
        responder(intercambio, 200, buscar(matricula));
    }

    private void eliminar(HttpExchange intercambio, String matricula) throws IOException {
        if (!alumnos.eliminar(matricula)) {
            throw new ErrorApi(404, "No existe el alumno " + matricula);
        }
        intercambio.sendResponseHeaders(204, -1);
        intercambio.close();
    }

    private void responder(HttpExchange intercambio, int estado, Object datos) throws IOException {
        Http.responder(intercambio, estado, "application/json", json.writeValueAsString(datos));
    }
}
```

### Paso a paso

**Los *records* de entrada.** `NuevoAlumno` y `CambioDeGrupo` describen el JSON que se **recibe**, que no es igual al `Alumno` que se **devuelve** (al crear no llega el `id`, y para cambiar de grupo solo llegan dos datos). Usan `Integer` en lugar de `int` para distinguir "no vino" (`null`) de un cero.

**La matrícula en la ruta.** El contexto `/api/alumnos` recibe todas las rutas que empiezan así. Al quitarle ese principio queda `""` (la colección completa) o `"A-001"` (un alumno). Un `switch` sobre el método decide qué hacer en cada caso.

**Los errores como excepciones.** En lugar de llenar cada método de `if` que responden errores, se **lanza** un `ErrorApi` con el código y el mensaje, y un solo bloque de `catch` en `atender` los convierte en respuestas JSON:

- `ErrorApi` → su propio código.
- `JacksonException` (JSON mal escrito) → 400.
- `IllegalArgumentException` (las validaciones del repositorio, como el grado fuera de rango) → 400.
- Cualquier otra `RuntimeException` → 500, y se imprime en la terminal del servidor para poder investigarla. Al cliente nunca se le manda el detalle técnico: no le sirve y le daría pistas a un atacante.

Spring hace lo mismo con `@ExceptionHandler` y `@ControllerAdvice`; ya sabes la idea.

**Crear.** Lee el cuerpo como `NuevoAlumno`, revisa los obligatorios, y antes de insertar **busca** si la matrícula existe para responder **409** (un conflicto con el estado actual del servidor, no un dato mal escrito). Al crear, responde **201** con el alumno nuevo y el encabezado **`Location`**, que dice la URL del recurso creado.

**Borrar.** Responde **204** sin cuerpo: salió bien y no hay nada que mostrar.

**Responder JSON.** `responder` convierte cualquier objeto con Jackson (un `Alumno`, una lista, un `Map` para los errores) y lo manda con `Content-Type: application/json`. Los *records* se convierten solos: el `id`, la matrícula, el grado… y la `LocalDate` como texto ISO.

## Probarla con `curl`

Carga los datos de ejemplo, arranca la API con `./gradlew run -q -Pclase=servidor.ApiAlumnos` y, en otra terminal:

```consola
$ curl http://localhost:8080/api/alumnos/A-001
{"id":1,"matricula":"A-001","nombre":"Ana","apellidos":"Pérez López","grado":3,"grupo":"B","fechaNacimiento":"2017-03-14"}
$ curl -i http://localhost:8080/api/alumnos/A-999
HTTP/1.1 404 Not Found
Date: Thu, 10 Dec 2026 18:15:33 GMT
Content-type: application/json; charset=utf-8
Content-length: 37

{"error":"No existe el alumno A-999"}
$ curl -i -X POST -H "Content-Type: application/json" -d '{"matricula": "a-008", "nombre": "Iván", "apellidos": "Soto Luna", "grado": 3, "grupo": "b", "fechaNacimiento": "2017-05-04"}' http://localhost:8080/api/alumnos
HTTP/1.1 201 Created
Date: Thu, 10 Dec 2026 18:15:33 GMT
Content-type: application/json; charset=utf-8
Content-length: 122
Location: /api/alumnos/A-008

{"id":8,"matricula":"A-008","nombre":"Iván","apellidos":"Soto Luna","grado":3,"grupo":"B","fechaNacimiento":"2017-05-04"}
```

`curl -w "%{http_code}"` escribe al final el código de estado, útil para ver solo eso:

```consola
$ curl -s -w "  ← %{http_code}\n" -X POST -H "Content-Type: application/json" -d '{"matricula": "A-008", "nombre": "Otro", "apellidos": "X", "grado": 3, "grupo": "B"}' http://localhost:8080/api/alumnos
{"error":"Ya existe un alumno con la matrícula A-008"}  ← 409
$ curl -s -w "  ← %{http_code}\n" -X POST -H "Content-Type: application/json" -d '{"matricula": "A-009", "nombre": "Leo"}' http://localhost:8080/api/alumnos
{"error":"Faltan datos: matricula, nombre, apellidos, grado y grupo son obligatorios"}  ← 400
$ curl -s -w "  ← %{http_code}\n" -X POST -H "Content-Type: application/json" -d '{"matricula": "A-009", ' http://localhost:8080/api/alumnos
{"error":"El cuerpo no es un JSON válido"}  ← 400
$ curl -s -w "  ← %{http_code}\n" -X POST -H "Content-Type: application/json" -d '{"matricula": "A-009", "nombre": "Leo", "apellidos": "Ríos", "grado": 9, "grupo": "B"}' http://localhost:8080/api/alumnos
{"error":"El grado debe estar entre 1 y 6"}  ← 400
$ curl -s -w "  ← %{http_code}\n" -X PUT -H "Content-Type: application/json" -d '{"grado": 4, "grupo": "a"}' http://localhost:8080/api/alumnos/A-008
{"id":8,"matricula":"A-008","nombre":"Iván","apellidos":"Soto Luna","grado":4,"grupo":"A","fechaNacimiento":"2017-05-04"}  ← 200
$ curl -s -w "  ← %{http_code}\n" -X DELETE http://localhost:8080/api/alumnos/A-008
  ← 204
$ curl -s -w "  ← %{http_code}\n" -X DELETE http://localhost:8080/api/alumnos/A-008
{"error":"No existe el alumno A-008"}  ← 404
$ curl -s -w "  ← %{http_code}\n" -X PATCH http://localhost:8080/api/alumnos
{"error":"Método no permitido: PATCH"}  ← 405
```

Cada caso de la tabla de diseño, con su código. El 400 del grado 9 viene de la regla `CHECK` de la tabla, que el repositorio traduce en un `IllegalArgumentException`.

## Consumirla desde Java

Tu API es un servicio web como JSONPlaceholder, así que el `ClienteJson` de la lección de enviar datos la usa sin cambiar una línea:

```java title="app/src/main/java/com/tunombre/escuela/cliente/ClienteEscuela.java" en="m7/web"
package com.tunombre.escuela.cliente;

import com.tunombre.escuela.datos.Alumno;
import java.time.LocalDate;
import java.util.Map;

/** Usa la API de alumnos (ApiAlumnos debe estar corriendo) desde Java, con el mismo ClienteJson. */
public class ClienteEscuela {
    record NuevoAlumno(String matricula, String nombre, String apellidos, int grado, String grupo,
                       LocalDate fechaNacimiento) {}

    public static void main(String[] args) {
        ClienteJson api = new ClienteJson("http://localhost:8080/api");

        Alumno[] todos = api.get("/alumnos", Alumno[].class);
        System.out.println("Hay " + todos.length + " alumnos");

        Alumno nuevo = api.post("/alumnos",
                new NuevoAlumno("A-020", "Mar", "Lima Oro", 2, "C", LocalDate.of(2018, 8, 1)), Alumno.class);
        System.out.println("Creado: " + nuevo.nombreCompleto() + " con id " + nuevo.id());

        Alumno cambiado = api.put("/alumnos/A-020", Map.of("grado", 3, "grupo", "B"), Alumno.class);
        System.out.println("Ahora está en " + cambiado.grado() + ".º " + cambiado.grupo());

        api.delete("/alumnos/A-020");
        try {
            api.get("/alumnos/A-020", Alumno.class);
        } catch (ClienteJson.ErrorHttp e) {
            System.out.println("Después de borrarlo: " + e.getMessage());
        }
    }
}
```

Con la API corriendo en una terminal, ejecútalo en otra:

```consola
$ ./gradlew run -q -Pclase=cliente.ClienteEscuela
Hay 7 alumnos
Creado: Mar Lima Oro con id 8
Ahora está en 3.º B
Después de borrarlo: El servidor respondió 404: {"error":"No existe el alumno A-020"}
```

- `Alumno[].class` lee el arreglo JSON como arreglo de Java. El *record* `Alumno` del paquete `datos` sirve igual para escribir (en el servidor) y para leer (en el cliente).
- Para el cambio de grupo no hizo falta un *record*: un `Map.of("grado", 3, "grupo", "B")` también se convierte en JSON.
- El 404 final llega como `ClienteJson.ErrorHttp`, con el mensaje de error que mandó la API.

Acabas de construir las dos puntas de un sistema distribuido: un servicio y un cliente, que solo comparten un contrato (las rutas y el JSON). Podrían estar en computadoras distintas, escritos en lenguajes distintos.

> [!nota] Lo que le falta a esta API
>
> Para ser de producción le faltan cosas que harás con Spring: **autenticación** (hoy cualquiera puede borrar alumnos), **documentación** (¿cómo sabe otro programador qué JSON mandar? Con Swagger/OpenAPI), **validación** declarativa, paginación de la lista y pruebas automáticas. Ahora sabes cuánto trabajo ahorra un *framework*… y qué hace por dentro.

> [!resumen] En resumen
>
> Una API REST organiza los datos en recursos con URL (`/api/alumnos`, `/api/alumnos/A-001`) y usa los métodos de HTTP como verbos. Responde JSON con los códigos que correspondan: 200, 201 con `Location`, 204, 400, 404, 405, 409, 500. Los errores se lanzan como excepciones y se convierten en respuestas en un solo lugar. Los *records* de entrada describen lo que se recibe. Cualquier cliente HTTP, como `ClienteJson`, puede consumirla.

> [!ejercicio] Retos
>
> 1. Agrega `GET /api/alumnos?grado=3` para filtrar por grado (agrega el método al repositorio).
> 2. Agrega `GET /api/alumnos/A-001/calificaciones`, que devuelva las calificaciones del alumno y su promedio.
> 3. Valida que el grupo sea una sola letra y que la matrícula tenga la forma `A-000` (pista: `matricula.matches("A-\\d{3}")`), con un 400 y un mensaje claro.
> 4. Protege los métodos que cambian datos: si la petición no trae el encabezado `X-Clave` con el valor de la variable de entorno `ESCUELA_CLAVE`, responde `401`. Haz que `ClienteJson` mande ese encabezado.
> 5. Escribe un programa que importe los alumnos de un CSV (como el del módulo de archivos) llamando a `POST /api/alumnos` por cada fila, y que al final diga cuántos se crearon y cuántos ya existían (409).

---
titulo: "Enviar datos: POST, PUT y DELETE"
resumen: "Manda datos a un servicio: un cuerpo JSON con `BodyPublishers.ofString` y el encabezado `Content-Type`, y también como formulario. Arma una clase `ClienteJson` reutilizable que convierte, revisa el estado y lanza errores claros."
minutos: 20
orden: 4
---

Pedir datos es la mitad. La otra mitad es **enviarlos**: registrar un alumno, cambiar una calificación, borrar un aviso. En HTTP, los datos viajan en el **cuerpo** de la petición, y el encabezado **`Content-Type`** le dice al servidor en qué formato van.

## Los dos formatos más comunes

**JSON** (`application/json`), el de las APIs:

```consola
$ curl -X POST -H "Content-Type: application/json" \
    -d '{"userId": 1, "title": "Junta de padres"}' \
    https://jsonplaceholder.typicode.com/posts
{
  "userId": 1,
  "title": "Junta de padres",
  "id": 101
}
```

**Formulario** (`application/x-www-form-urlencoded`), el que manda un `<form>` de HTML: pares `nombre=valor` unidos con `&`, codificados como en una URL. Es lo que manda `curl -d` si no le dices otra cosa:

```consola
$ curl -d "userId=1&title=Junta" https://jsonplaceholder.typicode.com/posts
{
  "userId": "1",
  "title": "Junta",
  "id": 101
}
```

(Con `-d`, `curl` usa `POST` aunque no pongas `-X POST`.) Observa la diferencia: en el formulario todo es texto (`"1"`), en JSON el número sigue siendo número.

En Java, el cuerpo se pone con un **`BodyPublisher`** al elegir el método:

```java
HttpRequest peticion = HttpRequest.newBuilder(URI.create("https://jsonplaceholder.typicode.com/posts"))
        .header("Content-Type", "application/json")
        .POST(HttpRequest.BodyPublishers.ofString("""
                {"userId": 1, "title": "Junta de padres"}
                """))
        .build();
```

Para un formulario, cambia el encabezado a `application/x-www-form-urlencoded` y el texto a `userId=1&title=Junta` (codificando cada valor con `URLEncoder.encode(valor, StandardCharsets.UTF_8)`). Hay también `.PUT(…)`, `.DELETE()` y, para cualquier otro, `.method("PATCH", cuerpo)`.

## Un cliente reutilizable

Cada petición repite lo mismo: armar la URL, convertir a JSON, poner encabezados, enviar, revisar el estado, convertir la respuesta. En lugar de copiarlo, junta todo en una clase:

```java title="app/src/main/java/com/tunombre/escuela/cliente/ClienteJson.java" en="m7/web"
package com.tunombre.escuela.cliente;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

/** Un cliente pequeño para APIs que hablan JSON: arma las peticiones, convierte y revisa el estado. */
public class ClienteJson {

    /** El servidor respondió, pero con un estado de error (4xx o 5xx). */
    public static class ErrorHttp extends RuntimeException {
        private final int estado;

        ErrorHttp(int estado, String cuerpo) {
            super("El servidor respondió " + estado + ": " + cuerpo);
            this.estado = estado;
        }

        public int estado() {
            return estado;
        }
    }

    private final String base;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper json = JsonMapper.builder().build();

    public ClienteJson(String base) {
        this.base = base;
    }

    public <T> T get(String ruta, Class<T> tipo) {
        return json.readValue(enviar(peticion(ruta).GET()), tipo);
    }

    public <T> T post(String ruta, Object datos, Class<T> tipo) {
        return json.readValue(enviar(peticion(ruta).POST(cuerpo(datos))), tipo);
    }

    public <T> T put(String ruta, Object datos, Class<T> tipo) {
        return json.readValue(enviar(peticion(ruta).PUT(cuerpo(datos))), tipo);
    }

    public void delete(String ruta) {
        enviar(peticion(ruta).DELETE());
    }

    private HttpRequest.Builder peticion(String ruta) {
        return HttpRequest.newBuilder(URI.create(base + ruta))
                .timeout(Duration.ofSeconds(10))
                .header("Accept", "application/json");
    }

    private HttpRequest.BodyPublisher cuerpo(Object datos) {
        return HttpRequest.BodyPublishers.ofString(json.writeValueAsString(datos));
    }

    private String enviar(HttpRequest.Builder peticion) {
        HttpRequest lista = peticion.header("Content-Type", "application/json").build();
        try {
            HttpResponse<String> respuesta = http.send(lista, HttpResponse.BodyHandlers.ofString());
            if (respuesta.statusCode() >= 400) {
                throw new ErrorHttp(respuesta.statusCode(), respuesta.body());
            }
            return respuesta.body();
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo conectar con " + lista.uri(), e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Se interrumpió la petición", e);
        }
    }
}
```

Lo importante:

- **Métodos genéricos**: `<T> T get(String ruta, Class<T> tipo)` devuelve un objeto **del tipo que le pidas**. Con `Publicacion.class` devuelve una `Publicacion`; con `Alumno[].class`, un arreglo de alumnos. Es la `T` de los genéricos que viste con las colecciones, ahora en un método.
- **`cuerpo(datos)`** convierte cualquier objeto en JSON con Jackson y lo envuelve en un `BodyPublisher`.
- **`enviar`** es el único lugar que habla con la red. Revisa el estado: de 400 en adelante lanza **`ErrorHttp`**, una excepción propia que guarda el código, para que quien llama pueda decidir (por ejemplo, tratar distinto un 404).
- Las excepciones verificadas se convierten en no verificadas (`UncheckedIOException`), igual que hiciste con `DatosException` en el CRUD: quien usa `ClienteJson` no tiene que llenar su código de `throws`.
- Al atrapar `InterruptedException`, se vuelve a marcar el hilo como interrumpido con `Thread.currentThread().interrupt()`. Es la regla con esa excepción: si no la vas a lanzar tal cual, deja la marca para que el resto del programa se entere.

## Usarlo

```java title="app/src/main/java/com/tunombre/escuela/cliente/EnviarDatos.java" en="m7/web" ejecuta
package com.tunombre.escuela.cliente;

import com.fasterxml.jackson.annotation.JsonProperty;

public class EnviarDatos {
    record Publicacion(
            Integer id,
            int userId,
            @JsonProperty("title") String titulo,
            @JsonProperty("body") String texto) {}

    public static void main(String[] args) {
        ClienteJson api = new ClienteJson("https://jsonplaceholder.typicode.com");

        Publicacion nueva = new Publicacion(null, 1, "Junta de padres", "El viernes a las 18:00 en el patio.");
        Publicacion creada = api.post("/posts", nueva, Publicacion.class);
        System.out.println("POST   → " + creada);

        Publicacion cambiada = api.put("/posts/1", new Publicacion(1, 1, "Junta de padres (cambio de hora)", "El viernes a las 19:00."), Publicacion.class);
        System.out.println("PUT    → " + cambiada);

        api.delete("/posts/1");
        System.out.println("DELETE → listo");

        try {
            api.get("/posts/5000", Publicacion.class);
        } catch (ClienteJson.ErrorHttp e) {
            System.out.println("GET    → error " + e.estado());
        }
    }
}
```

```consola
$ ./gradlew run -q -Pclase=cliente.EnviarDatos
```

```salida
POST   → Publicacion[id=101, userId=1, titulo=Junta de padres, texto=El viernes a las 18:00 en el patio.]
PUT    → Publicacion[id=1, userId=1, titulo=Junta de padres (cambio de hora), texto=El viernes a las 19:00.]
DELETE → listo
GET    → error 404
```

- Al **crear** (`POST`), el `id` va en `null`: lo asigna el servidor, que lo devuelve en la respuesta (`101`). Por eso es `Integer` y no `int`, que no admite `null`.
- Jackson escribe `null` para el `id` vacío. Si prefieres omitirlo, se anota el *record* con `@JsonInclude(JsonInclude.Include.NON_NULL)`.
- **`PUT`** manda el recurso completo, ya cambiado. **`DELETE`** no lleva cuerpo.
- JSONPlaceholder **simula** los cambios: responde como si hubiera guardado, pero no guarda nada. Por eso, en la lección de la API, harás tu propio servicio, que sí guarda en PostgreSQL.

> [!consejo] Contraseñas y *tokens*
>
> Muchos servicios piden identificarse con un encabezado, normalmente `Authorization: Bearer <token>`. El *token* es como una contraseña: léelo de una variable de entorno (`System.getenv("API_TOKEN")`), nunca lo escribas en el código ni lo subas a git. Si `ClienteJson` lo necesitara, se lo pasarías en el constructor y lo agregarías en `peticion(…)`.

> [!resumen] En resumen
>
> Los datos viajan en el cuerpo, con `Content-Type` que dice el formato: `application/json` para APIs, `application/x-www-form-urlencoded` para formularios. En Java: `.POST(BodyPublishers.ofString(texto))`, `.PUT(…)`, `.DELETE()` o `.method(…)`. Una clase como `ClienteJson` junta lo repetido: convertir con Jackson, poner encabezados, revisar el estado y lanzar una excepción propia con el código de error.

> [!ejercicio] Practica
>
> 1. Agrega a `ClienteJson` un método `patch(String ruta, Object datos, Class<T> tipo)` y úsalo para cambiar solo el título de `/posts/1`.
> 2. Crea una tarea con `POST` en `/todos` (con `userId`, `title` y `completed`) usando un *record* `Tarea` nuevo.
> 3. Haz que `ClienteJson` reciba opcionalmente un *token* en el constructor y, si lo tiene, agregue `Authorization: Bearer …` a cada petición.
> 4. Manda un formulario a `/posts` desde Java con `application/x-www-form-urlencoded` y muestra la respuesta.

---
titulo: "JSON con Jackson"
resumen: "Qué es JSON y cómo se ve. Convierte JSON en *records* y al revés con el `ObjectMapper` de Jackson 3: nombres distintos con `@JsonProperty`, listas con `TypeReference`, lectura libre con `JsonNode`, fechas de `java.time` y errores."
minutos: 20
orden: 3
---

**JSON** (*JavaScript Object Notation*) es el formato en el que se intercambian datos casi todas las APIs. Es texto, fácil de leer para personas y para programas:

```json title="alumno.json"
{
  "matricula": "A-001",
  "nombre": "Ana Pérez",
  "grado": 3,
  "becada": true,
  "tutor": null,
  "materias": ["Español", "Matemáticas"],
  "direccion": { "ciudad": "Puebla", "cp": "72000" }
}
```

Tiene pocos tipos: **objetos** `{ }` con pares `"nombre": valor`, **arreglos** `[ ]`, **textos** entre comillas dobles, **números**, `true`/`false` y `null`. Se pueden anidar sin límite. Lo que no tiene: fechas (van como texto, `"2017-03-14"`), comentarios, ni comas sobrantes al final.

Leer JSON "a mano" con `indexOf` y `substring` es un error seguro. Se usa una biblioteca, y la más usada en Java es **Jackson** (la misma que usa Spring por dentro).

## Agregar Jackson

Ya está en el catálogo del proyecto (`jackson-databind`, versión 3). Jackson 3 tiene sus clases en el paquete `tools.jackson`; las anotaciones siguen en `com.fasterxml.jackson.annotation`, como en la versión 2.

> [!nota] Jackson 2 y Jackson 3
>
> Vas a encontrar mucho código en internet con `import com.fasterxml.jackson.databind.ObjectMapper`: es Jackson 2. La versión 3 (la que usa Spring Boot 4) cambió el paquete a `tools.jackson`, convierte las fechas de `java.time` sin configurar nada y sus excepciones ya no son verificadas. Las ideas son las mismas.

## De JSON a un *record*

El servicio de usuarios de la lección anterior devuelve un JSON con muchos campos. Define un *record* con **solo** los que te interesan:

```java title="app/src/main/java/com/tunombre/escuela/json/Usuario.java" en="m7/web"
package com.tunombre.escuela.json;

import com.fasterxml.jackson.annotation.JsonProperty;

public record Usuario(
        int id,
        @JsonProperty("name") String nombre,
        String email,
        @JsonProperty("address") Direccion direccion) {

    public record Direccion(
            @JsonProperty("street") String calle,
            @JsonProperty("city") String ciudad,
            @JsonProperty("zipcode") String codigoPostal) {}
}
```

- Jackson llena cada componente del *record* con el campo del JSON **que se llama igual**: `id` e `email` no necesitan nada.
- Si quieres otro nombre en Java, **`@JsonProperty("name")`** dice de qué campo del JSON sale. Así tu código queda en español aunque el servicio esté en inglés.
- Un objeto anidado (`address`) se convierte en otro *record*. Este se declaró **dentro** de `Usuario`, porque solo tiene sentido ahí: se usa como `Usuario.Direccion`.
- Los campos del JSON que no están en el *record* (`phone`, `company`…) se **ignoran**.

```java title="app/src/main/java/com/tunombre/escuela/json/LeerUsuario.java" en="m7/web" ejecuta
package com.tunombre.escuela.json;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class LeerUsuario {
    public static void main(String[] args) throws IOException, InterruptedException {
        ObjectMapper json = JsonMapper.builder().build();
        HttpClient cliente = HttpClient.newHttpClient();

        HttpRequest peticion = HttpRequest.newBuilder(URI.create("https://jsonplaceholder.typicode.com/users/1")).build();
        String cuerpo = cliente.send(peticion, HttpResponse.BodyHandlers.ofString()).body();

        Usuario usuario = json.readValue(cuerpo, Usuario.class);

        System.out.println(usuario);
        System.out.println(usuario.nombre() + " vive en " + usuario.direccion().ciudad());
    }
}
```

```salida
Usuario[id=1, nombre=Leanne Graham, email=Sincere@april.biz, direccion=Direccion[calle=Kulas Light, ciudad=Gwenborough, codigoPostal=92998-3874]]
Leanne Graham vive en Gwenborough
```

**`ObjectMapper`** es la clase central de Jackson; se crea con **`JsonMapper.builder().build()`**. Como `HttpClient`, crea uno y reutilízalo: es seguro entre hilos y crearlo cuesta. **`readValue(texto, Usuario.class)`** convierte el JSON en un objeto de esa clase.

## Listas: `TypeReference`

Cuando el JSON es un arreglo de objetos, quieres una `List<Tarea>`. Pero `List<Tarea>.class` no existe en Java (los genéricos se borran al compilar), así que Jackson pide una **`TypeReference`**, que sí conserva el tipo completo:

```java title="app/src/main/java/com/tunombre/escuela/json/Tarea.java" en="m7/web"
package com.tunombre.escuela.json;

import com.fasterxml.jackson.annotation.JsonProperty;

public record Tarea(
        int id,
        @JsonProperty("title") String titulo,
        @JsonProperty("completed") boolean terminada) {}
```

```java title="app/src/main/java/com/tunombre/escuela/json/LeerLista.java" en="m7/web" ejecuta
package com.tunombre.escuela.json;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class LeerLista {
    public static void main(String[] args) throws IOException, InterruptedException {
        ObjectMapper json = JsonMapper.builder().build();
        HttpClient cliente = HttpClient.newHttpClient();

        HttpRequest peticion = HttpRequest.newBuilder(URI.create("https://jsonplaceholder.typicode.com/todos?userId=1")).build();
        String cuerpo = cliente.send(peticion, HttpResponse.BodyHandlers.ofString()).body();

        List<Tarea> tareas = json.readValue(cuerpo, new TypeReference<List<Tarea>>() {});

        long terminadas = tareas.stream().filter(Tarea::terminada).count();
        System.out.println(tareas.size() + " tareas, " + terminadas + " terminadas");
        System.out.println("Primeras pendientes:");
        tareas.stream()
                .filter(t -> !t.terminada())
                .limit(3)
                .forEach(t -> System.out.println("  #" + t.id() + " " + t.titulo()));
    }
}
```

```salida
20 tareas, 11 terminadas
Primeras pendientes:
  #1 delectus aut autem
  #2 quis ut nam facilis et officia qui
  #3 fugiat veniam minus
```

`new TypeReference<List<Tarea>>() {}` crea una clase anónima (por eso las llaves `{}` del final) que lleva el tipo dentro. Es un truco raro, pero se escribe siempre igual. Otra opción es leer un arreglo: `readValue(cuerpo, Tarea[].class)`.

Además, la URL lleva un parámetro de consulta, `?userId=1`, para que el servicio devuelva solo las tareas de ese usuario: pide lo que vas a usar.

## Leer sin *records*: el árbol

Si solo necesitas un par de datos de un JSON grande, o su forma cambia, puedes recorrerlo como un **árbol** de nodos, sin definir clases:

```java title="app/src/main/java/com/tunombre/escuela/json/LeerArbol.java" en="m7/web" ejecuta
package com.tunombre.escuela.json;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class LeerArbol {
    public static void main(String[] args) {
        String texto = """
                {
                  "escuela": "Benito Juárez",
                  "ciclo": 2026,
                  "grupos": [
                    {"grado": 3, "grupo": "B", "alumnos": 4},
                    {"grado": 4, "grupo": "A", "alumnos": 3}
                  ]
                }
                """;
        ObjectMapper json = JsonMapper.builder().build();
        JsonNode raiz = json.readTree(texto);

        System.out.println(raiz.path("escuela").asString() + ", ciclo " + raiz.path("ciclo").asInt());
        for (JsonNode grupo : raiz.path("grupos")) {
            System.out.println("  " + grupo.path("grado").asInt() + ".º " + grupo.path("grupo").asString()
                    + ": " + grupo.path("alumnos").asInt() + " alumnos");
        }
        System.out.println("Director: " + raiz.path("director").path("nombre").asString("(no viene)"));
    }
}
```

```salida
Benito Juárez, ciclo 2026
  3.º B: 4 alumnos
  4.º A: 3 alumnos
Director: (no viene)
```

- **`readTree`** devuelve el nodo raíz, un **`JsonNode`**.
- **`path("campo")`** baja un nivel. Si el campo no existe, devuelve un nodo "faltante" en lugar de `null`, así que puedes encadenar `path` sin miedo: `raiz.path("director").path("nombre")` no truena aunque no haya director.
- **`asString()`**, **`asInt()`**, `asDouble()`, `asBoolean()` convierten el nodo. `asString("(no viene)")` da un valor por defecto si falta.
- Un nodo arreglo se recorre con un `for` normal.

Usa *records* cuando vas a trabajar con los datos, y el árbol para sacar un dato rápido.

## De objetos a JSON

El camino de vuelta es **`writeValueAsString`**:

```java title="app/src/main/java/com/tunombre/escuela/json/EscribirJson.java" en="m7/web" ejecuta
package com.tunombre.escuela.json;

import java.time.LocalDate;
import java.util.List;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

public class EscribirJson {
    record Boleta(String matricula, String nombre, LocalDate fecha, List<String> materias, Double promedio) {}

    public static void main(String[] args) {
        ObjectMapper json = JsonMapper.builder().build();
        Boleta boleta = new Boleta("A-001", "Ana Pérez", LocalDate.of(2026, 12, 10),
                List.of("Español", "Matemáticas", "Historia"), 9.5);

        String compacto = json.writeValueAsString(boleta);
        System.out.println(compacto);

        System.out.println(json.writerWithDefaultPrettyPrinter().writeValueAsString(boleta));

        Boleta deVuelta = json.readValue(compacto, Boleta.class);
        System.out.println("¿Es igual a la original? " + deVuelta.equals(boleta));
    }
}
```

```salida
{"matricula":"A-001","nombre":"Ana Pérez","fecha":"2026-12-10","materias":["Español","Matemáticas","Historia"],"promedio":9.5}
{
  "matricula" : "A-001",
  "nombre" : "Ana Pérez",
  "fecha" : "2026-12-10",
  "materias" : [ "Español", "Matemáticas", "Historia" ],
  "promedio" : 9.5
}
¿Es igual a la original? true
```

- Cada componente del *record* se vuelve un campo; las listas, arreglos; los `null`, `null`.
- La `LocalDate` se escribe como texto ISO (`"2026-12-10"`) y se lee igual de vuelta.
- **`writerWithDefaultPrettyPrinter()`** lo escribe con sangrías, para que lo lean personas (para enviarlo a otro programa, el compacto ocupa menos).
- Ida y vuelta, el objeto queda **igual** al original (`equals` de los *records* compara todos sus componentes).

## Errores de JSON

Si el texto no es JSON válido, o un valor no se puede convertir (un texto donde va un número), Jackson lanza una **`JacksonException`** (en realidad, una de sus subclases), que **no es verificada**: no tienes que declararla, pero sí atraparla donde tenga sentido responder algo útil. Por ejemplo, `json.readValue("{\"matricula\": ", Boleta.class)` lanza:

```consola
tools.jackson.core.exc.StreamReadException: Unexpected end-of-input within/between Object entries
```

En la lección de la API la atraparás para responder `400 Bad Request` en lugar de tronar.

> [!resumen] En resumen
>
> JSON tiene objetos, arreglos, textos, números, booleanos y `null`. Con Jackson 3, un `ObjectMapper` (`JsonMapper.builder().build()`, uno para todo el programa) convierte JSON en *records* con `readValue` (los campos se emparejan por nombre; `@JsonProperty` cambia el nombre; lo que sobra se ignora) y objetos en JSON con `writeValueAsString`. Las listas se leen con `TypeReference` y los datos sueltos con el árbol `JsonNode` (`readTree`, `path`, `asString`). Las fechas de `java.time` funcionan solas.

> [!ejercicio] Practica
>
> 1. Pide `https://jsonplaceholder.typicode.com/posts/1` y conviértelo en un *record* `Publicacion` con `titulo` (de `title`) y `texto` (de `body`).
> 2. Lee los comentarios de `https://jsonplaceholder.typicode.com/posts/1/comments` como `List<Comentario>` y muestra el correo de cada autor.
> 3. Con el árbol, muestra el nombre de la empresa (`company.name`) de los 10 usuarios de `https://jsonplaceholder.typicode.com/users`.
> 4. Escribe como JSON con sangrías una lista de tres `Boleta`. Luego léela de vuelta con `TypeReference` y comprueba que sean iguales.

---
titulo: "Consumir servicios web con HttpClient"
resumen: "Haz peticiones desde Java con `HttpClient`, `HttpRequest` y `HttpResponse`: lee el estado, los encabezados y el cuerpo, distingue un 404 de un error de conexión, pon tiempos de espera y lanza varias peticiones en paralelo con `sendAsync`."
minutos: 18
orden: 2
---

Un **servicio web** (o API web) es un servidor que, en lugar de páginas para personas, devuelve **datos** para programas, casi siempre en JSON: el clima, el tipo de cambio, los códigos postales, los datos de otro sistema de tu empresa. **Consumir** un servicio es pedirle esos datos desde tu programa.

Java trae un cliente HTTP completo en el paquete `java.net.http`. No necesitas ninguna biblioteca.

## El proyecto del módulo

Crea un proyecto nuevo con Gradle, como en el módulo de bases de datos, con el nombre `web`:

```consola
$ gradle init --type java-application --dsl kotlin --test-framework junit-jupiter \
    --package com.tunombre.escuela --project-name web --java-version 27 \
    --no-split-project --no-incubating
```

Borra `App.java` y `AppTest.java`, y deja `app/build.gradle.kts` así (las dependencias las irás usando a lo largo del módulo; si quieres, agrégalas cuando llegues a ellas):

```kotlin title="app/build.gradle.kts" en="m7/web"
plugins {
    application
}

repositories {
    mavenCentral()
}

dependencies {
    implementation(libs.jackson.databind)
    implementation(libs.hikaricp)
    runtimeOnly(libs.postgresql)
    runtimeOnly(libs.slf4j.simple)
}

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(27)
    }
}

application {
    // ./gradlew run -Pclase=servidor.ApiAlumnos ejecuta otra clase
    mainClass = providers.gradleProperty("clase")
        .map { "com.tunombre.escuela.$it" }
        .orElse("com.tunombre.escuela.servidor.Hola")
}

tasks.named<JavaExec>("run") {
    standardInput = System.`in`
    // los archivos con ruta relativa (certificados…) se buscan en la carpeta raíz del proyecto
    workingDir = rootDir
}
```

```toml title="gradle/libs.versions.toml" en="m7/web"
[versions]
jackson = "3.3.0"
postgresql = "42.7.15"
hikaricp = "7.1.0"
slf4j = "2.0.20"

[libraries]
jackson-databind = { module = "tools.jackson.core:jackson-databind", version.ref = "jackson" }
postgresql = { module = "org.postgresql:postgresql", version.ref = "postgresql" }
hikaricp = { module = "com.zaxxer:HikariCP", version.ref = "hikaricp" }
slf4j-simple = { module = "org.slf4j:slf4j-simple", version.ref = "slf4j" }
```

Es el mismo truco de `-Pclase` del módulo anterior, ahora con subpaquetes: `./gradlew run -q -Pclase=cliente.PrimerGet` ejecuta `com.tunombre.escuela.cliente.PrimerGet`. La línea `workingDir = rootDir` hace que el programa corra en la carpeta raíz del proyecto, para que encuentre los archivos que crearás en la lección de HTTPS.

## La primera petición

Para practicar se usa **JSONPlaceholder**, un servicio gratuito con datos de prueba (usuarios, publicaciones, tareas) que acepta cualquier petición:

```java title="app/src/main/java/com/tunombre/escuela/cliente/PrimerGet.java" en="m7/web" ejecuta
package com.tunombre.escuela.cliente;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;

public class PrimerGet {
    public static void main(String[] args) throws IOException, InterruptedException {
        HttpClient cliente = HttpClient.newHttpClient();

        HttpRequest peticion = HttpRequest.newBuilder()
                .uri(URI.create("https://jsonplaceholder.typicode.com/users/1"))
                .build();

        HttpResponse<String> respuesta = cliente.send(peticion, HttpResponse.BodyHandlers.ofString());

        System.out.println("Estado: " + respuesta.statusCode());
        System.out.println("Tipo: " + respuesta.headers().firstValue("content-type").orElse("?"));
        System.out.println(respuesta.body());
    }
}
```

```consola
$ ./gradlew run -q -Pclase=cliente.PrimerGet
```

```salida
Estado: 200
Tipo: application/json; charset=utf-8
{
  "id": 1,
  "name": "Leanne Graham",
  "username": "Bret",
  "email": "Sincere@april.biz",
  "address": {
    "street": "Kulas Light",
    "suite": "Apt. 556",
    "city": "Gwenborough",
    "zipcode": "92998-3874",
    "geo": {
      "lat": "-37.3159",
      "lng": "81.1496"
    }
  },
  "phone": "1-770-736-8031 x56442",
  "website": "hildegard.org",
  "company": {
    "name": "Romaguera-Crona",
    "catchPhrase": "Multi-layered client-server neural-net",
    "bs": "harness real-time e-markets"
  }
}
```

Las tres piezas:

- **`HttpClient`**: el cliente. Guarda la configuración (tiempos de espera, versión de HTTP, redirecciones) y reutiliza las conexiones. Crea **uno** y úsalo para todas las peticiones; es seguro usarlo desde varios hilos.
- **`HttpRequest`**: la petición. Se arma con un *builder*: la URL con `uri(…)`, el método (por defecto, `GET`), los encabezados con `header(…)`. Es inmutable: puedes enviarla las veces que quieras.
- **`HttpResponse<String>`**: la respuesta, con `statusCode()`, `headers()` y `body()`. El **`BodyHandler`** dice qué hacer con el cuerpo: `ofString()` lo junta en un `String`; también hay `ofFile(ruta)` para guardarlo en un archivo (una descarga), `ofLines()` para leerlo línea por línea y `discarding()` para ignorarlo.

`send` **espera** la respuesta (el hilo se queda bloqueado mientras tanto, que en un hilo virtual no cuesta nada). Puede lanzar `IOException` si hubo un problema de red e `InterruptedException` si interrumpieron al hilo mientras esperaba.

> [!nota] Si no tienes internet
>
> Los ejemplos de esta lección y las dos siguientes usan un servicio en internet. Si no tienes conexión, sáltalas por ahora: a partir de la lección del servidor, todo corre en tu computadora (y en el proyecto de la API consumirás tu propio servicio).

## Cuando algo sale mal

Hay dos tipos de "error", y se tratan distinto:

1. **El servidor contestó, pero con un código de error** (404, 500…). Para `HttpClient` eso **no** es una excepción: es una respuesta normal. Tienes que revisar `statusCode()`.
2. **No hubo respuesta**: el servidor no existe, no está corriendo o tardó demasiado. Eso sí lanza una excepción: `ConnectException` (una `IOException`) o `HttpTimeoutException`.

```java title="app/src/main/java/com/tunombre/escuela/cliente/Errores.java" en="m7/web" ejecuta
package com.tunombre.escuela.cliente;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;

public class Errores {
    private static final HttpClient CLIENTE = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(5))
            .build();

    public static void main(String[] args) throws InterruptedException {
        pedir("https://jsonplaceholder.typicode.com/users/999", Duration.ofSeconds(5));
        pedir("http://localhost:9999/alumnos", Duration.ofSeconds(5));
        pedir("https://jsonplaceholder.typicode.com/users", Duration.ofMillis(1));
    }

    static void pedir(String url, Duration espera) throws InterruptedException {
        HttpRequest peticion = HttpRequest.newBuilder(URI.create(url))
                .timeout(espera)
                .build();
        try {
            HttpResponse<String> respuesta = CLIENTE.send(peticion, HttpResponse.BodyHandlers.ofString());
            if (respuesta.statusCode() == 200) {
                System.out.println("✅ " + url);
            } else {
                System.out.println("⚠️ " + url + " respondió " + respuesta.statusCode() + " con el cuerpo " + respuesta.body());
            }
        } catch (HttpTimeoutException e) {
            System.out.println("⏱️ " + url + " tardó demasiado");
        } catch (IOException e) {
            System.out.println("❌ " + url + " no se pudo conectar: " + e.getClass().getSimpleName());
        }
    }
}
```

```salida
⚠️ https://jsonplaceholder.typicode.com/users/999 respondió 404 con el cuerpo {}
❌ http://localhost:9999/alumnos no se pudo conectar: ConnectException
⏱️ https://jsonplaceholder.typicode.com/users tardó demasiado
```

- **`connectTimeout`** en el cliente es lo máximo que espera para **conectarse**. **`timeout`** en la petición es lo máximo que espera la **respuesta completa**. Aquí 1 milisegundo, para provocar el error.
- Sin tiempo de espera, si el servidor se cuelga, tu programa espera **para siempre**. Ponlo siempre en código real.
- `HttpTimeoutException` es una subclase de `IOException`, por eso su `catch` va **antes**.

## Varias peticiones a la vez

Si necesitas cinco respuestas, pedirlas una tras otra suma los cinco tiempos de espera. **`sendAsync`** manda la petición y devuelve de inmediato un **`CompletableFuture`** (como los de la lección de concurrencia), que se completa cuando llega la respuesta:

```java title="app/src/main/java/com/tunombre/escuela/cliente/EnParalelo.java" en="m7/web" ejecuta
package com.tunombre.escuela.cliente;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.concurrent.CompletableFuture;
import java.util.stream.IntStream;

public class EnParalelo {
    private static final HttpClient CLIENTE = HttpClient.newHttpClient();

    public static void main(String[] args) {
        long inicio = System.nanoTime();

        List<CompletableFuture<String>> pendientes = IntStream.rangeClosed(1, 5)
                .mapToObj(id -> HttpRequest.newBuilder(URI.create("https://jsonplaceholder.typicode.com/users/" + id)).build())
                .map(peticion -> CLIENTE.sendAsync(peticion, HttpResponse.BodyHandlers.ofString())
                        .thenApply(HttpResponse::body)
                        .thenApply(cuerpo -> peticion.uri().getPath() + " → " + cuerpo.length() + " caracteres"))
                .toList();

        System.out.println("Las 5 peticiones ya salieron; esperando respuestas…");
        pendientes.stream().map(CompletableFuture::join).forEach(System.out::println);

        long milisegundos = (System.nanoTime() - inicio) / 1_000_000;
        System.out.println("¿Terminaron en menos de 3 segundos? " + (milisegundos < 3000));
    }
}
```

```salida
Las 5 peticiones ya salieron; esperando respuestas…
/users/1 → 509 caracteres
/users/2 → 509 caracteres
/users/3 → 520 caracteres
/users/4 → 525 caracteres
/users/5 → 507 caracteres
¿Terminaron en menos de 3 segundos? true
```

- Las cinco peticiones salen casi al mismo tiempo; el mensaje "ya salieron" aparece antes de que llegue ninguna respuesta.
- `thenApply` encadena lo que se hará con cada respuesta cuando llegue.
- `join()` espera el resultado de cada una. Como todas viajaban a la vez, el total tarda lo que la **más lenta**, no la suma.

Otra forma, igual de buena: usar `send` (que espera) dentro de un ejecutor de **hilos virtuales**, una tarea por petición. Con hilos virtuales, el código que espera es tan barato como el asíncrono y se lee de arriba abajo; elige el estilo que te resulte más claro.

> [!resumen] En resumen
>
> `HttpClient` (uno para todo el programa) envía `HttpRequest` (URL, método, encabezados, tiempo de espera) y devuelve `HttpResponse` con `statusCode()`, `headers()` y `body()`. Un 404 o un 500 no son excepciones: revisa el estado. Las fallas de conexión y los tiempos agotados sí lo son (`IOException`, `HttpTimeoutException`). `sendAsync` devuelve un `CompletableFuture` para lanzar varias peticiones a la vez.

> [!ejercicio] Practica
>
> 1. Pide `https://jsonplaceholder.typicode.com/posts/1/comments` y muestra cuántos caracteres tiene el cuerpo y el valor del encabezado `content-type`.
> 2. Guarda la respuesta de `https://jsonplaceholder.typicode.com/photos` en un archivo `fotos.json` con `HttpResponse.BodyHandlers.ofFile(Path.of("fotos.json"))`. ¿Cuánto pesa?
> 3. Reescribe `EnParalelo` con un ejecutor de hilos virtuales y `send` en lugar de `sendAsync`.
> 4. Agrega a cada petición de `PrimerGet` el encabezado `Accept: application/json` y el encabezado `User-Agent: escuela/1.0`.

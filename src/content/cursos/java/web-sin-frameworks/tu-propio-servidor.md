---
titulo: "Tu propio servidor con HttpServer"
resumen: "Levanta un servidor HTTP en Java con `HttpServer`: contextos y manejadores, el `HttpExchange` con la petición y la respuesta, parámetros de la URL, códigos 404 y 405, y un hilo virtual por petición."
minutos: 20
orden: 5
---

Hasta ahora fuiste el cliente. Ahora serás el **servidor**: un programa que se queda escuchando en un puerto y responde a cada petición que llega.

El JDK trae un servidor HTTP sencillo en el paquete **`com.sun.net.httpserver`** (el mismo que usa `jwebserver` por dentro). No tiene la comodidad de un *framework*, y justo por eso es ideal para aprender: vas a ver cada paso que Spring hará por ti.

> [!nota] ¿`com.sun`?
>
> Los paquetes `com.sun.*` suelen ser internos del JDK, pero este es la excepción: es una API pública y documentada (módulo `jdk.httpserver`), estable desde Java 6 y disponible en cualquier JDK.

## Hola, servidor

```java title="app/src/main/java/com/tunombre/escuela/servidor/Hola.java" en="m7/web"
package com.tunombre.escuela.servidor;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.Executors;

public class Hola {
    public static void main(String[] args) throws IOException {
        HttpServer servidor = HttpServer.create(new InetSocketAddress("localhost", 8080), 0);

        servidor.createContext("/", Hola::inicio);
        servidor.createContext("/saludo", Hola::saludo);
        servidor.createContext("/hora", Hola::hora);

        servidor.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        servidor.start();
        System.out.println("Servidor en http://localhost:8080 (Ctrl+C para detenerlo)");
    }

    static void inicio(HttpExchange intercambio) throws IOException {
        if (!intercambio.getRequestURI().getPath().equals("/")) {
            responder(intercambio, 404, "No existe la página " + intercambio.getRequestURI().getPath());
            return;
        }
        responder(intercambio, 200, "¡Hola desde Java! Prueba /saludo?nombre=Ana o /hora");
    }

    static void saludo(HttpExchange intercambio) throws IOException {
        if (!intercambio.getRequestMethod().equals("GET")) {
            intercambio.getResponseHeaders().set("Allow", "GET");
            responder(intercambio, 405, "Solo se permite GET");
            return;
        }
        Map<String, String> parametros = parametros(intercambio.getRequestURI().getRawQuery());
        String nombre = parametros.getOrDefault("nombre", "desconocido");
        responder(intercambio, 200, "Hola, " + nombre + " 👋");
    }

    static void hora(HttpExchange intercambio) throws IOException {
        String ahora = LocalTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss"));
        System.out.println("Alguien preguntó la hora desde " + intercambio.getRemoteAddress());
        responder(intercambio, 200, "Son las " + ahora);
    }

    static void responder(HttpExchange intercambio, int estado, String texto) throws IOException {
        byte[] bytes = texto.getBytes(StandardCharsets.UTF_8);
        intercambio.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
        intercambio.sendResponseHeaders(estado, bytes.length);
        try (OutputStream cuerpo = intercambio.getResponseBody()) {
            cuerpo.write(bytes);
        }
    }

    static Map<String, String> parametros(String consulta) {
        Map<String, String> parametros = new HashMap<>();
        if (consulta == null) {
            return parametros;
        }
        for (String par : consulta.split("&")) {
            String[] partes = par.split("=", 2);
            String clave = URLDecoder.decode(partes[0], StandardCharsets.UTF_8);
            String valor = partes.length > 1 ? URLDecoder.decode(partes[1], StandardCharsets.UTF_8) : "";
            parametros.put(clave, valor);
        }
        return parametros;
    }
}
```

Arráncalo. Es la clase por defecto del proyecto, así que no necesita `-Pclase`:

```consola
$ ./gradlew run -q
Servidor en http://localhost:8080 (Ctrl+C para detenerlo)
```

El programa **no termina**: `main` acabó, pero el servidor sigue escuchando en sus propios hilos. Abre `http://localhost:8080/` en el navegador, o usa `curl` desde otra terminal:

```consola
$ curl -i http://localhost:8080/
HTTP/1.1 200 OK
Date: Thu, 10 Dec 2026 18:14:06 GMT
Content-type: text/plain; charset=utf-8
Content-length: 52

¡Hola desde Java! Prueba /saludo?nombre=Ana o /hora
$ curl "http://localhost:8080/saludo?nombre=Mar%C3%ADa%20Jos%C3%A9"
Hola, María José 👋
$ curl http://localhost:8080/saludo
Hola, desconocido 👋
$ curl -i -X POST http://localhost:8080/saludo
HTTP/1.1 405 Method Not Allowed
Date: Thu, 10 Dec 2026 18:14:06 GMT
Allow: GET
Content-type: text/plain; charset=utf-8
Content-length: 19

Solo se permite GET
$ curl -i http://localhost:8080/nada
HTTP/1.1 404 Not Found
Date: Thu, 10 Dec 2026 18:14:06 GMT
Content-type: text/plain; charset=utf-8
Content-length: 26

No existe la página /nada
$ curl http://localhost:8080/hora
Son las 12:14:06
```

Y en la terminal del servidor aparece lo que imprimió el manejador de la hora:

```consola
$ ./gradlew run -q
Servidor en http://localhost:8080 (Ctrl+C para detenerlo)
Alguien preguntó la hora desde /127.0.0.1:52609
```

Para detenerlo, <kbd>Ctrl</kbd>+<kbd>C</kbd> en su terminal.

## Cómo funciona

**Crear el servidor.** `HttpServer.create(new InetSocketAddress("localhost", 8080), 0)` reserva el puerto 8080 de `localhost` (solo tu computadora puede conectarse; con `new InetSocketAddress(8080)` aceptaría conexiones de toda la red). El `0` es el tamaño de la fila de conexiones pendientes; 0 significa "el valor por defecto". Si el puerto ya está ocupado (por ejemplo, porque dejaste otro servidor corriendo), `create` lanza `BindException: Address already in use`.

**Contextos.** `createContext("/saludo", Hola::saludo)` dice: "las peticiones cuya ruta **empiece** con `/saludo`, atiéndelas con el método `saludo`". El manejador es un `HttpHandler`, una interfaz funcional, así que basta una referencia a método. Ojo con lo de "empiece": el contexto `/` recibe **todo** lo que no atrape otro contexto más específico, por eso `inicio` revisa que la ruta sea exactamente `/` y si no, responde 404.

**Hilos.** `setExecutor(Executors.newVirtualThreadPerTaskExecutor())` atiende cada petición en su propio **hilo virtual**. Así, si una petición tarda (porque consulta la base de datos), las demás no esperan. Sin un ejecutor, el servidor atiende de una en una.

**`start()`** arranca el servidor en segundo plano y regresa de inmediato.

## El `HttpExchange`

Cada manejador recibe un **`HttpExchange`**: el "intercambio" de una petición con su respuesta. De él se lee la petición:

| Método | Devuelve |
| --- | --- |
| `getRequestMethod()` | El método: `"GET"`, `"POST"`… |
| `getRequestURI().getPath()` | La ruta: `"/saludo"` |
| `getRequestURI().getRawQuery()` | La consulta tal cual llegó: `"nombre=Mar%C3%ADa"` |
| `getRequestHeaders()` | Los encabezados (`getFirst("Content-Type")`) |
| `getRequestBody()` | El cuerpo, como `InputStream` |
| `getRemoteAddress()` | Quién hizo la petición |

Y se escribe la respuesta, **en este orden**:

1. Los encabezados de respuesta, con `getResponseHeaders().set(…)`.
2. **`sendResponseHeaders(estado, largo)`** manda la primera línea y los encabezados. El largo es el número de **bytes** del cuerpo (no de caracteres: `ñ` o un emoji ocupan varios); `-1` significa "sin cuerpo".
3. El cuerpo, escribiendo en `getResponseBody()`, y cerrarlo. El `try`-con-recursos lo cierra y da por terminada la respuesta.

Por eso existe el método `responder`: convierte el texto a bytes en UTF-8, pone el `Content-Type` con su `charset`, manda los encabezados con el largo correcto y escribe el cuerpo. Si te equivocas de orden (por ejemplo, agregas un encabezado después de `sendResponseHeaders`), el encabezado simplemente no llega.

## Los parámetros de la URL

`getRawQuery()` da el texto crudo, `nombre=Mar%C3%ADa%20Jos%C3%A9`. El método `parametros` lo separa por `&` y por el primer `=`, y **decodifica** cada parte con `URLDecoder.decode(…, UTF_8)`, que convierte `%C3%AD` en `í` y `%20` (o `+`) en espacio. Si el parámetro no viene, `getOrDefault` da un valor por defecto.

## Los códigos correctos

Un buen servidor no responde `200` a todo:

- **404** si la ruta no existe.
- **405** si el método no se permite en esa ruta, con el encabezado **`Allow`** diciendo cuáles sí (el estándar de HTTP lo pide).

Los clientes, los navegadores y las herramientas se fían de estos códigos, como viste en la lección de `HttpClient`.

> [!aviso] Si el manejador lanza una excepción
>
> Si un manejador lanza una excepción sin atraparla, `HttpServer` corta la conexión sin responder y el cliente recibe un error confuso (`curl: (52) Empty reply from server`). Por eso los manejadores de las siguientes lecciones atrapan los errores y responden con un código adecuado.

> [!resumen] En resumen
>
> `HttpServer.create(direccion, 0)` reserva un puerto; `createContext(ruta, manejador)` asigna un manejador a las rutas que empiezan así; `setExecutor` con hilos virtuales atiende varias peticiones a la vez; `start()` arranca. Cada manejador recibe un `HttpExchange`: lee método, ruta, consulta, encabezados y cuerpo, y responde con encabezados, `sendResponseHeaders(estado, bytes)` y el cuerpo. Responde 404 y 405 cuando toca.

> [!ejercicio] Practica
>
> 1. Agrega la ruta `/suma?a=3&b=4`, que responda `3 + 4 = 7`, y un 400 con un mensaje si falta un número o no es válido.
> 2. Haz que `/saludo` responda en inglés si la petición trae el encabezado `Accept-Language: en`. Pruébalo con `curl -H "Accept-Language: en" …`.
> 3. Arranca el servidor dos veces (en dos terminales). ¿Qué error da el segundo?
> 4. Agrega una ruta `/lento` que espere 3 segundos (`Thread.sleep`) antes de responder. Pide `/lento` y, mientras espera, pide `/hora` en otra terminal. ¿Responde enseguida? ¿Y si quitas el `setExecutor`?

---
titulo: "Páginas y formularios"
resumen: "Genera páginas HTML con datos de PostgreSQL, recibe un formulario con `POST`, valida y vuelve a mostrar los errores, redirige con `303 See Other` (el patrón POST-redirección-GET) y escapa todo lo que muestras para evitar la inyección de HTML."
minutos: 25
orden: 6
---

Es hora de juntar el servidor con la base de datos del módulo anterior: una página con la lista de alumnos y un formulario para agregar uno nuevo. Así funcionaban (y funcionan) las aplicaciones web clásicas: el servidor arma el HTML completo y el navegador solo lo muestra.

## El repositorio, de vuelta

Copia al proyecto `web`, en un paquete nuevo **`datos`**, las clases `Alumno`, `AlumnoRepositorio` y `DatosException` del CRUD del módulo anterior: solo cambia su línea `package` (y quita el `import` de `Alumno`, que ahora está en el mismo paquete). Agrega una clase para crear el *pool* de conexiones:

```java title="app/src/main/java/com/tunombre/escuela/datos/Conexiones.java" en="m7/web"
package com.tunombre.escuela.datos;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;

public final class Conexiones {
    private Conexiones() {}

    public static HikariDataSource crearPool() {
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(variable("ESCUELA_BD_URL", "jdbc:postgresql://localhost:5432/curso_java"));
        config.setUsername(variable("ESCUELA_BD_USUARIO", "curso"));
        config.setPassword(variable("ESCUELA_BD_CONTRASENA", "curso"));
        return new HikariDataSource(config);
    }

    private static String variable(String nombre, String porDefecto) {
        String valor = System.getenv(nombre);
        return valor == null || valor.isBlank() ? porDefecto : valor;
    }
}
```

Y carga los datos de ejemplo, para que todo coincida con la lección:

```consola
$ psql -h localhost -U curso -d curso_java -f ../jdbc/sql/escuela.sql
```

(Ajusta la ruta a donde tengas el `escuela.sql` del módulo anterior.)

## Las herramientas de siempre

Responder, leer el cuerpo, separar parámetros… lo vas a necesitar en todos los manejadores. Junta esas piezas en una clase de utilidad:

```java title="app/src/main/java/com/tunombre/escuela/servidor/Http.java" en="m7/web"
package com.tunombre.escuela.servidor;

import com.sun.net.httpserver.HttpExchange;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/** Lo que todos los manejadores necesitan: responder, leer parámetros y el cuerpo, redirigir y escapar HTML. */
public final class Http {
    private Http() {}

    public static void responder(HttpExchange intercambio, int estado, String tipo, String texto) throws IOException {
        byte[] bytes = texto.getBytes(StandardCharsets.UTF_8);
        intercambio.getResponseHeaders().set("Content-Type", tipo + "; charset=utf-8");
        intercambio.sendResponseHeaders(estado, bytes.length == 0 ? -1 : bytes.length);
        try (OutputStream cuerpo = intercambio.getResponseBody()) {
            cuerpo.write(bytes);
        }
    }

    public static void redirigir(HttpExchange intercambio, String ruta) throws IOException {
        intercambio.getResponseHeaders().set("Location", ruta);
        intercambio.sendResponseHeaders(303, -1);
        intercambio.close();
    }

    public static String leerCuerpo(HttpExchange intercambio) throws IOException {
        try (InputStream cuerpo = intercambio.getRequestBody()) {
            return new String(cuerpo.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    /** Convierte "a=1&b=Mar%C3%ADa" (de la URL o de un formulario) en un mapa {a=1, b=María}. */
    public static Map<String, String> parametros(String texto) {
        Map<String, String> parametros = new HashMap<>();
        if (texto == null || texto.isEmpty()) {
            return parametros;
        }
        for (String par : texto.split("&")) {
            String[] partes = par.split("=", 2);
            String clave = URLDecoder.decode(partes[0], StandardCharsets.UTF_8);
            String valor = partes.length > 1 ? URLDecoder.decode(partes[1], StandardCharsets.UTF_8) : "";
            parametros.put(clave, valor);
        }
        return parametros;
    }

    /** Cambia los caracteres especiales de HTML para que un texto se muestre tal cual y nunca se ejecute. */
    public static String html(Object valor) {
        if (valor == null) {
            return "";
        }
        return valor.toString()
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }
}
```

Son los métodos de `Hola` más tres nuevos: `redirigir`, `leerCuerpo` y `html`. Los verás en acción enseguida.

## El servidor de páginas

```java title="app/src/main/java/com/tunombre/escuela/servidor/PaginasEscuela.java" en="m7/web"
package com.tunombre.escuela.servidor;

import static com.tunombre.escuela.servidor.Http.html;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import com.tunombre.escuela.datos.Alumno;
import com.tunombre.escuela.datos.AlumnoRepositorio;
import com.tunombre.escuela.datos.Conexiones;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.util.Map;
import java.util.concurrent.Executors;
import java.util.stream.Collectors;

public class PaginasEscuela {
    private final AlumnoRepositorio alumnos;

    PaginasEscuela(AlumnoRepositorio alumnos) {
        this.alumnos = alumnos;
    }

    public static void main(String[] args) throws IOException {
        PaginasEscuela paginas = new PaginasEscuela(new AlumnoRepositorio(Conexiones.crearPool()));

        HttpServer servidor = HttpServer.create(new InetSocketAddress("localhost", 8080), 0);
        servidor.createContext("/alumnos", paginas::alumnos);
        servidor.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        servidor.start();
        System.out.println("Abre http://localhost:8080/alumnos");
    }

    /** Todo lo que empieza con /alumnos llega aquí; se reparte según el método y la ruta. */
    void alumnos(HttpExchange intercambio) throws IOException {
        String metodo = intercambio.getRequestMethod();
        String ruta = intercambio.getRequestURI().getPath();

        if (metodo.equals("GET") && ruta.equals("/alumnos")) {
            lista(intercambio);
        } else if (metodo.equals("GET") && ruta.equals("/alumnos/nuevo")) {
            formulario(intercambio, 200, Map.of(), null);
        } else if (metodo.equals("POST") && ruta.equals("/alumnos")) {
            guardar(intercambio);
        } else {
            Http.responder(intercambio, 404, "text/html", pagina("No encontrado", "<p>No existe esa página.</p>"));
        }
    }

    private void lista(HttpExchange intercambio) throws IOException {
        String agregado = Http.parametros(intercambio.getRequestURI().getRawQuery()).get("agregado");
        String aviso = agregado == null ? "" : "<p class=\"aviso\">Se agregó al alumno " + html(agregado) + ".</p>\n";

        String filas = alumnos.listar().stream()
                .map(a -> "<tr><td>%s</td><td>%s</td><td>%d.º %s</td></tr>".formatted(
                        html(a.matricula()), html(a.nombreCompleto()), a.grado(), html(a.grupo())))
                .collect(Collectors.joining("\n"));

        Http.responder(intercambio, 200, "text/html", pagina("Alumnos", aviso + """
                <table>
                <tr><th>Matrícula</th><th>Nombre</th><th>Grupo</th></tr>
                %s
                </table>
                <p><a href="/alumnos/nuevo">Agregar alumno</a></p>""".formatted(filas)));
    }

    private void formulario(HttpExchange intercambio, int estado, Map<String, String> valores, String error)
            throws IOException {
        String mensaje = error == null ? "" : "<p class=\"error\">" + html(error) + "</p>\n";
        Http.responder(intercambio, estado, "text/html", pagina("Nuevo alumno", mensaje + """
                <form method="post" action="/alumnos">
                  <label>Matrícula <input name="matricula" value="%s" required></label>
                  <label>Nombre <input name="nombre" value="%s" required></label>
                  <label>Apellidos <input name="apellidos" value="%s" required></label>
                  <label>Grado <input name="grado" type="number" min="1" max="6" value="%s" required></label>
                  <label>Grupo <input name="grupo" maxlength="1" value="%s" required></label>
                  <button>Guardar</button>
                </form>""".formatted(
                html(valores.get("matricula")), html(valores.get("nombre")), html(valores.get("apellidos")),
                html(valores.get("grado")), html(valores.get("grupo")))));
    }

    private void guardar(HttpExchange intercambio) throws IOException {
        Map<String, String> datos = Http.parametros(Http.leerCuerpo(intercambio));
        try {
            String matricula = obligatorio(datos, "matricula").toUpperCase();
            int grado;
            try {
                grado = Integer.parseInt(obligatorio(datos, "grado"));
            } catch (NumberFormatException e) {
                throw new IllegalArgumentException("El grado debe ser un número");
            }
            Alumno nuevo = alumnos.agregar(matricula, obligatorio(datos, "nombre"), obligatorio(datos, "apellidos"),
                    grado, obligatorio(datos, "grupo").toUpperCase(), null);
            Http.redirigir(intercambio, "/alumnos?agregado=" + nuevo.matricula());
        } catch (IllegalArgumentException e) {
            formulario(intercambio, 400, datos, e.getMessage());
        }
    }

    private static String obligatorio(Map<String, String> datos, String campo) {
        String valor = datos.getOrDefault(campo, "").strip();
        if (valor.isEmpty()) {
            throw new IllegalArgumentException("Falta el dato «" + campo + "»");
        }
        return valor;
    }

    private static String pagina(String titulo, String contenido) {
        return """
                <!DOCTYPE html>
                <html lang="es">
                <head><meta charset="utf-8"><title>%s · Escuela</title></head>
                <body>
                <h1>%s</h1>
                %s
                </body>
                </html>
                """.formatted(html(titulo), html(titulo), contenido);
    }
}
```

Arráncalo con `./gradlew run -q -Pclase=servidor.PaginasEscuela` y abre `http://localhost:8080/alumnos` en el navegador. Verás la tabla de alumnos; el enlace "Agregar alumno" lleva al formulario.

### Repartir las rutas

Un solo contexto, `/alumnos`, recibe todas las rutas que empiezan así. El método `alumnos` las **reparte** según el método y la ruta exacta:

| Método y ruta | Qué hace |
| --- | --- |
| `GET /alumnos` | La lista |
| `GET /alumnos/nuevo` | El formulario vacío |
| `POST /alumnos` | Guarda lo que llegó del formulario |

Ese reparto se llama **enrutamiento** (*routing*). En Spring lo harás con anotaciones como `@GetMapping("/alumnos")` sobre cada método, pero la idea es esta misma.

### Armar el HTML

Cada página es un **bloque de texto** con `%s` que se llenan con `formatted`. `pagina(titulo, contenido)` pone el esqueleto común (`<!DOCTYPE html>`, `<head>`, el `<h1>`), y cada manejador solo arma su parte. Las filas de la tabla salen de un *stream* sobre los alumnos, unidas con `Collectors.joining`.

Funciona, pero escribir HTML dentro de cadenas de Java se vuelve incómodo pronto: sin colores en el editor, con comillas escapadas y mezclado con la lógica. Por eso existen los **motores de plantillas**, como **Thymeleaf**, que usarás con Spring: el HTML vive en su propio archivo `.html` y Java solo le pasa los datos.

## Cómo viaja un formulario

```html
<form method="post" action="/alumnos">
  <input name="matricula" value="">
  …
  <button>Guardar</button>
</form>
```

Al presionar **Guardar**, el navegador:

1. Junta cada campo como `nombre=valor`, usando el atributo **`name`** de cada `<input>`.
2. Los codifica como en una URL y los une con `&`: `matricula=A-008&nombre=Iv%C3%A1n&apellidos=Soto+Luna&grado=3&grupo=B`.
3. Manda un **`POST`** a la ruta de **`action`**, con ese texto como cuerpo y `Content-Type: application/x-www-form-urlencoded`.

Del lado del servidor, `guardar` lee el cuerpo con `Http.leerCuerpo` y lo separa con `Http.parametros`, el mismo método de los parámetros de la URL (es el mismo formato). Con `method="get"`, los datos irían en la URL en lugar del cuerpo; se usa para buscadores, nunca para guardar.

Puedes mandar exactamente lo mismo que el navegador con `curl -d`:

```consola
$ curl -i -d "matricula=a-008&nombre=Iv%C3%A1n&apellidos=Soto+Luna&grado=3&grupo=b" http://localhost:8080/alumnos
HTTP/1.1 303 See Other
Date: Thu, 10 Dec 2026 18:14:54 GMT
Content-length: 0
Location: /alumnos?agregado=A-008
$ curl -s -d "matricula=A-009&nombre=Leo&apellidos=R%C3%ADos&grado=cinco&grupo=B" http://localhost:8080/alumnos
<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>Nuevo alumno · Escuela</title></head>
<body>
<h1>Nuevo alumno</h1>
<p class="error">El grado debe ser un número</p>
<form method="post" action="/alumnos">
  <label>Matrícula <input name="matricula" value="A-009" required></label>
  <label>Nombre <input name="nombre" value="Leo" required></label>
  <label>Apellidos <input name="apellidos" value="Ríos" required></label>
  <label>Grado <input name="grado" type="number" min="1" max="6" value="cinco" required></label>
  <label>Grupo <input name="grupo" maxlength="1" value="B" required></label>
  <button>Guardar</button>
</form>
</body>
</html>
$ curl -s "http://localhost:8080/alumnos?agregado=A-008"
<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>Alumnos · Escuela</title></head>
<body>
<h1>Alumnos</h1>
<p class="aviso">Se agregó al alumno A-008.</p>
<table>
<tr><th>Matrícula</th><th>Nombre</th><th>Grupo</th></tr>
<tr><td>A-004</td><td>Beto Díaz Morales</td><td>3.º B</td></tr>
<tr><td>A-002</td><td>Luis Gómez Ruiz</td><td>3.º B</td></tr>
<tr><td>A-001</td><td>Ana Pérez López</td><td>3.º B</td></tr>
<tr><td>A-003</td><td>Sofía Ruiz Castro</td><td>3.º B</td></tr>
<tr><td>A-008</td><td>Iván Soto Luna</td><td>3.º B</td></tr>
<tr><td>A-007</td><td>Elena Cruz Rangel</td><td>4.º A</td></tr>
<tr><td>A-005</td><td>Caro Méndez Silva</td><td>4.º A</td></tr>
<tr><td>A-006</td><td>Diego Torres Vega</td><td>4.º A</td></tr>
</table>
<p><a href="/alumnos/nuevo">Agregar alumno</a></p>
</body>
</html>
```

## Validar y volver a mostrar

Si algo está mal (falta un dato, el grado no es número, la matrícula ya existe), `guardar` atrapa la `IllegalArgumentException` y vuelve a mostrar el **formulario** con:

- el mensaje de error,
- los valores que la persona ya había escrito (los `value="…"`), para que no tenga que capturar todo de nuevo,
- el estado **400**, porque la petición tenía datos inválidos.

Los atributos `required`, `type="number"`, `min` y `max` del HTML hacen que el **navegador** revise antes de enviar, y son cómodos para quien usa la página. Pero cualquiera puede saltárselos (con `curl`, como arriba, o desde las herramientas del navegador). La validación que cuenta es siempre la del **servidor**.

## POST, redirección, GET

Si todo sale bien, el servidor **no** responde con la página de la lista. Responde **`303 See Other`** con el encabezado `Location: /alumnos?agregado=A-008`, y el navegador, al recibirlo, hace solo un `GET` a esa dirección.

¿Por qué tanta vuelta? Porque si la respuesta al `POST` fuera la página, y la persona presiona **Recargar**, el navegador **repetiría el `POST`** y guardaría al alumno dos veces (los navegadores incluso avisan: "¿Reenviar el formulario?"). Con la redirección, la página que queda en pantalla es la de un `GET`, que se puede recargar sin peligro. Este patrón se llama **POST/redirección/GET** (PRG), y Spring lo usa con `return "redirect:/alumnos"`.

El `?agregado=A-008` le dice a la lista qué aviso mostrar. (Spring tiene una forma más elegante, los *flash attributes*, que viajan una sola vez sin aparecer en la URL.)

## La inyección de HTML

¿Qué pasa si alguien escribe esto como nombre: `<script>alert(1)</script>`? Si lo pegaras tal cual en la página, el navegador de **cualquiera** que abra la lista ejecutaría ese código. Un atacante podría robar la sesión de otros usuarios, cambiar la página o mandar datos a su servidor. Es la **inyección de HTML** o **XSS** (*cross-site scripting*), la hermana de la inyección de SQL.

La defensa es **escapar** todo dato antes de ponerlo en el HTML: `Http.html` cambia `<` por `&lt;`, `>` por `&gt;`, `&` por `&amp;` y las comillas por sus códigos. El navegador **muestra** esos caracteres en lugar de interpretarlos:

```consola
$ curl -s -o /dev/null -w "%{http_code}\n" --data-urlencode "matricula=A-010" --data-urlencode "nombre=<script>alert(1)</script>" -d "apellidos=X&grado=3&grupo=B" http://localhost:8080/alumnos
303
$ curl -s http://localhost:8080/alumnos | grep A-010
<tr><td>A-010</td><td>&lt;script&gt;alert(1)&lt;/script&gt; X</td><td>3.º B</td></tr>
```

En pantalla se lee `<script>alert(1)</script> X`, como texto, y no se ejecuta nada. Por eso en `PaginasEscuela` **cada** dato pasa por `html(…)`: los de la base de datos, los del formulario y hasta el título. La regla es la misma que con SQL: todo lo que viene de fuera se escapa (o se manda como parámetro), sin excepciones. Thymeleaf escapa solo, que es una de las razones para usarlo.

> [!resumen] En resumen
>
> Un servidor de páginas arma el HTML con los datos y lo manda con `text/html`. Un contexto puede repartir varias rutas según método y ruta (enrutamiento). Un `<form method="post">` manda sus campos (por su `name`) codificados como `application/x-www-form-urlencoded`; el servidor los lee del cuerpo. Se valida en el servidor y, si hay errores, se vuelve a mostrar el formulario con los valores y un 400. Si todo sale bien, se responde `303` con `Location` (POST/redirección/GET). Todo dato que se muestra se escapa para evitar XSS.

> [!ejercicio] Practica
>
> 1. Agrega una columna "Fecha de nacimiento" a la tabla y un campo `<input type="date" name="fechaNacimiento">` al formulario (opcional). Convierte el texto con `LocalDate.parse`.
> 2. Agrega un buscador: un `<form method="get" action="/alumnos">` con un campo `q`, y que la lista muestre solo los alumnos cuyo nombre contenga ese texto.
> 3. Agrega un botón "Dar de baja" en cada fila: un pequeño `<form method="post" action="/alumnos/A-001/baja">` que borre al alumno y redirija a la lista.
> 4. Quita el `html(…)` del nombre en la lista, agrega un alumno llamado `<b>Negritas</b>` y mira la página en el navegador. Vuelve a ponerlo.

---
titulo: "Datos de la API: HttpClient, Jackson y una tabla paginada"
resumen: "La app deja los datos de ejemplo y lee a los alumnos de `escuela-api`: el `HttpClient` del JDK, Jackson 3 con records (y el `opens` que el módulo necesita), `TypeReference` para los genéricos, Problem Details convertidos en una excepción, y búsqueda, filtro por grado, páginas y orden hechos por el servidor."
minutos: 45
orden: 4
---

Hasta ahora la tabla mostraba alumnos inventados. En esta lección los pide a `escuela-api`, la API que construiste en el módulo 10, y aprovecha todo lo que ya sabe hacer: buscar por texto, filtrar por grado, entregar los resultados **por páginas** y ordenarlos. La tabla solo muestra la página que llegó.

![La lista con los 12 alumnos de la API, en la página 1 de 2](/cursos/java/escritorio-con-javafx/l04-lista.webp "Los alumnos llegan de escuela-api: diez por página, ordenados por apellidos")

> [!nota] Antes de empezar
> `escuela-api` debe estar corriendo con el perfil `dev` en `http://localhost:8080`: `./gradlew -q bootRun --args='--spring.profiles.active=dev'` en su carpeta.

## Lo que contesta la API

Así se ve una página de alumnos, pedida con `curl` como en el módulo 10:

```consola
$ TOKEN=$(curl -s -X POST http://localhost:8080/api/token -H 'Content-Type: application/json' -d '{"correo":"direccion@escuela.local","contrasena":"admin123"}' | jq -r .token)
$ curl -s 'http://localhost:8080/api/alumnos?tamano=2&orden=apellidos,asc' -H "Authorization: Bearer $TOKEN" | jq .
{
  "content": [
    {
      "id": 10,
      "matricula": "A-010",
      "nombre": "Joaquín",
      "apellidos": "Castillo Mora",
      "fechaNacimiento": "2019-04-27",
      "grado": 2,
      "grupo": "A",
      "foto": null
    },
    {
      "id": 5,
      "matricula": "A-005",
      "nombre": "Elena",
      "apellidos": "Cruz Ortiz",
      "fechaNacimiento": "2020-05-18",
      "grado": 1,
      "grupo": "B",
      "foto": null
    }
  ],
  "page": {
    "size": 2,
    "number": 0,
    "totalElements": 12,
    "totalPages": 6
  }
}
```

Dos partes: `content`, los alumnos de esta página, y `page`, los datos para paginar (cuántos hay en total y cuántas páginas son). La app va a leer exactamente eso.

## Las dependencias

```kotlin title="build.gradle.kts" en="escuela-escritorio@l04" fragmento
// JSON: el mismo Jackson 3 que usa escuela-api
implementation("tools.jackson.core:jackson-databind:3.3.1")
```

El cliente HTTP ya viene en el JDK (`java.net.http`, el mismo del módulo de la web). Jackson es el mismo que usa Spring Boot 4 en el servidor, la versión 3, con paquetes `tools.jackson`.

```java title="src/main/java/module-info.java" en="escuela-escritorio@l04" fragmento
    // El cliente HTTP del JDK y Jackson para hablar con escuela-api
    requires java.net.http;
    requires tools.jackson.databind;

    // JavaFX crea la aplicación por reflexión: necesita ver el paquete donde está la clase que extiende Application
    exports com.tunombre.escritorio;
    // Jackson crea los records de la API por reflexión: se le abre el paquete solo a él
    opens com.tunombre.escritorio.api to tools.jackson.databind;
    opens com.tunombre.escritorio.modelo to tools.jackson.databind;
}
```

**`opens … to tools.jackson.databind`** es nuevo. Jackson crea los records leyendo sus constructores por **reflexión**, y un módulo no deja que nadie mire adentro de sus paquetes sin permiso. `exports` daría acceso a las clases públicas a todo el mundo; `opens … to` da acceso por reflexión **solo a Jackson**. Sin esa línea, la primera petición falla con `InaccessibleObjectException`.

## Los records de la API

```java title="src/main/java/com/tunombre/escritorio/api/Pagina.java" en="escuela-escritorio@l04"
package com.tunombre.escritorio.api;

import java.util.List;

/** Una página de resultados, como la manda escuela-api: los elementos y los datos de la página. */
public record Pagina<T>(List<T> content, Info page) {

    public record Info(int size, int number, long totalElements, int totalPages) {}

    public boolean hayAnterior() {
        return page.number() > 0;
    }

    public boolean haySiguiente() {
        return page.number() + 1 < page.totalPages();
    }
}
```

```java title="src/main/java/com/tunombre/escritorio/modelo/Alumno.java" en="escuela-escritorio@l04"
package com.tunombre.escritorio.modelo;

import java.time.LocalDate;

/** Un alumno, con los mismos campos que devuelve escuela-api. */
public record Alumno(Long id, String matricula, String nombre, String apellidos, LocalDate fechaNacimiento,
                     int grado, String grupo, String foto) {

    public String nombreCompleto() {
        return nombre + " " + apellidos;
    }

    /** «1° A» */
    public String gradoYGrupo() {
        return grado + "° " + grupo;
    }

    /** Las iniciales para el círculo de la lista: «AL» por Ana López. */
    public String iniciales() {
        return (nombre.substring(0, 1) + apellidos.substring(0, 1)).toUpperCase();
    }
}
```

Los nombres de los componentes son los del JSON (`content`, `page`, `totalElements`, `fechaNacimiento`), así que Jackson los llena sin anotaciones. La fecha llega como `"2020-03-14"` y Jackson 3 la convierte en `LocalDate` sin configurar nada.

`Pagina<T>` es **genérica**: sirve para páginas de alumnos y de cualquier otra cosa. Eso tiene un precio que se ve en el cliente.

## La consulta

```java title="src/main/java/com/tunombre/escritorio/api/ConsultaDeAlumnos.java" en="escuela-escritorio@l04"
package com.tunombre.escritorio.api;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Qué alumnos pedir: el texto a buscar, el grado, la página (desde 0) y el orden («apellidos,asc»). Los nombres de
 * los parámetros son los de escuela-api (texto, grado, pagina, tamano, orden).
 */
public record ConsultaDeAlumnos(String texto, Integer grado, int pagina, String orden) {

    public static final int TAMANO = 10;

    public static ConsultaDeAlumnos inicial() {
        return new ConsultaDeAlumnos("", null, 0, "apellidos,asc");
    }

    public ConsultaDeAlumnos conTexto(String nuevo) {
        return new ConsultaDeAlumnos(nuevo, grado, 0, orden);
    }

    public ConsultaDeAlumnos conGrado(Integer nuevo) {
        return new ConsultaDeAlumnos(texto, nuevo, 0, orden);
    }

    public ConsultaDeAlumnos conPagina(int nueva) {
        return new ConsultaDeAlumnos(texto, grado, nueva, orden);
    }

    public ConsultaDeAlumnos conOrden(String nuevo) {
        return new ConsultaDeAlumnos(texto, grado, 0, nuevo);
    }

    /** «?texto=ana&pagina=0&tamano=10&orden=apellidos,asc», con cada valor codificado para la URL. */
    String parametros() {
        List<String> partes = new ArrayList<>();
        if (texto != null && !texto.isBlank()) {
            partes.add("texto=" + URLEncoder.encode(texto.strip(), StandardCharsets.UTF_8));
        }
        if (grado != null) {
            partes.add("grado=" + grado);
        }
        partes.add("pagina=" + pagina);
        partes.add("tamano=" + TAMANO);
        partes.add("orden=" + URLEncoder.encode(orden, StandardCharsets.UTF_8));
        return "?" + String.join("&", partes);
    }
}
```

Un record **inmutable** con todo lo que define qué alumnos se ven. Cada cambio devuelve una consulta nueva (`conTexto`, `conGrado`…), y casi todos regresan a la página 0: si buscas otra cosa, no tiene sentido seguir en la página 3. `URLEncoder` codifica lo que escribió la persona: «Martínez» viaja como `Mart%C3%ADnez`.

## El cliente

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l04"
package com.tunombre.escritorio.api;

import com.tunombre.escritorio.modelo.Alumno;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Todo lo que la app le pide a escuela-api, con el HttpClient del JDK y Jackson. Las pantallas no saben de URLs ni
 * de JSON: piden alumnos y reciben records.
 */
public class ClienteApi {

    private final URI base;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    // Lector tolerante: si la API agrega un campo nuevo, la app no se rompe por no conocerlo
    private final JsonMapper json = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .build();
    private volatile String token;

    public ClienteApi(URI base) {
        this.base = base;
    }

    /** La dirección de la API, de la variable de entorno ESCUELA_API (por omisión, la de desarrollo). */
    public static ClienteApi desdeElEntorno() {
        return new ClienteApi(URI.create(System.getenv().getOrDefault("ESCUELA_API", "http://localhost:8080")));
    }

    record Credenciales(String correo, String contrasena) {}

    record Token(String token) {}

    /** POST /api/token: si la contraseña es correcta, la API devuelve un token que va en cada petición. */
    public void iniciarSesion(String correo, String contrasena) {
        Token respuesta = enviar(HttpRequest.newBuilder(base.resolve("/api/token"))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofByteArray(json.writeValueAsBytes(new Credenciales(correo, contrasena)))),
                new TypeReference<>() { }, false);
        token = respuesta.token();
    }

    /** GET /api/alumnos con los filtros, la página y el orden de la consulta. */
    public Pagina<Alumno> alumnos(ConsultaDeAlumnos consulta) {
        return enviar(HttpRequest.newBuilder(base.resolve("/api/alumnos" + consulta.parametros())).GET(),
                new TypeReference<>() { }, true);
    }

    /**
     * Manda la petición y convierte la respuesta. TypeReference le dice a Jackson el tipo completo, con genéricos
     * (Pagina<Alumno>): en tiempo de ejecución Java ya no lo sabe.
     */
    private <T> T enviar(HttpRequest.Builder peticion, TypeReference<T> tipo, boolean conToken) {
        peticion.header("Accept", "application/json").timeout(Duration.ofSeconds(10));
        if (conToken) {
            peticion.header("Authorization", "Bearer " + token);
        }
        HttpResponse<byte[]> respuesta;
        try {
            respuesta = http.send(peticion.build(), HttpResponse.BodyHandlers.ofByteArray());
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo conectar con la escuela (" + base + ")", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Se canceló la petición", e);
        }
        if (respuesta.statusCode() >= 400) {
            throw error(respuesta);
        }
        return json.readValue(respuesta.body(), tipo);
    }

    record Problema(String title, String detail, Map<String, String> errores) {}

    private ApiException error(HttpResponse<byte[]> respuesta) {
        try {
            Problema problema = json.readValue(respuesta.body(), Problema.class);
            String mensaje = problema.detail() != null ? problema.detail() : problema.title();
            return new ApiException(respuesta.statusCode(), mensaje, problema.errores());
        } catch (RuntimeException e) {
            // No era un Problem Details (un proxy, un error del servidor sin cuerpo…)
            return new ApiException(respuesta.statusCode(), "La escuela respondió " + respuesta.statusCode(), null);
        }
    }
}
```

- Un solo **`HttpClient`** para toda la app, con tiempo máximo para conectar. Reusa conexiones entre peticiones.
- **`FAIL_ON_UNKNOWN_PROPERTIES` desactivado**: si mañana la API agrega un campo, la app no se rompe por no conocerlo. Es lo correcto en un cliente: la API puede crecer sin avisarte.
- **`TypeReference<>() { }`**: Java borra los genéricos al compilar (*type erasure*), así que en tiempo de ejecución `Pagina<Alumno>` es solo `Pagina`. La clase anónima `TypeReference<Pagina<Alumno>>` conserva el tipo completo para que Jackson sepa que `content` es una lista **de alumnos**. El `<>` vacío funciona porque Java deduce el tipo de lo que devuelve el método.
- **Errores**: si la API responde 400 o más, el cuerpo es un **Problem Details** (lo hiciste en el módulo 10) y se convierte en `ApiException`, con el estado, el detalle y los errores por campo. Si no se pudo ni conectar, `UncheckedIOException` con un mensaje claro.

```java title="src/main/java/com/tunombre/escritorio/api/ApiException.java" en="escuela-escritorio@l04"
package com.tunombre.escritorio.api;

import java.util.Map;

/**
 * La API contestó con un error. escuela-api manda Problem Details (RFC 9457): un título, un detalle y, si los datos
 * no pasaron la validación, el error de cada campo.
 */
public class ApiException extends RuntimeException {

    private final int estado;
    private final Map<String, String> errores;

    public ApiException(int estado, String mensaje, Map<String, String> errores) {
        super(mensaje);
        this.estado = estado;
        this.errores = errores == null ? Map.of() : Map.copyOf(errores);
    }

    public int estado() {
        return estado;
    }

    /** El error de cada campo (matricula → «debe tener la forma A-000»), o vacío. */
    public Map<String, String> errores() {
        return errores;
    }
}
```

## Iniciar sesión, por ahora

```java title="src/main/java/com/tunombre/escritorio/EscuelaEscritorio.java" en="escuela-escritorio@l04" fragmento
public void start(Stage stage) {
    Tema.aplicar(Tema.guardado());
    ClienteApi api = ClienteApi.desdeElEntorno();
    // Por ahora, el correo y la contraseña llegan de variables de entorno; la pantalla de inicio de sesión
    // llega en la lección 6
    api.iniciarSesion(System.getenv("ESCUELA_CORREO"), System.getenv("ESCUELA_CONTRASENA"));
    Scene escena = new Scene(new Ventana(api), 1100, 700);
    // Nuestros estilos van DESPUÉS del tema: así pueden ajustar lo que haga falta
    escena.getStylesheets().add(Ventana.class.getResource("estilos.css").toExternalForm());
    stage.setTitle("Escuela de escritorio");
    stage.setMinWidth(860);
    stage.setMinHeight(560);
    stage.setScene(escena);
    stage.show();
}
```

La API pide un token en cada petición. Mientras llega la pantalla de inicio de sesión (lección 6), el correo y la contraseña vienen de variables de entorno:

```consola
$ ESCUELA_CORREO=direccion@escuela.local ESCUELA_CONTRASENA=admin123 ./gradlew -q run
```

## La tabla, del servidor

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l04" fragmento
private void cargar(ConsultaDeAlumnos nueva) {
    try {
        pagina = api.alumnos(nueva);
        consulta = nueva;
        tabla.getItems().setAll(pagina.content());
        mostrarPagina();
    } catch (RuntimeException e) {
        tabla.getItems().clear();
        tabla.setPlaceholder(new Label(e.getMessage()));
    }
}
```

Cada cambio de la barra (buscar con Enter, elegir un grado) o de la paginación crea una consulta nueva y llama a `cargar`. La respuesta reemplaza las filas con `setAll`.

> [!aviso] Esta versión congela la ventana
> `cargar` llama a la API **en el hilo de la interfaz**. Mientras espera la respuesta, la ventana no se repinta ni responde a clics. Con la API en tu misma computadora tarda unos milisegundos y no se nota; con una red lenta o un servidor ocupado, la app se queda «colgada». Es el problema de la siguiente lección.

### Ordenar en el servidor

Un `TableView` ordena solo al hacer clic en un encabezado, pero ordena **lo que tiene**: diez alumnos de una página. Eso está mal: el orden debe ser de todos los alumnos, y eso solo lo sabe la API. La **política de orden** (`sortPolicy`) es la función que la tabla llama para ordenar; la nuestra no ordena nada, le pide a la API la primera página en ese orden:

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l04" fragmento
// El campo por el que ordena la API al hacer clic en cada encabezado
alumno.setUserData("apellidos");
grupo.setUserData("grado");
nacimiento.setUserData("fechaNacimiento");
tabla.getColumns().setAll(java.util.List.of(alumno, grupo, nacimiento));
// La tabla no ordena lo que tiene (sería solo esta página): le pide a la API la primera página en ese orden
tabla.setSortPolicy(t -> {
    if (!t.getSortOrder().isEmpty()) {
        TableColumn<Alumno, ?> columna = t.getSortOrder().getFirst();
        String orden = columna.getUserData() + "," + (columna.getSortType() == TableColumn.SortType.ASCENDING ? "asc" : "desc");
        // La tabla también llama aquí cuando cambian sus filas: solo se pide algo si el orden es otro
        if (!orden.equals(consulta.orden())) {
            cargar(consulta.conOrden(orden));
        }
    }
    return true;
});
```

Cada columna guarda en su `userData` el nombre del campo para la API (`apellidos`, `grado`, `fechaNacimiento`). La tabla también llama a la política cuando cambian sus filas; por eso solo se pide algo si el orden es otro, o se entraría en un ciclo: cargar → cambian las filas → ordenar → cargar…

> [!resumen] En resumen
>
> El `HttpClient` del JDK pide los datos y **Jackson 3** convierte el JSON en records cuyos componentes se llaman como los campos. El módulo debe **abrir** (`opens … to tools.jackson.databind`) los paquetes que Jackson llena por reflexión. **`TypeReference`** conserva los genéricos que Java borra al compilar. Ignorar los campos desconocidos deja que la API crezca sin romper la app, y los **Problem Details** se vuelven una excepción con el detalle y los errores por campo. Buscar, filtrar, paginar y **ordenar** los hace el servidor: la tabla solo muestra la página que llegó, y su `sortPolicy` pide el orden a la API.

> [!ejercicio] Retos
>
> 1. Agrega un filtro por grupo (A, B, C) junto al de grado. La API ya acepta el parámetro `grupo`.
> 2. Muestra «Mostrando 11–12 de 12» en lugar de «Página 2 de 2», con los datos de `page`.
> 3. Con la app abierta, apaga `escuela-api` y cambia de página: ¿qué mensaje sale? Luego vuelve a arrancarla y, en lugar de apagarla, **pausa** su proceso con `kill -STOP <pid>` (y `kill -CONT <pid>` para seguir). ¿Qué le pasa a la ventana mientras tanto, cuánto dura y de qué línea de `ClienteApi` sale ese tiempo?

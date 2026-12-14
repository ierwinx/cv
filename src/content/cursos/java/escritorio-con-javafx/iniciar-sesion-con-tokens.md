---
titulo: "Iniciar sesión con tokens"
resumen: "La pantalla de inicio de sesión, contra `POST /api/token`: el token de acceso y el de renovación, leer quién entró del JWT, renovar el token vencido sin que se note (y una sola vez aunque fallen ocho peticiones a la vez), volver a pedir la contraseña si la sesión terminó, cerrar sesión revocando el token y dónde guardar (y dónde no) cada cosa."
minutos: 50
orden: 6
---

Hasta ahora, el correo y la contraseña llegaban en variables de entorno. Una app de verdad los pide en una pantalla, y después tiene que manejar lo que la API devuelve: un **token de acceso** que vence en 15 minutos y uno de **renovación** que dura 30 días. En el módulo 10 hiciste esa API; ahora la usas desde el otro lado.

![La pantalla de inicio de sesión: una tarjeta al centro con el correo, la contraseña y el botón](/cursos/java/escritorio-con-javafx/l06-inicio.webp "La pantalla de inicio de sesión, en una tarjeta sobre el fondo del tema")

## Los dos tokens, desde el cliente

`POST /api/token` con el correo y la contraseña devuelve:

| Campo | Qué es | Dura | Se manda |
| --- | --- | --- | --- |
| `token` | El token de **acceso** (un JWT) | 15 minutos | En **cada** petición: `Authorization: Bearer …` |
| `renovacion` | El token de **renovación** | 30 días, **un solo uso** | Solo a `POST /api/token/renovar` |

Para la app, eso significa tres cosas:

1. Guardar los dos al iniciar sesión.
2. Cuando una petición recibe **401**, el de acceso venció: pedir uno nuevo con el de renovación y **repetir la petición**, sin que la persona se entere.
3. Si la renovación también falla, la sesión terminó: volver a pedir la contraseña.

## El cliente con sesión

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
// El token de acceso (dura 15 minutos) y el de renovación (30 días, de un solo uso). Solo en memoria
private volatile Tokens tokens;
private volatile Runnable alVencer = () -> { };
```

Los tokens viven **solo en memoria**, en un campo `volatile` porque los leen y escriben hilos distintos (las peticiones corren en hilos virtuales).

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
/**
 * POST /api/token: si la contraseña es correcta, la API devuelve un token de acceso (va en cada petición) y uno
 * de renovación (para pedir otro de acceso cuando ese venza, sin volver a escribir la contraseña).
 */
public Usuario iniciarSesion(String correo, String contrasena) {
    RespuestaToken respuesta = enviar(post("/api/token", new Credenciales(correo, contrasena)),
            new TypeReference<>() { }, false);
    tokens = new Tokens(respuesta.token(), respuesta.renovacion());
    return usuarioDe(respuesta.token());
}
```

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
/**
 * Un JWT son tres partes en Base64 separadas por puntos: encabezado, datos y firma. Los datos se pueden LEER sin
 * la clave (no son secretos); lo que la clave impide es CAMBIARLOS. La app los lee solo para mostrar quién entró:
 * quien decide qué puede hacer cada rol es la API.
 */
private Usuario usuarioDe(String jwt) {
    byte[] datos = Base64.getUrlDecoder().decode(jwt.split("\\.")[1]);
    DatosDelToken token = json.readValue(datos, DatosDelToken.class);
    return new Usuario(token.sub(), token.rol());
}
```

Un JWT son tres partes en Base64 separadas por puntos. La del medio son los **datos** (*claims*): quién es (`sub`, el correo) y su `rol`. Se pueden leer sin la clave; lo que la clave impide es **cambiarlos** sin que la firma deje de coincidir. La app los lee solo para mostrar quién entró: quien decide qué puede hacer cada rol sigue siendo la API.

### Renovar sin que se note

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
private <T> T enviar(HttpRequest.Builder peticion, TypeReference<T> tipo, boolean conToken) {
    peticion.header("Accept", "application/json").timeout(Duration.ofSeconds(10));
    HttpResponse<byte[]> respuesta = conToken ? conSesion(peticion) : llamar(peticion);
    if (respuesta.statusCode() >= 400) {
        throw error(respuesta);
    }
    return json.readValue(respuesta.body(), tipo);
}
```

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
private HttpResponse<byte[]> conSesion(HttpRequest.Builder peticion) {
    Tokens usados = tokens;
    if (usados == null) {
        throw new SesionVencidaException();
    }
    // copy(): cada intento lleva su propio encabezado Authorization
    HttpResponse<byte[]> respuesta = llamar(peticion.copy().setHeader("Authorization", "Bearer " + usados.acceso()));
    if (respuesta.statusCode() != 401) {
        return respuesta;
    }
    Tokens nuevos = renovar(usados);
    return llamar(peticion.copy().setHeader("Authorization", "Bearer " + nuevos.acceso()));
}
```

Todas las peticiones con token pasan por `conSesion`: si la respuesta es 401, renueva y repite **una vez**. Las pantallas no saben que existe la renovación. `peticion.copy()` hace una copia del *builder* para que cada intento lleve su propio encabezado `Authorization`.

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
/**
 * synchronized: si varias peticiones reciben 401 al mismo tiempo, solo la primera renueva y las demás esperan y
 * usan los tokens nuevos. Es obligatorio: el token de renovación sirve una vez, y si la API lo ve usado dos veces
 * cree que lo robaron y cierra la sesión. (Desde Java 24, synchronized ya no bloquea el hilo del sistema que
 * presta servicio a un hilo virtual.)
 */
private synchronized Tokens renovar(Tokens vencidos) {
    Tokens actuales = tokens;
    if (actuales == null) {
        throw new SesionVencidaException();
    }
    if (actuales != vencidos) {
        // Otro hilo ya renovó mientras este esperaba su turno
        return actuales;
    }
    HttpResponse<byte[]> respuesta = llamar(post("/api/token/renovar", new Renovacion(actuales.renovacion()))
            .header("Accept", "application/json"));
    if (respuesta.statusCode() == 401) {
        tokens = null;
        alVencer.run();
        throw new SesionVencidaException();
    }
    if (respuesta.statusCode() >= 400) {
        throw error(respuesta);
    }
    RespuestaToken nuevos = json.readValue(respuesta.body(), RespuestaToken.class);
    tokens = new Tokens(nuevos.token(), nuevos.renovacion());
    System.out.println("Token renovado en " + Thread.currentThread().getName());
    return tokens;
}
```

Aquí está lo delicado. La pantalla de gráficas (lección 8) lanza muchas peticiones a la vez; si el token venció, **todas** reciben 401 casi al mismo tiempo. Si cada una renovara por su cuenta, la segunda usaría el mismo token de renovación que la primera ya gastó, y la API (con razón) pensaría que alguien lo robó: **cierra la sesión entera**. Por eso:

- `renovar` es **`synchronized`**: solo un hilo a la vez.
- Cada hilo dice qué tokens tenía cuando recibió el 401 (`vencidos`). Si al entrar ya hay otros, es que otro hilo renovó mientras este esperaba su turno: usa esos y no renueva.

Desde Java 24, `synchronized` ya no «amarra» el hilo virtual a un hilo del sistema mientras espera (JEP 491), así que es seguro usarlo con hilos virtuales.

Si la renovación responde 401, la sesión terminó: se borran los tokens, se avisa (`alVencer`) y se lanza `SesionVencidaException`.

### Cerrar sesión

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
/** POST /api/token/revocar: el token de renovación deja de servir en el servidor. Si no hay red, no importa. */
public void cerrarSesion() {
    Tokens actuales = tokens;
    tokens = null;
    if (actuales != null) {
        try {
            llamar(post("/api/token/revocar", new Renovacion(actuales.renovacion())));
        } catch (RuntimeException e) {
            // Sin conexión: el token de renovación vencerá solo
        }
    }
}
```

Revocar hace que el token de renovación deje de servir **en el servidor**. El de acceso sigue valiendo hasta que venza (por eso dura poco), pero la app ya lo olvidó.

## La pantalla de inicio de sesión

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaDeInicio.java" en="escuela-escritorio@l06" fragmento
public PantallaDeInicio(ClienteApi api, String aviso, Consumer<Usuario> alEntrar) {
    this.api = api;
    this.alEntrar = alEntrar;
    getStyleClass().add("inicio");

    StackPane icono = new StackPane(new FontIcon(Feather.BOOK_OPEN));
    icono.getStyleClass().addAll("marca-icono", "grande");
    Label titulo = new Label("Bienvenido");
    titulo.getStyleClass().add("titulo");
    Label subtitulo = new Label("Inicia sesión con tu cuenta de la escuela");
    subtitulo.getStyleClass().add("subtitulo");

    // Un Message de AtlantaFX: un aviso con ícono y color. Solo ocupa lugar cuando se ve (managed = visible)
    mensaje.managedProperty().bind(mensaje.visibleProperty());
    mensaje.setVisible(false);
    if (aviso != null) {
        avisar(Styles.WARNING, Feather.CLOCK, "Tu sesión terminó", aviso);
    }

    String guardado = PREFERENCIAS.get("correo", "");
    correo.setText(guardado);
    correo.setPromptText("nombre@escuela.local");
    recordar.setSelected(!guardado.isEmpty());
    contrasena.setPromptText("Tu contraseña");
    contrasena.setRight(ojo());

    Button entrar = new Button();
    entrar.textProperty().bind(Bindings.when(entrando).then("Entrando…").otherwise("Iniciar sesión"));
    ProgressIndicator girando = new ProgressIndicator();
    girando.getStyleClass().add("girando");
    girando.visibleProperty().bind(entrando);
    girando.managedProperty().bind(entrando);
    entrar.setGraphic(girando);
    entrar.getStyleClass().addAll(Styles.ACCENT, Styles.LARGE);
    entrar.setMaxWidth(Double.MAX_VALUE);
    // El botón por omisión: Enter en cualquier campo lo presiona
    entrar.setDefaultButton(true);
    entrar.disableProperty().bind(entrando
            .or(correo.textProperty().isEmpty())
            .or(contrasena.passwordProperty().isEmpty()));
    entrar.setOnAction(e -> entrar());
    correo.disableProperty().bind(entrando);
    contrasena.disableProperty().bind(entrando);

    Label servidor = new Label(api.base().toString(), new FontIcon(Feather.SERVER));
    servidor.getStyleClass().addAll("secundario", "servidor");

    VBox tarjeta = new VBox(
            icono, new VBox(4, titulo, subtitulo), mensaje,
            campo("Correo", correo), campo("Contraseña", contrasena),
            recordar, entrar, servidor);
    tarjeta.getStyleClass().addAll("tarjeta", "tarjeta-inicio");
    tarjeta.setMaxSize(400, VBox.USE_PREF_SIZE);
    getChildren().add(tarjeta);
}
```

Todo lo que cambia mientras se inicia sesión sale de **una** propiedad, `entrando`:

- El texto del botón: «Iniciar sesión» o «Entrando…» (`Bindings.when`).
- El indicador que gira dentro del botón: visible y *managed* solo mientras entra.
- El botón está desactivado si está entrando **o** falta el correo **o** falta la contraseña.
- Los campos se desactivan mientras entra.

`setDefaultButton(true)` hace que Enter en cualquier campo presione el botón. `PasswordTextField` de AtlantaFX es un campo de contraseña que puede mostrarla: el ojo de la derecha la revela mientras lo mantienes presionado.

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaDeInicio.java" en="escuela-escritorio@l06" fragmento
private void entrar() {
    String elCorreo = correo.getText().strip();
    String laContrasena = contrasena.getPassword();
    entrando.set(true);
    mensaje.setVisible(false);
    EnFondo.ejecutar(() -> api.iniciarSesion(elCorreo, laContrasena), usuario -> {
        if (recordar.isSelected()) {
            PREFERENCIAS.put("correo", elCorreo);
        } else {
            PREFERENCIAS.remove("correo");
        }
        alEntrar.accept(usuario);
    }, error -> {
        entrando.set(false);
        contrasena.clear();
        avisar(Styles.DANGER, Feather.ALERT_CIRCLE, "No se pudo iniciar sesión", explicar(error));
        contrasena.requestFocus();
    });
}
```

La petición corre en segundo plano con una pequeña ayuda para los trabajos de una sola vez:

```java title="src/main/java/com/tunombre/escritorio/tareas/EnFondo.java" en="escuela-escritorio@l06"
package com.tunombre.escritorio.tareas;

import java.util.concurrent.Callable;
import java.util.function.Consumer;
import javafx.concurrent.Task;

/**
 * Un trabajo de una sola vez en segundo plano (iniciar sesión, guardar…) y qué hacer al terminar. call() corre en
 * un hilo virtual; alTerminar y alFallar, de vuelta en el hilo de la interfaz.
 */
public final class EnFondo {

    private EnFondo() {
    }

    public static <T> Task<T> ejecutar(Callable<T> trabajo, Consumer<T> alTerminar, Consumer<Throwable> alFallar) {
        Task<T> tarea = new Task<>() {
            @Override
            protected T call() throws Exception {
                return trabajo.call();
            }
        };
        tarea.setOnSucceeded(evento -> alTerminar.accept(tarea.getValue()));
        tarea.setOnFailed(evento -> alFallar.accept(tarea.getException()));
        Hilos.FONDO.execute(tarea);
        return tarea;
    }
}
```

Si falla, la contraseña se borra (nunca se deja escrita una contraseña rechazada) y se explica qué pasó:

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaDeInicio.java" en="escuela-escritorio@l06" fragmento
private static String explicar(Throwable error) {
    return switch (error) {
        case ApiException e when e.estado() == 401 -> "El correo o la contraseña no son correctos.";
        // 429: demasiados intentos (escuela-api permite 5 por minuto); su mensaje dice cuánto esperar
        case ApiException e -> e.getMessage();
        case UncheckedIOException e -> "No se pudo conectar con la escuela. Revisa que la API esté en marcha.";
        default -> "Ocurrió un error inesperado: " + error.getMessage();
    };
}
```

Un `switch` con **patrones** sobre el tipo de la excepción y una condición (`when`): 401 es contraseña incorrecta, 429 es «demasiados intentos» (la API permite 5 por minuto, y su mensaje dice cuánto esperar), y sin conexión se dice que la API no está en marcha.

![El aviso «No se pudo iniciar sesión» en rojo, con la contraseña borrada](/cursos/java/escritorio-con-javafx/l06-error.webp "Con la contraseña equivocada: un aviso de AtlantaFX (Message) y el campo vacío otra vez")

## Cambiar de pantalla sin abrir otra ventana

```java title="src/main/java/com/tunombre/escritorio/EscuelaEscritorio.java" en="escuela-escritorio@l06"
package com.tunombre.escritorio;

import com.tunombre.escritorio.api.ClienteApi;
import com.tunombre.escritorio.modelo.Usuario;
import com.tunombre.escritorio.tareas.Hilos;
import com.tunombre.escritorio.vista.PantallaDeInicio;
import com.tunombre.escritorio.vista.Tema;
import com.tunombre.escritorio.vista.Ventana;
import javafx.application.Application;
import javafx.application.Platform;
import javafx.scene.Scene;
import javafx.stage.Stage;

/**
 * La aplicación: primero pide la contraseña y luego abre la ventana principal. Las dos viven en la misma Scene:
 * para pasar de una a otra se cambia su nodo raíz (setRoot), sin abrir otra ventana.
 */
public class EscuelaEscritorio extends Application {

    private final ClienteApi api = ClienteApi.desdeElEntorno();
    private Scene escena;

    @Override
    public void start(Stage stage) {
        Tema.aplicar(Tema.guardado());
        escena = new Scene(new javafx.scene.layout.Pane(), 1100, 700);
        // Nuestros estilos van DESPUÉS del tema: así pueden ajustar lo que haga falta
        escena.getStylesheets().add(Ventana.class.getResource("estilos.css").toExternalForm());
        // Si el token de renovación ya no sirve, la API lo dice desde un hilo de fondo: se vuelve a la interfaz
        // con Platform.runLater y se pide la contraseña otra vez
        api.alVencerLaSesion(() -> Platform.runLater(() -> pedirContrasena("Vuelve a iniciar sesión para continuar.")));
        pedirContrasena(null);
        stage.setTitle("Escuela de escritorio");
        stage.setMinWidth(860);
        stage.setMinHeight(560);
        stage.setScene(escena);
        stage.show();
    }

    private void pedirContrasena(String aviso) {
        PantallaDeInicio inicio = new PantallaDeInicio(api, aviso, this::abrir);
        escena.setRoot(inicio);
        inicio.enfocar();
    }

    private void abrir(Usuario usuario) {
        System.out.println("Sesión iniciada: " + usuario.correo() + " (" + usuario.rolLegible() + ")");
        escena.setRoot(new Ventana(api, usuario, this::cerrarSesion));
    }

    private void cerrarSesion() {
        Hilos.FONDO.execute(api::cerrarSesion);
        pedirContrasena(null);
    }

    /** Al cerrar la ventana: el token de renovación deja de servir también en el servidor. */
    @Override
    public void stop() {
        api.cerrarSesion();
        System.out.println("Sesión cerrada");
    }
}
```

La ventana es una sola. Para pasar del inicio de sesión a la app (y de regreso), se cambia el **nodo raíz** de la escena con `setRoot`. Las hojas de estilos, el tamaño y la posición de la ventana se conservan.

`alVencerLaSesion` recibe lo que hay que hacer si la sesión termina. Ese aviso llega **desde un hilo virtual** (el de la petición que falló), y desde ahí no se puede tocar la interfaz. **`Platform.runLater(…)`** encarga el cambio de pantalla al hilo de la interfaz: es la forma más simple de volver a él, la misma que usa `Task` por dentro.

`stop()` revoca el token al cerrar la ventana: la sesión no queda abierta en el servidor.

## ¿Dónde se guarda cada cosa?

| Dato | Dónde | Por qué |
| --- | --- | --- |
| Contraseña | En ninguna parte | Se usa una vez para pedir los tokens y se olvida |
| Token de acceso | Memoria | Dura 15 minutos; al cerrar la app se pierde |
| Token de renovación | Memoria (y revocado al salir) | Quien lo tenga puede entrar 30 días como tú |
| Correo («Recordar mi correo») | `Preferences` | No es secreto: solo ahorra escribirlo |

`Preferences` guarda texto **sin cifrar** (en macOS, un `.plist` que cualquier programa tuyo puede leer). Ahí van el correo y el tema, nunca un token.

> [!aviso] Si quisieras recordar la sesión
> Para no pedir la contraseña cada vez que se abre la app, el token de renovación tendría que guardarse en el **llavero del sistema**: el Llavero de macOS, el Administrador de credenciales de Windows o el Secret Service de Linux, que lo cifran con la sesión del usuario. Java no trae una API estándar para eso; hay bibliotecas que lo hacen con código nativo, como `java-keyring`. Este curso **no** lo hace ni lo probó: la app pide la contraseña al abrirse y olvida todo al cerrarse, que es lo más seguro.

## El menú, con quién entró

```java title="src/main/java/com/tunombre/escritorio/vista/MenuLateral.java" en="escuela-escritorio@l06" fragmento
/** Abajo: las iniciales, el correo y un botón para cerrar la sesión. */
private Node cuenta(Usuario usuario, Runnable cerrarSesion) {
    Label iniciales = new Label(usuario.iniciales());
    iniciales.getStyleClass().add("avatar");
    Label correo = new Label(usuario.correo());
    correo.getStyleClass().add("secundario");
    correo.setMaxWidth(120);
    Button salir = new Button(null, new FontIcon(Feather.LOG_OUT));
    salir.getStyleClass().addAll(Styles.BUTTON_ICON, Styles.FLAT);
    salir.setTooltip(new Tooltip("Cerrar sesión"));
    salir.setOnAction(e -> cerrarSesion.run());
    Region espacio = new Region();
    HBox.setHgrow(espacio, Priority.ALWAYS);
    HBox fila = new HBox(10, iniciales, correo, espacio, salir);
    fila.getStyleClass().add("cuenta");
    fila.setAlignment(Pos.CENTER_LEFT);
    return fila;
}
```

## Probar la renovación contra la API

¿Cómo se prueba algo que pasa a los 15 minutos? Sin esperar: el cliente tiene un método **solo para las pruebas** que estropea el token (visible solo dentro del paquete):

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l06" fragmento
/** Para las pruebas: simula que el token de acceso venció (y, con los dos, que también el de renovación). */
void estropear(boolean losDos) {
    Tokens actuales = tokens;
    tokens = new Tokens("vencido", losDos ? "vencido" : actuales.renovacion());
}
```

Y las pruebas usan la API de verdad: si no está en marcha, se saltan (`@EnabledIf`).

```java title="src/test/java/com/tunombre/escritorio/api/ClienteApiTest.java" en="escuela-escritorio@l06"
package com.tunombre.escritorio.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.tunombre.escritorio.modelo.Alumno;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.junit.jupiter.api.condition.EnabledIf;

/**
 * Contra escuela-api de verdad (en http://localhost:8080, perfil dev): si no está en marcha, estas pruebas se
 * saltan. Una sola sesión para las tres: la API acepta 5 intentos de inicio de sesión o renovación por minuto.
 */
@EnabledIf("apiEnMarcha")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class ClienteApiTest {

    static final ClienteApi api = new ClienteApi(URI.create("http://localhost:8080"));

    static boolean apiEnMarcha() {
        try (HttpClient http = HttpClient.newHttpClient()) {
            return http.send(HttpRequest.newBuilder(URI.create("http://localhost:8080/actuator/health")).build(),
                    HttpResponse.BodyHandlers.discarding()).statusCode() == 200;
        } catch (Exception e) {
            return false;
        }
    }

    @BeforeAll
    static void iniciarSesion() {
        api.iniciarSesion("direccion@escuela.local", "admin123");
    }

    @Test
    @Order(1)
    void conElTokenVencidoRenuevaYRepiteSinQueSeNote() {
        api.estropear(false);

        Pagina<Alumno> pagina = api.alumnos(ConsultaDeAlumnos.inicial());

        assertFalse(pagina.content().isEmpty());
    }

    @Test
    @Order(2)
    void ochoPeticionesConElTokenVencidoRenuevanUnaSolaVez() throws Exception {
        api.estropear(false);
        List<Future<Pagina<Alumno>>> respuestas = new ArrayList<>();

        // Las ocho reciben 401 casi al mismo tiempo. Si dos renovaran con el mismo token de renovación, la API
        // cerraría la sesión (cree que lo robaron) y alguna fallaría con SesionVencidaException
        try (ExecutorService hilos = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int i = 0; i < 8; i++) {
                respuestas.add(hilos.submit(() -> api.alumnos(ConsultaDeAlumnos.inicial())));
            }
        }

        for (Future<Pagina<Alumno>> respuesta : respuestas) {
            assertEquals(ConsultaDeAlumnos.TAMANO, respuesta.get().content().size());
        }
    }

    @Test
    @Order(3)
    void siTambienVencioElDeRenovacionLaSesionTermina() {
        AtomicBoolean avisado = new AtomicBoolean();
        api.alVencerLaSesion(() -> avisado.set(true));
        api.estropear(true);

        assertThrows(SesionVencidaException.class, () -> api.alumnos(ConsultaDeAlumnos.inicial()));
        assertTrue(avisado.get());
        // Y ya no hay sesión: ni siquiera se intenta
        assertThrows(SesionVencidaException.class, () -> api.alumnos(ConsultaDeAlumnos.inicial()));
    }
}
```

La segunda prueba es la importante: ocho peticiones con el token vencido, en ocho hilos virtuales a la vez. Si `renovar` no fuera `synchronized`, varias renovarían con el mismo token, la API cerraría la sesión y alguna fallaría con `SesionVencidaException`.

```consola
$ ./gradlew test --rerun --tests '*ClienteApiTest' 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
ClienteApiTest > conElTokenVencidoRenuevaYRepiteSinQueSeNote() PASSED
ClienteApiTest > ochoPeticionesConElTokenVencidoRenuevanUnaSolaVez() PASSED
ClienteApiTest > siTambienVencioElDeRenovacionLaSesionTermina() PASSED
BUILD SUCCESSFUL in 2s
```

> [!nota] Una sola sesión para las tres pruebas
> La API acepta 5 intentos de inicio de sesión o renovación por minuto (el límite que pusiste en el módulo 10). Por eso las pruebas comparten una sesión (`@BeforeAll`) y corren en orden (`@TestMethodOrder`): la que termina la sesión va al final. Si corres las pruebas varias veces seguidas, espera un minuto entre una y otra.

> [!resumen] En resumen
>
> La app guarda en memoria el **token de acceso** (va en cada petición) y el de **renovación** (solo sirve para pedir otro). Si una petición recibe **401**, el cliente renueva y la repite una vez, sin que las pantallas se enteren; `renovar` es `synchronized` y revisa si otro hilo ya renovó, porque el token de renovación es de **un solo uso**. Si la renovación falla, se vuelve a pedir la contraseña con **`Platform.runLater`**, porque el aviso llega desde otro hilo. La pantalla de inicio de sesión cambia toda su apariencia con una propiedad (`entrando`), y la ventana pasa de una pantalla a otra con `Scene.setRoot`. Al salir se **revoca** el token. Nunca se guardan secretos en `Preferences`.

> [!ejercicio] Retos
>
> 1. Muestra en la pantalla de inicio cuántos segundos faltan cuando la API responde 429 (su mensaje lo dice), y desactiva el botón hasta entonces con una `Timeline`.
> 2. Inicia sesión como una docente (`lucia.mendez@escuela.local`, `docente123`). ¿Qué rol aparece abajo del menú? ¿Qué pasa al abrir la lista de alumnos, y por qué?
> 3. Haz que un 403 (sin permiso) muestre «Tu usuario no puede ver esto» en la tabla, en lugar del mensaje de la API.

---
titulo: "No congelar la ventana: Task, Service e hilos virtuales"
resumen: "Por qué una petición en el hilo de la interfaz congela la app y cómo evitarlo: `Task` para hacer el trabajo en otro hilo y volver con el resultado, `Service` para repetirlo y cancelar el anterior, hilos virtuales como ejecutor, una barra de carga enlazada a `running`, errores con «Reintentar» y una búsqueda que espera a que dejes de escribir."
minutos: 40
orden: 5
---

En la lección 1 viste la regla de oro: **un solo hilo toca la interfaz**, el JavaFX Application Thread. Ese hilo hace todo lo visible: dibuja la ventana unas 60 veces por segundo, atiende el ratón y el teclado y corre tus manejadores de eventos. En la lección 4, `cargar()` llamaba a la API **desde** ese hilo. Mientras esperaba la respuesta, la ventana no se repintaba, no respondía a clics y macOS acababa mostrando la pelota de colores girando.

La solución tiene dos mitades:

1. El trabajo lento (la petición) corre **en otro hilo**.
2. El resultado vuelve **al hilo de la interfaz** para ponerlo en la tabla, porque solo ahí se pueden tocar los controles.

Se puede hacer a mano con un hilo y `Platform.runLater(…)`, que encarga un trozo de código al hilo de la interfaz. Pero JavaFX trae dos clases que ya resuelven las dos mitades, más la cancelación, el estado y los errores: `Task` y `Service`.

## Task: un trabajo en segundo plano

Un **`Task<V>`** es un trabajo que produce un valor de tipo `V`:

```java
Task<Pagina<Alumno>> tarea = new Task<>() {
    @Override
    protected Pagina<Alumno> call() {            // en OTRO hilo: aquí no se tocan controles
        return api.alumnos(consulta);
    }
};
tarea.setOnSucceeded(e -> tabla.getItems().setAll(tarea.getValue().content()));   // en el hilo de la interfaz
tarea.setOnFailed(e -> mostrarError(tarea.getException()));                       // también
ejecutor.execute(tarea);
```

- **`call()`** corre en el hilo del ejecutor. Si lanza una excepción, el `Task` termina en estado `FAILED` y la guarda en `getException()`.
- **`setOnSucceeded`** y **`setOnFailed`** corren en el hilo de la interfaz: ahí sí se tocan controles.
- Un `Task` tiene **propiedades** que se pueden enlazar desde la interfaz: `runningProperty()`, `progressProperty()`, `messageProperty()`, `valueProperty()`, `stateProperty()`. Dentro de `call()`, `updateProgress(…)` y `updateMessage(…)` las cambian de forma segura (JavaFX las pasa al hilo de la interfaz).
- **Un `Task` se usa una sola vez.** Para volver a pedir algo, otro `Task`.

## Service: un trabajo que se repite

La lista de alumnos se carga muchas veces: al buscar, al cambiar de página, al ordenar. Para eso está **`Service<V>`**: un objeto que **crea un `Task` nuevo cada vez** que se reinicia, y que cancela el anterior si seguía en camino.

```java title="src/main/java/com/tunombre/escritorio/tareas/CargaDeAlumnos.java" en="escuela-escritorio@l05"
package com.tunombre.escritorio.tareas;

import com.tunombre.escritorio.api.ClienteApi;
import com.tunombre.escritorio.api.ConsultaDeAlumnos;
import com.tunombre.escritorio.api.Pagina;
import com.tunombre.escritorio.modelo.Alumno;
import javafx.beans.property.ObjectProperty;
import javafx.beans.property.SimpleObjectProperty;
import javafx.concurrent.Service;
import javafx.concurrent.Task;

/**
 * Un Service es un Task que se puede repetir: cada restart() cancela la carga anterior (si seguía) y empieza otra.
 * Justo lo que necesita una búsqueda: si se escribe rápido, solo importa la última respuesta.
 */
public class CargaDeAlumnos extends Service<Pagina<Alumno>> {

    private final ClienteApi api;
    private final ObjectProperty<ConsultaDeAlumnos> consulta = new SimpleObjectProperty<>(ConsultaDeAlumnos.inicial());

    public CargaDeAlumnos(ClienteApi api) {
        this.api = api;
        setExecutor(Hilos.FONDO);
    }

    public ObjectProperty<ConsultaDeAlumnos> consultaProperty() {
        return consulta;
    }

    /** Se llama en el hilo de la interfaz, en cada restart(): la tarea se lleva la consulta de ESE momento. */
    @Override
    protected Task<Pagina<Alumno>> createTask() {
        ConsultaDeAlumnos esta = consulta.get();
        return new Task<>() {
            @Override
            protected Pagina<Alumno> call() {
                Thread hilo = Thread.currentThread();
                System.out.printf("Pidiendo «%s», página %d, en %s (virtual: %b)%n",
                        esta.texto(), esta.pagina() + 1, hilo.getName(), hilo.isVirtual());
                return api.alumnos(esta);
            }

            // Si llega otra búsqueda antes de que esta termine, restart() la cancela: su resultado ya no importa
            @Override
            protected void cancelled() {
                System.out.printf("Cancelada: «%s»%n", esta.texto());
            }
        };
    }
}
```

- **`createTask()`** se llama en el hilo de la interfaz en cada `restart()`. Por eso la consulta se copia a una variable local (`esta`) **antes** de crear la tarea: el `Task` se lleva la consulta de ese momento, y si la propiedad cambia mientras viaja la petición, a él no le afecta.
- **`restart()`** cancela la tarea en curso (si la hay) y empieza otra. La cancelada **no** llama a `setOnSucceeded`: su respuesta, si llega, se descarta. Así, si alguien busca «ana» y luego «ana maría», nunca aparece en la tabla la respuesta vieja aunque llegue después.
- **`cancelled()`** de un `Task` se llama (en el hilo de la interfaz) cuando se cancela. Aquí solo lo imprime, para verlo.

## El ejecutor: hilos virtuales

```java title="src/main/java/com/tunombre/escritorio/tareas/Hilos.java" en="escuela-escritorio@l05"
package com.tunombre.escritorio.tareas;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Dónde corre el trabajo lento (las peticiones a la API): en hilos virtuales, uno por tarea. Esperar una respuesta
 * de la red no ocupa un hilo del sistema, así que se pueden lanzar cientos sin costo.
 */
public final class Hilos {

    /** Un ejecutor para toda la app. Sus hilos virtuales no impiden que la JVM termine al cerrar la ventana. */
    public static final ExecutorService FONDO = Executors.newThreadPerTaskExecutor(
            Thread.ofVirtual().name("api-", 1).factory());

    private Hilos() {
    }
}
```

Por omisión, un `Service` usa un grupo de hilos del sistema. Con `setExecutor(Hilos.FONDO)` usa los nuestros: un **hilo virtual por tarea**, como en el módulo de concurrencia. Un hilo virtual que espera la red no ocupa un hilo del sistema, así que no importa cuántas peticiones haya en camino. El nombre (`api-1`, `api-2`…) es para reconocerlos en la consola y en un volcado de hilos.

> [!nota] Los hilos virtuales y la interfaz
> El JavaFX Application Thread sigue siendo uno solo y **no** es virtual: los hilos virtuales son para el trabajo que espera (red, disco, base de datos), no para dibujar.

## La pantalla

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l05" fragmento
public PantallaAlumnos(ClienteApi api) {
    carga = new CargaDeAlumnos(api);
    getStyleClass().add("pantalla");
    configurarTabla();

    // Lo que pasa al terminar cada carga. Estos manejadores corren en el hilo de la interfaz
    carga.setOnSucceeded(evento -> mostrar(carga.getValue()));
    carga.setOnFailed(evento -> mostrarError(carga.getException()));

    // Una barra delgada arriba de la tabla, visible solo mientras hay una petición en camino
    ProgressBar progreso = new ProgressBar(ProgressBar.INDETERMINATE_PROGRESS);
    progreso.getStyleClass().addAll(Styles.SMALL, "progreso");
    progreso.setMaxWidth(Double.MAX_VALUE);
    progreso.visibleProperty().bind(carga.runningProperty());
    StackPane.setAlignment(progreso, Pos.TOP_CENTER);

    VBox tarjeta = new VBox(new StackPane(tabla, progreso));
    tarjeta.getStyleClass().add("tarjeta");
    VBox.setVgrow(tarjeta.getChildren().getFirst(), Priority.ALWAYS);
    VBox.setVgrow(tarjeta, Priority.ALWAYS);

    getChildren().addAll(encabezado(), barra(), tarjeta, paginacion());
    cargar(consulta);
}
```

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l05" fragmento
private void cargar(ConsultaDeAlumnos nueva) {
    consulta = nueva;
    carga.consultaProperty().set(nueva);
    carga.restart();
}
```

`cargar()` ya no espera nada: guarda la consulta, reinicia el servicio y **regresa enseguida**. Lo demás pasa cuando llega la respuesta, en `mostrar` o en `mostrarError`.

### Cargando…

La barra delgada arriba de la tabla es un `ProgressBar` **indeterminado** (se mueve sin decir cuánto falta) cuya visibilidad está **enlazada** a `carga.runningProperty()`. Nadie la muestra ni la esconde: aparece exactamente mientras el servicio trabaja. Es el mismo *binding* de la lección 3, ahora con el estado de un trabajo en segundo plano.

### Cuando la red falla

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l05" fragmento
/** Si la API no responde, la tabla lo dice y ofrece intentarlo otra vez (con la misma consulta). */
private void mostrarError(Throwable error) {
    tabla.getItems().clear();
    FontIcon icono = new FontIcon(Feather.WIFI_OFF);
    icono.getStyleClass().add("icono-error");
    Label mensaje = new Label(error.getMessage());
    mensaje.getStyleClass().add("secundario");
    Button reintentar = new Button("Reintentar", new FontIcon(Feather.REFRESH_CW));
    reintentar.setOnAction(e -> carga.restart());
    VBox aviso = new VBox(10, icono, mensaje, reintentar);
    aviso.setAlignment(Pos.CENTER);
    tabla.setPlaceholder(aviso);
    anterior.setDisable(true);
    siguiente.setDisable(true);
}
```

El *placeholder* de una tabla es lo que se ve cuando no tiene filas. Si la petición falla, se convierte en un aviso con el mensaje y un botón **Reintentar**, que reinicia el servicio con la misma consulta. El error nunca se pierde en la consola: la persona ve qué pasó y qué puede hacer.

## Buscar mientras se escribe

Ahora que pedir datos no congela nada, la búsqueda puede ser «en vivo», sin presionar Enter. Pero no en **cada tecla**: escribir «martínez» serían ocho peticiones, y solo importa la última. La técnica se llama ***debounce***: esperar a que la persona deje de escribir.

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l05" fragmento
// Buscar mientras se escribe, pero no en cada tecla: cada tecla reinicia una pausa de 300 ms, y solo cuando
// se deja de escribir se pide la búsqueda (a esto se le llama debounce)
PauseTransition pausa = new PauseTransition(Duration.millis(300));
pausa.setOnFinished(e -> cargar(consulta.conTexto(buscar.getText())));
buscar.textProperty().addListener((propiedad, antes, ahora) -> pausa.playFromStart());
// Con Enter, de inmediato
buscar.setOnAction(e -> {
    pausa.stop();
    cargar(consulta.conTexto(buscar.getText()));
});
```

Una **`PauseTransition`** es una animación que no anima nada: solo espera 300 ms y luego corre su `onFinished`, **en el hilo de la interfaz**. Cada tecla la reinicia con `playFromStart()`, así que solo termina cuando pasan 300 ms sin teclas. Enter la detiene y busca de inmediato.

Al correr la app y escribir «mar», hacer una pausa y seguir hasta «martí», la consola muestra las peticiones de verdad:

```consola
$ ESCUELA_CORREO=direccion@escuela.local ESCUELA_CONTRASENA=admin123 ./gradlew -q run
Pidiendo «», página 1, en api-1 (virtual: true)
Pidiendo «mar», página 1, en api-2 (virtual: true)
Pidiendo «martí», página 1, en api-3 (virtual: true)
```

La primera línea es la carga inicial. Luego, cinco teclas y solo dos búsquedas: una por cada pausa, cada una en su propio hilo virtual.

![La búsqueda «martí» encuentra a Diego Martínez Sol, sin importar el acento](/cursos/java/escritorio-con-javafx/l05-busqueda.webp "La búsqueda corre mientras escribes; la API no distingue acentos")

> [!consejo] ¿Y si no tengo un Service?
> Para algo que pasa una sola vez (guardar, iniciar sesión), un `Task` basta, y en la lección 6 aparece una pequeña ayuda para crearlo con dos lambdas. Para lo que se repite y donde solo importa la última respuesta (buscar, paginar, refrescar), un `Service`.

> [!resumen] En resumen
>
> El JavaFX Application Thread dibuja y atiende eventos: si lo ocupas esperando la red, la ventana se congela. Un **`Task`** hace el trabajo en otro hilo (`call()`) y vuelve al de la interfaz con `setOnSucceeded`/`setOnFailed`; un **`Service`** crea un `Task` nuevo en cada `restart()` y cancela el anterior, para que solo cuente la última respuesta. Con `setExecutor`, las tareas corren en **hilos virtuales**. Sus propiedades (`running`, `progress`, `message`) se enlazan a la interfaz: la barra de carga aparece sola. Los errores se muestran donde están los datos, con **Reintentar**, y una **`PauseTransition`** reiniciada en cada tecla evita una petición por letra.

> [!ejercicio] Retos
>
> 1. Agrega un `Label` enlazado a `carga.messageProperty()` y, en `call()`, llama a `updateMessage("Buscando «" + esta.texto() + "»…")`. ¿En qué hilo corre `updateMessage` y en cuál se actualiza la etiqueta?
> 2. Mientras carga, desactiva los botones de página: enlaza su `disableProperty` a `carga.runningProperty()` (cuidado: ya tienen otra condición; combínalas con `or`).
> 3. Agrega un `Thread.sleep(2000)` en `call()` y escribe rápido varias búsquedas. Cuenta cuántas veces aparece «Cancelada» en la consola y comprueba que la tabla siempre termina con la última.

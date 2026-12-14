---
titulo: "Calificaciones y gráficas"
resumen: "Una tabla que se edita como hoja de cálculo (`TextFieldTableCell`, convertidores y guardado optimista), un promedio por materia que es un binding, las calificaciones de todos los alumnos pedidas en paralelo con hilos virtuales y un semáforo, una gráfica de barras con sus ejes y cifras que cuentan hasta su valor, y transiciones cortas que respetan la opción de reducir movimiento."
minutos: 50
orden: 8
---

Las dos opciones del menú que esperaban desde la lección 2 por fin tienen pantalla. **Calificaciones** es una tabla donde se escriben las calificaciones de un alumno, como en una hoja de cálculo. **Gráficas** muestra el promedio de cada grupo, y para eso necesita las calificaciones de **todos** los alumnos: un buen trabajo para los hilos virtuales.

![La tabla de calificaciones de Joaquín Castillo Mora: cinco materias, tres periodos y el promedio de cada materia](/cursos/java/escritorio-con-javafx/l08-calificaciones.webp "Doble clic en una celda para escribir; el promedio se recalcula solo")

> [!nota] Sobre los datos de las capturas
> Los datos de ejemplo de `escuela-api` solo traen calificaciones del periodo 1 de cuatro alumnos. Para estas capturas se pusieron calificaciones de los periodos 1 y 2 a todos los alumnos (los 12 de ejemplo y Pablo, el de la lección 7). Captura algunas en la pantalla de Calificaciones para ver más barras en tus gráficas.

## Los datos

```java title="src/main/java/com/tunombre/escritorio/modelo/Materia.java" en="escuela-escritorio@l08"
package com.tunombre.escritorio.modelo;

/** Las materias, con los mismos nombres que usa escuela-api en sus URL y su JSON. */
public enum Materia {
    ESPANOL("Español"),
    MATEMATICAS("Matemáticas"),
    CIENCIAS("Ciencias naturales"),
    HISTORIA("Historia"),
    CIVICA("Formación cívica y ética");

    private final String nombre;

    Materia(String nombre) {
        this.nombre = nombre;
    }

    public String nombre() {
        return nombre;
    }
}
```

```java title="src/main/java/com/tunombre/escritorio/modelo/Calificacion.java" en="escuela-escritorio@l08"
package com.tunombre.escritorio.modelo;

import java.math.BigDecimal;

/** Una calificación como la manda escuela-api: {"materia": "ESPANOL", "periodo": 1, "calificacion": 9.5}. */
public record Calificacion(Materia materia, int periodo, BigDecimal calificacion) {

    public static final BigDecimal MINIMA = new BigDecimal("5.0");
    public static final BigDecimal MAXIMA = new BigDecimal("10.0");
    public static final BigDecimal APROBATORIA = new BigDecimal("6.0");

    /** Las mismas reglas que revisa la API: del 5.0 al 10.0, con a lo más un decimal. "" si está bien. */
    public static String revisar(BigDecimal valor) {
        if (valor == null) {
            return "Escribe un número, como 8.5";
        }
        if (valor.compareTo(MINIMA) < 0 || valor.compareTo(MAXIMA) > 0) {
            return "La calificación va del 5.0 al 10.0";
        }
        return valor.stripTrailingZeros().scale() > 1 ? "Lleva a lo más un decimal" : "";
    }
}
```

Las calificaciones van en **`BigDecimal`**, no en `double`: 8.1 no existe exacto en binario, y una calificación debe guardarse tal como se escribió. La API valida lo mismo que `revisar`; aquí sirve para avisar sin hacer una petición.

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l08" fragmento
/** Todos los alumnos, página por página (para las listas y las gráficas). */
public List<Alumno> todosLosAlumnos() {
    List<Alumno> todos = new ArrayList<>();
    ConsultaDeAlumnos consulta = ConsultaDeAlumnos.inicial();
    Pagina<Alumno> pagina;
    do {
        pagina = alumnos(consulta);
        todos.addAll(pagina.content());
        consulta = consulta.conPagina(consulta.pagina() + 1);
    } while (pagina.haySiguiente());
    return todos;
}
```

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l08" fragmento
/** PUT /api/alumnos/{id}/calificaciones/{materia}/{periodo}: la pone o la cambia. */
public Calificacion guardarCalificacion(long alumnoId, Materia materia, int periodo, BigDecimal valor) {
    return enviar(conCuerpo("PUT", "/api/alumnos/" + alumnoId + "/calificaciones/" + materia.name() + "/" + periodo,
            new CalificacionPeticion(valor)), new TypeReference<>() { }, true);
}
```

## Una fila con promedio

```java title="src/main/java/com/tunombre/escritorio/modelo/FilaDeCalificaciones.java" en="escuela-escritorio@l08"
package com.tunombre.escritorio.modelo;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Objects;
import javafx.beans.binding.Bindings;
import javafx.beans.binding.ObjectBinding;
import javafx.beans.property.ObjectProperty;
import javafx.beans.property.SimpleObjectProperty;

/**
 * Una fila de la tabla de calificaciones: una materia con sus tres periodos. Cada periodo es una propiedad (puede
 * estar vacía) y el promedio es un binding: al cambiar cualquier periodo, se recalcula solo.
 */
public class FilaDeCalificaciones {

    private final Materia materia;
    private final List<ObjectProperty<BigDecimal>> periodos = List.of(
            new SimpleObjectProperty<>(), new SimpleObjectProperty<>(), new SimpleObjectProperty<>());
    private final ObjectBinding<BigDecimal> promedio;

    public FilaDeCalificaciones(Materia materia) {
        this.materia = materia;
        promedio = Bindings.createObjectBinding(() -> {
            List<BigDecimal> puestas = periodos.stream().map(ObjectProperty::get).filter(Objects::nonNull).toList();
            if (puestas.isEmpty()) {
                return null;
            }
            BigDecimal suma = puestas.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
            return suma.divide(BigDecimal.valueOf(puestas.size()), 1, RoundingMode.HALF_UP);
        }, periodos.toArray(ObjectProperty[]::new));
    }

    /** Las cinco filas de un alumno, con lo que mandó la API acomodado en su materia y su periodo. */
    public static List<FilaDeCalificaciones> de(List<Calificacion> calificaciones) {
        List<FilaDeCalificaciones> filas = java.util.Arrays.stream(Materia.values()).map(FilaDeCalificaciones::new).toList();
        for (Calificacion c : calificaciones) {
            filas.get(c.materia().ordinal()).periodo(c.periodo()).set(c.calificacion());
        }
        return filas;
    }

    public Materia materia() {
        return materia;
    }

    /** periodo: 1, 2 o 3. */
    public ObjectProperty<BigDecimal> periodo(int periodo) {
        return periodos.get(periodo - 1);
    }

    public ObjectBinding<BigDecimal> promedio() {
        return promedio;
    }
}
```

Cada fila es una materia con **tres propiedades** (una por periodo) y un **binding** para el promedio, que depende de las tres. Cuando se escribe una calificación, el promedio de esa fila se recalcula solo, y la celda del promedio, que muestra el binding, se repinta sola. Nadie llama a «recalcular».

## Una tabla editable

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaCalificaciones.java" en="escuela-escritorio@l08" fragmento
private void configurarTabla() {
    TableColumn<FilaDeCalificaciones, String> materia = new TableColumn<>("Materia");
    materia.setCellValueFactory(fila -> new ReadOnlyObjectWrapper<>(fila.getValue().materia().nombre()));
    materia.getStyleClass().add("columna-materia");
    // Con la política CONSTRAINED, el ancho preferido de cada columna dice qué parte del total le toca
    materia.setPrefWidth(280);
    tabla.getColumns().add(materia);
    for (int periodo = 1; periodo <= 3; periodo++) {
        tabla.getColumns().add(columnaDePeriodo(periodo));
    }
    TableColumn<FilaDeCalificaciones, BigDecimal> promedio = new TableColumn<>("Promedio");
    // El valor de la celda es el BINDING de la fila: la celda se actualiza sola cuando cambia un periodo
    promedio.setCellValueFactory(fila -> fila.getValue().promedio());
    promedio.setCellFactory(columna -> new CeldaDePromedio());
    tabla.getColumns().add(promedio);

    tabla.setEditable(true);
    tabla.getSelectionModel().setCellSelectionEnabled(true);
    tabla.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN);
    tabla.setFixedCellSize(52);
    tabla.getStyleClass().addAll(Styles.BORDERED, "calificaciones");
    tabla.getSortOrder().clear();
    tabla.getColumns().forEach(c -> c.setSortable(false));
}
```

- `setEditable(true)` en la tabla permite editar; `setCellSelectionEnabled(true)` selecciona celdas en lugar de filas enteras, como una hoja de cálculo.
- La columna del promedio usa como valor **el binding de la fila**. Una celda observa el valor que le da su `cellValueFactory`: si ese valor es un binding que cambia, la celda cambia.

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaCalificaciones.java" en="escuela-escritorio@l08" fragmento
private TableColumn<FilaDeCalificaciones, BigDecimal> columnaDePeriodo(int periodo) {
    TableColumn<FilaDeCalificaciones, BigDecimal> columna = new TableColumn<>("Periodo " + periodo);
    columna.setCellValueFactory(fila -> fila.getValue().periodo(periodo));
    columna.setCellFactory(c -> new CeldaDeCalificacion());
    columna.setOnEditCommit(evento -> guardar(evento.getRowValue(), periodo, evento.getOldValue(), evento.getNewValue()));
    return columna;
}
```

**`TextFieldTableCell`** es una celda que muestra el valor como texto y, al editarla (doble clic o Enter), lo cambia por un campo de texto. Para ir de texto a `BigDecimal` y de regreso usa un **`StringConverter`**:

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaCalificaciones.java" en="escuela-escritorio@l08" fragmento
private static final StringConverter<BigDecimal> NUMERO = new StringConverter<>() {
    @Override
    public String toString(BigDecimal valor) {
        return valor == null ? "" : valor.setScale(1, RoundingMode.HALF_UP).toPlainString();
    }

    @Override
    public BigDecimal fromString(String texto) {
        try {
            return new BigDecimal(texto.strip().replace(',', '.'));
        } catch (NumberFormatException e) {
            return null;
        }
    }
};
```

Al presionar Enter, la columna recibe un evento de edición (`setOnEditCommit`) con el valor viejo y el nuevo.

### Guardado optimista

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaCalificaciones.java" en="escuela-escritorio@l08" fragmento
/**
 * Primero se revisa aquí (las mismas reglas que la API). Luego se pone el valor en la tabla de inmediato y se
 * manda a la API en segundo plano: la interfaz no espera. Si la API lo rechaza, se regresa el valor anterior.
 * A esto se le llama actualización optimista.
 */
private void guardar(FilaDeCalificaciones fila, int periodo, BigDecimal antes, BigDecimal nueva) {
    String problema = Calificacion.revisar(nueva);
    if (!problema.isEmpty()) {
        Ventana.de(this).avisarError(problema);
        // La celda sigue mostrando lo que se escribió: refresh() la vuelve a pintar con el valor de la fila
        tabla.refresh();
        return;
    }
    Alumno alumno = alumnos.getValue();
    fila.periodo(periodo).set(nueva);
    EnFondo.ejecutar(() -> api.guardarCalificacion(alumno.id(), fila.materia(), periodo, nueva),
            guardada -> { },
            error -> {
                fila.periodo(periodo).set(antes);
                Ventana.de(this).avisarError("No se guardó: " + error.getMessage());
            });
}
```

Hay dos formas de guardar algo que se editó:

| | Pesimista | Optimista |
| --- | --- | --- |
| Al confirmar | Se espera a la API y luego se muestra | Se muestra **ya** y se manda a la API |
| Se siente | Lento: cada celda espera | Inmediato, como una hoja de cálculo |
| Si la API falla | No hay nada que deshacer | Se **regresa** el valor anterior y se avisa |

Para capturar quince calificaciones seguidas, la optimista es mucho más cómoda, y como la app ya revisó la regla, casi nunca falla. Si falla (sin red, sesión vencida), el valor regresa y aparece un aviso en rojo.

### Celdas con significado

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaCalificaciones.java" en="escuela-escritorio@l08" fragmento
private static class CeldaDeCalificacion extends TextFieldTableCell<FilaDeCalificaciones, BigDecimal> {

    CeldaDeCalificacion() {
        super(NUMERO);
        setAlignment(Pos.CENTER);
    }

    @Override
    public void updateItem(BigDecimal valor, boolean vacia) {
        super.updateItem(valor, vacia);
        getStyleClass().removeAll("sin-dato", "reprobada");
        if (!vacia && !isEditing()) {
            if (valor == null) {
                setText("—");
                getStyleClass().add("sin-dato");
            } else if (valor.compareTo(Calificacion.APROBATORIA) < 0) {
                getStyleClass().add("reprobada");
            }
        }
    }
}
```

Una calificación vacía se ve como «—» en gris y una reprobada (menos de 6), en rojo. Como las celdas se reciclan, las clases de estilo se **quitan** antes de decidir cuáles poner; si no, una celda que alguna vez mostró un 5.5 se quedaría roja para siempre.

## Todas las calificaciones, en paralelo

La gráfica necesita el promedio de cada grupo, pero la API da las calificaciones de **un** alumno por petición. Con 13 alumnos son 13 peticiones; una tras otra tardarían 13 veces lo que tarda una.

```java title="src/main/java/com/tunombre/escritorio/tareas/Promedios.java" en="escuela-escritorio@l08"
package com.tunombre.escritorio.tareas;

import com.tunombre.escritorio.api.ClienteApi;
import com.tunombre.escritorio.modelo.Alumno;
import com.tunombre.escritorio.modelo.Calificacion;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.OptionalDouble;
import java.util.TreeMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.Semaphore;

/**
 * Las calificaciones de TODOS los alumnos, para las gráficas. La API da las de un alumno a la vez: con 13 alumnos
 * son 13 peticiones. Una tras otra tardarían 13 veces lo que tarda una; en hilos virtuales van todas a la vez.
 */
public final class Promedios {

    /** A lo más 8 peticiones al mismo tiempo: la API (y su base de datos) también tienen un límite. */
    private static final int A_LA_VEZ = 8;

    /** Lo que se descargó: cada alumno con sus calificaciones, cuántas peticiones fueron y cuánto se tardó. */
    public record Datos(Map<Alumno, List<Calificacion>> porAlumno, int peticiones, long milisegundos) {

        /** El promedio de cada grupo («1° A» → 8.7) en un periodo; los grupos sin calificaciones no aparecen. */
        public Map<String, Double> porGrupo(int periodo) {
            Map<String, List<BigDecimal>> notas = new TreeMap<>();
            porAlumno.forEach((alumno, calificaciones) -> calificaciones.stream()
                    .filter(c -> c.periodo() == periodo)
                    .forEach(c -> notas.computeIfAbsent(alumno.gradoYGrupo(), g -> new ArrayList<>()).add(c.calificacion())));
            Map<String, Double> promedios = new TreeMap<>();
            notas.forEach((grupo, lista) -> promedios.put(grupo, lista.stream().mapToDouble(BigDecimal::doubleValue).average().orElseThrow()));
            return promedios;
        }

        /** El promedio de toda la escuela en un periodo, si hay calificaciones. */
        public OptionalDouble general(int periodo) {
            return porAlumno.values().stream().flatMap(List::stream)
                    .filter(c -> c.periodo() == periodo)
                    .mapToDouble(c -> c.calificacion().doubleValue())
                    .average();
        }
    }

    private Promedios() {
    }

    /** Corre en un hilo de fondo (dentro de un Task): bloquea hasta tener todo. */
    public static Datos descargar(ClienteApi api) throws Exception {
        long inicio = System.nanoTime();
        List<Alumno> alumnos = api.todosLosAlumnos();
        Semaphore permisos = new Semaphore(A_LA_VEZ);
        Map<Alumno, Future<List<Calificacion>>> pendientes = new java.util.LinkedHashMap<>();
        // Un hilo virtual por alumno. El try cierra el ejecutor al final: espera a que terminen todos
        try (ExecutorService hilos = Executors.newVirtualThreadPerTaskExecutor()) {
            for (Alumno alumno : alumnos) {
                pendientes.put(alumno, hilos.submit(() -> {
                    permisos.acquire();
                    try {
                        return api.calificaciones(alumno.id());
                    } finally {
                        permisos.release();
                    }
                }));
            }
        }
        Map<Alumno, List<Calificacion>> porAlumno = new java.util.LinkedHashMap<>();
        for (var pendiente : pendientes.entrySet()) {
            // get() ya no espera (el ejecutor se cerró); si una petición falló, aquí sale su excepción
            porAlumno.put(pendiente.getKey(), pendiente.getValue().get());
        }
        long ms = (System.nanoTime() - inicio) / 1_000_000;
        System.out.printf("%d alumnos, %d peticiones de calificaciones en %d ms%n", alumnos.size(), alumnos.size(), ms);
        return new Datos(porAlumno, alumnos.size(), ms);
    }
}
```

- **`newVirtualThreadPerTaskExecutor()`**: un hilo virtual por alumno. Cada uno espera su respuesta sin ocupar un hilo del sistema.
- El **`try`** con el ejecutor espera a que terminen **todas** antes de seguir: `close()` de un `ExecutorService` espera sus tareas.
- Un **`Semaphore`** con 8 permisos limita cuántas peticiones van a la vez. Los hilos virtuales son casi gratis para la app, pero cada petición le cuesta a la API y a su base de datos; con 2 000 alumnos, 2 000 peticiones simultáneas serían un ataque.
- **`Future.get()`** devuelve cada resultado. Si una petición falló, `get()` lanza su excepción (envuelta en `ExecutionException`) y el `Task` termina en `FAILED`: la pantalla lo muestra.

Todo esto corre dentro de un `Task` (con `EnFondo`, de la lección 6), así que la ventana sigue respondiendo mientras tanto.

## La gráfica

![Gráfica de barras con el promedio de 1° A, 1° B, 2° A, 2° B y 3° A; arriba, tres cifras: 13 alumnos, promedio general 8.2 y mejor grupo 2° B](/cursos/java/escritorio-con-javafx/l08-graficas.webp "Las cifras cuentan hasta su valor y las barras crecen; abajo, cuánto tardaron las 13 peticiones")

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaGraficas.java" en="escuela-escritorio@l08" fragmento
public PantallaGraficas(ClienteApi api) {
    getStyleClass().add("pantalla");

    Label titulo = new Label("Gráficas");
    titulo.getStyleClass().add("titulo");
    Label subtitulo = new Label("El promedio de cada grupo en el periodo");
    subtitulo.getStyleClass().add("subtitulo");
    Region espacio = new Region();
    HBox.setHgrow(espacio, Priority.ALWAYS);
    HBox encabezado = new HBox(new VBox(2, titulo, subtitulo), espacio, periodos());
    encabezado.setAlignment(Pos.CENTER_LEFT);

    // Las cifras: Bindings.format convierte el número (que se anima) en texto en cada cuadro
    HBox cifras = new HBox(16,
            cifra(Feather.USERS, "Alumnos", Bindings.format("%.0f", alumnos)),
            cifra(Feather.TRENDING_UP, "Promedio general", Bindings.format("%.1f", general)),
            cifra(Feather.AWARD, "Mejor grupo", mejor.textProperty()));

    grupos.setAutoRanging(false);
    grafica.getData().add(serie);
    grafica.setLegendVisible(false);
    grafica.setAnimated(true);
    grafica.setCategoryGap(48);
    calificaciones.setLabel("Promedio");
    VBox tarjeta = new VBox(grafica);
    tarjeta.getStyleClass().addAll("tarjeta", "tarjeta-grafica");
    VBox.setVgrow(grafica, Priority.ALWAYS);
    VBox.setVgrow(tarjeta, Priority.ALWAYS);
    detalle.getStyleClass().add("secundario");

    getChildren().addAll(encabezado, cifras, tarjeta, detalle);
    EnFondo.ejecutar(() -> Promedios.descargar(api), descargados -> {
        datos = descargados;
        detalle.setText("%d alumnos · %d peticiones en hilos virtuales (a lo más 8 a la vez) · %d ms"
                .formatted(datos.porAlumno().size(), datos.peticiones(), datos.milisegundos()));
        mostrar(1);
    }, error -> detalle.setText("No se pudieron descargar: " + error.getMessage()));
}
```

Un **`BarChart<String, Number>`** tiene dos ejes: un **`CategoryAxis`** con los grupos («1° A», «1° B»…) y un **`NumberAxis`** de 0 a 10, de uno en uno. Los datos van en una **serie** (`XYChart.Series`), que es una lista de puntos (`XYChart.Data`, un par x, y). Con `setAnimated(true)`, la gráfica anima los cambios de sus datos.

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaGraficas.java" en="escuela-escritorio@l08" fragmento
/**
 * Pone los promedios en la gráfica. Si la barra de un grupo ya existe, solo se cambia su valor: con animated = true
 * la gráfica la estira o la encoge sola. Las barras nuevas empiezan en 0 y crecen.
 */
private void mostrar(int periodo) {
    Map<String, Double> promedios = datos.porGrupo(periodo);
    // Las categorías del eje X, puestas a mano y en orden (si el eje las adivina mientras las barras se animan,
    // puede dejar algunas sin etiqueta)
    grupos.getCategories().setAll(promedios.keySet());
    serie.getData().removeIf(barra -> !promedios.containsKey(barra.getXValue()));
    promedios.forEach((grupo, promedio) -> {
        XYChart.Data<String, Number> barra = serie.getData().stream()
                .filter(b -> b.getXValue().equals(grupo)).findFirst()
                .orElseGet(() -> {
                    XYChart.Data<String, Number> nueva = new XYChart.Data<>(grupo, 0);
                    serie.getData().add(nueva);
                    return nueva;
                });
        barra.setYValue(promedio);
    });
    serie.getData().sort(Comparator.comparing(XYChart.Data::getXValue));
    Animaciones.contar(alumnos, datos.porAlumno().size());
    Animaciones.contar(general, datos.general(periodo).orElse(0));
    mejor.setText(promedios.entrySet().stream().max(Map.Entry.comparingByValue())
            .map(Map.Entry::getKey).orElse("—"));
    if (promedios.isEmpty()) {
        detalle.setText("Todavía no hay calificaciones del periodo " + periodo);
    }
}
```

Al cambiar de periodo, las barras que ya existen **no se reemplazan**: se cambia su valor (`setYValue`) y la gráfica las estira o las encoge con una animación. Las nuevas se agregan en 0 y crecen. Las categorías del eje se ponen a mano, en orden: si el eje las adivina mientras las barras se animan, puede dejar alguna sin etiqueta (le pasó a esta pantalla en su primera versión).

La gráfica toma los colores del tema, y unas pocas reglas de CSS le quitan lo que sobra:

```css title="src/main/resources/com/tunombre/escritorio/vista/estilos.css" en="escuela-escritorio@l08" fragmento
.chart-bar {
    -fx-bar-fill: -color-accent-emphasis;
    -fx-background-radius: 8 8 0 0;
}

.chart-plot-background {
    -fx-background-color: transparent;
}

.chart-vertical-grid-lines {
    -fx-stroke: transparent;
}
```

## Animaciones, con moderación

```java title="src/main/java/com/tunombre/escritorio/vista/Animaciones.java" en="escuela-escritorio@l08"
package com.tunombre.escritorio.vista;

import javafx.animation.FadeTransition;
import javafx.animation.Interpolator;
import javafx.animation.KeyFrame;
import javafx.animation.KeyValue;
import javafx.animation.ParallelTransition;
import javafx.animation.Timeline;
import javafx.animation.TranslateTransition;
import javafx.application.Platform;
import javafx.beans.property.DoubleProperty;
import javafx.scene.Node;
import javafx.util.Duration;

/**
 * Las animaciones de la app, todas cortas. Si la persona pidió «reducir movimiento» en su sistema (en macOS:
 * Accesibilidad › Pantalla), se saltan: los cambios aparecen de inmediato.
 */
public final class Animaciones {

    private Animaciones() {
    }

    static boolean reducidas() {
        return Platform.getPreferences().isReducedMotion();
    }

    /** Aparecer subiendo un poco: opacidad de 0 a 1 y 12 px de desplazamiento, a la vez (ParallelTransition). */
    public static void entrar(Node nodo) {
        if (reducidas()) {
            return;
        }
        nodo.setOpacity(0);
        nodo.setTranslateY(12);
        FadeTransition opacidad = new FadeTransition(Duration.millis(220), nodo);
        opacidad.setToValue(1);
        TranslateTransition subir = new TranslateTransition(Duration.millis(220), nodo);
        subir.setToY(0);
        subir.setInterpolator(Interpolator.EASE_OUT);
        new ParallelTransition(opacidad, subir).play();
    }

    /** Desvanecer y, al terminar, lo que se pida (quitar el nodo, por ejemplo). */
    public static void salir(Node nodo, Runnable despues) {
        if (reducidas()) {
            despues.run();
            return;
        }
        FadeTransition opacidad = new FadeTransition(Duration.millis(180), nodo);
        opacidad.setToValue(0);
        opacidad.setOnFinished(e -> despues.run());
        opacidad.play();
    }

    /**
     * Un número que cuenta hasta su valor: una Timeline cambia la propiedad de su valor actual al nuevo en 700 ms.
     * La etiqueta que lo muestra está enlazada a la propiedad, así que se repinta en cada cuadro.
     */
    public static void contar(DoubleProperty numero, double hasta) {
        if (reducidas()) {
            numero.set(hasta);
            return;
        }
        new Timeline(new KeyFrame(Duration.millis(700), new KeyValue(numero, hasta, Interpolator.EASE_OUT))).play();
    }
}
```

JavaFX anima **propiedades**: una animación cambia el valor de una propiedad poco a poco, cuadro por cuadro.

- **`FadeTransition`** anima la opacidad; **`TranslateTransition`**, la posición. Una **`ParallelTransition`** corre varias a la vez (y una `SequentialTransition`, una tras otra). Cada pantalla nueva entra así, en 220 ms; los avisos de la lección 7 también.
- **`Timeline`** con un **`KeyFrame`** anima **cualquier** propiedad numérica: «en 700 ms, esta propiedad debe valer tanto». Las cifras de arriba de la gráfica son `DoubleProperty` animadas así, y sus etiquetas están enlazadas con `Bindings.format("%.1f", …)`, de modo que se repintan en cada cuadro: el número **cuenta** hasta su valor.
- Un **`Interpolator`** decide el ritmo: `EASE_OUT` empieza rápido y frena al final, que se siente natural.

> [!consejo] Reducir movimiento
> Hay personas a quienes las animaciones marean o distraen, y lo dicen en su sistema (en macOS: Configuración › Accesibilidad › Pantalla › Reducir movimiento). JavaFX lo informa con `Platform.getPreferences().isReducedMotion()`, y `Animaciones` lo respeta: con la opción activa, los cambios son inmediatos. Es una línea por animación y la app se vuelve usable para más gente.

En la consola, la carga de las gráficas dice cuánto tardó (en esta computadora, con 13 alumnos):

```consola
13 alumnos, 13 peticiones de calificaciones en 63 ms
```

> [!resumen] En resumen
>
> Una tabla editable usa **`TextFieldTableCell`** con un **`StringConverter`** y recibe cada cambio en `setOnEditCommit`; el **guardado optimista** muestra el valor de inmediato y lo regresa si la API falla. El promedio de cada fila es un **binding** que la celda observa. Las calificaciones de todos los alumnos se piden **en paralelo**, un hilo virtual por alumno, con un **`Semaphore`** para no saturar la API. Un **`BarChart`** con un `CategoryAxis` y un `NumberAxis` muestra la serie y anima sus cambios. Las transiciones (`FadeTransition`, `TranslateTransition`, `Timeline`) animan propiedades, cortas y sutiles, y se saltan si el sistema pide **reducir movimiento**.

> [!ejercicio] Retos
>
> 1. Agrega una cuarta cifra, «Reprobados», con cuántos alumnos tienen promedio menor a 6 en el periodo, y anímala con `Animaciones.contar`.
> 2. Pon el valor encima de cada barra: después de agregar los datos, cada `XYChart.Data` tiene su nodo, la barra (`getNode()`): ponle encima un `Label` con el promedio.
> 3. Cambia el `Semaphore` a 1 permiso y compara el tiempo que imprime la consola. Luego a 13. ¿Cuál es la diferencia con la API en tu computadora, y cuál sería con una API lejos?

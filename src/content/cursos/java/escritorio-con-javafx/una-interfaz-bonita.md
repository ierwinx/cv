---
titulo: "Una interfaz bonita: temas, íconos y CSS"
resumen: "Del gris de los ejemplos clásicos a una app moderna: el tema Primer de AtlantaFX (claro y oscuro, recordado entre sesiones), íconos de Ikonli, CSS de JavaFX con las variables del tema, contenedores (`BorderPane`, `VBox`, `HBox`, `StackPane`), un menú lateral y una tabla con celdas propias. Y por qué la interfaz se arma en código y no con FXML."
minutos: 45
orden: 2
---

Si alguna vez viste una app de JavaFX de hace diez años, recuerdas el gris: botones con degradado, letra pequeña, todo apretado. Es **Modena**, el tema que JavaFX trae de fábrica. No hace falta quedarse con él: la apariencia de JavaFX sale entera de **CSS**, y basta otra hoja de estilos para que la app se vea como una de hoy. Al final de esta lección la ventana principal se ve así, en claro y en oscuro:

![La ventana principal en modo claro: menú lateral, buscador y la tabla de alumnos](/cursos/java/escritorio-con-javafx/l02-claro.webp "Modo claro, con el tema Primer Light de AtlantaFX")

![La misma ventana en modo oscuro](/cursos/java/escritorio-con-javafx/l02-oscuro.webp "Modo oscuro: el mismo CSS, otro tema")

## Las dependencias

```kotlin title="build.gradle.kts" en="escuela-escritorio@l02" fragmento
dependencies {
    // AtlantaFX: temas modernos para JavaFX (claros y oscuros), más algunos controles que JavaFX no trae
    implementation("io.github.mkpaz:atlantafx-base:3.0.0")
    // Ikonli: íconos de fuentes tipográficas como nodos de JavaFX; Feather es un juego de íconos de línea fina
    implementation("org.kordamp.ikonli:ikonli-javafx:12.4.0")
    implementation("org.kordamp.ikonli:ikonli-feather-pack:12.4.0")
}
```

- **AtlantaFX** es una colección de temas modernos para JavaFX: **Primer** (el de GitHub), **Nord** y **Cupertino**, cada uno en claro y oscuro, y **Dracula**, más controles que JavaFX no trae (un interruptor, campos con ícono, notificaciones). La 3.0.0 salió en septiembre de 2026.
- **Ikonli** convierte las fuentes de íconos en nodos de JavaFX: `new FontIcon(Feather.USERS)` es un ícono que se escala sin pixelarse y se colorea con CSS. **Feather** es un juego de íconos de línea fina que combina con Primer.

Las tres bibliotecas son **módulos** de Java, así que van en `module-info.java`:

```java title="src/main/java/module-info.java" en="escuela-escritorio@l02"
/**
 * La app es un módulo de Java: dice qué necesita (requires) y qué deja ver (exports). JavaFX está hecho de
 * módulos, y así jlink podrá armar después un Java a la medida con solo lo que la app usa.
 */
module com.tunombre.escritorio {
    requires javafx.controls;
    // Recordar preferencias (como el tema) entre una vez y otra
    requires java.prefs;
    requires atlantafx.base;
    requires org.kordamp.ikonli.javafx;
    requires org.kordamp.ikonli.feather;

    // JavaFX crea la aplicación por reflexión: necesita ver el paquete donde está la clase que extiende Application
    exports com.tunombre.escritorio;
}
```

`java.prefs` es del JDK: lo usa el tema para recordar si elegiste claro u oscuro.

## El tema

```java title="src/main/java/com/tunombre/escritorio/vista/Tema.java" en="escuela-escritorio@l02"
package com.tunombre.escritorio.vista;

import atlantafx.base.theme.PrimerDark;
import atlantafx.base.theme.PrimerLight;
import atlantafx.base.theme.Theme;
import java.util.prefs.Preferences;
import javafx.application.Application;

/**
 * Claro u oscuro. Un tema de AtlantaFX es una hoja de estilos completa que reemplaza a Modena, la de JavaFX:
 * se pone como «user agent stylesheet» de toda la aplicación y cambia al instante, sin reabrir ventanas.
 */
public enum Tema {
    CLARO(new PrimerLight()),
    OSCURO(new PrimerDark());

    /** Las preferencias del usuario en el sistema (en macOS, un .plist en ~/Library/Preferences). */
    private static final Preferences PREFERENCIAS = Preferences.userNodeForPackage(Tema.class);

    private final Theme tema;

    Tema(Theme tema) {
        this.tema = tema;
    }

    public static void aplicar(Tema elegido) {
        Application.setUserAgentStylesheet(elegido.tema.getUserAgentStylesheet());
        PREFERENCIAS.put("tema", elegido.name());
    }

    /** El que se eligió la última vez (claro la primera). */
    public static Tema guardado() {
        try {
            return valueOf(PREFERENCIAS.get("tema", CLARO.name()));
        } catch (IllegalArgumentException e) {
            return CLARO;
        }
    }
}
```

Un tema de AtlantaFX es una hoja de estilos completa que **reemplaza** a Modena: `Application.setUserAgentStylesheet` la pone como base de toda la aplicación. Cambiarla en vivo repinta todas las ventanas abiertas al instante, sin reiniciar nada. Así funciona el interruptor de modo oscuro.

`Preferences` es la forma del JDK de guardar ajustes pequeños de un usuario, sin archivos propios: en macOS terminan en un `.plist` de `~/Library/Preferences`, en Windows en el registro y en Linux en `~/.java`. Se usan con `get` y `put`, como un mapa.

## La ventana principal

```java title="src/main/java/com/tunombre/escritorio/EscuelaEscritorio.java" en="escuela-escritorio@l02"
package com.tunombre.escritorio;

import com.tunombre.escritorio.vista.Tema;
import com.tunombre.escritorio.vista.Ventana;
import javafx.application.Application;
import javafx.scene.Scene;
import javafx.stage.Stage;

/** La aplicación: aplica el tema guardado y abre la ventana principal. */
public class EscuelaEscritorio extends Application {

    @Override
    public void start(Stage stage) {
        Tema.aplicar(Tema.guardado());
        Scene escena = new Scene(new Ventana(), 1100, 700);
        // Nuestros estilos van DESPUÉS del tema: así pueden ajustar lo que haga falta
        escena.getStylesheets().add(Ventana.class.getResource("estilos.css").toExternalForm());
        stage.setTitle("Escuela de escritorio");
        stage.setMinWidth(860);
        stage.setMinHeight(560);
        stage.setScene(escena);
        stage.show();
    }
}
```

Dos hojas de estilos: la del tema (de AtlantaFX, para toda la app) y **la nuestra**, que se agrega a la escena. La nuestra va después, así que gana cuando las dos dicen algo distinto del mismo control.

```java title="src/main/java/com/tunombre/escritorio/vista/Ventana.java" en="escuela-escritorio@l02"
package com.tunombre.escritorio.vista;

import javafx.scene.Node;
import javafx.scene.layout.BorderPane;
import javafx.scene.layout.StackPane;

/**
 * La ventana principal: el menú a la izquierda y, en el centro, la pantalla que se eligió. Un BorderPane tiene cinco
 * zonas (arriba, abajo, izquierda, derecha y centro); el centro se queda con todo el espacio que sobra.
 */
public class Ventana extends BorderPane {

    private final StackPane contenido = new StackPane();

    public Ventana() {
        setLeft(new MenuLateral(this::mostrar));
        setCenter(contenido);
    }

    public void mostrar(Node pantalla) {
        contenido.getChildren().setAll(pantalla);
    }
}
```

La ventana es un **`BorderPane`**: el menú en la zona izquierda y, en el centro, un `StackPane` donde se pone la pantalla que se eligió. El centro de un `BorderPane` se queda con todo el espacio que sobra, así que la pantalla crece con la ventana.

## El menú lateral

```java title="src/main/java/com/tunombre/escritorio/vista/MenuLateral.java" en="escuela-escritorio@l02" fragmento
public MenuLateral(Consumer<Node> mostrar) {
    this.mostrar = mostrar;
    getStyleClass().add("menu-lateral");
    setPrefWidth(232);

    Label seccion = new Label("MENÚ");
    seccion.getStyleClass().add("seccion");

    ToggleButton alumnos = opcion(Feather.USERS, "Alumnos", PantallaAlumnos::new);
    ToggleButton calificaciones = opcion(Feather.EDIT_3, "Calificaciones",
            () -> new PantallaPendiente(Feather.EDIT_3, "Calificaciones", "Capturar las calificaciones de cada alumno."));
    ToggleButton graficas = opcion(Feather.BAR_CHART_2, "Gráficas",
            () -> new PantallaPendiente(Feather.BAR_CHART_2, "Gráficas", "Los promedios de cada grupo, de un vistazo."));

    // Que siempre haya una pantalla elegida: un segundo clic sobre la actual no la deselecciona
    pantallas.selectedToggleProperty().addListener((propiedad, antes, ahora) -> {
        if (ahora == null) {
            antes.setSelected(true);
        }
    });

    // Un Region vacío que crece: empuja el interruptor hasta abajo
    Region espacio = new Region();
    VBox.setVgrow(espacio, Priority.ALWAYS);

    getChildren().addAll(marca(), seccion, alumnos, calificaciones, graficas, espacio, interruptorDeTema());
    alumnos.setSelected(true);
}
```

- Cada opción es un **`ToggleButton`** (un botón que se queda presionado) y todas están en el mismo **`ToggleGroup`**: al elegir una, la anterior se suelta, como los botones de radio. Un `ToggleGroup` sí deja soltar la actual con un segundo clic; el *listener* lo impide volviendo a seleccionarla.
- Un **`Region` vacío con `Vgrow = ALWAYS`** crece hasta ocupar lo que sobra del `VBox` y empuja el interruptor hasta abajo. Es el «espaciador» de JavaFX: lo vas a usar seguido.

```java title="src/main/java/com/tunombre/escritorio/vista/MenuLateral.java" en="escuela-escritorio@l02" fragmento
/** Un botón del menú. La pantalla se crea al elegirla (Supplier), no antes. */
private ToggleButton opcion(Feather icono, String texto, Supplier<Node> pantalla) {
    ToggleButton boton = new ToggleButton(texto, new FontIcon(icono));
    boton.getStyleClass().add("opcion-menu");
    boton.setMaxWidth(Double.MAX_VALUE);
    boton.setToggleGroup(pantallas);
    boton.selectedProperty().addListener((propiedad, antes, elegido) -> {
        if (elegido) {
            mostrar.accept(pantalla.get());
        }
    });
    return boton;
}
```

La pantalla se crea **al elegirla**, no antes: cada opción guarda un `Supplier<Node>` (una receta), no la pantalla ya hecha. Así no se cargan datos de pantallas que nadie abrió.

## CSS de JavaFX

Los estilos propios están en `src/main/resources/com/tunombre/escritorio/vista/estilos.css`, junto a la clase `Ventana` (por eso `Ventana.class.getResource("estilos.css")` la encuentra). Un trozo:

```css title="src/main/resources/com/tunombre/escritorio/vista/estilos.css" en="escuela-escritorio@l02" fragmento
/* El menú de la izquierda */
.menu-lateral {
    -fx-background-color: -color-bg-subtle;
    -fx-border-color: -color-border-default;
    -fx-border-width: 0 1 0 0;
    -fx-padding: 22 14 18 14;
    -fx-spacing: 4;
}

.marca-icono {
    -fx-background-color: -color-accent-emphasis;
    -fx-background-radius: 10;
    -fx-min-width: 38;
    -fx-min-height: 38;
    -fx-max-width: 38;
    -fx-max-height: 38;
}

.marca-icono .ikonli-font-icon {
    -fx-icon-color: -color-fg-emphasis;
    -fx-icon-size: 18;
}

.marca-nombre {
    -fx-font-size: 16px;
    -fx-font-weight: bold;
}

.marca-rol {
    -fx-text-fill: -color-fg-muted;
    -fx-font-size: 12px;
}

.seccion {
    -fx-text-fill: -color-fg-subtle;
    -fx-font-size: 11px;
    -fx-font-weight: bold;
    -fx-padding: 22 10 6 10;
}

.opcion-menu {
    -fx-background-color: transparent;
    -fx-background-radius: 8;
    -fx-border-width: 0;
    -fx-padding: 9 12;
    -fx-alignment: center-left;
    -fx-graphic-text-gap: 12;
    -fx-text-fill: -color-fg-default;
}

.opcion-menu .ikonli-font-icon {
    -fx-icon-color: -color-fg-muted;
    -fx-icon-size: 17;
}

.opcion-menu:hover {
    -fx-background-color: -color-bg-default;
}

.opcion-menu:selected {
    -fx-background-color: -color-accent-subtle;
    -fx-text-fill: -color-accent-fg;
    -fx-font-weight: bold;
}

.opcion-menu:selected .ikonli-font-icon {
    -fx-icon-color: -color-accent-fg;
```

El CSS de JavaFX se parece al de la web, con tres diferencias:

1. Las propiedades llevan el prefijo **`-fx-`**: `-fx-background-color`, `-fx-padding`, `-fx-font-size`. Los íconos de Ikonli agregan las suyas (`-fx-icon-color`, `-fx-icon-size`).
2. Los selectores son **clases de estilo** que tú pones en el código (`getStyleClass().add("opcion-menu")`) y **pseudoclases** de cada control: `:hover`, `:selected`, `:focused`, `:disabled`.
3. Se pueden usar **variables**: el tema define una paleta con nombres como `-color-bg-subtle`, `-color-fg-muted` o `-color-accent-fg`, y aquí se usan en lugar de colores fijos.

> [!consejo] Por qué los colores son variables
> `-color-accent-subtle` es azul muy claro en Primer Light y azul muy oscuro en Primer Dark. Como nuestro CSS nunca escribe un `#e3f2fd`, el modo oscuro funciona **sin una sola regla extra**: al cambiar de tema cambian los valores de las variables y todo se repinta. Las variables de AtlantaFX vienen de [Primer](https://primer.style/), el sistema de diseño de GitHub: `-color-fg-*` para texto, `-color-bg-*` para fondos, `-color-border-*`, y por cada color (`accent`, `success`, `danger`…) sus versiones `-emphasis`, `-muted`, `-subtle` y `-fg`.

## La tabla de alumnos

Todavía con datos de ejemplo (en la lección 4 llegan de la API). La pantalla combina contenedores:

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l02" fragmento
public PantallaAlumnos() {
    getStyleClass().add("pantalla");
    tabla.setItems(FXCollections.observableArrayList(DatosDeEjemplo.alumnos()));
    configurarTabla();

    VBox tarjeta = new VBox(tabla);
    tarjeta.getStyleClass().add("tarjeta");
    VBox.setVgrow(tabla, Priority.ALWAYS);
    VBox.setVgrow(tarjeta, Priority.ALWAYS);

    getChildren().addAll(encabezado(), barra(), tarjeta);
}
```

Una **tarjeta** (un `VBox` con fondo, borde y esquinas redondeadas por CSS) envuelve a la tabla. `VBox.setVgrow(…, Priority.ALWAYS)` hace que la tarjeta crezca hacia abajo y que la tabla crezca dentro de ella.

Lo interesante es cómo se pinta cada celda. Un `TableView` no tiene filas fijas: crea solo las que caben en pantalla y las **recicla** al desplazarse. Por eso no se le dan nodos, sino dos fábricas:

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l02" fragmento
private void configurarTabla() {
    TableColumn<Alumno, Alumno> alumno = new TableColumn<>("Alumno");
    // Cada celda recibe el alumno completo y decide cómo pintarlo
    alumno.setCellValueFactory(fila -> new ReadOnlyObjectWrapper<>(fila.getValue()));
    alumno.setCellFactory(columna -> new CeldaDeAlumno());

    TableColumn<Alumno, String> grupo = new TableColumn<>("Grupo");
    grupo.setCellValueFactory(fila -> new ReadOnlyObjectWrapper<>(fila.getValue().gradoYGrupo()));
    grupo.setCellFactory(columna -> new CeldaDePildora());

    TableColumn<Alumno, String> nacimiento = new TableColumn<>("Fecha de nacimiento");
    nacimiento.setCellValueFactory(fila -> new ReadOnlyObjectWrapper<>(FECHA.format(fila.getValue().fechaNacimiento())));

    tabla.getColumns().setAll(java.util.List.of(alumno, grupo, nacimiento));
    // Las columnas se reparten el ancho de la tabla (sin barra horizontal)
    tabla.setColumnResizePolicy(TableView.CONSTRAINED_RESIZE_POLICY_FLEX_LAST_COLUMN);
    tabla.setFixedCellSize(56);
    tabla.getStyleClass().add(Styles.STRIPED);
}
```

- **`setCellValueFactory`**: qué **dato** va en la celda de cada fila. En la columna «Alumno» es el alumno completo.
- **`setCellFactory`**: qué **celda** lo pinta. Por omisión, una que muestra el `toString()`; la nuestra pinta las iniciales en un círculo, el nombre y la matrícula:

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l02" fragmento
private static class CeldaDeAlumno extends TableCell<Alumno, Alumno> {
    @Override
    protected void updateItem(Alumno alumno, boolean vacia) {
        super.updateItem(alumno, vacia);
        if (vacia || alumno == null) {
            setGraphic(null);
            return;
        }
        Label iniciales = new Label(alumno.iniciales());
        iniciales.getStyleClass().add("avatar");
        Label nombre = new Label(alumno.nombreCompleto());
        nombre.getStyleClass().add("nombre");
        Label matricula = new Label(alumno.matricula());
        matricula.getStyleClass().add("secundario");
        VBox textos = new VBox(nombre, matricula);
        textos.setAlignment(Pos.CENTER_LEFT);
        HBox contenido = new HBox(12, iniciales, textos);
        contenido.setAlignment(Pos.CENTER_LEFT);
        setGraphic(contenido);
    }
}
```

`updateItem` se llama cada vez que la celda recibe otro alumno (al desplazarse, al filtrar). **Siempre** se llama a `super.updateItem` y se limpia la celda si está vacía; si no, una celda reciclada sigue mostrando al alumno anterior.

## ¿FXML o código?

JavaFX tiene dos formas de describir una pantalla: **FXML**, un XML con la estructura que se edita a mano o con Scene Builder (un editor visual), o **código Java**, como aquí. En este módulo la interfaz se arma en código:

| | FXML | Código |
| --- | --- | --- |
| La estructura se ve | Como árbol de etiquetas | Como llamadas a constructores |
| Errores de nombres | Al correr (un `fx:id` mal escrito) | Al compilar |
| Partes que se repiten | Con `fx:include` | Con un método o una clase |
| Celdas, *bindings*, eventos | En el controlador, aparte | En el mismo lugar |
| Editor visual | Scene Builder | No hay |

Con FXML se escribe la estructura en un archivo y el comportamiento en otro (el controlador), unidos por nombres que el compilador no revisa. Esta app tiene poco diseño fijo y mucho comportamiento: celdas que pintan datos, controles enlazados a propiedades y pantallas que se crean al vuelo. En código, todo eso queda en un solo lugar, el IDE lo puede refactorizar y los errores salen al compilar. FXML conviene cuando un diseñador arma las pantallas con Scene Builder.

> [!resumen] En resumen
>
> La apariencia de JavaFX sale de **CSS**. Un tema de **AtlantaFX** (`setUserAgentStylesheet`) reemplaza a Modena y cambia en vivo; `Preferences` recuerda cuál eligió la persona. Los estilos propios usan **clases de estilo**, **pseudoclases** y las **variables de color del tema**, así que el modo oscuro sale gratis. **Ikonli** da íconos que se escalan y se colorean con CSS. Las pantallas combinan `BorderPane`, `VBox`, `HBox` y `StackPane`, con un `Region` que crece como espaciador. Un `TableView` recicla sus celdas: `setCellValueFactory` dice el dato y `setCellFactory` la celda que lo pinta.

> [!ejercicio] Retos
>
> 1. Cambia el tema a `CupertinoLight` y `CupertinoDark` (están en `atlantafx.base.theme`). ¿Qué cambia sin tocar `estilos.css`?
> 2. Agrega una cuarta opción al menú, «Docentes», con el ícono `Feather.BRIEFCASE` y una `PantallaPendiente`.
> 3. Haz que la píldora del grupo tenga un color distinto por grado: agrega la clase `grado-1`, `grado-2`… en `CeldaDePildora` y escribe sus reglas con `-color-success-subtle`, `-color-warning-subtle` y otras variables del tema.

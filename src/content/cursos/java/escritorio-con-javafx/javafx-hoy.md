---
titulo: "JavaFX hoy: el proyecto y la primera ventana"
resumen: "Qué es JavaFX en 2026 (OpenJFX 27, fuera del JDK), un proyecto con Gradle y el plugin de OpenJFX, la app como módulo de Java, la primera ventana con `Stage`, `Scene` y nodos, y el ciclo de vida de `Application`: `init`, `start` y `stop`, cada uno en su hilo."
minutos: 30
orden: 1
---

La escuela ya tiene una API REST (`escuela-api`, del módulo de APIs) que cualquier programa puede usar con un token. En este módulo construyes uno de esos programas: **Escuela de escritorio**, la app que usa la dirección en su computadora para ver a los alumnos, capturar calificaciones y revisar los promedios de cada grupo. Una ventana de verdad, con menú, tablas, formularios y gráficas, que se instala con un `.dmg` como cualquier otra app.

Así se verá al final del módulo:

![La app terminada, en modo oscuro: el menú a la izquierda y las gráficas de los promedios](/cursos/java/escritorio-con-javafx/l09-oscuro.webp "Escuela de escritorio al terminar el módulo: menú, cifras y la gráfica de promedios por grupo")

## Qué es JavaFX hoy

**JavaFX** es la biblioteca para hacer interfaces gráficas de escritorio con Java: ventanas, botones, tablas, gráficas, animaciones, todo dibujado con la tarjeta de video. Durante años vino dentro del JDK; desde Java 11 es un proyecto aparte, **OpenJFX**, con su propio calendario: sale una versión cada seis meses, igual que Java, y la de hoy es la **27**. Se baja de Maven Central como cualquier otra dependencia.

| | Swing | JavaFX |
| --- | --- | --- |
| Dónde vive | Dentro del JDK (`java.desktop`) | Aparte: OpenJFX, en Maven Central |
| Estilos | Código y *look and feel* | **CSS** (con propiedades `-fx-…`) |
| Dibujo | Java 2D | Con aceleración de la tarjeta de video |
| Datos y pantalla | A mano | **Propiedades y *binding***: la pantalla se actualiza sola |
| Gráficas, animación | Bibliotecas externas | Incluidas |

Swing sigue en el JDK y funciona, pero ya no recibe funciones nuevas. Para una app nueva, JavaFX.

> [!nota] ¿Y no sería mejor una página web?
> Muchas veces, sí. Una app de escritorio conviene cuando se usa todo el día en la misma computadora, necesita el sistema de archivos, la impresora o funcionar sin red, o cuando la quieres en el Dock con su ícono. Aquí la hacemos porque también es la mejor forma de ver un **cliente** de la API que tú mismo escribiste: todo lo que aprendiste del lado del servidor (tokens, paginación, Problem Details) ahora se ve desde el otro lado.

## El proyecto

Un proyecto nuevo, `escuela-escritorio`, junto a `escuela-api`. Con Gradle, como todos los del curso:

```kotlin title="settings.gradle.kts" en="escuela-escritorio@l01"
rootProject.name = "escuela-escritorio"
```

```kotlin title="build.gradle.kts" en="escuela-escritorio@l01"
plugins {
    application
    // El plugin de OpenJFX: baja los JAR de JavaFX de tu sistema operativo y los pone en el module path
    id("org.openjfx.javafxplugin") version "0.1.0"
}

group = "com.tunombre"
version = "1.0.0"
description = "Escuela de escritorio: la app de la dirección, cliente de escuela-api"

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(27)
    }
}

repositories {
    mavenCentral()
}

javafx {
    version = "27.0.1.1"
    modules("javafx.controls")
}

application {
    // La app es un módulo (src/main/java/module-info.java): se arranca por módulo y clase
    mainModule = "com.tunombre.escritorio"
    mainClass = "com.tunombre.escritorio.EscuelaEscritorio"
    // JavaFX carga sus bibliotecas nativas (gráficos, ventanas): sin esto, Java 27 lo advierte en cada arranque
    applicationDefaultJvmArgs = listOf("--enable-native-access=javafx.graphics")
}
```

Lo nuevo es el **plugin de OpenJFX**. Los JAR de JavaFX traen código nativo (el que habla con el sistema de ventanas y la tarjeta de video), así que hay uno distinto para cada sistema: `javafx-graphics-27.0.1.1-mac-aarch64.jar`, `…-win.jar`, `…-linux.jar`. El plugin elige el de tu computadora y pone los módulos de JavaFX en el *module path*. En `javafx { }` dices la versión y qué módulos usas: `javafx.controls` (botones, tablas, gráficas…) ya trae consigo `javafx.graphics` y `javafx.base`.

> [!aviso] Sin el plugin no funciona
> Si escribes la dependencia a mano (`implementation("org.openjfx:javafx-controls:27.0.1.1")`), Gradle baja un JAR **vacío**, sin clasificador de sistema operativo, y la app no arranca: `module not found: javafx.controls`. El plugin es lo que agrega el `mac-aarch64`, `win` o `linux` correcto.

La última línea quita una advertencia: desde Java 24, una biblioteca que carga código nativo debe tener permiso explícito (`--enable-native-access`), y JavaFX carga el suyo desde `javafx.graphics`.

## La app es un módulo

```java title="src/main/java/module-info.java" en="escuela-escritorio@l01"
/**
 * La app es un módulo de Java: dice qué necesita (requires) y qué deja ver (exports). JavaFX está hecho de
 * módulos, y así jlink podrá armar después un Java a la medida con solo lo que la app usa.
 */
module com.tunombre.escritorio {
    requires javafx.controls;

    // JavaFX crea la aplicación por reflexión: necesita ver el paquete donde está la clase que extiende Application
    exports com.tunombre.escritorio;
}
```

En el módulo de Java moderno viste los **módulos**: un `module-info.java` que dice qué necesita la app y qué deja ver. JavaFX está hecho de módulos y funciona mejor desde uno: así, en la última lección, `jlink` puede armar un Java a la medida con solo lo que la app usa, y el instalador pesa mucho menos.

`exports` hace falta porque **JavaFX crea tu aplicación por reflexión**: tú no escribes `new EscuelaEscritorio()`, lo hace `Application.launch`, y para eso necesita ver el paquete.

## La primera ventana

```java title="src/main/java/com/tunombre/escritorio/EscuelaEscritorio.java" en="escuela-escritorio@l01"
package com.tunombre.escritorio;

import javafx.application.Application;
import javafx.geometry.Insets;
import javafx.geometry.Pos;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.Label;
import javafx.scene.layout.VBox;
import javafx.stage.Stage;

/**
 * La aplicación. JavaFX la crea y llama a sus métodos en este orden: init() → start() → (la ventana abierta) → stop().
 */
public class EscuelaEscritorio extends Application {

    private int clics;

    /** Antes de que exista la interfaz, en un hilo aparte: aquí no se puede crear ninguna ventana. */
    @Override
    public void init() {
        System.out.println("init() en el hilo " + Thread.currentThread().getName());
    }

    /**
     * Ya en el hilo de la interfaz (JavaFX Application Thread). El Stage es la ventana; la Scene, lo que hay
     * adentro: un árbol de nodos (contenedores, etiquetas, botones…).
     */
    @Override
    public void start(Stage ventana) {
        System.out.println("start() en el hilo " + Thread.currentThread().getName());

        Label titulo = new Label("Escuela de escritorio");
        titulo.setStyle("-fx-font-size: 24px; -fx-font-weight: bold;");
        Label contador = new Label("Todavía no hay clics");
        Button boton = new Button("Haz clic");
        // Lo que pasa al hacer clic: una lambda que JavaFX llama en el hilo de la interfaz
        boton.setOnAction(evento -> {
            clics++;
            contador.setText(clics == 1 ? "1 clic" : clics + " clics");
        });

        // Un VBox acomoda a sus hijos uno debajo de otro, con 12 píxeles entre ellos
        VBox raiz = new VBox(12, titulo, contador, boton);
        raiz.setAlignment(Pos.CENTER);
        raiz.setPadding(new Insets(24));

        ventana.setTitle("Escuela de escritorio");
        ventana.setScene(new Scene(raiz, 480, 320));
        ventana.show();
    }

    /** Al cerrar la última ventana: el lugar para guardar lo pendiente y cerrar conexiones. */
    @Override
    public void stop() {
        System.out.println("stop(): " + clics + " clics en total");
    }
}
```

Una app de JavaFX es una clase que **extiende `Application`**. No lleva `main`: el plugin de Gradle la arranca con `Application.launch`, que prepara JavaFX y llama a tus métodos.

Las piezas de cualquier pantalla de JavaFX:

| Pieza | Qué es | Aquí |
| --- | --- | --- |
| `Stage` | La ventana del sistema operativo: título, tamaño, botones de cerrar | `ventana` |
| `Scene` | Lo que hay adentro de la ventana, con su tamaño | `new Scene(raiz, 480, 320)` |
| Nodos | Un árbol: contenedores (*layouts*) con controles adentro | `VBox` con dos `Label` y un `Button` |

Los **contenedores** acomodan a sus hijos: `VBox` uno debajo de otro, `HBox` uno al lado de otro, `BorderPane` en cinco zonas, `GridPane` en una cuadrícula, `StackPane` uno encima de otro. En la siguiente lección los combinas para la ventana principal.

`setOnAction` recibe una lambda que JavaFX llama **en el hilo de la interfaz** cada vez que alguien hace clic. Ahí se puede cambiar cualquier control: `contador.setText(…)`.

Para correrla:

```consola
$ ./gradlew -q run
init() en el hilo JavaFX-Launcher
start() en el hilo JavaFX Application Thread
stop(): 2 clics en total
```

![La primera ventana: un título, el contador y el botón](/cursos/java/escritorio-con-javafx/l01-ventana.webp "La primera ventana, después de dos clics")

La última línea aparece al cerrar la ventana.

## El ciclo de vida y sus hilos

La salida muestra algo importante: los métodos no corren todos en el mismo hilo.

1. **`init()`** corre en el hilo `JavaFX-Launcher`, antes de que exista la interfaz. Sirve para preparar cosas lentas (leer configuración), pero **no** puede crear ventanas (`Stage`) ni escenas (`Scene`).
2. **`start(Stage)`** corre en el **JavaFX Application Thread**, el hilo de la interfaz. Todo lo que toca la pantalla (crear nodos, cambiar textos, abrir ventanas) debe pasar en este hilo.
3. **`stop()`** corre al cerrar la última ventana (o al llamar a `Platform.exit()`). Es el lugar para cerrar conexiones y guardar lo pendiente.

> [!consejo] La regla de oro de JavaFX
> **Un solo hilo toca la interfaz**: el JavaFX Application Thread. Él dibuja, atiende los clics y corre tus manejadores de eventos. Si lo ocupas en algo lento (una petición a la red), la ventana se congela: no se repinta ni responde. En la lección 5 ves cómo hacer el trabajo lento en otros hilos sin romper esta regla.

> [!resumen] En resumen
>
> JavaFX es la biblioteca de interfaces de escritorio de Java; desde Java 11 vive aparte, como **OpenJFX** (hoy la 27), y se baja de Maven Central. El **plugin de OpenJFX** para Gradle elige los JAR de tu sistema operativo. La app es un **módulo** que exporta su paquete para que JavaFX la cree por reflexión. Una app extiende **`Application`**: `init()` prepara, `start(Stage)` arma la ventana (un `Stage` con una `Scene` y un árbol de nodos) y `stop()` cierra. Todo lo que toca la interfaz pasa en el **JavaFX Application Thread**.

> [!ejercicio] Retos
>
> 1. Agrega un botón «Reiniciar» que regrese el contador a cero. Ponlo al lado del otro con un `HBox` dentro del `VBox`.
> 2. Cambia `ventana.setResizable(false)` y `ventana.setAlwaysOnTop(true)`. ¿Qué otras propiedades tiene `Stage`?
> 3. Dentro de `init()`, crea un `new Label("hola")` y luego un `new Stage()`. ¿Cuál de los dos falla, y con qué mensaje? (La documentación de `Application.init` lo dice.)

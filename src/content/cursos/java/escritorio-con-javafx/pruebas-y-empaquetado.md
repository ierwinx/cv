---
titulo: "Pruebas de la interfaz y el instalador"
resumen: "Probar pantallas de verdad sin abrir ventanas, con la plataforma Headless de JavaFX y JUnit (y por qué no TestFX), y convertir la app en un instalador: `jlink` arma un Java a la medida con solo los módulos que usa, `jpackage` lo empaca en un `.dmg` (o `.msi`, `.deb`, `.rpm` en cada sistema), un problema real con Ikonli resuelto en Gradle, y qué falta para repartirla: firma y notarización."
minutos: 45
orden: 9
---

La app está completa. Quedan dos cosas para que deje de ser «el proyecto que corro con Gradle» y sea una app de verdad: **pruebas** que revisen sus pantallas sin que nadie haga clic, y un **instalador** que cualquiera pueda abrir sin tener Java.

## Probar la interfaz sin ventanas

Las pruebas de las lecciones 3, 6 y 7 revisan el modelo y el cliente: no arrancan JavaFX. Pero también conviene probar una **pantalla**: que el botón se active cuando debe, que el aviso aparezca, que la contraseña se borre. Eso necesita JavaFX funcionando, con controles, escenas y su hilo.

### ¿Y TestFX?

**TestFX** es la biblioteca clásica para eso: mueve el ratón y teclea sobre ventanas de verdad. Su última versión, la 4.0.18, es de febrero de 2024 (lo dice Maven Central el día que se escribe esto), y abrir ventanas reales en las pruebas tiene problemas: necesitan una pantalla (en un servidor de integración continua no hay) y cualquier ventana que se cruce les roba el foco.

JavaFX 27 trae algo mejor para la mayoría de los casos: una **plataforma Headless**, que hace todo lo que hace JavaFX (escenas, controles, CSS, su hilo, `Task`) pero **sin abrir ventanas**: dibuja en memoria. Se elige con dos propiedades del sistema al arrancar la JVM de las pruebas:

```kotlin title="build.gradle.kts" en="escuela-escritorio@l09" fragmento
tasks.test {
    useJUnitPlatform()
    // Las pruebas de la interfaz corren sin ventanas: la plataforma Headless de JavaFX dibuja en memoria
    jvmArgs("-Dglass.platform=Headless", "-Dprism.order=sw", "--enable-native-access=javafx.graphics")
    testLogging {
        events("passed", "skipped", "failed")
        exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
    }
}
```

- `glass.platform=Headless`: el sistema de ventanas (*Glass*) sin pantalla.
- `prism.order=sw`: el dibujo (*Prism*) por software, sin tarjeta de video.

Las capturas de este módulo se tomaron exactamente así: la app corriendo en la plataforma Headless y cada escena guardada como imagen con `Node.snapshot`.

### Una prueba de la pantalla de inicio de sesión

Para encontrar los controles, la pantalla les pone un `id` (como `data-testid` en la web):

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaDeInicio.java" en="escuela-escritorio@l09" fragmento
// Los id sirven para encontrar los controles con lookup("#correo"), como en las pruebas
correo.setId("correo");
contrasena.setId("contrasena");
mensaje.setId("mensaje");
correo.setText(guardado);
correo.setPromptText("nombre@escuela.local");
recordar.setSelected(!guardado.isEmpty());
contrasena.setPromptText("Tu contraseña");
contrasena.setRight(ojo());

Button entrar = new Button();
entrar.setId("entrar");
```

```java title="src/test/java/com/tunombre/escritorio/vista/PantallaDeInicioTest.java" en="escuela-escritorio@l09"
package com.tunombre.escritorio.vista;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import atlantafx.base.controls.Message;
import atlantafx.base.controls.PasswordTextField;
import com.tunombre.escritorio.api.ClienteApi;
import java.net.URI;
import java.util.concurrent.Callable;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import javafx.application.Platform;
import javafx.scene.Scene;
import javafx.scene.control.Button;
import javafx.scene.control.TextField;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * La pantalla de inicio de sesión, de verdad: JavaFX arranca (sin ventanas, con la plataforma Headless que se pide
 * en build.gradle.kts), se arma la Scene y se le escribe y se le hace clic como lo haría una persona.
 * Todo lo que toca controles corre en el hilo de JavaFX (enFx); la prueba espera en el suyo.
 */
class PantallaDeInicioTest {

    // Un puerto donde no hay nada: la conexión se rechaza al instante
    static final ClienteApi SIN_API = new ClienteApi(URI.create("http://localhost:1"));

    PantallaDeInicio pantalla;

    @BeforeAll
    static void arrancarJavaFx() {
        Platform.startup(() -> { });
    }

    @BeforeEach
    void armar() throws Exception {
        pantalla = enFx(() -> {
            PantallaDeInicio inicio = new PantallaDeInicio(SIN_API, null, usuario -> { });
            new Scene(inicio, 1100, 700);
            return inicio;
        });
    }

    @Test
    void elBotonSeActivaSoloConCorreoYContrasena() throws Exception {
        assertTrue(enFx(() -> boton().isDisabled()));

        enFx(() -> {
            campo("#correo").setText("direccion@escuela.local");
            return null;
        });
        assertTrue(enFx(() -> boton().isDisabled()));

        enFx(() -> {
            campo("#contrasena").setText("admin123");
            return null;
        });
        assertFalse(enFx(() -> boton().isDisabled()));
        assertEquals("Iniciar sesión", enFx(() -> boton().getText()));
    }

    @Test
    void sinLaApiDiceQueNoSePudoConectarYBorraLaContrasena() throws Exception {
        enFx(() -> {
            campo("#correo").setText("direccion@escuela.local");
            campo("#contrasena").setText("admin123");
            // fire(): lo mismo que un clic
            boton().fire();
            return null;
        });

        // La petición corre en otro hilo: se espera a que aparezca el aviso (a lo más 5 segundos)
        Message mensaje = esperar(() -> pantalla.lookup("#mensaje") instanceof Message m && m.isVisible() ? m : null);

        assertEquals("No se pudo iniciar sesión", enFx(mensaje::getTitle));
        assertTrue(enFx(mensaje::getDescription).startsWith("No se pudo conectar"));
        assertEquals("", enFx(() -> ((PasswordTextField) campo("#contrasena")).getPassword()));
        assertEquals("Iniciar sesión", enFx(() -> boton().getText()));
    }

    private Button boton() {
        return (Button) pantalla.lookup("#entrar");
    }

    private TextField campo(String id) {
        return (TextField) pantalla.lookup(id);
    }

    /** Corre algo en el hilo de JavaFX y espera su resultado. */
    static <T> T enFx(Callable<T> trabajo) throws Exception {
        CompletableFuture<T> resultado = new CompletableFuture<>();
        Platform.runLater(() -> {
            try {
                resultado.complete(trabajo.call());
            } catch (Exception e) {
                resultado.completeExceptionally(e);
            }
        });
        return resultado.get(5, TimeUnit.SECONDS);
    }

    /** Pregunta cada 50 ms hasta que la condición dé algo que no sea null. */
    static <T> T esperar(Callable<T> condicion) throws Exception {
        long limite = System.nanoTime() + TimeUnit.SECONDS.toNanos(5);
        while (System.nanoTime() < limite) {
            T valor = enFx(condicion);
            if (valor != null) {
                return valor;
            }
            Thread.sleep(50);
        }
        throw new AssertionError("No pasó en 5 segundos");
    }
}
```

- **`Platform.startup`** arranca JavaFX sin `Application`: crea su hilo y deja todo listo. Se llama una vez por JVM (`@BeforeAll`).
- **`enFx`** es la pieza central: los controles solo se tocan en el hilo de JavaFX, y la prueba corre en el de JUnit. `Platform.runLater` manda el trabajo al hilo de JavaFX y un `CompletableFuture` trae el resultado (o la excepción) de vuelta. Toda lectura o cambio de un control pasa por ahí.
- **`lookup("#entrar")`** busca un nodo por su `id` dentro del árbol, como `querySelector` en la web.
- **`fire()`** hace lo mismo que un clic: dispara el `onAction` del botón.
- **`esperar`** pregunta cada 50 ms hasta que se cumpla una condición. La petición corre en un hilo virtual y su resultado llega cuando llega; una prueba que no espera falla o pasa por suerte.
- La segunda prueba no necesita la API: usa un puerto donde no hay nada, así la conexión se rechaza al instante y se ve el camino del error completo, de punta a punta: clic, `Task` en otro hilo, falla, aviso en pantalla, contraseña borrada.

```consola
$ ./gradlew test --rerun --tests '*PantallaDeInicioTest' 2>&1 | grep -E "PASSED|FAILED|BUILD"
PantallaDeInicioTest > elBotonSeActivaSoloConCorreoYContrasena() PASSED
PantallaDeInicioTest > sinLaApiDiceQueNoSePudoConectarYBorraLaContrasena() PASSED
BUILD SUCCESSFUL in 2s
```

> [!nota] Qué no cubre esta forma de probar
> La plataforma Headless no tiene ratón ni teclado de verdad: `fire()` y `setText` cambian los controles directamente, sin pasar por el foco ni por los eventos de teclado. Para eso (atajos, orden del tabulador) haría falta una ventana real y un robot (`javafx.scene.robot.Robot`, que JavaFX también trae).

## El instalador

Para correr la app hoy hace falta Java 27, el proyecto y Gradle. Quien la use no tiene nada de eso. **`jpackage`**, que viene en el JDK, produce un instalador nativo:

| Sistema | Instalador | Se crea en |
| --- | --- | --- |
| macOS | `.dmg` o `.pkg` | Una Mac |
| Windows | `.msi` o `.exe` | Windows (con WiX Toolset instalado) |
| Linux | `.deb` o `.rpm` | Linux (Debian/Ubuntu o Fedora) |

`jpackage` **no** cruza sistemas: un `.msi` se crea en Windows. Por eso los proyectos que reparten las tres versiones las crean en tres máquinas, normalmente en integración continua. Este curso solo probó el `.dmg`.

### jlink: un Java a la medida

Adentro del instalador va un Java completo para la app, así quien la instala no necesita tener Java. Pero no **todo** Java: `jpackage` llama a **`jlink`** (lo viste en el módulo de módulos), que arma un Java con **solo los módulos que la app usa**. Para saber cuáles, lee el `module-info.java` de la app y los de sus dependencias. Por eso la app es un módulo desde la lección 1.

### El problema con Ikonli

El primer intento falló:

```consola
Error: Multiple modules contain non-empty package: OSGI-INF
```

Ikonli trae en tres de sus JAR una carpeta `OSGI-INF` (datos para OSGi, otro sistema de módulos que esta app no usa). En una imagen de `jlink`, cada carpeta de un módulo cuenta como un paquete, y **dos módulos no pueden tener el mismo paquete**. La solución: copiar los JAR sin esa carpeta antes de empacar.

```kotlin title="build.gradle.kts" en="escuela-escritorio@l09" fragmento
// Los módulos para jlink. Ikonli trae en tres de sus JAR una carpeta OSGI-INF (datos para OSGi, que esta app no usa).
// Para jlink cada carpeta es un paquete y dos módulos no pueden tener el mismo: se copian los JAR sin ella
val modulos = tasks.register("modulos") {
    dependsOn(tasks.installDist)
    val origen = layout.buildDirectory.dir("install/escuela-escritorio/lib")
    val destino = layout.buildDirectory.dir("modulos")
    inputs.dir(origen)
    outputs.dir(destino)
    doLast {
        val salida = destino.get().asFile
        salida.deleteRecursively()
        salida.mkdirs()
        origen.get().asFile.listFiles()!!.forEach { jar ->
            ZipInputStream(jar.inputStream()).use { entrada ->
                ZipOutputStream(salida.resolve(jar.name).outputStream()).use { copia ->
                    generateSequence { entrada.nextEntry }
                        .filterNot { it.name.startsWith("OSGI-INF/") }
                        .forEach { archivo ->
                            copia.putNextEntry(ZipEntry(archivo.name))
                            entrada.copyTo(copia)
                            copia.closeEntry()
                        }
                }
            }
        }
    }
}
```

Es una tarea de Gradle escrita a mano: lee cada JAR con `ZipInputStream` y lo copia entrada por entrada, saltando las de `OSGI-INF/`. Declara sus entradas y salidas (`inputs.dir`, `outputs.dir`) para que Gradle no la repita si nada cambió.

### La tarea del instalador

```kotlin title="build.gradle.kts" en="escuela-escritorio@l09" fragmento
// El instalador: jpackage arma un Java a la medida (con jlink, solo los módulos que la app usa) y lo empaca junto
// con la app. En macOS, un .dmg; en Windows, .msi; en Linux, .deb o .rpm. Cada sistema empaca el suyo
val jpackage = javaToolchains.launcherFor { languageVersion = JavaLanguageVersion.of(27) }
    .map { it.metadata.installationPath.file("bin/jpackage") }

tasks.register<Exec>("instalador") {
    group = "distribution"
    description = "Crea el instalador de la app para este sistema operativo (build/instalador)"
    dependsOn(modulos)
    val lib = layout.buildDirectory.dir("modulos")
    val salida = layout.buildDirectory.dir("instalador")
    doFirst { delete(salida) }
    executable(jpackage.get().asFile)
    args(
        "--name", "Escuela",
        "--app-version", version.toString(),
        "--vendor", "Tu nombre",
        "--description", description.toString(),
        "--module-path", lib.get().asFile.path,
        "--module", "com.tunombre.escritorio/com.tunombre.escritorio.EscuelaEscritorio",
        "--java-options", "--enable-native-access=javafx.graphics",
        // Lo que jlink puede quitar del Java que va adentro: símbolos de depuración, encabezados y manuales
        "--jlink-options", "--strip-debug --no-header-files --no-man-pages",
        "--dest", salida.get().asFile.path,
    )
}
```

- `javaToolchains.launcherFor` encuentra el JDK 27 que usa el proyecto, y de ahí, `jpackage`. Así funciona aunque tu terminal tenga otro Java.
- `--module-path` y `--module` le dicen dónde están los módulos y cuál es la clase principal. Con eso, `jpackage` corre `jlink` por su cuenta.
- `--java-options` son las opciones de la JVM al abrir la app (la misma de la lección 1).
- `--jlink-options` quita del Java empacado lo que una app no necesita: símbolos de depuración, encabezados de C y manuales.

```consola
$ ./gradlew -q instalador
$ ls -lh build/instalador | tail -n +2
-rw-r--r--@ 1 ierwinx  staff    36M Dec 14 11:36 Escuela-1.0.0.dmg
```

Al abrir el `.dmg` aparece la app y un acceso a Aplicaciones, para arrastrarla. Adentro, `Escuela.app` pesa unos 105 MB: casi todo es el Java a la medida, con 18 módulos (`java.base`, `java.net.http`, `java.prefs`, los de JavaFX, Jackson, AtlantaFX, Ikonli y la app), contra los 65 del JDK 27 completo (que ni siquiera trae JavaFX). El `.dmg` va comprimido: 36 MB.

> [!aviso] Firma y notarización en macOS
> El `.dmg` que creaste funciona en tu Mac. En otra, macOS lo bloquea al abrirlo: Gatekeeper no abre apps descargadas que no estén **firmadas** con un certificado *Developer ID* de Apple y **notarizadas** (revisadas por Apple, que les pone un sello). Para repartirla:
>
> 1. Una cuenta del Apple Developer Program y un certificado «Developer ID Application».
> 2. `jpackage` firma con `--mac-sign` y `--mac-signing-key-user-name "Tu nombre (EQUIPO)"`.
> 3. Se manda a notarizar con `xcrun notarytool submit Escuela-1.0.0.dmg --wait …` y se le «engrapa» el sello con `xcrun stapler staple`.
>
> Windows tiene algo parecido (SmartScreen y la firma de código). Este curso no lo probó: requiere certificados de pago.

## Lo que construiste

![La app terminada, en modo oscuro, en la pantalla de gráficas del periodo 2](/cursos/java/escritorio-con-javafx/l09-oscuro.webp "Escuela de escritorio, completa")

Una app de escritorio que inicia sesión con tokens que se renuevan solos, lee y escribe en una API REST sin congelarse, valida en vivo y muestra los errores del servidor donde van, edita como una hoja de cálculo, dibuja gráficas con datos pedidos en paralelo, respeta el modo oscuro y la opción de reducir movimiento, tiene pruebas de su modelo, de su cliente y de sus pantallas, y se instala con un `.dmg`.

> [!resumen] En resumen
>
> La **plataforma Headless** de JavaFX (`glass.platform=Headless`, `prism.order=sw`) corre escenas y controles sin abrir ventanas: con `Platform.startup`, `Platform.runLater` y un `CompletableFuture`, una prueba de JUnit toca la interfaz en su hilo y espera los resultados de las tareas. **`jpackage`** crea el instalador nativo de cada sistema (en ese sistema) y usa **`jlink`** para empacar un Java con solo los módulos que la app declara. Dos módulos no pueden compartir un paquete: la carpeta `OSGI-INF` de Ikonli se quita con una tarea de Gradle. Para repartir en macOS hace falta **firmar** con un *Developer ID* y **notarizar** con Apple.

> [!ejercicio] Retos
>
> 1. Escribe una prueba de `DialogoAlumno`: ábrelo con un `ClienteApi` sin API, llena el formulario, presiona Guardar y comprueba que el diálogo **sigue abierto** y muestra «No se pudo guardar».
> 2. Dale ícono a la app: crea un `.icns` (en macOS, con `iconutil` a partir de imágenes de 16 a 1024 px) y pásalo con `--icon`.
> 3. Cambia `--type` a `app-image` y compara el tiempo y el tamaño contra el `.dmg`. ¿Para qué te serviría una imagen de app sin instalador?

---
titulo: "Qué es Gradle y por qué usarlo"
resumen: "Las herramientas de construcción automatizan compilar, descargar bibliotecas, probar y empaquetar. Conoce las ideas de Gradle (proyecto, tareas, plugins, dependencias, *wrapper* y *daemon*) y en qué se diferencia de Maven."
minutos: 10
orden: 5
---

En las lecciones anteriores hiciste a mano el trabajo de una herramienta de construcción: compilar con las opciones correctas, armar el JAR, descargar bibliotecas y sus dependencias, y escribir el *classpath* distinto en cada sistema. Hasta escribiste un script para no repetir comandos. **Gradle** es la versión profesional de ese script.

## Qué hace una herramienta de construcción

Una herramienta de construcción (*build tool*) se encarga de:

- **Compilar** todo el código con las opciones correctas, y solo lo que cambió.
- **Descargar las bibliotecas** que declares, con sus dependencias transitivas, y armar el *classpath*.
- **Correr las pruebas** automáticas y decirte cuáles fallaron.
- **Empaquetar**: el JAR, una distribución con scripts, un instalador.
- Hacerlo **igual en cualquier computadora**: la tuya, la de tu equipo y el servidor que publica la aplicación.

En Java hay dos herramientas principales: **Gradle** y **Maven**. Las dos usan Maven Central y las mismas coordenadas `group:artifact:version`. En este curso usamos Gradle: es la que usan Android y Kotlin, es más rápida (no repite trabajo ya hecho) y su archivo de configuración es código legible en lugar de XML. Spring Boot funciona igual de bien con las dos, y si algún día abres un proyecto con un `pom.xml`, es de Maven: las ideas son las mismas.

## Las ideas de Gradle

### Proyecto

Una carpeta con un archivo `build.gradle.kts` es un **proyecto** de Gradle. Ese archivo describe qué es (una aplicación, una biblioteca), qué bibliotecas usa y cómo se construye. Un proyecto grande puede tener varios subproyectos; el archivo `settings.gradle.kts` dice cuáles.

### Tareas

Todo lo que Gradle hace es una **tarea** (*task*): `compileJava` compila, `test` corre las pruebas, `jar` arma el JAR, `run` ejecuta el programa. Las tareas dependen unas de otras: si pides `run`, Gradle sabe que antes tiene que hacer `compileJava`. Tú pides el resultado y Gradle decide qué pasos faltan.

Y si nada cambió desde la última vez, la tarea se marca `UP-TO-DATE` y no se repite. Por eso la segunda compilación es casi instantánea.

### Plugins

Gradle no sabe nada de Java por sí mismo: lo que sabe hacer lo aportan los **plugins**. El plugin `application` agrega las tareas para compilar, probar y ejecutar una aplicación Java; el de Spring Boot (que verás más adelante) agrega `bootRun` y `bootJar`. Activar un plugin es una línea.

### Dependencias

Las bibliotecas se declaran con sus coordenadas, y Gradle las descarga de Maven Central (con todas sus dependencias transitivas) a una caché en tu carpeta personal (`~/.gradle/caches`). Se descargan una sola vez y las comparten todos tus proyectos.

### El *wrapper*

Cada proyecto trae un pequeño script, `gradlew` (`gradlew.bat` en Windows), el **Gradle Wrapper**. Al ejecutarlo, descarga **la versión exacta de Gradle** que el proyecto pide (si no la tienes) y la usa. Así, cualquiera que clone el proyecto lo construye igual, aunque tenga otra versión de Gradle instalada o ninguna.

> [!consejo] Usa siempre `./gradlew`
>
> El comando `gradle` (el que instalaste) solo lo necesitas para **crear** proyectos nuevos. Dentro de un proyecto, usa siempre `./gradlew` (en Windows, `gradlew`). Así trabajas con la versión del proyecto, no con la de tu computadora.

### El *daemon*

Gradle es un programa Java, y arrancar la JVM tarda. Para no pagar ese costo cada vez, la primera ejecución deja corriendo en segundo plano un proceso, el **daemon**, que atiende las siguientes. Por eso la primera vez dice `Starting a Gradle Daemon` y tarda unos segundos, y las siguientes tardan menos de uno. Si alguna vez Gradle se comporta raro, `./gradlew --stop` detiene el *daemon* y el siguiente comando arranca uno limpio.

## Kotlin DSL

El archivo `build.gradle.kts` está escrito en **Kotlin**, un lenguaje primo de Java (la `.kts` significa *Kotlin script*). No necesitas saber Kotlin: los archivos de construcción usan un puñado de formas que aprenderás en este módulo. Gradle también acepta archivos `build.gradle` en el lenguaje Groovy, que verás en proyectos viejos; en este curso usamos siempre Kotlin, que es lo que Gradle recomienda y lo que tu editor entiende mejor.

## Comprobar la instalación

```consola
$ gradle --version
------------------------------------------------------------
Gradle 9.9.3
------------------------------------------------------------
…
Launcher JVM:  27.0.1.1 (Oracle Corporation 27.0.1.1+4-22)
```

Si ves la versión, estás listo. Si no tienes Gradle, en macOS se instala con `brew install gradle`; en Windows y Linux, con las instrucciones de `gradle.org/install`. Solo hace falta para crear proyectos: después, el *wrapper* se encarga.

> [!resumen] En resumen
>
> Gradle automatiza compilar, descargar bibliotecas, probar y empaquetar. Un proyecto es una carpeta con `build.gradle.kts`; todo lo que hace son tareas que dependen unas de otras y se saltan si nada cambió; los plugins le enseñan a construir cada tipo de proyecto. El *wrapper* (`./gradlew`) garantiza la misma versión de Gradle en todas las computadoras, y el *daemon* lo hace rápido.

> [!ejercicio] Piensa
>
> 1. Mira el script `construir.sh` que escribiste en la lección de los JAR. ¿Qué tareas de Gradle crees que corresponden a cada línea?
> 2. ¿Por qué crees que es buena idea guardar `gradlew` en el repositorio del proyecto, pero no la carpeta de clases compiladas?
> 3. Ejecuta `gradle --version`. ¿Qué versión de Java usa Gradle para correr?

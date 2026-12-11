---
titulo: "Tu primer proyecto con Gradle"
resumen: "Crea un proyecto con `gradle init`, recorre cada archivo que genera (`settings.gradle.kts`, `app/build.gradle.kts`, el catálogo, el *wrapper*, la estructura `src/main/java`), ejecútalo con `./gradlew run` y mueve ahí el proyecto del grupo."
minutos: 18
orden: 6
---

Es hora de dejar los comandos a mano. Vas a crear un proyecto de Gradle y a mudar ahí el proyecto del grupo.

## `gradle init`

En una carpeta vacía, `gradle init` crea el proyecto. Si lo escribes solo, te hace una serie de preguntas:

```consola
$ mkdir escuela-gradle
$ cd escuela-gradle
$ gradle init
Select type of build to generate:
  1: Application
  2: Library
  3: Gradle plugin
  4: Basic (build structure only)
Enter selection (default: Application) [1..4] 1
Select implementation language:
  1: Java
  …
Enter selection (default: Java) [1..6] 1
Enter target Java version (min: 7, default: 21): 27
Project name (default: escuela-gradle): escuela
…
```

Las respuestas para este curso: *Application*, *Java*, versión **27**, nombre `escuela`, *Single application project*, *Kotlin* como DSL, *JUnit Jupiter* para las pruebas y *no* a las APIs nuevas. En las preguntas que no aparecen arriba, basta con presionar Enter para aceptar lo que viene entre paréntesis.

Con preguntas no se elige el paquete (usa `org.example`), así que es más práctico darle todas las respuestas de una vez con opciones:

```consola
$ gradle init --type java-application --dsl kotlin --test-framework junit-jupiter \
    --package com.tunombre.escuela --project-name escuela --java-version 27 \
    --no-split-project --no-incubating
```

Las `\` al final de cada línea solo sirven para partir un comando largo en varias líneas; puedes escribirlo todo en una.

## Lo que se creó

```texto
escuela-gradle/
├── settings.gradle.kts          ← nombre del proyecto y sus subproyectos
├── gradle.properties            ← opciones de Gradle
├── gradle/
│   ├── libs.versions.toml       ← catálogo de bibliotecas y versiones
│   └── wrapper/
│       ├── gradle-wrapper.jar
│       └── gradle-wrapper.properties   ← qué versión de Gradle usar
├── gradlew                      ← el wrapper (macOS y Linux)
├── gradlew.bat                  ← el wrapper (Windows)
├── .gitignore
└── app/                         ← el subproyecto con tu aplicación
    ├── build.gradle.kts         ← cómo se construye la aplicación
    └── src/
        ├── main/
        │   └── java/
        │       └── com/tunombre/escuela/App.java
        └── test/
            └── java/
                └── com/tunombre/escuela/AppTest.java
```

Archivo por archivo:

- **`settings.gradle.kts`** es lo primero que lee Gradle. Dice cómo se llama el proyecto (`rootProject.name = "escuela"`) y qué subproyectos tiene (`include("app")`). También activa un plugin que descarga el JDK correcto si no lo tienes.
- **`app/`** es un **subproyecto**: la aplicación vive en su propia carpeta, separada de la configuración general. Así, si un día el proyecto crece (una biblioteca compartida, un servidor web), cada parte es una carpeta hermana de `app`. Todos los comandos se escriben desde la raíz, no desde `app`.
- **`app/build.gradle.kts`** describe cómo se construye la aplicación: plugins, dependencias, versión de Java y clase principal. Lo verás línea por línea en la siguiente lección.
- **`gradle/libs.versions.toml`** es el **catálogo de versiones**: la lista de bibliotecas del proyecto con sus versiones, en un solo lugar.
- **`gradlew`, `gradlew.bat` y `gradle/wrapper/`** son el *wrapper*. En `gradle-wrapper.properties` está la versión de Gradle que se usará:

  ```properties title="gradle/wrapper/gradle-wrapper.properties"
  distributionUrl=https\://services.gradle.org/distributions/gradle-9.9.3-bin.zip
  ```

- **`gradle.properties`** tiene opciones para Gradle. El generado activa la *caché de configuración* (`org.gradle.configuration-cache=true`), que hace más rápido el arranque.
- **`.gitignore`** le dice a Git qué no guardar: `.gradle` (cachés locales) y `build` (todo lo que se genera). Lo que se genera nunca va al repositorio.

### La estructura estándar: `src/main/java`

En lugar de `src/com/…`, Gradle usa una estructura **fija**:

| Carpeta | Qué va ahí |
| --- | --- |
| `src/main/java` | El código del programa |
| `src/main/resources` | Archivos que el programa necesita (configuración, imágenes, plantillas) |
| `src/test/java` | El código de las pruebas |
| `src/test/resources` | Archivos que solo usan las pruebas |

Es la misma en Maven, en Spring Boot y en casi todo proyecto Java del mundo. Por eso, al abrir un proyecto desconocido, sabes de inmediato dónde está cada cosa. Dentro de `src/main/java` sigue el árbol de paquetes, igual que antes.

## Ejecutar

```consola
$ ./gradlew run
Starting a Gradle Daemon (subsequent builds will be faster)
Calculating task graph as no cached configuration is available for tasks: run
> Task :app:processResources NO-SOURCE
> Task :app:compileJava
> Task :app:classes

> Task :app:run
Hello World!

BUILD SUCCESSFUL in 8s
2 actionable tasks: 2 executed
Configuration cache entry stored.
```

Lee lo que pasó: Gradle arrancó el *daemon*, revisó los recursos (`NO-SOURCE`: no hay), compiló, y ejecutó la tarea `run`, que imprimió `Hello World!`. Los nombres llevan `:app:` porque son tareas del subproyecto `app`.

Ejecútalo otra vez:

```consola
$ ./gradlew run
> Task :app:processResources NO-SOURCE
> Task :app:compileJava UP-TO-DATE
> Task :app:classes UP-TO-DATE

> Task :app:run
Hello World!

BUILD SUCCESSFUL in 918ms
2 actionable tasks: 1 executed, 1 up-to-date
Configuration cache entry reused.
```

Menos de un segundo: el *daemon* ya estaba corriendo y `compileJava` está `UP-TO-DATE`, porque el código no cambió.

> [!consejo] Menos ruido
>
> Con `-q` (*quiet*), Gradle solo muestra lo que imprime tu programa: `./gradlew run -q`. Si algo falla, quita la `-q` para ver todo.

> [!nota] ¿Dónde quedaron las clases?
>
> En `app/build/`: las clases en `app/build/classes/java/main`, el JAR en `app/build/libs` y los reportes en `app/build/reports`. Todo lo que hay en `build` se puede borrar sin miedo: `./gradlew clean` lo hace, y el siguiente comando lo regenera.

## Mudar el proyecto del grupo

Ahora pon ahí el proyecto de la [lección de paquetes](/cursos/java/proyectos/paquetes.html) (la versión sin Commons Text; la biblioteca la agregarás con Gradle en dos lecciones):

1. Reemplaza `app/src/main/java/com/tunombre/escuela/App.java` por tu `App.java`.
2. Copia la carpeta `modelo` a `app/src/main/java/com/tunombre/escuela/modelo`.
3. Borra `app/src/test/java/com/tunombre/escuela/AppTest.java`: probaba el `App` de ejemplo, que ya no existe. Escribirás tus propias pruebas más adelante.

El paquete del proyecto es `com.tunombre.escuela`, el mismo que usaste, así que no hay que tocar ninguna línea de código. Ejecuta:

```consola
$ ./gradlew run -q
REPORTE DEL GRUPO 3.º B
========================================
A-001 Ana Pérez        9.40
A-002 Luis Gómez       6.60
…
```

Tu proyecto ya está en Gradle. Sin `-d`, sin `--source-path`, sin `-cp`: Gradle sabe dónde está el código porque sigue la estructura estándar, y sabe cuál es la clase principal porque se lo dice `build.gradle.kts`.

> [!aviso] Si el programa lee del teclado
>
> Por defecto, `./gradlew run` **no conecta el teclado** a tu programa: `IO.readln()` devuelve `null` de inmediato. Si mudas a Gradle un programa interactivo (como la libreta del módulo de objetos), agrega esto al final de `app/build.gradle.kts`:
>
> ```kotlin title="app/build.gradle.kts"
> tasks.named<JavaExec>("run") {
>     standardInput = System.`in`
> }
> ```
>
> El nombre `in` va entre acentos graves porque en Kotlin es una palabra reservada.

## Abrirlo en el editor

IntelliJ IDEA y VS Code (con el paquete de extensiones de Java) reconocen un proyecto de Gradle al abrir la carpeta raíz: leen `build.gradle.kts`, descargan las bibliotecas y te dejan ejecutar las tareas con un clic. En IntelliJ, la pestaña **Gradle** (el elefante del costado) lista todas las tareas. Lo que hagan los botones del editor es lo mismo que hace `./gradlew` en la terminal.

> [!resumen] En resumen
>
> `gradle init` crea el proyecto: `settings.gradle.kts` (nombre y subproyectos), `app/build.gradle.kts` (cómo se construye), el catálogo `gradle/libs.versions.toml` y el *wrapper*. El código va en `src/main/java`, los recursos en `src/main/resources` y las pruebas en `src/test/java`. Se ejecuta con `./gradlew run` y lo generado queda en `app/build`, que nunca va al repositorio.

> [!ejercicio] Practica
>
> 1. Crea el proyecto con `gradle init` usando las preguntas, y otro con las opciones. Compara los archivos generados.
> 2. Muda el proyecto del grupo y ejecútalo con `./gradlew run -q`.
> 3. Cambia algo en `Grupo.java` y ejecuta `./gradlew run` sin `-q`. ¿Qué tareas dejaron de estar `UP-TO-DATE`?
> 4. Ejecuta `./gradlew clean`, revisa que la carpeta `app/build` desapareció y vuelve a ejecutar.

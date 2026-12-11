---
titulo: "Empaquetar y repartir tu programa"
resumen: "Descubre por qué el JAR de Gradle no arranca solo, reparte el programa con `installDist` y `distZip` (scripts que arman el *classpath* por ti), crea una tarea propia para un JAR con todo adentro y un instalador `.dmg` con `jpackage`."
minutos: 18
orden: 10
---

Tu proyecto compila, usa una biblioteca y tiene pruebas. Falta lo último: **dárselo a alguien**. Gradle ofrece varias formas, y cada una resuelve el mismo problema que enfrentaste a mano: el programa necesita sus bibliotecas.

## El JAR de Gradle

`./gradlew build` arma un JAR en `app/build/libs`. Intenta ejecutarlo:

```consola
$ java -jar app/build/libs/app.jar
no main manifest attribute, in app/build/libs/app.jar
```

El JAR no tiene `Main-Class`. Es el mismo error de la lección de los JAR, y se arregla configurando la tarea `jar`:

```kotlin title="app/build.gradle.kts"
tasks.jar {
    manifest {
        attributes("Main-Class" to application.mainClass)
    }
}
```

`application.mainClass` toma la clase del bloque `application`, para no escribirla dos veces. Vuelve a probar:

```consola
$ ./gradlew jar
$ java -jar app/build/libs/app.jar
Exception in thread "main" java.lang.NoClassDefFoundError: org/apache/commons/text/WordUtils
	at com.tunombre.escuela.modelo.Alumno.<init>(Alumno.java:18)
	…
```

¡Ahora arranca, pero no encuentra Commons Text! El JAR solo tiene **tus** clases; las bibliotecas están en la caché de Gradle, y `java -jar` no sabe nada de ella. Hay dos soluciones: repartir el JAR **junto con** las bibliotecas, o meter las bibliotecas **dentro** del JAR.

## Nombres más claros

Antes de seguir, un detalle: todo sale como `app` porque así se llama el subproyecto. En el bloque `application` y en uno nuevo, `base`, puedes cambiarlo:

```kotlin title="app/build.gradle.kts"
application {
    mainClass = "com.tunombre.escuela.App"
    applicationName = "escuela"
}

base {
    archivesName = "escuela"
}
```

`archivesName` es el nombre de los archivos (`escuela.jar`, `escuela.zip`) y `applicationName`, el del comando que arranca el programa. Desde aquí, todo se llama `escuela`.

## Opción 1: la distribución (`installDist` y `distZip`)

El plugin `application` ya sabe armar el programa **con sus bibliotecas al lado** y un script que lo arranca:

```consola
$ ./gradlew installDist
$ app/build/install/escuela/bin/escuela
REPORTE DEL GRUPO 3.º B
…
```

Mira lo que armó:

```texto
app/build/install/escuela/
├── bin/
│   ├── escuela         ← script para macOS y Linux
│   └── escuela.bat     ← script para Windows
└── lib/
    ├── escuela.jar
    ├── commons-text-1.15.0.jar
    └── commons-lang3-3.20.0.jar
```

Abre `bin/escuela` con un editor de texto y busca la línea del *classpath*:

```sh
CLASSPATH=$APP_HOME/lib/escuela.jar:$APP_HOME/lib/commons-text-1.15.0.jar:$APP_HOME/lib/commons-lang3-3.20.0.jar
```

Y en `escuela.bat`:

```bat
set CLASSPATH=%APP_HOME%\lib\escuela.jar;%APP_HOME%\lib\commons-text-1.15.0.jar;%APP_HOME%\lib\commons-lang3-3.20.0.jar
```

Es exactamente el `-cp` que escribías a mano, con `:` en uno y `;` en el otro. Gradle lo escribió por ti, para los dos sistemas.

Para repartirlo, `./gradlew distZip` mete esa misma carpeta en `app/build/distributions/escuela.zip` (y `distTar`, en un `.tar`). Quien lo reciba descomprime y ejecuta `bin/escuela`; solo necesita tener Java 27. Esta es la forma más sencilla y la más común para programas de terminal y herramientas internas.

## Opción 2: un JAR con todo adentro

A veces quieres **un solo archivo** que arranque con `java -jar`. La idea es desempacar las clases de cada biblioteca y meterlas en tu JAR. Gradle no trae una tarea para eso, pero puedes **crear la tuya**:

```kotlin title="app/build.gradle.kts"
tasks.register<Jar>("jarCompleto") {
    group = "build"
    description = "Arma un jar con el programa y todas sus bibliotecas adentro."
    archiveClassifier = "completo"
    manifest {
        attributes("Main-Class" to application.mainClass)
    }
    from(sourceSets.main.map { it.output })
    from(configurations.runtimeClasspath.map { libs -> libs.map { zipTree(it) } })
    duplicatesStrategy = DuplicatesStrategy.EXCLUDE
}
```

Línea por línea:

- `tasks.register<Jar>("jarCompleto")` crea una tarea nueva de tipo `Jar` (la misma clase que usa la tarea `jar`).
- `group` y `description` hacen que aparezca en `./gradlew tasks`, dentro de *Build tasks*.
- `archiveClassifier = "completo"` agrega `-completo` al nombre: `escuela-completo.jar`.
- El primer `from` mete tus clases compiladas; el segundo toma cada JAR del *classpath* de ejecución y lo desempaca (`zipTree`) dentro del tuyo.
- `duplicatesStrategy = DuplicatesStrategy.EXCLUDE`: si dos bibliotecas traen un archivo con el mismo nombre (pasa con los de `META-INF`), se queda con el primero.

```consola
$ ./gradlew jarCompleto
$ java -jar app/build/libs/escuela-completo.jar
REPORTE DEL GRUPO 3.º B
…
```

Pesa unos 950 KB contra los 11 KB del JAR normal: ahí van las dos bibliotecas. A este tipo de archivo se le llama *fat jar* o *uber jar*.

> [!nota] Spring Boot lo trae hecho
>
> Las aplicaciones de Spring Boot se reparten justamente así, como un solo JAR que arranca con `java -jar`. Su plugin agrega la tarea `bootJar`, que lo hace mejor que esta versión casera (guarda las bibliotecas como JAR dentro del JAR, sin desempacarlas). La verás en el módulo de Spring.

## Opción 3: un instalador con `jpackage`

Las dos opciones anteriores necesitan Java instalado. `jpackage`, del JDK, arma un **instalador nativo** que incluye un Java recortado (usa `jlink` por dentro). Se le da la carpeta con los JAR que armó `installDist`:

```consola
$ ./gradlew installDist
$ jpackage --type dmg --input app/build/install/escuela/lib \
    --main-jar escuela.jar --main-class com.tunombre.escuela.App \
    --name Escuela --app-version 1.0.0 --dest instalador
```

En unos 20 segundos aparece `instalador/Escuela-1.0.0.dmg` (unos 50 MB), listo para instalar en cualquier Mac, tenga o no Java. En Windows, el mismo comando con `--type msi` (o `exe`) arma un instalador de Windows, y en Linux, `--type deb` o `rpm`. Cada instalador se arma **en su sistema**.

> [!aviso] `jpackage` es para aplicaciones de escritorio
>
> Un instalador crea una app que se abre con doble clic, **sin terminal**. Nuestro programa solo imprime texto, así que al abrirla no verías nada. `jpackage` brilla con programas de ventanas (por ejemplo, con JavaFX); para herramientas de terminal, quédate con `distZip`. Para ver la salida de este ejemplo, ejecuta el programa dentro de la app desde la terminal: `/Applications/Escuela.app/Contents/MacOS/Escuela`.

## El `build.gradle.kts` completo

Así queda el archivo con todo lo del módulo:

```kotlin title="app/build.gradle.kts" en="m4/escuela-gradle"
import org.gradle.api.tasks.testing.logging.TestExceptionFormat

plugins {
    application
}

repositories {
    mavenCentral()
}

dependencies {
    implementation(libs.commons.text)

    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testRuntimeOnly(libs.junit.platform.launcher)
}

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(27)
    }
}

application {
    mainClass = "com.tunombre.escuela.App"
    applicationName = "escuela"
}

base {
    archivesName = "escuela"
}

tasks.test {
    useJUnitPlatform()
    testLogging {
        events("passed", "skipped", "failed")
        exceptionFormat = TestExceptionFormat.FULL
    }
}

tasks.jar {
    manifest {
        attributes("Main-Class" to application.mainClass)
    }
}

tasks.register<Jar>("jarCompleto") {
    group = "build"
    description = "Arma un jar con el programa y todas sus bibliotecas adentro."
    archiveClassifier = "completo"
    manifest {
        attributes("Main-Class" to application.mainClass)
    }
    from(sourceSets.main.map { it.output })
    from(configurations.runtimeClasspath.map { libs -> libs.map { zipTree(it) } })
    duplicatesStrategy = DuplicatesStrategy.EXCLUDE
}
```

## ¿Cuál elegir?

| Forma | Qué entregas | ¿Necesita Java? | Para qué |
| --- | --- | --- | --- |
| `distZip` | Un ZIP con `bin/` y `lib/` | Sí | Herramientas de terminal, uso interno |
| JAR completo | Un solo `.jar` | Sí | Programas que se arrancan con `java -jar`; servidores |
| `jpackage` | Un instalador (`.dmg`, `.msi`, `.deb`) | No | Aplicaciones de escritorio para cualquier persona |

Y para aplicaciones web, que no se reparten sino que se **publican** en un servidor, lo habitual hoy es el JAR de Spring Boot dentro de un contenedor de Docker. Eso llegará más adelante.

> [!resumen] En resumen
>
> El JAR de Gradle solo trae tus clases: con `Main-Class` arranca, pero le faltan las bibliotecas. `installDist` y `distZip` reparten el programa con sus bibliotecas y scripts que arman el *classpath* para cada sistema. Una tarea propia con `tasks.register<Jar>` y `zipTree` crea un JAR con todo adentro. `jpackage` arma un instalador nativo que trae su propio Java. `archivesName` y `applicationName` cambian el nombre de lo que se genera.

> [!ejercicio] Practica
>
> 1. Arma `escuela.zip` con `./gradlew distZip`, descomprímelo en otra carpeta y ejecuta el programa desde ahí.
> 2. Agrega `jarCompleto` a tu proyecto y comprueba que aparece en `./gradlew tasks`.
> 3. Con `jar --list --file app/build/libs/escuela-completo.jar | grep WordUtils`, comprueba que la clase de la biblioteca está dentro.
> 4. Haz que `./gradlew build` también arme el JAR completo, agregando al final `tasks.build { dependsOn("jarCompleto") }`.
> 5. Arma el instalador con `jpackage` e instálalo. Luego ejecútalo desde la terminal.

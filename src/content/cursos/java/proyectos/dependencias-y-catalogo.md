---
titulo: "Dependencias y el catálogo de versiones"
resumen: "Agrega Commons Text con una línea, organiza las versiones en `gradle/libs.versions.toml`, distingue `implementation`, `runtimeOnly`, `compileOnly` y `testImplementation`, usa un BOM con `platform` y revisa el árbol con `./gradlew dependencies`."
minutos: 18
orden: 8
---

En la lección de bibliotecas descargaste dos JAR a mano, leíste un `.pom` para descubrir la dependencia transitiva y escribiste el *classpath* con `:`. Ahora vas a hacer lo mismo con Gradle.

## La forma corta

La manera más directa de agregar una biblioteca es escribir sus coordenadas en `dependencies`:

```kotlin title="app/build.gradle.kts"
dependencies {
    implementation("org.apache.commons:commons-text:1.15.0")
    // …
}
```

Eso es todo. Al compilar, Gradle descarga Commons Text, lee su `.pom`, descubre que necesita Commons Lang 3.20.0, la descarga también y arma el *classpath* para compilar, probar y ejecutar. Funciona, y lo verás mucho en tutoriales. Pero los proyectos de Gradle recientes usan una forma más ordenada.

## El catálogo de versiones

`gradle/libs.versions.toml` reúne **todas** las bibliotecas del proyecto y sus versiones en un solo archivo. El formato es TOML: secciones entre corchetes y líneas `clave = valor`. Este es el del proyecto, ya con Commons Text y con JUnit en su versión más reciente (6.1.3), declarado a través de su BOM, que se explica más abajo. Reemplaza el tuyo por este:

```toml title="gradle/libs.versions.toml" en="m4/escuela-gradle"
[versions]
commons-text = "1.15.0"
junit = "6.1.3"

[libraries]
commons-text = { module = "org.apache.commons:commons-text", version.ref = "commons-text" }
junit-bom = { module = "org.junit:junit-bom", version.ref = "junit" }
junit-jupiter = { module = "org.junit.jupiter:junit-jupiter" }
junit-platform-launcher = { module = "org.junit.platform:junit-platform-launcher" }
```

- **`[versions]`**: los números de versión, con un nombre. Si varias bibliotecas comparten versión, todas apuntan al mismo nombre y se actualizan juntas.
- **`[libraries]`**: cada biblioteca con un **alias** (a la izquierda) y sus coordenadas: `module = "grupo:artefacto"` y su versión, con `version.ref` (el nombre de una versión de arriba). `junit-jupiter` y `junit-platform-launcher` no llevan versión: la toman del BOM de JUnit, como verás abajo.

En `build.gradle.kts`, cada alias se convierte en `libs.` más el alias con **puntos en lugar de guiones**: `commons-text` es `libs.commons.text`, y `junit-platform-launcher` es `libs.junit.platform.launcher`:

```kotlin title="app/build.gradle.kts"
dependencies {
    implementation(libs.commons.text)

    testImplementation(platform(libs.junit.bom))
    testImplementation(libs.junit.jupiter)
    testRuntimeOnly(libs.junit.platform.launcher)
}
```

¿Por qué tanto trabajo para una línea? Porque en un proyecto real hay decenas de bibliotecas y varios subproyectos. Con el catálogo, las versiones están en un solo lugar (actualizar es cambiar un número), el editor autocompleta `libs.` y un error de escritura se detecta antes de compilar:

```consola
$ ./gradlew build
e: file:///…/app/build.gradle.kts:10:33: Unresolved reference 'texto' on receiver of type 'LibrariesForLibs.CommonsLibraryAccessors'.
```

*Referencia no resuelta*: escribiste `libs.commons.texto` y en el catálogo no hay ningún `commons-texto`.

## Commons Text con Gradle

Con el catálogo y el bloque `dependencies` de arriba, vuelve a hacer el cambio de la lección de bibliotecas: en `Alumno.java`, `import org.apache.commons.text.WordUtils;` y `this.nombre = WordUtils.capitalizeFully(nombre.strip());`; en `App.java`, los nombres revueltos `"ana PÉREZ"` y `"BETO díaz"`. Ejecuta:

```consola
$ ./gradlew run -q
REPORTE DEL GRUPO 3.º B
========================================
A-001 Ana Pérez        9.40
A-002 Luis Gómez       6.60
A-003 Sofía Ruiz       9.00
A-004 Beto Díaz        5.60
…
```

Sin carpeta `lib`, sin `curl`, sin leer `.pom`, sin `-cp`. Los JAR quedaron en la caché de Gradle, `~/.gradle/caches/modules-2/files-2.1/org.apache.commons/commons-text/1.15.0/`, y de ahí los toman todos tus proyectos.

> [!consejo] Si el editor no reconoce la biblioteca
>
> Después de cambiar `build.gradle.kts` o el catálogo, el editor tiene que volver a leer el proyecto. IntelliJ muestra un botón flotante con un elefante (*Load Gradle Changes*); en VS Code aparece un aviso para sincronizar. Si el `import` sigue en rojo pero `./gradlew build` funciona, el problema es solo del editor.

## El árbol de dependencias

¿Qué bajó Gradle exactamente? La tarea `dependencies` lo muestra, separado por **configuración** (para qué se usa cada biblioteca):

```consola
$ ./gradlew -q :app:dependencies --configuration runtimeClasspath

------------------------------------------------------------
Project ':app'
------------------------------------------------------------

runtimeClasspath - Runtime classpath of source set 'main'.
\--- org.apache.commons:commons-text:1.15.0
     \--- org.apache.commons:commons-lang3:3.20.0
```

Ahí está la dependencia transitiva que en la lección de bibliotecas te costó un `NoClassDefFoundError`: Gradle la encontró sola. Sin `--configuration`, la tarea muestra todas las configuraciones; es largo, pero muy útil cuando dos bibliotecas piden versiones distintas de la misma (Gradle se queda con la más alta y lo marca con `->`, por ejemplo `1.2.0 -> 1.4.0`).

## Para qué es cada dependencia

La palabra antes de la biblioteca dice **cuándo** se necesita:

| Configuración | Se usa para… | Ejemplo |
| --- | --- | --- |
| `implementation` | Compilar y ejecutar el programa | Commons Text, Jackson |
| `runtimeOnly` | Solo ejecutar; tu código no la usa directamente | El *driver* de PostgreSQL |
| `compileOnly` | Solo compilar; no va en el programa final | Anotaciones que procesa el compilador |
| `testImplementation` | Compilar y ejecutar las pruebas | JUnit |
| `testRuntimeOnly` | Solo ejecutar las pruebas | El lanzador de JUnit |

Las de prueba **nunca** llegan al programa que repartes: JUnit no va en tu JAR. Y `runtimeOnly` tiene sentido cuando tu código habla con una interfaz y la biblioteca aporta la implementación: en el módulo de bases de datos escribirás contra `java.sql` (del JDK), y el *driver* de PostgreSQL solo hará falta al ejecutar.

## BOM: versiones que van juntas

JUnit no es una biblioteca sino una **familia**: `junit-jupiter`, `junit-jupiter-api`, `junit-jupiter-params`, `junit-platform-launcher`… y todas deben tener la misma versión. Para eso existen los **BOM** (*Bill of Materials*, lista de materiales): un artefacto especial que no trae código, solo una tabla de versiones compatibles.

```kotlin
testImplementation(platform(libs.junit.bom))
```

`platform(...)` importa esa tabla. Desde ahí, las demás bibliotecas de JUnit no necesitan versión: la toman del BOM. Por eso, en el catálogo, solo `junit-bom` tiene `version.ref`. Para actualizar toda la familia, cambias un número.

Spring Boot hace lo mismo a lo grande: su plugin trae un BOM con versiones probadas de cientos de bibliotecas, y en sus proyectos casi ninguna dependencia lleva versión.

## Actualizar una biblioteca

Para pasar a una versión nueva, cambia el número en `[versions]` y ejecuta `./gradlew build`. Si la versión no existe, Gradle te dice dónde buscó:

```consola
> Could not resolve all files for configuration ':app:compileClasspath'.
   > Could not find org.apache.commons:commons-text:1.99.0.
     Searched in the following locations:
       - https://repo.maven.apache.org/maven2/org/apache/commons/commons-text/1.99.0/commons-text-1.99.0.pom
     Required by:
         project ':app'
```

Las versiones disponibles se consultan en `central.sonatype.com`. Una regla sana: actualiza seguido y de a poco, corriendo las pruebas cada vez; saltar diez versiones de golpe es buscarse problemas.

> [!aviso] No metas JAR al repositorio
>
> Con Gradle, la carpeta `lib` con JAR descargados a mano ya no tiene sentido. Las bibliotecas se declaran en el catálogo y cada quien las descarga al construir. Así el repositorio pesa poco y nadie tiene "otra versión" por accidente.

> [!resumen] En resumen
>
> Una dependencia se declara con sus coordenadas, mejor desde el catálogo `gradle/libs.versions.toml` (`[versions]` y `[libraries]`, que se usan como `libs.alias.con.puntos`). Gradle descarga las dependencias transitivas, las guarda en `~/.gradle/caches` y arma el *classpath*. `implementation`, `runtimeOnly`, `compileOnly` y `testImplementation` dicen cuándo se necesita cada una. Un BOM con `platform(...)` fija versiones compatibles de una familia. `./gradlew dependencies` muestra el árbol.

> [!ejercicio] Practica
>
> 1. Agrega Commons Text a tu proyecto de Gradle con el catálogo y comprueba que los nombres salen bien.
> 2. Ejecuta `./gradlew -q :app:dependencies --configuration testRuntimeClasspath`. ¿Qué bibliotecas de JUnit llegaron? ¿Cuáles marcan `(c)` y cuáles `(*)`? (Pista: `(*)` significa "ya se mostró arriba".)
> 3. Agrega la biblioteca Jackson (`tools.jackson.core:jackson-databind`, versión 3.3.0) al catálogo y a `implementation`. Ejecuta el árbol: ¿cuántas dependencias transitivas trae?
> 4. Escribe mal un alias en `build.gradle.kts` y lee el error.

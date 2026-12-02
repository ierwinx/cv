---
titulo: "Instalar las herramientas"
resumen: "Instalas el JDK, el compilador de Kotlin e IntelliJ IDEA en Windows, macOS o Linux, y compruebas en la terminal que `java` y `kotlinc` responden."
minutos: 14
orden: 2
---

Para las primeras lecciones vas a programar Kotlin **en tu computadora**, sin Android de por medio: es la forma más rápida de aprender el lenguaje. Android Studio llegará en la última lección del módulo, cuando hagas tu primera app.

## Qué vas a instalar

| Pieza | Para qué la usarás |
| --- | --- |
| Un **JDK** (Java 21) | El kit de Java. Kotlin compila para la máquina virtual de Java, así que necesitas una para ejecutar tus programas. |
| El compilador **`kotlinc`** | Traduce tu código Kotlin. Lo usarás desde la terminal en las primeras lecciones. |
| **IntelliJ IDEA** | El editor donde escribirás todo a partir de los proyectos. Colorea el código, te sugiere nombres y marca los errores mientras tecleas. |

> [!nota] ¿Por qué Java 21?
>
> Es una versión con soporte a largo plazo (LTS) y es compatible con todo lo que usarás: el compilador de Kotlin, IntelliJ IDEA, Gradle y Android Studio. Una versión LTS más nueva también vale; una más antigua, no la uses.

Elige las instrucciones de tu sistema. No hace falta que leas las de los otros.

## En macOS

En Mac lo más cómodo es **Homebrew**, un instalador de herramientas desde la terminal. Si no lo tienes, instálalo siguiendo la orden que aparece en [brew.sh](https://brew.sh). Después abre la app **Terminal** (está en **Aplicaciones → Utilidades**) y escribe, línea por línea:

```bash
brew install --cask temurin@21
brew install kotlin
```

La primera instala el JDK; la segunda, el compilador de Kotlin.

## En Windows

1. **JDK:** entra en [adoptium.net](https://adoptium.net), descarga el instalador `.msi` de **Temurin 21** para Windows y ejecútalo. En la pantalla de opciones, activa **Set JAVA_HOME variable** y **Add to PATH**.
2. **Kotlin:** entra en la página de versiones de Kotlin en GitHub ([github.com/JetBrains/kotlin/releases](https://github.com/JetBrains/kotlin/releases)), busca la última versión estable y, en su lista de archivos, descarga `kotlin-compiler-<versión>.zip`.
3. Descomprime el zip directamente en `C:\`. Se creará la carpeta `C:\kotlinc`, con una carpeta `bin` dentro.
4. Añade esa carpeta al **Path**: busca "variables de entorno" en el menú Inicio, abre **Editar las variables de entorno del sistema → Variables de entorno**, selecciona **Path** en tus variables de usuario, pulsa **Editar → Nuevo** y escribe `C:\kotlinc\bin`.
5. Cierra **todas** las terminales que tuvieras abiertas: solo las nuevas ven el Path actualizado.

## En Linux

El JDK suele estar en los repositorios de tu distribución. En Ubuntu o Debian:

```bash
sudo apt install openjdk-21-jdk
```

Para Kotlin, lo más sencillo es **SDKMAN**, un instalador de herramientas del mundo Java:

```bash
curl -s "https://get.sdkman.io" | bash
```

Cierra la terminal, abre una nueva y ejecuta:

```bash
sdk install kotlin
```

## Comprobar que funciona

Abre una terminal **nueva** (en Windows, busca "Terminal" o "PowerShell" en el menú Inicio). No te preocupes si nunca la has usado: la siguiente lección va justo de eso. Escribe esto y pulsa <kbd>Intro</kbd>:

```bash
java -version
```

```salida
openjdk version "21.0.x" … LTS
OpenJDK Runtime Environment Temurin-21.0.x (build 21.0.x+x-LTS)
OpenJDK 64-Bit Server VM Temurin-21.0.x (build 21.0.x+x-LTS, mixed mode, sharing)
```

Lo importante es que aparezca **21** (o una versión mayor). Ahora el compilador:

```bash
kotlinc -version
```

```salida
info: kotlinc-jvm 2.x.x (JRE 21.0.x+x-LTS)
```

La versión de Kotlin debe empezar por **2**. Si ves las dos respuestas, ya tienes Kotlin funcionando.

## Instalar IntelliJ IDEA

Entra en [jetbrains.com/idea](https://www.jetbrains.com/idea/download/), descarga IntelliJ IDEA para tu sistema e instálalo como cualquier otra aplicación. **Las funciones gratuitas bastan para todo el curso**: no necesitas ninguna suscripción.

Ábrelo una vez para completar la configuración inicial y ciérralo. Lo usarás en la lección "Tu primer proyecto".

> [!consejo] JetBrains Toolbox
>
> Si prefieres, instala primero la **JetBrains Toolbox App** (desde la misma web). Es un pequeño gestor que instala y actualiza IntelliJ IDEA y Android Studio por ti. No es obligatorio.

## Si algo falla

> [!error] command not found: kotlinc · "kotlinc" no se reconoce como un comando
>
> La terminal no encuentra el compilador. En Windows, revisa que el Path apunte a la carpeta `bin` (`C:\kotlinc\bin`, no `C:\kotlinc`) y abre una terminal nueva. En macOS y Linux, cierra la terminal y abre otra; si sigue igual, repite la instalación y lee si dio algún error.

> [!error] java -version muestra 1.8, 11 o 17
>
> Tienes otro JDK más antiguo instalado y la terminal lo encuentra antes. En Windows, en las variables de entorno, sube la ruta del JDK 21 al principio del Path. En macOS, ejecuta `/usr/libexec/java_home -V` para ver todos los que tienes y desinstala los que no uses.

> [!resumen] En resumen
>
> Kotlin necesita un JDK para ejecutarse (usamos Java 21) y el compilador `kotlinc` para traducir tu código. `java -version` debe responder con 21 o más y `kotlinc -version` con una versión de Kotlin que empiece por 2. IntelliJ IDEA será tu editor a partir de los proyectos.

> [!ejercicio] Comprueba tu instalación
>
> 1. Ejecuta `java -version` y apunta qué versión tienes.
> 2. Ejecuta `kotlinc -version` y apunta la versión de Kotlin.
> 3. Abre IntelliJ IDEA y comprueba que llega a la ventana de bienvenida.

> [!nota] Esta lección en Swift
>
> [Instalar Xcode](/cursos/swift/primeros-pasos/instalar-las-herramientas.html): todo lo necesario para Swift en una sola app.

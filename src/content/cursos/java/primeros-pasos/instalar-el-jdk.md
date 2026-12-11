---
titulo: "Instalar el JDK"
resumen: "Instala el JDK 27 en Windows, macOS o Linux, comprueba la instalación con `java -version` y `javac -version` y entiende para qué sirven `JAVA_HOME` y el `PATH`."
minutos: 14
orden: 2
---

Para programar en Java necesitas el **JDK**, el kit que trae el compilador `javac`, la máquina virtual y el resto de herramientas. Hay varias empresas que lo distribuyen (Oracle, Eclipse Temurin, Amazon Corretto, Microsoft…). **Todas compilan el mismo código, llamado OpenJDK**, así que funcionan igual. Elige una y no le des más vueltas.

En este curso se usa el de **Oracle** (gratis para usarlo y para producción) o **Eclipse Temurin**. Cualquiera de los dos sirve.

## Windows

1. Entra en [oracle.com/java/technologies/downloads](https://www.oracle.com/java/technologies/downloads/) y elige **JDK 27** → **Windows** → **x64 Installer** (el archivo `.exe` o `.msi`).
2. Ejecuta el instalador y pulsa **Next** hasta terminar. No hace falta cambiar nada.
3. El instalador de Oracle configura el `PATH` solo. Si usas otro, busca en el instalador la casilla **"Set JAVA_HOME variable"** y **"Add to PATH"** y márcalas.

## macOS

Tienes dos caminos:

- **Instalador.** En la misma página de Oracle elige **macOS** → **ARM64 DMG Installer** si tu Mac tiene chip Apple (M1, M2…) o **x64 DMG Installer** si es Intel. Abre el `.dmg` y sigue los pasos.
- **Homebrew.** Si ya usas [Homebrew](https://brew.sh), en la terminal:

```consola
$ brew install --cask temurin
```

En macOS los JDK se instalan en `/Library/Java/JavaVirtualMachines/`. Para ver cuáles tienes:

```consola
$ /usr/libexec/java_home -V
Matching Java Virtual Machines (1):
    27.0.1 (arm64) "Oracle Corporation" - "Java SE 27.0.1" /Library/Java/JavaVirtualMachines/jdk-27.jdk/Contents/Home
```

## Linux

Lo más cómodo es el gestor de paquetes de tu distribución. Si todavía no trae la 27, descarga el `.tar.gz` de Oracle o de Temurin y descomprímelo, o usa [SDKMAN!](https://sdkman.io), que instala y cambia entre versiones de Java con un comando:

```consola
$ curl -s "https://get.sdkman.io" | bash
$ sdk install java 27-tem
```

> [!consejo] SDKMAN! también sirve en macOS
>
> Si vas a trabajar con varios proyectos que usan versiones distintas de Java, SDKMAN! te ahorra muchos dolores de cabeza: `sdk use java 25-tem` cambia la versión solo en esa terminal. Más adelante también te servirá para instalar Gradle.

## Comprobar que funciona

Abre una terminal **nueva** (las que ya estaban abiertas no se enteran de lo que acabas de instalar) y escribe:

```consola
$ java -version
java version "27.0.1" 2026-11-17
Java(TM) SE Runtime Environment (build 27.0.1+8)
Java HotSpot(TM) 64-Bit Server VM (build 27.0.1+8, mixed mode, sharing)
$ javac -version
javac 27.0.1
```

Los números exactos pueden cambiar (27.0.2, 27.0.3…): lo importante es que empiecen por **27**. Si ves los dos, ya está todo listo.

> [!nota] Si no sabes abrir una terminal
>
> No te preocupes: la siguiente lección explica qué es la terminal y lo mínimo que necesitas. Puedes volver aquí para comprobar la instalación después.

## Qué son `PATH` y `JAVA_HOME`

Cuando escribes `java` en la terminal, el sistema busca un programa con ese nombre en una lista de carpetas. Esa lista es una **variable de entorno** llamada **`PATH`**. Si la carpeta `bin` del JDK no está en el `PATH`, la terminal responde con algo como `command not found: java` (macOS y Linux) o `"java" no se reconoce como un comando interno o externo` (Windows).

Muchas herramientas (Gradle entre ellas) buscan además otra variable, **`JAVA_HOME`**, que debe apuntar a la carpeta raíz del JDK. Los instaladores suelen configurarlas, pero si algo falla, así se hace a mano:

### macOS y Linux

Añade estas líneas al final del archivo `~/.zshrc` (macOS) o `~/.bashrc` (Linux):

```consola
export JAVA_HOME=$(/usr/libexec/java_home -v 27)
export PATH="$JAVA_HOME/bin:$PATH"
```

En Linux, cambia la primera línea por la carpeta donde está tu JDK, por ejemplo `export JAVA_HOME=/opt/jdk-27`.

### Windows

1. Pulsa la tecla de Windows, escribe **variables de entorno** y abre **Editar las variables de entorno del sistema**.
2. Pulsa **Variables de entorno…** y, en **Variables del sistema**, crea `JAVA_HOME` con la carpeta del JDK, por ejemplo `C:\Program Files\Java\jdk-27`.
3. Edita la variable `Path` y añade una línea con `%JAVA_HOME%\bin`.
4. Cierra y vuelve a abrir la terminal.

Puedes comprobar a dónde apunta cada una:

```consola
$ echo $JAVA_HOME
/Library/Java/JavaVirtualMachines/jdk-27.jdk/Contents/Home
```

En Windows (PowerShell) es `echo $env:JAVA_HOME`.

> [!error] `java -version` dice 21 (u otra) y no 27
>
> Tienes varias versiones instaladas y la terminal encuentra primero otra. Revisa que `JAVA_HOME` apunte a la 27 y que `$JAVA_HOME/bin` esté **al principio** del `PATH`, como en el ejemplo de arriba.

> [!resumen] En resumen
>
> Instala el JDK 27 (Oracle o Temurin, son equivalentes). Comprueba con `java -version` y `javac -version` en una terminal nueva. Si la terminal no encuentra `java`, falta su carpeta `bin` en el `PATH`; muchas herramientas, además, necesitan `JAVA_HOME` apuntando a la raíz del JDK.

> [!ejercicio] Practica
>
> 1. Instala el JDK 27 y comprueba la versión de `java` y de `javac`.
> 2. Muestra el valor de `JAVA_HOME` en tu terminal. Si está vacío, configúralo.
> 3. Escribe `jshell --version` y `jar --version`. ¿Qué otras herramientas encuentras dentro de la carpeta `bin` del JDK?

---
titulo: "Compilar y ejecutar a mano"
resumen: "Separa los dos pasos que hace `java Hola.java`: compila con `javac` para obtener el `.class`, ejecútalo con `java`, guarda lo compilado en otra carpeta con `-d` y `-cp` y asómate al *bytecode* con `javap`."
minutos: 14
orden: 5
---

En la lección anterior, `java Hola.java` hizo dos cosas de golpe: compiló tu código y lo ejecutó. Es perfecto para programas de un solo archivo, pero los proyectos reales tienen cientos de archivos, y ahí se compila **una vez** y se ejecuta muchas. En esta lección harás cada paso tú solo. Merece la pena entenderlo bien: Gradle y Spring Boot hacen exactamente esto por debajo.

## Paso 1: compilar con `javac`

En la carpeta donde está `Hola.java`:

```consola
$ javac Hola.java
$ ls
Hola.class    Hola.java
```

`javac` no imprime nada si todo va bien (el silencio, en la terminal, suele ser buena noticia). Ha creado **`Hola.class`**: tu programa traducido a *bytecode*.

## Paso 2: ejecutar con `java`

```consola
$ java Hola
¡Hola, mundo!
```

Fíjate en el detalle: ahora escribes `java Hola`, **sin** `.java` ni `.class`. Le estás diciendo a la JVM "ejecuta la **clase** llamada `Hola`", y ella busca el archivo `Hola.class` que la contiene. Todo programa de Java es una clase, aunque tú no la hayas escrito: al usar la forma corta, el compilador crea una por ti con el nombre del archivo.

> [!nota] Las dos formas de `java`
>
> - `java Hola.java` → compila en memoria y ejecuta. No deja ningún `.class`. Ideal para programas de un archivo y para probar.
> - `java Hola` → ejecuta un `.class` que ya existe. Así se ejecutan los programas de verdad.

## Si cambias el código, hay que recompilar

Cambia el texto de `Hola.java` por `"¡Hola de nuevo!"` y ejecuta `java Hola` sin compilar: verás el saludo **viejo**. El `.class` no se entera de que cambiaste el `.java`. Cada cambio necesita un `javac` nuevo. (Gradle hará esto por ti y solo recompilará lo que cambió.)

## Separar el código de lo compilado

Mezclar `.java` y `.class` en la misma carpeta se vuelve un desorden enseguida. Lo habitual es dejar lo compilado en otra carpeta. La opción **`-d`** (*directory*) de `javac` dice dónde:

```consola
$ javac -d out Hola.java
$ ls out
Hola.class
```

Ahora, para ejecutarlo, tienes que decirle a la JVM **dónde buscar las clases**. Eso es el ***classpath***, y se indica con **`-cp`** (o su nombre largo, `--class-path`):

```consola
$ java -cp out Hola
¡Hola, mundo!
```

El *classpath* es una lista de carpetas (y, más adelante, de archivos `.jar`) donde la JVM busca las clases que necesita. Es uno de los conceptos más importantes de Java: cuando aprendas a usar bibliotecas de otras personas, lo que harás es añadirlas al *classpath*.

> [!error] `Error: Could not find or load main class Hola`
>
> Significa que la JVM no encontró `Hola.class` en el *classpath*. Casi siempre es porque estás en otra carpeta, porque olvidaste el `-cp out` o porque escribiste `java Hola.class` (sin `-cp` y con la extensión, que no va).

## Asomarte al *bytecode*: `javap`

El JDK trae una herramienta para ver qué hay dentro de un `.class`:

```consola
$ javap -c out/Hola.class
Compiled from "Hola.java"
final class Hola {
  Hola();
    Code:
         0: aload_0
         1: invokespecial #1                  // Method java/lang/Object."<init>":()V
         4: return

  void main();
    Code:
         0: ldc           #7                  // String ¡Hola, mundo!
         2: invokestatic  #9                  // Method java/lang/IO.println:(Ljava/lang/Object;)V
         5: return
}
```

No necesitas entender esto, y nunca tendrás que escribirlo. Pero es bonito verlo una vez: `ldc` carga tu texto, `invokestatic` llama a `IO.println` y `return` termina. Ese es el idioma que entiende la JVM. Y fíjate en la primera línea: `final class Hola`, la clase que el compilador creó por ti.

## La versión del *bytecode*

Cada `.class` lleva dentro la versión de Java para la que se compiló. Un `.class` compilado con Java 27 **no se puede ejecutar en una JVM más vieja**:

```consola
$ java -cp out Hola
Error: LinkageError occurred while loading main class Hola
	java.lang.UnsupportedClassVersionError: Hola has been compiled by a more recent version of the Java Runtime (class file version 71.0), this version of the Java Runtime only recognizes class file versions up to 69.0
```

Ese error lo verías al ejecutar con Java 25 algo compilado con Java 27 (la versión 71 es Java 27; la 69, Java 25). Si necesitas que tu programa funcione en una versión anterior, compílalo para ella con **`--release`**:

```consola
$ javac --release 25 -d out Hola.java
```

Así, `javac` comprueba además que no uses nada que no exista en Java 25.

## Resumen del flujo

```texto
  ┌──────────────┐  javac -d out Hola.java   ┌───────────────┐  java -cp out Hola  ┌────────────────┐
  │  Hola.java   │ ────────────────────────▶ │ out/Hola.class│ ──────────────────▶ │ ¡Hola, mundo!  │
  │ (código)     │                           │ (bytecode)    │                     │ (se ejecuta)   │
  └──────────────┘                           └───────────────┘                     └────────────────┘
```

Más adelante sumarás dos pasos: empaquetar todos los `.class` en un único archivo `.jar` y usar bibliotecas de otros. Y después aprenderás a dejar que Gradle haga todo esto con un solo comando. Pero ya sabrás qué está haciendo.

> [!resumen] En resumen
>
> `javac Archivo.java` compila y crea `Archivo.class`; `java Archivo` lo ejecuta. `-d carpeta` guarda lo compilado aparte, y `-cp carpeta` le dice a la JVM dónde buscar clases (el *classpath*). Cada cambio en el `.java` exige recompilar. `javap -c` muestra el *bytecode*, y `--release N` compila para una versión anterior de Java.

> [!ejercicio] Practica
>
> 1. Compila `Presentacion.java` de la lección anterior con `javac -d out` y ejecútalo con `java -cp out`.
> 2. Cambia un texto, ejecuta sin recompilar y comprueba que sale el viejo. Recompila y vuelve a ejecutar.
> 3. Borra la carpeta `out` y ejecuta `java -cp out Presentacion`. Lee el error.
> 4. Ejecuta `javap out/Presentacion.class` (sin `-c`). ¿Qué métodos aparecen?

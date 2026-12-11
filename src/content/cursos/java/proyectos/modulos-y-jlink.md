---
titulo: "Módulos y jlink: un Java a la medida"
resumen: "Declara tu proyecto como módulo con `module-info.java` (`requires` y `exports`), compílalo y ejecútalo con `--module-path`, y arma con `jlink` un runtime propio de 77 MB que no necesita tener Java instalado."
minutos: 16
orden: 4
---

Desde Java 9, el JDK está dividido en **módulos**: `java.base` (lo esencial: `String`, colecciones, `java.time`…), `java.sql` (bases de datos), `java.net.http` (cliente HTTP), `java.desktop` (ventanas)… En total, más de 60. Puedes verlos:

```consola
$ java --list-modules
java.base@27.0.1.1
java.compiler@27.0.1.1
java.datatransfer@27.0.1.1
…
```

Tu propio proyecto también puede ser un módulo. Eso tiene dos ventajas: el compilador verifica que declares **todo** lo que usas, y puedes armar un Java **recortado** que solo trae los módulos que tu programa necesita.

> [!nota] ¿Es obligatorio?
>
> No. La mayoría de las aplicaciones, incluidas las de Spring Boot, se ejecutan en el *classpath*, como hiciste en la lección anterior, sin `module-info.java`. Esta lección te enseña qué son los módulos para que los reconozcas, y te muestra `jlink`, que es útil para repartir programas de escritorio o de terminal. Si te parece mucho, puedes leerla rápido y volver después.

## `module-info.java`

Un módulo se declara con un archivo especial, `module-info.java`, en la **raíz** del código (dentro de `src`, al lado de la carpeta `com`):

```texto
src/
├── module-info.java
└── com/tunombre/escuela/…
```

```java title="src/module-info.java" en="m4/escuela"
module com.tunombre.escuela {
    requires org.apache.commons.text;
}
```

- `module com.tunombre.escuela` es el nombre del módulo. Por costumbre, es el mismo que su paquete principal.
- `requires org.apache.commons.text` declara que este módulo **usa** la biblioteca Commons Text. `java.base` no se declara: todos lo usan.

Si un módulo es una biblioteca para otros, además dice qué paquetes deja ver con `exports`:

```java
module com.tunombre.escuela {
    requires org.apache.commons.text;
    exports com.tunombre.escuela.modelo;
}
```

Lo que no se exporta queda **oculto** para los demás módulos, aunque sus clases sean `public`. Es un nivel más de encapsulamiento: `public` dentro de tu módulo, invisible fuera. Nuestro programa no es una biblioteca, así que no necesita `exports`.

## Compilar como módulo

En lugar de `-cp`, se usa `--module-path` (la lista de lugares donde hay **módulos**):

```consola
$ javac --module-path lib -d mods/com.tunombre.escuela $(find src -name "*.java")
```

Las clases quedan en `mods/com.tunombre.escuela`, con un `module-info.class`. Si olvidas el `requires`, el compilador te lo dice con todas sus letras:

```consola
src/com/tunombre/escuela/modelo/Alumno.java:6: error: package org.apache.commons.text is not visible
import org.apache.commons.text.WordUtils;
                         ^
  (package org.apache.commons.text is declared in module org.apache.commons.text, but module com.tunombre.escuela does not read it)
```

*El paquete existe, pero tu módulo no lo "lee"*: falta `requires`. Esta es la ventaja de los módulos: con el *classpath*, una biblioteca faltante solo aparecía al **ejecutar**, como el `NoClassDefFoundError` de la lección anterior.

## Ejecutar como módulo

```consola
$ java --module-path mods:lib --module com.tunombre.escuela/com.tunombre.escuela.App
REPORTE DEL GRUPO 3.º B
========================================
A-001 Ana Pérez        9.40
…
```

`--module` lleva `módulo/clase principal`. En Windows, `mods;lib`.

## `jlink`: tu propio Java

Aquí está lo interesante. Para ejecutar tu programa, quien lo use necesita tener Java instalado. Con `jlink` armas una carpeta con **un Java recortado** que solo incluye tu programa, sus bibliotecas y los módulos del JDK que de verdad usan:

```consola
$ jlink --module-path mods:lib --add-modules com.tunombre.escuela \
    --launcher escuela=com.tunombre.escuela/com.tunombre.escuela.App \
    --output runtime --strip-debug --no-header-files --no-man-pages
```

- `--add-modules com.tunombre.escuela`: el módulo de partida; `jlink` agrega solo lo que necesita.
- `--launcher escuela=…`: crea un comando `escuela` que arranca tu programa.
- `--output runtime`: la carpeta resultante.
- `--strip-debug --no-header-files --no-man-pages`: quita lo que no sirve para ejecutar, y así pesa menos.

El resultado:

```consola
$ du -sh runtime
 77M	runtime
$ runtime/bin/escuela
REPORTE DEL GRUPO 3.º B
========================================
A-001 Ana Pérez        9.40
…
```

77 MB, contra los 368 MB del JDK completo. Esa carpeta `runtime` se puede copiar a otra Mac **sin Java instalado** y funciona. (Para Windows o Linux se arma en ese sistema, con el JDK de ese sistema.)

¿Qué módulos metió `jlink`? Pregúntale al Java recortado:

```consola
$ runtime/bin/java --list-modules
com.tunombre.escuela
java.base@27.0.1.1
java.datatransfer@27.0.1.1
java.desktop@27.0.1.1
java.prefs@27.0.1.1
java.scripting@27.0.1.1
java.xml@27.0.1.1
org.apache.commons.lang3@3.20.0
org.apache.commons.text@1.15.0
```

Tu módulo, las dos bibliotecas y seis módulos del JDK. `java.desktop` (el más pesado) llegó porque Commons Lang lo pide; sin esa biblioteca, el runtime sería todavía más chico.

> [!consejo] Más adelante: `jpackage`
>
> `jlink` crea la carpeta; su hermano `jpackage` la convierte en un **instalador** (`.dmg` en Mac, `.msi` en Windows, `.deb` en Linux). Lo verás al final del módulo, ya con Gradle.

> [!resumen] En resumen
>
> Un módulo se declara en `src/module-info.java` con `requires` (lo que usa) y `exports` (lo que deja ver). Se compila y ejecuta con `--module-path` en lugar de `-cp`, y el compilador detecta las dependencias que faltan. `jlink` arma un Java recortado con tu programa y solo los módulos necesarios. Los módulos son opcionales: la mayoría de las aplicaciones usan el *classpath*.

> [!ejercicio] Practica
>
> 1. Arma el runtime con `jlink` y ejecútalo con `runtime/bin/escuela`.
> 2. Quita el `requires` de `module-info.java` y lee el error del compilador.
> 3. Quita Commons Text del proyecto (vuelve a `nombre.strip()`), borra el `requires` y arma de nuevo el runtime. ¿Cuánto pesa ahora? ¿Qué módulos tiene?
> 4. Ejecuta `java --describe-module java.sql` y observa qué `requires` y qué `exports` tiene un módulo del propio JDK.

---
titulo: "Bibliotecas y el classpath"
resumen: "Usa una biblioteca de otros (Apache Commons Text) descargándola de Maven Central a mano, ponla en el *classpath* para compilar y ejecutar, y descubre las dependencias transitivas con un `NoClassDefFoundError`."
minutos: 18
orden: 3
---

Nadie escribe todo desde cero. Para leer JSON, generar PDF, hablar con una base de datos o capitalizar nombres, alguien ya escribió y probó el código. Ese código empaquetado para que otros lo usen es una **biblioteca** (*library*), y en Java una biblioteca es simplemente un **JAR**.

En esta lección vas a usar una biblioteca **a mano**, sin herramientas. Es un poco tedioso a propósito: cuando Gradle lo haga por ti, sabrás exactamente qué está haciendo.

## El problema

Imagina que los nombres de los alumnos llegan mal escritos, como los teclea cada quien: `"ana PÉREZ"`, `"BETO díaz"`. Quieres guardarlos como `"Ana Pérez"` y `"Beto Díaz"`. Podrías escribir el método tú (separar por espacios, poner mayúscula a la primera letra, minúsculas al resto…), pero la biblioteca **Apache Commons Text** ya tiene uno: `WordUtils.capitalizeFully`.

## Dónde viven las bibliotecas: Maven Central

Las bibliotecas de Java se publican en **Maven Central** (`central.sonatype.com` para buscar, `repo1.maven.org` para descargar). Es el gran almacén público del mundo Java; Gradle descarga de ahí. Aunque se llama "Maven", no tiene que ver con usar la herramienta Maven: es solo el nombre del repositorio.

Cada biblioteca se identifica con tres datos, sus **coordenadas**:

| Dato | Qué es | Commons Text |
| --- | --- | --- |
| *group* | Quién la publica (un dominio al revés) | `org.apache.commons` |
| *artifact* | El nombre de la biblioteca | `commons-text` |
| *version* | La versión | `1.15.0` |

Se escriben juntas separadas por dos puntos: `org.apache.commons:commons-text:1.15.0`. Las verás así en todos lados, incluido Gradle.

## Descargar el JAR

Con esas coordenadas, la URL del JAR se arma sola: el *group* con diagonales, el *artifact*, la versión y el archivo. Crea una carpeta `lib` en el proyecto y descárgalo (también puedes abrir la URL en el navegador y guardar el archivo en `lib`):

```consola
$ mkdir lib
$ curl -o lib/commons-text-1.15.0.jar https://repo1.maven.org/maven2/org/apache/commons/commons-text/1.15.0/commons-text-1.15.0.jar
```

## Usarla en el código

En `Alumno.java`, importa la clase como cualquier otra y úsala en el constructor:

```java title="src/com/tunombre/escuela/modelo/Alumno.java"
package com.tunombre.escuela.modelo;

import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;
import org.apache.commons.text.WordUtils;

public class Alumno {
    // …
    public Alumno(String matricula, String nombre) {
        // … las mismas validaciones
        this.matricula = matricula.strip().toUpperCase();
        this.nombre = WordUtils.capitalizeFully(nombre.strip());
    }
    // … el resto igual
}
```

Y en `App.java`, escribe mal dos de los nombres de ejemplo para ver el efecto:

```java title="src/com/tunombre/escuela/App.java"
            {"A-001", "ana PÉREZ",     "9.5", "9.0", "10",  "9.0", "9.5"},
            // …
            {"A-004", "BETO díaz",     "5.0", "6.0", "5.5", "7.0", "4.5"},
```

## Compilar: el *classpath*

Si compilas como antes, `javac` no sabe dónde está `org.apache.commons.text`:

```consola
$ javac -d clases --source-path src src/com/tunombre/escuela/App.java
src/com/tunombre/escuela/modelo/Alumno.java:6: error: package org.apache.commons.text does not exist
import org.apache.commons.text.WordUtils;
                              ^
1 error
```

*El paquete no existe.* El compilador busca clases en el JDK y en tu código, nada más. Para que busque también en otros lugares, se los das con `-cp` (*classpath*), igual que a `java`:

```consola
$ javac -cp "lib/*" -d clases --source-path src src/com/tunombre/escuela/App.java
```

`"lib/*"` significa "todos los JAR de la carpeta `lib`". Las comillas son importantes: sin ellas, la terminal intentaría expandir el `*` por su cuenta y le pasaría a `javac` algo distinto.

## Ejecutar: el *classpath* otra vez

Ahora a ejecutar. El programa necesita **dos** lugares: tus clases y la biblioteca. En el *classpath* se separan con `:` en macOS y Linux:

```consola
$ java -cp "clases:lib/*" com.tunombre.escuela.App
Exception in thread "main" java.lang.NoClassDefFoundError: org/apache/commons/lang3/StringUtils
	at org.apache.commons.text.WordUtils.capitalizeFully(WordUtils.java:250)
	at org.apache.commons.text.WordUtils.capitalizeFully(WordUtils.java:221)
	at com.tunombre.escuela.modelo.Alumno.<init>(Alumno.java:18)
	at com.tunombre.escuela.App.grupoDeEjemplo(App.java:56)
	at com.tunombre.escuela.App.main(App.java:11)
Caused by: java.lang.ClassNotFoundException: org.apache.commons.lang3.StringUtils
	…
```

¡Compiló, pero falla al ejecutar! Lee la traza de abajo hacia arriba: `main` creó un `Alumno`, que llamó a `WordUtils.capitalizeFully`, que a su vez necesitó una clase **`org.apache.commons.lang3.StringUtils`** que no está en ningún lado.

> [!nota] `NoClassDefFoundError`
>
> Significa: "esta clase existía cuando se compiló el código, pero ahora no la encuentro". Casi siempre es un JAR que falta en el *classpath* al ejecutar. El nombre de la clase te dice qué biblioteca buscar.

## Dependencias transitivas

Commons Text está construida **sobre otra biblioteca**: Apache Commons Lang (`commons-lang3`). Tú no la usas directamente, pero Commons Text sí, así que también la necesitas. Es una **dependencia transitiva**: la dependencia de tu dependencia.

¿Cómo saber cuáles necesita? Junto a cada JAR, Maven Central publica un archivo `.pom` que las enumera. Si abres `https://repo1.maven.org/maven2/org/apache/commons/commons-text/1.15.0/commons-text-1.15.0.pom` verás, entre otras cosas:

```xml
<dependency>
  <groupId>org.apache.commons</groupId>
  <artifactId>commons-lang3</artifactId>
  …
</dependency>
```

En el mismo archivo, la propiedad `<commons.lang3.version>3.20.0</commons.lang3.version>` dice qué versión espera Commons Text 1.15.0: la 3.20.0. Descárgala también:

```consola
$ curl -o lib/commons-lang3-3.20.0.jar https://repo1.maven.org/maven2/org/apache/commons/commons-lang3/3.20.0/commons-lang3-3.20.0.jar
```

Y ahora sí:

```consola
$ java -cp "clases:lib/*" com.tunombre.escuela.App
REPORTE DEL GRUPO 3.º B
========================================
A-001 Ana Pérez        9.40
A-002 Luis Gómez       6.60
A-003 Sofía Ruiz       9.00
A-004 Beto Díaz        5.60
…
```

Los nombres salen bien escritos aunque los datos venían revueltos.

> [!aviso] En Windows, punto y coma
>
> En Windows el separador del *classpath* es `;` en lugar de `:`. El mismo comando sería `java -cp "clases;lib/*" com.tunombre.escuela.App`. Es uno de los detalles que hacen poco práctico escribir los comandos a mano.

## El problema de hacerlo a mano

Para una biblioteca con una dependencia, funcionó. Pero piensa en Spring Boot: una aplicación web sencilla usa **más de cien JAR**, cada uno con su versión exacta, y muchos dependen de otros. A mano tendrías que:

- Leer cada `.pom` y descargar cada dependencia transitiva, y las de esas.
- Resolver los choques: ¿qué pasa si dos bibliotecas piden versiones distintas de la misma?
- Actualizar todo cuando sale una versión con un arreglo de seguridad.
- Escribir `-cp` con `:` o `;` según el sistema.
- Guardar los JAR en algún lado o explicarle a tu equipo cuáles bajar.

Exactamente para esto existen Gradle (y Maven): tú escribes **una línea** con las coordenadas de la biblioteca, y la herramienta descarga todo lo que haga falta. Antes de llegar ahí, la siguiente lección cierra la parte "a mano" con una herramienta del JDK que vale la pena conocer.

> [!resumen] En resumen
>
> Una biblioteca es un JAR publicado en Maven Central con coordenadas `group:artifact:version`. Para usarla, va en el *classpath* al compilar (`javac -cp "lib/*"`) y al ejecutar (`java -cp "clases:lib/*"`, con `;` en Windows). Si falta un JAR al ejecutar, aparece `NoClassDefFoundError`. Las bibliotecas dependen de otras (dependencias transitivas), y manejarlas a mano es justo lo que una herramienta como Gradle evita.

> [!ejercicio] Practica
>
> 1. Haz que funcione el proyecto con Commons Text. Luego quita `commons-lang3` de `lib` y vuelve a ver el error.
> 2. Busca `commons-text` en `central.sonatype.com`. ¿Cuál es la versión más reciente? ¿Cuántas versiones se han publicado?
> 3. Usa `WordUtils.initials(alumno.getNombre())` para mostrar las iniciales de cada alumno en el reporte.
> 4. Con `jar --list --file lib/commons-text-1.15.0.jar`, busca en qué paquete está `WordUtils`. ¿Qué otras clases tiene ese paquete?

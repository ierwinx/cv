---
titulo: "Archivos JAR: tu programa en un solo archivo"
resumen: "Empaqueta las clases en un `.jar` con la herramienta `jar`, indica la clase principal con `--main-class` para ejecutarlo con `java -jar`, mira su `MANIFEST.MF` y automatiza todo con un pequeño script."
minutos: 14
orden: 2
---

Tu programa ya compila, pero es una carpeta llena de `.class`. Para dárselo a alguien tendrías que mandarle la carpeta completa y explicarle el comando con `-cp`. Java tiene una forma mejor: el **archivo JAR** (*Java ARchive*).

## Qué es un JAR

Un `.jar` es un archivo **ZIP** con extensión `.jar` que contiene:

- Las clases compiladas, con su árbol de paquetes.
- Una carpeta `META-INF` con un archivo `MANIFEST.MF`: una ficha con datos del paquete, como cuál es la clase principal.
- A veces, otros archivos que el programa necesita (imágenes, configuración…).

Casi todo en el mundo Java viaja en JAR: las bibliotecas que descargarás, las aplicaciones de Spring Boot y los programas de escritorio.

## Crear el JAR

El JDK trae la herramienta `jar`. Desde la carpeta `escuela`, con las clases ya compiladas en `clases`:

```consola
$ jar --create --file escuela.jar --main-class com.tunombre.escuela.App -C clases .
```

Por partes:

- `--create`: crea un archivo nuevo.
- `--file escuela.jar`: cómo se llama.
- `--main-class com.tunombre.escuela.App`: la clase con el `main`. Se guarda en el manifiesto.
- `-C clases .`: entra a la carpeta `clases` y mete **todo** lo que hay (`.`). Sin el `-C`, el JAR guardaría las rutas como `clases/com/…` y Java no encontraría las clases.

Ahora el programa se ejecuta con `java -jar`, sin `-cp` ni nombre de clase:

```consola
$ java -jar escuela.jar
REPORTE DEL GRUPO 3.º B
========================================
A-001 Ana Pérez        9.40
…
```

Ese archivo de unos 10 KB es tu programa completo. Funciona en cualquier computadora con Java 27 o posterior, sea Windows, macOS o Linux.

## Qué hay adentro

Con `--list` ves el contenido:

```consola
$ jar --list --file escuela.jar
META-INF/
META-INF/MANIFEST.MF
com/
com/tunombre/
com/tunombre/escuela/
com/tunombre/escuela/App.class
com/tunombre/escuela/modelo/
com/tunombre/escuela/modelo/Alumno.class
com/tunombre/escuela/modelo/Calificacion.class
com/tunombre/escuela/modelo/Grupo.class
com/tunombre/escuela/modelo/Materia.class
```

Y como es un ZIP, cualquier programa de ZIP lo abre. Para leer el manifiesto sin descomprimir nada (en macOS y Linux):

```consola
$ unzip -p escuela.jar META-INF/MANIFEST.MF
Manifest-Version: 1.0
Created-By: 27.0.1.1 (Oracle Corporation)
Main-Class: com.tunombre.escuela.App
```

La línea `Main-Class` es la que lee `java -jar` para saber dónde empezar.

## Sin clase principal

Si creas el JAR sin `--main-class`, es un JAR válido, pero `java -jar` no sabe qué ejecutar:

```consola
$ jar --create --file escuela.jar -C clases .
$ java -jar escuela.jar
no main manifest attribute, in escuela.jar
```

*No hay atributo principal en el manifiesto.* Las **bibliotecas** se empaquetan así, porque no son programas: son clases para que otros las usen. Aun así, puedes ejecutar un JAR sin `Main-Class` si le dices la clase tú, usando el JAR como *classpath*:

```consola
$ java -cp escuela.jar com.tunombre.escuela.App
```

> [!nota] `-cp` acepta carpetas y JAR
>
> El *classpath* es la lista de lugares donde Java busca clases. Cada lugar puede ser una carpeta (como `clases`) o un archivo `.jar`. En la siguiente lección pondrás varios JAR en el *classpath* a la vez.

## Automatizar con un script

Cada vez que cambias el código tienes que repetir dos comandos (y borrar lo viejo para no mezclar clases de versiones distintas). Cuando algo se repite, se automatiza. En macOS y Linux, un script de terminal basta:

```sh title="construir.sh"
#!/bin/sh
# Compila el proyecto y arma escuela.jar desde cero.
set -e
rm -rf clases escuela.jar
javac -d clases --source-path src src/com/tunombre/escuela/App.java
jar --create --file escuela.jar --main-class com.tunombre.escuela.App -C clases .
echo "Listo: escuela.jar"
```

`set -e` detiene el script en cuanto un comando falla (si `javac` encuentra un error, no se arma un JAR viejo). Dale permiso de ejecución una vez y úsalo:

```consola
$ chmod +x construir.sh
$ ./construir.sh
Listo: escuela.jar
```

Acabas de escribir una **herramienta de construcción** (*build tool*) muy pequeña. Las de verdad, como Gradle, hacen lo mismo y mucho más: solo recompilan lo que cambió, descargan bibliotecas, corren las pruebas y funcionan igual en Windows. Pero la idea es esta.

> [!resumen] En resumen
>
> Un JAR es un ZIP con tus clases y un `META-INF/MANIFEST.MF`. Se crea con `jar --create --file x.jar --main-class paquete.Clase -C clases .` y se ejecuta con `java -jar x.jar`. Sin `Main-Class` en el manifiesto, se ejecuta con `java -cp x.jar paquete.Clase`. Los pasos repetidos de compilar y empaquetar se guardan en un script.

> [!ejercicio] Practica
>
> 1. Arma `escuela.jar`, cópialo a otra carpeta (por ejemplo, el Escritorio) y ejecútalo desde ahí.
> 2. Abre el JAR con el programa de ZIP de tu sistema (puede que tengas que renombrarlo a `.zip`) y busca el manifiesto.
> 3. Cambia el título del reporte en `App`, corre `./construir.sh` y comprueba que el JAR nuevo muestra el cambio.
> 4. Crea un segundo programa en `com.tunombre.escuela.Resumen` que solo imprima el promedio general. Ejecútalo desde el mismo JAR con `java -cp`.

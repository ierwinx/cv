---
titulo: "La terminal: lo mínimo imprescindible"
resumen: "Qué es la terminal, cómo abrirla y los cinco comandos que vas a usar en todo el curso: `pwd`, `ls`, `cd`, `mkdir` y cómo ejecutar un programa."
minutos: 12
orden: 3
---

La **terminal** (también llamada consola o línea de comandos) es una ventana donde le das órdenes a la computadora escribiendo, en lugar de hacer clic. Al principio impone, pero para programar en Java es imprescindible: ahí compilarás, ejecutarás tus programas, arrancarás tu servidor web y hablarás con la base de datos.

## Abrir la terminal

- **macOS:** pulsa <kbd>⌘</kbd> + <kbd>Espacio</kbd>, escribe **Terminal** y pulsa <kbd>Intro</kbd>.
- **Windows:** pulsa la tecla de Windows, escribe **Terminal** (o **PowerShell**) y ábrela.
- **Linux:** casi siempre <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>T</kbd>.

Verás una línea que termina en `$`, `%` o `>`. Es el **indicador** (*prompt*): significa que la terminal espera una orden. En este curso, los ejemplos de terminal empiezan con `$`; **no lo escribas**, escribe solo lo que va detrás.

## Dónde estoy: `pwd`

La terminal siempre está "dentro" de una carpeta, la **carpeta actual**. Para saber cuál es:

```consola
$ pwd
/Users/erwin
```

En Windows con PowerShell también funciona `pwd`.

## Qué hay aquí: `ls`

```consola
$ ls
Desktop    Documents    Downloads    Music
```

`ls` lista lo que hay en la carpeta actual. En PowerShell también existe; en el viejo `cmd` de Windows sería `dir`.

## Moverse: `cd`

`cd` (*change directory*) cambia de carpeta:

```consola
$ cd Documents
$ pwd
/Users/erwin/Documents
$ cd ..
$ pwd
/Users/erwin
```

- `cd nombre` entra en una carpeta que está dentro de la actual.
- `cd ..` sube a la carpeta de arriba.
- `cd` solo (o `cd ~`) te lleva a tu carpeta personal.

> [!consejo] La tecla Tab escribe por ti
>
> Escribe `cd Docu` y pulsa <kbd>Tab</kbd>: la terminal completa el nombre. Úsalo siempre, evita erratas. Y con la flecha <kbd>↑</kbd> recuperas los comandos que ya escribiste.

## Crear una carpeta: `mkdir`

Crea la carpeta donde vivirán tus programas del curso:

```consola
$ mkdir curso-java
$ cd curso-java
```

## Ejecutar un programa

Cualquier palabra que escribas al principio de la línea es el nombre de un programa. Lo que va después son sus **argumentos**, separados por espacios:

```consola
$ java -version
```

Aquí el programa es `java` y su argumento es `-version`. Los argumentos que empiezan por guion se llaman **opciones**. Casi todos los programas aceptan `--help` para explicar sus opciones:

```consola
$ javac --help
```

## Detener un programa

Si un programa se queda trabajando y quieres pararlo (te pasará cuando arranques un servidor web), pulsa <kbd>Ctrl</kbd> + <kbd>C</kbd>. Funciona igual en los tres sistemas, también en Mac (es <kbd>Ctrl</kbd>, no <kbd>⌘</kbd>).

## Abrir la carpeta en el explorador

A veces es más cómodo ver los archivos con el ratón:

- **macOS:** `open .`
- **Windows:** `explorer .`
- **Linux:** `xdg-open .`

El punto `.` significa "la carpeta actual", y `..`, "la de arriba". Los verás mucho.

> [!resumen] En resumen
>
> La terminal ejecuta órdenes escritas. `pwd` dice dónde estás, `ls` lista lo que hay, `cd` te mueve (`..` sube), `mkdir` crea carpetas y <kbd>Ctrl</kbd> + <kbd>C</kbd> detiene un programa. Usa <kbd>Tab</kbd> para completar nombres y <kbd>↑</kbd> para repetir comandos.

> [!ejercicio] Practica
>
> 1. Abre una terminal y averigua en qué carpeta empieza.
> 2. Crea la carpeta `curso-java` en tu carpeta personal y entra en ella.
> 3. Dentro, crea otra llamada `primeros-pasos`, entra, y vuelve a subir con `cd ..`.
> 4. Abre `curso-java` en el explorador de archivos desde la terminal.

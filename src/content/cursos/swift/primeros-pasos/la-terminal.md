---
titulo: "La terminal: lo mínimo imprescindible"
resumen: "Moverte por carpetas, listar archivos y ejecutar programas desde la Terminal del Mac. Cinco órdenes que usarás durante todo el curso."
minutos: 12
orden: 3
---

La terminal es una ventana donde escribes órdenes en vez de hacer clic. Las primeras lecciones del curso ejecutan los programas desde ahí, así que dedicamos diez minutos a perderle el miedo. No hace falta dominarla: con cinco órdenes vas sobrado.

## Abrir la Terminal

Está en **Aplicaciones → Utilidades → Terminal**. Más rápido: pulsa <kbd>⌘</kbd> + <kbd>Espacio</kbd>, escribe "Terminal" y pulsa <kbd>Intro</kbd>. Como la vas a usar mucho, arrástrala al Dock.

## Qué estás viendo

Al abrirla aparece una línea parecida a esta, que se llama el **prompt**:

```consola
erwin@MacBook-Pro ~ %
```

Te está diciendo tres cosas: quién eres (`erwin`), en qué Mac estás (`MacBook-Pro`) y, lo único que de verdad importa, **en qué carpeta estás ahora mismo** (`~`, que significa tu carpeta personal). El símbolo final, `%`, marca dónde empiezas a escribir.

> [!nota] Los bloques de terminal del curso
>
> En la documentación de internet verás muchas veces órdenes que empiezan por `$` o `%`. Es la convención para decir "esto se escribe en la terminal", y **ese símbolo no se escribe**. En este curso los bloques de terminal no lo llevan, para que puedas copiarlos tal cual.

La idea clave es que **la terminal siempre está situada dentro de una carpeta**. Todo lo que hagas ocurre ahí, igual que cuando tienes una ventana del Finder abierta en una carpeta concreta.

## Las cinco órdenes

### Dónde estoy

```bash
pwd
```

```salida
/Users/erwin
```

`pwd` viene de *print working directory*: escribe la carpeta en la que estás.

### Qué hay aquí

```bash
ls
```

```salida
Desktop    Documents    Downloads    Music    Pictures
```

Verás los nombres en inglés aunque tu Finder los muestre en español ("Escritorio", "Documentos"): el Finder los traduce, pero la carpeta real se llama así. Un truco útil es `ls -la`, que además muestra los archivos ocultos y su tamaño.

### Entrar en una carpeta

`cd` viene de *change directory*, cambiar de directorio.

```bash
cd Documents
```

El prompt cambiará para reflejar que ahora estás dentro. Para **salir** a la carpeta que la contiene se usan dos puntos:

```bash
cd ..
```

Y para volver de un salto a tu carpeta personal, desde donde estés:

```bash
cd ~
```

> [!consejo] Arrastra la carpeta a la terminal
>
> Escribir rutas largas a mano es incómodo y propenso a erratas. Escribe `cd`, con el espacio al final, y **arrastra una carpeta desde el Finder hasta la ventana de la Terminal**. La ruta se escribe sola. Luego pulsas <kbd>Intro</kbd>.

> [!consejo] El tabulador te autocompleta
>
> Escribe las primeras letras de una carpeta y pulsa <kbd>Tab</kbd>. La terminal completa el resto. Si hay varias que empiezan igual, pulsa <kbd>Tab</kbd> dos veces para verlas todas. Es el atajo que más tiempo te va a ahorrar.

### Crear una carpeta

```bash
mkdir mis-programas
```

### Ejecutar un programa de Swift

Esta es la que más usarás en las primeras lecciones. Estando en la carpeta donde está el archivo:

```bash
swift hola.swift
```

La orden `swift` compila el archivo y lo ejecuta en un solo paso. La estrenarás en la siguiente lección.

## Tu carpeta de trabajo para el curso

Vamos a crear ahora el sitio donde guardarás todo lo que escribas. Escribe, línea por línea:

```bash
cd ~
mkdir curso-swift
cd curso-swift
pwd
```

El último comando te enseña la ruta completa de tu nueva carpeta. **Apúntala o memorízala**: es a donde tendrás que volver cada vez que empieces a trabajar.

```salida
/Users/erwin/curso-swift
```

> [!consejo] Abrir el Finder en la carpeta donde estás
>
> Escribe `open .` (con el punto) y se abrirá una ventana del Finder justo en la carpeta en la que está la terminal. Muy útil para ver tus archivos de la forma de siempre.

> [!aviso] Ojo con los espacios y los acentos
>
> Evita poner espacios, acentos o eñes en los nombres de carpetas y archivos de programación. Una ruta como `Mis Programas/año 1` te dará problemas tarde o temprano. Usa guiones: `mis-programas/ano-1`.

## Cuatro atajos que conviene saber ya

| Atajo | Qué hace |
| --- | --- |
| <kbd>Flecha arriba</kbd> | Recupera la orden anterior. Pulsando varias veces recorres el historial entero. |
| <kbd>Tab</kbd> | Autocompleta nombres de archivos y carpetas. |
| <kbd>Control</kbd> + <kbd>C</kbd> | Interrumpe el programa que se está ejecutando. Tu salida de emergencia cuando algo se queda colgado. Ojo: es <kbd>Control</kbd>, no <kbd>⌘</kbd>. |
| <kbd>⌘</kbd> + <kbd>K</kbd> | Limpia la pantalla. |

> [!error] zsh: command not found
>
> No pasa nada, de verdad. La terminal solo ejecuta lo que entiende; si no lo entiende te lo dice y no hace nada. Ese mensaje significa exactamente eso: revisa si lo has escrito bien y vuelve a intentarlo con la flecha arriba.

> [!resumen] En resumen
>
> La terminal siempre está dentro de una carpeta. `pwd` te dice cuál, `ls` te enseña qué hay, `cd` te mueve, `mkdir` crea carpetas y `swift archivo.swift` ejecuta tus programas. Con el tabulador y la flecha arriba escribirás la mitad.

> [!ejercicio] Practica
>
> 1. Averigua en qué carpeta se abre tu terminal por defecto.
> 2. Crea dentro de `curso-swift` una subcarpeta llamada `modulo-0` y entra en ella.
> 3. Comprueba con `pwd` que estás dentro y con `ls` que está vacía.
> 4. Sube un nivel con `cd ..` y vuelve a listar: ahora deberías ver `modulo-0`.
> 5. Escribe `open .` y comprueba que el Finder te enseña lo mismo que `ls`.

> [!nota] Esta lección en Kotlin
>
> [La terminal: lo mínimo imprescindible](/cursos/kotlin/primeros-pasos/la-terminal.html): las mismas órdenes, también para Windows y Linux.

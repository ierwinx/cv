---
titulo: "La terminal: lo mínimo imprescindible"
resumen: "Moverte por carpetas, listar archivos y ejecutar programas desde la línea de comandos en Windows, macOS o Linux. Cinco órdenes que usarás durante todo el curso."
minutos: 12
orden: 3
---

La terminal es una ventana donde escribes órdenes en vez de hacer clic. Las primeras lecciones del curso compilan y ejecutan los programas desde ahí, así que dedicamos diez minutos a perderle el miedo. No hace falta dominarla: con cinco órdenes vas sobrado.

## Abrir la terminal

| Sistema | Cómo abrirla |
| --- | --- |
| Windows | Busca **Terminal** en el menú Inicio. Se abre con **PowerShell**, que es lo que usaremos. |
| macOS | <kbd>⌘</kbd> + <kbd>Espacio</kbd>, escribe "Terminal" y pulsa <kbd>Intro</kbd>. |
| Linux | Normalmente <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>T</kbd>, o busca "Terminal" entre tus aplicaciones. |

> [!nota] En Windows, PowerShell y no cmd
>
> Windows tiene dos terminales: la antigua (`cmd`) y PowerShell. Usa siempre **PowerShell**: entiende las mismas órdenes que macOS y Linux para todo lo que haremos (`pwd`, `ls`, `cd`, `mkdir`), así que los ejemplos del curso te sirven tal cual.

## Qué estás viendo

Al abrirla aparece una línea parecida a esta, que se llama el **prompt**:

```consola
erwin@portatil:~$
```

En PowerShell se ve algo así: `PS C:\Users\erwin>`. Sea cual sea su forma, te dice lo único que de verdad importa: **en qué carpeta estás ahora mismo**. El `~` de macOS y Linux significa "tu carpeta personal". El símbolo final, `$`, `%` o `>`, marca dónde empiezas a escribir.

> [!nota] Los bloques de terminal del curso
>
> En la documentación de internet verás muchas veces órdenes que empiezan por `$`. Es la convención para decir "esto se escribe en la terminal", y **ese símbolo no se escribe**. En este curso los bloques de terminal no lo llevan, para que puedas copiarlos tal cual.

La idea clave es que **la terminal siempre está situada dentro de una carpeta**. Todo lo que hagas ocurre ahí, igual que cuando tienes una ventana del explorador de archivos abierta en una carpeta concreta.

## Las cinco órdenes

### Dónde estoy

```bash
pwd
```

```salida
/Users/erwin
```

En Windows verás algo como `C:\Users\erwin`. `pwd` viene de *print working directory*: escribe la carpeta en la que estás.

### Qué hay aquí

```bash
ls
```

```salida
Desktop    Documents    Downloads    Music    Pictures
```

Las carpetas personales suelen llamarse en inglés aunque tu explorador las muestre en español. En macOS y Linux, `ls -la` además muestra los archivos ocultos y su tamaño.

### Entrar en una carpeta

`cd` viene de *change directory*, cambiar de directorio.

```bash
cd Documents
```

El prompt cambiará para reflejar que ahora estás dentro. Para **salir** a la carpeta que la contiene se usan dos puntos:

```bash
cd ..
```

Y para volver de un salto a tu carpeta personal, desde donde estés (también funciona en PowerShell):

```bash
cd ~
```

> [!consejo] Arrastra la carpeta a la terminal
>
> Escribir rutas largas a mano es incómodo y propenso a erratas. Escribe `cd`, con el espacio al final, y **arrastra una carpeta desde el explorador hasta la ventana de la terminal**. La ruta se escribe sola. Luego pulsas <kbd>Intro</kbd>.

> [!consejo] El tabulador te autocompleta
>
> Escribe las primeras letras de una carpeta y pulsa <kbd>Tab</kbd>. La terminal completa el resto. Si hay varias que empiezan igual, pulsa <kbd>Tab</kbd> varias veces para recorrerlas. Es el atajo que más tiempo te va a ahorrar.

### Crear una carpeta

```bash
mkdir mis-programas
```

### Compilar y ejecutar un programa de Kotlin

Esta es la que más usarás en las primeras lecciones. Kotlin necesita dos pasos: primero **compilar** el archivo con `kotlinc` y después **ejecutar** el resultado con `java`:

```bash
kotlinc hola.kt -include-runtime -d hola.jar
java -jar hola.jar
```

Parece mucho, pero en la siguiente lección verás qué significa cada trozo.

## Tu carpeta de trabajo para el curso

Vamos a crear ahora el sitio donde guardarás todo lo que escribas. Escribe, línea por línea:

```bash
cd ~
mkdir curso-kotlin
cd curso-kotlin
pwd
```

El último comando te enseña la ruta completa de tu nueva carpeta. **Apúntala o memorízala**: es a donde tendrás que volver cada vez que empieces a trabajar.

```salida
/Users/erwin/curso-kotlin
```

> [!aviso] Ojo con los espacios y los acentos
>
> Evita poner espacios, acentos o eñes en los nombres de carpetas y archivos de programación. Una ruta como `Mis Programas/año 1` te dará problemas tarde o temprano, y en Windows aún más. Usa guiones: `mis-programas/ano-1`.

## Cuatro atajos que conviene saber ya

| Atajo | Qué hace |
| --- | --- |
| <kbd>Flecha arriba</kbd> | Recupera la orden anterior. Pulsando varias veces recorres el historial entero. |
| <kbd>Tab</kbd> | Autocompleta nombres de archivos y carpetas. |
| <kbd>Ctrl</kbd> + <kbd>C</kbd> | Interrumpe el programa que se está ejecutando. Tu salida de emergencia cuando algo se queda colgado. También en Mac es <kbd>Control</kbd>, no <kbd>⌘</kbd>. |
| `clear` | Limpia la pantalla. Funciona en los tres sistemas. |

> [!error] command not found · no se reconoce como nombre de un cmdlet
>
> No pasa nada, de verdad. La terminal solo ejecuta lo que entiende; si no lo entiende te lo dice y no hace nada. Ese mensaje significa exactamente eso: revisa si lo has escrito bien y vuelve a intentarlo con la flecha arriba.

> [!resumen] En resumen
>
> La terminal siempre está dentro de una carpeta. `pwd` te dice cuál, `ls` te enseña qué hay, `cd` te mueve y `mkdir` crea carpetas. Tus programas se compilan con `kotlinc` y se ejecutan con `java -jar`. En Windows usa PowerShell. Con el tabulador y la flecha arriba escribirás la mitad.

> [!ejercicio] Practica
>
> 1. Averigua en qué carpeta se abre tu terminal por defecto.
> 2. Crea dentro de `curso-kotlin` una subcarpeta llamada `modulo-0` y entra en ella.
> 3. Comprueba con `pwd` que estás dentro y con `ls` que está vacía.
> 4. Sube un nivel con `cd ..` y vuelve a listar: ahora deberías ver `modulo-0`.
> 5. Pulsa <kbd>Flecha arriba</kbd> cuatro veces y observa cómo van apareciendo las órdenes que acabas de escribir.

> [!nota] Esta lección en Swift
>
> [La terminal: lo mínimo imprescindible](/cursos/swift/primeros-pasos/la-terminal.html): las mismas órdenes, en la Terminal del Mac.

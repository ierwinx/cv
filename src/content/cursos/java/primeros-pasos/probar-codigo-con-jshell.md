---
titulo: "Probar código al momento con JShell"
resumen: "JShell, la consola interactiva del JDK: escribe una línea de Java y ve el resultado al instante, sin archivos ni compilar. Sus comandos `/vars`, `/list`, `/edit` y `/exit`."
minutos: 8
orden: 6
---

Crear un archivo, guardarlo y ejecutarlo está bien para un programa, pero a veces solo quieres saber **qué hace una línea**: cuánto da `10 / 3`, cómo se pone un texto en mayúsculas… Para eso el JDK trae **JShell**, una consola donde escribes Java y ves el resultado al momento. Este tipo de herramienta se llama **REPL** (*read–eval–print loop*: lee, evalúa, imprime, repite).

## Abrir JShell

```consola
$ jshell
|  Welcome to JShell -- Version 27.0.1
|  For an introduction type: /help intro

jshell>
```

El indicador cambia a `jshell>`: ya no le hablas a la terminal, sino a Java.

## Probar cosas

Escribe una expresión y pulsa <kbd>Intro</kbd>:

```consola
jshell> 2 + 3
$1 ==> 5

jshell> 10 / 3
$2 ==> 3

jshell> 10.0 / 3
$3 ==> 3.3333333333333335
```

JShell muestra el resultado y le pone un nombre automático (`$1`, `$2`…) por si quieres reutilizarlo. ¿Ya viste la sorpresa? `10 / 3` da `3`, no `3.33`. En la lección de números entenderás por qué. Es justo el tipo de cosas que conviene descubrir en JShell.

Puedes guardar datos con nombre y usarlos después:

```consola
jshell> var nombre = "Ana"
nombre ==> "Ana"

jshell> nombre.toUpperCase()
$5 ==> "ANA"

jshell> IO.println("Hola, " + nombre)
Hola, Ana
```

En JShell **el punto y coma es opcional** al final de una línea. En los archivos `.java`, no.

## Comandos de JShell

Lo que empieza con `/` no es Java, sino una orden para JShell:

| Comando | Qué hace |
| --- | --- |
| `/vars` | Muestra los datos que has guardado. |
| `/list` | Muestra todo lo que has escrito. |
| `/edit` | Abre un editor para cambiar algo largo. |
| `/reset` | Borra todo y empieza de cero. |
| `/help` | La ayuda. |
| `/exit` | Sale de JShell (también <kbd>Ctrl</kbd> + <kbd>D</kbd>). |

Y un truco que usarás mucho: escribe `nombre.` y pulsa <kbd>Tab</kbd>. JShell te muestra **todo lo que puedes hacer** con ese dato. Es una forma estupenda de explorar.

## Los errores también se ven al momento

```consola
jshell> int edad = "treinta"
|  Error:
|  incompatible types: java.lang.String cannot be converted to int
|  int edad = "treinta";
|             ^-------^
```

Nada se rompe: corriges y sigues.

> [!consejo] Úsalo durante todo el curso
>
> Cada vez que una lección te haga dudar ("¿y si pongo un número negativo?", "¿qué pasa si el texto está vacío?"), abre JShell y pruébalo. Es la forma más rápida de aprender cómo se comporta Java de verdad.

> [!resumen] En resumen
>
> `jshell` abre una consola donde escribes Java y ves el resultado al instante, sin crear archivos. El punto y coma es opcional, <kbd>Tab</kbd> sugiere lo que puedes escribir, y los comandos empiezan por `/`: `/vars`, `/list`, `/reset`, `/exit`.

> [!ejercicio] Practica
>
> 1. Abre JShell y calcula `7 * 8`, `100 - 1` y `15 / 4`. ¿Te sorprende alguno?
> 2. Guarda tu nombre con `var nombre = "…"` y prueba `nombre.length()` y `nombre.toLowerCase()`.
> 3. Escribe `nombre.` y pulsa <kbd>Tab</kbd> dos veces. Elige tres métodos que no conozcas y pruébalos.
> 4. Usa `/vars` y luego `/exit`.

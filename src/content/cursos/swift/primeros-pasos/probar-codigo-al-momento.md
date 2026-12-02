---
titulo: "Probar código al momento"
resumen: "La consola interactiva de Swift (`swift repl`) y la macro `#Playground` de Xcode: dos formas de probar una idea en segundos, sin crear archivos ni proyectos."
minutos: 8
orden: 6
---

Muchas veces no querrás escribir un programa: solo comprobar algo rápido. ¿Cuánto da esta cuenta? ¿Esto compila? ¿Qué pasa si sumo un texto y un número? Para eso hay herramientas que ejecutan cada línea en cuanto la escribes.

## La consola interactiva de Swift

En la Terminal escribe:

```bash
swift repl
```

```consola
Welcome to Apple Swift version 6.x.x (swiftlang-6.x.x.x.x clang-xxxx.x.x.x).
Type :help for assistance.
1> 
```

Ese `1>` es el prompt de Swift: te está pidiendo la primera línea. *REPL* son las siglas en inglés de "leer, evaluar, imprimir, repetir", que es justo lo que hace: lee lo que escribes, lo ejecuta, te enseña el resultado y vuelve a esperar.

Escribe una operación y pulsa <kbd>Intro</kbd>:

```consola
1> 2 + 2
$R0: Int = 4
```

La respuesta tiene tres partes: un nombre que Swift le pone al resultado (`$R0`), el **tipo** de dato (`Int`, un número entero) y el valor (`4`). Del tipo hablaremos mucho en el próximo módulo; por ahora fíjate en que Swift siempre sabe qué clase de dato tiene entre manos.

Prueba algunas más:

```consola
2> 10 / 4
$R1: Int = 2
3> 10.0 / 4
$R2: Double = 2.5
4> "Hola" + " mundo"
$R3: String = "Hola mundo"
```

Fíjate en las dos divisiones: con números enteros el resultado es entero (`Int`), y en cuanto uno tiene decimales, el resultado también los tiene (`Double`). Y el `+` entre dos textos (`String`) los pega.

También puedes guardar un dato con un nombre y usarlo después:

```consola
5> let nombre = "Ana"
nombre: String = "Ana"
6> print("Hola, \(nombre)")
Hola, Ana
```

Para salir, escribe `:quit` o pulsa <kbd>Control</kbd> + <kbd>D</kbd>.

> [!aviso] Lo que escribes en la consola no se guarda
>
> Al salir, todo desaparece. La consola es para probar, no para trabajar: cuando algo funcione y quieras conservarlo, pásalo a un archivo `.swift`.

> [!consejo] Usa la flecha arriba
>
> Igual que en la terminal, <kbd>Flecha arriba</kbd> recupera las líneas anteriores. Es la forma más rápida de corregir una errata: recuperas la línea, la arreglas y pulsas <kbd>Intro</kbd>.

## La macro `#Playground` de Xcode

Dentro de Xcode hay otra forma de probar, más visual: escribes un bloque `#Playground` en cualquier archivo y Xcode te enseña, a la derecha, el valor de cada línea.

```swift title="Pruebas.swift"
import Playgrounds

#Playground {
    let precio = 120
    let cantidad = 3
    let total = precio * cantidad
}
```

Mientras escribes, el **lienzo** (*canvas*) de la derecha muestra `precio`, `cantidad` y `total` con sus valores, sin ejecutar la app ni mirar la consola. Si no ves el lienzo, actívalo con **Editor → Canvas** (<kbd>⌥</kbd> + <kbd>⌘</kbd> + <kbd>Intro</kbd>).

No hace falta que lo uses todavía: los ejemplos de los próximos módulos funcionan igual de bien en la consola o en `main.swift`. Pero cuando tengas un proyecto de app abierto y quieras comprobar una cuenta o una transformación de datos sin lanzar el simulador, acuérdate de que existe.

> [!nota] ¿Y los archivos .playground?
>
> Durante años Xcode tuvo un tipo de archivo aparte, los *playgrounds*, y por internet hay miles de ejemplos y tutoriales con ellos. La macro `#Playground` es su sustituta moderna: funciona dentro de tus proyectos de siempre, sin un archivo especial. En este curso usamos la macro.

## Cuándo usar cada cosa

| Herramienta | Úsala para |
| --- | --- |
| `swift repl` | Comprobar en segundos qué hace una línea o qué tipo tiene un valor. |
| `#Playground` | Probar un trozo de código dentro de un proyecto, viendo todos los valores a la vez. |
| Un archivo o un proyecto | Todo lo que quieras conservar, y cualquier programa de más de unas líneas. |

> [!resumen] En resumen
>
> `swift repl` abre una consola donde cada línea se ejecuta al pulsar <kbd>Intro</kbd> y te dice su tipo y su valor. En Xcode, un bloque `#Playground` muestra el valor de cada línea en el lienzo. Ninguno guarda nada: lo que quieras conservar, va a un archivo.

> [!ejercicio] Practica en la consola
>
> 1. Abre `swift repl` y calcula cuántos minutos tiene una semana.
> 2. Escribe `7 / 2` y luego `7.0 / 2`. Mira el tipo de cada resultado.
> 3. Escribe `"Swift " + "6"` y luego `"Swift " + 6`, sin comillas en el 6. La segunda dará error: léelo e intenta explicar con tus palabras qué le molesta a Swift.
> 4. Guarda tu nombre con `let nombre = "…"` e imprime un saludo con `print("Hola, \(nombre)")`.
> 5. Sal con `:quit`.

> [!nota] Esta lección en Kotlin
>
> [Probar código al momento](/cursos/kotlin/primeros-pasos/probar-codigo-al-momento.html): el Kotlin Playground, en el navegador.

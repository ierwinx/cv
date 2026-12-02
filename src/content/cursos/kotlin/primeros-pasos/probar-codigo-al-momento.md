---
titulo: "Probar código al momento"
resumen: "El Kotlin Playground: ejecutar Kotlin en el navegador para probar una idea en segundos, sin crear archivos ni proyectos ni esperar a Gradle."
minutos: 8
orden: 6
---

Muchas veces no querrás escribir un programa: solo comprobar algo rápido. ¿Cuánto da esta cuenta? ¿Esto compila? ¿Qué pasa si sumo un texto y un número? Crear un proyecto y esperar a Gradle para eso es matar moscas a cañonazos. Para eso existe el **Kotlin Playground**.

## El Kotlin Playground

Entra en [play.kotlinlang.org](https://play.kotlinlang.org). Es una página oficial de JetBrains con un editor de Kotlin y un botón para ejecutar. No hay que instalar nada ni crear cuenta: el código se compila en sus servidores y te devuelve el resultado.

Verás un `main` de ejemplo. Bórralo y escribe:

```kotlin
fun main() {
    println(2 + 2)
}
```

Pulsa el botón **Run** (el triángulo, arriba a la derecha del editor). Debajo aparece la salida:

```salida
4
```

> [!consejo] Comprueba la versión
>
> En la barra de arriba del Playground puedes elegir **la versión de Kotlin** con la que se ejecuta tu código. Viene marcada la más reciente; asegúrate de que empieza por 2. A su lado está el destino (JVM, JS, Wasm): déjalo en **JVM**, que es el que corresponde a Android.

Prueba algunas más, cada una en su `println`:

```kotlin
fun main() {
    println(10 / 4)
    println(10.0 / 4)
    println("Hola" + " mundo")
}
```

```salida
2
2.5
Hola mundo
```

Fíjate en las dos divisiones: con números enteros el resultado es entero, y en cuanto uno tiene decimales, el resultado también los tiene. Y el `+` entre dos textos los pega.

## Ver el tipo de un dato

En Kotlin cada dato tiene un **tipo**: número entero, número con decimales, texto… Del tipo hablaremos mucho en el próximo módulo, pero ya puedes ver cuál tiene cada valor:

```kotlin
fun main() {
    println((2 + 2)::class.simpleName)
    println((10.0 / 4)::class.simpleName)
    println("Hola"::class.simpleName)
}
```

```salida
Int
Double
String
```

No intentes entender aún el `::class.simpleName`; es solo una forma de preguntarle a Kotlin "¿qué eres?". Quédate con los tres nombres: `Int` (entero), `Double` (con decimales) y `String` (texto). Los verás en cada lección.

> [!consejo] Pasa el ratón por encima
>
> En el Playground, y también en IntelliJ IDEA, si dejas el ratón quieto sobre un nombre te aparece una pequeña ficha con su tipo. Es la forma más cómoda de saber qué es cada cosa sin escribir nada.

También puedes guardar un dato con un nombre y usarlo después:

```kotlin
fun main() {
    val nombre = "Ana"
    println("Hola, $nombre")
}
```

```salida
Hola, Ana
```

> [!aviso] Lo que escribes en el Playground no se guarda
>
> Si cierras la pestaña, se pierde. El Playground es para probar, no para trabajar: cuando algo funcione y quieras conservarlo, pásalo a un archivo de tu proyecto.

> [!nota] ¿Y la consola de kotlinc?
>
> Si escribes `kotlinc` en la terminal sin nada más, arranca una consola interactiva antigua que JetBrains ha marcado como obsoleta. Por internet aún verás ejemplos con ella; en este curso no la usamos.

## Cuándo usar cada cosa

| Herramienta | Úsala para |
| --- | --- |
| Kotlin Playground | Comprobar en segundos qué hace una línea o qué tipo tiene un valor. |
| Un proyecto en IntelliJ IDEA | Todo lo que quieras conservar, y cualquier programa de más de unas líneas. |

> [!resumen] En resumen
>
> El Kotlin Playground ejecuta Kotlin en el navegador, sin instalar nada. Es perfecto para probar una idea rápida, siempre dentro de un `fun main()`. Nada se guarda: lo que quieras conservar, va a un archivo de tu proyecto.

> [!ejercicio] Practica en el Playground
>
> 1. Calcula cuántos minutos tiene una semana.
> 2. Imprime `7 / 2` y luego `7.0 / 2`. Comprueba el tipo de cada resultado con `::class.simpleName`.
> 3. Imprime `"Kotlin " + "2"` y luego `"Kotlin " + 2`, sin comillas en el 2. Funciona, y en Swift la misma línea da error. Apúntalo: en el módulo de fundamentos verás por qué Kotlin lo permite.
> 4. Guarda tu nombre con `val nombre = "…"` e imprime un saludo con `println("Hola, $nombre")`.

> [!nota] Esta lección en Swift
>
> [Probar código al momento](/cursos/swift/primeros-pasos/probar-codigo-al-momento.html): la consola `swift repl` y la macro `#Playground` de Xcode.

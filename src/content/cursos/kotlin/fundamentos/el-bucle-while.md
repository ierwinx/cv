---
titulo: "El bucle while"
resumen: "Repetir código mientras se cumpla una condición con `while`, la variante `do-while` que se ejecuta al menos una vez, los bucles infinitos y un juego de adivinar el número."
minutos: 12
orden: 16
---

Las computadoras son buenísimas repitiendo cosas sin cansarse. Hasta ahora, si querías hacer algo tres veces, tenías que escribirlo tres veces. Con los **bucles**, lo escribes una vez y le dices a Kotlin cuántas veces, o hasta cuándo, repetirlo.

## `while`: mientras se cumpla

```kotlin title="CuentaAtras.kt"
fun main() {
    var cuenta = 3

    while (cuenta > 0) {
        println(cuenta)
        cuenta--
    }

    println("¡Despegue!")
}
```

```salida
3
2
1
¡Despegue!
```

Se lee: "**mientras** `cuenta > 0`, haz lo de dentro". Kotlin sigue este ciclo:

1. Comprueba la condición. ¿`3 > 0`? Sí → ejecuta el bloque: imprime 3 y resta 1.
2. Vuelve arriba y comprueba otra vez. ¿`2 > 0`? Sí → imprime 2, resta 1.
3. ¿`1 > 0`? Sí → imprime 1, resta 1.
4. ¿`0 > 0`? No → sale del bucle y sigue con lo de después.

Cada pasada por el bloque se llama **iteración**. Si la condición es falsa desde el principio, el bloque no se ejecuta ni una vez.

## Cuidado con el bucle infinito

Si te olvidas de cambiar lo que comprueba la condición, nunca dejará de cumplirse:

```kotlin
var cuenta = 3
while (cuenta > 0) {
    println(cuenta)
    // Olvidamos cuenta--
}
```

Este programa imprime `3` para siempre. No es grave: pulsa el botón de detener de IntelliJ (el cuadrado rojo, o <kbd>Ctrl</kbd> + <kbd>F2</kbd>) o <kbd>Ctrl</kbd> + <kbd>C</kbd> en la terminal, y se detiene. Pero acostúmbrate a preguntarte en cada `while`: **¿qué hace que esta condición acabe siendo falsa?**

## Un caso típico: acumular

Muchos bucles van **acumulando** un resultado en una variable que se crea antes del bucle:

```kotlin title="Ahorro.kt"
fun main() {
    var ahorro = 0
    var semana = 0

    while (ahorro < 1_000) {
        semana++
        ahorro += 150
    }

    println("Llegas a $ahorro pesos en la semana $semana.")
}
```

```salida
Llegas a 1050 pesos en la semana 7.
```

No sabías de antemano cuántas semanas harían falta, y no importa: el bucle se repite **hasta que la condición deja de cumplirse**. Ese es justo el terreno del `while`.

## `do-while`: al menos una vez

A veces quieres ejecutar el bloque **primero** y preguntar después. Para eso está `do { } while`:

```kotlin title="Menu.kt"
fun main() {
    do {
        println("1) Saludar   2) Salir")
        print("Elige: ")
        val opcion = readlnOrNull() ?: "2"

        if (opcion == "1") {
            println("¡Hola!")
        }
    } while (opcion != "2")

    println("Adiós.")
}
```

<!-- entrada: 1\n2 -->
```salida
1) Saludar   2) Salir
Elige: 1
¡Hola!
1) Saludar   2) Salir
Elige: 2
Adiós.
```

Un menú tiene que mostrarse al menos una vez antes de saber si la persona quiere salir, así que `do-while` encaja perfecto. Dos detalles:

- `opcion` se crea **dentro** del bloque y, aun así, la condición del `while` puede usarla. Es una excepción especial de `do-while` a la regla de que lo de dentro de un bloque no se ve fuera.
- `readlnOrNull() ?: "2"`: si no hay nada que leer, el programa elige "Salir", y así nunca se queda en un bucle infinito.

## Juego: adivina el número

Con todo lo que sabes ya puedes hacer un juego de verdad:

```kotlin title="Adivina.kt"
fun main() {
    val secreto = (1..100).random()
    var intentos = 0
    var acertado = false

    println("Estoy pensando un número del 1 al 100. Tienes 7 intentos.")

    while (!acertado && intentos < 7) {
        intentos++
        print("Intento $intentos: ")
        val numero = readlnOrNull()?.trim()?.toIntOrNull()

        if (numero == null) {
            println("Eso no es un número (y cuenta como intento).")
        } else if (numero < secreto) {
            println("Más alto.")
        } else if (numero > secreto) {
            println("Más bajo.")
        } else {
            acertado = true
        }
    }

    if (acertado) {
        println("¡Lo adivinaste en $intentos intentos!")
    } else {
        println("Se acabaron los intentos. Era el $secreto.")
    }
}
```

Una partida podría ser así (el número secreto cambia cada vez):

```salida
Estoy pensando un número del 1 al 100. Tienes 7 intentos.
Intento 1: 50
Más bajo.
Intento 2: 25
Más alto.
Intento 3: 37
¡Lo adivinaste en 3 intentos!
```

Tres cosas nuevas:

- `(1..100).random()` da un número entero **al azar** entre 1 y 100, ambos incluidos. `1..100` es un rango, como los del `when`; en la próxima lección los verás a fondo.
- `readlnOrNull()?.trim()?.toIntOrNull()` encadena llamadas seguras: si en cualquier paso sale `null`, todo el resultado es `null`. Y el `else if` siguiente ya puede comparar `numero` porque el *smart cast* sabe que no es `null`.
- La condición del `while` combina dos cosas con `&&`: el juego sigue **mientras** no hayas acertado **y** te queden intentos. Cualquiera de las dos que deje de cumplirse termina el bucle.

> [!consejo] Estrategia
>
> Si siempre dices el número de la mitad del rango que queda (50, luego 25 o 75…), con 7 intentos aciertas siempre. Se llama **búsqueda binaria**, y es uno de los algoritmos más importantes de la informática.

> [!resumen] En resumen
>
> `while (condición) { … }` repite el bloque mientras la condición sea `true`, y puede no ejecutarse nunca. `do { … } while (condición)` se ejecuta al menos una vez. Asegúrate de que algo dentro del bucle hace que la condición acabe siendo falsa; si no, detén el programa. `while` es ideal cuando no sabes de antemano cuántas vueltas harán falta.

> [!ejercicio] Practica
>
> 1. Imprime los números del 10 al 1 y luego "¡Feliz año nuevo!".
> 2. Empiezas con 1 peso y lo duplicas cada día. ¿Cuántos días tardas en pasar de un millón? Usa `while`.
> 3. Pide números a la persona y súmalos hasta que escriba `0`. Al final, imprime el total. Pista: `do-while`.
> 4. Modifica el juego para que al final diga cuántos intentos le sobraron.
> 5. Modifica el juego para que el rango sea del 1 al 1000. ¿Cuántos intentos harían falta con la estrategia de la mitad?

> [!nota] Esta lección en Swift
>
> [El bucle while](/cursos/swift/fundamentos/el-bucle-while.html): `while`, `repeat-while` y el mismo juego.

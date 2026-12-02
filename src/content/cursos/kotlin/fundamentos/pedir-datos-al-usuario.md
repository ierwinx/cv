---
titulo: "Pedir datos al usuario"
resumen: "Leer lo que escribe la persona con `readln()` y `readlnOrNull()`, convertir la respuesta en número con seguridad y escribir preguntas en la misma línea."
minutos: 11
orden: 15
---

Hasta ahora todos los datos de tus programas estaban escritos en el código. Eso se acaba: en esta lección tu programa **le pregunta cosas a la persona** que lo usa y trabaja con lo que responda. Es el momento en que juntas todo lo del bloque: textos, conversiones, condiciones y `null`.

## `readln()`: leer una línea

```kotlin title="Saludo.kt"
fun main() {
    println("¿Cómo te llamas?")
    val nombre = readln()
    println("Hola, $nombre. Encantado.")
}
```

Ejecútalo. El programa escribe la pregunta y **se queda esperando**. Escribe tu nombre en el panel **Run** de abajo (haz clic en él primero para que el cursor esté ahí) y pulsa <kbd>Intro</kbd>:

<!-- entrada: Ana -->
```salida
¿Cómo te llamas?
Ana
Hola, Ana. Encantado.
```

La segunda línea, `Ana`, es la que escribiste tú. `readln()` lee todo lo que escribas hasta que pulses <kbd>Intro</kbd> y te lo da como `String`, sin el salto de línea final.

> [!error] El programa no me deja escribir
>
> Si el panel **Run** no acepta lo que tecleas o el programa termina con un error que menciona *EOF*, es que IntelliJ está ejecutando a través de Gradle sin conectar el teclado. Tienes dos soluciones:
>
> - Ve a **Settings → Build, Execution, Deployment → Build Tools → Gradle** y cambia **Build and run using** a **IntelliJ IDEA**. Vuelve a ejecutar.
> - O compílalo en la terminal como en "Tu primer programa": `kotlinc Saludo.kt -include-runtime -d saludo.jar` y `java -jar saludo.jar`.

## `readln()` y `readlnOrNull()`

Puede que no haya nada que leer: por ejemplo, si la persona cierra la entrada (<kbd>Ctrl</kbd> + <kbd>D</kbd> en macOS y Linux) o si el programa no se ejecuta en una terminal. Kotlin tiene dos versiones para ese caso, como con las conversiones:

| Función | Si no hay nada que leer… |
| --- | --- |
| `readln()` | Detiene el programa con una excepción. Devuelve `String`. |
| `readlnOrNull()` | Devuelve `null`. Devuelve `String?`. |

Para programas de práctica, `readln()` es cómodo. Cuando quieras que el programa nunca se caiga, usa `readlnOrNull()` y ya sabes qué hacer con el `null`: `readlnOrNull() ?: ""`.

> [!nota] ¿Y `readLine()`?
>
> En tutoriales verás `readLine()`, la función original. Funciona igual que `readlnOrNull()`. Desde Kotlin 1.6 se recomiendan `readln()` y `readlnOrNull()`, cuyos nombres dejan claro qué pasa si no hay nada.

## Preguntar en la misma línea

Queda más natural si la respuesta se escribe justo después de la pregunta. `println` añade un salto de línea al final; **`print`**, sin `ln`, no:

```kotlin title="MismaLinea.kt"
fun main() {
    print("¿Cuál es tu color favorito? ")
    val color = readln()
    println("El $color es un gran color.")
}
```

<!-- entrada: verde -->
```salida
¿Cuál es tu color favorito? verde
El verde es un gran color.
```

Fíjate en el espacio al final de la pregunta, para que la respuesta no quede pegada.

## Pedir un número

Lo que devuelve `readln()` siempre es **texto**, aunque la persona escriba `25`. Para usarlo como número hay que convertirlo, y la conversión puede fallar. Aquí es donde todo encaja:

```kotlin title="Edad.kt"
fun main() {
    print("¿En qué año naciste? ")
    val anio = readln().trim().toIntOrNull()

    if (anio != null) {
        val edad = 2026 - anio
        println("Este año cumples $edad.")
    } else {
        println("Eso no parece un año.")
    }
}
```

<!-- entrada: 1995 -->
```salida
¿En qué año naciste? 1995
Este año cumples 31.
```

Y si alguien escribe otra cosa:

```salida
¿En qué año naciste? noventa y cinco
Eso no parece un año.
```

`readln().trim().toIntOrNull()` encadena tres pasos: lee la línea, le quita los espacios de los extremos (por si la persona dejó alguno) e intenta convertirla. Si no se puede, `anio` es `null` y el `if` lo maneja. El programa nunca se cae, escriba lo que escriba la persona.

> [!aviso] Nunca te fíes de lo que escribe una persona
>
> Escribirá letras donde pides números, dejará espacios al final, pulsará <kbd>Intro</kbd> sin escribir nada. No es mala fe: es lo normal. Un programa bien hecho **comprueba todo lo que recibe de fuera**. Por eso, con datos que vienen de una persona, usa siempre `toIntOrNull()` y nunca `toInt()`.

## Un programa completo

Juntando todo el bloque, una calculadora de propinas:

```kotlin title="Propina.kt"
import kotlin.math.roundToInt

fun main() {
    print("Total de la cuenta: ")
    val total = readln().trim().toDoubleOrNull()

    print("Porcentaje de propina (10, 15 o 20): ")
    val porcentaje = readln().trim().toDoubleOrNull()

    if (total != null && porcentaje != null && total > 0) {
        val propina = total * porcentaje / 100
        println("Propina: ${propina.roundToInt()}")
        println("Total a pagar: ${(total + propina).roundToInt()}")
    } else {
        println("Revisa los datos: tienen que ser números y el total, mayor que cero.")
    }
}
```

<!-- entrada: 840\n15 -->
```salida
Total de la cuenta: 840
Porcentaje de propina (10, 15 o 20): 15
Propina: 126
Total a pagar: 966
```

> [!resumen] En resumen
>
> `readln()` espera a que la persona escriba una línea y la devuelve como `String`; `readlnOrNull()` hace lo mismo pero devuelve `null` si no hay nada que leer. Lo que devuelven siempre es texto: para números, usa `.trim().toIntOrNull()` o `.toDoubleOrNull()` y comprueba el `null`. `print` (sin `ln`) deja el cursor en la misma línea que la pregunta.

> [!ejercicio] Practica
>
> 1. Pregunta el nombre y la ciudad, y responde con una frase que use los dos.
> 2. Pide dos números y muestra su suma, resta, multiplicación y división. Si alguno no es un número, avisa. Si el segundo es cero, no dividas.
> 3. Pide una nota del 0 al 10 y responde con el mensaje de la lección de `when` (Excelente, Bien…). Si no es un número o está fuera de rango, avísalo.
> 4. Pide una contraseña e imprime si tiene al menos 8 caracteres y si contiene un `@`.
> 5. Cambia `readln()` por `readlnOrNull() ?: ""` en uno de tus programas. ¿Qué ventaja tiene?

> [!nota] Esta lección en Swift
>
> [Pedir datos al usuario](/cursos/swift/fundamentos/pedir-datos-al-usuario.html): `readLine()`, que devuelve un opcional.

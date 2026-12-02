---
titulo: "La instrucción if"
resumen: "Ejecutar código solo cuando se cumple una condición con `if`, y tener un plan B con `else`. Los paréntesis, las llaves, los bloques y por qué la condición tiene que ser un `Boolean`."
minutos: 10
orden: 9
---

Con las comparaciones tu programa ya sabe hacerse preguntas. Ahora va a **actuar** según la respuesta.

## `if`: solo si se cumple

```kotlin title="If.kt"
fun main() {
    val temperatura = 34

    if (temperatura > 30) {
        println("Hace calor. Lleva agua.")
    }

    println("Que tengas buen día.")
}
```

```salida
Hace calor. Lleva agua.
Que tengas buen día.
```

Se lee tal cual: "**si** `temperatura > 30`, haz lo de dentro". Lo que está entre las llaves `{ }` se llama **bloque**, y solo se ejecuta si la condición vale `true`. Lo que va después de la llave de cierre se ejecuta siempre.

Cambia `temperatura` a `20` y ejecuta otra vez:

```salida
Que tengas buen día.
```

El aviso ha desaparecido: la condición dio `false` y Kotlin se saltó el bloque entero.

## `else`: el plan B

Muchas veces quieres hacer una cosa **o** la otra. Para eso está `else` ("si no"):

```kotlin title="Else.kt"
fun main() {
    val saldo = 80
    val precio = 120

    if (saldo >= precio) {
        println("Compra realizada.")
    } else {
        println("Saldo insuficiente. Te faltan ${precio - saldo}.")
    }
}
```

```salida
Saldo insuficiente. Te faltan 40.
```

Exactamente **uno** de los dos bloques se ejecuta, nunca los dos, nunca ninguno.

## Las reglas de escritura

- **La condición va entre paréntesis**, siempre. Sin ellos, Kotlin no compila:

```kotlin title="SinParentesis.kt" falla
fun main() {
    val x = 5
    if x > 3 { println("mayor") }
}
```

```salida
SinParentesis.kt:3:7: error: syntax error: Expecting a condition in parentheses '(...)'.
```

- **Las llaves**, en cambio, son opcionales cuando el bloque tiene una sola línea: `if (x > 3) println("mayor")` compila. Aun así, **ponlas siempre** mientras aprendes: cuando añadas una segunda línea al bloque, sin llaves quedaría fuera del `if` sin que te des cuenta.
- **El contenido del bloque va sangrado** 4 espacios. Kotlin no lo exige, pero hace que se vea de un vistazo qué está dentro del `if`.
- `else` va en la misma línea que la llave de cierre del `if`: `} else {`.

## La condición tiene que ser un `Boolean`

En algunos lenguajes puedes escribir `if (edad)` y el lenguaje interpreta que un número distinto de cero es "verdadero". Kotlin no: la condición tiene que ser un `Boolean`, sin trucos.

```kotlin title="Condicion.kt" falla
fun main() {
    val edad = 5
    if (edad) {
        println("Tiene edad")
    }
}
```

```salida
Condicion.kt:3:9: error: condition type mismatch: inferred type is 'Int' but 'Boolean' was expected.
```

Escribe lo que de verdad quieres preguntar: `if (edad != 0)`. Ser explícito evita muchísimos errores sutiles.

## Usar un `Boolean` directamente

Si ya tienes un `Boolean` guardado, no hace falta compararlo con `true`. Su nombre ya es la pregunta:

```kotlin title="BoolDirecto.kt"
fun main() {
    val tieneDescuento = true
    var precio = 500.0

    if (tieneDescuento) {
        precio *= 0.9
    }

    println("A pagar: $precio")
}
```

```salida
A pagar: 450.0
```

`if (tieneDescuento == true)` funciona igual, pero es redundante (IntelliJ incluso te sugiere quitarlo). Con buenos nombres, el código se lee como una frase: "si tiene descuento, aplica el 10 %".

## Lo que nace en un bloque, se queda en el bloque

Un valor o variable creado **dentro** de las llaves solo existe ahí dentro:

```kotlin title="Ambito.kt" falla
fun main() {
    val puntos = 120
    if (puntos > 100) {
        val premio = "Medalla de oro"
        println(premio)
    }
    println(premio)
}
```

```salida
Ambito.kt:7:13: error: unresolved reference 'premio'.
```

Al cerrar la llave, `premio` desaparece. Si necesitas el valor después, créalo antes del `if`. A la zona del código donde existe un nombre se le llama su **ámbito** (*scope*).

> [!resumen] En resumen
>
> `if (condición) { … }` ejecuta el bloque solo si la condición es `true`. `else { … }` es lo que se ejecuta si no. En Kotlin la condición va siempre entre paréntesis y tiene que ser un `Boolean`; las llaves son opcionales con una sola línea, pero conviene ponerlas siempre. Lo que se declara dentro de un bloque no existe fuera.

> [!ejercicio] Practica
>
> 1. Guarda una edad e imprime "Puedes votar" o "Todavía no puedes votar".
> 2. Guarda un número e imprime si es par o impar. Pista: `%`.
> 3. Simula una contraseña: guarda la correcta y la escrita, e imprime "Bienvenido" o "Contraseña incorrecta".
> 4. Crea un `Boolean` `esFinDeSemana` y una hora de despertador: 9 si es fin de semana, 7 si no. Imprime la hora. Pista: declara la variable antes del `if`.

> [!nota] Esta lección en Swift
>
> [La instrucción if](/cursos/swift/fundamentos/la-instruccion-if.html): sin paréntesis y con llaves obligatorias.

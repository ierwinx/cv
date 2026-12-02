---
titulo: "Varias condiciones: else if"
resumen: "Elegir entre más de dos caminos con `else if`, por qué importa el orden, condiciones anidadas y cómo usar `if` para dar un valor."
minutos: 11
orden: 10
---

Con `if` y `else` eliges entre dos caminos. Pero muchas decisiones tienen más: una calificación puede ser excelente, buena, suficiente o reprobatoria.

## `else if`: más caminos

```swift title="calificacion.swift"
let nota = 8

if nota >= 9 {
    print("Excelente")
} else if nota >= 7 {
    print("Bien")
} else if nota >= 6 {
    print("Suficiente")
} else {
    print("Reprobado")
}
```

```salida
Bien
```

Swift comprueba las condiciones **de arriba abajo** y ejecuta el bloque de la **primera** que sea `true`. En cuanto encuentra una, se salta todas las demás, aunque también se cumplan. Si ninguna se cumple, ejecuta el `else` final (que es opcional: sin él, simplemente no se hace nada).

Con `nota = 8`: ¿`8 >= 9`? No. ¿`8 >= 7`? Sí → imprime "Bien" y termina. Nunca llega a preguntar si `8 >= 6`, aunque también sea cierto.

> [!nota] Las advertencias «will never be executed»
>
> Al ejecutar este ejemplo, Swift te avisa con varias líneas `warning: will never be executed`. Tiene razón: como `nota` es una constante que vale `8`, el compilador **sabe de antemano** qué bloques no se ejecutarán nunca. En un programa real la nota vendría de fuera (la escribe una persona, sale de un archivo) y el aviso no aparecería. En estos ejemplos puedes ignorarlo; es una muestra de lo mucho que analiza Swift tu código antes de ejecutarlo.

## El orden importa

Fíjate en qué pasa si pones las condiciones al revés:

```swift title="orden-mal.swift"
let nota = 10

if nota >= 6 {
    print("Suficiente")
} else if nota >= 7 {
    print("Bien")
} else if nota >= 9 {
    print("Excelente")
}
```

```salida
Suficiente
```

¡Un 10 sale como "Suficiente"! La primera condición, `10 >= 6`, ya se cumple, y las otras nunca se miran. Cuando las condiciones se solapan, **ve de la más exigente a la menos exigente**.

> [!consejo] Prueba los bordes
>
> Cuando escribas una cadena de `else if`, prueba el programa con los valores frontera: aquí, 9, 8, 7, 6 y 5. Los errores casi siempre están en los bordes, en si era `>` o `>=`.

## Condiciones anidadas

Dentro de un bloque puede ir cualquier código, también otro `if`:

```swift title="anidado.swift"
let edad = 20
let tieneEntrada = false

if edad >= 18 {
    if tieneEntrada {
        print("Adelante, disfruta el concierto.")
    } else {
        print("Necesitas comprar una entrada.")
    }
} else {
    print("Lo siento, es solo para mayores de edad.")
}
```

```salida
Necesitas comprar una entrada.
```

Anidar es útil cuando la segunda pregunta solo tiene sentido si la primera se cumplió. Pero cada nivel añade sangría y complica la lectura: con más de dos o tres niveles, el código se vuelve difícil de seguir. En la lección siguiente verás cómo los operadores lógicos ayudan a aplanarlo.

## `if` para dar un valor

Muchas veces usas un `if` solo para decidir **qué valor** guardar:

```swift title="valor-largo.swift"
let nota = 8
let resultado: String

if nota >= 6 {
    resultado = "Aprobado"
} else {
    resultado = "Reprobado"
}

print(resultado)
```

```salida
Aprobado
```

Funciona, y fíjate en un detalle: `resultado` es un `let` declarado sin valor, y Swift te deja darle valor **una sola vez** dentro del `if`, porque comprueba que cada camino lo asigna exactamente una vez.

Pero hay una forma más directa. En Swift, un `if` puede **producir un valor** que guardas directamente:

```swift title="valor-corto.swift"
let nota = 8
let resultado = if nota >= 6 { "Aprobado" } else { "Reprobado" }

print(resultado)
```

```salida
Aprobado
```

Cada bloque contiene solo el valor que se elige. Las reglas: tiene que haber un `else` (si no, ¿qué valor tendría `resultado` cuando no se cumple?), y todos los caminos deben dar valores del mismo tipo. También funciona con `else if`.

> [!nota] El operador ternario
>
> En código Swift verás también `nota >= 6 ? "Aprobado" : "Reprobado"`: condición, `?`, valor si se cumple, `:`, valor si no. Hace lo mismo y viene de lenguajes más antiguos. Para elecciones cortas como esta es muy común; con condiciones largas, el `if` se lee mejor.

> [!resumen] En resumen
>
> `else if` añade más caminos; Swift elige el **primero** cuya condición se cumpla, así que ordena de lo más exigente a lo menos. Puedes anidar `if` dentro de otros, pero con moderación. Un `if … else` puede producir un valor directamente: `let x = if c { a } else { b }`.

> [!ejercicio] Practica
>
> 1. Clasifica una temperatura: menos de 10 "Frío", de 10 a 24 "Templado", 25 o más "Calor". Pruébalo con 9, 10, 24 y 25.
> 2. Calcula el precio de un boleto de cine: menores de 12, 50; mayores de 65, 45; el resto, 90. Usa `let precio = if …`.
> 3. Un año es bisiesto si es divisible entre 4, salvo que sea divisible entre 100, salvo que sea divisible entre 400. Escríbelo con `if` anidados y prueba con 2024, 1900 y 2000.
> 4. Reescribe el ejemplo de la calificación con `let mensaje = if … else if …` e imprime el mensaje.

> [!nota] Esta lección en Kotlin
>
> [Varias condiciones: else if](/cursos/kotlin/fundamentos/varias-condiciones.html): lo mismo, y `if` como expresión en Kotlin.

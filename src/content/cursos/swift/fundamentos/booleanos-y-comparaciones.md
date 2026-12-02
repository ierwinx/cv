---
titulo: "Booleanos y comparaciones"
resumen: "El tipo `Bool`, los operadores que comparan (`==`, `!=`, `<`, `>`, `<=`, `>=`), cómo se comparan los textos y por qué todo esto es la base de las decisiones."
minutos: 9
orden: 8
---

Hasta ahora tus programas hacían siempre lo mismo, línea tras línea. Para que **decidan** (si la contraseña es correcta, entra; si no, avisa), primero necesitan poder hacerse preguntas de sí o no. Las respuestas a esas preguntas son del tipo `Bool`.

## `Bool`: verdadero o falso

Un `Bool` solo puede valer `true` (verdadero) o `false` (falso), sin comillas:

```swift title="bool.swift"
let esMayorDeEdad = true
var sesionIniciada = false

print(esMayorDeEdad)
print(sesionIniciada)

sesionIniciada.toggle()
print(sesionIniciada)
```

```salida
true
false
true
```

`.toggle()` le da la vuelta a un `Bool` guardado en una variable: si era `true` pasa a `false`, y al revés. Muy útil para interruptores: modo oscuro, sonido, favoritos.

Fíjate en los nombres: `esMayorDeEdad`, `sesionIniciada`, `tieneMascota`. Un buen nombre para un `Bool` se lee como una pregunta de sí o no. Muchos empiezan por `es`, `esta`, `tiene` o `puede`.

## Comparar valores

La mayoría de los `Bool` no se escriben a mano: salen de **comparar** dos valores.

| Operador | Pregunta | Ejemplo | Resultado |
| --- | --- | --- | --- |
| `==` | ¿Son iguales? | `5 == 5` | `true` |
| `!=` | ¿Son distintos? | `5 != 5` | `false` |
| `<` | ¿Es menor? | `3 < 5` | `true` |
| `>` | ¿Es mayor? | `3 > 5` | `false` |
| `<=` | ¿Es menor o igual? | `5 <= 5` | `true` |
| `>=` | ¿Es mayor o igual? | `4 >= 5` | `false` |

```swift title="comparar.swift"
let edad = 17
let precio = 120.0
let presupuesto = 100.0

let puedeVotar = edad >= 18
let alcanza = precio <= presupuesto

print("¿Puede votar? \(puedeVotar)")
print("¿Le alcanza? \(alcanza)")
print("¿Tiene 17? \(edad == 17)")
```

```salida
¿Puede votar? false
¿Le alcanza? false
¿Tiene 17? true
```

> [!aviso] `=` no es `==`
>
> Un solo `=` **guarda** un valor: `edad = 18`. Dos `==` **preguntan** si son iguales: `edad == 18`. Confundirlos es el error más clásico de la programación. Por suerte, Swift casi siempre te avisa si los cruzas.

## Comparar textos

`==` y `!=` funcionan con textos, y comparan **todo el contenido**, letra por letra:

```swift title="textos.swift"
let clave = "Swift6"

print(clave == "Swift6")
print(clave == "swift6")
print(clave.lowercased() == "swift6")
```

```salida
true
false
true
```

Las mayúsculas cuentan: `"Swift6"` y `"swift6"` son distintos. Si quieres comparar sin distinguirlas, pasa los dos a minúsculas, como en la tercera línea.

`<` y `>` también funcionan con textos y siguen el orden alfabético, con una sorpresa:

```swift title="orden.swift"
print("abeja" < "zorro")
print("Zorro" < "abeja")
```

```salida
true
true
```

Las **mayúsculas van antes que todas las minúsculas**, porque se ordenan por su código interno, no como en un diccionario. Cuando ordenes nombres, más adelante, verás cómo hacerlo como lo haría una persona.

## Comparar distintos tipos

Swift solo compara valores del mismo tipo. `5 == "5"` no compila, porque un número y un texto nunca son "iguales": son cosas distintas. Si necesitas compararlos, convierte uno al tipo del otro, como aprendiste en la lección anterior.

> [!resumen] En resumen
>
> `Bool` vale `true` o `false`; `.toggle()` le da la vuelta. Los operadores `==`, `!=`, `<`, `>`, `<=` y `>=` comparan dos valores del mismo tipo y dan un `Bool`. Con textos, comparan letra por letra y las mayúsculas cuentan (y van antes que las minúsculas). No confundas `=` (guardar) con `==` (comparar).

> [!ejercicio] Practica
>
> 1. Guarda tu edad y crea un `Bool` que diga si tienes más de 25 años.
> 2. Un producto cuesta 349 y tienes 400. Crea `alcanza` y `sobranMasDeCincuenta`.
> 3. Compara `"México"` con `"mexico"`. ¿Por qué no son iguales aunque los pases a minúsculas? (Pista: mira la `é`).
> 4. Crea `var musicaActiva = true`, apágala con `.toggle()`, imprímela, y vuelve a encenderla.

> [!nota] Esta lección en Kotlin
>
> [Booleanos y comparaciones](/cursos/kotlin/fundamentos/booleanos-y-comparaciones.html): `Boolean` y los mismos operadores.

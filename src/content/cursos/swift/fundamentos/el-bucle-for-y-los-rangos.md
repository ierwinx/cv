---
titulo: "El bucle for y los rangos"
resumen: "Repetir un número conocido de veces con `for-in`, los rangos `...` y `..<`, contar de cinco en cinco o hacia atrás con `stride` y `reversed()`, y recorrer las letras de un texto."
minutos: 12
orden: 17
---

`while` es ideal cuando no sabes cuántas vueltas hacen falta. Pero muchas veces **sí** lo sabes: "del 1 al 10", "tres veces", "una vez por cada letra". Para eso está `for`, el bucle que más vas a usar.

## `for-in` con un rango

```swift title="contar.swift"
for numero in 1...5 {
    print(numero)
}
```

```salida
1
2
3
4
5
```

Se lee: "**para cada** `numero` **en** el rango del 1 al 5, haz lo de dentro". En cada vuelta, `numero` toma el siguiente valor del rango. No hace falta crearla antes, ni sumarle 1, ni preocuparse por el bucle infinito: `for` se encarga de todo.

Compáralo con lo mismo hecho con `while`:

```swift
var numero = 1
while numero <= 5 {
    print(numero)
    numero += 1
}
```

Cinco líneas en lugar de tres, y tres sitios donde equivocarte (el valor inicial, la condición y el incremento). Cuando sepas cuántas vueltas quieres, usa `for`.

> [!nota] `numero` es una constante
>
> Dentro del bucle, `numero` es una constante nueva en cada vuelta: puedes leerla, pero no cambiarla. Y, como todo lo creado en un bloque, deja de existir al cerrar la llave.

## Los dos rangos

Ya los viste en el `switch`. Recuérdalos, porque en los bucles aparecen a todas horas:

| Rango | Incluye | Vueltas |
| --- | --- | --- |
| `1...5` | 1, 2, 3, 4 y 5 | 5 |
| `0..<3` | 0, 1 y 2 | 3 |

El rango **semiabierto** `..<` es muy común cuando se empieza a contar desde 0, como verás con las listas en el próximo módulo:

```swift title="vueltas.swift"
for vuelta in 0..<3 {
    print("Vuelta \(vuelta)")
}
```

```salida
Vuelta 0
Vuelta 1
Vuelta 2
```

## Cuando no necesitas el número: `_`

Si solo quieres repetir algo varias veces y el número de vuelta te da igual, pon un guion bajo en su lugar:

```swift title="hurra.swift"
for _ in 1...3 {
    print("¡Hip, hip, hurra!")
}
```

```salida
¡Hip, hip, hurra!
¡Hip, hip, hurra!
¡Hip, hip, hurra!
```

`_` significa "aquí iría un nombre, pero no lo voy a usar".

## Acumular con `for`

El patrón de acumular de la lección anterior queda aún más limpio con `for`:

```swift title="suma.swift"
var suma = 0

for n in 1...100 {
    suma += n
}

print("La suma del 1 al 100 es \(suma).")
```

```salida
La suma del 1 al 100 es 5050.
```

Y una tabla de multiplicar, con el valor del rango dentro de un cálculo:

```swift title="tabla.swift"
let numero = 7

for i in 1...5 {
    print("\(numero) × \(i) = \(numero * i)")
}
```

```salida
7 × 1 = 7
7 × 2 = 14
7 × 3 = 21
7 × 4 = 28
7 × 5 = 35
```

## De cinco en cinco: `stride`

Un rango siempre avanza de uno en uno. Para dar saltos más grandes, usa `stride` ("zancada"):

```swift title="saltos.swift"
for minuto in stride(from: 0, through: 20, by: 5) {
    print("Minuto \(minuto)")
}
```

```salida
Minuto 0
Minuto 5
Minuto 10
Minuto 15
Minuto 20
```

Hay dos versiones, igual que con los rangos:

| Escribes | Llega a… | Equivale a |
| --- | --- | --- |
| `stride(from: 0, through: 20, by: 5)` | 20 **incluido** | Como `...` |
| `stride(from: 0, to: 20, by: 5)` | 20 **sin incluir** (para en 15) | Como `..<` |

## Hacia atrás

Hay dos formas de contar hacia atrás: dar al revés un rango normal con `reversed()`, o un `stride` con salto negativo:

```swift title="atras.swift"
for n in (1...3).reversed() {
    print(n)
}

for n in stride(from: 10, through: 0, by: -5) {
    print(n)
}
```

```salida
3
2
1
10
5
0
```

> [!error] Un rango no puede ir al revés
>
> `5...1` **no** es una cuenta atrás. Swift exige que el primer número sea menor o igual que el segundo, y si no, el programa se detiene al llegar ahí:
>
> ```texto
> Fatal error: Range requires lowerBound <= upperBound
> ```
>
> "El rango necesita que el límite inferior sea menor o igual que el superior". Para contar hacia atrás, usa `reversed()` o `stride`.

## Recorrer un texto

`for-in` no solo funciona con rangos: también recorre las letras de un `String`, una a una:

```swift title="letras.swift"
var vocales = 0

for letra in "Murciélago" {
    if "aeiouáéíóú".contains(letra) {
        vocales += 1
    }
}

print("Tiene \(vocales) vocales.")
```

```salida
Tiene 5 vocales.
```

En cada vuelta, `letra` es un `Character` (un solo carácter). En el próximo módulo verás que `for-in` recorre igual de bien listas, diccionarios y conjuntos: es la forma universal de pasar por todos los elementos de algo.

> [!resumen] En resumen
>
> `for valor in rango { … }` repite el bloque una vez por cada valor. `1...5` incluye el 5; `1..<5` no. Usa `_` si no necesitas el valor. `stride(from:through:by:)` y `stride(from:to:by:)` dan saltos de cualquier tamaño, también negativos. `(1...5).reversed()` cuenta hacia atrás; `5...1` detiene el programa. `for letra in texto` recorre los caracteres de un `String`.

> [!ejercicio] Practica
>
> 1. Imprime la tabla del 9 completa, del 1 al 10.
> 2. Suma solo los números pares del 1 al 100 de dos formas: con un `if` dentro del bucle y con `stride`.
> 3. Calcula el factorial de 6 (`1 × 2 × 3 × 4 × 5 × 6`) con un `for`. Pista: empieza con `var resultado = 1`.
> 4. Pide una palabra a la persona e imprímela letra por letra, cada una en su línea.
> 5. Haz una cuenta atrás de 10 a 1 y termina con "¡Despegue!", usando `for` esta vez.

> [!nota] Esta lección en Kotlin
>
> [El bucle for y los rangos](/cursos/kotlin/fundamentos/el-bucle-for-y-los-rangos.html): `..`, `..<`, `step`, `downTo` y `repeat`.

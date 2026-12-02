---
titulo: "El bucle for y los rangos"
resumen: "Repetir un número conocido de veces con `for`, los rangos `..` y `..<`, `repeat`, contar de cinco en cinco con `step` o hacia atrás con `downTo`, y recorrer las letras de un texto."
minutos: 12
orden: 17
---

`while` es ideal cuando no sabes cuántas vueltas hacen falta. Pero muchas veces **sí** lo sabes: "del 1 al 10", "tres veces", "una vez por cada letra". Para eso está `for`, el bucle que más vas a usar.

## `for` con un rango

```kotlin title="Contar.kt"
fun main() {
    for (numero in 1..5) {
        println(numero)
    }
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

```kotlin
var numero = 1
while (numero <= 5) {
    println(numero)
    numero++
}
```

Cinco líneas en lugar de tres, y tres sitios donde equivocarte (el valor inicial, la condición y el incremento). Cuando sepas cuántas vueltas quieres, usa `for`.

> [!nota] `numero` es un `val`
>
> Dentro del bucle, `numero` es un `val` nuevo en cada vuelta: puedes leerlo, pero no cambiarlo. Y, como todo lo creado en un bloque, deja de existir al cerrar la llave.

## Los dos rangos

Ya los viste en el `when`. Recuérdalos, porque en los bucles aparecen a todas horas:

| Rango | Incluye | Vueltas |
| --- | --- | --- |
| `1..5` | 1, 2, 3, 4 y 5 | 5 |
| `0..<3` | 0, 1 y 2 | 3 |

El rango **semiabierto** `..<` es muy común cuando se empieza a contar desde 0, como verás con las listas en el próximo módulo:

```kotlin title="Vueltas.kt"
fun main() {
    for (vuelta in 0..<3) {
        println("Vuelta $vuelta")
    }
}
```

```salida
Vuelta 0
Vuelta 1
Vuelta 2
```

> [!nota] `until`
>
> En código escrito antes de Kotlin 1.9 verás `0 until 3`, que significa lo mismo que `0..<3`. Sigue funcionando, pero hoy se prefiere `..<` porque se parece más a `..`.

## Cuando no necesitas el número: `repeat`

Si solo quieres repetir algo varias veces y el número de vuelta te da igual, usa `repeat`:

```kotlin title="Hurra.kt"
fun main() {
    repeat(3) {
        println("¡Hip, hip, hurra!")
    }
}
```

```salida
¡Hip, hip, hurra!
¡Hip, hip, hurra!
¡Hip, hip, hurra!
```

Fíjate en que `repeat` no lleva paréntesis alrededor del bloque como `for`: es una función que recibe un bloque de código, algo que entenderás del todo en el bloque de funciones.

## Acumular con `for`

El patrón de acumular de la lección anterior queda aún más limpio con `for`:

```kotlin title="Suma.kt"
fun main() {
    var suma = 0

    for (n in 1..100) {
        suma += n
    }

    println("La suma del 1 al 100 es $suma.")
}
```

```salida
La suma del 1 al 100 es 5050.
```

Y una tabla de multiplicar, con el valor del rango dentro de un cálculo:

```kotlin title="Tabla.kt"
fun main() {
    val numero = 7

    for (i in 1..5) {
        println("$numero × $i = ${numero * i}")
    }
}
```

```salida
7 × 1 = 7
7 × 2 = 14
7 × 3 = 21
7 × 4 = 28
7 × 5 = 35
```

## De cinco en cinco: `step`

Un rango avanza de uno en uno. Para dar saltos más grandes, añade `step` ("paso"):

```kotlin title="Saltos.kt"
fun main() {
    for (minuto in 0..20 step 5) {
        println("Minuto $minuto")
    }
}
```

```salida
Minuto 0
Minuto 5
Minuto 10
Minuto 15
Minuto 20
```

Con `0..<20 step 5` pararía en 15, igual que con cualquier rango semiabierto.

## Hacia atrás: `downTo`

```kotlin title="Atras.kt"
fun main() {
    for (n in 3 downTo 1) {
        println(n)
    }

    for (n in 10 downTo 0 step 5) {
        println(n)
    }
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

`downTo` ("bajando hasta") incluye los dos extremos y se combina con `step` igual que un rango normal.

> [!aviso] `5..1` no es una cuenta atrás
>
> Un rango con `..` siempre va hacia arriba. `5..1` no da error: es un rango **vacío**, y un `for` sobre él no da ni una vuelta. El programa sigue como si nada, y eso puede despistarte. IntelliJ te avisa con una advertencia (*"This range is empty"*). Para contar hacia atrás, usa `downTo`.

## Recorrer un texto

`for` no solo funciona con rangos: también recorre las letras de un `String`, una a una:

```kotlin title="Letras.kt"
fun main() {
    var vocales = 0

    for (letra in "Murciélago") {
        if (letra in "aeiouáéíóú") {
            vocales++
        }
    }

    println("Tiene $vocales vocales.")
}
```

```salida
Tiene 5 vocales.
```

En cada vuelta, `letra` es un `Char` (un solo carácter). Y `letra in "aeiouáéíóú"` pregunta si ese carácter está en el texto, igual que `in` preguntaba si un número estaba en un rango. En el próximo módulo verás que `for` recorre igual de bien listas, mapas y conjuntos: es la forma universal de pasar por todos los elementos de algo.

> [!resumen] En resumen
>
> `for (valor in rango) { … }` repite el bloque una vez por cada valor. `1..5` incluye el 5; `1..<5` no. `repeat(n) { … }` repite sin número de vuelta. `step` da saltos de cualquier tamaño y `downTo` cuenta hacia atrás; `5..1` es un rango vacío. `for (letra in texto)` recorre los caracteres de un `String`.

> [!ejercicio] Practica
>
> 1. Imprime la tabla del 9 completa, del 1 al 10.
> 2. Suma solo los números pares del 1 al 100 de dos formas: con un `if` dentro del bucle y con `step`.
> 3. Calcula el factorial de 6 (`1 × 2 × 3 × 4 × 5 × 6`) con un `for`. Pista: empieza con `var resultado = 1`.
> 4. Pide una palabra a la persona e imprímela letra por letra, cada una en su línea.
> 5. Haz una cuenta atrás de 10 a 1 y termina con "¡Despegue!", usando `for` esta vez.

> [!nota] Esta lección en Swift
>
> [El bucle for y los rangos](/cursos/swift/fundamentos/el-bucle-for-y-los-rangos.html): `...`, `..<`, `stride` y `reversed()`.

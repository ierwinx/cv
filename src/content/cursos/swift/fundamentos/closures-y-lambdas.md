---
titulo: "Closures"
resumen: "Funciones sin nombre que se guardan en constantes y se pasan a otras funciones: su sintaxis, el tipo `(Int) -> Int`, los atajos `$0` y la llamada con closure al final."
minutos: 13
orden: 27
---

Hasta ahora, una función era algo que declarabas con `func` y llamabas por su nombre. Pero en Swift una función también es **un valor**, como un número o un texto: se puede guardar en una constante, pasar a otra función o devolver. A un trozo de código que se usa como valor, normalmente sin nombre, se le llama **closure** (se pronuncia "clóushur"; en español, a veces "clausura").

Esta lección es más abstracta que las anteriores. Tómala con calma: en la siguiente verás para qué sirve todo esto, y es de lo más útil que hay.

## Un closure guardado en una constante

```swift title="closure.swift"
let doble = { (numero: Int) -> Int in
    numero * 2
}

print(doble(21))
print(doble(5))
```

```salida
42
10
```

Compáralo con la función equivalente:

```swift
func doble(_ numero: Int) -> Int {
    numero * 2
}
```

Las piezas son las mismas, en otro orden:

- Todo va entre llaves `{ }`.
- Primero los parámetros y el tipo de retorno: `(numero: Int) -> Int`.
- Luego la palabra **`in`**, que separa "lo que recibe" de "lo que hace".
- Después, el cuerpo.

Al llamar a un closure no se escriben etiquetas: `doble(21)`, nunca `doble(numero: 21)`.

## El tipo de una función

Si `doble` es una constante, tiene un tipo. Es este:

```swift
(Int) -> Int
```

Se lee "una función que recibe un `Int` y devuelve un `Int`". Algunos ejemplos:

| Tipo | Significa |
| --- | --- |
| `(Int) -> Int` | Recibe un entero, devuelve un entero. |
| `(String, Int) -> String` | Recibe un texto y un entero, devuelve un texto. |
| `(Int) -> Bool` | Recibe un entero y responde sí o no. |
| `() -> Void` | No recibe nada ni devuelve nada. |

## Pasar una función a otra función

Aquí está la gracia. Una función puede recibir **otra función** como parámetro, usando su tipo:

```swift title="aplicar.swift"
func aplicar(_ operacion: (Int) -> Int, a numeros: [Int]) -> [Int] {
    var resultado: [Int] = []
    for numero in numeros {
        resultado.append(operacion(numero))
    }
    return resultado
}

let doble = { (n: Int) -> Int in n * 2 }
let cuadrado = { (n: Int) -> Int in n * n }

print(aplicar(doble, a: [1, 2, 3]))
print(aplicar(cuadrado, a: [1, 2, 3]))
```

```salida
[2, 4, 6]
[1, 4, 9]
```

`aplicar` sabe recorrer un array y construir otro, pero **no sabe qué hacer con cada número**: eso se lo dices tú al llamarla, pasándole un closure. La misma función sirve para doblar, elevar al cuadrado o lo que se te ocurra.

## Los atajos

Escribir los closures completos es largo. Swift te deja ir quitando lo que puede deducir. Todas estas llamadas hacen lo mismo:

```swift title="atajos.swift"
func aplicar(_ operacion: (Int) -> Int, a numeros: [Int]) -> [Int] {
    var resultado: [Int] = []
    for numero in numeros {
        resultado.append(operacion(numero))
    }
    return resultado
}

print(aplicar({ (n: Int) -> Int in n * 10 }, a: [1, 2]))
print(aplicar({ n in n * 10 }, a: [1, 2]))
print(aplicar({ $0 * 10 }, a: [1, 2]))
```

```salida
[10, 20]
[10, 20]
[10, 20]
```

1. **Completo**, con tipos.
2. **Sin tipos**: Swift ya sabe, por la declaración de `aplicar`, que `n` es un `Int` y que hay que devolver un `Int`.
3. **Con `$0`**: si ni siquiera quieres poner nombre al parámetro, `$0` es el primero, `$1` el segundo… Ideal para closures muy cortos.

> [!consejo] ¿Cuál uso?
>
> `$0` para closures de una línea donde el significado es evidente (`{ $0 * 10 }`). Un nombre (`{ precio in … }`) en cuanto el closure tiene más de una línea o el significado no es obvio.

## El closure al final

Cuando el **último** parámetro de una función es un closure, puedes sacarlo de los paréntesis y escribirlo detrás. Se llama *trailing closure* (closure final), y es como verás escritos casi todos los closures en Swift y en SwiftUI:

```swift title="final.swift"
func repetir(_ veces: Int, _ accion: () -> Void) {
    for _ in 1...veces {
        accion()
    }
}

repetir(3) {
    print("¡Hip, hip, hurra!")
}
```

```salida
¡Hip, hip, hurra!
¡Hip, hip, hurra!
¡Hip, hip, hurra!
```

Mira la llamada: `repetir(3) { … }`. Parece una instrucción del lenguaje, como `for` o `while`, pero es una función normal que tú escribiste, y el bloque entre llaves es un closure. Cuando en el módulo de SwiftUI escribas `Button("Pulsar") { … }` o `VStack { … }`, estarás usando exactamente esto.

> [!resumen] En resumen
>
> Un closure es una función sin nombre que se usa como valor: `{ (n: Int) -> Int in n * 2 }`. Su tipo se escribe `(Int) -> Int`. Las funciones pueden recibir closures como parámetros, y así dejar que quien llama decida parte de lo que hacen. Swift deduce los tipos, así que puedes escribir `{ n in n * 2 }` o `{ $0 * 2 }`. Si el closure es el último parámetro, va detrás de los paréntesis: `repetir(3) { … }`.

> [!ejercicio] Practica
>
> 1. Guarda en una constante un closure que reciba dos `Int` y devuelva el mayor. Llámalo.
> 2. Escribe `func filtrar(_ numeros: [Int], _ condicion: (Int) -> Bool) -> [Int]` que devuelva solo los números que cumplan la condición. Úsala con closures final para quedarte con los pares y con los mayores de 10.
> 3. Escribe la misma llamada de tres formas: completa, sin tipos y con `$0`.
> 4. Escribe `func medirTexto(_ texto: String, con regla: (String) -> Int) -> Int` y pásale un closure que cuente letras y otro que cuente palabras (`texto.split(separator: " ").count`).

> [!nota] Esta lección en Kotlin
>
> [Lambdas](/cursos/kotlin/fundamentos/closures-y-lambdas.html): la misma idea en Kotlin, con `it` y la lambda al final.

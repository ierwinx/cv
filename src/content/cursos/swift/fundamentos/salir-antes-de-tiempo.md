---
titulo: "Salir antes de tiempo: guard"
resumen: "Funciones que devuelven un opcional cuando no hay respuesta, `return` para salir antes y `guard` para comprobar al principio lo que hace falta y seguir sin anidar."
minutos: 12
orden: 26
---

En el ejercicio anterior te quedó una pregunta: si una función busca la nota más alta de un array **vacío**, ¿qué devuelve? No hay nota más alta. Esta lección responde a eso y te presenta `guard`, una de las herramientas más queridas de Swift.

## Funciones que pueden no tener respuesta

Cuando una función a veces no puede dar un resultado, la respuesta es la que ya conoces: que devuelva un **opcional**. Es lo que hacen `Int("hola")`, `lista.first` o `lista.max()`.

```swift title="buscar-precio.swift"
func precio(de producto: String) -> Int? {
    if producto == "café" {
        return 45
    }
    if producto == "té" {
        return 30
    }
    return nil
}

print(precio(de: "té") ?? 0)
print(precio(de: "chocolate") ?? 0)
```

```salida
30
0
```

`-> Int?` avisa a quien la usa: "puede que no haya precio". Y Swift le obligará a manejar ese caso, como con cualquier opcional.

## `return` para salir

`return` termina la función en ese momento. En una función que no devuelve nada, un `return` a secas sirve para **salir antes**:

```swift title="salir.swift"
func saludar(_ nombre: String) {
    if nombre.isEmpty {
        print("No me dijiste tu nombre.")
        return
    }
    print("¡Hola, \(nombre)!")
}

saludar("")
saludar("Ana")
```

```salida
No me dijiste tu nombre.
¡Hola, Ana!
```

Esto se llama **salida temprana**: compruebas al principio los casos problemáticos y sales; el resto de la función se queda limpio, sin estar metido dentro de un `if`.

## `guard`: exige lo que necesitas

`guard` es un `if` pensado exactamente para eso. Se lee: "**asegúrate de que** se cumple esto; **si no**, sal":

```swift title="guard.swift"
func validarEdad(_ texto: String) -> Int? {
    guard let edad = Int(texto) else {
        return nil
    }
    guard edad >= 0 && edad <= 130 else {
        return nil
    }
    return edad
}

print(validarEdad("31") ?? -1)
print(validarEdad("treinta") ?? -1)
print(validarEdad("200") ?? -1)
```

```salida
31
-1
-1
```

Dos diferencias importantes con `if let`:

1. El `else` es **obligatorio**, y tiene que salir de la función (con `return`) o del bucle (con `break` o `continue`). Swift no te deja seguir como si nada.
2. El valor abierto **sigue disponible después** del `guard`, en el resto de la función. Con `if let edad`, `edad` solo existía dentro de las llaves; con `guard let edad`, existe desde ahí hasta el final.

Compara la misma función con `if let`:

```swift
func validarEdad(_ texto: String) -> Int? {
    if let edad = Int(texto) {
        if edad >= 0 && edad <= 130 {
            return edad
        }
    }
    return nil
}
```

Funciona, pero el caso bueno queda enterrado dentro de dos niveles de llaves. Con `guard`, los problemas se despachan arriba y el camino feliz queda a la izquierda, sin sangría. Con cinco comprobaciones, la diferencia es enorme.

## Resolver el ejercicio: la nota más alta

```swift title="extremos.swift"
func extremos(de notas: [Int]) -> (menor: Int, mayor: Int)? {
    guard let menor = notas.min(), let mayor = notas.max() else {
        return nil
    }
    return (menor, mayor)
}

if let resultado = extremos(de: [8, 10, 6, 9]) {
    print("De \(resultado.menor) a \(resultado.mayor)")
}

if extremos(de: []) == nil {
    print("No hay notas.")
}
```

```salida
De 6 a 10
No hay notas.
```

La función devuelve una tupla **opcional**: `(menor: Int, mayor: Int)?`. Si el array está vacío, `min()` da `nil`, el `guard` sale y la función devuelve `nil`. Quien la llama decide qué hacer.

## `guard` en un bucle

`guard` también vale dentro de un bucle, con `continue` para saltarse los elementos que no sirven:

```swift title="guard-bucle.swift"
let entradas = ["12", "abc", "7", "", "30"]
var suma = 0

for entrada in entradas {
    guard let numero = Int(entrada) else {
        continue
    }
    suma += numero
}

print(suma)
```

```salida
49
```

> [!resumen] En resumen
>
> Si una función puede no tener respuesta, que devuelva un opcional (`-> Int?`) y `return nil` cuando no la haya. `return` sale de la función en ese momento. `guard condición else { return }` comprueba al principio lo que hace falta y sale si no se cumple; `guard let x = opcional else { … }` deja `x` disponible para el resto de la función. En un bucle, el `else` usa `continue` o `break`.

> [!ejercicio] Practica
>
> 1. Escribe `func dividir(_ a: Int, entre b: Int) -> Int?` que devuelva `nil` si `b` es cero. Usa `guard`.
> 2. Escribe `func iniciales(de nombre: String, y apellido: String) -> String?` que devuelva `nil` si alguno está vacío y `"A. L."` si no. Pista: `nombre.first`.
> 3. Pide a la persona su año de nacimiento, valídalo con una función que use dos `guard` (que sea número y que esté entre 1900 y 2026) y muestra su edad o un error.
> 4. Reescribe un `if let` anidado de alguna lección anterior con `guard`.

> [!nota] Esta lección en Kotlin
>
> [Salir antes de tiempo: return y ?:](/cursos/kotlin/fundamentos/salir-antes-de-tiempo.html): el equivalente de `guard` en Kotlin.

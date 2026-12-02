---
titulo: "Listas de valores: arrays"
resumen: "Guardar muchos valores en orden en un array: crearlo, leer por posición, contar, añadir, insertar y quitar elementos, y qué pasa si pides una posición que no existe."
minutos: 12
orden: 20
---

Hasta ahora, cada dato vivía en su propia constante: `nombre`, `edad`, `precio`. Pero ¿y si tienes 30 alumnos, o 500 canciones? No vas a crear `alumno1`, `alumno2`… hasta `alumno30`. Para guardar **muchos valores del mismo tipo, en orden**, Swift tiene el **array** (en español, a veces "arreglo" o simplemente "lista").

## Crear un array

Los valores van entre corchetes, separados por comas:

```swift title="arrays.swift"
let frutas = ["manzana", "pera", "uva"]
let notas = [8, 10, 7, 9]

print(frutas)
print(notas)
print(frutas.count)
```

```salida
["manzana", "pera", "uva"]
[8, 10, 7, 9]
3
```

Swift deduce el tipo, igual que con un número suelto: `frutas` es un **`[String]`** ("array de textos") y `notas` un **`[Int]`**. Todos los elementos tienen que ser del mismo tipo: no puedes mezclar textos y números en el mismo array.

`.count` dice cuántos elementos tiene, igual que con los textos.

## Leer por posición

Cada elemento ocupa una **posición**, llamada **índice**. Y aquí está la sorpresa: **se empieza a contar desde 0**.

| Índice | 0 | 1 | 2 |
| --- | --- | --- | --- |
| `frutas` | `"manzana"` | `"pera"` | `"uva"` |

Para leer un elemento, escribe su índice entre corchetes:

```swift title="indices.swift"
let frutas = ["manzana", "pera", "uva"]

print(frutas[0])
print(frutas[2])
print("El último índice es \(frutas.count - 1)")
```

```salida
manzana
uva
El último índice es 2
```

Con 3 elementos, los índices van del 0 al 2. Por eso el rango `0..<frutas.count` aparece tanto: recorre exactamente los índices válidos.

## Fuera de rango: el programa se detiene

¿Y si pides `frutas[5]`? No existe, y Swift no se inventa nada: **detiene el programa**.

```texto
Fatal error: Index out of range
```

Es el mismo error que viste en "Entender los errores". Antes de leer por índice, asegúrate de que el índice existe. Para el primero y el último hay una forma más segura:

```swift title="primero-ultimo.swift"
let frutas = ["manzana", "pera", "uva"]
let vacio: [String] = []

print(frutas.first ?? "ninguna")
print(frutas.last ?? "ninguna")
print(vacio.first ?? "ninguna")
print(vacio.isEmpty)
```

```salida
manzana
uva
ninguna
true
```

`.first` y `.last` devuelven un **opcional**: un array vacío no tiene primero ni último. Ya sabes qué hacer con ellos. Fíjate también en cómo se crea un array vacío: hay que decir el tipo (`[String]`), porque sin elementos Swift no puede deducirlo.

## Cambiar un array: `var`

Un array declarado con `let` no se puede cambiar: ni su tamaño ni sus elementos.

```swift title="fijo.swift" falla
let frutas = ["manzana"]
frutas.append("pera")
```

```salida
fijo.swift:2:8: error: cannot use mutating member on immutable value: 'frutas' is a 'let' constant
```

Con `var`, sí:

```swift title="compra.swift"
var compra = ["leche", "pan"]

compra.append("huevos")
compra.insert("café", at: 0)
compra[2] = "pan integral"

print(compra)

let quitado = compra.remove(at: 1)
print("Quité \(quitado)")
print(compra)
```

```salida
["café", "leche", "pan integral", "huevos"]
Quité leche
["café", "pan integral", "huevos"]
```

| Escribes | Qué hace |
| --- | --- |
| `lista.append(x)` | Añade `x` al final. |
| `lista.insert(x, at: i)` | Mete `x` en la posición `i` y empuja los demás hacia la derecha. |
| `lista[i] = x` | Cambia el elemento de la posición `i`. |
| `lista.remove(at: i)` | Quita el elemento de la posición `i` y te lo devuelve. |
| `lista.removeAll()` | Deja el array vacío. |
| `lista += [x, y]` | Añade varios al final. |

Después de un `insert` o un `remove`, los índices de los elementos que estaban detrás **cambian**: "pan" estaba en el 1, pasó al 2 tras insertar "café", y vuelve al 1 tras quitar "leche".

## Buscar en un array

```swift title="buscar.swift"
let invitados = ["Ana", "Luis", "Sofía"]

print(invitados.contains("Luis"))
print(invitados.contains("Pedro"))

if let posicion = invitados.firstIndex(of: "Sofía") {
    print("Sofía está en la posición \(posicion).")
}
```

```salida
true
false
Sofía está en la posición 2.
```

`firstIndex(of:)` devuelve un `Int?`: si el elemento no está, no hay posición que dar.

> [!resumen] En resumen
>
> Un array (`[String]`, `[Int]`…) guarda muchos valores del mismo tipo en orden. Los índices empiezan en 0 y llegan a `count - 1`; un índice que no existe detiene el programa. `.first`, `.last` y `.firstIndex(of:)` devuelven opcionales. Con `var` puedes usar `append`, `insert`, `remove(at:)` y cambiar elementos con `lista[i] = x`. `contains` dice si un valor está.

> [!ejercicio] Practica
>
> 1. Crea un array con los días de la semana e imprime el primero, el último y el de en medio.
> 2. Empieza con una lista de compra vacía (`var compra: [String] = []`), añade cuatro cosas, quita la segunda e imprime cuántas quedan.
> 3. Pregunta un nombre a la persona y dile si está en la lista de invitados.
> 4. Intenta leer `frutas[3]` en un array de tres frutas y lee el error. Luego protégelo con un `if` que compruebe el índice.

> [!nota] Esta lección en Kotlin
>
> [Listas de valores: List](/cursos/kotlin/fundamentos/listas.html): `listOf` y `mutableListOf`.

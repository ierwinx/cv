---
titulo: "Diccionarios"
resumen: "Guardar parejas clave-valor con `Dictionary`: crearlo, buscar por clave (y por qué devuelve un opcional), añadir, cambiar y quitar entradas, recorrerlo y contar apariciones con `default:`."
minutos: 12
orden: 23
---

En un array buscas por **posición**: "dame el elemento 2". Pero muchas veces quieres buscar por **nombre**: "¿cuánto cuesta el café?", "¿cuál es el teléfono de Ana?". Para eso está el **diccionario**: como uno de papel, donde buscas una palabra (la **clave**) y encuentras su definición (el **valor**).

## Crear un diccionario

Cada entrada es `clave: valor`, separadas por comas:

```swift title="menu.swift"
let precios = ["café": 45, "té": 30, "pan": 25]

print(precios.count)
print(type(of: precios))
```

```salida
3
Dictionary<String, Int>
```

Es un **`[String: Int]`**: claves de tipo `String` y valores de tipo `Int`. Todas las claves son del mismo tipo, y todos los valores también. Y las claves **no se repiten**: cada clave aparece una sola vez.

Un diccionario vacío se escribe `[:]`, con el tipo: `var agenda: [String: String] = [:]`.

## Buscar por clave

```swift title="buscar.swift"
let precios = ["café": 45, "té": 30, "pan": 25]

if let precio = precios["café"] {
    print("El café cuesta \(precio).")
}

print(precios["chocolate"] ?? 0)
```

```salida
El café cuesta 45.
0
```

Buscar en un diccionario devuelve un **opcional** (`Int?`): la clave podría no existir, como "chocolate". Así que vuelves a usar lo de siempre: `if let` o `??`.

Hay una tercera forma muy cómoda, dar el valor por defecto dentro de los corchetes:

```swift
let precio = precios["chocolate", default: 0]
```

## Añadir, cambiar y quitar

Con `var`, asignar a una clave la crea si no existe o la cambia si ya existe:

```swift title="agenda.swift"
var agenda = ["Ana": "555-1234"]

agenda["Luis"] = "555-9876"
agenda["Ana"] = "555-0000"
print(agenda.count)
print(agenda["Ana"] ?? "sin número")

agenda["Luis"] = nil
print(agenda.count)
```

```salida
2
555-0000
1
```

Asignar `nil` a una clave **borra** esa entrada. (También existe `agenda.removeValue(forKey: "Luis")`, que además te devuelve el valor que quitó.)

## Recorrer un diccionario

`for-in` da, en cada vuelta, la clave y el valor a la vez. Como los conjuntos, un diccionario **no tiene orden**: para recorrerlo en un orden predecible, ordénalo antes:

```swift title="recorrer.swift"
let precios = ["café": 45, "té": 30, "pan": 25]

for (producto, precio) in precios.sorted(by: <) {
    print("\(producto): \(precio)")
}
```

```salida
café: 45
pan: 25
té: 30
```

`sorted(by: <)` lo convierte en un array de parejas ordenado por clave, alfabéticamente. Si solo necesitas las claves o los valores, tienes `precios.keys` y `precios.values`.

## Contar cosas

El uso estrella de los diccionarios: contar cuántas veces aparece cada cosa.

```swift title="contar.swift"
let votos = ["rojo", "azul", "rojo", "verde", "rojo", "azul"]
var conteo: [String: Int] = [:]

for voto in votos {
    conteo[voto, default: 0] += 1
}

for (color, cantidad) in conteo.sorted(by: <) {
    print("\(color): \(cantidad)")
}
```

```salida
azul: 2
rojo: 3
verde: 1
```

`conteo[voto, default: 0] += 1` se lee: "toma el número de `voto` (o 0 si aún no está) y súmale 1". La primera vez que aparece "rojo", empieza en 0 y pasa a 1; las siguientes, sigue sumando.

## ¿Array, Set o diccionario?

| Necesitas… | Usa |
| --- | --- |
| Una lista en orden, con posiciones. | Array `[Tipo]` |
| Saber si algo está, sin repetidos. | Set `Set<Tipo>` |
| Buscar un valor a partir de una clave. | Diccionario `[Clave: Valor]` |

> [!resumen] En resumen
>
> Un diccionario `[Clave: Valor]` guarda parejas y busca por clave. `dic[clave]` devuelve un opcional; `dic[clave, default: x]` da `x` si no existe. `dic[clave] = valor` añade o cambia; `dic[clave] = nil` borra. No tiene orden: usa `sorted(by: <)` para recorrerlo por clave. `dic[clave, default: 0] += 1` es el patrón para contar.

> [!ejercicio] Practica
>
> 1. Crea un diccionario con las capitales de cinco países y pregunta a la persona un país: responde con su capital o con "No la conozco".
> 2. Cuenta cuántas veces aparece cada letra en "abracadabra" e imprímelo en orden alfabético.
> 3. Haz un carrito: un diccionario `[String: Int]` de producto → cantidad. Añade productos, cambia una cantidad, quita uno y calcula cuántas piezas hay en total recorriendo `values`.

> [!nota] Esta lección en Kotlin
>
> [Mapas](/cursos/kotlin/fundamentos/diccionarios.html): `mapOf`, `mutableMapOf` y el operador `to`.

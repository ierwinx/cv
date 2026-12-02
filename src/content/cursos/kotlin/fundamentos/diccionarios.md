---
titulo: "Mapas"
resumen: "Guardar parejas clave-valor con `mapOf` y `mutableMapOf`: crearlos con `to`, buscar por clave (y por qué devuelve un anulable), añadir, cambiar y quitar entradas, recorrerlos y contar apariciones."
minutos: 12
orden: 23
---

En una lista buscas por **posición**: "dame el elemento 2". Pero muchas veces quieres buscar por **nombre**: "¿cuánto cuesta el café?", "¿cuál es el teléfono de Ana?". Para eso está el **mapa** (en otros lenguajes, "diccionario"): como un diccionario de papel, donde buscas una palabra (la **clave**) y encuentras su definición (el **valor**).

## Crear un mapa

Cada entrada se escribe `clave to valor`:

```kotlin title="Menu.kt"
fun main() {
    val precios = mapOf("café" to 45, "té" to 30, "pan" to 25)

    println(precios)
    println(precios.size)
}
```

```salida
{café=45, té=30, pan=25}
3
```

Es un **`Map<String, Int>`**: claves de tipo `String` y valores de tipo `Int`. Todas las claves son del mismo tipo, y todos los valores también. Y las claves **no se repiten**: cada clave aparece una sola vez. Igual que los conjuntos, los mapas de Kotlin recuerdan el orden en que añadiste las entradas.

`to` es otra palabra *infix*, como `downTo` o `union`: une dos valores en una pareja (un `Pair`). Un mapa vacío se crea con `mutableMapOf<String, String>()`.

## Buscar por clave

```kotlin title="BuscarPrecio.kt"
fun main() {
    val precios = mapOf("café" to 45, "té" to 30, "pan" to 25)

    val precio = precios["café"]
    if (precio != null) {
        println("El café cuesta $precio.")
    }

    println(precios["chocolate"] ?: 0)
    println(precios.getOrDefault("chocolate", 0))
}
```

```salida
El café cuesta 45.
0
0
```

Buscar en un mapa devuelve un **anulable** (`Int?`): la clave podría no existir, como "chocolate". Así que vuelves a usar lo de siempre: comprobar `null` o `?:`. `getOrDefault(clave, valor)` es otra forma de dar un valor por defecto.

## Añadir, cambiar y quitar

Con un mapa mutable, asignar a una clave la crea si no existe o la cambia si ya existe:

```kotlin title="Agenda.kt"
fun main() {
    val agenda = mutableMapOf("Ana" to "555-1234")

    agenda["Luis"] = "555-9876"
    agenda["Ana"] = "555-0000"
    println(agenda)

    agenda.remove("Luis")
    println(agenda)
}
```

```salida
{Ana=555-0000, Luis=555-9876}
{Ana=555-0000}
```

`remove(clave)` borra la entrada y te devuelve el valor que tenía (o `null` si no estaba).

## Recorrer un mapa

`for` da, en cada vuelta, la clave y el valor a la vez:

```kotlin title="RecorrerMapa.kt"
fun main() {
    val precios = mapOf("café" to 45, "té" to 30, "pan" to 25)

    for ((producto, precio) in precios) {
        println("$producto: $precio")
    }
}
```

```salida
café: 45
té: 30
pan: 25
```

Si solo necesitas las claves o los valores, tienes `precios.keys` y `precios.values`. Y si los quieres ordenados por clave, `precios.toSortedMap()` te da una copia ordenada alfabéticamente.

## Contar cosas

El uso estrella de los mapas: contar cuántas veces aparece cada cosa.

```kotlin title="Contar.kt"
fun main() {
    val votos = listOf("rojo", "azul", "rojo", "verde", "rojo", "azul")
    val conteo = mutableMapOf<String, Int>()

    for (voto in votos) {
        conteo[voto] = (conteo[voto] ?: 0) + 1
    }

    println(conteo)
}
```

```salida
{rojo=3, azul=2, verde=1}
```

`conteo[voto] = (conteo[voto] ?: 0) + 1` se lee: "toma el número de `voto` (o 0 si aún no está), súmale 1 y guárdalo". La primera vez que aparece "rojo", empieza en 0 y pasa a 1; las siguientes, sigue sumando.

## ¿Lista, Set o mapa?

| Necesitas… | Usa |
| --- | --- |
| Una lista en orden, con posiciones. | `List<Tipo>` |
| Saber si algo está, sin repetidos. | `Set<Tipo>` |
| Buscar un valor a partir de una clave. | `Map<Clave, Valor>` |

> [!resumen] En resumen
>
> Un mapa (`mapOf("a" to 1)`) guarda parejas y busca por clave. `mapa[clave]` devuelve un anulable; `?:` o `getOrDefault` dan un valor por defecto. En un `mutableMapOf`, `mapa[clave] = valor` añade o cambia y `remove(clave)` borra. `for ((clave, valor) in mapa)` lo recorre. `conteo[x] = (conteo[x] ?: 0) + 1` es el patrón para contar.

> [!ejercicio] Practica
>
> 1. Crea un mapa con las capitales de cinco países y pregunta a la persona un país: responde con su capital o con "No la conozco".
> 2. Cuenta cuántas veces aparece cada letra en "abracadabra" e imprímelo en orden alfabético.
> 3. Haz un carrito: un mapa mutable de producto → cantidad. Añade productos, cambia una cantidad, quita uno y calcula cuántas piezas hay en total recorriendo `values`.

> [!nota] Esta lección en Swift
>
> [Diccionarios](/cursos/swift/fundamentos/diccionarios.html): `[Clave: Valor]` y `default:`.

---
titulo: "Tu primer tipo: struct"
resumen: "Crear un tipo nuevo con `struct` y sus propiedades, crear instancias con el inicializador que Swift escribe por ti, leer y cambiar sus propiedades, y guardar muchas en un array."
minutos: 12
orden: 1
---

En el proyecto de la lista de tareas, una tarea vivía repartida en dos arrays: el texto en uno y si estaba hecha en otro. Funcionaba, pero bastaba un descuido para que se descuadraran. Lo natural es que una tarea sea **una sola cosa** que lleva dentro su texto y su estado. En Swift, esa "cosa" se crea con **`struct`** (estructura).

## Declarar un tipo

```swift title="tarea.swift"
struct Tarea {
    var texto: String
    var hecha: Bool
}

let compra = Tarea(texto: "Comprar leche", hecha: false)

print(compra.texto)
print(compra.hecha)
print(compra)
```

```salida
Comprar leche
false
Tarea(texto: "Comprar leche", hecha: false)
```

Vamos por partes:

- `struct Tarea { … }` crea un **tipo nuevo** llamado `Tarea`. A partir de aquí, `Tarea` es un tipo como `Int` o `String`.
- Dentro, `var texto: String` y `var hecha: Bool` son sus **propiedades**: los datos que lleva cada tarea.
- `Tarea(texto: "Comprar leche", hecha: false)` crea una tarea concreta. A cada valor creado a partir de un tipo se le llama **instancia**.
- Con un punto lees cada propiedad: `compra.texto`. Ya lo hacías con `lista.count` o `texto.isEmpty`; ahora las propiedades son tuyas.

> [!nota] El plano y la casa
>
> Piensa en el `struct` como en el **plano** de una casa y en cada instancia como en una **casa** construida con ese plano. Un plano, muchas casas, cada una con sus propios muebles. Con `Tarea` puedes crear mil tareas, cada una con su texto.

Los nombres de los tipos se escriben en **`UpperCamelCase`**, empezando con mayúscula: `Tarea`, `CuentaBancaria`, `Producto`. Así se distinguen de un vistazo de las variables y funciones, que empiezan con minúscula.

## El inicializador gratis

No escribiste nada para poder hacer `Tarea(texto:hecha:)`: Swift crea automáticamente un **inicializador** con una etiqueta por cada propiedad, en el orden en que las declaraste. Se llama **inicializador de miembros** (*memberwise initializer*). Si te falta alguna, Swift te lo dice, porque una instancia nunca puede quedar a medias: toda propiedad tiene que tener un valor.

## Cambiar propiedades

Como las propiedades son `var`, se pueden cambiar… si la instancia también es `var`:

```swift title="cambiar.swift"
var compra = Tarea(texto: "Comprar leche", hecha: false)
compra.hecha = true
compra.texto = "Comprar leche de almendra"

print(compra)

struct Tarea {
    var texto: String
    var hecha: Bool
}
```

```salida
Tarea(texto: "Comprar leche de almendra", hecha: true)
```

(Fíjate en que el `struct` puede declararse después de usarse: en un archivo de Swift, los tipos se ven en todo el archivo. Aun así, lo habitual es ponerlos arriba.)

Con `let`, la instancia entera queda fija, incluidas sus propiedades:

```swift title="fija.swift" falla
struct Tarea {
    var texto: String
    var hecha: Bool
}

let compra = Tarea(texto: "Comprar leche", hecha: false)
compra.hecha = true
```

```salida
fija.swift:7:8: error: cannot assign to property: 'compra' is a 'let' constant
```

Es lo mismo que pasaba con los arrays: un array con `let` no admitía `append`. Una instancia de `struct` con `let` es un valor constante, de arriba abajo.

## Muchas instancias en un array

Un tipo tuyo se usa en todas partes donde se usa un tipo de Swift. Por ejemplo, en un array:

```swift title="lista.swift"
struct Tarea {
    var texto: String
    var hecha: Bool
}

var tareas = [
    Tarea(texto: "Comprar leche", hecha: false),
    Tarea(texto: "Estudiar Swift", hecha: true),
    Tarea(texto: "Llamar a mamá", hecha: false),
]

tareas.append(Tarea(texto: "Regar las plantas", hecha: false))
tareas[0].hecha = true

for tarea in tareas {
    print("\(tarea.hecha ? "✅" : "⬜") \(tarea.texto)")
}

let pendientes = tareas.filter { !$0.hecha }
print("Pendientes: \(pendientes.count)")
```

```salida
✅ Comprar leche
✅ Estudiar Swift
⬜ Llamar a mamá
⬜ Regar las plantas
Pendientes: 2
```

Mira lo que cambió respecto al proyecto: un solo array, `[Tarea]`. Añadir una tarea es **un** `append`, y es imposible que su texto y su estado se separen. `tareas[0].hecha = true` cambia la propiedad de la tarea que está en la posición 0. Y `filter`, `map` y compañía funcionan igual, ahora con `$0.hecha` o `$0.texto`.

(La coma después del último elemento del array es opcional; ponerla hace más cómodo añadir líneas.)

> [!resumen] En resumen
>
> `struct Nombre { var propiedad: Tipo … }` crea un tipo nuevo. Cada valor de ese tipo es una instancia, que se crea con el inicializador que Swift genera solo: `Nombre(propiedad: valor, …)`. Las propiedades se leen y cambian con un punto. Si la instancia es `let`, no se puede cambiar nada de ella. Los tipos se nombran en `UpperCamelCase` y se usan como cualquier otro: en arrays, como parámetros, como resultado de funciones.

> [!ejercicio] Practica
>
> 1. Crea un `struct Libro` con `titulo`, `autor` y `paginas`. Crea tres libros en un array e imprime el título del más largo (pista: `max(by:)` o un bucle).
> 2. Crea un `struct Contacto` con `nombre` y `telefono`. Cambia el teléfono de uno con `var` e intenta hacerlo con `let`.
> 3. Escribe una función `func describir(_ libro: Libro) -> String` que devuelva "Título, de Autor (N páginas)".
> 4. Con el array de tareas de la lección, obtén con `map` un array con solo los textos de las tareas hechas.

> [!nota] Esta lección en Kotlin
>
> [Tu primer tipo: class](/cursos/kotlin/objetos/tu-primer-tipo.html): las clases de Kotlin, con su constructor en la misma línea.

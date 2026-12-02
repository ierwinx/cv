---
titulo: "Propiedades"
resumen: "Valores por defecto en las propiedades, propiedades constantes con `let`, propiedades calculadas que se obtienen a partir de otras y propiedades del tipo con `static`."
minutos: 12
orden: 2
---

En la lección anterior, cada propiedad era un dato que había que dar al crear la instancia. Pero las propiedades pueden hacer más: tener un valor de partida, no cambiar nunca o incluso **calcularse solas** a partir de las demás.

## Valores por defecto

Casi todas las tareas nuevas empiezan sin hacer. En lugar de escribir `hecha: false` cada vez, dale a la propiedad un valor de partida:

```swift title="por-defecto.swift"
struct Tarea {
    var texto: String
    var hecha = false
}

let a = Tarea(texto: "Comprar leche")
let b = Tarea(texto: "Estudiar Swift", hecha: true)

print(a.hecha)
print(b.hecha)
```

```salida
false
true
```

El inicializador automático se adapta: la propiedad con valor por defecto pasa a ser **opcional al crear la instancia**, igual que un parámetro con valor por defecto en una función. Fíjate también en que no hace falta escribir el tipo: con `= false`, Swift deduce que es `Bool`.

## Propiedades que no cambian: `let`

Algunas propiedades no deberían cambiar nunca una vez creada la instancia: el número de serie de un producto, la fecha de nacimiento de una persona, el identificador de un pedido. Decláralas con `let`:

```swift title="constante.swift" falla
struct Producto {
    let codigo: String
    var precio: Int
}

var cafe = Producto(codigo: "CAF-01", precio: 45)
cafe.precio = 50
cafe.codigo = "CAF-02"
```

```salida
constante.swift:8:6: error: cannot assign to property: 'codigo' is a 'let' constant
```

Aunque `cafe` sea `var`, su `codigo` es fijo. Es la misma regla de siempre: empieza con `let` y usa `var` solo si hace falta.

## Propiedades calculadas

Imagina que quieres mostrar cada tarea con su casilla: "✅ Comprar leche". Podrías guardar ese texto en otra propiedad, pero tendrías que actualizarlo cada vez que cambie `hecha` o `texto`, y otra vez tendrías dos datos que pueden descuadrarse.

La solución es una **propiedad calculada**: no guarda nada, sino que **calcula su valor cada vez que la lees**, a partir de las demás.

```swift title="calculada.swift"
struct Tarea {
    var texto: String
    var hecha = false

    var linea: String {
        let marca = hecha ? "✅" : "⬜"
        return "\(marca) \(texto)"
    }
}

var compra = Tarea(texto: "Comprar leche")
print(compra.linea)

compra.hecha = true
print(compra.linea)
```

```salida
⬜ Comprar leche
✅ Comprar leche
```

- Se declara con `var`, su tipo y un bloque entre llaves (sin `=`). El bloque funciona como el cuerpo de una función sin parámetros: devuelve el valor.
- Dentro, usas las otras propiedades directamente por su nombre: `hecha`, `texto`.
- Desde fuera, se lee **exactamente igual** que una propiedad guardada: `compra.linea`. Quien la usa no sabe ni le importa si está guardada o calculada.
- Siempre está al día: al cambiar `hecha`, `linea` cambia sola.

Si el cuerpo es una sola expresión, puedes omitir `return`, como en las funciones:

```swift
var linea: String {
    "\(hecha ? "✅" : "⬜") \(texto)"
}
```

Muchas de las propiedades que ya usas son calculadas: `array.count`, `array.isEmpty`, `texto.first`.

> [!consejo] ¿Guardada o calculada?
>
> Si un dato **se puede obtener** a partir de otros, que sea calculado. Guarda solo lo que no se puede deducir. Un rectángulo guarda `ancho` y `alto`; su `area` y su `perimetro` se calculan.

## Propiedades del tipo: `static`

Hasta ahora, cada instancia tenía sus propias propiedades: cada tarea, su texto. A veces un dato pertenece **al tipo entero**, no a cada instancia: el límite de caracteres de una tarea, la tasa de IVA de todos los productos. Se declaran con `static` y se leen con el nombre del tipo:

```swift title="static.swift"
struct Producto {
    static let iva = 16

    let nombre: String
    var precio: Int

    var precioConIVA: Int {
        precio * (100 + Producto.iva) / 100
    }
}

let pan = Producto(nombre: "Pan", precio: 25)

print("IVA: \(Producto.iva)%")
print(pan.precioConIVA)
```

```salida
IVA: 16%
29
```

`Producto.iva` existe una sola vez, compartido por todos los productos, y no hace falta crear ninguno para leerlo. Ya conoces algunos: `Int.max` es una propiedad `static` del tipo `Int`.

> [!resumen] En resumen
>
> Una propiedad con valor por defecto (`var hecha = false`) se vuelve opcional en el inicializador. Las propiedades `let` no cambian después de crear la instancia. Una propiedad calculada (`var nombre: Tipo { … }`) no guarda nada: calcula su valor cada vez que se lee, a partir de las demás, y siempre está al día. `static` crea propiedades del tipo, compartidas por todas las instancias, que se leen con `Tipo.propiedad`.

> [!ejercicio] Practica
>
> 1. Crea un `struct Rectangulo` con `ancho` y `alto`, y las propiedades calculadas `area`, `perimetro` y `esCuadrado`.
> 2. Crea un `struct Persona` con `nombre`, `apellido` y `anioDeNacimiento` (`let`), y las calculadas `nombreCompleto` y `edad` (usa 2026 como año actual).
> 3. Añade a `Tarea` una propiedad `static let largoMaximo = 80` y una calculada `esDemasiadoLarga`.
> 4. Crea un array de `Rectangulo` y suma sus áreas con `map` y `reduce`.

> [!nota] Esta lección en Kotlin
>
> [Propiedades](/cursos/kotlin/objetos/propiedades.html): valores por defecto en el constructor, propiedades con `get()` y `companion object`.

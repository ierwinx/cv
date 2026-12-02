---
titulo: "Propiedades"
resumen: "Valores por defecto en las propiedades, propiedades en el cuerpo de la clase, propiedades calculadas con `get()` y valores compartidos por todo el tipo con `companion object`."
minutos: 12
orden: 2
---

En la lección anterior, cada propiedad era un dato que había que dar al crear la instancia. Pero las propiedades pueden hacer más: tener un valor de partida, vivir dentro de la clase o incluso **calcularse solas** a partir de las demás.

## Valores por defecto

Casi todas las tareas nuevas empiezan sin hacer. En lugar de escribir `false` cada vez, dale a la propiedad un valor de partida, exactamente igual que a un parámetro de función:

```kotlin title="PorDefecto.kt"
class Tarea(val texto: String, var hecha: Boolean = false)

fun main() {
    val a = Tarea("Comprar leche")
    val b = Tarea("Estudiar Kotlin", hecha = true)

    println(a.hecha)
    println(b.hecha)
}
```

```salida
false
true
```

La propiedad con valor por defecto pasa a ser **opcional al crear la instancia**. Y como en las funciones, puedes pasarla por su nombre para que la llamada se entienda sola.

## Propiedades en el cuerpo de la clase

No todas las propiedades tienen que pasarse al crear la instancia. Las que siempre empiezan igual pueden declararse **dentro de las llaves** de la clase, en su cuerpo:

```kotlin title="Cuerpo.kt"
class Contador(val nombre: String) {
    var valor = 0
}

fun main() {
    val pasos = Contador("Pasos")
    pasos.valor += 100
    pasos.valor += 250

    println("${pasos.nombre}: ${pasos.valor}")
}
```

```salida
Pasos: 350
```

`nombre` se da al crear el contador; `valor` empieza siempre en 0 y no aparece en el constructor. Como siempre, una propiedad `val` del cuerpo no podrá cambiar y una `var`, sí.

## Propiedades calculadas

Imagina que quieres mostrar cada tarea con su casilla: "✅ Comprar leche". Podrías guardar ese texto en otra propiedad, pero tendrías que actualizarlo cada vez que cambie `hecha` o `texto`, y otra vez tendrías dos datos que pueden descuadrarse.

La solución es una **propiedad calculada**: no guarda nada, sino que **calcula su valor cada vez que la lees**, a partir de las demás. En Kotlin se escribe con un **`get()`**:

```kotlin title="Calculada.kt"
class Tarea(val texto: String, var hecha: Boolean = false) {
    val linea: String
        get() {
            val marca = if (hecha) "✅" else "⬜"
            return "$marca $texto"
        }
}

fun main() {
    val compra = Tarea("Comprar leche")
    println(compra.linea)

    compra.hecha = true
    println(compra.linea)
}
```

```salida
⬜ Comprar leche
✅ Comprar leche
```

- Se declara con `val`, su tipo y, en la línea siguiente, `get()` con el cuerpo que calcula el valor. `get` viene de *getter*, "el que obtiene".
- Dentro, usas las otras propiedades directamente por su nombre: `hecha`, `texto`.
- Desde fuera, se lee **exactamente igual** que una propiedad guardada: `compra.linea`. Quien la usa no sabe ni le importa si está guardada o calculada.
- Siempre está al día: al cambiar `hecha`, `linea` cambia sola.

Si el cálculo es una sola expresión, se escribe con `=`, como las funciones de una línea. Es la forma más habitual:

```kotlin
val linea: String
    get() = "${if (hecha) "✅" else "⬜"} $texto"
```

Muchas de las propiedades que ya usas son calculadas: `lista.size`, `lista.lastIndex`, `texto.length`.

> [!aviso] `get()` o `=`, no es lo mismo
>
> `val linea = "…$texto"` (sin `get()`) **no** es calculada: se calcula una sola vez, al crear la instancia, y se guarda. Si después cambia `hecha`, `linea` se queda con el valor viejo. Para que se recalcule cada vez, necesitas el `get()`.

> [!consejo] ¿Guardada o calculada?
>
> Si un dato **se puede obtener** a partir de otros, que sea calculado. Guarda solo lo que no se puede deducir. Un rectángulo guarda `ancho` y `alto`; su `area` y su `perimetro` se calculan.

## Valores del tipo: `companion object`

Hasta ahora, cada instancia tenía sus propias propiedades: cada tarea, su texto. A veces un dato pertenece **al tipo entero**, no a cada instancia: el límite de caracteres de una tarea, la tasa de IVA de todos los productos. En Kotlin van dentro de un bloque **`companion object`** ("objeto acompañante") y se leen con el nombre del tipo:

```kotlin title="Companion.kt"
class Producto(val nombre: String, var precio: Int) {
    val precioConIva: Int
        get() = precio * (100 + IVA) / 100

    companion object {
        const val IVA = 16
    }
}

fun main() {
    val pan = Producto("Pan", 25)

    println("IVA: ${Producto.IVA}%")
    println(pan.precioConIva)
}
```

```salida
IVA: 16%
29
```

`Producto.IVA` existe una sola vez, compartido por todos los productos, y no hace falta crear ninguno para leerlo. Dentro de la clase basta con escribir `IVA`. Ya conoces uno: `Int.MAX_VALUE`.

`const val` marca una constante que se conoce al compilar (números, textos, booleanos). Por convención, estas constantes se escriben en **`MAYUSCULAS_CON_GUIONES`**, como `MAX_VALUE`.

> [!resumen] En resumen
>
> Una propiedad con valor por defecto se vuelve opcional en el constructor. Las propiedades del cuerpo de la clase empiezan siempre con el mismo valor. Una propiedad calculada (`val x: Tipo get() = …`) no guarda nada: calcula su valor cada vez que se lee y siempre está al día. Lo que pertenece al tipo entero va en un `companion object` y se lee con `Tipo.NOMBRE`; las constantes simples, con `const val`.

> [!ejercicio] Practica
>
> 1. Crea una `class Rectangulo` con `ancho` y `alto`, y las propiedades calculadas `area`, `perimetro` y `esCuadrado`.
> 2. Crea una `class Persona` con `nombre`, `apellido` y `anioDeNacimiento`, y las calculadas `nombreCompleto` y `edad` (usa 2026 como año actual).
> 3. Añade a `Tarea` un `companion object` con `const val LARGO_MAXIMO = 80` y una propiedad calculada `esDemasiadoLarga`.
> 4. Crea una lista de `Rectangulo` y suma sus áreas con `sumOf { it.area }`.

> [!nota] Esta lección en Swift
>
> [Propiedades](/cursos/swift/objetos/propiedades.html): valores por defecto, propiedades calculadas y `static`.

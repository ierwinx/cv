---
titulo: "struct y class: valor y referencia"
resumen: "La diferencia más importante entre `struct` y `class`: los structs se copian y las clases se comparten. Cómo se declara una clase, qué significa `===` y cuándo elegir cada una."
minutos: 14
orden: 5
---

Hasta ahora has creado todos tus tipos con `struct`. Swift tiene otra forma, **`class`**, que se escribe casi igual pero se comporta de una manera muy distinta en un punto clave: qué pasa cuando **asignas** una instancia a otra variable. Entender esto te ahorrará muchos errores difíciles de encontrar.

## Los structs se copian

```swift title="copia.swift"
struct Tarea {
    var texto: String
    var hecha = false
}

var original = Tarea(texto: "Comprar leche")
var copia = original

copia.hecha = true

print(original.hecha)
print(copia.hecha)
```

```salida
false
true
```

`var copia = original` crea una **copia completa** e independiente. Cambiar una no afecta a la otra. Es exactamente lo que pasa con un `Int`: si haces `var b = a` y luego cambias `b`, `a` sigue igual. Por eso a los structs se les llama **tipos de valor**: lo que se pasa de un sitio a otro es el valor mismo.

`Int`, `Double`, `String`, `Array`, `Dictionary`… todos son structs en Swift. Todos se copian.

## Las clases se comparten

Ahora lo mismo con una clase:

```swift title="referencia.swift"
class Cuenta {
    let titular: String
    var saldo: Int

    init(titular: String, saldo: Int) {
        self.titular = titular
        self.saldo = saldo
    }
}

let deAna = Cuenta(titular: "Ana", saldo: 500)
let compartida = deAna

compartida.saldo -= 200

print(deAna.saldo)
print(compartida.saldo)
print(deAna === compartida)
```

```salida
300
300
true
```

`let compartida = deAna` **no** crea otra cuenta: crea otro nombre para **la misma** cuenta. Las dos variables apuntan al mismo objeto, así que un cambio por un lado se ve por el otro. Por eso a las clases se les llama **tipos de referencia**: lo que se pasa de un sitio a otro es una referencia, una especie de dirección que señala dónde vive el objeto.

Piénsalo así: copiar un struct es **fotocopiar un documento**; copiar una clase es **compartir el enlace** a un documento en la nube. Con la fotocopia, cada uno tiene la suya. Con el enlace, todos editan el mismo.

`===` pregunta "¿son **el mismo** objeto?" (no "¿son iguales?"). Solo existe para clases.

## Lo que cambia al escribir una clase

Tres diferencias prácticas, que viste en el ejemplo:

1. **No hay inicializador automático.** Una clase necesita su propio `init` si alguna propiedad no tiene valor por defecto. Sin él, Swift se queja: `error: class 'Cuenta' has no initializers`.
2. **No hace falta `mutating`.** Los métodos de una clase pueden cambiar sus propiedades `var` sin más.
3. **Una instancia `let` se puede cambiar por dentro.** `deAna` es `let` y aun así su `saldo` cambió. En una clase, `let` fija **a qué objeto** apunta la constante, no el contenido del objeto. (Es lo mismo que pasa con `val` en Kotlin.)

## El error típico: copias que no lo eran (y al revés)

Con structs, un clásico es cambiar una copia creyendo que cambias el original:

```swift title="copia-trampa.swift"
struct Tarea {
    var texto: String
    var hecha = false
}

var tareas = [Tarea(texto: "Comprar leche"), Tarea(texto: "Estudiar Swift")]

var primera = tareas[0]
primera.hecha = true
print(tareas[0].hecha)

tareas[0].hecha = true
print(tareas[0].hecha)
```

```salida
false
true
```

`primera` es una copia: cambiarla no toca el array. Para cambiar el elemento del array, hazlo directamente: `tareas[0].hecha = true`.

Con clases pasa lo contrario: a veces modificas algo que creías tuyo y resulta que estaba compartido con otra parte del programa. Este segundo error es mucho más difícil de encontrar, porque el cambio aparece "por arte de magia" lejos de donde se hizo.

## ¿Cuál elijo?

La recomendación oficial de Apple es clara: **empieza con `struct`**. Usa `class` solo cuando de verdad necesites lo que aporta:

| Usa `struct` cuando… | Usa `class` cuando… |
| --- | --- |
| Representas **datos**: una tarea, un producto, una coordenada, una configuración. | Necesitas **una identidad compartida**: la misma cuenta, vista y modificada desde varios sitios. |
| Quieres que cada copia sea independiente y no haya sorpresas. | Necesitas herencia (lo verás más adelante). |
| Es lo habitual: la gran mayoría de tus tipos. | Lo exige un framework de Apple (ciertas partes de UIKit, por ejemplo). |

En SwiftUI, las pantallas son structs y casi todos tus datos también. Y en el módulo de concurrencia verás otra razón para preferirlos: como cada copia es independiente, dos tareas que trabajan a la vez nunca pueden pisarse un struct.

> [!resumen] En resumen
>
> Los `struct` son **tipos de valor**: al asignarlos o pasarlos a una función se copian, y cada copia es independiente. Las `class` son **tipos de referencia**: al asignarlas se comparte el mismo objeto, y un cambio se ve desde todas las variables que lo señalan. `===` comprueba si dos variables apuntan al mismo objeto. Una clase necesita su propio `init`, no usa `mutating` y se puede cambiar por dentro aunque esté en un `let`. Empieza siempre con `struct`.

> [!ejercicio] Practica
>
> 1. Convierte `Cuenta` en un `struct` (quita el `init` y añade `var` donde haga falta) y repite el ejemplo. ¿Qué imprime ahora? ¿Por qué?
> 2. Escribe una función `func completar(_ tarea: Tarea) -> Tarea` que devuelva una copia completada, sin tocar la original.
> 3. Crea una `class Marcador` con `puntos` y dos variables que apunten al mismo marcador ("el del equipo" y "el del estadio"). Suma puntos por una y lee por la otra.
> 4. Para cada uno de estos, decide `struct` o `class` y justifícalo: un color, una partida de ajedrez en línea, un punto en un mapa, la conexión a una impresora.

> [!nota] Esta lección en Kotlin
>
> [Objetos y referencias](/cursos/kotlin/objetos/valor-y-referencia.html): en Kotlin, todas las clases se comparten.

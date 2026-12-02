---
titulo: "Inicializadores"
resumen: "Escribir tu propio `init` cuando el automático no basta, preparar y validar datos al crear una instancia, inicializadores que pueden fallar con `init?` y que lanzan errores con `throws`."
minutos: 12
orden: 4
---

El inicializador que Swift escribe solo es cómodo, pero copia los valores tal cual. ¿Y si quieres limpiar el texto de una tarea antes de guardarlo? ¿O impedir que se cree una tarea vacía? Para eso escribes tu propio **inicializador**: el código que se ejecuta al crear cada instancia.

## Tu propio `init`

```swift title="init.swift"
struct Tarea {
    var texto: String
    var hecha: Bool

    init(_ texto: String) {
        self.texto = texto.uppercased()
        hecha = false
    }
}

let compra = Tarea("Comprar leche")
print(compra.texto)
```

```salida
COMPRAR LECHE
```

- Se escribe `init`, sin `func` y sin tipo de retorno: siempre "devuelve" la instancia nueva.
- Sus parámetros funcionan como los de cualquier función: aquí, uno sin etiqueta, para escribir simplemente `Tarea("…")`.
- Dentro, tienes que **dar valor a todas las propiedades** que no lo tengan ya. Swift lo comprueba: si se te olvida una, no compila.
- `self.texto = texto` es el patrón de siempre cuando el parámetro se llama igual que la propiedad.

> [!aviso] Al escribir tu `init`, desaparece el automático
>
> Si declaras un `init` dentro del `struct`, Swift deja de crear el inicializador de miembros. `Tarea(texto: "…", hecha: true)` ya no compila:
>
> ```texto
> error: extraneous argument label 'texto:' in call
> ```
>
> Si quieres conservar los dos, hay una forma: declarar tu `init` en una *extensión*, algo que verás en una lección próxima.

## Todas las propiedades, antes de terminar

La regla de Swift es estricta: al terminar un `init`, **todas** las propiedades guardadas tienen valor. Si un camino del código se olvida de alguna, no compila:

```swift title="incompleto.swift" falla
struct Producto {
    let nombre: String
    let precio: Int

    init(nombre: String, precio: Int) {
        self.nombre = nombre
        if precio > 0 {
            self.precio = precio
        }
    }
}
```

```salida
incompleto.swift:10:5: error: return from initializer without initializing all stored properties
```

Si `precio` es 0 o negativo, el producto quedaría sin precio. Swift no lo permite: una instancia nunca está a medias.

## Inicializadores que pueden fallar: `init?`

¿Qué hacer cuando con los datos recibidos **no tiene sentido** crear la instancia? Un `init` con interrogación, `init?`, puede devolver `nil`. Igual que `Int("hola")`, que es justamente un `init?` del tipo `Int`:

```swift title="init-opcional.swift"
import Foundation

struct Tarea {
    var texto: String
    var hecha = false

    init?(_ texto: String) {
        let limpio = texto.trimmingCharacters(in: .whitespaces)
        guard !limpio.isEmpty else {
            return nil
        }
        self.texto = limpio
    }
}

if let tarea = Tarea("   Regar las plantas ") {
    print("Creada: «\(tarea.texto)»")
}

if Tarea("    ") == nil {
    print("No se puede crear una tarea vacía.")
}
```

```salida
Creada: «Regar las plantas»
No se puede crear una tarea vacía.
```

El resultado de `Tarea("…")` es un `Tarea?`, y lo manejas con lo de siempre: `if let`, `guard let`, `??`. `trimmingCharacters(in: .whitespaces)` quita los espacios de los extremos; como viste en "Métodos de cadenas", necesita `import Foundation` al principio del archivo.

## Inicializadores que lanzan errores

Si quieres explicar **por qué** no se pudo crear, el `init` también puede lanzar errores, exactamente como una función:

```swift title="init-throws.swift"
enum ErrorDeProducto: Error {
    case nombreVacio
    case precioNoValido
}

struct Producto {
    let nombre: String
    let precio: Int

    init(nombre: String, precio: Int) throws(ErrorDeProducto) {
        guard !nombre.isEmpty else { throw .nombreVacio }
        guard precio > 0 else { throw .precioNoValido }
        self.nombre = nombre
        self.precio = precio
    }
}

do {
    let cafe = try Producto(nombre: "Café", precio: 45)
    print("\(cafe.nombre): \(cafe.precio)")
    let raro = try Producto(nombre: "Té", precio: -3)
    print(raro.nombre)
} catch {
    print("No se pudo crear: \(error)")
}
```

```salida
Café: 45
No se pudo crear: precioNoValido
```

Así, **es imposible que exista un `Producto` con precio negativo** en tu programa: no hay forma de crearlo. Es la mejor manera de proteger las reglas de un tipo: que los datos incorrectos ni siquiera puedan existir.

| Usa… | Cuando… |
| --- | --- |
| El inicializador automático | Cualquier combinación de valores tiene sentido. |
| `init` | Quieres preparar o transformar los datos. |
| `init?` | Algunos datos no sirven y basta con saber que no se pudo. |
| `init(…) throws` | Algunos datos no sirven y hay que explicar por qué. |

> [!resumen] En resumen
>
> `init(…) { … }` es el código que se ejecuta al crear una instancia; debe dar valor a todas las propiedades. Al escribir uno dentro del `struct`, desaparece el inicializador automático. `init?` puede devolver `nil` si los datos no sirven, y el resultado es un opcional. `init(…) throws` lanza un error que explica el problema. Validar al crear impide que existan instancias con datos incorrectos.

> [!ejercicio] Practica
>
> 1. Crea un `struct Temperatura` con `celsius` y un `init(fahrenheit: Double)` que la convierta: `(f - 32) * 5 / 9`.
> 2. Crea un `struct Correo` con `direccion` y un `init?` que devuelva `nil` si no contiene `"@"`.
> 3. Crea un `struct Edad` con un `init(_ anios: Int) throws` que rechace números negativos o mayores de 130 con dos errores distintos.
> 4. Pide a la persona el nombre y el precio de un producto, créalo con el `init` que lanza errores y muestra un mensaje claro para cada error.

> [!nota] Esta lección en Kotlin
>
> [Constructores](/cursos/kotlin/objetos/inicializadores.html): el constructor principal, `init` y los constructores secundarios.

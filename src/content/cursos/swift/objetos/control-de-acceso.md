---
titulo: "Control de acceso: private"
resumen: "Proteger los datos de un tipo para que solo se cambien a través de sus métodos: `private`, `private(set)`, `fileprivate`, el nivel por defecto `internal` y `public`."
minutos: 11
orden: 12
---

En la lección de métodos, la cuenta bancaria se protegía a sí misma: `retirar` comprobaba que hubiera saldo. Pero quedó un agujero:

```swift
cuenta.saldo = -5000
```

Nada impide que alguien, desde fuera, cambie el saldo directamente y se salte todas las reglas. El **control de acceso** cierra ese agujero: decide **quién puede ver o cambiar** cada parte de un tipo.

## `private`: solo para el propio tipo

Algo marcado como `private` solo se puede usar **dentro de la declaración del tipo** (y de sus extensiones en el mismo archivo). Desde fuera, no existe:

```swift title="privado.swift" falla
struct Cuenta {
    let titular: String
    private var movimientos: [Int] = []
}

let cuenta = Cuenta(titular: "Ana")
print(cuenta.movimientos)
```

```salida
privado.swift:7:14: error: 'movimientos' is inaccessible due to 'private' protection level
```

"`movimientos` es inaccesible por su nivel de protección `private`". Lo mismo vale para métodos: un método `private` es una herramienta interna del tipo, que nadie más puede llamar.

## `private(set)`: leer sí, cambiar no

Con el saldo queremos algo intermedio: que todos puedan **leerlo**, pero que solo la propia cuenta pueda **cambiarlo**. Para eso está `private(set)`:

```swift title="cuenta.swift"
enum ErrorDeCuenta: Error {
    case cantidadNoValida
    case saldoInsuficiente
}

struct Cuenta {
    let titular: String
    private(set) var saldo = 0
    private var movimientos: [Int] = []

    mutating func depositar(_ cantidad: Int) throws(ErrorDeCuenta) {
        guard cantidad > 0 else { throw .cantidadNoValida }
        registrar(cantidad)
    }

    mutating func retirar(_ cantidad: Int) throws(ErrorDeCuenta) {
        guard cantidad > 0 else { throw .cantidadNoValida }
        guard cantidad <= saldo else { throw .saldoInsuficiente }
        registrar(-cantidad)
    }

    var cantidadDeMovimientos: Int {
        movimientos.count
    }

    private mutating func registrar(_ cantidad: Int) {
        saldo += cantidad
        movimientos.append(cantidad)
    }
}

var cuenta = Cuenta(titular: "Ana")

do {
    try cuenta.depositar(500)
    try cuenta.retirar(120)
} catch {
    print("Error: \(error)")
}

print("Saldo: \(cuenta.saldo)")
print("Movimientos: \(cuenta.cantidadDeMovimientos)")
```

```salida
Saldo: 380
Movimientos: 2
```

Ahora `cuenta.saldo` se puede leer, pero si alguien intenta escribir `cuenta.saldo = -5000`:

```texto
error: cannot assign to property: 'saldo' setter is inaccessible
```

El agujero está cerrado. La **única** forma de cambiar el saldo es pasar por `depositar` y `retirar`, que comprueban las reglas, y por `registrar`, que es privado y apunta cada movimiento. Esto tiene un nombre: **encapsulación**. El tipo esconde sus detalles y ofrece una forma segura de usarlo.

> [!nota] ¿Y el inicializador?
>
> Como `saldo` y `movimientos` tienen valor por defecto y son privados para escribir, el inicializador automático ya no los pide: `Cuenta(titular: "Ana")` es la única forma de crear una cuenta, siempre con saldo 0. Justo lo que queremos.

## Un inicializador privado

Un `init` también puede ser `private`. Entonces **solo el propio tipo** puede crear instancias, normalmente desde una función o propiedad `static`:

```swift title="fabrica.swift"
struct Tarea {
    let texto: String

    private init(texto: String) {
        self.texto = texto
    }

    static func ejemplo() -> Tarea {
        Tarea(texto: "Regar las plantas")
    }
}

let tarea = Tarea.ejemplo()
print(tarea.texto)
```

```salida
Regar las plantas
```

Desde fuera, `Tarea(texto: "…")` ya no compila (*"'Tarea' initializer is inaccessible due to 'private' protection level"*): la única puerta es `Tarea.ejemplo()`. A una función así se le llama **función de fábrica**. En Swift la usarás poco, porque para "crear o devolver `nil`" ya tienes `init?` (lección de inicializadores), que hace lo mismo con menos código.

## Todos los niveles

| Nivel | Quién puede usarlo |
| --- | --- |
| `private` | Solo el propio tipo (y sus extensiones en el mismo archivo). |
| `fileprivate` | Cualquier código del mismo archivo. |
| `internal` | Cualquier código del mismo módulo (tu app). **Es el nivel por defecto**: si no escribes nada, es `internal`. |
| `public` | Cualquiera, también otros módulos que usen el tuyo. Para cuando escribes una biblioteca. |

Mientras escribas una app, te bastará con `private`, `private(set)` y el `internal` por defecto. `public` aparecerá cuando crees paquetes reutilizables con Swift Package Manager.

> [!consejo] Empieza cerrado
>
> La regla de oro: marca como `private` todo lo que no necesite verse desde fuera, y abre solo lo necesario. Es más fácil abrir algo después que cerrarlo cuando ya hay código que depende de ello. Y cuanto menos expone un tipo, más libertad tienes para cambiar sus detalles sin romper nada.

> [!resumen] En resumen
>
> `private` esconde una propiedad o un método fuera del tipo. `private(set)` permite leer desde fuera pero solo cambiar desde dentro. `fileprivate` abre al archivo entero; `internal` (por defecto) a todo el módulo; `public`, a otros módulos. Usar métodos para cambiar datos privados se llama encapsulación: garantiza que las reglas del tipo se cumplan siempre.

> [!ejercicio] Practica
>
> 1. Escribe `cuenta.saldo = -5000` al final del ejemplo y lee el error.
> 2. Haz que `Cuenta` guarde también un límite diario de retiro privado (`private let limiteDiario = 3_000`) y rechace los retiros que lo superen.
> 3. Crea un `struct Contador` con `private(set) var valor` y métodos `incrementar()` y `reiniciar()`. Comprueba que desde fuera no se puede poner `valor = 100`.
> 4. Añade a `Cuenta` un método `historial() -> [Int]` que devuelva una copia de los movimientos. ¿Por qué no hay peligro en devolver el array privado?

> [!nota] Esta lección en Kotlin
>
> [Visibilidad: private](/cursos/kotlin/objetos/control-de-acceso.html): `private`, `private set` y las propiedades de respaldo.

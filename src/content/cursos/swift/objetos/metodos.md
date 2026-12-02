---
titulo: "Métodos"
resumen: "Funciones que pertenecen a un tipo: declararlas dentro del `struct`, usar las propiedades desde ellas, `self`, por qué los métodos que cambian algo llevan `mutating` y cómo un tipo protege sus propias reglas."
minutos: 13
orden: 3
---

Un tipo no solo **es** algo (sus propiedades); también **sabe hacer** cosas. Una tarea sabe completarse; una cuenta bancaria sabe recibir un depósito. Las funciones que pertenecen a un tipo se llaman **métodos**, y ya has usado muchos: `lista.append(…)`, `texto.uppercased()`, `numeros.sorted()`.

## Declarar un método

Un método es una función escrita **dentro** del tipo:

```swift title="metodo.swift"
struct Tarea {
    var texto: String
    var hecha = false

    func describir() -> String {
        hecha ? "✅ \(texto)" : "⬜ \(texto)"
    }
}

let compra = Tarea(texto: "Comprar leche")
print(compra.describir())
```

```salida
⬜ Comprar leche
```

Se llama con un punto, sobre una instancia: `compra.describir()`. Dentro del método, las propiedades de esa instancia están disponibles por su nombre: `hecha` y `texto` son las de `compra`. Si lo llamaras sobre otra tarea, serían las de la otra.

> [!nota] ¿Método o propiedad calculada?
>
> `describir()` se parece mucho a la propiedad calculada `linea` de la lección anterior, y las dos son correctas. La costumbre en Swift: si no recibe parámetros, es barato de calcular y se siente como una **característica** del valor ("su línea", "su área"), propiedad calculada. Si **hace** algo, recibe parámetros o cuesta trabajo, método.

## Métodos que cambian la instancia: `mutating`

Ahora, un método que marque la tarea como hecha:

```swift title="sin-mutating.swift" falla
struct Tarea {
    var texto: String
    var hecha = false

    func completar() {
        hecha = true
    }
}
```

```salida
sin-mutating.swift:6:9: error: cannot assign to property: 'self' is immutable
```

En un `struct`, los métodos **no pueden cambiar las propiedades** salvo que lo anuncies. Se hace con la palabra **`mutating`** ("que modifica"):

```swift title="mutating.swift"
struct Tarea {
    var texto: String
    var hecha = false

    mutating func completar() {
        hecha = true
    }

    mutating func renombrar(a texto: String) {
        self.texto = texto
    }
}

var compra = Tarea(texto: "Comprar leche")
compra.completar()
compra.renombrar(a: "Comprar leche y pan")

print(compra)
```

```salida
Tarea(texto: "Comprar leche y pan", hecha: true)
```

¿Por qué tanta ceremonia? Porque así **se ve en la declaración** qué métodos cambian la instancia y cuáles no. Y Swift lo usa para protegerte: un método `mutating` no se puede llamar sobre una instancia `let`.

```swift title="let-mutating.swift" falla
struct Tarea {
    var texto: String
    var hecha = false

    mutating func completar() {
        hecha = true
    }
}

let compra = Tarea(texto: "Comprar leche")
compra.completar()
```

```salida
let-mutating.swift:11:8: error: cannot use mutating member on immutable value: 'compra' is a 'let' constant
```

Es el mismo error que te daba `append` en un array `let`. Ahora sabes por qué: `append` es un método `mutating` del tipo `Array`.

## `self`: la propia instancia

En `renombrar(a texto:)` el parámetro se llama igual que la propiedad: `texto`. Dentro del método, `texto` a secas es el **parámetro**. Para referirte a la **propiedad**, escribe `self.texto`. `self` significa "esta instancia, la que recibe el mensaje".

Solo necesitas `self` cuando hay ese choque de nombres. En el resto de casos, `hecha` y `self.hecha` son lo mismo, y lo habitual es no escribirlo.

## Un tipo que protege sus reglas

La gran ventaja de los métodos: el tipo puede **asegurarse de que sus datos siempre tengan sentido**. Una cuenta bancaria no debería quedar nunca en negativo. En lugar de confiar en que todo el que la use lo compruebe, la cuenta lo hace ella misma:

```swift title="cuenta.swift"
enum ErrorDeCuenta: Error {
    case cantidadNoValida
    case saldoInsuficiente
}

struct Cuenta {
    let titular: String
    var saldo = 0

    mutating func depositar(_ cantidad: Int) throws(ErrorDeCuenta) {
        guard cantidad > 0 else { throw .cantidadNoValida }
        saldo += cantidad
    }

    mutating func retirar(_ cantidad: Int) throws(ErrorDeCuenta) {
        guard cantidad > 0 else { throw .cantidadNoValida }
        guard cantidad <= saldo else { throw .saldoInsuficiente }
        saldo -= cantidad
    }
}

var cuenta = Cuenta(titular: "Ana")

do {
    try cuenta.depositar(500)
    try cuenta.retirar(200)
    try cuenta.retirar(1_000)
} catch {
    print("No se pudo: \(error)")
}

print("Saldo de \(cuenta.titular): \(cuenta.saldo)")
```

```salida
No se pudo: saldoInsuficiente
Saldo de Ana: 300
```

Todo lo que aprendiste en Fundamentos encaja aquí: métodos con parámetros, `guard`, errores tipados. Y la regla "el saldo nunca es negativo" vive en **un solo sitio**: dentro de `Cuenta`.

Pero todavía hay un agujero: nada impide escribir `cuenta.saldo = -5000` desde fuera y saltarse los métodos. Lo cerrarás en la lección de control de acceso.

> [!resumen] En resumen
>
> Un método es una función declarada dentro de un tipo; se llama con `instancia.metodo()` y usa directamente las propiedades de esa instancia. En un `struct`, los métodos que cambian propiedades llevan `mutating`, y no se pueden llamar sobre una instancia `let`. `self` es la propia instancia; se escribe cuando un parámetro se llama igual que una propiedad. Los métodos permiten que un tipo haga cumplir sus propias reglas.

> [!ejercicio] Practica
>
> 1. Crea un `struct Contador` con `valor` y los métodos `incrementar()`, `incrementar(en:)` y `reiniciar()`.
> 2. Añade a `Tarea` un método `mutating func alternar()` que cambie `hecha` de `true` a `false` y viceversa (pista: `toggle()`).
> 3. Crea un `struct Termostato` con `temperatura` y un método `ajustar(a:)` que no permita valores fuera de 16 a 30 grados (que lance un error).
> 4. Añade a `Cuenta` una propiedad calculada `estaVacia` y un método `mutating func retirarTodo() -> Int` que deje el saldo en 0 y devuelva lo que había.

> [!nota] Esta lección en Kotlin
>
> [Métodos](/cursos/kotlin/objetos/metodos.html): en Kotlin no hace falta `mutating`; `this` en lugar de `self`.

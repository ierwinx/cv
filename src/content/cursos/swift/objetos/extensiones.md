---
titulo: "Extensiones"
resumen: "Añadir propiedades calculadas, métodos e inicializadores a cualquier tipo con `extension`, incluso a los de Swift; adoptar protocolos aparte, conservar el inicializador automático y dar implementaciones por defecto a un protocolo."
minutos: 12
orden: 10
---

¿Y si quisieras que **todos** los `Int` supieran decir si son pares, como si `esPar` viniera de serie? No puedes cambiar el código de `Int`: lo escribió Apple. Pero sí puedes **ampliarlo**. Una **extensión** añade cosas nuevas a un tipo que ya existe, sea tuyo o no.

## Ampliar un tipo de Swift

```swift title="extension.swift"
extension Int {
    var esPar: Bool {
        self % 2 == 0
    }

    func veces(_ accion: () -> Void) {
        for _ in 0..<self {
            accion()
        }
    }
}

extension String {
    var capitalizada: String {
        prefix(1).uppercased() + dropFirst()
    }
}

print(10.esPar)
print(7.esPar)
print("hola mundo".capitalizada)

3.veces {
    print("¡Hurra!")
}
```

```salida
true
false
Hola mundo
¡Hurra!
¡Hurra!
¡Hurra!
```

- `extension Int { … }` abre el tipo `Int` para añadirle cosas. Todo lo que pongas dentro se usa exactamente igual que lo que ya traía: `10.esPar`.
- Dentro, `self` es el valor concreto: el `10` o el `7`.
- En `capitalizada`, `prefix(1)` es la primera letra y `dropFirst()` el resto del texto.

Así está escrita gran parte de la biblioteca de Swift: muchas de las funciones que usas sobre arrays y textos se añadieron con extensiones.

## Lo que no se puede añadir

Una extensión puede añadir propiedades **calculadas**, métodos, inicializadores y tipos anidados. Lo que no puede es añadir **propiedades guardadas**: eso cambiaría lo que ocupa cada valor del tipo en memoria.

```swift title="guardada.swift" falla
extension Int {
    var contador = 0
}
```

```salida
guardada.swift:2:9: error: extensions must not contain stored properties
```

## Organizar tus propios tipos

Las extensiones también se usan con **tus** tipos, para ordenar el código por temas: los datos en la declaración principal y cada grupo de funcionalidades en su extensión. Es una costumbre muy de Swift.

Y resuelven algo que quedó pendiente en la lección de inicializadores: si escribes tu propio `init` **en una extensión**, Swift **conserva** el inicializador automático.

```swift title="organizar.swift"
struct Tarea {
    var texto: String
    var hecha = false
}

extension Tarea {
    init(pendiente texto: String) {
        self.init(texto: texto, hecha: false)
    }

    mutating func alternar() {
        hecha.toggle()
    }
}

extension Tarea: CustomStringConvertible {
    var description: String {
        "\(hecha ? "✅" : "⬜") \(texto)"
    }
}

let a = Tarea(texto: "Comprar leche", hecha: true)
var b = Tarea(pendiente: "Estudiar Swift")
b.alternar()

print(a)
print(b)
```

```salida
✅ Comprar leche
✅ Estudiar Swift
```

- `init(pendiente:)` está en una extensión, así que `Tarea(texto:hecha:)` sigue funcionando. Fíjate en que dentro llama al automático con `self.init(…)`.
- `extension Tarea: CustomStringConvertible` **adopta un protocolo aparte**, con su `description`. Así, todo lo de "cómo se imprime una tarea" queda junto y separado del resto.

## Implementaciones por defecto en un protocolo

Una extensión sobre un **protocolo** añade código a todos los tipos que lo adopten, presentes y futuros. Así se dan implementaciones por defecto:

```swift title="por-defecto.swift"
protocol Figura {
    var nombre: String { get }
    var area: Double { get }
}

extension Figura {
    func describir() -> String {
        "\(nombre) de \(area) m²"
    }
}

struct Cuadrado: Figura {
    let lado: Double
    var nombre: String { "Cuadrado" }
    var area: Double { lado * lado }
}

struct Rectangulo: Figura {
    let ancho: Double
    let alto: Double
    var nombre: String { "Rectángulo" }
    var area: Double { ancho * alto }
}

print(Cuadrado(lado: 5).describir())
print(Rectangulo(ancho: 3, alto: 4).describir())
```

```salida
Cuadrado de 25.0 m²
Rectángulo de 12.0 m²
```

`describir()` no es un requisito: es un regalo. Ninguna figura tuvo que escribirlo, y funciona porque usa solo lo que el protocolo garantiza (`nombre` y `area`). En Swift se dice que se programa **orientado a protocolos**: protocolos pequeños con mucha funcionalidad añadida en extensiones.

> [!resumen] En resumen
>
> `extension Tipo { … }` añade propiedades calculadas, métodos e inicializadores a un tipo existente, incluidos los de Swift; no puede añadir propiedades guardadas. Con tus tipos, sirve para organizar el código por temas y para adoptar protocolos aparte (`extension Tipo: Protocolo`). Un `init` escrito en una extensión conserva el inicializador automático. `extension Protocolo { … }` da implementaciones por defecto a todos los tipos que lo adopten.

> [!ejercicio] Practica
>
> 1. Añade a `Double` una propiedad `enPesos` que lo devuelva como texto con el signo: `"$45.5"`.
> 2. Añade a `String` una propiedad `esPalindromo` (pista: compara `lowercased()` con `String(lowercased().reversed())`).
> 3. Añade a `Array` donde los elementos sean `Int` una propiedad `promedio`: `extension Array where Element == Int { … }`.
> 4. Añade a `Figura` una extensión con `func esMasGrande(que otra: any Figura) -> Bool`.

> [!nota] Esta lección en Kotlin
>
> [Funciones de extensión](/cursos/kotlin/objetos/extensiones.html): en Kotlin se amplían los tipos función a función.

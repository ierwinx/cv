---
titulo: "Protocolos"
resumen: "Describir lo que varios tipos tienen en común con un `protocol`: declarar requisitos, adoptarlo en tus tipos, usar el protocolo como tipo con `any` y trabajar con tipos distintos en un mismo array."
minutos: 13
orden: 9
---

Un círculo, un rectángulo y un triángulo son cosas distintas: cada uno se describe con datos diferentes y calcula su área a su manera. Pero tienen algo en común: **todos tienen un área**. Si quieres sumar las áreas de una lista de figuras variadas, necesitas una forma de decir "cualquier cosa que tenga área". Eso es un **protocolo**.

Ya has adoptado varios sin escribirlos tú: `Equatable`, `Hashable`, `CustomStringConvertible`, `CaseIterable`, `Error`. Ahora vas a crear los tuyos.

## Declarar un protocolo

Un protocolo es una **lista de requisitos**: lo que un tipo tiene que tener para poder decir que lo cumple. No dice **cómo**; solo **qué**.

```swift
protocol Figura {
    var nombre: String { get }
    var area: Double { get }
}
```

- `protocol Figura` crea el protocolo. Su nombre va en `UpperCamelCase`, como un tipo, porque se usará como tal.
- `var area: Double { get }` exige una propiedad `area` de tipo `Double` que se pueda **leer** (`get`). No importa si es guardada o calculada.
- Un protocolo también puede exigir métodos; se escriben sin cuerpo: `func dibujar()`.

## Adoptarlo

Un tipo **adopta** el protocolo escribiéndolo tras su nombre, como con `Equatable`, y cumple sus requisitos cada uno a su manera:

```swift title="figuras.swift"
protocol Figura {
    var nombre: String { get }
    var area: Double { get }
}

struct Rectangulo: Figura {
    let ancho: Double
    let alto: Double

    var nombre: String { "Rectángulo" }
    var area: Double { ancho * alto }
}

struct Triangulo: Figura {
    let base: Double
    let altura: Double

    var nombre: String { "Triángulo" }
    var area: Double { base * altura / 2 }
}

let mesa = Rectangulo(ancho: 3, alto: 4)
let vela = Triangulo(base: 6, altura: 3)

print("\(mesa.nombre): \(mesa.area)")
print("\(vela.nombre): \(vela.area)")
```

```salida
Rectángulo: 12.0
Triángulo: 9.0
```

Si a un tipo le falta un requisito, Swift no deja pasar la promesa incumplida:

```swift title="incumple.swift" falla
protocol Figura {
    var nombre: String { get }
    var area: Double { get }
}

struct Circulo: Figura {
    let radio: Double
    var nombre: String { "Círculo" }
}
```

```salida
incumple.swift:6:8: error: type 'Circulo' does not conform to protocol 'Figura'
```

"El tipo `Circulo` no cumple el protocolo `Figura`". Debajo, Swift te dice qué falta (`area`) y Xcode incluso te ofrece añadirlo con un clic.

## El protocolo como tipo: `any`

Aquí está la gracia. Puedes usar el protocolo **como si fuera un tipo**, para decir "cualquier valor que cumpla `Figura`". Se escribe con **`any`** delante:

```swift title="any.swift"
protocol Figura {
    var nombre: String { get }
    var area: Double { get }
}

struct Rectangulo: Figura {
    let ancho: Double
    let alto: Double
    var nombre: String { "Rectángulo" }
    var area: Double { ancho * alto }
}

struct Triangulo: Figura {
    let base: Double
    let altura: Double
    var nombre: String { "Triángulo" }
    var area: Double { base * altura / 2 }
}

struct Cuadrado: Figura {
    let lado: Double
    var nombre: String { "Cuadrado" }
    var area: Double { lado * lado }
}

func describir(_ figura: any Figura) -> String {
    "\(figura.nombre) de \(figura.area) m²"
}

let plano: [any Figura] = [
    Rectangulo(ancho: 3, alto: 4),
    Triangulo(base: 6, altura: 3),
    Cuadrado(lado: 5),
]

for figura in plano {
    print(describir(figura))
}

let total = plano.reduce(0) { $0 + $1.area }
print("Área total: \(total) m²")
```

```salida
Rectángulo de 12.0 m²
Triángulo de 9.0 m²
Cuadrado de 25.0 m²
Área total: 46.0 m²
```

- `[any Figura]` es un array que puede mezclar rectángulos, triángulos y cuadrados: hasta ahora, un array solo admitía elementos de un mismo tipo.
- `describir(_ figura: any Figura)` acepta cualquier figura, incluso tipos que todavía no existen. Si mañana creas `Circulo: Figura`, funcionará sin cambiar `describir`.
- A través de `any Figura` solo puedes usar lo que el protocolo exige (`nombre` y `area`). No puedes leer `figura.lado`, porque no todas las figuras tienen lado.

> [!nota] ¿Y sin `any`?
>
> En código antiguo verás `[Figura]`, sin `any`, y todavía compila. Swift recomienda escribir `any` para que se vea que es "cualquier tipo que cumpla el protocolo", y en algunos casos lo exige. Acostúmbrate a ponerlo. En la lección de genéricos verás su pareja, `some`.

## Para qué sirven

Los protocolos permiten escribir código que trabaja con **capacidades**, no con tipos concretos: "algo que tiene área", "algo que se puede comparar", "algo que se puede guardar". En SwiftUI, por ejemplo, cada pantalla que escribas será un `struct` que adopta el protocolo `View`, cuyo requisito principal es una propiedad `body`. Así, SwiftUI puede mostrar cualquier pantalla tuya sin saber nada de ella.

> [!resumen] En resumen
>
> Un `protocol` declara requisitos (propiedades con `{ get }` o `{ get set }`, métodos sin cuerpo) sin decir cómo se cumplen. Un tipo lo adopta con `: Protocolo` y debe cumplirlos todos, o no compila. `any Protocolo` es un tipo que admite cualquier valor que lo cumpla, lo que permite mezclar tipos distintos en un array o aceptarlos en una función. A través de él solo se ve lo que el protocolo exige.

> [!ejercicio] Practica
>
> 1. Añade `struct Circulo: Figura` (área: `Double.pi * radio * radio`) al plano y comprueba que `describir` funciona sin cambios.
> 2. Añade a `Figura` el requisito `var perimetro: Double { get }` y lee los errores que aparecen; luego cúmplelo en cada tipo.
> 3. Crea un protocolo `Sonoro` con un método `func sonido() -> String`, y tres structs (`Perro`, `Gato`, `Pato`) que lo adopten. Recórrelos en un `[any Sonoro]`.
> 4. Escribe una función que reciba `[any Figura]` y devuelva el nombre de la figura más grande.

> [!nota] Esta lección en Kotlin
>
> [Interfaces](/cursos/kotlin/objetos/protocolos-e-interfaces.html): la misma idea en Kotlin, que además permite implementaciones por defecto.

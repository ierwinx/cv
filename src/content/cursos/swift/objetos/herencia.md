---
titulo: "Herencia de clases"
resumen: "Crear una clase a partir de otra con herencia: la subclase recibe todo, añade lo suyo y cambia comportamientos con `override` y `super`. Comprobar tipos con `is` y `as?`, cerrar una clase con `final` y cuándo es mejor un protocolo."
minutos: 13
orden: 11
---

En la lección de valor y referencia viste que las clases tienen una capacidad que los structs no tienen: la **herencia**. Una clase puede crearse **a partir de otra**: recibe todas sus propiedades y métodos, añade lo suyo y cambia lo que necesite. Es una herramienta clásica de la programación orientada a objetos; vas a ver cómo funciona y, sobre todo, cuándo usarla.

## Una clase a partir de otra

```swift title="herencia.swift"
class Empleado {
    let nombre: String
    let salarioBase: Int

    init(nombre: String, salarioBase: Int) {
        self.nombre = nombre
        self.salarioBase = salarioBase
    }

    func salario() -> Int {
        salarioBase
    }

    func describir() -> String {
        "\(nombre): $\(salario())"
    }
}

class Gerente: Empleado {
    let bono: Int

    init(nombre: String, salarioBase: Int, bono: Int) {
        self.bono = bono
        super.init(nombre: nombre, salarioBase: salarioBase)
    }

    override func salario() -> Int {
        super.salario() + bono
    }
}

let ana = Empleado(nombre: "Ana", salarioBase: 20_000)
let luis = Gerente(nombre: "Luis", salarioBase: 30_000, bono: 8_000)

print(ana.describir())
print(luis.describir())
print(luis.nombre)
```

```salida
Ana: $20000
Luis: $38000
Luis
```

- `class Gerente: Empleado` declara que `Gerente` **hereda** de `Empleado`. `Empleado` es la **superclase** (o clase base) y `Gerente`, la **subclase**. Se lee "un gerente **es un** empleado".
- `Gerente` recibe todo lo de `Empleado` sin escribirlo: `nombre`, `salarioBase`, `describir()`… Por eso `luis.nombre` funciona.
- Añade lo suyo: la propiedad `bono`.
- Cambia un comportamiento: `override func salario()` **sobrescribe** el método heredado. `override` es obligatorio; sin él, Swift da un error (`overriding declaration requires an 'override' keyword`) para que nunca sobrescribas algo por accidente.
- `super.salario()` llama a la versión **de la superclase**: el gerente cobra lo que cobraría como empleado, más el bono.

## El inicializador de la subclase

Fíjate en el orden dentro del `init` de `Gerente`:

1. Primero, da valor a **sus propias** propiedades: `self.bono = bono`.
2. Después, llama al `init` de la superclase con `super.init(…)`, que se encarga de las propiedades heredadas.

Swift exige ese orden para garantizar que, cuando la superclase empiece a trabajar, el objeto ya esté completo.

## Una subclase vale donde vale la superclase

Como un gerente **es un** empleado, puede ir en cualquier sitio donde se espera un `Empleado`:

```swift title="polimorfismo.swift"
class Empleado {
    let nombre: String
    let salarioBase: Int

    init(nombre: String, salarioBase: Int) {
        self.nombre = nombre
        self.salarioBase = salarioBase
    }

    func salario() -> Int { salarioBase }
}

class Gerente: Empleado {
    let bono: Int

    init(nombre: String, salarioBase: Int, bono: Int) {
        self.bono = bono
        super.init(nombre: nombre, salarioBase: salarioBase)
    }

    override func salario() -> Int { super.salario() + bono }
}

let equipo: [Empleado] = [
    Empleado(nombre: "Ana", salarioBase: 20_000),
    Gerente(nombre: "Luis", salarioBase: 30_000, bono: 8_000),
    Empleado(nombre: "Sofía", salarioBase: 22_000),
]

let nomina = equipo.reduce(0) { $0 + $1.salario() }
print("Nómina: $\(nomina)")

for empleado in equipo {
    if let gerente = empleado as? Gerente {
        print("\(gerente.nombre) es gerente, con bono de \(gerente.bono)")
    }
}

print(equipo[1] is Gerente)
```

```salida
Nómina: $80000
Luis es gerente, con bono de 8000
true
```

- El array es `[Empleado]`, pero al pedir `salario()` a Luis se usa **su** versión, la de `Gerente`. A esto se le llama **polimorfismo**: el mismo mensaje, cada objeto responde a su manera.
- `is` pregunta si un valor es de cierto tipo.
- `as?` intenta tratarlo como ese tipo: da un opcional, el gerente o `nil`. Con `if let` accedes a lo que solo tiene el gerente, como `bono`.

## `final`: aquí se acaba

Si una clase no está pensada para que nadie herede de ella, márcala con `final`:

```swift title="final.swift" falla
final class Cuenta {}

class CuentaPremium: Cuenta {}
```

```salida
final.swift:3:7: error: inheritance from a final class 'Cuenta'
```

Es buena costumbre marcar como `final` las clases que no diseñaste para heredar: deja clara la intención y Swift puede optimizar mejor el código. También puedes marcar con `final` un método concreto para que ninguna subclase lo sobrescriba.

## ¿Herencia o protocolo?

La herencia parece muy potente, pero tiene límites importantes:

- Solo existe para **clases**, no para structs ni enums.
- Una clase solo puede heredar de **una** superclase. En cambio, un tipo puede adoptar **muchos** protocolos.
- Las jerarquías largas (`Animal` → `Mamifero` → `Perro` → `PerroDeCaza`…) se vuelven rígidas: un cambio arriba afecta a todo lo de abajo.

Por eso en Swift la recomendación es **empezar por protocolos y structs**, y usar herencia cuando de verdad tengas una relación "es un" entre clases, o cuando un framework te lo pida (en UIKit, por ejemplo, tus pantallas heredan de `UIViewController`). En SwiftUI no la necesitarás casi nunca.

> [!resumen] En resumen
>
> `class Sub: Super` hace que la subclase herede todo lo de la superclase. `override` sobrescribe un método o propiedad heredada (es obligatorio), y `super` llama a la versión de la superclase. El `init` de la subclase da valor a sus propiedades y luego llama a `super.init(…)`. Una subclase sirve donde se espera la superclase, y cada objeto usa su propia versión de los métodos (polimorfismo). `is` comprueba el tipo y `as?` lo convierte con un opcional. `final` impide heredar. Prefiere protocolos y structs; usa herencia solo cuando encaje de verdad.

> [!ejercicio] Practica
>
> 1. Crea una clase `Becario: Empleado` cuyo salario sea la mitad del salario base, y añádelo al equipo.
> 2. Añade a `Empleado` un método `presentarse()` y sobrescríbelo en `Gerente` usando `super.presentarse()` más una frase.
> 3. Cuenta cuántos gerentes hay en el equipo con `filter` e `is`.
> 4. Rehaz el ejemplo de figuras de la lección de protocolos con una clase `Figura` y subclases. Compara: ¿qué versión te parece más clara?

> [!nota] Esta lección en Kotlin
>
> [Herencia: open y override](/cursos/kotlin/objetos/herencia.html): en Kotlin las clases son finales salvo que las marques con `open`.

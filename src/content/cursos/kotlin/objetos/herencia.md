---
titulo: "Herencia: open y override"
resumen: "Crear una clase a partir de otra con herencia: por qué hay que abrirla con `open`, cómo la subclase añade lo suyo y cambia comportamientos con `override` y `super`, comprobar tipos con `is` y `as?`, las clases abstractas y cuándo es mejor una interfaz."
minutos: 13
orden: 11
---

Las clases tienen una capacidad que todavía no has usado: la **herencia**. Una clase puede crearse **a partir de otra**: recibe todas sus propiedades y métodos, añade lo suyo y cambia lo que necesite. Es una herramienta clásica de la programación orientada a objetos; vas a ver cómo funciona en Kotlin y, sobre todo, cuándo usarla.

## Las clases están cerradas: `open`

Antes de nada, una sorpresa: en Kotlin, **no se puede heredar de una clase normal**.

```kotlin title="Cerrada.kt" falla
class Empleado(val nombre: String)

class Gerente(nombre: String) : Empleado(nombre)
```

```salida
Cerrada.kt:3:33: error: this type is final, so it cannot be extended.
```

Las clases de Kotlin son **finales** por defecto: nadie puede heredar de ellas salvo que lo permitas expresamente con **`open`** ("abierta"). Lo mismo pasa con cada método: para que una subclase pueda cambiarlo, tiene que ser `open`. Es una decisión de diseño: la herencia debe ser algo que planeas, no algo que pasa por accidente.

## Una clase a partir de otra

```kotlin title="Herencia.kt"
open class Empleado(val nombre: String, val salarioBase: Int) {
    open fun salario(): Int = salarioBase

    fun describir() = "$nombre: $${salario()}"
}

class Gerente(nombre: String, salarioBase: Int, val bono: Int) : Empleado(nombre, salarioBase) {
    override fun salario(): Int = super.salario() + bono
}

fun main() {
    val ana = Empleado("Ana", 20_000)
    val luis = Gerente("Luis", 30_000, 8_000)

    println(ana.describir())
    println(luis.describir())
    println(luis.nombre)
}
```

```salida
Ana: $20000
Luis: $38000
Luis
```

- `open class Empleado` permite heredar de ella; `open fun salario()` permite cambiar ese método.
- `class Gerente(…) : Empleado(nombre, salarioBase)` declara que `Gerente` **hereda** de `Empleado`. `Empleado` es la **superclase** (o clase base) y `Gerente`, la **subclase**. Se lee "un gerente **es un** empleado".
- Los paréntesis tras `Empleado` son la llamada a su constructor: el gerente recibe `nombre` y `salarioBase` como **parámetros** (sin `val`, porque las propiedades ya las crea `Empleado`) y se los pasa a la superclase. Solo `bono` es una propiedad nueva.
- `Gerente` recibe todo lo de `Empleado` sin escribirlo: `nombre`, `describir()`… Por eso `luis.nombre` funciona.
- `override fun salario()` **sobrescribe** el método heredado, igual que hacías con las interfaces. Sin `override`, no compila.
- `super.salario()` llama a la versión **de la superclase**: el gerente cobra lo que cobraría como empleado, más el bono.

`describir()` no es `open`, así que ninguna subclase puede cambiarlo. Pero fíjate en que, para Luis, usa **su** `salario()`: el del gerente.

## Una subclase vale donde vale la superclase

Como un gerente **es un** empleado, puede ir en cualquier sitio donde se espera un `Empleado`:

```kotlin title="Polimorfismo.kt"
open class Empleado(val nombre: String, val salarioBase: Int) {
    open fun salario(): Int = salarioBase
}

class Gerente(nombre: String, salarioBase: Int, val bono: Int) : Empleado(nombre, salarioBase) {
    override fun salario(): Int = super.salario() + bono
}

fun main() {
    val equipo = listOf(
        Empleado("Ana", 20_000),
        Gerente("Luis", 30_000, 8_000),
        Empleado("Sofía", 22_000),
    )

    println("Nómina: $${equipo.sumOf { it.salario() }}")

    for (empleado in equipo) {
        if (empleado is Gerente) {
            println("${empleado.nombre} es gerente, con bono de ${empleado.bono}")
        }
    }

    val segundo = equipo[1] as? Gerente
    println(segundo?.bono)
}
```

```salida
Nómina: $80000
Luis es gerente, con bono de 8000
8000
```

- La lista es una `List<Empleado>` (Kotlin lo deduce), pero al pedir `salario()` a Luis se usa **su** versión. A esto se le llama **polimorfismo**: el mismo mensaje, cada objeto responde a su manera.
- `is` pregunta si un objeto es de cierto tipo, y con el *smart cast* de siempre, dentro del `if` puedes usar `empleado.bono`.
- `as?` intenta tratarlo como ese tipo: da el gerente o `null`. (Existe `as` sin interrogación, que lanza una excepción si no lo es: evítalo.)

## Clases abstractas

A veces la superclase no tiene sentido por sí misma: nadie es "una figura" a secas. Una clase **`abstract`** no se puede instanciar y puede dejar métodos sin cuerpo para que cada subclase los escriba. Es abierta sin necesidad de `open`:

```kotlin title="Abstracta.kt"
abstract class Figura(val nombre: String) {
    abstract fun area(): Double

    fun describir() = "$nombre de ${area()} m²"
}

class Cuadrado(val lado: Double) : Figura("Cuadrado") {
    override fun area() = lado * lado
}

fun main() {
    println(Cuadrado(5.0).describir())
}
```

```salida
Cuadrado de 25.0 m²
```

Se parece mucho a una interfaz con implementación por defecto. La diferencia: una clase abstracta puede tener **constructor y propiedades con valor** (aquí, `nombre`), pero una clase solo puede heredar de **una**, mientras que puede implementar **muchas** interfaces.

## ¿Herencia o interfaz?

La herencia parece muy potente, pero tiene límites importantes:

- Una clase solo puede heredar de **una** superclase. En cambio, puede implementar **muchas** interfaces.
- Las jerarquías largas (`Animal` → `Mamifero` → `Perro` → `PerroDeCaza`…) se vuelven rígidas: un cambio arriba afecta a todo lo de abajo.
- Las `data class` no pueden ser `open`.

Por eso la recomendación en Kotlin es **empezar por interfaces** (y `sealed interface` para familias cerradas), y usar herencia cuando de verdad haya una relación "es un" entre clases, o cuando un framework te lo pida. En Android, por ejemplo, la `MainActivity` de "Tu primera app" empieza con `class MainActivity : ComponentActivity()`: hereda de `ComponentActivity`, y tus `ViewModel` heredarán de `ViewModel`.

> [!resumen] En resumen
>
> Las clases y métodos de Kotlin son finales salvo que los marques con `open`. `class Sub(…) : Super(…)` hereda y llama al constructor de la superclase. `override` sobrescribe (obligatorio) y `super` llama a la versión de la superclase. Una subclase sirve donde se espera la superclase, y cada objeto usa su versión de los métodos (polimorfismo). `is` comprueba el tipo con *smart cast* y `as?` lo convierte o da `null`. Una clase `abstract` no se instancia y deja métodos `abstract` para las subclases. Prefiere interfaces; usa herencia solo cuando encaje de verdad.

> [!ejercicio] Practica
>
> 1. Crea una clase `Becario` que herede de `Empleado` y cuyo salario sea la mitad del salario base, y añádelo al equipo.
> 2. Añade a `Empleado` un método `open fun presentarse()` y sobrescríbelo en `Gerente` usando `super.presentarse()` más una frase.
> 3. Cuenta cuántos gerentes hay en el equipo con `count { it is Gerente }` o con `filterIsInstance<Gerente>()`.
> 4. Añade a la `Figura` abstracta un `Rectangulo` y un `Triangulo`, y compara esta versión con la de la lección de interfaces. ¿Cuál te parece más clara?

> [!nota] Esta lección en Swift
>
> [Herencia de clases](/cursos/swift/objetos/herencia.html): en Swift las clases son abiertas salvo que las marques con `final`.

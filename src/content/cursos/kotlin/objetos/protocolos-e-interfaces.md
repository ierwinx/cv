---
titulo: "Interfaces"
resumen: "Describir lo que varias clases tienen en común con una `interface`: declarar lo que exige, implementarla con `override`, dar implementaciones por defecto, usarla como tipo y trabajar con tipos distintos en una misma lista."
minutos: 13
orden: 9
---

Un círculo, un rectángulo y un triángulo son cosas distintas: cada uno se describe con datos diferentes y calcula su área a su manera. Pero tienen algo en común: **todos tienen un área**. Si quieres sumar las áreas de una lista de figuras variadas, necesitas una forma de decir "cualquier cosa que tenga área". Eso es una **interfaz**.

En la lección anterior ya usaste una, `sealed interface`, para reunir una familia de tipos. Ahora vas a ver lo que son por sí mismas.

## Declarar una interfaz

Una interfaz es una **lista de lo que exige**: lo que una clase tiene que tener para poder decir que la implementa. No dice **cómo**; solo **qué**.

```kotlin
interface Figura {
    val nombre: String
    val area: Double
}
```

- `interface Figura` crea la interfaz. Su nombre va en `UpperCamelCase`, como una clase, porque se usará como un tipo.
- `val area: Double` exige una propiedad `area` de tipo `Double` que se pueda leer. Sin valor: eso lo pondrá cada clase.
- Una interfaz también puede exigir métodos; se escriben sin cuerpo: `fun dibujar()`.

## Implementarla

Una clase **implementa** la interfaz escribiéndola tras dos puntos, y cumple lo que exige cada una a su manera. Cada propiedad o método que viene de la interfaz se marca con **`override`** ("sobrescribir"):

```kotlin title="Figuras.kt"
interface Figura {
    val nombre: String
    val area: Double
}

class Rectangulo(val ancho: Double, val alto: Double) : Figura {
    override val nombre = "Rectángulo"
    override val area: Double
        get() = ancho * alto
}

class Triangulo(val base: Double, val altura: Double) : Figura {
    override val nombre = "Triángulo"
    override val area: Double
        get() = base * altura / 2
}

fun main() {
    val mesa = Rectangulo(3.0, 4.0)
    val vela = Triangulo(6.0, 3.0)

    println("${mesa.nombre}: ${mesa.area}")
    println("${vela.nombre}: ${vela.area}")
}
```

```salida
Rectángulo: 12.0
Triángulo: 9.0
```

`override` es obligatorio: deja claro que esa propiedad existe **porque la pide** la interfaz. Si lo olvidas, Kotlin te lo recuerda (*"'area' hides member of supertype 'Figura' and needs an 'override' modifier"*). Y si a una clase le falta algo, no compila:

```kotlin title="Incumple.kt" falla
interface Figura {
    val nombre: String
    val area: Double
}

class Circulo(val radio: Double) : Figura {
    override val nombre = "Círculo"
}
```

```salida
Incumple.kt:6:1: error: class 'Circulo' is not abstract and does not implement abstract member:
```

"La clase `Circulo` no implementa un miembro abstracto", y en la línea siguiente del mensaje, cuál: `val area: Double`. IntelliJ te ofrece añadirlo con <kbd>Alt</kbd> + <kbd>Intro</kbd> → **Implement members**.

## Implementaciones por defecto

Una interfaz puede traer **código ya hecho** para algunos métodos o propiedades. Las clases que la implementan lo reciben gratis, y pueden sobrescribirlo si quieren:

```kotlin
interface Figura {
    val nombre: String
    val area: Double

    fun describir() = "$nombre de $area m²"
}
```

`describir()` usa `nombre` y `area` sin saber cómo los calcula cada figura. Basta con que existan, y la interfaz garantiza que existen.

## La interfaz como tipo

Aquí está la gracia. Puedes usar la interfaz **como un tipo**, para decir "cualquier objeto que implemente `Figura`":

```kotlin title="ComoTipo.kt"
interface Figura {
    val nombre: String
    val area: Double

    fun describir() = "$nombre de $area m²"
}

class Rectangulo(val ancho: Double, val alto: Double) : Figura {
    override val nombre = "Rectángulo"
    override val area get() = ancho * alto
}

class Triangulo(val base: Double, val altura: Double) : Figura {
    override val nombre = "Triángulo"
    override val area get() = base * altura / 2
}

class Cuadrado(val lado: Double) : Figura {
    override val nombre = "Cuadrado"
    override val area get() = lado * lado
}

fun main() {
    val plano: List<Figura> = listOf(
        Rectangulo(3.0, 4.0),
        Triangulo(6.0, 3.0),
        Cuadrado(5.0),
    )

    for (figura in plano) {
        println(figura.describir())
    }

    println("Área total: ${plano.sumOf { it.area }} m²")
}
```

```salida
Rectángulo de 12.0 m²
Triángulo de 9.0 m²
Cuadrado de 25.0 m²
Área total: 46.0 m²
```

- `List<Figura>` puede mezclar rectángulos, triángulos y cuadrados: hasta ahora, una lista solo admitía elementos de un mismo tipo.
- Cualquier función que reciba una `Figura` funcionará con figuras que todavía no existen. Si mañana creas `Circulo : Figura`, todo seguirá funcionando sin cambios.
- A través del tipo `Figura` solo puedes usar lo que la interfaz declara (`nombre`, `area`, `describir()`). No puedes leer `figura.lado`, porque no todas las figuras tienen lado.
- Fíjate en `override val area get() = …`: cuando Kotlin puede deducir el tipo a partir de la interfaz, la propiedad calculada cabe en una línea.

> [!nota] Diferencia con Swift
>
> En Swift esto se llama **protocolo**, se usa como tipo escribiendo `any Figura` y no hace falta `override`. Las implementaciones por defecto también existen, pero se escriben aparte, en una *extensión*, que verás en la próxima lección.

## Para qué sirven

Las interfaces permiten escribir código que trabaja con **capacidades**, no con clases concretas: "algo que tiene área", "algo que se puede comparar", "algo que se puede guardar". Ya conoces una de la biblioteca: `Comparable`, la que permite comparar con `<` y ordenar con `sorted()`. En Android las usarás a todas horas: por ejemplo, para describir de dónde salen los datos de tu app sin atarte a si vienen de internet o de una base de datos local.

> [!resumen] En resumen
>
> Una `interface` declara lo que exige (propiedades sin valor, métodos sin cuerpo) y puede traer implementaciones por defecto. Una clase la implementa con `: Interfaz` y marca con `override` lo que viene de ella; si le falta algo, no compila. La interfaz se usa como tipo, lo que permite mezclar clases distintas en una lista o aceptarlas en una función. A través de ella solo se ve lo que declara.

> [!ejercicio] Practica
>
> 1. Añade `class Circulo(val radio: Double) : Figura` (área: `Math.PI * radio * radio`) al plano y comprueba que todo funciona sin cambios.
> 2. Añade a `Figura` la propiedad `val perimetro: Double` y lee los errores que aparecen; luego impleméntala en cada clase.
> 3. Crea una interfaz `Sonoro` con `fun sonido(): String` y tres clases (`Perro`, `Gato`, `Pato`) que la implementen. Recórrelas en una `List<Sonoro>`.
> 4. Sobrescribe `describir()` en `Cuadrado` para que diga también la medida del lado.

> [!nota] Esta lección en Swift
>
> [Protocolos](/cursos/swift/objetos/protocolos-e-interfaces.html): la misma idea en Swift, con `protocol` y `any`.

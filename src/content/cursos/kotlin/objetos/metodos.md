---
titulo: "Métodos"
resumen: "Funciones que pertenecen a un tipo: declararlas dentro de la clase, usar las propiedades desde ellas, `this` y cómo un tipo protege sus propias reglas."
minutos: 12
orden: 3
---

Un tipo no solo **es** algo (sus propiedades); también **sabe hacer** cosas. Una tarea sabe completarse; una cuenta bancaria sabe recibir un depósito. Las funciones que pertenecen a un tipo se llaman **métodos** (o *funciones miembro*), y ya has usado muchos: `lista.add(…)`, `texto.uppercase()`, `numeros.sorted()`.

## Declarar un método

Un método es una función escrita **dentro** de las llaves de la clase:

```kotlin title="Metodo.kt"
class Tarea(var texto: String, var hecha: Boolean = false) {
    fun describir(): String {
        return if (hecha) "✅ $texto" else "⬜ $texto"
    }
}

fun main() {
    val compra = Tarea("Comprar leche")
    println(compra.describir())
}
```

```salida
⬜ Comprar leche
```

Se llama con un punto, sobre una instancia: `compra.describir()`. Dentro del método, las propiedades de esa instancia están disponibles por su nombre: `hecha` y `texto` son las de `compra`. Si lo llamaras sobre otra tarea, serían las de la otra.

> [!nota] ¿Método o propiedad calculada?
>
> `describir()` se parece mucho a la propiedad calculada `linea` de la lección anterior, y las dos son correctas. La costumbre en Kotlin: si no recibe parámetros, es barato de calcular y se siente como una **característica** del objeto ("su línea", "su área"), propiedad calculada. Si **hace** algo, recibe parámetros o cuesta trabajo, método.

## Métodos que cambian el objeto

```kotlin title="Cambiar.kt"
class Tarea(var texto: String, var hecha: Boolean = false) {
    fun completar() {
        hecha = true
    }

    fun renombrar(texto: String) {
        this.texto = texto
    }
}

fun main() {
    val compra = Tarea("Comprar leche")
    compra.completar()
    compra.renombrar("Comprar leche y pan")

    println("${compra.texto}: ${compra.hecha}")
}
```

```salida
Comprar leche y pan: true
```

Un método puede cambiar cualquier propiedad `var` de su objeto, sin palabras especiales. Y se puede llamar aunque la instancia esté guardada en un `val`, por lo mismo que viste en la primera lección: `val` fija **qué** tarea es, no su contenido.

> [!nota] Diferencia con Swift
>
> En un `struct` de Swift, un método que cambia propiedades tiene que marcarse con `mutating`, y no se puede llamar sobre una instancia `let`. En Kotlin no existe esa marca: lo único que impide cambiar una propiedad es declararla `val`.

## `this`: el propio objeto

En `renombrar(texto: String)` el parámetro se llama igual que la propiedad: `texto`. Dentro del método, `texto` a secas es el **parámetro**. Para referirte a la **propiedad**, escribe `this.texto`. `this` significa "este objeto, el que recibe la llamada".

Solo necesitas `this` cuando hay ese choque de nombres. En el resto de casos, `hecha` y `this.hecha` son lo mismo, y lo habitual es no escribirlo.

## Un tipo que protege sus reglas

La gran ventaja de los métodos: el tipo puede **asegurarse de que sus datos siempre tengan sentido**. Una cuenta bancaria no debería quedar nunca en negativo. En lugar de confiar en que todo el que la use lo compruebe, la cuenta lo hace ella misma:

```kotlin title="Cuenta.kt"
class Cuenta(val titular: String) {
    var saldo = 0

    fun depositar(cantidad: Int) {
        require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
        saldo += cantidad
    }

    fun retirar(cantidad: Int) {
        require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
        check(cantidad <= saldo) { "Saldo insuficiente." }
        saldo -= cantidad
    }
}

fun main() {
    val cuenta = Cuenta("Ana")

    try {
        cuenta.depositar(500)
        cuenta.retirar(200)
        cuenta.retirar(1_000)
    } catch (e: IllegalStateException) {
        println("No se pudo: ${e.message}")
    }

    println("Saldo de ${cuenta.titular}: ${cuenta.saldo}")
}
```

```salida
No se pudo: Saldo insuficiente.
Saldo de Ana: 300
```

Todo lo que aprendiste en Fundamentos encaja aquí: métodos con parámetros, `require`, `check`, `try`/`catch`. Y la regla "el saldo nunca es negativo" vive en **un solo sitio**: dentro de `Cuenta`.

Pero todavía hay un agujero: nada impide escribir `cuenta.saldo = -5000` desde fuera y saltarse los métodos. Lo cerrarás en la lección de visibilidad.

> [!resumen] En resumen
>
> Un método es una función declarada dentro de una clase; se llama con `objeto.metodo()` y usa directamente las propiedades de ese objeto. Puede cambiar las propiedades `var` sin marcas especiales. `this` es el propio objeto; se escribe cuando un parámetro se llama igual que una propiedad. Los métodos permiten que un tipo haga cumplir sus propias reglas.

> [!ejercicio] Practica
>
> 1. Crea una `class Contador` con `valor` y los métodos `incrementar(cantidad: Int = 1)` y `reiniciar()`.
> 2. Añade a `Tarea` un método `alternar()` que cambie `hecha` de `true` a `false` y viceversa (pista: `hecha = !hecha`).
> 3. Crea una `class Termostato` con `temperatura` y un método `ajustar(grados: Int)` que no permita valores fuera de 16 a 30 (con `require`).
> 4. Añade a `Cuenta` una propiedad calculada `estaVacia` y un método `retirarTodo(): Int` que deje el saldo en 0 y devuelva lo que había.

> [!nota] Esta lección en Swift
>
> [Métodos](/cursos/swift/objetos/metodos.html): en Swift, los métodos que cambian un `struct` llevan `mutating`; `self` en lugar de `this`.

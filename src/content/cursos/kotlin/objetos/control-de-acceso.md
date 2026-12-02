---
titulo: "Visibilidad: private"
resumen: "Proteger los datos de una clase para que solo se cambien a través de sus métodos: `private`, `private set`, exponer listas de solo lectura con una propiedad de respaldo, `internal`, `protected` y `public`."
minutos: 12
orden: 12
---

En la lección de métodos, la cuenta bancaria se protegía a sí misma: `retirar` comprobaba que hubiera saldo. Pero quedó un agujero:

```kotlin
cuenta.saldo = -5000
```

Nada impide que alguien, desde fuera, cambie el saldo directamente y se salte todas las reglas. Los **modificadores de visibilidad** cierran ese agujero: deciden **quién puede ver o cambiar** cada parte de una clase.

## `private`: solo para la propia clase

Algo marcado como `private` solo se puede usar **dentro de la clase**. Desde fuera, no existe:

```kotlin title="Privado.kt" falla
class Cuenta(val titular: String) {
    private val movimientos = mutableListOf<Int>()
}

fun main() {
    val cuenta = Cuenta("Ana")
    println(cuenta.movimientos)
}
```

```salida
Privado.kt:7:20: error: cannot access 'val movimientos: MutableList<Int>': it is private in 'Cuenta'.
```

"No se puede acceder a `movimientos`: es privado en `Cuenta`". Lo mismo vale para métodos: un método `private` es una herramienta interna de la clase, que nadie más puede llamar. (Ya lo usaste fuera de una clase, con `private fun`: entonces significa "solo en este archivo".)

## `private set`: leer sí, cambiar no

Con el saldo queremos algo intermedio: que todos puedan **leerlo**, pero que solo la propia cuenta pueda **cambiarlo**. Se consigue poniendo `private set` en la línea siguiente a la propiedad:

```kotlin title="Cuenta.kt"
class Cuenta(val titular: String) {
    var saldo = 0
        private set

    private val movimientos = mutableListOf<Int>()

    val cantidadDeMovimientos: Int
        get() = movimientos.size

    fun depositar(cantidad: Int) {
        require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
        registrar(cantidad)
    }

    fun retirar(cantidad: Int) {
        require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
        check(cantidad <= saldo) { "Saldo insuficiente." }
        registrar(-cantidad)
    }

    private fun registrar(cantidad: Int) {
        saldo += cantidad
        movimientos.add(cantidad)
    }
}

fun main() {
    val cuenta = Cuenta("Ana")
    cuenta.depositar(500)
    cuenta.retirar(120)

    println("Saldo: ${cuenta.saldo}")
    println("Movimientos: ${cuenta.cantidadDeMovimientos}")
}
```

```salida
Saldo: 380
Movimientos: 2
```

Ahora `cuenta.saldo` se puede leer, pero si alguien intenta escribir `cuenta.saldo = -5000`:

```texto
error: cannot access 'saldo': it is private in 'Cuenta'.
```

El agujero está cerrado. La **única** forma de cambiar el saldo es pasar por `depositar` y `retirar`, que comprueban las reglas, y por `registrar`, que es privado y apunta cada movimiento. Esto tiene un nombre: **encapsulación**. La clase esconde sus detalles y ofrece una forma segura de usarla.

## Listas de solo lectura: la propiedad de respaldo

¿Y si quieres que desde fuera se pueda **ver** la lista de movimientos, pero no modificarla? `private set` no basta: si la propiedad pública es una `MutableList`, cualquiera podría hacer `cuenta.movimientos.add(1_000_000)`, porque no cambia la propiedad, sino el contenido de la lista (es una referencia, ¿recuerdas?).

La solución idiomática es tener **dos** propiedades: una privada y mutable, y otra pública de solo lectura que la muestra como `List`:

```kotlin title="Respaldo.kt"
class Cuenta(val titular: String) {
    private val _movimientos = mutableListOf<Int>()
    val movimientos: List<Int>
        get() = _movimientos

    fun depositar(cantidad: Int) {
        require(cantidad > 0) { "La cantidad debe ser mayor que cero." }
        _movimientos.add(cantidad)
    }
}

fun main() {
    val cuenta = Cuenta("Ana")
    cuenta.depositar(500)
    cuenta.depositar(80)

    println(cuenta.movimientos)
}
```

```salida
[500, 80]
```

- `_movimientos` (con guion bajo, por convención) es la **propiedad de respaldo**: privada y mutable. Solo la clase la cambia.
- `movimientos` es pública y de tipo `List<Int>`, que no tiene `add` ni `remove`. Desde fuera solo se puede leer.

Verás este patrón en todos los proyectos Android modernos: es exactamente como un `ViewModel` expone su estado a la pantalla.

## Un constructor privado

En la lección de constructores escribiste `crearTareaOrNull`, una función suelta que comprobaba el texto antes de crear la tarea. Funcionaba, pero nada obligaba a usarla: cualquiera podía saltársela y escribir `Tarea("    ")`.

Con lo que sabes ahora, puedes cerrar ese camino. El **constructor** también puede ser `private`, y la función de crear puede vivir dentro de la clase, en su `companion object` (lección de propiedades):

```kotlin title="Fabrica.kt"
class Tarea private constructor(val texto: String) {
    companion object {
        fun crearOrNull(texto: String): Tarea? {
            val limpio = texto.trim()
            if (limpio.isEmpty()) return null
            return Tarea(limpio)
        }
    }
}

fun main() {
    val tarea = Tarea.crearOrNull("   Regar las plantas ")
    println(tarea?.texto)
    println(Tarea.crearOrNull("    "))
}
```

```salida
Regar las plantas
null
```

- `class Tarea private constructor(…)`: para darle visibilidad al constructor principal hay que escribir la palabra `constructor`.
- Desde fuera, `Tarea("    ")` ya no compila (*"cannot access 'constructor(texto: String): Tarea': it is private in 'Tarea'"*). El `companion object` sí puede usarlo, porque está dentro de la clase.
- `Tarea.crearOrNull(…)` se llama con el nombre de la clase, como `Producto.IVA`. Es la **única** puerta para crear una tarea, y siempre comprueba el texto. A una función así se le llama **función de fábrica**.

## Todos los niveles

| Modificador | Quién puede usarlo |
| --- | --- |
| `private` | Dentro de una clase: solo esa clase. Fuera de una clase: solo ese archivo. |
| `protected` | La clase y sus subclases (para la herencia). |
| `internal` | Cualquier código del mismo módulo (tu app). |
| `public` | Cualquiera. **Es el nivel por defecto**: si no escribes nada, es `public`. |

Mientras escribas una app, te bastará con `private` y el `public` por defecto. `internal` aparecerá cuando dividas un proyecto en varios módulos.

> [!consejo] Empieza cerrado
>
> La regla de oro: marca como `private` todo lo que no necesite verse desde fuera, y abre solo lo necesario. Es más fácil abrir algo después que cerrarlo cuando ya hay código que depende de ello. Y cuanto menos expone una clase, más libertad tienes para cambiar sus detalles sin romper nada.

> [!nota] Diferencia con Swift
>
> En Swift el nivel por defecto es `internal` (el módulo), no `public`. Y como allí los arrays son structs que se copian, basta con `private(set) var movimientos: [Int]` para que desde fuera se puedan leer pero no cambiar: no hace falta la propiedad de respaldo.

> [!resumen] En resumen
>
> `private` esconde una propiedad o un método fuera de la clase. `private set` permite leer desde fuera pero solo cambiar desde dentro. Para exponer una colección de solo lectura, usa una propiedad de respaldo privada y mutable (`_lista`) y otra pública de tipo `List`. `protected` abre a las subclases, `internal` al módulo y `public` (por defecto) a todos. Usar métodos para cambiar datos privados se llama encapsulación.

> [!ejercicio] Practica
>
> 1. Escribe `cuenta.saldo = -5000` al final del ejemplo y lee el error.
> 2. Haz que `Cuenta` guarde también un límite diario de retiro privado (`private val limiteDiario = 3_000`) y rechace los retiros que lo superen.
> 3. Crea una `class Contador` con `var valor` y `private set`, y métodos `incrementar()` y `reiniciar()`. Comprueba que desde fuera no se puede poner `valor = 100`.
> 4. En el ejemplo de la propiedad de respaldo, intenta escribir `cuenta.movimientos.add(1)` y lee el error.

> [!nota] Esta lección en Swift
>
> [Control de acceso: private](/cursos/swift/objetos/control-de-acceso.html): `private`, `private(set)` y los niveles de Swift.

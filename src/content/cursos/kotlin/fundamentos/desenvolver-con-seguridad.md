---
titulo: "Comprobar null con seguridad"
resumen: "Comprobar `!= null` con un `if` y dejar que el *smart cast* haga el resto, combinar comprobaciones y la llamada segura `?.`."
minutos: 12
orden: 14
---

En la lección anterior viste que un anulable hay que comprobarlo antes de usarlo, y que `?:` da un valor por defecto. Pero muchas veces no hay un valor por defecto razonable: si alguien escribe "abc" como edad, no quieres inventarte una edad; quieres **hacer una cosa si hay número y otra si no**. Eso es justo un `if`.

## Comprobar con `if` y el *smart cast*

```kotlin title="SmartCast.kt"
fun main() {
    val escrito = "31"
    val edad = escrito.toIntOrNull()

    if (edad != null) {
        println("Tienes $edad años. El año que viene, ${edad + 1}.")
    } else {
        println("«$escrito» no es una edad válida.")
    }
}
```

```salida
Tienes 31 años. El año que viene, 32.
```

Fíjate en `edad + 1`. Hace una lección, sumarle 1 a un `Int?` no compilaba. Aquí sí, porque **dentro del bloque Kotlin ya sabe que `edad` no es `null`**: lo acabas de comprobar. A partir de esa comprobación, la trata como un `Int` normal. Esto se llama ***smart cast*** (conversión inteligente), y en IntelliJ lo verás resaltado en verde.

Cambia `escrito` a `"treinta"` y ejecuta:

```salida
«treinta» no es una edad válida.
```

Ni un error, ni un `null` suelto, ni una caída: el programa sabe qué hacer en los dos casos.

> [!nota] ¿Siempre funciona el *smart cast*?
>
> Funciona con los `val` y con las variables `var` locales que nada más puede cambiar entre la comprobación y el uso, que es lo habitual dentro de una función como `main`. Cuando Kotlin no puede estar seguro, te lo dice con un error claro. Ya verás esos casos cuando aparezcan.

## Combinar comprobaciones

La comprobación de `null` se puede combinar con otras condiciones con `&&`. Gracias al cortocircuito, la segunda parte solo se evalúa si la primera se cumple, y para entonces el *smart cast* ya ha hecho su trabajo:

```kotlin title="Varias.kt"
fun main() {
    val ancho = "4".toIntOrNull()
    val alto = "3".toIntOrNull()

    if (ancho != null && alto != null && ancho > 0 && alto > 0) {
        println("Área: ${ancho * alto}")
    } else {
        println("Las medidas no son válidas.")
    }
}
```

```salida
Área: 12
```

## La llamada segura: `?.`

A veces no quieres un `if`, solo preguntarle algo al valor **si existe**:

```kotlin title="LlamadaSegura.kt"
fun main() {
    val apodo: String? = "Anita"
    val sinApodo: String? = null

    println(apodo?.length ?: 0)
    println(sinApodo?.length ?: 0)
    println(apodo?.uppercase() ?: "SIN APODO")
}
```

```salida
5
0
ANITA
```

`apodo?.length` se lee: "si `apodo` no es `null`, dame su `length`; si lo es, `null`". El resultado es otro anulable (un `Int?`), porque puede no haber respuesta. Por eso casi siempre va seguido de `?:`. A esto se le llama **llamada segura** (*safe call*).

> [!consejo] Lee los mensajes de IntelliJ
>
> ¿Recuerdas el error de la lección anterior, *"only safe (?.) or non-null asserted (!!.) calls are allowed"*? Ahora lo entiendes entero: te ofrecía `?.` (seguro) o `!!` (peligroso). Elige siempre el primero. Con <kbd>Alt</kbd> + <kbd>Intro</kbd> sobre el error, IntelliJ te propone cambiarlo.

## ¿Cuál uso?

| Situación | Herramienta |
| --- | --- |
| Hay un valor por defecto razonable. | `anulable ?: valor` |
| Hay que hacer cosas distintas si hay valor o no. | `if (x != null) { } else { }` |
| Solo quiero una propiedad o un método de lo que haya. | `anulable?.algo`, normalmente con `?:` |
| Solo quiero saber si es `null`, sin usar el valor. | `x == null` o `x != null` |

> [!nota] Y `?.let`
>
> En código Kotlin verás a menudo `apodo?.let { … }`. Es otra forma de ejecutar algo solo si el valor existe, pero usa una lambda, algo que aprenderás en el bloque de funciones. La verás allí.

> [!resumen] En resumen
>
> Comprueba un anulable con `if (x != null)`: dentro del bloque, el *smart cast* lo convierte en un tipo normal. Puedes combinar la comprobación con más condiciones usando `&&`. `x?.algo` pregunta a través del anulable y da otro anulable, que sueles cerrar con `?:`.

> [!ejercicio] Practica
>
> 1. Guarda un texto con un precio (`"249.90"`). Si se puede convertir a `Double`, imprime el precio con IVA (multiplica por 1.16); si no, un mensaje de error. Pruébalo también con `"gratis"`.
> 2. Declara `val telefono: String? = null` e imprime "Llamar al …" o "Sin teléfono registrado" con un `if`.
> 3. Convierte dos textos a `Int` y divide el primero entre el segundo solo si los dos son números **y** el segundo no es cero.
> 4. Con `val ciudad: String? = "monterrey"`, imprime la ciudad en mayúsculas usando `?.` y `?:`. Cambia `ciudad` a `null` y comprueba que no falla.

> [!nota] Esta lección en Swift
>
> [Abrir opcionales con seguridad](/cursos/swift/fundamentos/desenvolver-con-seguridad.html): `if let` y el encadenamiento opcional `?.`.

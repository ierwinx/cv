---
titulo: "Abrir opcionales con seguridad"
resumen: "`if let` para usar el valor solo si existe, la forma corta `if let nombre`, varias condiciones a la vez y el encadenamiento opcional con `?.`."
minutos: 12
orden: 14
---

En la lección anterior viste que un opcional es una caja que hay que abrir antes de usar, y que `??` la abre con un valor por defecto. Pero muchas veces no hay un valor por defecto razonable: si alguien escribe "abc" como edad, no quieres inventarte una edad; quieres **hacer una cosa si hay número y otra si no**. Eso es justo un `if`.

## `if let`: abre la caja solo si tiene algo

```swift title="if-let.swift"
let escrito = "31"

if let edad = Int(escrito) {
    print("Tienes \(edad) años. El año que viene, \(edad + 1).")
} else {
    print("«\(escrito)» no es una edad válida.")
}
```

```salida
Tienes 31 años. El año que viene, 32.
```

Se lee: "**si** se puede sacar un valor de `Int(escrito)`, llámalo `edad` y ejecuta el bloque". Dentro del bloque, `edad` es un **`Int` normal**, sin `?`: puedes sumarle 1, imprimirlo, lo que quieras. Si la caja estaba vacía, se ejecuta el `else`.

Cambia `escrito` a `"treinta"` y ejecuta:

```salida
«treinta» no es una edad válida.
```

Ni un error, ni un `nil` suelto, ni una caída: el programa sabe qué hacer en los dos casos.

> [!nota] `edad` solo existe dentro del bloque
>
> Como cualquier nombre creado en un bloque, `edad` desaparece al cerrar la llave. Tiene sentido: fuera del `if` no sabes si había valor o no.

## La forma corta

Muy a menudo el opcional ya está guardado con un buen nombre, y quieres usar ese mismo nombre para el valor abierto. En lugar de repetirlo (`if let apodo = apodo`), Swift te deja escribirlo una vez:

```swift title="forma-corta.swift"
let apodo: String? = "Anita"

if let apodo {
    print("Te llamaremos \(apodo).")
} else {
    print("No tienes apodo.")
}
```

```salida
Te llamaremos Anita.
```

Dentro del bloque, `apodo` es un `String` normal. Fuera, sigue siendo el `String?` original.

## Varias a la vez, con condiciones

Puedes abrir varios opcionales en el mismo `if`, separándolos con comas, y añadir condiciones normales. El bloque solo se ejecuta si **todo** sale bien:

```swift title="varias.swift"
let textoAncho = "4"
let textoAlto = "3"

if let ancho = Int(textoAncho), let alto = Int(textoAlto), ancho > 0, alto > 0 {
    print("Área: \(ancho * alto)")
} else {
    print("Las medidas no son válidas.")
}
```

```salida
Área: 12
```

Las comas funcionan como un `&&`: se evalúan en orden y, en cuanto una falla, se va al `else`. Fíjate en que `ancho > 0` puede usar `ancho`, que se abrió justo antes en la misma línea.

## Preguntar a través de un opcional: `?.`

A veces no quieres abrir la caja, solo preguntarle algo a lo que haya dentro **si hay algo**:

```swift title="encadenar.swift"
let apodo: String? = "Anita"
let sinApodo: String? = nil

print(apodo?.count ?? 0)
print(sinApodo?.count ?? 0)
print(apodo?.uppercased() ?? "SIN APODO")
```

```salida
5
0
ANITA
```

`apodo?.count` se lee: "si `apodo` tiene valor, dame su `count`; si no, `nil`". El resultado es otro opcional (un `Int?`), porque puede no haber respuesta. Por eso casi siempre va seguido de `??`. A esto se le llama **encadenamiento opcional** (*optional chaining*).

## ¿Cuál uso?

| Situación | Herramienta |
| --- | --- |
| Hay un valor por defecto razonable. | `opcional ?? valor` |
| Hay que hacer cosas distintas si hay valor o no. | `if let … { } else { }` |
| Solo quiero una propiedad o un método de lo que haya dentro. | `opcional?.algo`, normalmente con `??` |
| Solo quiero saber si está vacío, sin usar el valor. | `opcional == nil` o `opcional != nil` |

> [!nota] Y `guard let`
>
> Hay una herramienta más, `guard let`, muy usada en Swift. Brilla dentro de las funciones, así que la verás cuando llegues a ellas.

> [!resumen] En resumen
>
> `if let valor = opcional { … } else { … }` abre el opcional solo si tiene algo, y dentro del bloque `valor` es un tipo normal. `if let nombre` es la forma corta cuando quieres el mismo nombre. Puedes abrir varios y añadir condiciones separándolos con comas. `opcional?.algo` pregunta a través del opcional y da otro opcional, que sueles cerrar con `??`.

> [!ejercicio] Practica
>
> 1. Guarda un texto con un precio (`"249.90"`). Si se puede convertir a `Double`, imprime el precio con IVA (multiplica por 1.16); si no, un mensaje de error. Pruébalo también con `"gratis"`.
> 2. Declara `let telefono: String? = nil` e imprime "Llamar al …" o "Sin teléfono registrado" con `if let telefono`.
> 3. Convierte dos textos a `Int` y divide el primero entre el segundo solo si los dos son números **y** el segundo no es cero.
> 4. Con `let ciudad: String? = "monterrey"`, imprime la ciudad en mayúsculas usando `?.` y `??`. Cambia `ciudad` a `nil` y comprueba que no falla.

> [!nota] Esta lección en Kotlin
>
> [Comprobar null con seguridad](/cursos/kotlin/fundamentos/desenvolver-con-seguridad.html): el *smart cast* de Kotlin y la llamada segura `?.`.

---
titulo: "Manejar errores: throws, try y catch"
resumen: "Funciones que avisan de que algo salió mal con `throws` y `throw`, llamarlas con `try` dentro de `do`/`catch`, distinguir cada error, convertirlos en opcionales con `try?` y los errores tipados de Swift 6."
minutos: 14
orden: 29
---

Con los opcionales, una función puede decir "no hay resultado". Pero a veces eso se queda corto: si un retiro de dinero falla, quieres saber **por qué**. ¿La cantidad era negativa? ¿No había saldo suficiente? Para eso existen los **errores**: una función puede **lanzar** un error que explica qué pasó, y quien la llama está obligado a **atraparlo** y decidir qué hacer.

## Definir los errores posibles

Primero se describe la lista de errores que pueden ocurrir. Se hace con un **`enum`** (enumeración): un tipo con una lista cerrada de casos.

```swift
enum ErrorDeRetiro: Error {
    case cantidadNoValida
    case saldoInsuficiente
}
```

- `enum ErrorDeRetiro` crea un tipo nuevo llamado `ErrorDeRetiro`.
- `: Error` indica que sus valores se pueden usar como errores.
- Cada `case` es uno de los errores posibles. Se escriben como `ErrorDeRetiro.saldoInsuficiente`.

Las enumeraciones dan para mucho más, y las verás a fondo en el módulo de objetos. Por ahora basta con esta forma.

## Lanzar un error: `throws` y `throw`

Una función que puede fallar lo anuncia con **`throws`** antes de la flecha, y cuando algo va mal, **lanza** el error con `throw`:

```swift
func retirar(_ cantidad: Int, de saldo: Int) throws -> Int {
    guard cantidad > 0 else {
        throw ErrorDeRetiro.cantidadNoValida
    }
    guard cantidad <= saldo else {
        throw ErrorDeRetiro.saldoInsuficiente
    }
    return saldo - cantidad
}
```

`throw`, igual que `return`, **termina la función** en ese momento. La diferencia es que, en vez de entregar un resultado, entrega un error.

## Atrapar el error: `do`, `try` y `catch`

Swift no te deja llamar a una función que lanza errores como si nada:

```salida
error: call can throw but is not marked with 'try'
```

Tienes que marcar la llamada con **`try`** ("intenta") y ponerla dentro de un bloque **`do`**, seguido de uno o varios **`catch`** ("atrapa") que dicen qué hacer con cada error:

```swift title="cajero.swift"
enum ErrorDeRetiro: Error {
    case cantidadNoValida
    case saldoInsuficiente
}

func retirar(_ cantidad: Int, de saldo: Int) throws -> Int {
    guard cantidad > 0 else {
        throw ErrorDeRetiro.cantidadNoValida
    }
    guard cantidad <= saldo else {
        throw ErrorDeRetiro.saldoInsuficiente
    }
    return saldo - cantidad
}

let saldo = 500

for cantidad in [200, 900, -50] {
    do {
        let nuevoSaldo = try retirar(cantidad, de: saldo)
        print("Retiraste \(cantidad). Te quedan \(nuevoSaldo).")
    } catch ErrorDeRetiro.saldoInsuficiente {
        print("No tienes saldo para retirar \(cantidad).")
    } catch ErrorDeRetiro.cantidadNoValida {
        print("\(cantidad) no es una cantidad válida.")
    } catch {
        print("Error inesperado: \(error)")
    }
}
```

```salida
Retiraste 200. Te quedan 300.
No tienes saldo para retirar 900.
-50 no es una cantidad válida.
```

Cómo funciona:

1. Se ejecuta el bloque `do`. Si `retirar` sale bien, se sigue con la línea siguiente.
2. Si lanza un error, el resto del `do` **se salta** (fíjate en que no se imprime "Retiraste…") y Swift busca el primer `catch` que coincida con ese error.
3. El último `catch`, sin nada detrás, atrapa **cualquier** error. Dentro de él, el error está disponible con el nombre `error`.

El `try` delante de la llamada no hace nada por sí mismo: es una marca para quien lee, que dice "aquí puede saltar un error".

## Errores tipados (Swift 6)

En el ejemplo anterior hace falta el último `catch` genérico porque `throws` a secas puede lanzar **cualquier** error. Swift 6 te deja decir exactamente cuál, entre paréntesis:

```swift title="tipado.swift"
enum ErrorDeRetiro: Error {
    case cantidadNoValida
    case saldoInsuficiente
}

func retirar(_ cantidad: Int, de saldo: Int) throws(ErrorDeRetiro) -> Int {
    guard cantidad > 0 else { throw .cantidadNoValida }
    guard cantidad <= saldo else { throw .saldoInsuficiente }
    return saldo - cantidad
}

do {
    let nuevoSaldo = try retirar(900, de: 500)
    print(nuevoSaldo)
} catch {
    switch error {
    case .cantidadNoValida:
        print("Cantidad no válida.")
    case .saldoInsuficiente:
        print("Saldo insuficiente.")
    }
}
```

```salida
Saldo insuficiente.
```

Con `throws(ErrorDeRetiro)`, Swift sabe que `error` solo puede ser un `ErrorDeRetiro`, así que puedes escribir `.saldoInsuficiente` sin repetir el tipo, y el `switch` comprueba que cubres todos los casos. Si un día añades un caso nuevo al `enum`, el compilador te dirá dónde falta manejarlo. Las funciones de Apple suelen usar `throws` a secas; en tu propio código, los errores tipados son una buena opción.

## `try?`: convertir el error en `nil`

Si no te importa **qué** error hubo, solo si salió bien o no, `try?` convierte el resultado en un opcional: el valor si todo fue bien, `nil` si hubo un error.

```swift title="try-opcional.swift"
enum ErrorDeRetiro: Error {
    case cantidadNoValida
    case saldoInsuficiente
}

func retirar(_ cantidad: Int, de saldo: Int) throws -> Int {
    guard cantidad > 0 else { throw ErrorDeRetiro.cantidadNoValida }
    guard cantidad <= saldo else { throw ErrorDeRetiro.saldoInsuficiente }
    return saldo - cantidad
}

let saldo = 500
let tras200 = (try? retirar(200, de: saldo)) ?? saldo
let tras900 = (try? retirar(900, de: saldo)) ?? saldo

print(tras200)
print(tras900)
```

```salida
300
500
```

Y con eso vuelves a terreno conocido: `??`, `if let`, `guard let`.

> [!aviso] Existe `try!`. No lo uses.
>
> Igual que el `!` de los opcionales, `try!` dice "confía en mí, esto no va a fallar". Si falla, el programa se detiene. Siempre hay una alternativa segura: `do`/`catch` o `try?`.

## ¿Opcional o error?

| Situación | Usa |
| --- | --- |
| Que no haya resultado es normal y no hace falta explicarlo ("ese producto no existe"). | Devolver un opcional. |
| Algo salió mal y quien llama necesita saber qué ("sin saldo", "sin conexión", "archivo dañado"). | Lanzar un error. |

> [!resumen] En resumen
>
> Los errores posibles se describen con un `enum Nombre: Error { case … }`. Una función que puede fallar se marca con `throws` y falla con `throw`. Se llama con `try` dentro de `do { … } catch { … }`; cada `catch` puede atrapar un error concreto y el último, sin patrón, cualquiera (con el nombre `error`). `throws(Tipo)` declara exactamente qué error lanza. `try?` convierte el error en `nil`. Evita `try!`.

> [!ejercicio] Practica
>
> 1. Crea `enum ErrorDeContrasena: Error` con los casos `muyCorta` y `sinNumeros`, y una función `validar(_ contrasena: String) throws` que los lance. Pista: `contrasena.contains(where: { $0.isNumber })`.
> 2. Pide una contraseña a la persona y responde con un mensaje distinto para cada error, o "Contraseña válida".
> 3. Reescribe la función de la práctica 1 con `throws(ErrorDeContrasena)` y maneja los errores con un `switch`.
> 4. Usa `try?` para validar una lista de contraseñas y contar cuántas son válidas.

> [!nota] Esta lección en Kotlin
>
> [Manejar errores: excepciones](/cursos/kotlin/fundamentos/manejar-errores.html): `throw`, `try`/`catch`, `require` y `check`.

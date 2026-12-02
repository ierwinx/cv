---
titulo: "Tareas: Task"
resumen: "Empezar trabajo asíncrono desde una función normal con `Task { … }`, esperar a que termine y recoger su resultado con `value`, y la diferencia entre concurrencia estructurada (`async let`) y no estructurada (`Task`)."
minutos: 12
orden: 4
---

En la lección de funciones asíncronas quedó una pregunta abierta: si una función `async` solo se puede llamar desde código asíncrono, ¿cómo se empieza? Cuando alguien pulsa un botón, se ejecuta una función normal, que no puede usar `await`. Hace falta un **puente** entre el mundo normal y el asíncrono. Ese puente es una **tarea**.

## `Task { … }`: el puente

```swift title="boton.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

func botonPulsado() {
    print("Botón pulsado")
    Task {
        let foto = await descargarFoto(1)
        print("Descargada: \(foto)")
    }
    print("La pantalla sigue respondiendo")
}

botonPulsado()
```

```salida
Botón pulsado
La pantalla sigue respondiendo
```

- `botonPulsado()` es una función **normal**, sin `async`. Dentro, `Task { … }` crea una **tarea**: un trabajo asíncrono que empieza a ejecutarse por su cuenta. Entre sus llaves sí puedes usar `await`.
- `Task` no espera: la función sigue de inmediato a la línea siguiente. Por eso "La pantalla sigue respondiendo" aparece enseguida. En una app, el botón vuelve a estar disponible al instante mientras la descarga sigue.

Pero falta algo: ¡nunca aparece "Descargada"! El programa principal terminó justo después de llamar a `botonPulsado()`, y al terminar un programa, sus tareas desaparecen con él. En una app esto no pasa, porque la app sigue abierta; en un script, tienes que esperar a la tarea.

## Esperar una tarea: `value`

`Task { … }` devuelve la tarea, y puedes guardarla para esperarla después con **`await tarea.value`**:

```swift title="esperar-tarea.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

print("Botón pulsado")
let tarea = Task {
    let foto = await descargarFoto(1)
    print("Descargada: \(foto)")
}
print("La pantalla sigue respondiendo")

await tarea.value
print("Fin")
```

```salida
Botón pulsado
La pantalla sigue respondiendo
Descargada: foto1.jpg
Fin
```

Y si la tarea **devuelve** algo, `value` es ese resultado:

```swift title="resultado-tarea.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

let tarea = Task {
    await descargarFoto(2)
}

print("Mientras, preparo la galería")
let foto = await tarea.value
print("Recibida: \(foto)")
```

```salida
Mientras, preparo la galería
Recibida: foto2.jpg
```

La tarea devuelve lo que valga su última línea, como cualquier closure de una sola expresión. Swift deduce su tipo: aquí es un `Task<String, Never>`, una tarea que produce un `String` y nunca lanza errores (`Never`).

## Estructurada y no estructurada

Ya conoces dos formas de lanzar trabajo asíncrono, y la diferencia entre ellas es importante:

| | `async let` | `Task { … }` |
| --- | --- | --- |
| Desde dónde | Solo desde código asíncrono | Desde cualquier sitio, también funciones normales |
| Cuánto vive | Nunca más que la función que lo crea | Por su cuenta, hasta que termina |
| Quién espera | La función, sí o sí, antes de terminar | Nadie, salvo que guardes la tarea y uses `value` |
| Se llama | Concurrencia **estructurada** | Concurrencia **no estructurada** |

La concurrencia **estructurada** sigue la forma del código: lo que se lanza dentro de una función, termina dentro de esa función. Es más segura, porque no queda trabajo suelto. Por eso la regla es:

- Dentro de código asíncrono, usa `async let` (y los grupos de tareas, que verás pronto).
- Usa `Task { … }` solo como **puente** desde código normal, por ejemplo en la acción de un botón.

> [!nota] En SwiftUI
>
> En las apps usarás las dos. En la acción de un `Button` escribirás `Task { await guardar() }`. Y para cargar datos cuando aparece una pantalla, SwiftUI tiene el modificador `.task { … }`, que lanza una tarea **atada a la vista**: si la pantalla desaparece, la tarea se cancela sola. Lo verás en el módulo de SwiftUI.

> [!resumen] En resumen
>
> `Task { … }` crea una tarea que ejecuta código asíncrono por su cuenta, y se puede usar desde funciones normales: es el puente hacia el mundo asíncrono. No espera; si guardas la tarea, `await tarea.value` espera a que termine y da su resultado. `async let` es concurrencia estructurada (no sobrevive a su función); `Task` es no estructurada (vive por su cuenta). Prefiere la estructurada y usa `Task` como puente.

> [!ejercicio] Practica
>
> 1. Arregla `boton.swift` para que aparezca "Descargada": haz que `botonPulsado()` devuelva la tarea (el tipo es `Task<Void, Never>`) y espérala con `value`.
> 2. Crea dos tareas que descarguen las fotos 1 y 2, guárdalas, y espera sus dos valores. ¿Tardan uno o dos segundos? ¿Por qué?
> 3. Escribe una tarea que calcule la suma de los números del 1 al 1 000 000 y devuelva el resultado. Recógelo con `value`.
> 4. ¿Qué tipo tiene `Task { "hola" }`? ¿Y `Task { print("hola") }`? Compruébalo con <kbd>Opción</kbd> + clic en Xcode, o escribiendo el tipo a mano hasta que compile.

> [!nota] Esta lección en Kotlin
>
> [Lanzar corrutinas: launch](/cursos/kotlin/concurrencia/tareas.html): en Kotlin el puente es un ámbito de corrutinas y su función `launch`.

---
titulo: "El hilo principal: @MainActor"
resumen: "Qué código corre en el hilo principal (el actor principal), por qué un cálculo pesado congela la pantalla aunque esperar no lo haga, cómo sacarlo con `@concurrent`, y cómo Swift 6 impide al compilar tocar la interfaz desde fuera del hilo principal."
minutos: 14
orden: 8
---

En la primera lección del módulo viste que el hilo principal dibuja la pantalla y que bloquearlo la congela. Desde entonces has aprendido a **esperar** sin bloquear. Pero quedaba el otro tipo de trabajo lento: **calcular**. Un `await` no sirve de nada si el cálculo se hace en el propio hilo principal. En esta lección verás dónde corre cada parte de tu código y cómo mover el trabajo pesado fuera.

## El actor principal

En Swift, el hilo principal se representa con el **actor principal**, `MainActor`. Un **actor** es algo que ejecuta código **de uno en uno**: nunca dos cosas a la vez. (En la próxima lección crearás los tuyos.) Todo lo que dibuja la pantalla, como las vistas de SwiftUI, está **aislado** (*isolated*) en el actor principal: solo se ejecuta allí.

Ya te lo has encontrado. En la lección de funciones de Fundamentos, Swift no te dejaba cambiar una variable del programa principal desde una función, con este error:

```texto
error: main actor-isolated var 'total' can not be mutated from a nonisolated context
```

"La variable `total`, aislada en el actor principal, no se puede cambiar desde un contexto no aislado". En un script, **la parte principal corre en el actor principal**, y sus variables le pertenecen. Ahora ya sabes qué significaba.

## Ver cómo se congela

Para ver el problema sin una app, vamos a simular la pantalla: una tarea que, cada décima de segundo, cuenta un "latido". Si la pantalla responde, los latidos avanzan; si el actor principal está ocupado, se detienen. Y `calcular()` simula un cálculo pesado de 1,2 segundos, como en la lección de cancelar:

```swift title="congelar.swift"
func trabajarUnRato() {
    let fin = ContinuousClock.now + .milliseconds(400)
    while ContinuousClock.now < fin { }
}

func calcular() {
    for _ in 1...3 {
        trabajarUnRato()
    }
}

var latidos = 0
let pantalla = Task {
    while true {
        try await Task.sleep(for: .milliseconds(100))
        latidos += 1
    }
}

calcular()
print(latidos == 0 ? "La pantalla se congeló" : "La pantalla siguió respondiendo")

pantalla.cancel()
```

```salida
La pantalla se congeló
```

- La tarea `pantalla` se creó en la parte principal, así que también corre en el actor principal. Por eso puede cambiar `latidos`.
- `calcular()` es una función normal llamada desde la parte principal: se ejecuta **en el actor principal**. Durante 1,2 segundos lo tiene ocupado, y la tarea `pantalla` no puede dar ni un latido.

## Sacar el cálculo: `@concurrent`

La solución es ejecutar el cálculo **en segundo plano**: en otros hilos que Swift tiene preparados para eso, mientras el actor principal queda libre. Se consigue marcando una función `async` con **`@concurrent`**:

```swift title="segundo-plano.swift"
func trabajarUnRato() {
    let fin = ContinuousClock.now + .milliseconds(400)
    while ContinuousClock.now < fin { }
}

@concurrent
func calcular() async {
    for _ in 1...3 {
        trabajarUnRato()
    }
}

var latidos = 0
let pantalla = Task {
    while true {
        try await Task.sleep(for: .milliseconds(100))
        latidos += 1
    }
}

await calcular()
print(latidos == 0 ? "La pantalla se congeló" : "La pantalla siguió respondiendo")

pantalla.cancel()
```

```salida
La pantalla siguió respondiendo
```

- `@concurrent` delante de una función `async` dice: "esta función se ejecuta **siempre en segundo plano**, nunca en el actor principal".
- `await calcular()` suspende la parte principal mientras el cálculo trabaja en otro hilo. El actor principal queda **libre**, y la tarea `pantalla` sigue latiendo: unos doce latidos en 1,2 segundos.

> [!consejo] Esperar no congela; calcular sí
>
> Esperar con `await` en el actor principal está bien: mientras espera (una descarga, un `Task.sleep`), el actor principal está libre. Lo que congela es **trabajar** en él: bucles largos, procesar imágenes, ordenar listas enormes. Solo eso necesita `@concurrent`.

## Volver al hilo principal

El camino inverso también importa. La pantalla **solo** se puede tocar desde el actor principal; si dos hilos la cambiaran a la vez, el resultado sería impredecible. Para marcar que una función o un tipo pertenece al actor principal, se usa **`@MainActor`**. Y aquí Swift 6 te protege **al compilar**: si intentas tocarlo desde segundo plano sin más, no compila.

```swift title="desde-fuera.swift" falla
@MainActor
func mostrar(_ texto: String) {
    print("Pantalla: \(texto)")
}

@concurrent
func aplicarFiltro(a foto: String) async -> String {
    mostrar("Aplicando filtro…")
    return "\(foto) en blanco y negro"
}
```

```salida
desde-fuera.swift:8:5: error: main actor-isolated global function 'mostrar' cannot be called from outside of the actor
```

"La función `mostrar`, aislada en el actor principal, no se puede llamar desde fuera del actor". Hay dos soluciones:

1. Llamarla con **`await mostrar(…)`**: la función se pausa, salta un momento al actor principal para mostrar el texto y vuelve. El `await` avisa de ese salto.
2. Mejor todavía, en la mayoría de casos: que la función de segundo plano **devuelva el resultado**, y que quien la llamó, que ya está en el actor principal, lo muestre:

```swift title="filtro.swift"
func trabajarUnRato() {
    let fin = ContinuousClock.now + .milliseconds(400)
    while ContinuousClock.now < fin { }
}

@MainActor
func mostrar(_ texto: String) {
    print("Pantalla: \(texto)")
}

@concurrent
func aplicarFiltro(a foto: String) async -> String {
    trabajarUnRato()
    return "\(foto) en blanco y negro"
}

mostrar("Aplicando filtro…")
let resultado = await aplicarFiltro(a: "playa.jpg")
mostrar(resultado)
```

```salida
Pantalla: Aplicando filtro…
Pantalla: playa.jpg en blanco y negro
```

La parte principal corre en el actor principal, así que llama a `mostrar` sin `await`. El trabajo pesado va a segundo plano y vuelve con su resultado. Cada cosa, en su sitio.

## En las apps

En una app de SwiftUI, casi todo tu código vive en el actor principal: las vistas de SwiftUI lo están, y los modelos que les dan datos también se marcan con `@MainActor`. Xcode incluso permite que **todo** el código de un proyecto esté en el actor principal por defecto (el ajuste *Default Actor Isolation*). Es una buena forma de empezar: todo es seguro y, para el trabajo pesado, sacas funciones concretas con `@concurrent`.

| Necesitas… | Escribe |
| --- | --- |
| Tocar la pantalla o el estado que la dibuja | Código en el actor principal (`@MainActor`) |
| Esperar algo (una descarga, un archivo) | `await`, desde donde estés: no bloquea |
| Calcular algo pesado | Una función `@concurrent func … async` |

> [!resumen] En resumen
>
> El hilo principal es el actor principal (`MainActor`), que ejecuta código de uno en uno y es el único que puede tocar la pantalla. La parte principal de un script corre en él. Esperar con `await` no lo bloquea, pero calcular en él lo congela: marca las funciones pesadas con `@concurrent` para que corran en segundo plano. `@MainActor` marca lo que pertenece al hilo principal, y Swift 6 impide al compilar llamarlo desde fuera sin `await`. Lo más limpio: calcular en segundo plano y devolver el resultado.

> [!ejercicio] Practica
>
> 1. En `congelar.swift`, cambia `calcular()` para que dé 5 vueltas en lugar de 3. ¿Cambia el resultado? ¿Y en `segundo-plano.swift`?
> 2. Arregla `desde-fuera.swift` con la primera solución: `await mostrar(…)`. Comprueba que compila.
> 3. En `filtro.swift`, aplica el filtro a tres fotos **a la vez** con `async let` y muestra los tres resultados. ¿Cuánto tarda? (Pista: cada `aplicarFiltro` corre en su propio hilo en segundo plano.)
> 4. Quita `@concurrent` de `aplicarFiltro` en `filtro.swift`. ¿Sigue funcionando? Añade a ese archivo la tarea `pantalla` con sus latidos y averigua si la pantalla se congela sin `@concurrent`.

> [!nota] Esta lección en Kotlin
>
> [El hilo principal: dispatchers](/cursos/kotlin/concurrencia/el-hilo-principal.html): en Kotlin, con `Dispatchers.Main`, `Dispatchers.Default` y `withContext`.

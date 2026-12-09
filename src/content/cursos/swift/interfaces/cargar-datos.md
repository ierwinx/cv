---
titulo: "Cargar datos sin congelar la pantalla"
resumen: "Unir SwiftUI y la concurrencia: trabajo que empieza y se cancela con la vista (`.task` y `.task(id:)`), tareas desde un botón con `Task { … }`, y un modelo que carga datos y muestra cargando, lista o error con un `enum` y un `switch`."
minutos: 19
orden: 12
---

En el módulo de concurrencia aprendiste a esperar sin bloquear, con `async` y `await`. Allí te quedaron dos promesas pendientes: el modificador `.task`, que lanza una tarea **atada a una vista**, y un `enum` con los estados de una carga (cargando, listo, error) sobre el que la pantalla haría un `switch`. En esta lección se cumplen las dos.

## Trabajo que empieza con la vista: `.task`

```swift title="CuentaAtras.swift"
import SwiftUI

struct CuentaAtras: View {
    @State private var segundos = 10
    @State private var lanzamientos = 0

    var body: some View {
        VStack(spacing: 24) {
            Text(segundos > 0 ? "\(segundos)" : "¡Despegue! 🚀")
                .font(.system(size: 64, weight: .bold))
                .contentTransition(.numericText(countsDown: true))
            if segundos == 0 {
                Button("Otra vez") {
                    lanzamientos += 1
                }
                .buttonStyle(.borderedProminent)
            }
        }
        .task(id: lanzamientos) {
            segundos = 10
            do {
                while segundos > 0 {
                    try await Task.sleep(for: .seconds(1))
                    withAnimation {
                        segundos -= 1
                    }
                }
            } catch {
                // La tarea se canceló: la vista ya no está en pantalla.
            }
        }
    }
}

#Preview {
    CuentaAtras()
}
```

En el lienzo, la cuenta baja de 10 a 0, un número por segundo, y al final aparece el botón **Otra vez**.

- **`.task { … }`** lanza una tarea asíncrona **cuando la vista aparece** en pantalla. Dentro puedes usar `await`. Y lo más importante: **cuando la vista desaparece, la tarea se cancela sola**. No hay que acordarse de pararla.
- Al cancelarse, `Task.sleep` lanza un `CancellationError`, como viste en [cancelar tareas](/cursos/swift/concurrencia/cancelar-tareas.html). Por eso el bucle va dentro de un `do`: el error lo saca del bucle y el `catch` lo recoge sin hacer nada más. Con `try?` en lugar de `try`, el bucle seguiría dando vueltas tras la cancelación.
- **`.task(id: lanzamientos)`** añade una condición: la tarea **se reinicia** cada vez que cambia el valor de `id`. Si la tarea anterior seguía en marcha, primero se cancela. Por eso el botón **Otra vez** solo suma uno a `lanzamientos`: la tarea vuelve a empezar y pone los segundos a 10.
- La tarea corre en el actor principal, como el resto de la vista, así que puede cambiar el estado directamente. Esperar con `await` no congela la pantalla: mientras espera, el actor principal sigue atendiendo toques.
- `.contentTransition(.numericText(countsDown: true))` y `withAnimation` hacen que cada número nuevo entre rodando hacia abajo, como en un marcador.

`.task` es el sitio ideal para todo lo que empieza con una pantalla y debe terminar con ella: cargar sus datos, escuchar una secuencia asíncrona con `for await`, un temporizador.

## Trabajo desde un botón: `Task { … }`

La acción de un botón es un closure **normal**, sin `async`. Para esperar algo dentro, hace falta el puente que conociste en la lección de [tareas](/cursos/swift/concurrencia/tareas.html):

```swift title="BotonCopiar.swift"
import SwiftUI

struct BotonCopiar: View {
    @State private var copiado = false

    var body: some View {
        Button(copiado ? "¡Copiado!" : "Copiar enlace", systemImage: copiado ? "checkmark" : "doc.on.doc") {
            Task {
                copiado = true
                try? await Task.sleep(for: .seconds(2))
                copiado = false
            }
        }
        .buttonStyle(.bordered)
    }
}

#Preview {
    BotonCopiar()
}
```

Al pulsar, el botón dice **¡Copiado!** durante dos segundos y vuelve a su texto. (No copia nada de verdad: es para ver el efecto.)

- `Task { … }` lanza una tarea que se ejecuta por su cuenta, y el botón queda libre al instante.
- Aquí sí está bien `try?`: si algo interrumpiera la espera, daría igual; el texto volvería a su estado normal en cualquier caso.
- A diferencia de `.task`, una `Task` creada en un botón **no** se cancela cuando la vista desaparece. Para acciones cortas, como esta o guardar algo, es justo lo que quieres.

## Cargar datos: cargando, listo o error

Ahora lo importante. Casi todas las pantallas que muestran datos de fuera pasan por tres situaciones: **cargando**, **listo** (con los datos) o **error** (con un mensaje). Es el `enum` con valores asociados que viste en [enumeraciones con datos](/cursos/swift/objetos/enumeraciones-con-datos.html):

```swift title="PantallaDeFrutas.swift"
import SwiftUI

enum Carga {
    case cargando
    case listo([String])
    case error(String)
}

enum ErrorDeRed: Error {
    case sinConexion
}

func descargarFrutas(intento: Int) async throws -> [String] {
    try await Task.sleep(for: .seconds(2))
    if intento == 1 {
        throw ErrorDeRed.sinConexion
    }
    return ["🍎 Manzana", "🍌 Plátano", "🍇 Uvas", "🍊 Naranja"]
}

@Observable
final class ModeloDeFrutas {
    private(set) var carga = Carga.cargando
    private var intentos = 0

    func cargar() async {
        carga = .cargando
        intentos += 1
        do {
            carga = .listo(try await descargarFrutas(intento: intentos))
        } catch is CancellationError {
            // La pantalla se cerró antes de terminar: no hay nada que mostrar.
        } catch {
            carga = .error("No se pudo conectar. Inténtalo de nuevo.")
        }
    }
}

struct PantallaDeFrutas: View {
    @State private var modelo = ModeloDeFrutas()

    var body: some View {
        NavigationStack {
            Group {
                switch modelo.carga {
                case .cargando:
                    ProgressView("Cargando frutas…")
                case .listo(let frutas):
                    List(frutas, id: \.self) { fruta in
                        Text(fruta)
                    }
                case .error(let mensaje):
                    ContentUnavailableView {
                        Label("Sin conexión", systemImage: "wifi.slash")
                    } description: {
                        Text(mensaje)
                    } actions: {
                        Button("Reintentar") {
                            Task { await modelo.cargar() }
                        }
                        .buttonStyle(.borderedProminent)
                    }
                }
            }
            .navigationTitle("Frutas")
        }
        .task {
            await modelo.cargar()
        }
    }
}

#Preview {
    PantallaDeFrutas()
}
```

En el lienzo verás una rueda girando dos segundos y después un error: la descarga **falla a propósito la primera vez**, para que veas esa pantalla. Pulsa **Reintentar**: otra vez la rueda y, ahora sí, la lista de frutas.

## Pieza a pieza

**`descargarFrutas`** simula una descarga, como las del módulo de concurrencia: espera dos segundos y devuelve las frutas, o lanza un error si es el primer intento. En el módulo de datos y red la cambiarás por una descarga real, y nada más de la pantalla tendrá que cambiar.

**El modelo** guarda la carga en `private(set) var carga` y tiene un método `async`, `cargar()`, que pasa por los tres estados: pone `.cargando`, espera la descarga y termina en `.listo` o en `.error`. Como `ModeloDeFrutas` está en el actor principal (en este proyecto, todo lo está), cada cambio de `carga` llega a la pantalla de forma segura.

**Los `catch`**: el primero recoge solo la cancelación, que no es un fallo, y no hace nada. El segundo recoge cualquier otro error y lo convierte en un mensaje para la persona. Nunca le enseñes un error técnico (`sinConexion`): escribe algo que entienda y que le diga qué puede hacer.

**La pantalla hace un `switch`** sobre `modelo.carga` dentro del `body`, y cada caso describe su vista: `ProgressView` (la rueda, con un texto), la lista o el error. Como el `switch` es exhaustivo, es imposible olvidar un estado. Y cuando el modelo cambia de estado, SwiftUI vuelve a calcular el `body` y cambia de vista.

**`Group`** agrupa vistas sin dibujar nada. Aquí sirve para poner `.navigationTitle` una sola vez, se muestre la vista que se muestre.

**`ContentUnavailableView`**, la pantalla de "aquí no hay nada" de la lección de listas, en su forma larga: un `Label` como título, una descripción y botones de acción.

**`.task { await modelo.cargar() }`** empieza la carga cuando aparece la pantalla. Si la persona se va antes de que termine, la tarea se cancela, la espera se interrumpe y el primer `catch` la recoge.

**`Reintentar`** usa el puente `Task { … }`, porque la acción de un botón no es `async`.

> [!consejo] Lo que nunca debe hacer un `body`
>
> El `body` describe la pantalla y nada más. Nunca empieces una descarga escribiendo `Task { … }` directamente en el `body`: SwiftUI lo calcula muchas veces, y cada vez empezaría una descarga nueva. El trabajo va en `.task`, en la acción de un botón o en el modelo.

> [!resumen] En resumen
>
> `.task { … }` lanza una tarea cuando la vista aparece y la cancela cuando desaparece; `.task(id:)` además la reinicia cuando cambia el valor. En la acción de un botón, `Task { … }` lanza una tarea que no depende de la vista. Para cargar datos, el modelo guarda un `enum` con los estados (cargando, listo con los datos, error con un mensaje) y un método `async` que pasa por ellos, tratando aparte la cancelación. La vista hace un `switch` sobre ese estado y muestra `ProgressView`, los datos o `ContentUnavailableView` con un botón para reintentar.

> [!ejercicio] Practica
>
> 1. Crea una vista con un `Toggle` "Mostrar cuenta atrás" y, debajo, `if mostrar { CuentaAtras() }`. Apaga el interruptor a mitad de la cuenta y vuelve a encenderlo. ¿Sigue por donde iba o empieza de nuevo? ¿Por qué?
> 2. Haz que `descargarFrutas` falle **siempre** y comprueba que la pantalla de error funciona tantas veces como pulses **Reintentar**.
> 3. Añade un cuarto estado a `Carga`, `.vacio`, para cuando la descarga devuelve una lista vacía, y muéstralo con su propio `ContentUnavailableView`. ¿Qué te dice Xcode antes de que lo añadas al `switch`?
> 4. Añade `.refreshable { await modelo.cargar() }` a la `List` para recargar arrastrando hacia abajo. ¿Qué pasa con la lista mientras recarga? ¿Cómo lo arreglarías para que siga visible?

> [!nota] Esta lección en Kotlin
>
> [Cargar datos sin congelar la pantalla](/cursos/kotlin/interfaces/cargar-datos.html): lo mismo con `LaunchedEffect`, `rememberCoroutineScope` y un `ViewModel` que carga con `viewModelScope` y una `sealed interface`.

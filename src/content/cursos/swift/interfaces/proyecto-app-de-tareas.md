---
titulo: "Proyecto: la app de tareas"
resumen: "Conviertes tu lista de tareas de la terminal en una app para iPhone, iPad y Mac. El modelo del módulo de objetos se queda tal cual; encima, un modelo `@Observable`, una lista con secciones, deslizar para borrar y una hoja para añadir tareas que muestra los errores del modelo."
minutos: 25
orden: 13
---

Al terminar el módulo de objetos te hice una promesa: cuando llegaras a SwiftUI, la terminal se sustituiría por pantallas con botones, pero `Tarea` y `ListaDeTareas` seguirían siendo los mismos. Ha llegado el momento de cumplirla. En este proyecto vas a convertir aquel programa en una **app de verdad**, que funciona en el iPhone, en el iPad y en el Mac.

No hay nada nuevo en esta lección. La novedad es ver cómo se combinan las piezas del módulo en una app completa.

## Qué hará la app

- Una lista con dos secciones: las tareas **pendientes**, ordenadas por prioridad, y las **completadas**.
- Tocar una tarea pendiente la marca como hecha.
- Deslizar una tarea la borra.
- Un botón **+** abre una hoja para escribir una tarea nueva y elegir su prioridad.
- Si la tarea está vacía o repetida, la hoja muestra el mensaje de error del modelo y no se cierra.
- Al pie, cuántas tareas llevas completadas.

## El proyecto

Crea un proyecto nuevo, **Multiplatform → App**, con el nombre `Tareas`, en `curso-swift/modulo-4`, y ajusta lo de siempre: iOS 18.0 y macOS 15.0, iPhone, iPad y Mac, y Swift 6. La app tendrá cinco archivos:

| Archivo | Qué contiene |
| --- | --- |
| `Modelo.swift` | El modelo del módulo de objetos, sin cambios |
| `ModeloDeTareas.swift` | El modelo `@Observable` que conecta la lista con las pantallas |
| `PantallaDeTareas.swift` | La pantalla principal y sus filas |
| `NuevaTarea.swift` | La hoja para añadir tareas |
| `TareasApp.swift` | El punto de partida (ya existe) |

Puedes borrar `ContentView.swift`: no la usarás.

## 1. El modelo, tal cual

Crea un archivo **Swift File** (no SwiftUI View) llamado `Modelo` y copia la parte de arriba de tu `tareas.swift` del módulo de objetos, todo lo que hay bajo `// MARK: - Modelo`, sin tocar una línea. Solo vas a **añadir** una extensión al final:

```swift title="Modelo.swift"
import Foundation

enum Prioridad: Int, CaseIterable {
    case baja = 1, media, alta

    var emoji: String {
        switch self {
        case .baja: "🟢"
        case .media: "🟡"
        case .alta: "🔴"
        }
    }
}

struct Tarea {
    let texto: String
    let prioridad: Prioridad
    var hecha = false
}

extension Tarea: CustomStringConvertible {
    var description: String {
        "\(hecha ? "✅" : "⬜") \(prioridad.emoji) \(texto)"
    }
}

enum ErrorDeLista: Error {
    case textoVacio
    case repetida
    case numeroNoValido

    var mensaje: String {
        switch self {
        case .textoVacio: "La tarea no puede estar vacía."
        case .repetida: "Esa tarea ya está en la lista."
        case .numeroNoValido: "Ese número no corresponde a ninguna tarea."
        }
    }
}

struct ListaDeTareas {
    private(set) var tareas: [Tarea] = []

    var completadas: Int {
        tareas.count(where: { $0.hecha })
    }

    var pendientesPorPrioridad: [Tarea] {
        tareas
            .filter { !$0.hecha }
            .sorted { $0.prioridad.rawValue > $1.prioridad.rawValue }
    }

    mutating func agregar(_ texto: String, prioridad: Prioridad) throws(ErrorDeLista) {
        guard !texto.isEmpty else { throw .textoVacio }
        guard !tareas.contains(where: { $0.texto == texto }) else { throw .repetida }
        tareas.append(Tarea(texto: texto, prioridad: prioridad))
    }

    mutating func completar(numero: Int) throws(ErrorDeLista) {
        let i = try indice(de: numero)
        tareas[i].hecha = true
    }

    mutating func borrar(numero: Int) throws(ErrorDeLista) -> Tarea {
        let i = try indice(de: numero)
        return tareas.remove(at: i)
    }

    private func indice(de numero: Int) throws(ErrorDeLista) -> Int {
        guard tareas.indices.contains(numero - 1) else { throw .numeroNoValido }
        return numero - 1
    }
}

// MARK: - Para las pantallas

extension Tarea: Identifiable {
    var id: String { texto }
}
```

La lista de SwiftUI necesita que cada tarea sea `Identifiable`. ¿Qué identidad usar? La regla del modelo ya la da: **no puede haber dos tareas con el mismo texto**, así que el texto sirve de `id`. La extensión lo añade sin tocar el tipo, justo para lo que se inventaron las extensiones.

## 2. El modelo de la pantalla

`ListaDeTareas` es un `struct` pensado para la terminal: cambia con métodos `mutating` y trabaja con **números de tarea**, contando desde 1, porque es lo que escribía la persona en el menú. Las pantallas, en cambio, trabajan con tareas: "completa esta". Un modelo `@Observable` hace de **adaptador** entre los dos mundos:

```swift title="ModeloDeTareas.swift"
import Foundation

@Observable
final class ModeloDeTareas {
    private(set) var lista = ListaDeTareas()

    var completadas: [Tarea] {
        lista.tareas.filter(\.hecha)
    }

    func agregar(_ texto: String, prioridad: Prioridad) throws(ErrorDeLista) {
        try lista.agregar(texto, prioridad: prioridad)
    }

    func completar(_ tarea: Tarea) {
        try? lista.completar(numero: numero(de: tarea))
    }

    func borrar(_ tarea: Tarea) {
        _ = try? lista.borrar(numero: numero(de: tarea))
    }

    private func numero(de tarea: Tarea) -> Int {
        (lista.tareas.firstIndex(where: { $0.id == tarea.id }) ?? -1) + 1
    }
}
```

- `lista` es la `ListaDeTareas` de siempre, guardada en un modelo `@Observable`. Cuando un método `mutating` la cambia, SwiftUI se entera y redibuja lo que la lea.
- `agregar` deja pasar el error tal cual (`throws(ErrorDeLista)`): la hoja de tarea nueva lo necesita para mostrar el mensaje.
- `completar` y `borrar` convierten la tarea en su número con `numero(de:)`, que busca su posición y le suma 1. Si no la encontrara, daría 0, un número que la lista rechaza.
- Aquí sí usamos `try?`: desde la pantalla solo se puede tocar una tarea que está en la lista, así que el error `numeroNoValido` no puede ocurrir. Y si ocurriera, lo correcto sería no hacer nada.
- `completadas` filtra las tareas hechas. `\.hecha` es una forma corta de `{ $0.hecha }`: una **ruta a una propiedad** (*key path*), que también se puede usar como función.

## 3. La pantalla principal

Crea un archivo **SwiftUI View** llamado `PantallaDeTareas`:

```swift title="PantallaDeTareas.swift"
import SwiftUI

struct PantallaDeTareas: View {
    @State private var modelo = ModeloDeTareas()
    @State private var mostrarNuevaTarea = false

    var body: some View {
        NavigationStack {
            List {
                if !modelo.lista.pendientesPorPrioridad.isEmpty {
                    Section("Pendientes") {
                        ForEach(modelo.lista.pendientesPorPrioridad) { tarea in
                            FilaDeTarea(tarea: tarea) {
                                modelo.completar(tarea)
                            }
                            .swipeActions {
                                Button("Borrar", systemImage: "trash", role: .destructive) {
                                    modelo.borrar(tarea)
                                }
                            }
                        }
                    }
                }
                if !modelo.completadas.isEmpty {
                    Section {
                        ForEach(modelo.completadas) { tarea in
                            FilaDeTarea(tarea: tarea) {}
                                .swipeActions {
                                    Button("Borrar", systemImage: "trash", role: .destructive) {
                                        modelo.borrar(tarea)
                                    }
                                }
                        }
                    } header: {
                        Text("Completadas")
                    } footer: {
                        Text("Completaste \(modelo.lista.completadas) de \(modelo.lista.tareas.count).")
                    }
                }
            }
            .overlay {
                if modelo.lista.tareas.isEmpty {
                    ContentUnavailableView(
                        "No hay tareas",
                        systemImage: "checklist",
                        description: Text("¡A descansar!")
                    )
                }
            }
            .navigationTitle("Mis tareas")
            .toolbar {
                Button("Nueva tarea", systemImage: "plus") {
                    mostrarNuevaTarea = true
                }
            }
            .sheet(isPresented: $mostrarNuevaTarea) {
                NuevaTarea { texto, prioridad throws(ErrorDeLista) in
                    try modelo.agregar(texto, prioridad: prioridad)
                }
            }
        }
    }
}

struct FilaDeTarea: View {
    let tarea: Tarea
    let alCompletar: () -> Void

    var body: some View {
        Button(action: alCompletar) {
            HStack {
                Image(systemName: tarea.hecha ? "checkmark.circle.fill" : "circle")
                    .foregroundStyle(tarea.hecha ? .green : .secondary)
                Text(tarea.texto)
                    .strikethrough(tarea.hecha)
                    .foregroundStyle(tarea.hecha ? .secondary : .primary)
                Spacer()
                Text(tarea.prioridad.emoji)
            }
        }
        .accessibilityLabel("\(tarea.texto), prioridad \(tarea.prioridad.nombre)\(tarea.hecha ? ", hecha" : "")")
    }
}

#Preview {
    PantallaDeTareas()
}
```

- **Las secciones** salen directamente del modelo del módulo de objetos: "Pendientes" usa `pendientesPorPrioridad`, que ya las ordenaba, y el pie usa `completadas` y `tareas.count`, como el mensaje de despedida de la terminal. Cada sección solo aparece si tiene algo.
- **`Section { … } header: { … } footer: { … }`** es la forma larga de `Section`, con un título arriba y un texto al pie.
- **Tocar una pendiente** llama a `modelo.completar`, y la tarea **salta** de sección: deja de estar en `pendientesPorPrioridad` y pasa a `completadas`. No has escrito nada para moverla; la pantalla solo sigue al modelo.
- **`.swipeActions`** añade botones que aparecen al deslizar la fila hacia la izquierda; con `role: .destructive`, un deslizamiento largo pulsa el botón directamente.
- **`FilaDeTarea`** recibe la tarea y una acción. En las completadas, la acción está vacía (`{}`): tocarlas no hace nada.
- **La hoja** recibe un closure que **puede lanzar** el error del modelo: `throws(ErrorDeLista)` dentro del closure lo declara.

## 4. La hoja de tarea nueva

```swift title="NuevaTarea.swift"
import SwiftUI

extension Prioridad {
    var nombre: String {
        switch self {
        case .baja: "Baja"
        case .media: "Media"
        case .alta: "Alta"
        }
    }
}

struct NuevaTarea: View {
    let alAgregar: (String, Prioridad) throws(ErrorDeLista) -> Void

    @Environment(\.dismiss) private var cerrar
    @State private var texto = ""
    @State private var prioridad = Prioridad.media
    @State private var error: ErrorDeLista?

    var body: some View {
        NavigationStack {
            Form {
                TextField("¿Qué tienes que hacer?", text: $texto)
                    .onSubmit(agregar)
                Picker("Prioridad", selection: $prioridad) {
                    ForEach(Prioridad.allCases, id: \.self) { opcion in
                        Text("\(opcion.emoji) \(opcion.nombre)").tag(opcion)
                    }
                }
                .pickerStyle(.segmented)
                if let error {
                    Text(error.mensaje)
                        .foregroundStyle(.red)
                }
            }
            .navigationTitle("Nueva tarea")
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Cancelar") {
                        cerrar()
                    }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Añadir", action: agregar)
                }
            }
        }
        .presentationDetents([.medium])
    }

    private func agregar() {
        do {
            try alAgregar(texto, prioridad)
            cerrar()
        } catch {
            self.error = error
        }
    }
}

#Preview {
    NuevaTarea { _, _ in }
}
```

- **`extension Prioridad`** le da a cada prioridad un nombre para la pantalla. El modelo solo tenía el emoji, que bastaba en la terminal. En lugar de cambiar el modelo, lo **ampliamos** desde fuera, en el archivo de la pantalla, que es quien lo necesita.
- **La hoja no valida nada.** El botón **Añadir** está siempre activo, y es el modelo quien decide: si la tarea está vacía o repetida, `alAgregar` lanza el error, el `catch` lo guarda en el estado `error` y la hoja muestra su `mensaje`, el mismo texto que salía en la terminal. Las reglas siguen viviendo en un solo sitio.
- **`if let error`** muestra el texto rojo solo si hay un error. Es la forma corta de `if let error = error`.
- Si todo va bien, la hoja se cierra con `cerrar()`.
- `#Preview { NuevaTarea { _, _ in } }` le pasa un closure que no hace nada, para poder verla sola.

## 5. El punto de partida

Por último, abre `TareasApp.swift` y cambia `ContentView()` por la pantalla nueva:

```swift title="TareasApp.swift"
import SwiftUI

@main
struct TareasApp: App {
    var body: some Scene {
        WindowGroup {
            PantallaDeTareas()
        }
    }
}
```

Ejecuta la app en un simulador de iPhone y en tu Mac. Añade "Comprar leche" con prioridad media, "Pagar la luz" con alta y "Regar las plantas" con baja: aparecen ordenadas, la roja arriba. Prueba con mala intención: añade una tarea vacía, repite "Comprar leche". Completa una, borra otra deslizando. No debería romperse nunca.

## Antes y después

| Terminal (módulo de objetos) | App (este módulo) |
| --- | --- |
| Un menú de texto con números | Una lista que se toca y se desliza |
| `readLine()` para escribir | Una hoja con un campo y un selector |
| `print` del mensaje de error | El mismo mensaje, en rojo, en la hoja |
| Las pendientes ordenadas al salir | Las pendientes ordenadas siempre a la vista |
| `Prioridad`, `Tarea`, `ListaDeTareas`, `ErrorDeLista` | **Los mismos**, más una extensión |

Esa última fila es la lección más importante del curso hasta ahora: como separaste el modelo de la interfaz, cambiar la terminal por una app no ha tocado ni una regla.

## Repasa qué usaste

- **Vistas** propias que reciben datos y acciones (`FilaDeTarea`, `NuevaTarea`).
- **Estado**: `@State` para lo de cada vista y un modelo `@Observable` para los datos de la app.
- **Controles**: `TextField`, `Picker` segmentado, botones con `role`.
- **Listas**: `List`, `ForEach`, `Section` con cabecera y pie, `.swipeActions`, `ContentUnavailableView`.
- **Navegación y hojas**: `NavigationStack`, `.toolbar`, `.sheet`, `@Environment(\.dismiss)`.
- **El modelo de los módulos anteriores**: errores tipados, `private(set)`, extensiones.

> [!ejercicio] Retos
>
> 1. Haz que tocar una tarea completada la vuelva a marcar como pendiente. Necesitarás un método nuevo en `ListaDeTareas` (el reto 1 del proyecto del módulo de objetos) y otro en `ModeloDeTareas`.
> 2. Muestra en la barra de navegación, como subtítulo o en el título, cuántas tareas quedan pendientes.
> 3. Añade a la barra un botón **Borrar completadas**, con una alerta de confirmación antes de borrar.
> 4. Haz que la hoja recuerde la última prioridad elegida para la siguiente tarea. ¿Dónde tiene que vivir ese dato para sobrevivir a que la hoja se cierre?
> 5. Si cierras la app, las tareas se pierden. ¿Por qué? (Lo arreglarás en el módulo de datos.)

> [!resumen] Fin del módulo
>
> Ya sabes construir pantallas con SwiftUI: vistas que describen la interfaz para unos datos, modificadores, pilas, estado con `@State` y *bindings*, controles, listas, navegación, hojas y alertas, modelos `@Observable` y datos que se cargan con `.task` sin congelar nada. Y has convertido tu programa de terminal en una app para iPhone, iPad y Mac sin tocar su modelo. En el siguiente módulo, tus apps aprenderán a **guardar datos** para que no se pierdan al cerrarlas, y a hablar con **internet**.

> [!nota] Esta lección en Kotlin
>
> [Proyecto: la app de tareas](/cursos/kotlin/interfaces/proyecto-app-de-tareas.html): la misma app en Android, con el modelo del módulo de objetos, un `ViewModel` y Jetpack Compose.

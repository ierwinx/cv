---
titulo: "Fechas, horas y colores"
resumen: "Elegir fechas y horas con `DatePicker` (en un rango, con o sin hora, compacto o en calendario), mostrarlas con `formatted` y `Text(_:format:)` en el idioma de cada persona, y elegir colores con `ColorPicker`."
minutos: 15
orden: 3
---

Una cita en el médico, un recordatorio, una reserva: muchas apps piden una **fecha**. Escribirla a mano en un campo de texto sería un desastre: ¿día y mes, o mes y día? ¿Con barras o con guiones? Por eso existen controles especiales para elegirla. En esta lección harás la pantalla para crear un evento en un calendario, con su fecha, su hora y un color.

## El evento

```swift title="NuevoEvento.swift"
import SwiftUI

struct NuevoEvento: View {
    @State private var titulo = ""
    @State private var fecha = Date.now
    @State private var todoElDia = false
    @State private var color = Color.orange

    var body: some View {
        Form {
            TextField("Título", text: $titulo)

            Section("Cuándo") {
                Toggle("Todo el día", isOn: $todoElDia)
                DatePicker("Fecha", selection: $fecha, in: Date.now..., displayedComponents: .date)
                if !todoElDia {
                    DatePicker("Hora", selection: $fecha, displayedComponents: .hourAndMinute)
                }
            }

            ColorPicker("Color", selection: $color, supportsOpacity: false)

            Section("Así quedará") {
                Label(titulo.isEmpty ? "Sin título" : titulo, systemImage: "circle.fill")
                    .foregroundStyle(color)
                if todoElDia {
                    Text(fecha, format: .dateTime.weekday(.wide).day().month(.wide))
                } else {
                    Text(fecha.formatted(date: .complete, time: .shortened))
                }
                Text(fecha, format: .relative(presentation: .named))
                    .foregroundStyle(.secondary)
            }
        }
    }
}

#Preview {
    NuevoEvento()
}
```

En el lienzo, toca la fecha: se abre un calendario flotante. Elige un día y mira cómo cambia el resumen de abajo. Prueba a elegir un día de ayer: no puedes.

## Un momento en el tiempo: `Date`

Para Swift, una fecha es un `Date`: un **momento exacto** en el tiempo, con día, hora, minutos y segundos. `Date.now` es el momento actual.

Fíjate en que los dos `DatePicker` están enlazados al **mismo** `@State`, `fecha`. Un `Date` siempre lleva día y hora, así que no hacen falta dos variables: el primer control cambia el día, sin tocar la hora, y el segundo cambia la hora, sin tocar el día.

## Elegir la fecha: `DatePicker`

```swift
DatePicker("Fecha", selection: $fecha, in: Date.now..., displayedComponents: .date)
```

- El texto es la etiqueta, y `selection` el *binding* al `Date`, como en cualquier control.
- **`in: Date.now...`** limita las fechas: desde ahora en adelante. Es un **rango abierto**, sin final, como los que usaste para recortar *arrays* (`lista[2...]`). Para fechas pasadas: `...Date.now`.
- **`displayedComponents`** elige qué se puede cambiar: `.date` (el día), `.hourAndMinute` (la hora) o los dos: `[.date, .hourAndMinute]`. Si lo omites, son los dos.

Igual que el `Picker`, el `DatePicker` tiene estilos:

| Estilo | Cómo se ve |
| --- | --- |
| `.compact` | El valor en un botón; al tocarlo se abre un calendario flotante. Es el normal en un `Form` |
| `.graphical` | El calendario completo, siempre a la vista |
| `.wheel` | Las ruedas de siempre del iPhone (solo iPhone y iPad) |

## Mostrar fechas: `formatted` y `format`

Una fecha no se puede poner en un `Text` así, sin más: hay que **formatearla**, convertirla en texto. Lo bueno es que no tienes que decidir el orden ni el idioma: Swift usa el del dispositivo. La misma fecha se lee "sábado, 6 de diciembre de 2026" en un iPhone en español y "Saturday, December 6, 2026" en uno en inglés.

Hay tres formas:

```swift
fecha.formatted(date: .complete, time: .shortened)
```

**`formatted(date:time:)`** devuelve un `String` con estilos ya hechos. Para la fecha: `.omitted` (nada), `.numeric` ("6/12/2026"), `.abbreviated` ("6 dic 2026"), `.long` ("6 de diciembre de 2026") o `.complete` (con el día de la semana). Para la hora: `.omitted`, `.shortened` ("18:30") o `.standard` (con segundos).

```swift
Text(fecha, format: .dateTime.weekday(.wide).day().month(.wide))
```

**`.dateTime`** te deja elegir **qué partes** mostrar, una a una: aquí el día de la semana completo (`.wide`), el número del día y el mes completo: "sábado, 6 de diciembre". Swift las pone en el orden correcto para cada idioma. `Text(_:format:)` hace lo mismo que `formatted`, pero directamente en la vista.

```swift
Text(fecha, format: .relative(presentation: .named))
```

**`.relative`** la describe en relación con ahora: "mañana", "dentro de 3 días", "hace 2 horas". Con `.named` usa palabras como "mañana" o "ayer" cuando puede.

## Elegir un color: `ColorPicker`

```swift
ColorPicker("Color", selection: $color, supportsOpacity: false)
```

Muestra un círculo con el color elegido; al tocarlo se abre el selector de colores del sistema, con una cuadrícula, un espectro y hasta un cuentagotas para copiar un color de la pantalla. Se enlaza a un `Color`.

`supportsOpacity: false` quita el control de transparencia, que para una etiqueta no tiene sentido.

En el resumen, el `Label` con el icono `circle.fill` usa `.foregroundStyle(color)`: el punto (y el texto) se pintan del color elegido.

> [!resumen] En resumen
>
> Un `Date` es un momento exacto, con día y hora; `Date.now` es el actual. `DatePicker("…", selection: $fecha)` lo elige, con `in:` para limitar el rango (`Date.now...`) y `displayedComponents` para elegir día, hora o los dos; sus estilos son `.compact`, `.graphical` y `.wheel`. Para mostrarlo, `formatted(date:time:)`, `.dateTime` con las partes que quieras o `.relative`: todos usan el idioma del dispositivo. `ColorPicker` elige un `Color` con el selector del sistema.

> [!ejercicio] Practica
>
> 1. Pon `.datePickerStyle(.graphical)` en el `DatePicker` de la fecha. ¿Dónde lo ves mejor, en el iPhone o en el Mac?
> 2. Limita la fecha a los próximos 30 días. (Pista: `Date.now.addingTimeInterval(30 * 24 * 60 * 60)` es dentro de 30 días, en segundos; el rango es `Date.now...enUnMes`.)
> 3. Muestra en el resumen solo la hora, con `.dateTime.hour().minute()`.
> 4. Añade un segundo `DatePicker`, "Termina", que no deje elegir una fecha anterior a la de inicio.
> 5. Cambia el idioma de la vista previa con `.environment(\.locale, Locale(identifier: "en"))` y mira cómo cambian las fechas.

> [!nota] Esta lección en Kotlin
>
> [Fechas, horas y colores](/cursos/kotlin/interfaces-a-fondo/fechas-y-colores.html): el mismo evento con `DatePickerDialog`, `TimePickerDialog` y las clases `LocalDate` y `LocalTime` de Java. Compose no tiene selector de colores: allí lo harás con una fila de círculos.

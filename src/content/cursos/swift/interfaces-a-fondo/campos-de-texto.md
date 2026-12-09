---
titulo: "Campos de texto a fondo"
resumen: "Contraseñas con `SecureField`, el teclado adecuado para cada dato, pasar de un campo a otro con `@FocusState` y `.onSubmit`, y textos largos con `TextField(axis: .vertical)` y `TextEditor`. También, `#if os(iOS)` para lo que solo existe en el iPhone y el iPad."
minutos: 17
orden: 1
---

En el módulo anterior escribiste en un `TextField` y nada más. Pero piensa en la pantalla para entrar en cualquier app: el correo abre un teclado con **@**, la contraseña se escribe con puntos, al pulsar **Siguiente** el cursor salta solo al campo de abajo y el llavero de tu iPhone ofrece rellenar la contraseña. Todo eso son detalles de los campos de texto, y en esta lección los aprenderás todos.

## El proyecto del módulo

Crea un proyecto nuevo, como en el módulo anterior: **File → New → Project… → Multiplatform → App**, con el nombre `MasInterfaces`, guardado en `curso-swift/modulo-5`. Después:

1. **Minimum Deployments**: iOS 18.0 y macOS 15.0.
2. **Supported Destinations**: iPhone, iPad y Mac.
3. **Build Settings → Swift Language Version**: Swift 6.

Cada ejemplo del módulo va en su propio archivo (**File → New → File from Template… → SwiftUI View**), con su vista previa.

## Iniciar sesión

```swift title="InicioDeSesion.swift"
import SwiftUI

struct InicioDeSesion: View {
    enum Campo {
        case correo, contrasena
    }

    @State private var correo = ""
    @State private var contrasena = ""
    @State private var mostrarContrasena = false
    @State private var mensaje = ""
    @FocusState private var campoActivo: Campo?

    private var datosValidos: Bool {
        correo.contains("@") && contrasena.count >= 8
    }

    var body: some View {
        Form {
            Section("Tu cuenta") {
                TextField("Correo", text: $correo)
                    .textContentType(.emailAddress)
                    .autocorrectionDisabled()
                    #if os(iOS)
                    .keyboardType(.emailAddress)
                    .textInputAutocapitalization(.never)
                    #endif
                    .focused($campoActivo, equals: .correo)
                    .submitLabel(.next)
                    .onSubmit {
                        campoActivo = .contrasena
                    }

                HStack {
                    Group {
                        if mostrarContrasena {
                            TextField("Contraseña", text: $contrasena)
                        } else {
                            SecureField("Contraseña", text: $contrasena)
                        }
                    }
                    .textContentType(.password)
                    .focused($campoActivo, equals: .contrasena)
                    .submitLabel(.go)
                    .onSubmit(entrar)

                    Button(mostrarContrasena ? "Ocultar" : "Mostrar",
                           systemImage: mostrarContrasena ? "eye.slash" : "eye") {
                        mostrarContrasena.toggle()
                    }
                    .labelStyle(.iconOnly)
                    .buttonStyle(.borderless)
                }
            }

            Section {
                Button("Entrar", action: entrar)
                    .disabled(!datosValidos)
            } footer: {
                Text(mensaje)
            }
        }
    }

    private func entrar() {
        guard datosValidos else {
            mensaje = "Revisa el correo y la contraseña (mínimo 8 caracteres)."
            return
        }
        campoActivo = nil
        mensaje = "¡Hola, \(correo)!"
    }
}

#Preview {
    InicioDeSesion()
}
```

Ejecútalo en el simulador del iPhone, no en el lienzo: el lienzo no muestra el teclado en pantalla. Si el simulador tampoco lo muestra, pulsa <kbd>⌘</kbd> <kbd>K</kbd> (**I/O → Keyboard → Toggle Software Keyboard**). Escribe un correo, pulsa **Siguiente** en el teclado y verás que el cursor salta a la contraseña.

## Contraseñas: `SecureField`

```swift
SecureField("Contraseña", text: $contrasena)
```

Funciona igual que un `TextField`, con un *binding* a un `String`, pero muestra **puntos** en lugar de letras. Además, el sistema lo trata con cuidado: no deja copiar su texto ni lo guarda en el autocorrector.

Para el botón del ojo, la vista elige entre dos campos con un `if`: un `TextField` cuando la contraseña está visible y un `SecureField` cuando no. Los dos comparten el mismo `@State`, así que el texto no se pierde al cambiar. `Group` agrupa los dos para ponerles los mismos modificadores una sola vez, como viste en la lección de cargar datos.

`Button(_:systemImage:)` con `.labelStyle(.iconOnly)` muestra solo el icono, pero guarda el texto ("Mostrar" u "Ocultar") para VoiceOver. `.buttonStyle(.borderless)` hace falta dentro de un `Form`: sin él, tocar **cualquier parte** de la fila pulsaría el botón.

## El teclado adecuado

Cada dato merece su teclado. Con estos modificadores, el sistema sabe qué estás pidiendo:

| Modificador | Qué hace |
| --- | --- |
| `.textContentType(.emailAddress)` | Dice **qué** es el dato. El sistema ofrece rellenarlo: tu correo, o la contraseña del llavero con `.password` |
| `.autocorrectionDisabled()` | Apaga el autocorrector, que en un correo solo estorba |
| `.keyboardType(.emailAddress)` | Teclado con **@** y **.** a mano. Hay otros: `.numberPad`, `.phonePad`, `.URL`, `.decimalPad` |
| `.textInputAutocapitalization(.never)` | No pone mayúscula a la primera letra |
| `.submitLabel(.next)` | Cambia el texto de la tecla <kbd>Intro</kbd>: **Siguiente**, **Ir**, **Buscar**, **Listo**… |

Con `.textContentType(.password)` y un correo, el llavero de iCloud ofrece la contraseña guardada para tu app, y al crear una cuenta (`.newPassword`) propone una contraseña segura.

## Lo que solo existe en el iPhone: `#if os(iOS)`

El Mac no tiene teclado en pantalla, así que `.keyboardType` y `.textInputAutocapitalization` **no existen** en macOS. Como el proyecto compila para los dos sistemas, Xcode daría un error en el Mac: `Value of type 'TextField<Text>' has no member 'keyboardType'`.

La solución es la **compilación condicional**:

```swift
#if os(iOS)
.keyboardType(.emailAddress)
.textInputAutocapitalization(.never)
#endif
```

Lo que hay entre `#if os(iOS)` y `#endif` solo se compila para iOS (y iPadOS, que para Swift es iOS). En el Mac, esas líneas no existen. No es un `if` normal: no se decide al ejecutar la app, sino **al compilar**. Existen también `os(macOS)`, `os(watchOS)`… y `#else` para el caso contrario.

## Pasar de un campo a otro: `@FocusState`

El **foco** es el campo donde está el cursor, el que recibe lo que escribes. Para controlarlo desde código:

```swift
enum Campo {
    case correo, contrasena
}

@FocusState private var campoActivo: Campo?
```

1. Un `enum` con un caso por campo. Va dentro de la vista porque solo ella lo usa.
2. **`@FocusState`** guarda qué campo tiene el foco. Es opcional: `nil` significa que ninguno, y el teclado se esconde.
3. **`.focused($campoActivo, equals: .correo)`** une cada campo con su caso. Funciona en los dos sentidos: si tocas el campo del correo, `campoActivo` pasa a ser `.correo`; si escribes `campoActivo = .contrasena`, el cursor salta a la contraseña.
4. **`.onSubmit { … }`** se ejecuta cuando la persona pulsa <kbd>Intro</kbd> en ese campo. En el correo, mueve el foco a la contraseña; en la contraseña, intenta entrar.

En `entrar()`, `campoActivo = nil` quita el foco y esconde el teclado. Fíjate también en `.onSubmit(entrar)`: en lugar de un closure, le pasas el **nombre de la función**, porque `entrar` ya es una función sin parámetros que no devuelve nada, justo lo que pide `.onSubmit`.

> [!consejo] Una pantalla, un `@FocusState`
>
> Con un `enum` puedes controlar todos los campos de una pantalla con una sola propiedad. Si solo tienes un campo, basta un `Bool`: `@FocusState private var escribiendo: Bool` y `.focused($escribiendo)`.

## Textos largos

```swift title="ResenaDeLibro.swift"
import SwiftUI

struct ResenaDeLibro: View {
    @State private var titulo = ""
    @State private var resena = ""
    private let limite = 200

    var body: some View {
        Form {
            TextField("Título del libro", text: $titulo)

            Section {
                TextField("¿Qué te pareció?", text: $resena, axis: .vertical)
                    .lineLimit(4...8)
                    .onChange(of: resena) {
                        if resena.count > limite {
                            resena = String(resena.prefix(limite))
                        }
                    }
            } header: {
                Text("Reseña")
            } footer: {
                Text("\(resena.count) de \(limite) caracteres")
            }
        }
    }
}

#Preview {
    ResenaDeLibro()
}
```

- **`axis: .vertical`** convierte el campo en uno de **varias líneas**: crece hacia abajo mientras escribes. <kbd>Intro</kbd> añade un salto de línea en lugar de enviar.
- **`.lineLimit(4...8)`** le da un alto mínimo de 4 líneas y máximo de 8. A partir de ahí, el texto se desplaza dentro del campo.
- **`.onChange(of: resena) { … }`** ejecuta el closure **cada vez que cambia** el valor. Aquí recorta el texto si pasa del límite: `prefix(limite)` toma los primeros 200 caracteres. La persona puede seguir tecleando, pero no pasa de 200.
- El pie de la sección cuenta los caracteres, y se actualiza con cada letra porque depende del `@State`.

> [!nota] `TextEditor`
>
> Para textos muy largos, como el cuerpo de una nota, existe `TextEditor(text: $texto)`: un área de texto que ocupa todo el espacio que le des, con desplazamiento propio. No tiene *placeholder*. Si tu texto cabe en unas pocas líneas, como esta reseña, `TextField(axis: .vertical)` se ve mejor.

> [!resumen] En resumen
>
> `SecureField` pide contraseñas con puntos. `.textContentType` dice qué dato es para que el sistema lo rellene; `.keyboardType`, `.autocorrectionDisabled()`, `.textInputAutocapitalization` y `.submitLabel` ajustan el teclado. Lo que solo existe en iOS va entre `#if os(iOS)` y `#endif`. `@FocusState` con un `enum` y `.focused($foco, equals: …)` controlan dónde está el cursor; `.onSubmit` reacciona a <kbd>Intro</kbd>. Para varias líneas, `TextField(axis: .vertical)` con `.lineLimit`, o `TextEditor`. `.onChange(of:)` ejecuta código cada vez que cambia un valor.

> [!ejercicio] Practica
>
> 1. Añade un tercer campo, "Repite la contraseña", con su caso en `Campo`, y que **Entrar** solo se active si las dos coinciden.
> 2. Haz que el botón del ojo no aparezca mientras la contraseña está vacía.
> 3. Añade a `ResenaDeLibro` un campo "Páginas" con `.keyboardType(.numberPad)`. ¿Qué tienes que hacer para que compile también en el Mac?
> 4. En la reseña, pon el contador en rojo cuando falten menos de 20 caracteres para el límite.
> 5. Cambia el `TextField` de la reseña por un `TextEditor` con `.frame(height: 150)`. ¿Qué diferencias notas?

> [!nota] Esta lección en Kotlin
>
> [Campos de texto a fondo](/cursos/kotlin/interfaces-a-fondo/campos-de-texto.html): lo mismo con `OutlinedSecureTextField`, `KeyboardOptions`, `FocusRequester` y `TextFieldLineLimits.MultiLine`. Allí el límite de caracteres se pone con una `InputTransformation`, y no hace falta compilación condicional: solo hay un sistema.

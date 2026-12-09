---
titulo: "Campos de texto a fondo"
resumen: "Contraseñas con `OutlinedSecureTextField`, el teclado adecuado para cada dato con `KeyboardOptions`, pasar de un campo a otro con `FocusRequester`, el autocompletado y textos largos con `TextFieldLineLimits.MultiLine`, con un límite de caracteres gracias a una `InputTransformation`."
minutos: 17
orden: 1
---

En el módulo anterior escribiste en un `OutlinedTextField` y nada más. Pero piensa en la pantalla para entrar en cualquier app: el correo abre un teclado con **@**, la contraseña se escribe con puntos, al pulsar **Siguiente** el cursor salta solo al campo de abajo y el gestor de contraseñas de Google ofrece rellenarla. Todo eso son detalles de los campos de texto, y en esta lección los aprenderás todos.

## El proyecto del módulo

Crea un proyecto nuevo, como en el módulo anterior: **New Project → Empty Activity**, con el nombre `MasInterfaces`, guardado en `curso-kotlin/modulo-5`, **Minimum SDK** en API 35 y **Kotlin DSL**. El paquete será algo como `com.tunombre.masinterfaces`, y el tema, `MasInterfacesTheme`.

Cada lección va en su propio paquete, con un archivo por ejemplo y su vista previa. Crea el paquete `campos`.

Para esta lección necesitas dos iconos (**New → Vector Asset**, como en el módulo anterior): `visibility` con el nombre `ojo` y `visibility off` con el nombre `ojo_tachado`.

## Iniciar sesión

```kotlin title="InicioDeSesion.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextObfuscationMode
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.masinterfaces.R
import com.tunombre.masinterfaces.ui.theme.MasInterfacesTheme

@Composable
fun InicioDeSesion(modifier: Modifier = Modifier) {
    val correo = rememberTextFieldState()
    val contrasena = rememberTextFieldState()
    var mostrarContrasena by rememberSaveable { mutableStateOf(false) }
    var mensaje by rememberSaveable { mutableStateOf("") }
    val focoContrasena = remember { FocusRequester() }
    val gestorDeFoco = LocalFocusManager.current

    val datosValidos = "@" in correo.text && contrasena.text.length >= 8

    fun entrar() {
        if (!datosValidos) {
            mensaje = "Revisa el correo y la contraseña (mínimo 8 caracteres)."
            return
        }
        gestorDeFoco.clearFocus()
        mensaje = "¡Hola, ${correo.text}!"
    }

    Column(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        Text("Tu cuenta", style = MaterialTheme.typography.titleLarge)

        OutlinedTextField(
            state = correo,
            label = { Text("Correo") },
            lineLimits = TextFieldLineLimits.SingleLine,
            keyboardOptions = KeyboardOptions(
                keyboardType = KeyboardType.Email,
                autoCorrectEnabled = false,
                imeAction = ImeAction.Next
            ),
            onKeyboardAction = { focoContrasena.requestFocus() },
            modifier = Modifier
                .fillMaxWidth()
                .semantics { contentType = ContentType.EmailAddress }
        )

        OutlinedSecureTextField(
            state = contrasena,
            label = { Text("Contraseña") },
            textObfuscationMode = if (mostrarContrasena) TextObfuscationMode.Visible
            else TextObfuscationMode.RevealLastTyped,
            trailingIcon = {
                IconButton(onClick = { mostrarContrasena = !mostrarContrasena }) {
                    Icon(
                        painterResource(if (mostrarContrasena) R.drawable.ojo_tachado else R.drawable.ojo),
                        contentDescription = if (mostrarContrasena) "Ocultar" else "Mostrar"
                    )
                }
            },
            keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
            onKeyboardAction = { entrar() },
            modifier = Modifier
                .fillMaxWidth()
                .focusRequester(focoContrasena)
                .semantics { contentType = ContentType.Password }
        )

        Button(onClick = { entrar() }, enabled = datosValidos) {
            Text("Entrar")
        }

        Text(mensaje)
    }
}

@Preview(showBackground = true)
@Composable
fun InicioDeSesionPreview() {
    MasInterfacesTheme {
        InicioDeSesion()
    }
}
```

Para ver el teclado tienes que ejecutarlo en el emulador: cambia `setContent` en `MainActivity` para que muestre `InicioDeSesion(Modifier.padding(innerPadding))`, como hacías en el módulo anterior. Escribe un correo, pulsa **Siguiente** en el teclado y verás que el cursor salta a la contraseña.

## Contraseñas: `OutlinedSecureTextField`

```kotlin
OutlinedSecureTextField(
    state = contrasena,
    label = { Text("Contraseña") },
    textObfuscationMode = TextObfuscationMode.RevealLastTyped
)
```

Funciona igual que un `OutlinedTextField`, con un `TextFieldState`, pero muestra **puntos** en lugar de letras. Además, el sistema lo trata con cuidado: abre el teclado de contraseñas, no deja copiar su texto y no lo guarda en las sugerencias del teclado. (También existe `SecureTextField`, con fondo relleno.)

**`textObfuscationMode`** decide cómo se esconde el texto:

- `RevealLastTyped`: muestra un momento la última letra que escribiste y después la tapa. Es lo normal en Android.
- `Hidden`: todo con puntos, siempre.
- `Visible`: todo a la vista.

El botón del ojo solo cambia ese modo según el estado `mostrarContrasena`. No hace falta cambiar de campo: es el mismo, con el mismo texto. El botón va en **`trailingIcon`**, el hueco que tienen los campos de Material a la derecha (a la izquierda está `leadingIcon`).

## El teclado adecuado: `KeyboardOptions`

Cada dato merece su teclado. `KeyboardOptions` le dice al teclado qué estás pidiendo:

| Opción | Qué hace |
| --- | --- |
| `keyboardType = KeyboardType.Email` | Teclado con **@** y **.** a mano. Hay otros: `Number`, `Phone`, `Uri`, `Decimal`… |
| `autoCorrectEnabled = false` | Apaga el autocorrector, que en un correo solo estorba |
| `capitalization = KeyboardCapitalization.Sentences` | Pone mayúscula al empezar cada frase (`Words` en cada palabra, `None` en ninguna) |
| `imeAction = ImeAction.Next` | Cambia la tecla <kbd>Intro</kbd>: **Siguiente**, **Ir** (`Go`), **Buscar** (`Search`), **Listo** (`Done`)… |

**`onKeyboardAction`** se ejecuta cuando la persona pulsa esa tecla. En el correo, mueve el foco a la contraseña; en la contraseña, intenta entrar.

## El autocompletado: `contentType`

```kotlin
modifier = Modifier.semantics { contentType = ContentType.EmailAddress }
```

`contentType` dice **qué** es el dato. Con él, el servicio de autocompletado de Android (el gestor de contraseñas de Google, por ejemplo) ofrece rellenar el campo: tu correo, o la contraseña guardada con `ContentType.Password`. Al crear una cuenta, `ContentType.NewPassword` le pide que proponga una contraseña segura. `semantics` es el modificador con el que describes un composable para el sistema; lo verás a fondo en la lección de accesibilidad.

## Pasar de un campo a otro: `FocusRequester`

El **foco** es el campo donde está el cursor, el que recibe lo que escribes. Para moverlo desde código:

```kotlin
val focoContrasena = remember { FocusRequester() }

// En el campo de la contraseña:
modifier = Modifier.focusRequester(focoContrasena)

// Para mover el cursor ahí:
focoContrasena.requestFocus()
```

1. Un **`FocusRequester`** es un mando a distancia para el foco de un campo. Se crea con `remember`, para que sea siempre el mismo.
2. **`Modifier.focusRequester(…)`** lo conecta con el campo.
3. **`requestFocus()`** lleva el cursor a ese campo.

Para **quitar** el foco y esconder el teclado, usa el gestor de foco de la pantalla: `LocalFocusManager.current` lo da, y `clearFocus()` lo quita de donde esté. Aunque lleva `Local` delante, no es una función rara: es una forma de obtener datos del entorno, que aprenderás en la lección del entorno.

Como el `agregar()` de la [app de la compra](/cursos/kotlin/interfaces/el-modelo-de-la-pantalla.html), `entrar()` es una **función local**: puede usar las variables del composable (`correo`, `mensaje`…), y la usan dos sitios, la tecla **Ir** y el botón **Entrar**.

## Textos largos

```kotlin title="ResenaDeLibro.kt"
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.InputTransformation
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.maxLength
import androidx.compose.foundation.text.input.rememberTextFieldState
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.tooling.preview.Preview
import androidx.compose.ui.unit.dp
import com.tunombre.masinterfaces.ui.theme.MasInterfacesTheme

private const val LIMITE = 200

@Composable
fun ResenaDeLibro(modifier: Modifier = Modifier) {
    val titulo = rememberTextFieldState()
    val resena = rememberTextFieldState()

    Column(
        modifier = modifier.padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        OutlinedTextField(
            state = titulo,
            label = { Text("Título del libro") },
            lineLimits = TextFieldLineLimits.SingleLine,
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            modifier = Modifier.fillMaxWidth()
        )

        OutlinedTextField(
            state = resena,
            label = { Text("¿Qué te pareció?") },
            lineLimits = TextFieldLineLimits.MultiLine(minHeightInLines = 4, maxHeightInLines = 8),
            inputTransformation = InputTransformation.maxLength(LIMITE),
            keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
            supportingText = { Text("${resena.text.length} de $LIMITE caracteres") },
            modifier = Modifier.fillMaxWidth()
        )
    }
}

@Preview(showBackground = true)
@Composable
fun ResenaDeLibroPreview() {
    MasInterfacesTheme {
        ResenaDeLibro()
    }
}
```

- **`TextFieldLineLimits.MultiLine(minHeightInLines = 4, maxHeightInLines = 8)`** convierte el campo en uno de **varias líneas**, con un alto mínimo de 4 y máximo de 8. A partir de ahí, el texto se desplaza dentro del campo. <kbd>Intro</kbd> añade un salto de línea.
- **`inputTransformation`** pasa por un filtro **cada cambio** que hace la persona antes de aceptarlo. `InputTransformation.maxLength(LIMITE)` rechaza lo que pase de 200 caracteres: puedes seguir tecleando, pero no entra nada más. Como el filtro actúa antes de cambiar el texto, nunca llega a haber 201.
- **`supportingText`** es el texto pequeño de debajo del campo. Aquí cuenta los caracteres, y se actualiza con cada letra porque lee `resena.text`.
- `private const val LIMITE` es una **constante** que se conoce al compilar, como el `IVA` de la lección de [propiedades](/cursos/kotlin/objetos/propiedades.html). Esta vez no va en un `companion object`, sino suelta en el archivo: `private` hace que solo la vea este archivo.

> [!resumen] En resumen
>
> `OutlinedSecureTextField` pide contraseñas, y `textObfuscationMode` decide cómo se esconden. `KeyboardOptions` ajusta el teclado (`keyboardType`, `autoCorrectEnabled`, `capitalization`, `imeAction`) y `onKeyboardAction` reacciona a la tecla de acción. `Modifier.semantics { contentType = … }` dice qué dato es para que se autocomplete. `FocusRequester` con `Modifier.focusRequester` y `requestFocus()` mueve el cursor; `LocalFocusManager.current.clearFocus()` lo quita. Para varias líneas, `TextFieldLineLimits.MultiLine`; para limitar lo que se escribe, una `InputTransformation` como `maxLength`.

> [!ejercicio] Practica
>
> 1. Añade un tercer campo, "Repite la contraseña", y que **Entrar** solo se active si las dos coinciden. Necesitarás otro `FocusRequester`.
> 2. Haz que el botón del ojo no aparezca mientras la contraseña está vacía. (Pista: `trailingIcon` acepta `null`.)
> 3. Añade a `ResenaDeLibro` un campo "Páginas" que abra el teclado numérico.
> 4. Pon el contador de la reseña en rojo cuando falten menos de 20 caracteres para el límite. (Pista: `MaterialTheme.colorScheme.error`.)
> 5. Cambia `RevealLastTyped` por `Hidden` y escribe una contraseña. ¿Cuál te parece más cómoda? ¿Y más segura?

> [!nota] Esta lección en Swift
>
> [Campos de texto a fondo](/cursos/swift/interfaces-a-fondo/campos-de-texto.html): lo mismo con `SecureField`, `.keyboardType`, `@FocusState` y `TextField(axis: .vertical)`. Allí el límite de caracteres se pone con `.onChange`, y lo que solo existe en el iPhone se compila aparte con `#if os(iOS)`.

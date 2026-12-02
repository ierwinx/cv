---
titulo: "Instalar Xcode"
resumen: "Instalas Xcode desde el App Store, descargas el simulador de iPhone y compruebas en la terminal que `swift` responde."
minutos: 12
orden: 2
---

Para programar en Swift solo necesitas una herramienta: **Xcode**. Es gratuita, la hace Apple y lo trae todo: el compilador de Swift, un editor de código, los simuladores de iPhone y iPad y lo necesario para publicar en el App Store.

## Qué instala Xcode exactamente

| Pieza | Para qué la usarás |
| --- | --- |
| El compilador `swiftc` | Traduce tu código a un programa ejecutable. |
| La orden `swift` | Ejecuta archivos sueltos y abre una consola para probar código. La usarás en las primeras lecciones. |
| El editor | Donde escribirás todo a partir de los proyectos. Colorea el código, te sugiere nombres y marca los errores mientras tecleas. |
| Los simuladores | Un iPhone y un iPad "de mentira" que corren en tu Mac para probar tus apps sin tener el aparato. |

## Paso 1: descargar Xcode

1. Abre el **App Store** de tu Mac y busca **Xcode**.
2. Pulsa **Obtener** y después **Instalar**. Te pedirá tu contraseña de Apple ID.
3. Espera. Xcode pesa varios gigas y la instalación tarda; es normal que se quede un buen rato en el mismo punto.

> [!aviso] Espacio en disco
>
> Entre Xcode, los simuladores y los archivos que genera al compilar, ocupa con facilidad 30 o 40 GB. Antes de empezar, mira en **Ajustes del Sistema → General → Almacenamiento** que tienes espacio libre de sobra.

> [!nota] Si el App Store dice que tu macOS es demasiado antiguo
>
> Cada versión de Xcode necesita una versión reciente de macOS. Si tu Mac no cumple, el App Store no te dejará instalarlo y te dirá cuál necesitas. Actualiza macOS desde **Ajustes del Sistema → General → Actualización de software** y vuelve a intentarlo.

## Paso 2: el primer arranque

Abre Xcode desde la carpeta **Aplicaciones** o con Spotlight (<kbd>⌘</kbd> + <kbd>Espacio</kbd> y escribe "Xcode").

1. Te pedirá aceptar la licencia y tu contraseña del Mac para instalar unos componentes adicionales. Acepta.
2. Después te preguntará **para qué plataformas** quieres desarrollar. macOS viene incluido siempre. **Marca también iOS**: así descargará el simulador de iPhone y iPad, que necesitarás en la última lección de este módulo.
3. Cuando termine verás la ventana de bienvenida de Xcode. Por ahora ciérrala: la usaremos en unas lecciones.

> [!consejo] Si te saltaste el simulador de iOS
>
> No pasa nada. Puedes descargarlo cuando quieras desde **Xcode → Settings… → Components** (en algunas versiones se llama *Platforms*), pulsando **Get** junto a iOS.

## Paso 3: comprobar que funciona

Abre la app **Terminal** (está en **Aplicaciones → Utilidades**, o búscala con Spotlight). No te preocupes si nunca la has usado: la siguiente lección va justo de eso. Por ahora escribe esto y pulsa <kbd>Intro</kbd>:

```bash
swift --version
```

Deberías ver algo parecido a esto. Los números exactos dependen de tu versión de Xcode; lo importante es que después de `Apple Swift version` aparezca un número que empiece por **6**:

```salida
swift-driver version: 1.x.x Apple Swift version 6.x.x (swiftlang-6.x.x.x.x clang-xxxx.x.x.x)
Target: arm64-apple-macosxx.x.x
```

Si lo ves, ya tienes Swift funcionando.

## Si algo falla

> [!error] xcrun: error: invalid active developer path
>
> La terminal no sabe dónde está Xcode. Pasa en Macs que tuvieron instaladas las herramientas de línea de comandos por separado. Díselo tú con esta orden (te pedirá la contraseña del Mac; al escribirla no se ve nada, es normal):
>
> ```bash
> sudo xcode-select --switch /Applications/Xcode.app
> ```

> [!error] La versión que sale empieza por 5
>
> Tienes un Xcode antiguo o la terminal está usando unas herramientas viejas. Primero actualiza Xcode desde el App Store. Si sigue igual, ejecuta la orden del error anterior para que la terminal use el Xcode que acabas de actualizar.

Para comprobar qué Xcode está usando la terminal en cualquier momento:

```bash
xcode-select -p
```

```salida
/Applications/Xcode.app/Contents/Developer
```

## ¿Necesito pagar la cuenta de desarrollador?

**No, para nada de lo que harás en este curso hasta el momento de publicar.** Puedes programar, usar los simuladores e incluso instalar tus apps en tu propio iPhone con un Apple ID normal y gratuito. La cuota anual del Apple Developer Program solo hace falta para publicar en el App Store, y llegaremos a eso al final.

> [!resumen] En resumen
>
> Xcode se instala desde el App Store y trae el compilador de Swift, el editor y los simuladores. En el primer arranque marca iOS para descargar el simulador. `swift --version` en la terminal debe responder con una versión que empiece por 6.

> [!ejercicio] Comprueba tu instalación
>
> 1. Ejecuta `swift --version` y apunta qué versión de Swift tienes.
> 2. Ejecuta `xcode-select -p` y confirma que apunta dentro de `Xcode.app`.
> 3. Abre Xcode, ve a **Xcode → Settings…** y busca la pestaña donde aparecen las plataformas descargadas. Comprueba que iOS está ahí.

> [!nota] Esta lección en Kotlin
>
> [Instalar las herramientas](/cursos/kotlin/primeros-pasos/instalar-las-herramientas.html): el JDK, el compilador de Kotlin e IntelliJ IDEA.

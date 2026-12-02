---
titulo: "Qué es Swift y para qué sirve"
resumen: "Qué es un lenguaje de programación, por qué Swift es el lenguaje de las apps de Apple y qué versiones usa este curso: Swift 6, iOS 18, iPadOS 18 y macOS 15 en adelante."
minutos: 8
orden: 1
---

## Qué es programar

Una computadora no entiende instrucciones como "ordéname estas fotos por fecha". Solo sabe ejecutar órdenes muy simples y muy exactas, millones de veces por segundo. **Programar es escribir esas órdenes en un idioma que la máquina pueda seguir**, con tanto detalle que no quede nada a interpretación.

Ese idioma es el lenguaje de programación. Swift es uno de ellos. Mira este programa completo:

```swift title="hola.swift"
let nombre = "Erwin"
print("Hola, \(nombre)")
```

```salida
Hola, Erwin
```

Aunque no sepas nada de Swift, probablemente adivinas qué hace: guarda un nombre y luego lo escribe dentro de un saludo. Esa claridad es intencionada. Swift se diseñó para que el código se lea casi como una frase.

## Qué es Swift exactamente

Swift es el lenguaje que creó Apple en 2014 para sustituir a Objective-C, el que usaba desde los años ochenta. Desde 2015 es **de código abierto**: cualquiera puede ver cómo está hecho y usarlo, incluso en Linux o Windows. Pero su casa es el ecosistema de Apple: con Swift se hacen las apps de iPhone, iPad, Mac, Apple Watch, Apple TV y Apple Vision Pro.

Hay dos palabras que vas a oír constantemente y conviene distinguir desde el principio:

| Palabra | Qué significa |
| --- | --- |
| El lenguaje | Las reglas de escritura: cómo se guarda un dato, cómo se escribe una condición, qué palabras están reservadas. |
| El compilador | El programa que lee tu código, comprueba que cumple las reglas y lo traduce a instrucciones que entiende el procesador. Se llama `swiftc` y viene dentro de Xcode. |

> [!nota] Compilado, no interpretado
>
> En algunos lenguajes, como Python, un programa (el intérprete) va leyendo tu código línea por línea mientras se ejecuta. Swift no funciona así: **antes de ejecutar nada, el compilador revisa el programa entero** y lo convierte en un ejecutable. Si encuentra un error, no se ejecuta ni una sola línea. Al principio parece más estricto, pero es una ventaja enorme: muchos fallos que en otros lenguajes descubrirías con la app ya en manos de tus usuarios, en Swift los descubres al pulsar el botón de compilar.

## Por qué Swift

- **Es el lenguaje oficial de Apple.** Toda la documentación, los ejemplos y las herramientas nuevas de Apple salen primero (y a veces solo) para Swift.
- **Es seguro.** Swift no te deja usar un dato que no existe, mezclar un número con un texto por descuido ni, desde Swift 6, que dos partes del programa modifiquen el mismo dato a la vez. Te avisa al compilar, no cuando la app ya se ha cerrado sola.
- **Es rápido.** Al compilarse a código nativo del procesador, una app en Swift es tan rápida como lo permite el dispositivo.
- **Es moderno sin ser raro.** Si después aprendes Kotlin, TypeScript o Rust, reconocerás muchísimas ideas, porque todos estos lenguajes se inspiraron unos en otros.

## Qué vas a construir

Este curso va en línea recta, de lo más sencillo a apps completas:

1. **Fundamentos del lenguaje.** Datos, decisiones, repeticiones, funciones y colecciones. Programas pequeños que se ejecutan en la terminal.
2. **Programación orientada a objetos.** Cómo modelar tus propios tipos de datos con estructuras, clases, enumeraciones y protocolos.
3. **Concurrencia.** Hacer varias cosas a la vez (descargar algo sin congelar la pantalla) de forma segura, con `async`, `await` y actores.
4. **Apps con SwiftUI.** Pantallas, listas, navegación y formularios que funcionan en iPhone, iPad y Mac con el mismo código.
5. **Datos, red y publicación.** Guardar información, hablar con un servidor y publicar en el App Store.

## Las versiones de este curso

Apple publica sistemas nuevos cada septiembre, y con ellos cambian las herramientas. Para que nada de lo que aprendas esté anticuado, el curso fija estas versiones:

| Qué | Versión mínima | Por qué |
| --- | --- | --- |
| Lenguaje | **Swift 6** | Es la versión que comprueba al compilar que el código concurrente es seguro. |
| iPhone | **iOS 18** | Permite usar las herramientas modernas de SwiftUI sin alternativas para sistemas viejos. |
| iPad | **iPadOS 18** | La misma base que iOS 18. |
| Mac | **macOS 15 Sequoia** | Es el macOS del mismo año que iOS 18. |

> [!nota] ¿Por qué después de iOS 18 viene iOS 26?
>
> En 2025 Apple cambió la forma de numerar sus sistemas: ahora llevan el año de la temporada en la que se usan. Después de iOS 18 y macOS 15 llegaron **iOS 26 y macOS 26 Tahoe**, y cada año siguiente suma uno. No te saltaste nada: es la misma línea con otro número. Todo lo que hagas en este curso funciona desde iOS 18 y macOS 15 en adelante.

> [!aviso] Cuidado con el código viejo de internet
>
> Swift ha cambiado mucho desde 2014. Por internet encontrarás ejemplos que usan `DispatchQueue` para todo, `ObservableObject` con `@Published`, `NavigationView` o *completion handlers* en vez de `async`. **No están mal escritos, pero son de otra época**, y algunos ya están desaprobados. En este curso aprenderás la forma actual de cada cosa; cuando haya una antigua que debas reconocer, te lo diremos.

> [!resumen] En resumen
>
> Swift es el lenguaje de Apple: compilado, seguro y rápido. El compilador revisa todo tu programa antes de ejecutarlo, así que muchos errores se ven antes de que nadie use la app. Este curso usa Swift 6 y apunta a iOS 18, iPadOS 18 y macOS 15 Sequoia en adelante.

> [!ejercicio] Antes de seguir
>
> No hay que escribir código todavía, pero sí piensa en esto: **¿qué app te gustaría tener en tu iPhone y no existe, o existe pero no te convence?** Una lista de la compra compartida, un contador de hábitos, un catálogo de tus discos. Apúntala. Será tu brújula durante el curso: cada tema nuevo te acercará un poco más a poder construirla.

> [!nota] Esta lección en Kotlin
>
> [Qué es Kotlin y para qué sirve](/cursos/kotlin/primeros-pasos/que-es-kotlin.html): lo mismo, para Android.

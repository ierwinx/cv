---
titulo: "Qué es Kotlin y para qué sirve"
resumen: "Qué es un lenguaje de programación, por qué Kotlin es el lenguaje de Android y qué versiones usa este curso: Kotlin 2 y Android 15 (API 35) en adelante."
minutos: 8
orden: 1
---

## Qué es programar

Una computadora no entiende instrucciones como "ordéname estas fotos por fecha". Solo sabe ejecutar órdenes muy simples y muy exactas, millones de veces por segundo. **Programar es escribir esas órdenes en un idioma que la máquina pueda seguir**, con tanto detalle que no quede nada a interpretación.

Ese idioma es el lenguaje de programación. Kotlin es uno de ellos. Mira este programa completo:

```kotlin title="hola.kt"
fun main() {
    val nombre = "Erwin"
    println("Hola, $nombre")
}
```

```salida
Hola, Erwin
```

Aunque no sepas nada de Kotlin, probablemente adivinas qué hace: guarda un nombre y luego lo escribe dentro de un saludo. Las líneas de fuera (`fun main()` y las llaves) marcan dónde empieza el programa; las verás en detalle en dos lecciones.

## Qué es Kotlin exactamente

Kotlin es un lenguaje que creó JetBrains, la empresa de los editores IntelliJ IDEA y Android Studio. Salió en 2016 y en 2019 Google lo declaró **el lenguaje preferido para Android**. Hoy casi todas las apps nuevas de Android se escriben en Kotlin, y todas las herramientas modernas de Google (Jetpack Compose, por ejemplo) están pensadas para él.

Hay dos palabras que vas a oír constantemente y conviene distinguir desde el principio:

| Palabra | Qué significa |
| --- | --- |
| El lenguaje | Las reglas de escritura: cómo se guarda un dato, cómo se escribe una condición, qué palabras están reservadas. |
| El compilador | El programa que lee tu código, comprueba que cumple las reglas y lo traduce a algo que la máquina pueda ejecutar. Se llama `kotlinc`. |

> [!nota] Compilado, no interpretado
>
> En algunos lenguajes, como Python, un programa (el intérprete) va leyendo tu código línea por línea mientras se ejecuta. Kotlin no funciona así: **antes de ejecutar nada, el compilador revisa el programa entero** y lo traduce. Si encuentra un error, no se ejecuta ni una sola línea. Al principio parece más estricto, pero es una ventaja enorme: muchos fallos que en otros lenguajes descubrirías con la app ya en manos de tus usuarios, en Kotlin los descubres al pulsar el botón de compilar.

### Kotlin y Java

Kotlin nació para convivir con Java, el lenguaje con el que se hizo Android al principio. Por eso, cuando compilas Kotlin para una computadora o para Android, el resultado se ejecuta sobre la **máquina virtual de Java** (la JVM) o sobre su pariente en Android, ART. Para ti esto tiene dos consecuencias prácticas:

- Para ejecutar Kotlin en tu computadora necesitas instalar un **JDK**, el kit de Java. Lo harás en la siguiente lección.
- Desde Kotlin puedes usar cualquier biblioteca escrita en Java. No hace falta que sepas Java para nada de este curso.

## Por qué Kotlin

- **Es el lenguaje oficial de Android.** La documentación, los ejemplos y las bibliotecas nuevas de Google salen primero para Kotlin.
- **Es seguro.** Kotlin distingue al compilar entre un dato que siempre existe y uno que puede faltar. El error más famoso de Java, el `NullPointerException`, en Kotlin casi desaparece.
- **Es conciso.** Lo que en Java ocupa veinte líneas, en Kotlin a menudo cabe en tres.
- **Es moderno sin ser raro.** Si después aprendes Swift, TypeScript o Rust, reconocerás muchísimas ideas, porque todos estos lenguajes se inspiraron unos en otros.

## Qué vas a construir

Este curso va en línea recta, de lo más sencillo a apps completas:

1. **Fundamentos del lenguaje.** Datos, decisiones, repeticiones, funciones y colecciones. Programas pequeños que se ejecutan en la terminal.
2. **Programación orientada a objetos.** Cómo modelar tus propios tipos de datos con clases, *data classes*, enumeraciones e interfaces.
3. **Concurrencia.** Hacer varias cosas a la vez (descargar algo sin congelar la pantalla) de forma segura, con corrutinas.
4. **Apps con Jetpack Compose.** Pantallas, listas, navegación y formularios para teléfonos y tabletas Android.
5. **Datos, red y publicación.** Guardar información, hablar con un servidor y publicar en Google Play.

## Las versiones de este curso

Android y Kotlin publican versiones nuevas varias veces al año. Para que nada de lo que aprendas esté anticuado, el curso fija estas versiones:

| Qué | Versión mínima | Por qué |
| --- | --- | --- |
| Lenguaje | **Kotlin 2** | Trae el compilador K2: más rápido y con mensajes de error más claros. |
| Android | **Android 15 (API 35)** | Permite usar las APIs modernas sin alternativas para teléfonos viejos. |
| Interfaces | **Jetpack Compose** | El sistema de pantallas que Google recomienda para toda app nueva. |

> [!nota] Versión de Android y nivel de API
>
> Cada versión de Android tiene dos números: el comercial, el que ves en los ajustes del teléfono, y el **nivel de API**, que es el que usan los programadores. Android 15 es el nivel de API **35**; Android 16 es el 36, y así sucesivamente. En Android Studio casi siempre verás el número de API, así que conviene que te suene desde ya.

> [!aviso] Cuidado con el código viejo de internet
>
> Android ha cambiado mucho desde 2008. Por internet encontrarás ejemplos con `AsyncTask`, `findViewById`, diseños en XML, `GlobalScope.launch` o `LiveData` para todo. **No están mal escritos, pero son de otra época**, y varios ya están desaprobados. En este curso aprenderás la forma actual de cada cosa; cuando haya una antigua que debas reconocer, te lo diremos.

> [!resumen] En resumen
>
> Kotlin es el lenguaje de Android: compilado, seguro y conciso, y se ejecuta sobre la máquina virtual de Java. El compilador revisa todo tu programa antes de ejecutarlo, así que muchos errores se ven antes de que nadie use la app. Este curso usa Kotlin 2 y apunta a Android 15 (API 35) en adelante.

> [!ejercicio] Antes de seguir
>
> No hay que escribir código todavía, pero sí piensa en esto: **¿qué app te gustaría tener en tu teléfono y no existe, o existe pero no te convence?** Una lista de la compra compartida, un contador de hábitos, un catálogo de tus discos. Apúntala. Será tu brújula durante el curso: cada tema nuevo te acercará un poco más a poder construirla.

> [!nota] Esta lección en Swift
>
> [Qué es Swift y para qué sirve](/cursos/swift/primeros-pasos/que-es-swift.html): lo mismo, para iPhone, iPad y Mac.

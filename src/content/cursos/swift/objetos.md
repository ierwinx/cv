---
titulo: "Tus propios tipos: estructuras, clases y protocolos"
icono: "🧩"
orden: 2
resumen: "Programación orientada a objetos al estilo Swift: crear tus propios tipos con `struct`, `class` y `enum`, darles propiedades y métodos, entender la diferencia entre valor y referencia, y describir capacidades comunes con protocolos."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Crear tus propios tipos con `struct` y usarlos como cualquier tipo de Swift
> - Darles propiedades guardadas y calculadas, métodos e inicializadores
> - Elegir entre `struct` y `class` sabiendo qué cambia: tipos de valor y de referencia
> - Modelar opciones cerradas con `enum`, también con datos asociados
> - Describir lo que tienen en común varios tipos con protocolos, y ampliar tipos con extensiones
> - Heredar de una clase, y saber cuándo es mejor un protocolo
> - Proteger los datos de un tipo con el control de acceso
> - Escribir funciones y tipos genéricos, que sirven para cualquier tipo

En Fundamentos usaste los tipos que trae Swift: `Int`, `String`, arrays, diccionarios. Te bastaban para programas pequeños, pero en el proyecto de la lista de tareas ya notaste el límite: una tarea era **dos cosas sueltas** (un texto en un array y un `Bool` en otro) que tenías que mantener sincronizadas a mano. En este módulo aprenderás a crear el tipo `Tarea`, con todo lo que una tarea es y sabe hacer, en un solo sitio.

Así es como está construido todo en Swift. `String`, `Array` o `Int` son estructuras escritas con las mismas herramientas que vas a aprender, y en SwiftUI cada pantalla será un tipo tuyo.

Seguirás trabajando con **archivos sueltos**, ahora en `curso-swift/modulo-2`, uno por lección, que ejecutas con `swift -swift-version 6 nombre.swift` (o con tu atajo `swift6 nombre.swift`, si lo creaste en el módulo anterior). Todos los ejemplos están probados en modo Swift 6.

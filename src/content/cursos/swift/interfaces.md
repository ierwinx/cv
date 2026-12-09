---
titulo: "SwiftUI: tus primeras pantallas"
icono: "📱"
orden: 4
resumen: "Crear pantallas para iPhone, iPad y Mac con SwiftUI: vistas, texto e imágenes, modificadores, pilas, estado con `@State`, controles, listas, navegación, hojas y alertas, modelos con `@Observable` y datos que se cargan con `.task`. Termina con tu lista de tareas convertida en app."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Explicar qué es una interfaz **declarativa** y escribir tus propias vistas
> - Mostrar texto, iconos e imágenes, y ajustarlos con modificadores
> - Colocar las cosas en pantalla con pilas (`VStack`, `HStack`, `ZStack`)
> - Hacer pantallas que cambian con `@State`, y recoger lo que escribe la persona con campos y controles
> - Mostrar listas, navegar entre pantallas y abrir hojas y alertas
> - Separar la lógica en un modelo `@Observable` y cargar datos sin congelar la pantalla
> - Convertir tu lista de tareas de la terminal en una app de verdad

Llevas tres módulos escribiendo programas que hablan por la terminal. Ya sabes guardar datos, crear tus propios tipos y esperar sin bloquear. Ahora toca lo que se ve: **pantallas** con textos, botones, listas y campos para escribir, que funcionan igual en un iPhone, en un iPad y en tu Mac.

Las vas a construir con **SwiftUI**, el sistema de interfaces de Apple. Con SwiftUI no dibujas la pantalla paso a paso: **describes** cómo debe verse para los datos que tienes, y SwiftUI se encarga de dibujarla, y de redibujarla cuando los datos cambian. Lo usaste sin saberlo en [Tu primera app](/cursos/swift/primeros-pasos/tu-primera-app.html); ahora entenderás cada línea.

Lo bueno: casi todo lo que aprendiste sigue valiendo. Cada pantalla es un `struct` que adopta un protocolo, los closures se escriben detrás de los paréntesis, los `enum` deciden qué se muestra y `async`/`await` carga los datos. SwiftUI junta todas esas piezas.

## Cómo vas a trabajar

Se acabaron los archivos sueltos: en este módulo trabajarás en un **proyecto de Xcode**. En la primera lección crearás el proyecto `Interfaces` y, dentro, un archivo por ejemplo. No hace falta ejecutar la app cada vez: el **lienzo** de Xcode (la vista previa) muestra cada pantalla mientras escribes, y puedes tocar sus botones y escribir en sus campos ahí mismo.

En la última lección crearás un segundo proyecto, `Tareas`, con la app completa.

Todos los ejemplos están probados con Swift 6, para iOS 18 y macOS 15.

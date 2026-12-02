---
titulo: "Fundamentos de Swift"
icono: "🧱"
orden: 1
resumen: "El lenguaje en sí: guardar datos, tomar decisiones, manejar valores que pueden faltar, repetir tareas, trabajar con colecciones y organizar el código en funciones. La base de todo lo demás."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Guardar datos con `let` y `var`, y elegir bien su tipo: números, textos y booleanos
> - Tomar decisiones con `if`, `else` y `switch`
> - Manejar valores que pueden faltar con opcionales, sin que tu programa se caiga
> - Pedir datos a la persona que usa el programa
> - Repetir trabajo con bucles `while` y `for`, y recorrer rangos
> - Guardar muchos valores en arrays, conjuntos y diccionarios
> - Organizar el código en funciones y closures, y gestionar errores

En este módulo trabajarás con **archivos sueltos** dentro de `curso-swift/modulo-1`, uno por lección, que ejecutas con `swift -swift-version 6 nombre.swift`. La opción `-swift-version 6` activa el modo Swift 6, el mismo que configuraste en Xcode: sin ella, el comando `swift` usa el modo Swift 5, que es menos estricto, y algunos errores de las lecciones no te aparecerían. Todos los ejemplos están probados en modo Swift 6.

> [!consejo] Un atajo para no escribirlo siempre
>
> Ejecuta una vez en la Terminal `echo "alias swift6='swift -swift-version 6'" >> ~/.zshrc` y abre una ventana nueva. Desde entonces, `swift6 nombre.swift` hace lo mismo con menos letras.

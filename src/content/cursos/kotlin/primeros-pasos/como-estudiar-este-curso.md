---
titulo: "Cómo estudiar este curso"
resumen: "Método de trabajo, cómo organizar tus proyectos, cómo aprovechar el curso gemelo de Swift y qué te espera en cada módulo."
minutos: 7
orden: 9
---

Última lección del módulo de preparación. Va sobre cómo usar el curso para que el tiempo que le dediques cunda.

## El método: leer poco, escribir mucho

La programación se aprende con los dedos, no con los ojos. Para cada lección, haz esto:

1. **Léela entera una vez**, sin escribir nada, para saber de qué va.
2. **Vuelve al principio y teclea cada ejemplo**, sin copiar y pegar, ejecutándolo según lo escribes.
3. **Rompe el ejemplo a propósito.** Cambia un número, quita una línea, pon mal un nombre. Predice qué pasará y comprueba si acertabas. Aquí es donde se aprende de verdad.
4. **Haz los ejercicios del final** sin mirar atrás. Si no te sale, vuelve a la lección: eso significa que el ejercicio ha hecho su trabajo.

> [!aviso] La trampa de la comprensión pasiva
>
> Leer un ejemplo y pensar "vale, esto lo entiendo" es una sensación engañosa. Reconocer código es muchísimo más fácil que escribirlo desde cero. Si no lo has tecleado, no lo sabes.

## Organiza tus proyectos

Para el módulo de fundamentos, crea en IntelliJ IDEA **un proyecto llamado `Fundamentos`** dentro de `curso-kotlin`, igual que creaste `Saludos`. Dentro de `src/main/kotlin` harás **un archivo por lección**, con un nombre que diga algo: `Variables.kt`, `BuclesFor.kt`. Dentro de seis semanas querrás volver a mirar algo y lo encontrarás en diez segundos.

> [!nota] Varios `main` en un mismo proyecto
>
> Cada archivo puede tener su propio `fun main()`. IntelliJ pone un triángulo verde junto a cada uno, y al pulsarlo ejecuta solo ese archivo. Así no tienes que crear un proyecto (ni esperar a Gradle) para cada lección.

A partir de los módulos con apps, cada proyecto de Android Studio tendrá su propia carpeta.

## Kotlin y Swift, a la par

Este curso tiene un gemelo, el [Curso de Swift](/cursos/swift/), con **el mismo temario, en el mismo orden y con los mismos ejemplos**. Cada lección termina con un enlace a su gemela. Tienes tres formas de usarlos:

- **Solo Kotlin.** Ignora los enlaces y sigue en línea recta. No te falta nada.
- **Kotlin primero, Swift después.** Cuando termines un módulo aquí, haz el mismo módulo en Swift. Irás el doble de rápido, porque ya conoces las ideas y solo cambia cómo se escriben. (Para Swift necesitarás una Mac.)
- **Los dos a la vez.** Lección en Kotlin, su gemela en Swift. Es lo más exigente, pero también lo que más te enseña: ver la misma idea en dos lenguajes te obliga a entender la idea y no solo la sintaxis.

> [!consejo] Si haces los dos, fíjate en las diferencias
>
> Ya has visto un par: Kotlin necesita `fun main()` y Swift no; en Kotlin `"texto" + 2` funciona y en Swift da error. Esas diferencias no son caprichos: cada una responde a una decisión de diseño, y entenderla te hace mejor programador en los dos lenguajes. Apúntalas.

## Las cajas de colores

A lo largo del curso verás estas cajas. Cada color significa algo concreto:

> [!objetivo] Qué vas a aprender
>
> Aparece al principio de los módulos y te dice qué sabrás hacer al terminarlos.

> [!nota] Nota
>
> Información de contexto que aclara el tema, pero que no necesitas memorizar.

> [!consejo] Consejo
>
> Un truco, un atajo o una buena costumbre que te ahorrará tiempo.

> [!aviso] Atención
>
> Algo que suele salir mal. Léelo con atención.

> [!error] Error frecuente
>
> Un error concreto con su mensaje y su solución. Si te encuentras ese mensaje, ya sabes dónde mirar.

> [!resumen] En resumen
>
> Las tres o cuatro ideas de la lección condensadas. Perfecto para repasar sin releerlo todo.

> [!ejercicio] Ejercicio
>
> Lo que tienes que hacer tú. No es opcional.

## Cómo moverte por el sitio

- El **índice de la izquierda** tiene todos los módulos. Pulsa en uno para desplegar sus lecciones.
- El **buscador** de arriba encuentra cualquier tema por palabra suelta. Se abre pulsando la tecla <kbd>/</kbd> desde cualquier página.
- Las **flechas** <kbd>←</kbd> y <kbd>→</kbd> del teclado te llevan a la lección anterior y a la siguiente.
- El botón **marcar como completada** guarda tu avance en este navegador, y la barra del índice te muestra cuánto llevas.
- El botón de **sol y luna** de la esquina cambia entre tema claro y oscuro.
- Cada bloque de código tiene un botón **Copiar**, útil para los ejemplos largos. Para los cortos, ya sabes: tecléalos.

## El camino completo

| Módulo | Qué vas a hacer |
| --- | --- |
| 0. Primeros pasos | Ya lo has terminado. Tienes Kotlin, IntelliJ IDEA, Android Studio y tu primera app funcionando. |
| 1. Fundamentos | El lenguaje en sí: `val` y `var`, tipos, nulabilidad, condiciones, bucles, colecciones, funciones y errores. Es el módulo más importante. |
| 2. Programación orientada a objetos | Tus propios tipos: clases, *data classes*, enumeraciones, clases selladas, interfaces y extensiones. |
| 3. Concurrencia | Hacer varias cosas a la vez sin congelar la app: corrutinas, `suspend`, ámbitos y `Flow`. |
| 4. Apps con Jetpack Compose | Pantallas, estado, listas, navegación y formularios para teléfonos y tabletas. |
| 5. Datos y red | Guardar información en el aparato y hablar con servidores. |
| 6. Publicar | Iconos, pruebas y el camino hasta Google Play. |

> [!nota] Sobre el ritmo
>
> No hay prisa ninguna. Una lección diaria bien hecha te lleva más lejos que seis en una tarde. Lo único que no funciona es saltarse los fundamentos para llegar antes a las apps: sin ellos, Jetpack Compose es un idioma que suena bonito pero no se entiende.

> [!resumen] En resumen
>
> Teclea todos los ejemplos, rómpelos a propósito y haz los ejercicios. Para los fundamentos, un proyecto `Fundamentos` con un archivo por lección. Si quieres, sigue a la par el curso de Swift: misma lección, mismo ejemplo, otro lenguaje. Usa el buscador con <kbd>/</kbd>, las flechas del teclado para avanzar y el botón de completar para llevar la cuenta.

> [!ejercicio] Prepárate para el módulo 1
>
> 1. Crea en IntelliJ IDEA el proyecto `Fundamentos` dentro de `curso-kotlin` y espera a que Gradle termine.
> 2. Borra el `Main.kt` de ejemplo: a partir de ahora cada lección tendrá su archivo.
> 3. Decide cómo vas a seguir el curso: solo Kotlin, Kotlin y luego Swift, o los dos a la vez.
> 4. Marca esta lección como completada con el botón de arriba y comprueba que la barra de progreso de la izquierda se ha movido.
> 5. Pulsa la flecha derecha del teclado. Empezamos con los fundamentos.

> [!nota] Esta lección en Swift
>
> [Cómo estudiar este curso](/cursos/swift/primeros-pasos/como-estudiar-este-curso.html): el mismo método, para el curso de Swift.

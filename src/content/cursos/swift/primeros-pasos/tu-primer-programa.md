---
titulo: "Tu primer programa"
resumen: "Escribes, guardas y ejecutas tu primer archivo de Swift desde la terminal, y entiendes línea por línea qué acaba de pasar."
minutos: 10
orden: 4
---

Ha llegado el momento. Vas a escribir un programa, ejecutarlo y ver el resultado en pantalla.

## Crear el archivo

Abre la Terminal y entra en tu carpeta del curso:

```bash
cd ~/curso-swift/modulo-0
touch hola.swift
open -a Xcode hola.swift
```

`touch` crea un archivo vacío con ese nombre, y `open -a Xcode` lo abre con Xcode. Verás una ventana con el archivo en blanco, sin proyecto ni nada alrededor: para un archivo suelto es todo lo que necesitas.

> [!aviso] La extensión .swift no es opcional
>
> El `.swift` del final es lo que le dice a Xcode que coloree Swift y al compilador que ese archivo es un programa. Si lo llamas `hola` a secas o `hola.swift.txt`, nada funcionará. Si en el Finder no ves las extensiones, actívalas en **Finder → Ajustes… → Avanzado → Mostrar todas las extensiones de archivo**.

## Escribir el programa

Escribe exactamente esto, con todo y comillas, y guarda con <kbd>⌘</kbd> + <kbd>S</kbd>:

```swift title="hola.swift"
print("Hola, mundo")
```

Fíjate en cuatro detalles mientras lo tecleas:

- `print` va en minúsculas. Swift distingue mayúsculas de minúsculas: `Print` no es `print`.
- Los paréntesis se abren y se cierran.
- El texto va entre **comillas dobles** `"`. En Swift las comillas simples `'` no sirven para esto.
- No hace falta punto y coma al final. Swift lo admite, pero nadie lo pone.

## Ejecutarlo

Vuelve a la Terminal, que sigue en la carpeta `modulo-0`, y escribe:

```bash
swift hola.swift
```

```salida
Hola, mundo
```

Puede tardar un par de segundos la primera vez. Si has visto ese texto: enhorabuena, acabas de programar. Si has visto un error, baja a la sección de problemas al final de la lección.

## Qué ha pasado exactamente

Cuando pulsaste <kbd>Intro</kbd> ocurrió esto, en orden:

1. La terminal arrancó la orden `swift`, pasándole el nombre `hola.swift`.
2. El **compilador** leyó el archivo entero y comprobó que todo estaba bien escrito.
3. Lo tradujo a un programa ejecutable, en una carpeta temporal.
4. Ejecutó ese programa. La primera y única línea **llama** a `print`, una **función** que ya viene incluida en Swift y cuyo trabajo es escribir en pantalla.
5. `print` escribió el texto que le diste como **argumento** y, al no quedar más líneas, el programa terminó.

Tres palabras nuevas que vas a oír constantemente:

| Palabra | Qué significa |
| --- | --- |
| Función | Una orden con nombre que hace algo por ti. `print` es una función. |
| Llamar a una función | Ejecutarla, escribiendo su nombre seguido de paréntesis: `print()`. |
| Argumento | Lo que le pasas dentro de los paréntesis para que trabaje con ello. |

> [!nota] Las comillas marcan dónde empieza y acaba el texto
>
> `"Hola, mundo"` con comillas es un texto, lo que en programación se llama una *cadena* (en inglés, *string*). Sin comillas, Swift creería que `Hola` es el nombre de algo que debería existir en el programa, no lo encontraría y no compilaría. Las comillas no se imprimen: solo delimitan.

### Los dos pasos, por separado

`swift hola.swift` hace dos cosas de golpe: compilar y ejecutar. Puedes hacerlas por separado, y así ver el programa que genera el compilador:

```bash
swiftc hola.swift -o hola
./hola
```

```salida
Hola, mundo
```

La primera línea compila y guarda el resultado en un archivo llamado `hola` (eso significa `-o hola`, de *output*). La segunda lo ejecuta: el `./` delante significa "el programa `hola` que está en esta carpeta". Haz `ls` y verás el ejecutable junto a tu código. Ese archivo ya no necesita Swift para funcionar: es un programa del Mac como cualquier otro.

> [!nota] El modo Swift 6 en archivos sueltos
>
> Cuando ejecutas un archivo suelto, la orden `swift` lo compila en un modo compatible con Swift 5, por prudencia con el código antiguo. Para todo lo que haremos en este módulo y en el de fundamentos **no cambia nada**. Si quieres que se comporte exactamente como Swift 6, añade `-swift-version 6`:
>
> ```bash
> swift -swift-version 6 hola.swift
> ```
>
> En los proyectos, a partir de la siguiente lección, activarás el modo Swift 6 una vez y ya no tendrás que pensar en ello.

## Hacerlo un poco más tuyo

Amplía el archivo con dos líneas más:

```swift title="hola.swift"
print("Hola, mundo")
print("Me llamo Erwin y estoy aprendiendo Swift")
print("2 + 2 =", 2 + 2)
```

```salida
Hola, mundo
Me llamo Erwin y estoy aprendiendo Swift
2 + 2 = 4
```

Tres cosas nuevas aparecen aquí:

- **Las líneas se ejecutan en orden**, de arriba abajo. Siempre.
- `print` acepta **varios argumentos separados por comas** y los imprime seguidos, poniendo un espacio entre ellos.
- `2 + 2` **no lleva comillas**, así que Swift no lo trata como texto sino como una operación: la calcula y escribe el resultado. Si hubieras puesto `"2 + 2"` habría impreso los caracteres tal cual.

Esa diferencia entre "texto" y "valor a calcular" es una de las ideas centrales del próximo módulo.

## Si te ha dado error

> [!error] error: unterminated string literal
>
> Te falta una comilla de cierre. El mensaje empieza con `hola.swift:1:7:`, que significa "archivo `hola.swift`, línea 1, carácter 7": ve justo ahí.

> [!error] error: cannot find 'Print' in scope
>
> Has escrito `Print` o `PRINT` con mayúsculas. En Swift, `print` va entero en minúsculas. *In scope* quiere decir "en ningún sitio que yo pueda ver desde aquí".

> [!error] error: error opening input file 'hola.swift' (No such file or directory)
>
> El archivo existe, pero la terminal no está en su carpeta. Ejecuta `pwd` para ver dónde estás, `ls` para ver qué hay, y `cd` para moverte hasta donde guardaste `hola.swift`.

> [!error] Ejecuto y no sale nada nuevo
>
> Casi siempre es que no guardaste. Swift compila lo que hay **en el disco**, no lo que ves en el editor. Pulsa <kbd>⌘</kbd> + <kbd>S</kbd> antes de ejecutar.

> [!resumen] En resumen
>
> Un programa de Swift es un archivo de texto con extensión `.swift`. `swift archivo.swift` lo compila y lo ejecuta de una vez; `swiftc` solo lo compila y deja un ejecutable. Las líneas se ejecutan en orden. `print()` es una función que escribe en pantalla lo que le pases entre paréntesis; con comillas lo trata como texto y sin comillas lo evalúa como una operación.

> [!ejercicio] Practica
>
> 1. Cambia el programa para que te salude a ti por tu nombre.
> 2. Añade una línea que imprima el resultado de `7 * 6` y otra que imprima el texto `"7 * 6"` tal cual. Ejecuta y compara las dos salidas.
> 3. Provoca un error a propósito: quita un paréntesis y ejecuta. **Lee el mensaje completo** y fíjate en qué línea y carácter te señala. Luego arréglalo.
> 4. Crea un segundo archivo, `suma.swift`, que imprima tres operaciones distintas. Compílalo con `swiftc` y ejecuta el programa resultante con `./suma`.

> [!nota] Esta lección en Kotlin
>
> [Tu primer programa](/cursos/kotlin/primeros-pasos/tu-primer-programa.html): el mismo "Hola, mundo", compilado con `kotlinc`.

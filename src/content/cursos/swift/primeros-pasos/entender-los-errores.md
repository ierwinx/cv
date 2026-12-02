---
titulo: "Entender los errores"
resumen: "Errores de compilación, advertencias y errores en ejecución: cómo leer cada uno, dónde mirar y qué hacer cuando el mensaje no tiene sentido."
minutos: 12
orden: 7
---

Vas a ver errores todos los días, también cuando lleves años programando. No son un fracaso: son **la forma en que Swift te habla**. Esta lección te enseña a escucharlo.

## Dos momentos en los que algo puede fallar

| Momento | Quién lo detecta | Qué pasa |
| --- | --- | --- |
| **Al compilar** | El compilador | El programa no llega a ejecutarse. Ni una línea. |
| **Al ejecutar** | El propio programa, mientras corre | El programa se detiene de golpe en la línea que falló. |

Swift es muy estricto al compilar precisamente para que la segunda fila ocurra lo menos posible. Un error de compilación es una buena noticia disfrazada: es un fallo que **nunca** verá ninguna persona que use tu app.

## Anatomía de un error de compilación

Crea `errores.swift` con esto, que tiene un fallo a propósito:

```swift title="errores.swift"
let edad = 30
edad = 31
print(edad)
```

Ejecútalo con `swift errores.swift`:

```salida
errores.swift:2:1: error: cannot assign to value: 'edad' is a 'let' constant
1 | let edad = 30
  | `- note: change 'let' to 'var' to make it mutable
2 | edad = 31
  | `- error: cannot assign to value: 'edad' is a 'let' constant
3 | print(edad)
```

Asusta, pero tiene un orden muy claro. Léelo por partes:

1. **`errores.swift:2:1`**: archivo, línea 2, carácter 1. Ve ahí primero.
2. **`error:`**: es un error, así que no compila. Podría poner `warning:` (lo vemos abajo).
3. **El mensaje**: "no se puede asignar un valor: `edad` es una constante `let`". En una palabra: *no puedes cambiar `edad`*.
4. **El dibujo**: tu código con números de línea y una marca `` `- `` señalando el sitio exacto.
5. **La nota (`note:`)**: una pista para arreglarlo. Aquí te sugiere cambiar `let` por `var`.

Todavía no sabes qué son `let` y `var` (es la primera lección del próximo módulo), pero fíjate en que **el propio error te ha enseñado algo del lenguaje**: los datos guardados con `let` no se pueden cambiar. Los errores de Swift son, a menudo, pequeñas lecciones.

> [!consejo] En Xcode, los errores salen en el código
>
> En un proyecto, Xcode muestra el mismo mensaje en rojo **junto a la línea**, mientras escribes o al pulsar <kbd>⌘</kbd> + <kbd>B</kbd>. Si el error trae una sugerencia, aparece un botón **Fix** que la aplica por ti. Todos los errores del proyecto están también en el navegador de problemas (<kbd>⌘</kbd> + <kbd>5</kbd>).

## Los errores que más verás al principio

| Mensaje | Qué significa | Qué hacer |
| --- | --- | --- |
| `cannot find 'Print' in scope` | Ese nombre no existe. | Revisa mayúsculas y erratas: `print`, no `Print`. |
| `unterminated string literal` | Un texto se abrió con `"` y nunca se cerró. | Añade la comilla de cierre. |
| `cannot assign to value: 'x' is a 'let' constant` | Intentas cambiar algo que es constante. | Lo verás en la primera lección del módulo 1. |
| `cannot convert value of type 'String' to specified type 'Int'` | Mezclas un texto con un número donde no se puede. | Revisa las comillas: `"30"` es texto, `30` es número. |
| `binary operator '+' cannot be applied to operands of type 'String' and 'Int'` | Intentas sumar un texto y un número. | Lo verás en la lección de textos del módulo 1. |

## Cuando el mensaje no tiene sentido

A veces el compilador acierta en **dónde** está el problema pero se equivoca en **qué** es. Olvida cerrar un paréntesis:

```swift title="errores.swift"
print("Hola"
print("Adiós")
```

```salida
errores.swift:1:13: error: expected ',' separator
1 | print("Hola"
  |             `- error: expected ',' separator
2 | print("Adiós")
```

¿Una coma? No faltaba ninguna coma, faltaba un `)`. Lo que pasa es que el compilador, al no ver el paréntesis de cierre, cree que vas a darle más argumentos a `print` y te pide la coma que los separaría. **Su explicación es incorrecta, pero su marca está en el sitio exacto**: justo después de `"Hola"`.

> [!consejo] La regla de oro
>
> Si el mensaje no tiene sentido, **ignóralo y mira la posición**. Revisa esa línea y la anterior buscando lo de siempre: una comilla, un paréntesis o una llave sin cerrar, o un nombre mal escrito.

> [!aviso] Arregla el primer error, no el último
>
> Un solo fallo puede provocar varios errores en cadena, porque el compilador se desorienta y ya no entiende lo que viene después. Arregla siempre **el primero** de la lista y vuelve a compilar: muchas veces los demás desaparecen solos.

## Advertencias: compila, pero algo huele raro

Escribe esto:

```swift title="errores.swift"
print("Hola, mundo")
2 + 2
```

```salida
errores.swift:2:3: warning: result of operator '+' is unused [#NoUsage]
1 | print("Hola, mundo")
2 | 2 + 2
  |   `- warning: result of operator '+' is unused [#NoUsage]
3 |

[#NoUsage]: <https://docs.swift.org/compiler/documentation/diagnostics/no-usage>
Hola, mundo
```

Esta vez pone `warning:` y el programa **sí se ejecuta**: fíjate en el `Hola, mundo` del final. Swift te avisa de que calculas `2 + 2` y no haces nada con el resultado, lo cual seguramente es un descuido. La etiqueta `[#NoUsage]` es el nombre de ese tipo de aviso, y el enlace de debajo lleva a su explicación en la documentación oficial de Swift. En Xcode, las advertencias salen en amarillo.

> [!aviso] No ignores las advertencias
>
> Una advertencia casi siempre es un error que todavía no ha dado la cara. Acostúmbrate desde ya a dejar tus programas **sin ninguna**: cuando un proyecto acumula cuarenta, nadie ve la número cuarenta y uno, que es la que importaba.

## Errores en ejecución

Hay fallos que el compilador no puede prever, porque dependen de lo que pase mientras el programa corre. Este pide el elemento número 5 de una lista que solo tiene 3 (las listas las verás en el módulo 1):

```swift title="errores.swift"
let numeros = [10, 20, 30]
print("Antes")
print(numeros[5])
print("Después")
```

```salida
Antes
Swift/ContiguousArrayBuffer.swift:695: Fatal error: Index out of range
```

Compiló sin problema, empezó a ejecutarse (sale `Antes`) y **se detuvo en seco** en la tercera línea: `Después` nunca se imprime. *Fatal error: Index out of range* significa "error fatal: posición fuera de rango". Las rutas de archivo que aparecen delante son de las tripas de Swift, no tuyas. La terminal suele añadir al final otra línea como `trace trap`, que solo confirma que el programa se cerró por un error.

En Xcode, en vez de cerrarse, el programa **se pausa** y Xcode te lleva a la línea culpable, marcada en rojo con el mismo mensaje. Pulsa ■ para detenerlo.

> [!nota] Swift prefiere detenerse a seguir con datos incorrectos
>
> Otros lenguajes, en un caso así, te darían un valor basura y seguirían adelante como si nada. Swift no: si algo es imposible, para el programa. Parece brusco, pero es mucho mejor una app que se cierra y te enseña dónde que una app que guarda datos corruptos sin que nadie se entere.

## Cuando no sabes qué hacer

1. **Lee el mensaje entero**, despacio, y ve a la línea y la columna que indica.
2. **Revisa esa línea y la anterior**: comillas, paréntesis, llaves, mayúsculas.
3. **Busca el mensaje en internet**, copiando la parte fija (sin tus nombres de variables). Alguien lo tuvo antes que tú.
4. **Deshaz el último cambio.** Si funcionaba hace cinco minutos, el error está en lo que tocaste desde entonces.

> [!resumen] En resumen
>
> Un error de compilación impide que el programa se ejecute; una advertencia no, pero merece tu atención; un error en ejecución detiene el programa en la línea que falla. Los mensajes del compilador dicen archivo, línea y columna, y a menudo traen una nota con la solución. Si el mensaje no tiene sentido, fíate de la posición. Arregla siempre el primer error.

> [!ejercicio] Rompe a propósito
>
> Partiendo de un `print("Hola")` que funciona, provoca uno a uno estos errores. Antes de ejecutar, **predice** qué dirá el mensaje; luego compara:
>
> 1. Quita la comilla final.
> 2. Escribe `prin` en vez de `print`.
> 3. Quita el paréntesis final.
> 4. Escribe `"Hola" + 5` dentro del `print`.
> 5. Añade una línea suelta con `10 * 2` y comprueba que es una advertencia, no un error.

> [!nota] Esta lección en Kotlin
>
> [Entender los errores](/cursos/kotlin/primeros-pasos/entender-los-errores.html): los mismos fallos, con los mensajes de Kotlin y las excepciones de la JVM.

---
titulo: "Comentarios y estilo"
resumen: "Comentarios de una línea, de varias y de documentación; cuándo comentar y cuándo no; y las costumbres de escritura que hacen que tu código se lea como el de cualquier profesional de Swift."
minutos: 8
orden: 7
---

Un programa se escribe una vez y se lee muchas. Esta lección va de escribir para quien lea, que casi siempre serás tú dentro de unas semanas.

## Tres tipos de comentario

```swift title="comentarios.swift"
// Un comentario de una línea: desde // hasta el final de la línea.
let cafes = 2 // También puede ir al final de una línea de código.

/*
 Un comentario de varias líneas.
 Todo lo que hay entre la apertura y el cierre se ignora.
 */

/// El precio de un café, en pesos.
let precioCafe = 45

print(precioCafe * cafes)
```

```salida
90
```

| Forma | Para qué |
| --- | --- |
| `// …` | Una nota corta. Es la que más usarás. |
| `/* … */` | Una nota larga, o para desactivar temporalmente un trozo de código. |
| `/// …` | **Documentación.** Xcode la muestra cuando pasas el ratón (con <kbd>⌥</kbd> pulsada) sobre el nombre en cualquier parte del proyecto. |

> [!consejo] Comentar y descomentar rápido
>
> Selecciona varias líneas en Xcode y pulsa <kbd>⌘</kbd> + <kbd>/</kbd>: les pone `//` delante a todas. Vuelve a pulsarlo para quitarlo. Es la forma más rápida de desactivar un trozo de código mientras pruebas algo.

## Qué comentar y qué no

Un buen comentario explica **por qué**, no **qué**. El qué ya lo dice el código:

```swift
// Mal: repite lo que ya se lee.
// Suma 1 a intentos.
intentos += 1

// Bien: explica algo que el código no dice.
// El primer intento no cuenta: es de prueba.
intentos += 1
```

Y antes de escribir un comentario, pregúntate si un nombre mejor lo haría innecesario. `let t = 86400 // segundos en un día` es peor que `let segundosEnUnDia = 86_400`, que no necesita comentario.

## El estilo de Swift

Estas costumbres no las exige el compilador, pero las sigue toda la comunidad, y el código que las respeta se lee mucho mejor:

- **Nombres en *camelCase*** para constantes, variables y funciones: `precioFinal`. Los **tipos** empiezan con mayúscula: `String`, `Int`, y los que crearás tú más adelante.
- **Sangría de 4 espacios** dentro de cada bloque. Xcode la pone sola.
- **Un espacio a cada lado de los operadores**: `a + b`, no `a+b`. Y después de las comas: `print(a, b)`.
- **Una instrucción por línea.** Swift deja separar varias con `;`, pero nadie lo hace.
- **Líneas en blanco para separar ideas**, como los párrafos de un texto.
- **Nombres claros antes que cortos.** `let n = 5` solo vale para algo que dura dos líneas; para todo lo demás, un nombre que diga qué es.

> [!consejo] Que Xcode ordene por ti
>
> Si el código queda mal sangrado, selecciónalo y pulsa <kbd>Control</kbd> + <kbd>I</kbd> (**Editor → Structure → Re-Indent**). Xcode recoloca la sangría de todo lo seleccionado.

## Comparar dos versiones

Las dos hacen exactamente lo mismo:

```swift
let a=250;let b=3
let c=a*b;print(c)
```

```swift
let precioUnitario = 250
let cantidad = 3

let total = precioUnitario * cantidad
print(total)
```

Al compilador le da igual. A ti, no.

> [!resumen] En resumen
>
> `//` comenta una línea, `/* */` varias y `///` documenta. Comenta el porqué, no el qué, y prefiere un buen nombre a un comentario. Sigue el estilo de Swift: *camelCase*, sangría de 4 espacios, espacios alrededor de los operadores y una instrucción por línea.

> [!ejercicio] Practica
>
> 1. Toma uno de tus archivos de lecciones anteriores y añade un comentario de documentación `///` a cada constante importante.
> 2. Reescribe con buen estilo: `let x=1200;let y=12;let z=x/y;print("pago:",z)`.
> 3. Desactiva tres líneas de un programa con <kbd>⌘</kbd> + <kbd>/</kbd>, ejecútalo, y vuelve a activarlas.
> 4. Busca en tu código un comentario que diga *qué* hace una línea y sustitúyelo por un nombre mejor.

> [!nota] Esta lección en Kotlin
>
> [Comentarios y estilo](/cursos/kotlin/fundamentos/comentarios-y-estilo.html): los mismos comentarios, KDoc y el formateo automático de IntelliJ.

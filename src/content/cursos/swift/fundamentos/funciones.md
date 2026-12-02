---
titulo: "Funciones"
resumen: "Agrupar código con un nombre para reutilizarlo: declarar y llamar funciones con `func`, pasarles datos con parámetros y recibir un resultado con `->` y `return`."
minutos: 13
orden: 24
---

Llevas todo el módulo usando funciones que otros escribieron: `print`, `readLine`, `Int(…)`, `sorted()`. Ahora vas a escribir las tuyas. Una **función** es un trozo de código con nombre: lo escribes una vez y lo usas (lo **llamas**) todas las veces que quieras. Es la herramienta más importante para que un programa no se convierta en un muro de código imposible de leer.

## Tu primera función

```swift title="saludo.swift"
func saludar() {
    print("¡Hola!")
    print("Bienvenida/o al curso.")
}

saludar()
saludar()
```

```salida
¡Hola!
Bienvenida/o al curso.
¡Hola!
Bienvenida/o al curso.
```

- `func` anuncia que vas a declarar una función.
- `saludar` es su nombre. Como las variables, en `camelCase`, y mejor si es un **verbo**: las funciones *hacen* cosas.
- Los paréntesis `()` van vacíos porque, de momento, no recibe datos.
- Entre llaves, el **cuerpo**: lo que se ejecuta cada vez que la llamas.

Declarar la función **no la ejecuta**: solo le enseña a Swift qué hacer cuando la llames. Se ejecuta en cada `saludar()`. Por eso el saludo sale dos veces.

## Parámetros: darle datos

Una función es mucho más útil si puede trabajar con datos distintos cada vez. Los datos que recibe se llaman **parámetros** y se declaran entre los paréntesis, con su nombre y su tipo:

```swift title="parametros.swift"
func saludar(nombre: String) {
    print("¡Hola, \(nombre)!")
}

func mostrarPrecio(producto: String, precio: Int) {
    print("\(producto): $\(precio)")
}

saludar(nombre: "Ana")
saludar(nombre: "Luis")
mostrarPrecio(producto: "Café", precio: 45)
```

```salida
¡Hola, Ana!
¡Hola, Luis!
Café: $45
```

Al llamarla, escribes el nombre del parámetro y el valor: `saludar(nombre: "Ana")`. Dentro de la función, `nombre` vale "Ana" en la primera llamada y "Luis" en la segunda. Si hay varios parámetros, se separan con comas y se pasan **en el mismo orden**.

En Swift, el nombre del parámetro forma parte de la llamada, y eso hace que se lea casi como una frase. Si lo olvidas, Swift te lo recuerda:

```salida
error: missing argument label 'nombre:' in call
```

> [!nota] Parámetro y argumento
>
> Verás estas dos palabras. El **parámetro** es el nombre que aparece en la declaración (`nombre`); el **argumento** es el valor concreto que pasas al llamarla (`"Ana"`). En la práctica, mucha gente usa las dos como sinónimos.

## Devolver un resultado

Muchas funciones calculan algo y te lo **devuelven** para que lo uses. Se indica el tipo del resultado con una flecha `->` y se entrega con `return`:

```swift title="devolver.swift"
func precioConIVA(precio: Int) -> Int {
    let total = precio * 116 / 100
    return total
}

let cafe = precioConIVA(precio: 45)
let pan = precioConIVA(precio: 25)

print(cafe)
print(pan)
print(precioConIVA(precio: 100) + 10)
```

```salida
52
29
126
```

`-> Int` se lee "devuelve un `Int`". La llamada `precioConIVA(precio: 45)` **se convierte** en el valor devuelto, así que puedes guardarlo, imprimirlo o usarlo en una operación, igual que `Int("42")` o `"hola".count`.

`return` hace dos cosas: entrega el valor **y termina la función** en ese momento. Si una función promete devolver algo, todos los caminos tienen que llegar a un `return`:

```swift title="sin-return.swift" falla
func signo(numero: Int) -> String {
    if numero > 0 {
        return "positivo"
    }
}
```

```salida
sin-return.swift:5:1: error: missing return in global function expected to return 'String'
```

¿Y si `numero` es negativo? La función no sabría qué devolver. Añade un `return` al final y el error desaparece.

> [!consejo] Cuando el cuerpo es una sola expresión
>
> Si la función solo calcula y devuelve una cosa, puedes omitir `return`:
>
> ```swift
> func doble(numero: Int) -> Int {
>     numero * 2
> }
> ```

## Los parámetros son constantes

Dentro de la función, un parámetro es como un `let`: no puedes cambiarlo. Si necesitas modificar el valor, cópialo en una variable:

```swift title="parametro-let.swift" falla
func cuentaAtras(desde: Int) {
    desde -= 1
}
```

```salida
parametro-let.swift:2:11: error: left side of mutating operator isn't mutable: 'desde' is a 'let' constant
```

## Las funciones trabajan con lo que reciben

Una regla que te ahorrará muchos problemas: **una función recibe lo que necesita por sus parámetros y entrega lo que produce con `return`**. No modifica variables de fuera.

En los archivos sueltos de este módulo, el modo Swift 6 incluso lo exige (por eso los ejecutas con `-swift-version 6`). Si intentas cambiar desde una función una variable creada en el programa principal:

```swift title="global.swift" falla
var total = 0

func sumarUno() {
    total += 1
}
```

```salida
global.swift:4:5: error: main actor-isolated var 'total' can not be mutated from a nonisolated context
```

El mensaje habla de cosas que verás en el módulo de concurrencia (*actores*, *aislamiento*): Swift 6 protege las variables del programa principal para que nunca las cambien dos tareas a la vez. Por ahora, quédate con la solución, que además es mejor diseño: pasa el valor por parámetro y devuelve el nuevo.

```swift title="sin-global.swift"
func sumarUno(a total: Int) -> Int {
    total + 1
}

var total = 0
total = sumarUno(a: total)
total = sumarUno(a: total)
print(total)
```

```salida
2
```

(Leer una **constante** de fuera sí está permitido: un `let` nunca cambia, así que no hay nada que proteger.)

## Por qué usar funciones

- **No repites código.** Si el IVA cambia, lo corriges en un solo sitio.
- **Pones nombre a las ideas.** `precioConIVA(precio: 45)` dice qué hace; `45 * 116 / 100` obliga a pensar.
- **Divides un problema grande en pequeños.** Cada función hace una cosa y se prueba por separado.

> [!resumen] En resumen
>
> `func nombre(parametro: Tipo) -> TipoDeResultado { … }` declara una función; `nombre(parametro: valor)` la llama. Los parámetros son constantes dentro de la función. `return` entrega el resultado y termina la función, y todos los caminos deben llegar a uno. Si el cuerpo es una sola expresión, `return` se puede omitir. Las funciones reciben datos por parámetro y devuelven resultados, sin cambiar variables de fuera.

> [!ejercicio] Practica
>
> 1. Escribe `func imprimirLinea()` que imprima 20 guiones, y úsala para separar secciones de un programa.
> 2. Escribe `func area(ancho: Int, alto: Int) -> Int` y úsala para calcular el área de tres habitaciones y su suma.
> 3. Escribe `func esPar(numero: Int) -> Bool` y úsala dentro de un `for` del 1 al 10.
> 4. Escribe `func calificacion(nota: Int) -> String` que devuelva "Excelente", "Bien", "Suficiente" o "Reprobado" con un `switch`.
> 5. Escribe `func maximo(a: Int, b: Int) -> Int` sin usar `max`.

> [!nota] Esta lección en Kotlin
>
> [Funciones](/cursos/kotlin/fundamentos/funciones.html): `fun`, parámetros y el tipo de retorno con `:`.

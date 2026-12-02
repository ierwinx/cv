---
titulo: "Números y operaciones"
resumen: "Sumar, restar, multiplicar y dividir; la división entera y el resto; por qué Swift no mezcla `Int` y `Double`; operadores como `+=` y qué pasa cuando un número no cabe."
minutos: 12
orden: 3
---

Calcular es lo primero que se le pide a una computadora. Las operaciones básicas en Swift son las que esperas, con un par de detalles que conviene conocer desde el principio.

## Las operaciones básicas

| Operador | Operación | Ejemplo | Resultado |
| --- | --- | --- | --- |
| `+` | Suma | `7 + 2` | `9` |
| `-` | Resta | `7 - 2` | `5` |
| `*` | Multiplicación | `7 * 2` | `14` |
| `/` | División | `7 / 2` | `3` |
| `%` | Resto de la división | `7 % 2` | `1` |

```swift title="cuentas.swift"
let precio = 250
let cantidad = 3
let total = precio * cantidad

print("Total:", total)
print("Por persona, entre 4:", total / 4)
print("Sobran:", total % 4)
```

```salida
Total: 750
Por persona, entre 4: 187
Sobran: 2
```

## La división entera

`7 / 2` da `3`, no `3.5`. Ya lo viste en la lección de tu primer proyecto: **cuando divides dos `Int`, el resultado es un `Int`**, y la parte decimal se descarta (no se redondea: se corta). Si quieres decimales, al menos uno de los números tiene que ser `Double`:

```swift title="division.swift"
print(7 / 2)
print(7.0 / 2)
print(7 / 2.0)
```

```salida
3
3.5
3.5
```

## El resto: `%`

`%` da lo que sobra de una división entera. `17 % 5` es `2`, porque 17 entre 5 cabe 3 veces (15) y sobran 2. Parece poco útil, pero lo usarás mucho:

- **Saber si un número es par**: si `numero % 2` es `0`, es par.
- **Repartir en grupos**: 750 entre 4 personas son 187 cada una, y sobran `750 % 4`, es decir, 2.
- **Dar la vuelta**: las horas de un reloj van de 0 a 23; `(hora + 5) % 24` suma cinco horas sin pasarse de 23.

## Swift no mezcla `Int` y `Double`

Aquí está la gran diferencia con otros lenguajes:

```swift title="mezcla.swift" falla
let personas = 3
let precio = 99.5
print(personas * precio)
```

```salida
mezcla.swift:3:16: error: binary operator '*' cannot be applied to operands of type 'Int' and 'Double'
```

Swift **nunca convierte un tipo en otro por su cuenta**, ni siquiera de entero a decimal. Tienes que pedírselo tú. Lo verás con calma en la lección de conversiones; por adelantar:

```swift title="mezcla.swift"
let personas = 3
let precio = 99.5
print(Double(personas) * precio)
```

```salida
298.5
```

> [!nota] ¿Y por qué `7.0 / 2` sí funciona?
>
> Porque el `2` escrito tal cual, sin guardar en ninguna constante, todavía no tiene tipo decidido: Swift ve que lo divides entre un `Double` y lo trata como `2.0`. En cuanto un número está guardado en una constante `Int`, ya es `Int` para siempre.

## Los decimales no son exactos

```swift title="decimales.swift"
print(0.1 + 0.2)
print(45.0 * 1.16)
```

```salida
0.30000000000000004
52.199999999999996
```

No es un error de Swift: la computadora guarda los `Double` en binario, y la mayoría de los decimales (como `0.1`) no tienen una representación binaria exacta, igual que 1/3 no la tiene en decimal (0,3333…). La diferencia es minúscula, pero existe. Dos consecuencias prácticas:

- Para **mostrar** un decimal, redondéalo (lo verás en la lección de conversiones y, con más formato, en el módulo de apps).
- Para **dinero**, no uses `Double`: guarda los centavos en un `Int` (`4500` en vez de `45.00`) o usa el tipo `Decimal` de Apple, que verás cuando lo necesites.

## El orden de las operaciones

Como en matemáticas: primero multiplicaciones y divisiones, después sumas y restas. Usa paréntesis para cambiar el orden, y también cuando no lo cambien pero ayuden a leer:

```swift title="orden.swift"
print(2 + 3 * 4)
print((2 + 3) * 4)
```

```salida
14
20
```

## Operar y guardar a la vez

Cambiar una variable a partir de su propio valor es tan habitual que tiene atajos:

| Atajo | Equivale a |
| --- | --- |
| `puntos += 10` | `puntos = puntos + 10` |
| `puntos -= 3` | `puntos = puntos - 3` |
| `puntos *= 2` | `puntos = puntos * 2` |
| `puntos /= 2` | `puntos = puntos / 2` |

```swift title="atajos.swift"
var puntos = 100
puntos += 10
puntos *= 2
print(puntos)
```

```salida
220
```

> [!nota] No existe `++`
>
> En otros lenguajes verás `puntos++` para sumar 1. Swift lo tuvo y lo eliminó en 2016 porque causaba más confusión que ayuda. Escribe `puntos += 1`.

## Números grandes y legibles

Puedes poner guiones bajos dentro de un número para que se lea mejor; Swift los ignora:

```swift title="grandes.swift"
let poblacion = 8_200_000_000
print(poblacion)
```

```salida
8200000000
```

## Cuando un número no cabe

Un `Int` tiene un máximo: `Int.max`, que en las Mac, iPhone y iPad actuales es 9 223 372 036 854 775 807. ¿Qué pasa si te pasas?

```swift title="desbordar.swift" falla
let demasiado = Int.max + 1
```

```salida
desbordar.swift:1:25: error: arithmetic operation '9223372036854775807 + 1' (on type 'Int') results in an overflow
```

Si el compilador puede verlo, no compila. Y si ocurre mientras el programa corre (porque el número sale de un cálculo), **el programa se detiene** en esa línea. Swift prefiere parar a darte un resultado equivocado sin avisar. En la práctica, con un `Int` de ese tamaño, solo te pasará si hay un error en tu lógica.

## Algunas funciones útiles

```swift title="funciones.swift"
print(abs(-8))
print(max(3, 9))
print(min(3, 9))
print(16.0.squareRoot())
```

```salida
8
9
3
4.0
```

`abs` da el valor absoluto (el número sin signo), `max` y `min` el mayor y el menor, y `.squareRoot()` la raíz cuadrada de un `Double`.

> [!resumen] En resumen
>
> Swift tiene `+`, `-`, `*`, `/` y `%`. Entre dos `Int`, `/` da un entero y descarta los decimales. Swift no mezcla `Int` y `Double`: hay que convertir explícitamente. `+=`, `-=`, `*=` y `/=` operan y guardan a la vez. Si un cálculo se desborda, Swift no compila o detiene el programa.

> [!ejercicio] Practica
>
> 1. Calcula cuántos segundos tiene un día, guardando primero horas, minutos y segundos en constantes.
> 2. Tienes 1 000 pesos y cada boleto cuesta 135. Calcula cuántos boletos puedes comprar y cuánto te sobra.
> 3. Calcula la media de tres notas `Int` (8, 9 y 7) **con decimales**. Pista: convierte a `Double`.
> 4. Crea `var saldo = 500` y aplica, con atajos, un depósito de 200, un retiro de 50 y duplica el resultado.
> 5. Comprueba con `%` si 2026 es par.

> [!nota] Esta lección en Kotlin
>
> [Números y operaciones](/cursos/kotlin/fundamentos/numeros-y-operaciones.html): las mismas cuentas, con una diferencia sorprendente al desbordar.

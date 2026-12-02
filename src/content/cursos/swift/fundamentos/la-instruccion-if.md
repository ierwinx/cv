---
titulo: "La instrucción if"
resumen: "Ejecutar código solo cuando se cumple una condición con `if`, y tener un plan B con `else`. Las llaves, los bloques y por qué la condición tiene que ser un `Bool`."
minutos: 10
orden: 9
---

Con las comparaciones tu programa ya sabe hacerse preguntas. Ahora va a **actuar** según la respuesta.

## `if`: solo si se cumple

```swift title="if.swift"
let temperatura = 34

if temperatura > 30 {
    print("Hace calor. Lleva agua.")
}

print("Que tengas buen día.")
```

```salida
Hace calor. Lleva agua.
Que tengas buen día.
```

Se lee tal cual: "**si** `temperatura > 30`, haz lo de dentro". Lo que está entre las llaves `{ }` se llama **bloque**, y solo se ejecuta si la condición vale `true`. Lo que va después de la llave de cierre se ejecuta siempre.

Cambia `temperatura` a `20` y ejecuta otra vez:

```salida
Que tengas buen día.
```

El aviso ha desaparecido: la condición dio `false` y Swift se saltó el bloque entero.

## `else`: el plan B

Muchas veces quieres hacer una cosa **o** la otra. Para eso está `else` ("si no"):

```swift title="else.swift"
let saldo = 80
let precio = 120

if saldo >= precio {
    print("Compra realizada.")
} else {
    print("Saldo insuficiente. Te faltan \(precio - saldo).")
}
```

```salida
Saldo insuficiente. Te faltan 40.
```

Exactamente **uno** de los dos bloques se ejecuta, nunca los dos, nunca ninguno.

## Las reglas de escritura

- **Sin paréntesis** alrededor de la condición. Se pueden poner, pero en Swift no se acostumbra.
- **Las llaves son obligatorias**, aunque el bloque tenga una sola línea. Si las olvidas, Swift no compila:

```swift title="sin-llaves.swift" falla
let x = 5
if x > 3 print("mayor")
```

```salida
sin-llaves.swift:2:10: error: expected '{' after 'if' condition
```

- **El contenido del bloque va sangrado** 4 espacios. Swift no lo exige, pero hace que se vea de un vistazo qué está dentro del `if`.
- `else` va en la misma línea que la llave de cierre del `if`: `} else {`.

## La condición tiene que ser un `Bool`

En algunos lenguajes puedes escribir `if edad` y el lenguaje interpreta que un número distinto de cero es "verdadero". Swift no: la condición tiene que ser un `Bool`, sin trucos.

```swift title="condicion.swift" falla
let edad = 5
if edad {
    print("Tiene edad")
}
```

```salida
condicion.swift:2:4: error: type 'Int' cannot be used as a boolean; test for '!= 0' instead
```

El propio error te dice qué escribir: `if edad != 0`. Ser explícito evita muchísimos errores sutiles.

## Usar un `Bool` directamente

Si ya tienes un `Bool` guardado, no hace falta compararlo con `true`. Su nombre ya es la pregunta:

```swift title="bool-directo.swift"
let tieneDescuento = true
var precio = 500.0

if tieneDescuento {
    precio *= 0.9
}

print("A pagar: \(precio)")
```

```salida
A pagar: 450.0
```

`if tieneDescuento == true` funciona igual, pero es redundante. Con buenos nombres, el código se lee como una frase: "si tiene descuento, aplica el 10 %".

## Lo que nace en un bloque, se queda en el bloque

Una constante o variable creada **dentro** de las llaves solo existe ahí dentro:

```swift title="ambito.swift" falla
let puntos = 120
if puntos > 100 {
    let premio = "Medalla de oro"
    print(premio)
}
print(premio)
```

```salida
ambito.swift:6:7: error: cannot find 'premio' in scope
```

Al cerrar la llave, `premio` desaparece. Si necesitas el valor después, créalo antes del `if`. A la zona del código donde existe un nombre se le llama su **ámbito** (*scope*); por eso el error dice *in scope*.

> [!resumen] En resumen
>
> `if condición { … }` ejecuta el bloque solo si la condición es `true`. `else { … }` es lo que se ejecuta si no. En Swift las llaves son obligatorias, los paréntesis no se usan y la condición tiene que ser un `Bool`. Lo que se declara dentro de un bloque no existe fuera.

> [!ejercicio] Practica
>
> 1. Guarda una edad e imprime "Puedes votar" o "Todavía no puedes votar".
> 2. Guarda un número e imprime si es par o impar. Pista: `%`.
> 3. Simula una contraseña: guarda la correcta y la escrita, e imprime "Bienvenido" o "Contraseña incorrecta".
> 4. Crea un `Bool` `esFinDeSemana` y una hora de despertador: 9 si es fin de semana, 7 si no. Imprime la hora. Pista: declara la variable antes del `if`.

> [!nota] Esta lección en Kotlin
>
> [La instrucción if](/cursos/kotlin/fundamentos/la-instruccion-if.html): con la condición entre paréntesis.

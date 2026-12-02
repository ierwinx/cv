---
titulo: "Pedir datos al usuario"
resumen: "Leer lo que escribe la persona con `readLine()`, por qué devuelve un opcional, convertir la respuesta en número con seguridad y escribir preguntas en la misma línea."
minutos: 11
orden: 15
---

Hasta ahora todos los datos de tus programas estaban escritos en el código. Eso se acaba: en esta lección tu programa **le pregunta cosas a la persona** que lo usa y trabaja con lo que responda. Es el momento en que juntas todo lo del bloque: textos, conversiones, condiciones y opcionales.

## `readLine()`: leer una línea

```swift title="saludo.swift"
print("¿Cómo te llamas?")
let nombre = readLine() ?? ""
print("Hola, \(nombre). Encantado.")
```

Ejecútalo en la Terminal con `swift -swift-version 6 saludo.swift`. El programa escribe la pregunta y **se queda esperando**. Escribe tu nombre y pulsa <kbd>Intro</kbd>:

<!-- entrada: Ana -->
```salida
¿Cómo te llamas?
Ana
Hola, Ana. Encantado.
```

La segunda línea, `Ana`, es la que escribiste tú. `readLine()` lee todo lo que escribas hasta que pulses <kbd>Intro</kbd> y te lo da como texto, sin el salto de línea final.

> [!nota] ¿Por qué `?? ""`?
>
> `readLine()` devuelve un **`String?`**, un opcional. Puede que no haya nada que leer: por ejemplo, si la persona cierra la entrada pulsando <kbd>Control</kbd> + <kbd>D</kbd>, o si el programa no se está ejecutando en una terminal. Con lo que aprendiste en las dos lecciones anteriores, ya sabes qué hacer: `?? ""` usa un texto vacío en ese caso.

> [!consejo] En Xcode también funciona
>
> Si ejecutas el programa desde un proyecto de línea de comandos en Xcode, escribe la respuesta en la **consola** de abajo y pulsa <kbd>Intro</kbd>. Haz clic en la consola primero para que el cursor esté ahí.

## Preguntar en la misma línea

Queda más natural si la respuesta se escribe justo después de la pregunta. `print` añade siempre un salto de línea al final; para evitarlo, dile que termine con un texto vacío:

```swift title="misma-linea.swift"
print("¿Cuál es tu color favorito? ", terminator: "")
let color = readLine() ?? ""
print("El \(color) es un gran color.")
```

<!-- entrada: verde -->
```salida
¿Cuál es tu color favorito? verde
El verde es un gran color.
```

`terminator: ""` significa "al terminar, no escribas nada" (por defecto escribe un salto de línea). Fíjate en el espacio al final de la pregunta, para que la respuesta no quede pegada.

## Pedir un número

Lo que devuelve `readLine()` siempre es **texto**, aunque la persona escriba `25`. Para usarlo como número hay que convertirlo, y la conversión puede fallar. Aquí es donde todo encaja:

```swift title="edad.swift"
print("¿En qué año naciste? ", terminator: "")

if let texto = readLine(), let anio = Int(texto) {
    let edad = 2026 - anio
    print("Este año cumples \(edad).")
} else {
    print("Eso no parece un año.")
}
```

<!-- entrada: 1995 -->
```salida
¿En qué año naciste? 1995
Este año cumples 31.
```

Y si alguien escribe otra cosa:

```salida
¿En qué año naciste? noventa y cinco
Eso no parece un año.
```

El `if let` abre **dos** opcionales seguidos: primero el que devuelve `readLine()` y luego el de `Int(texto)`. Si cualquiera de los dos está vacío, va al `else`. El programa nunca se cae, escriba lo que escriba la persona.

> [!aviso] Nunca te fíes de lo que escribe una persona
>
> Escribirá letras donde pides números, dejará espacios al final, pulsará <kbd>Intro</kbd> sin escribir nada. No es mala fe: es lo normal. Un programa bien hecho **comprueba todo lo que recibe de fuera**. Los opcionales de Swift te obligan a hacerlo, y es una de sus grandes ventajas.

## Un programa completo

Juntando todo el bloque, una calculadora de propinas:

```swift title="propina.swift"
print("Total de la cuenta: ", terminator: "")
let textoTotal = readLine() ?? ""

print("Porcentaje de propina (10, 15 o 20): ", terminator: "")
let textoPorcentaje = readLine() ?? ""

if let total = Double(textoTotal), let porcentaje = Double(textoPorcentaje), total > 0 {
    let propina = total * porcentaje / 100
    print("Propina: \(propina.rounded())")
    print("Total a pagar: \((total + propina).rounded())")
} else {
    print("Revisa los datos: tienen que ser números y el total, mayor que cero.")
}
```

<!-- entrada: 840\n15 -->
```salida
Total de la cuenta: 840
Porcentaje de propina (10, 15 o 20): 15
Propina: 126.0
Total a pagar: 966.0
```

> [!resumen] En resumen
>
> `readLine()` espera a que la persona escriba una línea y la devuelve como `String?`. Ábrelo con `?? ""` o con `if let`. Lo que devuelve siempre es texto: para números, conviértelo con `Int(…)` o `Double(…)` y comprueba que la conversión funcionó. `print(…, terminator: "")` deja el cursor en la misma línea que la pregunta.

> [!ejercicio] Practica
>
> 1. Pregunta el nombre y la ciudad, y responde con una frase que use los dos.
> 2. Pide dos números y muestra su suma, resta, multiplicación y división. Si alguno no es un número, avisa. Si el segundo es cero, no dividas.
> 3. Pide una nota del 0 al 10 y responde con el mensaje de la lección de `switch` (Excelente, Bien…). Si no es un número o está fuera de rango, avísalo.
> 4. Pide una contraseña e imprime si tiene al menos 8 caracteres y si contiene un `@`.
> 5. Ejecuta tu programa y, cuando te pregunte, pulsa <kbd>Control</kbd> + <kbd>D</kbd> sin escribir nada. ¿Qué pasa? ¿Por qué no se cae?

> [!nota] Esta lección en Kotlin
>
> [Pedir datos al usuario](/cursos/kotlin/fundamentos/pedir-datos-al-usuario.html): `readln()` y `readlnOrNull()`.

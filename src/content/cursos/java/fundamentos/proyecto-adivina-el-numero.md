---
titulo: "Proyecto: adivina el número"
resumen: "Junta todo lo del módulo en un juego completo de terminal: niveles de dificultad con `switch`, números al azar con `Random`, bucles, métodos, validación con excepciones y un récord por partida."
minutos: 25
orden: 15
---

Es hora de juntar todo lo que aprendiste en un programa completo: un juego en el que la computadora piensa un número y tú intentas adivinarlo. Parece sencillo, pero usa casi todo el módulo: variables, decisiones, `switch`, bucles, arreglos, métodos y excepciones.

## Qué tiene que hacer

1. Preguntar el nivel: **fácil** (del 1 al 50, 10 intentos), **normal** (1 a 100, 7 intentos) o **difícil** (1 a 1000, 10 intentos).
2. Pensar un número al azar dentro del rango.
3. Pedir intentos hasta acertar o quedarse sin intentos, diciendo en cada uno si el número secreto es **mayor** o **menor**.
4. No romperse si alguien escribe algo que no es un número, ni contar ese intento.
5. Al terminar, preguntar si quieres jugar otra vez y, al salir, mostrar tu mejor partida.

Antes de mirar la solución, **intenta hacerlo tú**. Aunque te quede a medias, aprenderás mucho más al comparar.

## Números al azar

Lo único nuevo es cómo obtener un número aleatorio. Java tiene la clase **`Random`**:

```java title="Azar.java"
void main() {
    var azar = new Random();
    for (int i = 0; i < 5; i++) {
        IO.print(azar.nextInt(1, 7) + " ");
    }
    IO.println();
}
```

```salida varia
4 1 6 6 2 
```

`azar.nextInt(desde, hasta)` da un entero entre `desde` (incluido) y `hasta` (**sin** incluir), así que `nextInt(1, 7)` simula un dado. Cada ejecución da números distintos. (`new Random()` crea el generador; el `new` lo entenderás en el siguiente módulo.)

## Diseñar con métodos

Antes de escribir código, piensa en **qué piezas** tiene el programa. Una buena división:

| Método | Qué hace |
| --- | --- |
| `main` | Repite partidas mientras quieras jugar y guarda el récord. |
| `elegirNivel` | Pregunta el nivel y devuelve el máximo y los intentos. |
| `jugar` | Juega una partida completa y devuelve en cuántos intentos ganaste (o 0 si perdiste). |
| `pedirEntero` | Pide un número hasta que sea válido (la de la lección de excepciones). |
| `preguntarSiNo` | Pregunta algo de sí o no. |

`elegirNivel` necesita devolver **dos** datos (el máximo y los intentos). Un método solo devuelve un valor, así que devolverá un arreglo de dos `int`. En el próximo módulo aprenderás una forma mucho más elegante: los *records*.

## La solución

```java title="Adivina.java"
void main() {
    IO.println("🎲 ADIVINA EL NÚMERO");
    int mejor = 0;

    do {
        int[] nivel = elegirNivel();
        int intentos = jugar(nivel[0], nivel[1]);

        if (intentos > 0 && (mejor == 0 || intentos < mejor)) {
            mejor = intentos;
            IO.println("🏆 ¡Nuevo récord!");
        }
    } while (preguntarSiNo("¿Otra partida? (s/n): "));

    if (mejor > 0) {
        IO.println("Tu mejor partida: " + mejor + " intentos. ¡Hasta luego!");
    } else {
        IO.println("¡Hasta luego!");
    }
}

int[] elegirNivel() {
    IO.println();
    IO.println("1. Fácil   (1 a 50, 10 intentos)");
    IO.println("2. Normal  (1 a 100, 7 intentos)");
    IO.println("3. Difícil (1 a 1000, 10 intentos)");

    while (true) {
        int opcion = pedirEntero("Nivel: ");
        switch (opcion) {
            case 1 -> { return new int[] {50, 10}; }
            case 2 -> { return new int[] {100, 7}; }
            case 3 -> { return new int[] {1000, 10}; }
            default -> IO.println("Elige 1, 2 o 3.");
        }
    }
}

int jugar(int maximo, int intentosMaximos) {
    int secreto = new Random().nextInt(1, maximo + 1);
    IO.println("Pensé un número del 1 al " + maximo + ". Tienes " + intentosMaximos + " intentos.");

    for (int intento = 1; intento <= intentosMaximos; intento++) {
        int numero = pedirEntero("Intento " + intento + ": ");

        if (numero == secreto) {
            IO.println("✅ ¡Correcto! Lo adivinaste en " + intento + " intentos.");
            return intento;
        } else if (numero < secreto) {
            IO.println("Es mayor ⬆️");
        } else {
            IO.println("Es menor ⬇️");
        }
    }

    IO.println("❌ Se acabaron los intentos. Era el " + secreto + ".");
    return 0;
}

int pedirEntero(String pregunta) {
    while (true) {
        try {
            return Integer.parseInt(IO.readln(pregunta).strip());
        } catch (NumberFormatException e) {
            IO.println("Escribe un número entero.");
        }
    }
}

boolean preguntarSiNo(String pregunta) {
    String respuesta = IO.readln(pregunta).strip().toLowerCase();
    return respuesta.equals("s") || respuesta.equals("si") || respuesta.equals("sí");
}
```

Una partida se ve así (tus números serán otros):

<!-- entrada: 2\n50\n25\ntreinta\n37\n43\n40\nn -->
```salida varia
🎲 ADIVINA EL NÚMERO

1. Fácil   (1 a 50, 10 intentos)
2. Normal  (1 a 100, 7 intentos)
3. Difícil (1 a 1000, 10 intentos)
Nivel: 2
Pensé un número del 1 al 100. Tienes 7 intentos.
Intento 1: 50
Es menor ⬇️
Intento 2: 25
Es mayor ⬆️
Intento 3: treinta
Escribe un número entero.
Intento 3: 37
Es mayor ⬆️
Intento 4: 43
Es menor ⬇️
Intento 5: 40
✅ ¡Correcto! Lo adivinaste en 5 intentos.
🏆 ¡Nuevo récord!
¿Otra partida? (s/n): n
Tu mejor partida: 5 intentos. ¡Hasta luego!
```

## Cómo está construido

- **`main` cuenta la historia completa** en pocas líneas: elegir nivel, jugar, actualizar el récord, repetir. Un `do`–`while` encaja perfecto, porque siempre se juega al menos una partida.
- **`elegirNivel`** usa `while (true)` + `switch`: los casos válidos hacen `return` y salen; el `default` avisa y el bucle vuelve a preguntar. Fíjate en las llaves de `case 1 -> { return …; }`: `return` es una instrucción completa, y en un `switch` con flechas las instrucciones así van entre llaves.
- **`jugar`** usa `for` porque el número máximo de intentos es conocido. Al acertar, `return intento` sale del método en ese momento, con el bucle a medias.
- **`pedirEntero`** garantiza que un texto inválido nunca rompe el juego ni gasta un intento, porque el `for` de `jugar` no avanza hasta tener un número.
- **El récord** empieza en 0, que aquí significa "todavía no hay". La condición `mejor == 0 || intentos < mejor` cubre la primera victoria y las siguientes.

> [!consejo] Así se juega bien
>
> Con la estrategia de dividir siempre el rango por la mitad (50, luego 25 o 75…) se adivina cualquier número del 1 al 100 en 7 intentos como máximo. Por eso el nivel normal da exactamente 7. Esa estrategia se llama **búsqueda binaria** y es una de las ideas más importantes de la informática.

> [!resumen] En resumen
>
> Un programa completo se diseña primero en piezas: cada método con una tarea clara y un nombre que la explica, y `main` contando la historia. `new Random().nextInt(desde, hasta)` da enteros al azar sin incluir `hasta`. Validar la entrada con excepciones y bucles hace que el programa no se rompa nunca por lo que escriba la persona.

> [!ejercicio] Retos
>
> 1. Añade un cuarto nivel, **personalizado**, que pregunte el máximo y el número de intentos.
> 2. Avisa con "¡Caliente! 🔥" cuando el intento esté a 5 o menos del secreto (pista: `Math.abs(numero - secreto)`).
> 3. Si alguien repite un número que ya intentó, avísale y no cuentes el intento (pista: guarda los intentos en un arreglo).
> 4. Al final, muestra cuántas partidas jugaste, cuántas ganaste y el porcentaje de victorias.
> 5. Invierte los papeles: **tú** piensas el número y la computadora lo adivina con búsqueda binaria, mientras le respondes "mayor", "menor" o "correcto".

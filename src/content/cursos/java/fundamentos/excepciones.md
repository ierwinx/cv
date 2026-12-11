---
titulo: "Excepciones: cuando algo sale mal"
resumen: "Captura errores con `try` y `catch` para que el programa no se detenga, distingue tipos de excepción, usa `finally`, lanza las tuyas con `throw` y entiende la diferencia entre excepciones comprobadas y no comprobadas."
minutos: 16
orden: 14
---

Hasta ahora, cuando alguien escribía `quince` en lugar de `15`, tu programa se detenía con una `NumberFormatException`. Un programa de verdad no puede romperse porque alguien teclee mal: tiene que **reaccionar**. Para eso existen `try` y `catch`.

## `try` y `catch`

```java title="Capturar.java"
void main() {
    String texto = IO.readln("Edad: ");

    try {
        int edad = Integer.parseInt(texto);
        IO.println("El año que viene tendrás " + (edad + 1));
    } catch (NumberFormatException e) {
        IO.println("«" + texto + "» no es un número.");
    }

    IO.println("El programa sigue funcionando.");
}
```

<!-- entrada: quince -->
```salida
Edad: quince
«quince» no es un número.
El programa sigue funcionando.
```

- En el bloque **`try`** ("intenta") va el código que puede fallar.
- Si algo dentro lanza una excepción, Java **abandona el `try` en ese mismo punto** (la línea del "año que viene" no se ejecuta) y salta al bloque **`catch`** ("atrapa") cuyo tipo coincida.
- Si no hay ningún error, el `catch` se salta.
- En los dos casos, el programa **sigue** después.

`e` es una variable con la excepción atrapada. Tiene información útil, como `e.getMessage()`, que da el detalle (`For input string: "quince"`).

## Volver a preguntar

Juntando `try` con un bucle, puedes insistir hasta tener un dato válido. Es tan útil que conviene hacerlo método:

```java title="PedirEntero.java"
void main() {
    int edad = pedirEntero("Edad: ");
    IO.println("Registrada: " + edad);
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
```

<!-- entrada: quince\n15.5\n15 -->
```salida
Edad: quince
Escribe un número entero.
Edad: 15.5
Escribe un número entero.
Edad: 15
Registrada: 15
```

El `return` sale del método (y por tanto del bucle) en cuanto la conversión funciona.

## Varios tipos de error

Distintos problemas lanzan distintas excepciones, y puedes tratarlas por separado con varios `catch`:

```java title="VariosCatch.java"
void main() {
    int[] calificaciones = {9, 8, 10};
    String texto = IO.readln("¿Qué posición quieres ver? ");

    try {
        int posicion = Integer.parseInt(texto);
        IO.println("Calificación: " + calificaciones[posicion]);
    } catch (NumberFormatException e) {
        IO.println("Eso no es un número.");
    } catch (ArrayIndexOutOfBoundsException e) {
        IO.println("Solo hay posiciones de 0 a " + (calificaciones.length - 1) + ".");
    }
}
```

<!-- entrada: 7 -->
```salida
¿Qué posición quieres ver? 7
Solo hay posiciones de 0 a 2.
```

Si dos excepciones se tratan igual, puedes juntarlas con `|`: `catch (NumberFormatException | ArrayIndexOutOfBoundsException e)`.

### Las excepciones son una familia

Las excepciones se organizan como un árbol genealógico. Arriba de todo está **`Exception`**, y debajo hay ramas cada vez más concretas:

```texto
Exception
├── IOException                       (problemas de archivos y red)
└── RuntimeException
    ├── ArithmeticException           (por ejemplo, dividir un int entre 0)
    ├── NullPointerException
    ├── IllegalArgumentException
    │   └── NumberFormatException
    └── IndexOutOfBoundsException
        └── ArrayIndexOutOfBoundsException
```

Un `catch` atrapa su tipo **y todos los que cuelgan de él**. `catch (RuntimeException e)` atraparía todas las de su rama. Por eso, con varios `catch`, **los más concretos van primero**.

> [!aviso] No atrapes todo sin pensar
>
> `catch (Exception e) { }` con el bloque vacío "funciona", pero esconde **todos** los errores, incluidos los que no esperabas, y luego no sabes por qué tu programa hace cosas raras. Atrapa solo lo que sabes manejar, y como mínimo muestra o registra el error.

## `finally`: siempre se ejecuta

Un bloque **`finally`** se ejecuta **siempre** al final, haya habido error o no, incluso si el `try` hace `return`:

```java title="Finally.java"
void main() {
    dividir(10, 2);
    dividir(10, 0);
}

void dividir(int a, int b) {
    try {
        IO.println("Resultado: " + a / b);
    } catch (ArithmeticException e) {
        IO.println("Error: " + e.getMessage());
    } finally {
        IO.println("Operación terminada.");
    }
}
```

```salida
Resultado: 5
Operación terminada.
Error: / by zero
Operación terminada.
```

Se usa para **limpiar**: cerrar un archivo, una conexión a la base de datos… Aunque, como verás en el módulo de archivos, Java tiene una forma mejor de cerrar cosas: `try` con recursos.

## Lanzar tus propias excepciones: `throw`

Tus métodos también pueden lanzar excepciones cuando reciben algo inaceptable. Así avisan a quien los llamó de que **no pueden hacer su trabajo**:

```java title="Lanzar.java"
void main() {
    try {
        registrar("Ana", 9.5);
        registrar("Luis", 12);
    } catch (IllegalArgumentException e) {
        IO.println("No se pudo registrar: " + e.getMessage());
    }
}

void registrar(String alumno, double calificacion) {
    if (calificacion < 0 || calificacion > 10) {
        throw new IllegalArgumentException("la calificación debe estar entre 0 y 10, y fue " + calificacion);
    }
    IO.println("Registrada: " + alumno + " → " + calificacion);
}
```

```salida
Registrada: Ana → 9.5
No se pudo registrar: la calificación debe estar entre 0 y 10, y fue 12.0
```

`throw new TipoDeExcepcion("mensaje")` crea una excepción y la lanza. El método se detiene ahí mismo. Las más usadas para esto:

- **`IllegalArgumentException`**: un argumento no es válido.
- **`IllegalStateException`**: no se puede hacer eso **ahora** (por ejemplo, calificar a un alumno dado de baja).

> [!consejo] Falla pronto y con un buen mensaje
>
> Es mucho mejor que `registrar` se niegue en el momento, con un mensaje que diga qué esperaba y qué recibió, a que guarde un 12 y el error aparezca semanas después en un promedio absurdo. A esta práctica se le llama ***fail fast***.

## Comprobadas y no comprobadas

Hay dos clases de excepciones, y el compilador las trata distinto:

- **No comprobadas** (*unchecked*): las de la rama `RuntimeException`. Suelen indicar un **error de programación** (un índice mal calculado, un `null` olvidado) o un dato inválido. El compilador no te obliga a atraparlas.
- **Comprobadas** (*checked*): todas las demás, como `IOException`. Representan problemas **del mundo exterior** que pueden pasar aunque tu código sea perfecto: el archivo no existe, la red se cayó. **El compilador te obliga** a hacer algo con ellas: atraparlas con `catch` o declarar que tu método las deja pasar con `throws`:

```java
void leerArchivo() throws IOException {
    // código que puede lanzar IOException
}
```

`throws IOException` avisa: "este método puede lanzar una `IOException`, que se encargue quien me llame". Las verás de verdad en el módulo de archivos y en el de bases de datos. Por ahora basta con que, cuando el compilador diga `unreported exception … must be caught or declared to be thrown`, sepas qué te está pidiendo.

> [!resumen] En resumen
>
> `try { … } catch (Tipo e) { … }` atrapa una excepción y deja que el programa siga; con varios `catch`, los tipos más concretos van primero. `finally` se ejecuta siempre. `throw new IllegalArgumentException("…")` lanza tu propia excepción cuando un dato no es aceptable. Las excepciones comprobadas (como `IOException`) deben atraparse o declararse con `throws`; las de `RuntimeException`, no.

> [!ejercicio] Practica
>
> 1. Escribe `double pedirDecimal(String pregunta)` que insista hasta recibir un número decimal válido.
> 2. Pide dos enteros y divídelos; atrapa tanto el texto inválido como la división entre cero, con un mensaje distinto para cada uno.
> 3. Escribe `void validarGrupo(char grupo)` que lance `IllegalArgumentException` si el grupo no es `'A'`, `'B'` o `'C'`, y pruébalo con un `try`.
> 4. ¿Qué imprime un método con `try { return 1; } finally { IO.println("fin"); }`? Pruébalo.

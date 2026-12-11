---
titulo: "Leer del teclado"
resumen: "Haz programas interactivos: lee lo que escribe el usuario con `IO.readln`, conviértelo en número con `Integer.parseInt` y `Double.parseDouble` y entiende qué pasa cuando escribe algo que no es un número."
minutos: 10
orden: 6
---

Hasta ahora tus programas hacían siempre lo mismo. Para que sean interactivos, tienen que **preguntar** a quien los usa. En Java moderno eso se hace con **`IO.readln`**.

## Leer un texto

```java title="Saludo.java"
void main() {
    String nombre = IO.readln("¿Cómo te llamas? ");
    IO.println("Hola, " + nombre + ". ¡Bienvenido!");
}
```

<!-- entrada: Ana -->
```salida
¿Cómo te llamas? Ana
Hola, Ana. ¡Bienvenido!
```

`IO.readln("…")` hace tres cosas:

1. Escribe la pregunta (sin saltar de línea, para que la respuesta quede al lado).
2. **Espera** a que la persona escriba algo y pulse <kbd>Intro</kbd>. El programa se queda parado mientras tanto.
3. Devuelve lo que escribió como un `String`, sin el salto de línea.

Si no quieres mostrar pregunta, usa `IO.readln()` sin nada dentro.

> [!nota] En la salida del curso
>
> En los ejemplos interactivos, la salida muestra también lo que la persona tecleó (aquí, `Ana`), tal como lo verías en tu terminal.

## Leer números

`IO.readln` **siempre devuelve texto**, aunque la persona escriba un número. `"15"` no es lo mismo que `15`: con el texto no puedes hacer cuentas (y `+` lo uniría en lugar de sumar). Hay que **convertirlo**:

```java title="Edad.java"
void main() {
    String texto = IO.readln("¿Cuántos años tienes? ");
    int edad = Integer.parseInt(texto);

    IO.println("El año que viene tendrás " + (edad + 1));
}
```

<!-- entrada: 15 -->
```salida
¿Cuántos años tienes? 15
El año que viene tendrás 16
```

- **`Integer.parseInt(texto)`** convierte un texto en `int`.
- **`Double.parseDouble(texto)`** convierte un texto en `double` (con punto decimal: `8.5`).
- **`Long.parseLong(texto)`** convierte en `long`.

Lo normal es hacerlo en una sola línea:

```java title="Promedio.java"
void main() {
    double c1 = Double.parseDouble(IO.readln("Primera calificación: "));
    double c2 = Double.parseDouble(IO.readln("Segunda calificación: "));
    double c3 = Double.parseDouble(IO.readln("Tercera calificación: "));

    double promedio = (c1 + c2 + c3) / 3;
    IO.println("Promedio: %.1f".formatted(promedio));
}
```

<!-- entrada: 8.5\n9\n7 -->
```salida
Primera calificación: 8.5
Segunda calificación: 9
Tercera calificación: 7
Promedio: 8.2
```

## Cuando escriben algo que no es un número

¿Qué pasa si alguien escribe `quince` cuando pides la edad?

```java title="NoEsNumero.java" excepcion
void main() {
    int edad = Integer.parseInt(IO.readln("Edad: "));
    IO.println(edad);
}
```

<!-- entrada: quince -->
```salida
Edad: quince
Exception in thread "main" java.lang.NumberFormatException: For input string: "quince"
	at java.base/java.lang.NumberFormatException.forInputString(NumberFormatException.java:67)
	at java.base/java.lang.Integer.parseInt(Integer.java:529)
	at java.base/java.lang.Integer.parseInt(Integer.java:626)
	at NoEsNumero.main(NoEsNumero.java:2)
```

El programa se detiene con una **`NumberFormatException`** ("excepción de formato de número"). Fíjate en la traza: las tres primeras líneas `at java.base/…` son código de Java por dentro; la que te interesa es la primera que menciona **tu** archivo, `NoEsNumero.java:2`. Es lo correcto: Java no puede inventarse qué número quisiste decir. En la lección de excepciones aprenderás a capturar este error para volver a preguntar en lugar de detener el programa. Por ahora, escribe números válidos.

> [!aviso] Los espacios también cuentan
>
> `Integer.parseInt(" 15")` también falla, por el espacio. Si quieres ser tolerante con los espacios que alguien teclea sin querer, quítalos antes: `Integer.parseInt(IO.readln("Edad: ").strip())`.

> [!resumen] En resumen
>
> `IO.readln("pregunta")` muestra la pregunta, espera a que se pulse <kbd>Intro</kbd> y devuelve lo escrito como `String`. Para usarlo como número, conviértelo con `Integer.parseInt`, `Double.parseDouble` o `Long.parseLong`. Si el texto no es un número válido, se lanza una `NumberFormatException`.

> [!ejercicio] Practica
>
> 1. Pide el nombre y la ciudad de una persona y salúdala mencionando las dos cosas.
> 2. Pide dos números enteros e imprime su suma, su resta, su producto y su división con decimales.
> 3. Pide una temperatura en grados Celsius y conviértela a Fahrenheit (`c * 9 / 5 + 32`). Prueba con `36.6`.
> 4. Pide tu año de nacimiento y calcula cuántos años cumples en 2030.

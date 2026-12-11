---
titulo: "Entender los errores"
resumen: "Cómo leer un error de compilación de `javac` (archivo, línea, mensaje y flechita) y una excepción en tiempo de ejecución con su traza (*stack trace*). Los errores más comunes del principio."
minutos: 12
orden: 8
---

Vas a ver errores **todos los días**, y no porque lo hagas mal: es lo normal al programar, también para quien lleva veinte años. La diferencia entre alguien que empieza y alguien con experiencia no es que el segundo no tenga errores, sino que **sabe leerlos**. Esta lección te enseña a hacerlo.

En Java hay dos momentos en los que algo puede fallar:

1. **Al compilar**: `javac` encuentra algo que no cumple las reglas. El programa no llega a ejecutarse.
2. **Al ejecutar**: el código es correcto, pero algo sale mal mientras corre (una división entre cero, una posición que no existe…). Esto se llama **excepción**.

## Errores de compilación

Este programa tiene una errata:

```java title="Errores.java" falla
void main() {
    IO.println("Hola")
}
```

```consola
$ javac Errores.java
Errores.java:2: error: ';' expected
    IO.println("Hola")
                      ^
1 error
```

Cada error de compilación tiene cuatro partes. Léelas siempre en este orden:

1. **Archivo y línea**: `Errores.java:2` → archivo `Errores.java`, **línea 2**.
2. **El mensaje**: `';' expected` → "se esperaba un punto y coma".
3. **La línea de código** donde lo detectó.
4. **La flechita `^`**: el punto exacto donde se dio cuenta.

> [!consejo] La flecha marca dónde se dio cuenta, no siempre dónde está el error
>
> Si olvidas cerrar unas comillas o una llave, el compilador puede darse cuenta varias líneas después. Si en la línea que señala no ves nada raro, **mira la línea de arriba**.

### Varios errores a la vez

```java title="Errores.java" falla
void main() {
    IO.printn("Hola");
    String nombre = 5;
}
```

```consola
$ javac Errores.java
Errores.java:2: error: cannot find symbol
    IO.printn("Hola");
      ^
  symbol:   method printn(String)
  location: class IO
Errores.java:3: error: incompatible types: int cannot be converted to String
    String nombre = 5;
                    ^
2 errors
```

- **`cannot find symbol`** ("no encuentro el símbolo"): escribiste un nombre que no existe. Debajo te dice cuál (`method printn(String)`) y dónde lo buscó (`class IO`). Aquí era `println`. Es el error más frecuente: una errata o una mayúscula mal puesta.
- **`incompatible types`**: intentaste guardar un tipo de dato donde va otro. Lo verás en la lección de variables.

Si en lugar de `javac` usas `java Errores.java`, verás los mismos mensajes y, al final, una línea más: `error: compilation failed` ("la compilación falló"), que solo avisa de que no se ejecutó nada.

**Arregla siempre el primero y vuelve a compilar.** Un error suele provocar otros en cadena, y al corregir el primero desaparecen varios.

> [!nota] A veces solo ves uno
>
> Si falta un `;` o una llave, `javac` ni siquiera entiende la estructura del archivo y se detiene en ese error, aunque haya más. Al corregirlo, aparecerán los siguientes. No es que hayas creado errores nuevos: estaban esperando su turno.

## Excepciones: errores al ejecutar

Este programa compila sin problemas, pero pide la tercera nota de una lista que solo tiene dos:

```java title="Fallo.java" excepcion
void main() {
    int[] notas = {9, 8};
    IO.println(notas[2]);
}
```

```salida
Exception in thread "main" java.lang.ArrayIndexOutOfBoundsException: Index 2 out of bounds for length 2
	at Fallo.main(Fallo.java:3)
```

Cuando pasa algo así, Java **lanza una excepción**: detiene el programa y explica qué pasó. Se lee así:

- `Exception in thread "main"`: ocurrió en el hilo principal del programa.
- `java.lang.ArrayIndexOutOfBoundsException`: el **tipo** de problema. Aunque esté en inglés, el nombre lo dice todo: "índice de arreglo fuera de límites".
- `Index 2 out of bounds for length 2`: el detalle. Pediste la posición 2 y solo hay 2 elementos (las posiciones 0 y 1; lo verás en la lección de arreglos).
- `at Fallo.main(Fallo.java:3)`: **dónde**: en el método `main`, archivo `Fallo.java`, **línea 3**.

Esa lista de líneas que empiezan por `at` se llama ***stack trace*** (traza de la pila). En programas grandes será larga, porque muestra el camino completo de llamadas que llevó al error. **Busca la primera línea que mencione un archivo tuyo**: ahí suele estar la causa.

> [!nota] Aprenderás a manejarlas
>
> Que una excepción detenga el programa no es inevitable. En el módulo de fundamentos aprenderás a **capturarlas** con `try` y `catch` para reaccionar sin que el programa se rompa.

## Los errores más comunes al empezar

| Mensaje | Causa habitual |
| --- | --- |
| `';' expected` | Falta el punto y coma al final de la línea. |
| `cannot find symbol` | Errata en un nombre, mayúscula mal puesta o algo que no existe. |
| `unclosed string literal` | Abriste comillas y no las cerraste. |
| `reached end of file while parsing` | Falta una llave `}` de cierre. |
| `incompatible types` | Guardas un dato de un tipo donde va otro. |
| `class X is public, should be declared in a file named X.java` | El nombre de la clase y el del archivo no coinciden. |

> [!consejo] Copia el mensaje en un buscador
>
> Si un error no te dice nada, copia la parte del mensaje que no es tuya (por ejemplo, `incompatible types: int cannot be converted to String`) y búscala. Alguien lo habrá preguntado antes.

> [!resumen] En resumen
>
> Un error de compilación indica archivo, línea, mensaje y una flecha; arregla siempre el primero y recompila. Una excepción ocurre al ejecutar: su nombre dice el tipo de problema y el *stack trace* dice dónde, con la línea `at` que apunta a tu archivo. Leer los errores con calma es una habilidad que se entrena.

> [!ejercicio] Practica
>
> 1. Escribe un programa con tres errores distintos de la tabla y lee lo que dice `javac` de cada uno.
> 2. Quita la última llave de un programa. ¿Qué mensaje aparece y en qué línea?
> 3. Ejecuta `Fallo.java` y cambia `notas[2]` por `notas[1]`. ¿Qué imprime ahora?
> 4. Escribe `IO.println(10 / 0);`. ¿Compila? ¿Qué excepción aparece al ejecutar?

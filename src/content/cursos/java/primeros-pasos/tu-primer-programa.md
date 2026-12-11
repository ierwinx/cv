---
titulo: "Tu primer programa"
resumen: "Escribe un programa de Java en un archivo `.java`, ejecútalo con `java Hola.java` y entiende cada parte: `void main()`, las llaves, `IO.println` y el punto y coma."
minutos: 12
orden: 4
---

Llegó el momento. Vas a escribir un programa, guardarlo en un archivo y ejecutarlo. Para esta lección te basta con un editor de texto cualquiera (el Bloc de notas, TextEdit en modo texto plano o, mejor, VS Code). En la lección del editor prepararás uno de verdad.

## Escribir el programa

En tu carpeta `curso-java`, crea un archivo llamado **`Hola.java`** con este contenido:

```java title="Hola.java"
void main() {
    IO.println("¡Hola, mundo!");
}
```

> [!aviso] TextEdit en Mac
>
> TextEdit guarda por defecto en formato enriquecido (`.rtf`), que Java no entiende. Antes de escribir, usa el menú **Formato → Convertir a texto normal**. Y al guardar, comprueba que el nombre termina en `.java` y no en `.java.txt`.

## Ejecutarlo

Abre la terminal en esa carpeta y escribe:

```consola
$ java Hola.java
¡Hola, mundo!
```

¡Felicidades! Acabas de ejecutar tu primer programa de Java. Por debajo, `java` ha compilado tu archivo en memoria y lo ha ejecutado al momento. En la siguiente lección verás cómo hacer esos dos pasos por separado, que es como funcionan los proyectos grandes.

## Qué significa cada parte

```java
void main() {
    IO.println("¡Hola, mundo!");
}
```

- **`void main()`** declara el **método principal**: el punto donde empieza tu programa. Java busca un método llamado `main` y ejecuta lo que hay dentro. `void` ("vacío") significa que este método no devuelve ningún resultado; lo entenderás bien en la lección de métodos.
- **Las llaves `{` y `}`** marcan dónde empieza y dónde termina el contenido de `main`. Todo lo de dentro se llama **cuerpo**.
- **`IO.println(...)`** escribe en la terminal lo que le pases entre paréntesis y después salta de línea. `IO` es una herramienta de Java para entrada y salida (*input/output*) y `println` significa *print line*, "imprime una línea".
- **`"¡Hola, mundo!"`** es un **texto**. Los textos van siempre entre comillas dobles.
- **El punto y coma `;`** cierra cada instrucción. Olvidarlo es el error más común del primer día.
- **La sangría** (los cuatro espacios antes de `IO.println`) no es obligatoria, pero todo el mundo la usa para ver de un vistazo qué está dentro de qué.

## Varias instrucciones

Las instrucciones se ejecutan **de arriba abajo, en orden**:

```java title="Presentacion.java"
void main() {
    IO.println("Me llamo Erwin.");
    IO.println("Estoy aprendiendo Java.");
    IO.print("Esto no salta de línea... ");
    IO.println("y esto continúa en la misma.");
    IO.println();
    IO.println("Una línea en blanco arriba.");
}
```

```salida
Me llamo Erwin.
Estoy aprendiendo Java.
Esto no salta de línea... y esto continúa en la misma.

Una línea en blanco arriba.
```

- `IO.print` escribe **sin** saltar de línea.
- `IO.println()` sin nada dentro escribe solo un salto de línea.

## Mayúsculas y minúsculas

Java distingue entre mayúsculas y minúsculas: `IO.println` funciona, pero `io.println`, `IO.Println` o `Void Main` no. Al principio te equivocarás, y el compilador te avisará. Es normal.

## El nombre del archivo

Los archivos de Java terminan en **`.java`** y, por costumbre, su nombre empieza con mayúscula y junta las palabras poniendo mayúscula a cada una: `Hola.java`, `MiPrimerPrograma.java`, `CalculadoraDeNotas.java`. Esa forma de escribir se llama ***PascalCase*** y la usarás muchísimo.

> [!nota] ¿Y el `public static void main(String[] args)`?
>
> Si has visto Java antes, quizá esperabas algo como esto:
>
> ```java
> public class Hola {
>     public static void main(String[] args) {
>         System.out.println("¡Hola, mundo!");
>     }
> }
> ```
>
> Es la forma clásica, y sigue funcionando. Desde Java 25, un programa sencillo puede escribirse como en esta lección, sin la clase ni las palabras extra, y usar `IO.println` en lugar de `System.out.println`. Así puedes aprender una cosa a la vez. Cuando llegues a las clases verás qué significa cada palabra de la forma larga y cuándo hace falta.

> [!resumen] En resumen
>
> Un programa de Java vive en un archivo `.java`. Empieza en `void main()`, su cuerpo va entre llaves y cada instrucción termina en `;`. `IO.println` escribe una línea y `IO.print` escribe sin saltar. Se ejecuta con `java Archivo.java`.

> [!ejercicio] Practica
>
> 1. Crea `SobreMi.java` que imprima tu nombre, tu ciudad y tu comida favorita, cada uno en su línea.
> 2. Quita el punto y coma de una línea y ejecútalo. Lee el mensaje de error con calma: ¿qué línea señala?
> 3. Escribe `io.println` con minúscula. ¿Qué dice el error?
> 4. Usa `IO.print` tres veces seguidas y luego un `IO.println()`. ¿Qué se ve?

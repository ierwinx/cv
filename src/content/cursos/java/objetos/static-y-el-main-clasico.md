---
titulo: "static y el main clásico"
resumen: "Qué pertenece a la clase y no a cada objeto: atributos y métodos `static`, constantes `static final`, por qué `Math.max` no necesita `new`, y qué significa cada palabra de `public static void main(String[] args)`, con argumentos desde la terminal."
minutos: 14
orden: 5
---

Hasta ahora cada atributo pertenecía a **un objeto**: cada alumno, su nombre. Pero a veces un dato o una operación pertenece **a la clase entera**: la calificación mínima aprobatoria es la misma para todos los alumnos, y `Math.max(3, 7)` no necesita ningún objeto `Math` para funcionar. Eso es lo que significa **`static`**.

## Atributos `static`

Un atributo `static` existe **una sola vez**, compartido por todos los objetos de la clase. Se lee con el nombre de la clase:

```java title="Static.java"
class Alumno {
    static final double MINIMA_APROBATORIA = 6.0;
    private static int creados = 0;

    private final String nombre;
    private final double promedio;

    Alumno(String nombre, double promedio) {
        this.nombre = nombre;
        this.promedio = promedio;
        creados++;
    }

    boolean estaAprobado() {
        return promedio >= MINIMA_APROBATORIA;
    }

    static int getCreados() {
        return creados;
    }
}

void main() {
    var ana = new Alumno("Ana", 9.1);
    var beto = new Alumno("Beto", 5.9);
    var caro = new Alumno("Caro", 6.0);

    IO.println("Mínima: " + Alumno.MINIMA_APROBATORIA);
    IO.println("Alumnos creados: " + Alumno.getCreados());
    IO.println(beto.estaAprobado() + " " + caro.estaAprobado());
}
```

```salida
Mínima: 6.0
Alumnos creados: 3
false true
```

- **`MINIMA_APROBATORIA`** es `static final`: existe una vez y no cambia. Es una **constante**, y por convención se escribe en **`MAYUSCULAS_CON_GUIONES_BAJOS`**. Ya conoces algunas: `Integer.MAX_VALUE`, `Math.PI`.
- **`creados`** es `static` pero no `final`: un único contador que todos los constructores incrementan. Cada objeto tiene su `nombre`, pero solo hay un `creados`.
- Desde dentro de la clase, los miembros `static` se usan sin más (`creados++`); desde fuera, con el nombre de la clase (`Alumno.getCreados()`).

## Métodos `static`

Un método `static` **no trabaja con ningún objeto**: se llama sobre la clase. Por eso no puede usar `this` ni los atributos normales (¿de qué alumno serían?). Es lo adecuado para operaciones que solo dependen de sus parámetros:

```java title="Utilidades.java"
class Calificaciones {
    static double promedio(double... valores) {
        double suma = 0;
        for (double v : valores) {
            suma += v;
        }
        return valores.length == 0 ? 0 : suma / valores.length;
    }

    static String enLetra(double calificacion) {
        if (calificacion >= 9) return "A";
        if (calificacion >= 8) return "B";
        if (calificacion >= 7) return "C";
        if (calificacion >= 6) return "D";
        return "F";
    }
}

void main() {
    double p = Calificaciones.promedio(9, 8, 7.5);
    IO.println("%.2f → %s".formatted(p, Calificaciones.enLetra(p)));
}
```

```salida
8.17 → B
```

Así están hechas `Math`, `Arrays` o `Integer.parseInt`: clases con métodos `static` que agrupan utilidades. (Aquí los `if` de una línea sin llaves son aceptables porque cada uno es un `return` corto, uno debajo de otro, y se leen como una tabla.)

> [!aviso] No abuses de `static`
>
> Es tentador hacer todo `static` para no tener que crear objetos. Resiste: un atributo `static` que cambia (como `creados`) es un dato global que cualquier parte del programa puede alterar, y eso complica las cosas. Usa `static` para **constantes** y para **funciones puras** que solo dependen de sus parámetros. En Spring Boot casi no escribirás `static`.

## El `main` clásico

Ahora ya puedes entender la forma tradicional de escribir un programa de Java, la que verás en casi todo el código existente:

```java title="Programa.java" args="Ana Luis"
public class Programa {
    public static void main(String[] args) {
        System.out.println("Hola desde el main clásico");
        System.out.println("Recibí " + args.length + " argumentos");
        for (String arg : args) {
            System.out.println("- " + arg);
        }
    }
}
```

```consola
$ java Programa.java Ana Luis
Hola desde el main clásico
Recibí 2 argumentos
- Ana
- Luis
```

Palabra por palabra:

| Pieza | Significado |
| --- | --- |
| `public class Programa` | Una clase pública. Un archivo solo puede tener **una** clase `public`, y el archivo **debe llamarse igual**: `Programa.java`. |
| `public` | El método puede llamarse desde fuera (la JVM lo llama). |
| `static` | Pertenece a la clase: la JVM puede ejecutarlo **sin crear un objeto** `Programa`. |
| `void` | No devuelve nada. |
| `main` | El nombre que la JVM busca para empezar. |
| `String[] args` | Los **argumentos** escritos en la terminal después del nombre del programa. |
| `System.out.println` | La forma clásica de imprimir. `System.out` es la salida estándar, la terminal. |

### ¿Y qué es entonces `void main()`?

Cuando escribes un archivo que empieza directamente con métodos, sin `class`, Java crea **una clase implícita** con el nombre del archivo y pone tus métodos dentro. Y si `main` no es `static`, la JVM crea primero un objeto de esa clase y luego llama a su `main`. Por eso tus métodos de Fundamentos no necesitaban `static`: eran métodos de instancia de esa clase implícita. Y `IO.println` es simplemente un atajo más corto que `System.out.println`.

Las dos formas son Java moderno y correcto. La regla práctica de este curso:

- **Archivos sueltos y ejemplos**: `void main()` e `IO.println`.
- **Proyectos con varias clases, Gradle y Spring Boot**: `public static void main(String[] args)`, porque el programa vive en una clase con nombre y paquete. Es lo que generan todas las herramientas.

### Argumentos de la terminal

`args` sirve para pasar datos al programa al lanzarlo, sin preguntarlos. En la forma corta también puedes recibirlos: escribe `void main(String[] args)`.

```java title="Saluda.java" args="Ana"
void main(String[] args) {
    if (args.length == 0) {
        IO.println("Uso: java Saluda.java <nombre>");
        return;
    }
    IO.println("Hola, " + args[0]);
}
```

```consola
$ java Saluda.java Ana
Hola, Ana
$ java Saluda.java
Uso: java Saluda.java <nombre>
```

`return` en un método `void` simplemente lo termina. Muchas herramientas de terminal funcionan así: `javac -d out Hola.java` no es más que un programa recibiendo tres argumentos.

> [!resumen] En resumen
>
> Lo `static` pertenece a la clase, no a cada objeto: se usa con el nombre de la clase (`Math.PI`, `Alumno.getCreados()`). Las constantes son `static final` y van en mayúsculas. Un método `static` no tiene `this`. En `public static void main(String[] args)`, `static` permite a la JVM llamarlo sin crear un objeto y `args` trae los argumentos de la terminal. `void main()` es la forma corta: Java crea la clase por ti.

> [!ejercicio] Practica
>
> 1. Añade a `CuentaEscolar` una constante `DEPOSITO_MAXIMO = 5000` y úsala para validar `depositar`.
> 2. Crea una clase `Conversor` con métodos `static` para convertir kilómetros a millas y Celsius a Fahrenheit.
> 3. Reescribe `Hola.java` con la forma clásica, compílalo con `javac` y ejecútalo con `java Hola`.
> 4. Escribe un programa que reciba dos números por `args` y muestre su suma. ¿Qué pasa si le pasas texto?

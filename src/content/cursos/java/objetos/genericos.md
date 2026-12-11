---
titulo: "Genéricos"
resumen: "Escribe clases y métodos que sirven para cualquier tipo con `<T>`: una caja genérica, un par de valores, métodos genéricos, límites con `extends`, y las clases envoltorio (`Integer`, `Double`) con el *autoboxing*."
minutos: 15
orden: 13
---

En la lección anterior apareció `Comparable<Alumno>`, con un tipo entre `< >`. En el próximo módulo verás `List<String>` y `Map<String, Double>` por todas partes. Esa notación se llama **genéricos**, y sirve para escribir código que funciona con **cualquier tipo** sin perder la comprobación del compilador.

## El problema

Imagina una clase que guarda "el último valor registrado". Para textos sería así:

```java
class UltimoTexto {
    private String valor;
    void guardar(String v) { valor = v; }
    String obtener() { return valor; }
}
```

¿Y para números? ¿Y para alumnos? Tendrías que copiarla una vez por tipo. Podrías usar `Object`, que acepta cualquier cosa, pero entonces el compilador ya no sabe qué hay dentro y te tocaría convertir a mano, con riesgo de equivocarte.

## Una clase genérica

```java title="Caja.java"
class Caja<T> {
    private T valor;

    void guardar(T valor) {
        this.valor = valor;
    }

    T obtener() {
        return valor;
    }

    boolean estaVacia() {
        return valor == null;
    }
}

record Alumno(String nombre) {}

void main() {
    Caja<String> mensaje = new Caja<>();
    mensaje.guardar("Junta el viernes");
    String m = mensaje.obtener();
    IO.println(m.toUpperCase());

    Caja<Alumno> destacado = new Caja<>();
    IO.println(destacado.estaVacia());
    destacado.guardar(new Alumno("Ana"));
    IO.println(destacado.obtener().nombre());
}
```

```salida
JUNTA EL VIERNES
true
Ana
```

- **`class Caja<T>`**: `T` es un **parámetro de tipo**, un hueco que se rellena al usar la clase. Por convención se usan letras mayúsculas: `T` (tipo), `E` (elemento), `K` y `V` (clave y valor).
- Dentro de la clase, `T` se usa como cualquier tipo.
- **`Caja<String>`** es una caja de textos: ahí `T` es `String`. `obtener()` devuelve un `String` y el compilador lo sabe, así que puedes llamar a `toUpperCase()` directamente.
- **`new Caja<>()`**: los `<>` vacíos (llamados "diamante") le dicen a Java que deduzca el tipo de la variable.
- Si intentas `mensaje.guardar(42)`, **no compila**. Una sola clase, y cada uso sigue siendo seguro.

## Varios parámetros de tipo

```java title="Par.java"
record Par<A, B>(A primero, B segundo) {}

void main() {
    Par<String, Double> mejor = new Par<>("Ana", 9.6);
    IO.println(mejor.primero() + " → " + mejor.segundo());

    var coordenada = new Par<>(19.43, -99.13);
    IO.println(coordenada);
}
```

```salida
Ana → 9.6
Par[primero=19.43, segundo=-99.13]
```

Los records también pueden ser genéricos. En la segunda variable, Java deduce `Par<Double, Double>` de los valores.

## Métodos genéricos

Un método también puede tener su propio parámetro de tipo, declarado **antes del tipo de retorno**:

```java title="MetodoGenerico.java"
<T> T ultimo(T[] elementos) {
    return elementos[elementos.length - 1];
}

void main() {
    String[] materias = {"Español", "Historia", "Inglés"};
    Integer[] grados = {1, 2, 3, 4, 5, 6};

    String m = ultimo(materias);
    int g = ultimo(grados);
    IO.println(m + " " + g);
}
```

```salida
Inglés 6
```

`<T> T ultimo(T[] elementos)` se lee: "para cualquier tipo `T`, recibe un arreglo de `T` y devuelve un `T`". Java deduce `T` en cada llamada.

## Límites: `extends`

A veces el método necesita que el tipo **sepa hacer algo**. Para encontrar el mayor de varios valores, hay que poder compararlos. Con **`extends`** limitas los tipos aceptados:

```java title="Limite.java"
<T extends Comparable<T>> T maximo(T... valores) {
    T mayor = valores[0];
    for (T v : valores) {
        if (v.compareTo(mayor) > 0) {
            mayor = v;
        }
    }
    return mayor;
}

void main() {
    IO.println(maximo(3, 9, 4));
    IO.println(maximo("pera", "uva", "manzana"));
}
```

```salida
9
uva
```

`T extends Comparable<T>` significa "cualquier tipo que sepa compararse consigo mismo". Gracias a eso, dentro puedes llamar a `v.compareTo(…)`. Funciona con números, textos y con tus propias clases que implementen `Comparable`. (Aquí `extends` sirve tanto para clases como para interfaces.)

## Genéricos y primitivos: las clases envoltorio

¿Viste el `Integer[]` del ejemplo de `ultimo`? **Los genéricos solo funcionan con referencias**, no con primitivos: `Caja<int>` no compila. Por eso cada primitivo tiene una **clase envoltorio** (*wrapper*):

| Primitivo | Envoltorio |
| --- | --- |
| `int` | `Integer` |
| `long` | `Long` |
| `double` | `Double` |
| `boolean` | `Boolean` |
| `char` | `Character` |

Java convierte entre ellos automáticamente: guardar un `int` donde se espera un `Integer` se llama ***autoboxing***, y lo contrario, ***unboxing***. Por eso `int g = ultimo(grados);` funcionó sin más. Ya los conocías: `Integer.parseInt` y `Double.parseDouble` son métodos de estas clases.

> [!error] No compares envoltorios con `==`
>
> Un `Integer` es un objeto, así que `==` compara referencias, como con `String`:
>
> ```java
> Integer a = 1000, b = 1000;
> IO.println(a == b);       // false
> IO.println(a.equals(b));  // true
> ```
>
> (Con números pequeños, de −128 a 127, `==` "funciona" porque Java reutiliza esos objetos, y eso hace el error aún más traicionero.) Usa `equals`, o convierte a primitivo. Además, un `Integer` puede ser `null`, y al convertirlo en `int` lanza `NullPointerException`.

> [!resumen] En resumen
>
> Los genéricos (`class Caja<T>`, `record Par<A, B>`, `<T> T metodo(…)`) permiten escribir una sola vez código que sirve para cualquier tipo, manteniendo la comprobación del compilador. `<>` deduce el tipo. `T extends Algo` limita los tipos aceptados para poder usar sus métodos. Los genéricos no aceptan primitivos: se usan `Integer`, `Double`… con conversión automática, y se comparan con `equals`.

> [!ejercicio] Practica
>
> 1. Crea `record Rango<T extends Comparable<T>>(T desde, T hasta)` con un método `boolean contiene(T valor)`.
> 2. Escribe `<T> void imprimirTodos(T[] elementos)` que imprima cada elemento con su posición.
> 3. Crea una clase genérica `Historial<T>` que guarde los últimos 3 valores en un arreglo y tenga `agregar(T)` y `ultimo()`.
> 4. En JShell, compara `Integer a = 100, b = 100;` y luego `Integer c = 200, d = 200;` con `==`. Explica el resultado.

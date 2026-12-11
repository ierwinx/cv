---
titulo: "Métodos"
resumen: "Divide tu programa en piezas con nombre: declarar un método, darle parámetros, devolver un resultado con `return`, el tipo `void` y por qué los métodos hacen tu código más fácil de leer y de cambiar."
minutos: 15
orden: 12
---

Tus programas empiezan a crecer, y con ellos aparece un problema: el mismo cálculo escrito en varios sitios, y un `main` larguísimo que cuesta leer. La solución es dividir el programa en **métodos**: bloques de código con nombre que haces una vez y **llamas** tantas veces como quieras.

Ya has usado muchos: `IO.println`, `Math.max`, `texto.toUpperCase()`. Ahora vas a escribir los tuyos. (En otros lenguajes se llaman **funciones**; en Java, como todo vive dentro de una clase, se llaman métodos.)

## Tu primer método

```java title="Saludar.java"
void main() {
    saludar();
    saludar();
}

void saludar() {
    IO.println("¡Hola!");
    IO.println("Bienvenido al control escolar.");
}
```

```salida
¡Hola!
Bienvenido al control escolar.
¡Hola!
Bienvenido al control escolar.
```

- `void saludar() { … }` **declara** el método: le da un nombre y un cuerpo. Declararlo no ejecuta nada.
- `saludar();` lo **llama**: salta a su cuerpo, lo ejecuta entero y vuelve a donde estaba.
- El método se escribe **fuera** de `main`, a su mismo nivel. El orden no importa: puede ir antes o después.

¡Ahora `void main()` tiene sentido! `main` es también un método, el especial por el que empieza todo.

## Parámetros: darle datos

Un método se vuelve útil de verdad cuando **recibe datos**. Se declaran entre los paréntesis, como variables, con su tipo:

```java title="Parametros.java"
void main() {
    saludar("Ana");
    saludar("Luis");
    mostrarCalificacion("Matemáticas", 9.5);
}

void saludar(String nombre) {
    IO.println("¡Hola, " + nombre + "!");
}

void mostrarCalificacion(String materia, double calificacion) {
    IO.println(materia + ": " + calificacion);
}
```

```salida
¡Hola, Ana!
¡Hola, Luis!
Matemáticas: 9.5
```

- `nombre` es un **parámetro**: una variable que solo existe dentro del método y que, en cada llamada, toma el valor que le pases.
- Lo que pasas al llamar (`"Ana"`) se llama **argumento**.
- Con varios parámetros, se separan con comas y los argumentos se pasan **en el mismo orden**.

## `return`: devolver un resultado

Muchos métodos calculan algo y lo **devuelven** para que lo uses donde lo llamaste. Para eso, en lugar de `void`, escribes **el tipo del resultado**, y dentro usas **`return`**:

```java title="Devolver.java"
void main() {
    double p = promedio(8, 9, 10);
    IO.println("Promedio: " + p);

    if (estaAprobado(p)) {
        IO.println("¡Aprobado!");
    }

    IO.println("Otro: " + promedio(6, 7, 5));
}

double promedio(double a, double b, double c) {
    return (a + b + c) / 3;
}

boolean estaAprobado(double calificacion) {
    return calificacion >= 6;
}
```

```salida
Promedio: 9.0
¡Aprobado!
Otro: 6.0
```

- `double promedio(…)` promete devolver un `double`. El compilador comprueba que **siempre** lo cumpla.
- `return valor;` termina el método **en ese momento** y entrega el valor. Lo que haya después no se ejecuta.
- La llamada `promedio(8, 9, 10)` **se convierte en** el valor devuelto: puedes guardarla, imprimirla o usarla dentro de una condición.
- **`void`** significa justamente "no devuelve nada". Por eso `main` y `saludar` son `void`.

### Varios `return`

Un método puede tener varios `return`, por ejemplo en las ramas de un `if`. Lo que importa es que **todos los caminos** devuelvan algo:

```java title="Nivel.java"
void main() {
    IO.println(nivel(9.7));
    IO.println(nivel(7.2));
    IO.println(nivel(4));
}

String nivel(double promedio) {
    if (promedio >= 9) {
        return "Excelente";
    }
    if (promedio >= 6) {
        return "Aprobado";
    }
    return "Reprobado";
}
```

```salida
Excelente
Aprobado
Reprobado
```

Como `return` sale del método, no hacen falta los `else`. Si quitas el último `return`, el compilador dice `missing return statement`: hay un camino (promedio menor que 6) que no devuelve nada.

## Por qué usar métodos

Compara este `main` con el que escribirías sin métodos:

```java title="Boleta.java"
void main() {
    String[] materias = {"Matemáticas", "Español", "Historia"};
    double[] calificaciones = {9.5, 8, 5.5};

    imprimirEncabezado("Ana Pérez");
    for (int i = 0; i < materias.length; i++) {
        imprimirRenglon(materias[i], calificaciones[i]);
    }
    IO.println("Promedio: %.2f".formatted(promedio(calificaciones)));
}

void imprimirEncabezado(String alumno) {
    IO.println("BOLETA DE " + alumno.toUpperCase());
    IO.println("-".repeat(30));
}

void imprimirRenglon(String materia, double calificacion) {
    String marca = calificacion >= 6 ? "" : "  ← reprobada";
    IO.println("%-14s %4.1f%s".formatted(materia, calificacion, marca));
}

double promedio(double[] valores) {
    double suma = 0;
    for (double v : valores) {
        suma += v;
    }
    return suma / valores.length;
}
```

```salida
BOLETA DE ANA PÉREZ
------------------------------
Matemáticas     9.5
Español         8.0
Historia        5.5  ← reprobada
Promedio: 7.67
```

`main` se lee casi como una frase: imprime el encabezado, un renglón por materia y el promedio. Cada método:

- **Tiene un nombre que explica qué hace**, así que no hace falta leer su cuerpo para entender `main`.
- **Se puede probar y arreglar por separado.** Si el promedio sale mal, sabes dónde mirar.
- **Se reutiliza.** `promedio` sirve para cualquier arreglo de `double`.

> [!consejo] Cómo nombrar métodos
>
> Igual que las variables, en *camelCase* y empezando con minúscula. Como **hacen** algo, suelen empezar con un verbo: `calcularPromedio`, `imprimirBoleta`, `guardar`. Los que devuelven un `boolean` suenan a pregunta: `estaAprobado`, `esValido`, `tieneFaltas`.

> [!resumen] En resumen
>
> Un método es un bloque con nombre que se declara una vez (`tipo nombre(parámetros) { … }`) y se llama las veces que haga falta (`nombre(argumentos)`). Los parámetros reciben datos; `return` termina el método y devuelve un resultado del tipo declarado, por todos los caminos. `void` significa que no devuelve nada. Divide tu programa en métodos pequeños con nombres claros.

> [!ejercicio] Practica
>
> 1. Escribe `double celsiusAFahrenheit(double c)` y úsalo para imprimir una tabla de 0 a 40 °C de 10 en 10.
> 2. Escribe `boolean esPar(int n)` y `int contarPares(int[] numeros)`, que use el primero.
> 3. Escribe `String repetirConGuion(String texto, int veces)` que devuelva, por ejemplo, `"ja-ja-ja"` para `("ja", 3)`.
> 4. Reescribe un ejercicio de lecciones anteriores dividiéndolo en al menos tres métodos.

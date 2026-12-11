---
titulo: "Métodos de instancia y this"
resumen: "Dale comportamiento a tus clases: métodos que trabajan con los atributos del propio objeto, la palabra `this`, métodos que cambian el objeto y métodos que solo calculan, y el método `toString`."
minutos: 14
orden: 2
---

En la lección anterior, la clase `Alumno` solo guardaba datos. Toda la lógica (calcular si está aprobado, imprimirlo con formato) estaba **fuera**, en métodos sueltos. La segunda mitad de la programación orientada a objetos es meter esa lógica **dentro** de la clase, junto a los datos con los que trabaja.

## Métodos dentro de la clase

```java title="ConMetodos.java"
class Alumno {
    String nombre;
    double promedio;

    boolean estaAprobado() {
        return promedio >= 6;
    }

    String ficha() {
        return nombre + " — " + promedio + (estaAprobado() ? " ✅" : " ❌");
    }
}

void main() {
    Alumno ana = new Alumno();
    ana.nombre = "Ana";
    ana.promedio = 9.2;

    Alumno beto = new Alumno();
    beto.nombre = "Beto";
    beto.promedio = 5.4;

    IO.println(ana.estaAprobado());
    IO.println(ana.ficha());
    IO.println(beto.ficha());
}
```

```salida
true
Ana — 9.2 ✅
Beto — 5.4 ❌
```

Fíjate en tres cosas:

1. **`estaAprobado()` no recibe parámetros**, y aun así usa `promedio`. Un método declarado dentro de una clase puede usar directamente **los atributos del objeto sobre el que se llama**.
2. **Se llama con el punto**, sobre un objeto: `ana.estaAprobado()`. Dentro, `promedio` es el de Ana. Con `beto.ficha()`, es el de Beto. Por eso se llaman **métodos de instancia**: cada llamada trabaja con una instancia concreta.
3. **Un método puede llamar a otro** del mismo objeto sin punto: `ficha()` usa `estaAprobado()`.

Así funcionan los métodos de `String` que ya conoces: `"Hola".length()` y `"Adiós".length()` llaman al mismo método, pero cada uno trabaja con su propio texto.

## `this`: el propio objeto

Dentro de un método, la palabra **`this`** ("este") se refiere al objeto sobre el que se llamó. Escribir `promedio` es lo mismo que escribir `this.promedio`. Normalmente se omite, pero hace falta cuando un **parámetro se llama igual que un atributo**:

```java title="This.java"
class Alumno {
    String nombre;
    double promedio;

    void cambiarNombre(String nombre) {
        this.nombre = nombre.strip();
    }
}

void main() {
    Alumno a = new Alumno();
    a.cambiarNombre("   Sofía  ");
    IO.println("[" + a.nombre + "]");
}
```

```salida
[Sofía]
```

Dentro de `cambiarNombre`, `nombre` a secas es el **parámetro** (el más cercano gana), y `this.nombre` es el **atributo**. La línea se lee: "guarda en *mi* nombre el parámetro, sin espacios". Verás este patrón en todos los constructores.

## Métodos que cambian el objeto

Hay dos tipos de métodos según lo que hacen:

- **Consultas**: calculan algo a partir del objeto y lo devuelven, sin cambiarlo. `estaAprobado()`, `ficha()`.
- **Comandos**: cambian el estado del objeto. Suelen ser `void`.

```java title="Comandos.java"
class Contador {
    String nombre;
    int valor;

    void incrementar() {
        valor++;
    }

    void sumar(int cantidad) {
        valor += cantidad;
    }

    void reiniciar() {
        valor = 0;
    }
}

void main() {
    Contador asistencias = new Contador();
    asistencias.nombre = "Asistencias de Ana";

    asistencias.incrementar();
    asistencias.incrementar();
    asistencias.sumar(10);
    IO.println(asistencias.nombre + ": " + asistencias.valor);

    asistencias.reiniciar();
    IO.println(asistencias.nombre + ": " + asistencias.valor);
}
```

```salida
Asistencias de Ana: 12
Asistencias de Ana: 0
```

La ventaja frente a cambiar `asistencias.valor` desde fuera es que **la clase decide cómo se cambia**. Si mañana quieres que el contador nunca pase de 100, lo cambias en un solo sitio: en sus métodos. Lo llevarás más lejos en la lección de encapsulamiento.

## `toString`: cómo se imprime un objeto

¿Qué pasa si imprimes un objeto directamente?

```java title="SinToString.java"
class Alumno {
    String nombre;
}

void main() {
    Alumno a = new Alumno();
    a.nombre = "Ana";
    IO.println(a);
}
```

```salida varia
SinToString$Alumno@4e50df2e
```

Sale el nombre interno de la clase y un número que cambia en cada ejecución: no sirve de nada. Pero Java te deja decidir cómo se convierte tu objeto en texto. Basta con añadir un método llamado exactamente **`toString`**, que sea `public` y devuelva un `String`:

```java title="ConToString.java"
class Alumno {
    String nombre;
    double promedio;

    @Override
    public String toString() {
        return nombre + " (" + promedio + ")";
    }
}

void main() {
    Alumno a = new Alumno();
    a.nombre = "Ana";
    a.promedio = 9.2;

    IO.println(a);
    IO.println("Alumna: " + a);
}
```

```salida
Ana (9.2)
Alumna: Ana (9.2)
```

Ahora `IO.println(a)` y el `+` con textos usan tu `toString` automáticamente. Dos palabras nuevas que entenderás pronto:

- **`public`** permite que el método se use desde cualquier sitio. `toString` tiene que ser `public`; lo verás en la lección de encapsulamiento.
- **`@Override`** es una **anotación**: le dice al compilador "este método reemplaza a uno que ya existía". Todas las clases de Java heredan un `toString` (el que imprimía lo raro), y tú lo estás reemplazando. Lo entenderás del todo en la lección de herencia. Ponlo siempre: si escribes mal el nombre (`toStrng`), el compilador te avisará.

> [!resumen] En resumen
>
> Los métodos de instancia se declaran dentro de la clase, usan directamente los atributos del objeto y se llaman con el punto: `ana.estaAprobado()`. `this` es el objeto actual y distingue un atributo de un parámetro con el mismo nombre. Hay consultas (devuelven algo sin cambiar el objeto) y comandos (lo cambian). `@Override public String toString()` decide cómo se imprime un objeto.

> [!ejercicio] Practica
>
> 1. Añade a `Alumno` un método `String nivel()` que devuelva "Excelente", "Aprobado" o "Reprobado" según el promedio.
> 2. Crea una clase `CuentaDeAhorro` con `titular` y `saldo`, y los métodos `depositar(double)`, `retirar(double)` (que no permita quedar en negativo) y `toString()`.
> 3. Crea una clase `Rectangulo` con `ancho` y `alto` y los métodos `area()`, `perimetro()` y `esCuadrado()`.
> 4. Quita el `@Override` y escribe `tostring` con minúscula. ¿Qué imprime ahora? Vuelve a poner `@Override`: ¿qué dice el compilador?

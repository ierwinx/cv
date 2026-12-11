---
titulo: "Constructores"
resumen: "Obliga a crear objetos completos y válidos: el constructor, `this.atributo = parametro`, validar datos al crear, varios constructores con `this(...)`, atributos `final` y el constructor por defecto."
minutos: 14
orden: 3
---

Hasta ahora, crear un alumno costaba varias líneas (`new`, y luego rellenar cada atributo) y nada impedía olvidar una. Un alumno sin nombre o con promedio 15 es un objeto **inválido** que tarde o temprano provoca un error. Los **constructores** resuelven las dos cosas.

## Qué es un constructor

Un constructor es un método especial que se ejecuta **automáticamente al hacer `new`**. Su trabajo es dejar el objeto listo para usarse:

```java title="Constructor.java"
class Alumno {
    String nombre;
    int grado;
    char grupo;

    Alumno(String nombre, int grado, char grupo) {
        this.nombre = nombre;
        this.grado = grado;
        this.grupo = grupo;
    }

    @Override
    public String toString() {
        return nombre + " (" + grado + "." + grupo + ")";
    }
}

void main() {
    Alumno ana = new Alumno("Ana", 3, 'B');
    Alumno luis = new Alumno("Luis", 2, 'A');

    IO.println(ana);
    IO.println(luis);
}
```

```salida
Ana (3.B)
Luis (2.A)
```

Un constructor se distingue de un método normal en dos cosas:

- **Se llama igual que la clase**: `Alumno(…)`.
- **No tiene tipo de retorno**, ni siquiera `void`.

Los argumentos de `new Alumno("Ana", 3, 'B')` llegan como parámetros, y el patrón **`this.nombre = nombre;`** (que ya viste en la lección anterior) los copia a los atributos.

Lo más importante: **una vez que escribes un constructor con parámetros, ya no se puede hacer `new Alumno()` sin datos**. El compilador lo impide:

```java title="SinDatos.java" falla
class Alumno {
    String nombre;

    Alumno(String nombre) {
        this.nombre = nombre;
    }
}

void main() {
    Alumno a = new Alumno();
}
```

```consola
$ java SinDatos.java
SinDatos.java:10: error: constructor Alumno in class SinDatos.Alumno cannot be applied to given types;
    Alumno a = new Alumno();
               ^
  required: String
  found:    no arguments
  reason: actual and formal argument lists differ in length
1 error
error: compilation failed
```

"Requiere un `String`, no encontré argumentos". Es imposible olvidarse del nombre.

## Validar al construir

El constructor es el sitio perfecto para **rechazar datos inválidos**, porque es la única puerta de entrada al objeto:

```java title="Validar.java"
class Calificacion {
    String materia;
    double valor;

    Calificacion(String materia, double valor) {
        if (materia == null || materia.isBlank()) {
            throw new IllegalArgumentException("la materia es obligatoria");
        }
        if (valor < 0 || valor > 10) {
            throw new IllegalArgumentException("calificación fuera de rango: " + valor);
        }
        this.materia = materia.strip();
        this.valor = valor;
    }
}

void main() {
    var buena = new Calificacion("  Historia ", 9.5);
    IO.println(buena.materia + ": " + buena.valor);

    try {
        var mala = new Calificacion("Historia", 15);
    } catch (IllegalArgumentException e) {
        IO.println("Rechazada: " + e.getMessage());
    }
}
```

```salida
Historia: 9.5
Rechazada: calificación fuera de rango: 15.0
```

Si el constructor lanza una excepción, **el objeto no llega a existir**. Así garantizas que toda `Calificacion` que circula por tu programa es válida.

## Atributos `final`

Algunos datos no deberían cambiar después de crear el objeto: la matrícula de un alumno, la materia de una calificación. Márcalos **`final`**. Java exige que tengan valor **al terminar el constructor**, y después no deja cambiarlos:

```java title="Final.java"
class Alumno {
    final String matricula;
    String nombre;

    Alumno(String matricula, String nombre) {
        this.matricula = matricula;
        this.nombre = nombre;
    }
}

void main() {
    var a = new Alumno("A-2026-001", "Ana");
    a.nombre = "Ana María";
    IO.println(a.matricula + " " + a.nombre);
}
```

```salida
A-2026-001 Ana María
```

Escribir `a.matricula = "otra";` no compilaría (`cannot assign a value to final variable matricula`). Un objeto cuyos atributos son **todos** `final` se llama **inmutable**, como `String`. Los objetos inmutables son más fáciles de razonar: si nadie los puede cambiar, nadie los puede estropear.

## Varios constructores

Igual que los métodos, los constructores se pueden **sobrecargar**: varios con distintos parámetros. Para no repetir código, uno puede llamar a otro con **`this(…)`**, que tiene que ser su primera instrucción:

```java title="VariosConstructores.java"
class Alumno {
    final String nombre;
    final int grado;
    final char grupo;

    Alumno(String nombre, int grado, char grupo) {
        this.nombre = nombre;
        this.grado = grado;
        this.grupo = grupo;
    }

    Alumno(String nombre) {
        this(nombre, 1, 'A');
    }

    @Override
    public String toString() {
        return nombre + " (" + grado + "." + grupo + ")";
    }
}

void main() {
    IO.println(new Alumno("Ana", 3, 'B'));
    IO.println(new Alumno("Nuevo ingreso"));
}
```

```salida
Ana (3.B)
Nuevo ingreso (1.A)
```

El constructor corto **delega** en el completo, pasándole valores por defecto. Toda la lógica (y la validación, si la hubiera) vive en un solo constructor.

## El constructor por defecto

¿Por qué funcionaba `new Alumno()` en las lecciones anteriores, si no había ningún constructor? Porque **si una clase no declara ninguno, Java le añade uno vacío sin parámetros**, el *constructor por defecto*. En cuanto escribes uno tuyo, ese desaparece. Si quieres los dos, tienes que escribir también el vacío.

> [!consejo] Los constructores, cortos
>
> Un constructor debe **preparar** el objeto: copiar datos, validarlos, poner valores iniciales. No debería conectarse a una base de datos, leer archivos ni imprimir mensajes. Si crear un objeto hace cosas sorprendentes, el código se vuelve difícil de seguir y de probar.

> [!resumen] En resumen
>
> Un constructor se llama como la clase, no tiene tipo de retorno y se ejecuta con `new`. Con parámetros, obliga a dar los datos al crear el objeto, y es el lugar ideal para validarlos y lanzar una excepción si no sirven. Los atributos `final` deben recibir valor en el constructor y ya no cambian. Puedes tener varios constructores y delegar con `this(…)`. Si no escribes ninguno, Java pone uno vacío.

> [!ejercicio] Practica
>
> 1. Añade un constructor a `Libro` (`titulo`, `autor`, `paginas`) que rechace páginas menores que 1.
> 2. Crea una clase `Fecha` con `dia`, `mes` y `anio` `final`, y valida que el mes esté entre 1 y 12 y el día entre 1 y 31.
> 3. Dale a `CuentaDeAhorro` dos constructores: uno con titular y saldo inicial, y otro solo con titular (saldo 0) que use `this(…)`.
> 4. Intenta cambiar un atributo `final` después de crear el objeto y lee el error.

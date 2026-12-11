---
titulo: "Records: clases para datos"
resumen: "Declara en una línea una clase inmutable de datos con `record`: constructor, accesos, `equals`, `hashCode` y `toString` gratis. Validar con el constructor compacto, añadir métodos y cuándo usar un record o una clase."
minutos: 14
orden: 7
---

Muchas clases existen solo para **llevar datos** juntos: un punto con `x` e `y`, una calificación con materia y valor, una dirección. Escribirlas como clase completa es puro trabajo repetitivo: atributos `private final`, constructor, *getters*, `toString`, `equals`… Para ese caso, Java tiene los **records**.

## Un record en una línea

```java title="PrimerRecord.java"
record Calificacion(String materia, double valor) {}

void main() {
    var c1 = new Calificacion("Historia", 9.5);
    var c2 = new Calificacion("Historia", 9.5);

    IO.println(c1);
    IO.println(c1.materia());
    IO.println(c1.valor());
    IO.println(c1.equals(c2));
}
```

```salida
Calificacion[materia=Historia, valor=9.5]
Historia
9.5
true
```

Esa única línea, `record Calificacion(String materia, double valor) {}`, equivale a una clase con:

- Dos atributos **`private final`**: `materia` y `valor`.
- Un **constructor** que recibe los dos en ese orden.
- Un método de acceso por cada uno, **con el mismo nombre** (sin `get`): `materia()` y `valor()`.
- **`toString`** que muestra todo: `Calificacion[materia=Historia, valor=9.5]`.
- **`equals` y `hashCode`** que comparan los datos: dos calificaciones con la misma materia y valor son iguales.

Lo que va entre paréntesis se llaman los **componentes** del record.

Un record es **inmutable**: no hay forma de cambiar sus datos después de crearlo. Si necesitas "cambiar" algo, creas uno nuevo.

## Validar: el constructor compacto

Los records también pueden (y deben) validar. Se hace con un **constructor compacto**: sin paréntesis ni parámetros, porque ya se saben. Al terminar, Java asigna los componentes solo:

```java title="Validado.java"
record Calificacion(String materia, double valor) {
    Calificacion {
        if (materia == null || materia.isBlank()) {
            throw new IllegalArgumentException("la materia es obligatoria");
        }
        if (valor < 0 || valor > 10) {
            throw new IllegalArgumentException("fuera de rango: " + valor);
        }
        materia = materia.strip();
    }
}

void main() {
    IO.println(new Calificacion("  Español ", 8));
    try {
        new Calificacion("Español", 11);
    } catch (IllegalArgumentException e) {
        IO.println("Rechazada: " + e.getMessage());
    }
}
```

```salida
Calificacion[materia=Español, valor=8.0]
Rechazada: fuera de rango: 11.0
```

Dentro del constructor compacto, `materia` y `valor` son los **parámetros**. Puedes revisarlos y hasta ajustarlos (como el `strip()`), y lo que quede en ellos al final es lo que se guarda.

## Añadir métodos

Un record puede tener métodos, como cualquier clase, y también miembros `static`:

```java title="ConMetodos.java"
record Calificacion(String materia, double valor) {
    static final double MINIMA = 6;

    boolean aprobada() {
        return valor >= MINIMA;
    }

    Calificacion conPuntoExtra() {
        return new Calificacion(materia, Math.min(10, valor + 1));
    }
}

void main() {
    var c = new Calificacion("Ciencias", 5.5);
    IO.println(c.aprobada());

    var corregida = c.conPuntoExtra();
    IO.println(corregida + " aprobada: " + corregida.aprobada());
    IO.println("La original sigue igual: " + c);
}
```

```salida
false
Calificacion[materia=Ciencias, valor=6.5] aprobada: true
La original sigue igual: Calificacion[materia=Ciencias, valor=5.5]
```

`conPuntoExtra` no cambia nada: **devuelve un record nuevo** con el valor ajustado. Es el estilo natural con objetos inmutables. A los métodos así se les suele llamar `con…` o `with…`.

## Devolver varios datos

¿Recuerdas que en el proyecto del juego `elegirNivel` devolvía un arreglo de dos `int` y había que acordarse de que la posición 0 era el máximo y la 1 los intentos? Con un record, cada dato tiene nombre:

```java title="Nivel.java"
record Nivel(String nombre, int maximo, int intentos) {}

Nivel elegirNivel(int opcion) {
    return switch (opcion) {
        case 1 -> new Nivel("Fácil", 50, 10);
        case 3 -> new Nivel("Difícil", 1000, 10);
        default -> new Nivel("Normal", 100, 7);
    };
}

void main() {
    Nivel n = elegirNivel(3);
    IO.println("Nivel " + n.nombre() + ": del 1 al " + n.maximo() + " en " + n.intentos() + " intentos");
}
```

```salida
Nivel Difícil: del 1 al 1000 en 10 intentos
```

Este es uno de los usos más comunes de los records: agrupar datos que viajan juntos.

## ¿Record o clase?

| Usa un **record** cuando… | Usa una **clase** cuando… |
| --- | --- |
| El objeto es **datos**: lo importante es qué valores tiene. | El objeto tiene **estado que cambia** con el tiempo (un saldo, un contador). |
| Dos objetos con los mismos datos deben ser iguales. | Cada objeto tiene **identidad propia** aunque coincidan los datos. |
| No necesita cambiar después de crearse. | Necesitas atributos privados que no se ven desde fuera. |

Una `Calificacion`, un `Punto` o un `Nivel` son records perfectos. Una `CuentaEscolar` con su saldo que sube y baja es una clase. En Spring Boot usarás muchísimos records: para los datos de un formulario, para el JSON de una API y para los resultados de consultas.

> [!nota] Los componentes son públicos
>
> En un record **no hay nada oculto**: todo componente tiene su método de acceso público. Si un dato debe ser privado, no es un record.

> [!resumen] En resumen
>
> `record Nombre(Tipo a, Tipo b) {}` crea una clase inmutable de datos con constructor, accesos `a()` y `b()`, `toString`, `equals` y `hashCode` automáticos. Valida en el constructor compacto `Nombre { … }`. Puede tener métodos y miembros `static`; para "cambiar" un dato, devuelve un record nuevo. Úsalo para datos y una clase para objetos con estado que cambia.

> [!ejercicio] Practica
>
> 1. Crea `record Punto(int x, int y)` con un método `double distanciaAlOrigen()` y otro `Punto mover(int dx, int dy)`.
> 2. Crea `record Rango(int desde, int hasta)` que rechace `desde > hasta` y tenga `boolean contiene(int n)`.
> 3. Crea un arreglo de `Calificacion` y calcula el promedio solo de las aprobadas.
> 4. Reescribe el proyecto del juego para que `elegirNivel` devuelva un record `Nivel`.

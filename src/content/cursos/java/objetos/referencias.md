---
titulo: "Referencias, igualdad y null"
resumen: "Qué guarda de verdad una variable de objeto: una referencia. Dos variables apuntando al mismo objeto, `==` frente a `equals`, cómo se pasan los objetos a los métodos, `null`, `Objects.requireNonNull` y el recolector de basura."
minutos: 14
orden: 6
---

Ya lo mencionamos en varias lecciones: una variable de tipo objeto **no guarda el objeto, sino una referencia a él**. Ahora que creas tus propias clases, entender esto evita una familia entera de errores.

## Dos variables, un objeto

```java title="MismoObjeto.java"
class Alumno {
    String nombre;

    Alumno(String nombre) {
        this.nombre = nombre;
    }
}

void main() {
    Alumno a = new Alumno("Ana");
    Alumno b = a;

    b.nombre = "Ana María";
    IO.println(a.nombre);
}
```

```salida
Ana María
```

Cambiaste `b` y cambió `a`. Lo que pasó:

```texto
   a ───┐
        ├──▶  ┌────────────────────┐
   b ───┘     │ nombre "Ana María" │   un único objeto Alumno
              └────────────────────┘
```

`new Alumno("Ana")` creó **un** objeto en la memoria y `a` guardó su dirección. `Alumno b = a;` **no copió el objeto**: copió la dirección. Ahora hay dos variables y un solo objeto. Con los primitivos esto no pasa: `int y = x;` sí copia el número.

Por eso, en la lección de métodos, cambiar un arreglo dentro de un método se veía fuera: el método recibe una copia de la **referencia**, pero el objeto es el mismo.

## `==` compara referencias

```java title="Igualdad.java"
class Punto {
    final int x;
    final int y;

    Punto(int x, int y) {
        this.x = x;
        this.y = y;
    }
}

void main() {
    Punto p1 = new Punto(3, 4);
    Punto p2 = new Punto(3, 4);
    Punto p3 = p1;

    IO.println(p1 == p2);
    IO.println(p1 == p3);
    IO.println(p1.equals(p2));
}
```

```salida
false
true
false
```

- `p1 == p2` es `false`: aunque tienen los mismos datos, son **dos objetos distintos** (dos `new`).
- `p1 == p3` es `true`: las dos variables apuntan al **mismo** objeto.
- `p1.equals(p2)` también es `false`. ¿Por qué, si con `String` funcionaba? Porque `String` **define** qué significa que dos textos sean iguales (mismas letras). Tu clase `Punto` todavía no lo ha hecho, y el `equals` que trae por defecto hace lo mismo que `==`.

Para que dos puntos con las mismas coordenadas sean "iguales", hay que escribir `equals` (y su compañero `hashCode`). Es tedioso y fácil de equivocar, pero no te preocupes: en la siguiente lección verás los **records**, que lo hacen solos, y en la de comparar objetos verás cómo escribirlo a mano.

> [!consejo] La regla de siempre
>
> Con objetos, `==` pregunta "¿es **el mismo** objeto?" y `equals` pregunta "¿son **equivalentes**?". Casi siempre quieres lo segundo.

## `null`: ninguna referencia

Una variable de objeto puede no apuntar a nada: `null`. Llamar a un método o leer un atributo a través de `null` lanza `NullPointerException`:

```java title="Nulo.java" excepcion
class Alumno {
    String nombre;
}

void main() {
    Alumno a = new Alumno();
    IO.println(a.nombre.length());
}
```

```salida
Exception in thread "main" java.lang.NullPointerException: Cannot invoke "String.length()" because "<local1>.nombre" is null
	at Nulo.main(Nulo.java:7)
```

Java te dice exactamente qué era `null`: `nombre`, el atributo de `<local1>` (la primera variable local, `a`). Estos mensajes detallados te ahorran mucho tiempo.

La mejor defensa contra `null` es **no dejarlo entrar**. `Objects.requireNonNull` lanza la excepción en el momento en que alguien intenta pasarlo, con tu mensaje, en lugar de mucho después:

```java title="NoNulos.java"
class Alumno {
    private final String nombre;

    Alumno(String nombre) {
        this.nombre = Objects.requireNonNull(nombre, "el nombre no puede ser null");
    }

    String getNombre() {
        return nombre;
    }
}

void main() {
    IO.println(new Alumno("Ana").getNombre());
    try {
        new Alumno(null);
    } catch (NullPointerException e) {
        IO.println("Error: " + e.getMessage());
    }
}
```

```salida
Ana
Error: el nombre no puede ser null
```

`requireNonNull` devuelve el mismo valor si no es `null`, por eso puedes asignarlo directamente. Combinado con atributos `final` y constructores que validan, tus objetos **nunca** tendrán un `null` inesperado dentro.

> [!nota] ¿Y cuando un dato puede faltar de verdad?
>
> Un alumno puede no tener apodo, o una búsqueda puede no encontrar nada. Para eso Java tiene `Optional`, una caja que puede estar vacía y te obliga a pensar en ese caso. La verás en el módulo de colecciones.

## ¿Quién borra los objetos?

Cada `new` ocupa memoria. ¿Hay que liberarla? En Java, **no**. Cuando un objeto se queda sin ninguna variable que apunte a él, ya nadie puede usarlo, y el **recolector de basura** (*garbage collector*) de la JVM lo borra automáticamente cuando le conviene:

```java
Alumno a = new Alumno("Ana");
a = new Alumno("Luis");   // el objeto de Ana ya no tiene referencias: se recogerá
```

Es una de las grandes comodidades de Java frente a lenguajes como C, donde liberar memoria a mano es una fuente enorme de errores.

> [!resumen] En resumen
>
> Una variable de objeto guarda una referencia: asignarla a otra variable no copia el objeto, y los dos nombres ven los mismos cambios. `==` compara si es el mismo objeto; `equals`, si son equivalentes, y tu clase debe definirlo (los records lo hacen solos). `null` es la ausencia de objeto; evítalo con `Objects.requireNonNull` en los constructores. El recolector de basura libera los objetos sin referencias.

> [!ejercicio] Practica
>
> 1. Crea dos variables que apunten al mismo `Alumno`, cambia el nombre con una e imprímelo con la otra.
> 2. Escribe un método `Alumno copiar(Alumno original)` que devuelva un objeto **nuevo** con los mismos datos, y comprueba con `==` que son distintos.
> 3. Añade `Objects.requireNonNull` al constructor de `Libro` para el título y el autor.
> 4. Provoca una `NullPointerException` con un arreglo de `Alumno` creado con `new Alumno[3]` y lee el mensaje.

---
titulo: "Comparar y ordenar objetos"
resumen: "Escribe `equals` y `hashCode` correctos con `Objects.equals` y `Objects.hash`, por qué siempre van juntos, y ordena tus objetos con `Comparable` y `compareTo` y con `Comparator`."
minutos: 14
orden: 12
---

Los records saben compararse solos. Pero muchas clases no pueden ser records (porque tienen estado que cambia o atributos privados), y aun así necesitas saber cuándo dos de ellas son "la misma" y en qué orden van. En esta lección aprendes a hacerlo a mano, una vez, para entender lo que los records hacen por ti.

## `equals`: ¿son equivalentes?

Dos alumnos son el mismo alumno si tienen la **misma matrícula**, aunque se haya corregido su nombre. Así se escribe:

```java title="Equals.java"
class Alumno {
    private final String matricula;
    private String nombre;

    Alumno(String matricula, String nombre) {
        this.matricula = matricula;
        this.nombre = nombre;
    }

    @Override
    public boolean equals(Object otro) {
        return otro instanceof Alumno a && matricula.equals(a.matricula);
    }

    @Override
    public int hashCode() {
        return matricula.hashCode();
    }
}

void main() {
    var a1 = new Alumno("A-001", "Ana");
    var a2 = new Alumno("A-001", "Ana María");
    var a3 = new Alumno("A-002", "Ana");

    IO.println(a1.equals(a2));
    IO.println(a1.equals(a3));
    IO.println(a1.equals("A-001"));
}
```

```salida
true
false
false
```

- `equals` recibe un `Object` (puede llegar cualquier cosa), por eso primero se comprueba con `instanceof` que sea un `Alumno`, y de paso se convierte en `a`.
- Si es un `Alumno`, se compara lo que define la igualdad: aquí, la matrícula.
- Como `&&` no evalúa lo de la derecha si lo de la izquierda es `false`, nunca se compara una matrícula con algo que no es alumno.

## `hashCode`: siempre junto a `equals`

`hashCode` devuelve un número que resume el objeto. Lo usan las colecciones rápidas como `HashSet` y `HashMap` (las verás en el siguiente módulo) para encontrar las cosas sin recorrerlo todo. La regla es estricta:

> [!error] Si sobrescribes `equals`, sobrescribe `hashCode`
>
> Dos objetos iguales según `equals` **deben** dar el mismo `hashCode`. Si no, un `HashSet` puede guardar dos veces "el mismo" alumno, o un `HashMap` no encontrar algo que sí está. Es un error silencioso y muy difícil de encontrar.

La forma más fácil de cumplir la regla: **usa en `hashCode` exactamente los mismos atributos que en `equals`**. Con un atributo, su propio `hashCode()`; con varios, **`Objects.hash(…)`**:

```java title="VariosAtributos.java"
class Inscripcion {
    private final String matricula;
    private final String materia;
    private final int periodo;

    Inscripcion(String matricula, String materia, int periodo) {
        this.matricula = matricula;
        this.materia = materia;
        this.periodo = periodo;
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof Inscripcion i
                && periodo == i.periodo
                && Objects.equals(matricula, i.matricula)
                && Objects.equals(materia, i.materia);
    }

    @Override
    public int hashCode() {
        return Objects.hash(matricula, materia, periodo);
    }
}

void main() {
    var x = new Inscripcion("A-001", "Historia", 1);
    var y = new Inscripcion("A-001", "Historia", 1);
    IO.println(x.equals(y) + " " + (x.hashCode() == y.hashCode()));
}
```

```salida
true true
```

`Objects.equals(a, b)` compara aunque alguno sea `null` sin lanzar excepción; los primitivos se comparan con `==`. Los editores generan `equals` y `hashCode` por ti (en el mismo menú que los *getters*), y casi siempre conviene dejar que lo hagan.

## Ordenar: `Comparable`

Para que `Arrays.sort` sepa ordenar tus objetos, la clase debe implementar **`Comparable`**, la interfaz de "sé compararme con otro". Tiene un solo método, `compareTo`, que devuelve:

- un número **negativo** si este objeto va **antes** que el otro,
- **cero** si van en la misma posición,
- un número **positivo** si va **después**.

```java title="Ordenar.java"
record Alumno(String nombre, double promedio) implements Comparable<Alumno> {
    @Override
    public int compareTo(Alumno otro) {
        return nombre.compareTo(otro.nombre);
    }
}

void main() {
    Alumno[] grupo = {
        new Alumno("Sofía", 8.5),
        new Alumno("Ana", 9.2),
        new Alumno("Luis", 7.8),
    };

    Arrays.sort(grupo);
    for (Alumno a : grupo) {
        IO.println(a);
    }
}
```

```salida
Alumno[nombre=Ana, promedio=9.2]
Alumno[nombre=Luis, promedio=7.8]
Alumno[nombre=Sofía, promedio=8.5]
```

`Comparable<Alumno>` lleva el tipo entre `< >`: se compara **con otro `Alumno`**. Lo entenderás en la próxima lección, la de genéricos. Para comparar dentro de `compareTo`, apóyate en lo que ya sabe compararse: `String` tiene `compareTo` (orden alfabético), y para números está `Double.compare(a, b)` o `Integer.compare(a, b)`.

Ese orden se llama el **orden natural** de la clase: el que tiene sentido por defecto.

## Otros órdenes: `Comparator`

¿Y si a veces quieres ordenar por promedio, de mayor a menor? No puedes tener dos `compareTo`. Para órdenes distintos del natural se usa un **`Comparator`**, que se construye en una línea:

```java title="Comparador.java"
record Alumno(String nombre, int grado, double promedio) {}

void main() {
    Alumno[] grupo = {
        new Alumno("Sofía", 2, 8.5),
        new Alumno("Ana", 3, 9.2),
        new Alumno("Luis", 2, 9.2),
    };

    Arrays.sort(grupo, Comparator.comparingDouble(Alumno::promedio).reversed());
    IO.println(Arrays.toString(grupo));

    Arrays.sort(grupo, Comparator.comparingInt(Alumno::grado).thenComparing(Alumno::nombre));
    IO.println(Arrays.toString(grupo));
}
```

```salida
[Alumno[nombre=Ana, grado=3, promedio=9.2], Alumno[nombre=Luis, grado=2, promedio=9.2], Alumno[nombre=Sofía, grado=2, promedio=8.5]]
[Alumno[nombre=Luis, grado=2, promedio=9.2], Alumno[nombre=Sofía, grado=2, promedio=8.5], Alumno[nombre=Ana, grado=3, promedio=9.2]]
```

- `Comparator.comparingDouble(Alumno::promedio)` ordena por el promedio. `Alumno::promedio` es una **referencia a método**: "usa el método `promedio` de cada alumno". Las verás con calma en el módulo de colecciones.
- `.reversed()` invierte el orden (de mayor a menor).
- `.thenComparing(…)` desempata: primero por grado y, si coinciden, por nombre.

> [!resumen] En resumen
>
> `equals(Object o)` decide cuándo dos objetos son equivalentes: comprueba el tipo con `instanceof` y compara los atributos que importan. Siempre que lo sobrescribas, sobrescribe `hashCode` con los mismos atributos (`Objects.hash`). `Comparable` y `compareTo` dan el orden natural (negativo, cero o positivo); `Comparator.comparing(…)`, `.reversed()` y `.thenComparing(…)` crean otros órdenes.

> [!ejercicio] Practica
>
> 1. Haz que `Libro` sea igual a otro si tiene el mismo ISBN, con `equals` y `hashCode`.
> 2. Haz que `Libro` implemente `Comparable` por título y ordena un arreglo.
> 3. Ordena el mismo arreglo por número de páginas, de mayor a menor, con un `Comparator`.
> 4. Ordena alumnos por grado, luego por promedio de mayor a menor y luego por nombre.

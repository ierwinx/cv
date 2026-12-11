---
titulo: "Agrupar y resumir con collectors"
resumen: "Termina un *stream* con `collect`: unir textos con `joining`, crear mapas con `toMap`, agrupar con `groupingBy` y calcular por grupo con `counting`, `averagingDouble` y `mapping`, y separar en dos con `partitioningBy`."
minutos: 15
orden: 5
---

`toList()` junta los elementos en una lista. Pero muchas veces el resultado que quieres es otra cosa: un texto con todos los nombres separados por comas, un mapa de matrícula a alumno, **los alumnos agrupados por grupo** o **el promedio de cada materia**. Para eso está la operación final **`collect`**, con las recetas de la clase **`Collectors`**.

En los ejemplos se usan estos datos:

```java
record Alumno(String matricula, String nombre, String grupo, double promedio) {}

List<Alumno> escuela = List.of(
    new Alumno("A-001", "Ana", "3B", 9.2),
    new Alumno("A-002", "Luis", "1A", 5.8),
    new Alumno("A-003", "Sofía", "3B", 8.5),
    new Alumno("A-004", "Beto", "1A", 7.1),
    new Alumno("A-005", "Caro", "2A", 9.6));
```

## Unir textos: `joining`

```java title="Joining.java"
record Alumno(String matricula, String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> escuela = List.of(
        new Alumno("A-001", "Ana", "3B", 9.2),
        new Alumno("A-002", "Luis", "1A", 5.8),
        new Alumno("A-003", "Sofía", "3B", 8.5));

    String nombres = escuela.stream()
            .map(Alumno::nombre)
            .collect(Collectors.joining(", "));
    IO.println(nombres);

    String lista = escuela.stream()
            .map(Alumno::nombre)
            .collect(Collectors.joining(", ", "Inscritos: [", "]"));
    IO.println(lista);
}
```

```salida
Ana, Luis, Sofía
Inscritos: [Ana, Luis, Sofía]
```

`joining(separador)` une los textos; con tres argumentos añade también un prefijo y un sufijo. Si solo tienes una lista de textos, también existe `String.join(", ", lista)`.

## Un mapa por clave: `toMap`

```java title="ToMap.java"
record Alumno(String matricula, String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> escuela = List.of(
        new Alumno("A-001", "Ana", "3B", 9.2),
        new Alumno("A-002", "Luis", "1A", 5.8),
        new Alumno("A-003", "Sofía", "3B", 8.5));

    Map<String, Alumno> porMatricula = escuela.stream()
            .collect(Collectors.toMap(Alumno::matricula, a -> a));

    IO.println(porMatricula.get("A-002").nombre());
}
```

```salida
Luis
```

`toMap(clave, valor)` recibe dos funciones: una que saca la clave de cada elemento y otra que saca el valor (`a -> a` es "el propio elemento"; también se escribe `Function.identity()`). Si dos elementos dan la **misma clave**, lanza `IllegalStateException`: úsalo solo con claves únicas, como una matrícula.

## Agrupar: `groupingBy`

La estrella de los *collectors*. Agrupa los elementos en un mapa cuyas claves son el resultado de una función y cuyos valores son **listas** con los elementos de cada grupo:

```java title="GroupingBy.java"
record Alumno(String matricula, String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> escuela = List.of(
        new Alumno("A-001", "Ana", "3B", 9.2),
        new Alumno("A-002", "Luis", "1A", 5.8),
        new Alumno("A-003", "Sofía", "3B", 8.5),
        new Alumno("A-004", "Beto", "1A", 7.1),
        new Alumno("A-005", "Caro", "2A", 9.6));

    Map<String, List<Alumno>> porGrupo = escuela.stream()
            .collect(Collectors.groupingBy(Alumno::grupo, TreeMap::new, Collectors.toList()));

    porGrupo.forEach((grupo, alumnos) -> IO.println(grupo + ": " + alumnos.size() + " alumnos"));
}
```

```salida
1A: 2 alumnos
2A: 1 alumnos
3B: 2 alumnos
```

¿Recuerdas el `computeIfAbsent` de la lección de mapas? Esto hace lo mismo en una expresión. La forma corta es `groupingBy(Alumno::grupo)`, que crea un `HashMap` (sin orden); con tres argumentos eliges el tipo de mapa (`TreeMap::new`, para que salgan ordenados) y qué hacer con cada grupo.

### Calcular algo por cada grupo

El tercer argumento de `groupingBy` es **otro collector**, que se aplica dentro de cada grupo. Así se responden preguntas como "¿cuántos hay en cada grupo?" o "¿cuál es el promedio de cada grupo?":

```java title="PorGrupo.java"
record Alumno(String matricula, String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> escuela = List.of(
        new Alumno("A-001", "Ana", "3B", 9.2),
        new Alumno("A-002", "Luis", "1A", 5.8),
        new Alumno("A-003", "Sofía", "3B", 8.5),
        new Alumno("A-004", "Beto", "1A", 7.1),
        new Alumno("A-005", "Caro", "2A", 9.6));

    Map<String, Long> cuantos = escuela.stream()
            .collect(Collectors.groupingBy(Alumno::grupo, TreeMap::new, Collectors.counting()));
    IO.println(cuantos);

    Map<String, Double> promedios = escuela.stream()
            .collect(Collectors.groupingBy(Alumno::grupo, TreeMap::new, Collectors.averagingDouble(Alumno::promedio)));
    promedios.forEach((g, p) -> IO.println("%s → %.2f".formatted(g, p)));

    Map<String, List<String>> nombres = escuela.stream()
            .collect(Collectors.groupingBy(Alumno::grupo, TreeMap::new,
                    Collectors.mapping(Alumno::nombre, Collectors.toList())));
    IO.println(nombres);
}
```

```salida
{1A=2, 2A=1, 3B=2}
1A → 6.45
2A → 9.60
3B → 8.85
{1A=[Luis, Beto], 2A=[Caro], 3B=[Ana, Sofía]}
```

| *Collector* de grupo | Resultado por grupo |
| --- | --- |
| `counting()` | Cuántos elementos (`Long`). |
| `averagingDouble(f)`, `summingInt(f)` | Promedio / suma de un dato. |
| `mapping(f, toList())` | La lista de un dato de cada elemento, no el elemento entero. |
| `maxBy(comparador)` | El mayor (como `Optional`). |
| `toSet()` | Los elementos en un `Set`. |

Es como el `GROUP BY` de SQL, que aprenderás en el módulo de bases de datos.

## Separar en dos: `partitioningBy`

Cuando solo hay dos grupos (los que cumplen algo y los que no), `partitioningBy` da un mapa con claves `true` y `false`:

```java title="Partition.java"
record Alumno(String matricula, String nombre, String grupo, double promedio) {}

void main() {
    List<Alumno> escuela = List.of(
        new Alumno("A-001", "Ana", "3B", 9.2),
        new Alumno("A-002", "Luis", "1A", 5.8),
        new Alumno("A-004", "Beto", "1A", 7.1));

    Map<Boolean, List<String>> resultado = escuela.stream()
            .collect(Collectors.partitioningBy(a -> a.promedio() >= 6,
                    Collectors.mapping(Alumno::nombre, Collectors.toList())));

    IO.println("Aprobados: " + resultado.get(true));
    IO.println("Reprobados: " + resultado.get(false));
}
```

```salida
Aprobados: [Ana, Beto]
Reprobados: [Luis]
```

> [!consejo] Léelo por capas
>
> Un `collect` con *collectors* anidados puede asustar. Léelo de fuera hacia dentro: "agrupa por grupo → en un `TreeMap` → y en cada grupo, haz una lista con los nombres". Y si se te hace largo, guarda partes en variables con nombre.

> [!resumen] En resumen
>
> `collect(Collectors.…)` termina un *stream* juntando los elementos: `joining` une textos, `toMap` crea un mapa por clave única, `groupingBy` agrupa en un mapa de listas y acepta un segundo *collector* para calcular por grupo (`counting`, `averagingDouble`, `mapping`…), y `partitioningBy` separa en `true` y `false`. Pasar `TreeMap::new` deja las claves ordenadas.

> [!ejercicio] Practica
>
> 1. Con la lista `escuela`, obtén un texto con las matrículas de los alumnos del 3B separadas por " | ".
> 2. Obtén el alumno con mejor promedio de cada grupo con `groupingBy` y `maxBy`.
> 3. Cuenta cuántas palabras de una frase empiezan con cada letra.
> 4. Separa una lista de números en pares e impares con `partitioningBy` y suma cada parte con `summingInt`.

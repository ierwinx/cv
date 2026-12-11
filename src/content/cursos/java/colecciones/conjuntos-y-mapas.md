---
titulo: "Conjuntos y mapas"
resumen: "`Set` para colecciones sin repetidos (`HashSet`, `TreeSet`, `LinkedHashSet`) y `Map` para guardar valores por clave (`HashMap`, `TreeMap`): `put`, `get`, `getOrDefault`, `merge`, recorrer con `entrySet` y cuál elegir."
minutos: 16
orden: 2
---

Las listas guardan cosas en orden y permiten repetidos. Pero muchos problemas piden otra cosa: "¿qué materias distintas hay?" (sin repetidos) o "¿cuál es el promedio **de la matrícula A-001**?" (buscar por una clave). Para eso están los **conjuntos** y los **mapas**.

## `Set`: sin repetidos

Un conjunto no admite elementos repetidos (según `equals`):

```java title="Conjunto.java"
void main() {
    Set<String> materias = new HashSet<>();
    materias.add("Historia");
    materias.add("Español");
    materias.add("Historia");

    IO.println(materias.size());
    IO.println(materias.contains("Español"));
    IO.println(materias.add("Español"));
}
```

```salida
2
true
false
```

"Historia" se añadió dos veces, pero el conjunto lo guarda una sola. `add` devuelve `false` cuando el elemento ya estaba: así sabes si era nuevo. La operación estrella de un `Set` es **`contains`**, y en un `HashSet` es rapidísima aunque haya millones de elementos (por eso importaba tanto el `hashCode`).

### Tres tipos de conjunto

```java title="TresConjuntos.java"
void main() {
    List<String> inscritas = List.of("Música", "Inglés", "Historia", "Español", "Historia", "Arte");

    IO.println(new HashSet<>(inscritas));
    IO.println(new LinkedHashSet<>(inscritas));
    IO.println(new TreeSet<>(inscritas));
}
```

```salida
[Inglés, Historia, Español, Música, Arte]
[Música, Inglés, Historia, Español, Arte]
[Arte, Español, Historia, Inglés, Música]
```

| Clase | Orden al recorrerlo | Cuándo |
| --- | --- | --- |
| `HashSet` | **Ninguno garantizado** | Lo normal: el más rápido. |
| `LinkedHashSet` | El de inserción | Quieres quitar repetidos y conservar el orden original. |
| `TreeSet` | Ordenado (orden natural o un `Comparator`) | Lo necesitas siempre ordenado. |

Pasar una lista a un `Set` es la forma clásica de **quitar repetidos**. Y `Set.of(…)` crea conjuntos inmutables, como `List.of`.

## `Map`: valores por clave

Un **mapa** guarda pares **clave → valor**, como un diccionario: buscas la palabra (clave) y obtienes su definición (valor). Las claves no se repiten.

```java title="Mapa.java"
void main() {
    Map<String, Double> promedios = new HashMap<>();
    promedios.put("A-001", 9.2);
    promedios.put("A-002", 7.8);
    promedios.put("A-003", 8.5);

    IO.println(promedios.get("A-002"));
    IO.println(promedios.get("A-999"));
    IO.println(promedios.getOrDefault("A-999", 0.0));
    IO.println(promedios.containsKey("A-001"));

    promedios.put("A-002", 8.1);
    IO.println(promedios.get("A-002"));
    IO.println(promedios.size());

    promedios.remove("A-003");
    IO.println(promedios.keySet());
}
```

```salida
7.8
null
0.0
true
8.1
3
[A-001, A-002]
```

- **`Map<String, Double>`**: claves `String`, valores `Double`.
- **`put(clave, valor)`** guarda. Si la clave ya existía, **reemplaza** su valor (fíjate que el tamaño sigue siendo 3).
- **`get(clave)`** devuelve el valor, o **`null`** si la clave no existe. Por eso es mejor **`getOrDefault(clave, porDefecto)`** cuando puede faltar.
- **`containsKey`**, **`remove`**, **`size`**, y **`keySet()`** (el conjunto de claves) o **`values()`** (los valores).

### Recorrer un mapa

```java title="RecorrerMapa.java"
void main() {
    Map<String, Integer> alumnosPorGrupo = new TreeMap<>();
    alumnosPorGrupo.put("3B", 28);
    alumnosPorGrupo.put("1A", 31);
    alumnosPorGrupo.put("2A", 30);

    for (Map.Entry<String, Integer> e : alumnosPorGrupo.entrySet()) {
        IO.println(e.getKey() + ": " + e.getValue() + " alumnos");
    }

    alumnosPorGrupo.forEach((grupo, total) -> IO.println(grupo + " → " + total));
}
```

```salida
1A: 31 alumnos
2A: 30 alumnos
3B: 28 alumnos
1A → 31
2A → 30
3B → 28
```

- **`entrySet()`** da los pares; cada `Map.Entry` tiene `getKey()` y `getValue()`.
- **`forEach`** con una lambda de dos parámetros hace lo mismo en menos líneas.
- Con un **`TreeMap`**, las claves salen **ordenadas**. Igual que con los conjuntos: `HashMap` (sin orden, el más rápido), `LinkedHashMap` (orden de inserción) y `TreeMap` (ordenado).

## Contar y agrupar con un mapa

Dos patrones que resolverás mil veces. **Contar cuántas veces aparece cada cosa**:

```java title="Contar.java"
void main() {
    List<String> asistencias = List.of("Ana", "Luis", "Ana", "Sofía", "Ana", "Luis");
    Map<String, Integer> conteo = new TreeMap<>();

    for (String nombre : asistencias) {
        conteo.merge(nombre, 1, Integer::sum);
    }
    IO.println(conteo);
}
```

```salida
{Ana=3, Luis=2, Sofía=1}
```

`merge(clave, 1, Integer::sum)` significa: "si la clave no está, guarda 1; si ya está, súmale 1 a lo que tenga". Sin `merge` necesitarías un `if` con `containsKey`, `get` y `put`.

Y **agrupar elementos en listas por una clave**:

```java title="Agrupar.java"
record Alumno(String nombre, String grupo) {}

void main() {
    List<Alumno> escuela = List.of(
        new Alumno("Ana", "3B"), new Alumno("Luis", "1A"),
        new Alumno("Sofía", "3B"), new Alumno("Beto", "1A"), new Alumno("Caro", "2A"));

    Map<String, List<String>> porGrupo = new TreeMap<>();
    for (Alumno a : escuela) {
        porGrupo.computeIfAbsent(a.grupo(), g -> new ArrayList<>()).add(a.nombre());
    }
    IO.println(porGrupo);
}
```

```salida
{1A=[Luis, Beto], 2A=[Caro], 3B=[Ana, Sofía]}
```

`computeIfAbsent(clave, g -> new ArrayList<>())` devuelve la lista de esa clave y, si todavía no existe, la crea primero. Así se añade el nombre directamente. En la lección de *collectors* verás que todo esto se hace aún más corto con `groupingBy`.

## ¿Qué colección uso?

| Necesito… | Usa |
| --- | --- |
| Una secuencia en orden, con posibles repetidos | `List` → `ArrayList` |
| Saber si algo está, sin repetidos | `Set` → `HashSet` |
| Buscar un valor a partir de una clave | `Map` → `HashMap` |
| …y además recorrerlos ordenados | `TreeSet` / `TreeMap` |
| …y conservar el orden en que llegaron | `LinkedHashSet` / `LinkedHashMap` |

> [!consejo] Las claves de un mapa, inmutables
>
> Usa como claves `String`, números, enums o records. Si usas un objeto que cambia después de guardarlo, su `hashCode` cambia y el mapa ya no lo encuentra.

> [!resumen] En resumen
>
> Un `Set` no admite repetidos y responde `contains` muy rápido; `HashSet` no tiene orden, `LinkedHashSet` conserva el de inserción y `TreeSet` ordena. Un `Map` guarda clave → valor: `put` (reemplaza si existe), `get` (o `null`), `getOrDefault`, `containsKey`, y se recorre con `entrySet()` o `forEach`. `merge` cuenta y `computeIfAbsent` agrupa.

> [!ejercicio] Practica
>
> 1. Dada una lista de correos con repetidos, muestra cuántos correos distintos hay y cuáles son, en orden alfabético.
> 2. Cuenta cuántas veces aparece cada palabra en una frase (pista: `frase.toLowerCase().split(" ")` da un arreglo de palabras).
> 3. Crea un `Map<String, List<Double>>` con las calificaciones de cada materia y muestra el promedio de cada una.
> 4. Usa un `Set` para detectar si un alumno se inscribió dos veces en la misma materia.

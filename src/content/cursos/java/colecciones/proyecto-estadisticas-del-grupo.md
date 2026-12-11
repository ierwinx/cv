---
titulo: "Proyecto: estadísticas del grupo"
resumen: "Reescribe la libreta con colecciones y *streams*: alumnos en un `TreeMap`, calificaciones en una `List` con `removeIf`, búsquedas con `Optional`, y un reporte con cuadro de honor, promedio por materia con `flatMap` y `groupingBy`, reprobados y distribución."
minutos: 28
orden: 9
---

En el proyecto del módulo anterior, `Alumno` y `Libreta` estaban llenos de arreglos con contador y de bucles para buscar, sumar y ordenar. Ahora vas a reescribirlos con lo que aprendiste en este módulo y, de paso, a sacar **estadísticas del grupo** que con arreglos habrían costado decenas de líneas:

- La lista del grupo con el promedio de cada alumno y el promedio general.
- El **cuadro de honor**: los tres mejores promedios.
- El **promedio de cada materia**.
- Los **reprobados de cada materia**.
- La **distribución** de promedios en rangos, con una pequeña gráfica de barras.

Esta vez el programa no es interactivo: carga un grupo de ejemplo y muestra el reporte. Así te concentras en las colecciones.

## Los archivos

Crea una carpeta `grupo`. `Materia.java` y `Calificacion.java` son **exactamente los del proyecto anterior**; cópialos:

```java title="Materia.java"
enum Materia {
    MATEMATICAS("Matemáticas"),
    ESPANOL("Español"),
    CIENCIAS("Ciencias Naturales"),
    HISTORIA("Historia"),
    INGLES("Inglés");

    private final String nombre;

    Materia(String nombre) {
        this.nombre = nombre;
    }

    String getNombre() {
        return nombre;
    }
}
```

```java title="Calificacion.java"
import java.util.Objects;

record Calificacion(Materia materia, int periodo, double valor) {
    static final int PERIODOS = 3;
    static final double MINIMA = 6;

    Calificacion {
        Objects.requireNonNull(materia, "la materia es obligatoria");
        if (periodo < 1 || periodo > PERIODOS) {
            throw new IllegalArgumentException("el periodo va de 1 a " + PERIODOS);
        }
        if (valor < 0 || valor > 10) {
            throw new IllegalArgumentException("la calificación va de 0 a 10");
        }
    }

    boolean aprobada() {
        return valor >= MINIMA;
    }
}
```

## `Alumno.java`: de arreglo a lista

```java title="Alumno.java"
import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;

class Alumno {
    private final String matricula;
    private final String nombre;
    private final List<Calificacion> calificaciones = new ArrayList<>();

    Alumno(String matricula, String nombre) {
        if (matricula == null || matricula.isBlank() || nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("la matrícula y el nombre son obligatorios");
        }
        this.matricula = matricula.strip().toUpperCase();
        this.nombre = nombre.strip();
    }

    public String getMatricula() {
        return matricula;
    }

    public String getNombre() {
        return nombre;
    }

    public List<Calificacion> getCalificaciones() {
        return List.copyOf(calificaciones);
    }

    /** Guarda la calificación; si ya había una de esa materia y periodo, la reemplaza. Devuelve true si era nueva. */
    public boolean registrar(Calificacion nueva) {
        boolean reemplazo = calificaciones.removeIf(
                c -> c.materia() == nueva.materia() && c.periodo() == nueva.periodo());
        calificaciones.add(nueva);
        return !reemplazo;
    }

    public double promedio() {
        return calificaciones.stream().mapToDouble(Calificacion::valor).average().orElse(0);
    }

    public OptionalDouble promedioDe(Materia materia) {
        return calificaciones.stream()
                .filter(c -> c.materia() == materia)
                .mapToDouble(Calificacion::valor)
                .average();
    }

    @Override
    public String toString() {
        return "%s %-15s %5.2f".formatted(matricula, nombre, promedio());
    }
}
```

Compara con la versión anterior:

- El arreglo de 15 posiciones y el contador `registradas` se convirtieron en una **`List<Calificacion>`** que crece sola.
- `registrar` ya no busca a mano: **`removeIf`** quita la calificación anterior de esa materia y periodo (si había) y devuelve `true` si quitó algo. Después se añade la nueva.
- `promedio` es un *stream* de una línea.
- `promedioDe(materia)` devuelve un **`OptionalDouble`** (el `Optional` de los `double`): si el alumno no tiene calificaciones de esa materia, está vacío, en lugar de devolver un 0 que parecería un reprobado.
- **`getCalificaciones()` devuelve `List.copyOf(…)`**: una copia inmutable. Quien la reciba puede leerla, pero no meter calificaciones sin pasar por `registrar`.
- Como ya no es un archivo con `void main()`, cada clase de `java.util` que usa necesita su `import`.

## `Grupo.java`: mapas y *streams*

```java title="Grupo.java"
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Collectors;

class Grupo {
    private final String nombre;
    private final Map<String, Alumno> alumnos = new TreeMap<>();

    Grupo(String nombre) {
        this.nombre = nombre;
    }

    public String getNombre() {
        return nombre;
    }

    public void inscribir(Alumno alumno) {
        if (alumnos.putIfAbsent(alumno.getMatricula(), alumno) != null) {
            throw new IllegalArgumentException("ya existe la matrícula " + alumno.getMatricula());
        }
    }

    public Optional<Alumno> buscar(String matricula) {
        return Optional.ofNullable(alumnos.get(matricula.strip().toUpperCase()));
    }

    public List<Alumno> getAlumnos() {
        return new ArrayList<>(alumnos.values());
    }

    public double promedioGeneral() {
        return alumnos.values().stream().mapToDouble(Alumno::promedio).average().orElse(0);
    }

    public List<Alumno> cuadroDeHonor(int cuantos) {
        return alumnos.values().stream()
                .sorted(Comparator.comparingDouble(Alumno::promedio).reversed().thenComparing(Alumno::getNombre))
                .limit(cuantos)
                .toList();
    }

    public Map<Materia, Double> promedioPorMateria() {
        return alumnos.values().stream()
                .flatMap(a -> a.getCalificaciones().stream())
                .collect(Collectors.groupingBy(Calificacion::materia, () -> new EnumMap<>(Materia.class),
                        Collectors.averagingDouble(Calificacion::valor)));
    }

    public Map<Materia, List<String>> reprobadosPorMateria() {
        Map<Materia, List<String>> resultado = new EnumMap<>(Materia.class);
        for (Materia m : Materia.values()) {
            List<String> nombres = alumnos.values().stream()
                    .filter(a -> a.promedioDe(m).orElse(10) < Calificacion.MINIMA)
                    .map(Alumno::getNombre)
                    .toList();
            if (!nombres.isEmpty()) {
                resultado.put(m, nombres);
            }
        }
        return resultado;
    }

    public Map<String, Long> distribucion() {
        return alumnos.values().stream()
                .collect(Collectors.groupingBy(a -> rango(a.promedio()), TreeMap::new, Collectors.counting()));
    }

    private static String rango(double promedio) {
        if (promedio >= 9) return "1. Excelente (9 a 10)";
        if (promedio >= 8) return "2. Muy bien (8 a 8.9)";
        if (promedio >= 6) return "3. Suficiente (6 a 7.9)";
        return "4. No suficiente (menos de 6)";
    }
}
```

Hay mucho del módulo aquí. Lo nuevo y lo más interesante:

- **`Map<String, Alumno>` en un `TreeMap`**: los alumnos se guardan por matrícula, así que buscar es instantáneo y, al recorrerlos, salen ordenados por matrícula.
- **`putIfAbsent`** guarda solo si la clave no existía y devuelve el valor que ya estaba (o `null`). En una línea comprueba y guarda.
- **`buscar` devuelve `Optional<Alumno>`** con `Optional.ofNullable`, porque `get` del mapa devuelve `null` si no existe.
- **`getAlumnos()` devuelve una lista nueva** con los valores del mapa, para no exponer el mapa interno.
- **`flatMap`** (en `promedioPorMateria`) es nuevo: convierte **cada alumno en un *stream* de sus calificaciones** y los junta todos en un único *stream*. Es la forma de "aplanar" una lista de listas. Después, `groupingBy` por materia con `averagingDouble` da el promedio de cada una.
- **`EnumMap`** es un mapa especial para claves de un `enum`: muy rápido y ordenado en el orden en que se declararon los valores (Matemáticas, Español…). En `groupingBy` se pide con `() -> new EnumMap<>(Materia.class)`.
- En `reprobadosPorMateria`, `promedioDe(m).orElse(10)` trata como "no reprobado" a quien no tiene calificación de esa materia.
- `distribucion` agrupa por un texto que se calcula con el método `rango`. Los rangos empiezan con un número (`"1. "`, `"2. "`) para que el `TreeMap` los ordene bien; al imprimirlos se quita con `substring(3)`.

## `Reporte.java`

```java title="Reporte.java" usa="Materia.java,Calificacion.java,Alumno.java,Grupo.java"
void main() {
    Grupo grupo = grupoDeEjemplo();

    IO.println("REPORTE DEL GRUPO " + grupo.getNombre());
    IO.println("=".repeat(40));
    grupo.getAlumnos().forEach(IO::println);
    IO.println("Promedio general: %.2f".formatted(grupo.promedioGeneral()));

    IO.println();
    IO.println("🏆 Cuadro de honor");
    List<Alumno> honor = grupo.cuadroDeHonor(3);
    for (int i = 0; i < honor.size(); i++) {
        IO.println("%d. %s (%.2f)".formatted(i + 1, honor.get(i).getNombre(), honor.get(i).promedio()));
    }

    IO.println();
    IO.println("📊 Promedio por materia");
    grupo.promedioPorMateria().forEach((m, p) -> IO.println("%-20s %5.2f".formatted(m.getNombre(), p)));

    IO.println();
    IO.println("⚠️ Reprobados por materia");
    grupo.reprobadosPorMateria().forEach((m, nombres) ->
            IO.println("%-20s %s".formatted(m.getNombre(), String.join(", ", nombres))));

    IO.println();
    IO.println("📈 Distribución");
    grupo.distribucion().forEach((rango, cuantos) ->
            IO.println("%-30s %s %d".formatted(rango.substring(3), "█".repeat(cuantos.intValue()), cuantos)));

    IO.println();
    IO.println(grupo.buscar("a-004").map(a -> "Buscado: " + a).orElse("No existe"));
    IO.println(grupo.buscar("A-999").map(a -> "Buscado: " + a).orElse("A-999 no existe"));
}

Grupo grupoDeEjemplo() {
    var grupo = new Grupo("3.º B");
    String[][] datos = {
        {"A-001", "Ana Pérez",     "9.5", "9.0", "10",  "9.0", "9.5"},
        {"A-002", "Luis Gómez",    "6.0", "7.5", "5.0", "8.0", "6.5"},
        {"A-003", "Sofía Ruiz",    "8.5", "9.0", "8.0", "9.5", "10"},
        {"A-004", "Beto Díaz",     "5.0", "6.0", "5.5", "7.0", "4.5"},
        {"A-005", "Caro Méndez",   "10",  "9.5", "9.5", "9.0", "9.5"},
        {"A-006", "Diego Torres",  "7.0", "8.0", "6.5", "5.5", "8.0"},
    };
    Materia[] materias = Materia.values();
    for (String[] fila : datos) {
        var alumno = new Alumno(fila[0], fila[1]);
        for (int i = 0; i < materias.length; i++) {
            alumno.registrar(new Calificacion(materias[i], 1, Double.parseDouble(fila[i + 2])));
        }
        grupo.inscribir(alumno);
    }
    return grupo;
}
```

Los datos de ejemplo están en un **arreglo de dos dimensiones** de textos: cada fila es un alumno con matrícula, nombre y sus cinco calificaciones del primer periodo. Es una forma cómoda de escribir datos de prueba; en el siguiente módulo los leerás de un archivo, y más adelante de PostgreSQL.

La barra de la distribución es solo `"█".repeat(cuantos)`: un carácter repetido tantas veces como alumnos hay en el rango.

## El resultado

```consola
$ java Reporte.java
```

```salida
REPORTE DEL GRUPO 3.º B
========================================
A-001 Ana Pérez        9.40
A-002 Luis Gómez       6.60
A-003 Sofía Ruiz       9.00
A-004 Beto Díaz        5.60
A-005 Caro Méndez      9.50
A-006 Diego Torres     7.00
Promedio general: 7.85

🏆 Cuadro de honor
1. Caro Méndez (9.50)
2. Ana Pérez (9.40)
3. Sofía Ruiz (9.00)

📊 Promedio por materia
Matemáticas           7.67
Español               8.17
Ciencias Naturales    7.42
Historia              8.00
Inglés                8.00

⚠️ Reprobados por materia
Matemáticas          Beto Díaz
Ciencias Naturales   Luis Gómez, Beto Díaz
Historia             Diego Torres
Inglés               Beto Díaz

📈 Distribución
Excelente (9 a 10)             ███ 3
Suficiente (6 a 7.9)           ██ 2
No suficiente (menos de 6)     █ 1

Buscado: A-004 Beto Díaz        5.60
A-999 no existe
```

## Cuánto se simplificó

Cuenta las líneas: la nueva `Alumno` hace más cosas que la anterior en menos código, y `Grupo` calcula cuatro estadísticas que con arreglos habrían sido cuatro métodos llenos de bucles anidados. Pero lo más importante no es lo corto, sino lo **legible**: `cuadroDeHonor` se lee casi como la frase "ordena por promedio de mayor a menor, desempata por nombre y quédate con los primeros".

> [!resumen] En resumen
>
> Las listas sustituyen a los arreglos con contador, `removeIf` evita buscar a mano, un `Map` por clave hace las búsquedas instantáneas y `Optional` deja claro cuándo algo puede no existir. Los *streams* con `sorted`, `limit`, `groupingBy` y `flatMap` convierten preguntas complejas sobre los datos ("el promedio de cada materia de todo el grupo") en unas pocas líneas.

> [!ejercicio] Retos
>
> 1. Añade a `Grupo` un método `Optional<Alumno> peorPromedio()` y muéstralo en el reporte.
> 2. Muestra, para cada materia, quién tiene la calificación más alta (pista: `flatMap` a pares alumno–calificación con un record, y `groupingBy` con `maxBy`).
> 3. Añade un segundo periodo a los datos de ejemplo y muestra el promedio de cada periodo.
> 4. Recupera el menú interactivo del proyecto anterior, ahora sobre `Grupo`, y añade la opción "Reporte".
> 5. Dibuja las barras de la distribución con colores usando emojis distintos para cada rango (🟩 🟨 🟥).

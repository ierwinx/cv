---
titulo: "Proyecto: libreta de calificaciones"
resumen: "Un programa de terminal en cinco archivos que junta todo el módulo: un `enum` de materias, un `record` que se valida solo, una clase `Alumno` encapsulada, comparable y con `equals`, una `Libreta` que inscribe y ordena, y los primeros `import`."
minutos: 30
orden: 14
---

Es hora de juntar todo el módulo en un programa de verdad: una libreta donde un docente inscribe alumnos, registra sus calificaciones por materia y periodo, consulta su boleta y ve el grupo ordenado. Es una versión en miniatura del control escolar que construirás con Spring Boot más adelante, y por eso las piezas se llaman igual.

Esta vez el programa **no cabe en un archivo**: cada clase va en el suyo, como en un proyecto real.

## Qué tiene que hacer

1. Inscribir alumnos con matrícula y nombre, sin permitir matrículas repetidas.
2. Registrar una calificación de 0 a 10 por **materia** y **periodo** (1 a 3). Si ya había una en esa materia y periodo, se **corrige**.
3. Mostrar la boleta de un alumno: una tabla con sus calificaciones y su promedio.
4. Listar el grupo ordenado por nombre o por promedio.
5. No romperse nunca por un dato mal escrito.

## El diseño

| Archivo | Tipo | Por qué ese tipo |
| --- | --- | --- |
| `Materia.java` | `enum` | Las materias son una lista cerrada y conocida. |
| `Calificacion.java` | `record` | Es un dato inmutable: materia, periodo y valor. Se valida al crearse. |
| `Alumno.java` | `class` | Tiene estado que cambia (sus calificaciones) y datos que proteger. |
| `Libreta.java` | `class` | Guarda a los alumnos y sabe buscarlos y ordenarlos. |
| `Principal.java` | archivo con `void main()` | El menú: habla con la persona y usa las demás clases. |

Fíjate en la separación: **solo `Principal` lee del teclado o imprime**. Las demás clases no saben nada de la terminal. Gracias a eso, cuando hagas la versión web, `Alumno` y `Calificacion` podrían reutilizarse casi sin cambios. Separar la lógica de la interfaz es una de las ideas más importantes de todo el curso.

Crea una carpeta `libreta` y, dentro, los cinco archivos.

## `Materia.java`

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

Cada materia lleva su nombre "bonito" para mostrarlo; el identificador (`CIENCIAS`) es para el programa.

## `Calificacion.java`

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

Lo nuevo es la primera línea: **`import java.util.Objects;`**.

> [!nota] Los `import`
>
> En los archivos con `void main()` que has escrito hasta ahora, Java ponía a tu disposición automáticamente todas las clases básicas (`Arrays`, `Objects`, `Random`…). En un archivo con una clase normal, **solo** están disponibles las de `java.lang` (`String`, `Math`, `Integer`…). Para usar cualquier otra, hay que **importarla**: decir en qué **paquete** vive. `Objects` vive en `java.util`, así que se escribe `import java.util.Objects;`. Si lo olvidas, el error es `cannot find symbol … variable Objects`. Los paquetes los verás a fondo en el módulo de proyectos; los editores añaden los `import` por ti.

El record se valida solo: no puede existir una `Calificacion` de periodo 4 o con valor 11. Las constantes `PERIODOS` y `MINIMA` están en un único lugar.

## `Alumno.java`

```java title="Alumno.java"
class Alumno implements Comparable<Alumno> {
    private final String matricula;
    private final String nombre;
    private final Calificacion[] calificaciones = new Calificacion[Materia.values().length * Calificacion.PERIODOS];
    private int registradas = 0;

    Alumno(String matricula, String nombre) {
        if (matricula == null || matricula.isBlank()) {
            throw new IllegalArgumentException("la matrícula es obligatoria");
        }
        if (nombre == null || nombre.isBlank()) {
            throw new IllegalArgumentException("el nombre es obligatorio");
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

    /** Guarda la calificación; si ya había una de esa materia y periodo, la corrige. Devuelve true si era nueva. */
    public boolean registrar(Calificacion nueva) {
        for (int i = 0; i < registradas; i++) {
            Calificacion c = calificaciones[i];
            if (c.materia() == nueva.materia() && c.periodo() == nueva.periodo()) {
                calificaciones[i] = nueva;
                return false;
            }
        }
        calificaciones[registradas] = nueva;
        registradas++;
        return true;
    }

    public double promedio() {
        if (registradas == 0) {
            return 0;
        }
        double suma = 0;
        for (int i = 0; i < registradas; i++) {
            suma += calificaciones[i].valor();
        }
        return suma / registradas;
    }

    public String boleta() {
        var sb = new StringBuilder();
        sb.append("BOLETA · %s · %s%n".formatted(matricula, nombre));
        sb.append("%-20s %6s %6s %6s%n".formatted("Materia", "P1", "P2", "P3"));
        for (Materia m : Materia.values()) {
            sb.append("%-20s".formatted(m.getNombre()));
            for (int p = 1; p <= Calificacion.PERIODOS; p++) {
                Calificacion c = buscar(m, p);
                sb.append(c == null ? "      -" : " %6.1f".formatted(c.valor()));
            }
            sb.append("%n".formatted());
        }
        sb.append("Promedio general: %.2f".formatted(promedio()));
        return sb.toString();
    }

    private Calificacion buscar(Materia materia, int periodo) {
        for (int i = 0; i < registradas; i++) {
            if (calificaciones[i].materia() == materia && calificaciones[i].periodo() == periodo) {
                return calificaciones[i];
            }
        }
        return null;
    }

    @Override
    public int compareTo(Alumno otro) {
        return nombre.compareTo(otro.nombre);
    }

    @Override
    public boolean equals(Object o) {
        return o instanceof Alumno a && matricula.equals(a.matricula);
    }

    @Override
    public int hashCode() {
        return matricula.hashCode();
    }

    @Override
    public String toString() {
        return "%s %-15s %5.2f".formatted(matricula, nombre, promedio());
    }
}
```

Repasa cuántas lecciones hay aquí dentro:

- **Constructores** que validan y normalizan (`strip`, `toUpperCase`): la matrícula `a-001` y `A-001` son la misma.
- **Encapsulamiento**: el arreglo de calificaciones es `private`. Nadie de fuera puede meter una calificación sin pasar por `registrar`, que decide si es nueva o una corrección.
- Un **arreglo con contador** (`registradas`): el arreglo tiene sitio para 15 calificaciones (5 materias × 3 periodos), pero solo las primeras `registradas` posiciones están ocupadas.
- **`StringBuilder`** y `formatted` para armar la boleta en forma de tabla. `"%n".formatted()` da un salto de línea.
- Un **método `private`** (`buscar`) que solo usa la propia clase.
- **`Comparable`** por nombre, **`equals` y `hashCode`** por matrícula, y **`toString`** para los listados.
- El comentario `/** … */` encima de `registrar` es un **comentario de documentación** (Javadoc): los editores lo muestran cuando pasas el ratón sobre el método.

## `Libreta.java`

```java title="Libreta.java"
import java.util.Arrays;
import java.util.Comparator;

class Libreta {
    private final Alumno[] alumnos;
    private int total = 0;

    Libreta(int capacidad) {
        alumnos = new Alumno[capacidad];
    }

    public void inscribir(Alumno nuevo) {
        if (total == alumnos.length) {
            throw new IllegalStateException("el grupo está lleno (" + alumnos.length + " alumnos)");
        }
        for (int i = 0; i < total; i++) {
            if (alumnos[i].equals(nuevo)) {
                throw new IllegalArgumentException("ya existe la matrícula " + nuevo.getMatricula());
            }
        }
        alumnos[total] = nuevo;
        total++;
    }

    public Alumno buscar(String matricula) {
        for (int i = 0; i < total; i++) {
            if (alumnos[i].getMatricula().equalsIgnoreCase(matricula.strip())) {
                return alumnos[i];
            }
        }
        throw new IllegalArgumentException("no existe la matrícula " + matricula);
    }

    public Alumno[] porNombre() {
        Alumno[] copia = Arrays.copyOf(alumnos, total);
        Arrays.sort(copia);
        return copia;
    }

    public Alumno[] porPromedio() {
        Alumno[] copia = Arrays.copyOf(alumnos, total);
        Arrays.sort(copia, Comparator.comparingDouble(Alumno::promedio).reversed());
        return copia;
    }

    public int getTotal() {
        return total;
    }
}
```

- `inscribir` usa el `equals` de `Alumno` para detectar matrículas repetidas, y lanza `IllegalStateException` si el grupo está lleno (no es un dato inválido, es que **ahora** no se puede).
- `porNombre` y `porPromedio` **devuelven una copia** ordenada, sin desordenar el arreglo interno. El primero usa el orden natural (`Comparable`); el segundo, un `Comparator`.

## `Principal.java`

```java title="Principal.java" usa="Materia.java,Calificacion.java,Alumno.java,Libreta.java"
final Libreta libreta = new Libreta(40);

void main() {
    IO.println("📒 LIBRETA DE CALIFICACIONES");
    while (true) {
        IO.println();
        IO.println("1. Inscribir alumno   2. Registrar calificación   3. Ver boleta");
        IO.println("4. Lista por nombre   5. Lista por promedio       6. Salir");
        String opcion = IO.readln("Opción: ").strip();

        try {
            switch (opcion) {
                case "1" -> inscribir();
                case "2" -> registrar();
                case "3" -> IO.println(libreta.buscar(IO.readln("Matrícula: ")).boleta());
                case "4" -> imprimir(libreta.porNombre());
                case "5" -> imprimir(libreta.porPromedio());
                case "6" -> {
                    IO.println("¡Hasta luego!");
                    return;
                }
                default -> IO.println("Opción no válida.");
            }
        } catch (IllegalArgumentException | IllegalStateException e) {
            IO.println("⚠️ " + e.getMessage());
        }
    }
}

void inscribir() {
    var alumno = new Alumno(IO.readln("Matrícula: "), IO.readln("Nombre: "));
    libreta.inscribir(alumno);
    IO.println("✅ Inscrito: " + alumno.getNombre());
}

void registrar() {
    Alumno alumno = libreta.buscar(IO.readln("Matrícula: "));
    Materia[] materias = Materia.values();
    for (int i = 0; i < materias.length; i++) {
        IO.print((i + 1) + "." + materias[i].getNombre() + "  ");
    }
    IO.println();
    int numero = pedirEntero("Materia: ");
    if (numero < 1 || numero > materias.length) {
        throw new IllegalArgumentException("elige una materia de 1 a " + materias.length);
    }
    int periodo = pedirEntero("Periodo (1-3): ");
    double valor = Double.parseDouble(IO.readln("Calificación: ").strip());

    boolean nueva = alumno.registrar(new Calificacion(materias[numero - 1], periodo, valor));
    IO.println(nueva ? "✅ Registrada." : "✏️ Corregida.");
}

void imprimir(Alumno[] lista) {
    if (lista.length == 0) {
        IO.println("Todavía no hay alumnos.");
    }
    for (Alumno a : lista) {
        IO.println(a);
    }
}

int pedirEntero(String pregunta) {
    return Integer.parseInt(IO.readln(pregunta).strip());
}
```

La primera línea declara un **atributo** de la clase implícita: `libreta` existe mientras dura el programa y todos los métodos la ven. Como es `final`, nunca se reemplaza por otra libreta.

Todo el menú está dentro de un `try` que atrapa `IllegalArgumentException` e `IllegalStateException`. Como todas las validaciones de las otras clases lanzan una de las dos (y `NumberFormatException` es hija de `IllegalArgumentException`), **cualquier error de datos se convierte en un aviso** y el menú sigue. La opción 6 usa `return` para terminar `main`.

## Ejecutarlo

Desde la carpeta `libreta`:

```consola
$ java Principal.java
```

Java encuentra las otras cuatro clases en la misma carpeta y las compila también. Una sesión de ejemplo:

<!-- entrada: 1\nA-001\nAna Pérez\n2\nA-001\n1\n1\n9.5\n2\nA-001\n1\n1\n10\n3\na-001\n6 -->
```salida
📒 LIBRETA DE CALIFICACIONES

1. Inscribir alumno   2. Registrar calificación   3. Ver boleta
4. Lista por nombre   5. Lista por promedio       6. Salir
Opción: 1
Matrícula: A-001
Nombre: Ana Pérez
✅ Inscrito: Ana Pérez

1. Inscribir alumno   2. Registrar calificación   3. Ver boleta
4. Lista por nombre   5. Lista por promedio       6. Salir
Opción: 2
Matrícula: A-001
1.Matemáticas  2.Español  3.Ciencias Naturales  4.Historia  5.Inglés  
Materia: 1
Periodo (1-3): 1
Calificación: 9.5
✅ Registrada.

1. Inscribir alumno   2. Registrar calificación   3. Ver boleta
4. Lista por nombre   5. Lista por promedio       6. Salir
Opción: 2
Matrícula: A-001
1.Matemáticas  2.Español  3.Ciencias Naturales  4.Historia  5.Inglés  
Materia: 1
Periodo (1-3): 1
Calificación: 10
✏️ Corregida.

1. Inscribir alumno   2. Registrar calificación   3. Ver boleta
4. Lista por nombre   5. Lista por promedio       6. Salir
Opción: 3
Matrícula: a-001
BOLETA · A-001 · Ana Pérez
Materia                  P1     P2     P3
Matemáticas            10.0      -      -
Español                   -      -      -
Ciencias Naturales        -      -      -
Historia                  -      -      -
Inglés                    -      -      -
Promedio general: 10.00

1. Inscribir alumno   2. Registrar calificación   3. Ver boleta
4. Lista por nombre   5. Lista por promedio       6. Salir
Opción: 6
¡Hasta luego!
```

## Compilarlo a mano

Como en Primeros pasos, también puedes separar la compilación de la ejecución. `javac` compila todos los archivos a la vez:

```consola
$ javac -d out *.java
$ ls out
Alumno.class  Calificacion.class  Libreta.class  Materia.class  Principal.class
$ java -cp out Principal
```

`*.java` significa "todos los archivos que terminan en `.java`". Este es exactamente el trabajo que, en el módulo de proyectos, hará Gradle por ti.

## Lo que todavía duele

El código funciona, pero hay dos cosas incómodas que el próximo módulo resolverá:

- **Los arreglos de tamaño fijo con contador** (`registradas`, `total`) obligan a llevar la cuenta a mano y a recorrer siempre "hasta el contador". Con `ArrayList` y `HashMap`, `Alumno` y `Libreta` quedarán en la mitad de líneas.
- **Los bucles para buscar, sumar y filtrar** se repiten por todas partes. Los *streams* los convierten en una línea.

Y cuando cierras el programa, **se pierde todo**. Eso lo arreglarás guardando en archivos y, después, en PostgreSQL.

> [!resumen] En resumen
>
> Un programa de varias clases se reparte en un archivo por clase y se ejecuta con `java Principal.java` (o compilando todo con `javac -d out *.java`). Cada tipo se elige por su papel: `enum` para listas cerradas, `record` para datos, `class` para estado que cambia. Las clases normales necesitan `import` para usar lo que no está en `java.lang`. Separar la lógica (las clases del dominio) de la interfaz (el menú) permite reutilizar la lógica en otras interfaces.

> [!ejercicio] Retos
>
> 1. Añade la opción "Reprobados": los alumnos con promedio menor que `Calificacion.MINIMA`.
> 2. Añade a `Alumno` un método `double promedioDe(Materia m)` y muestra en la boleta el promedio de cada materia al final de su fila.
> 3. Haz que la boleta marque con `*` las calificaciones reprobadas.
> 4. Añade el grado y el grupo al alumno (`int` y `char`) y una opción que liste solo un grupo.
> 5. Cambia `registrar` para que devuelva un resultado sellado (`Nueva` o `Corregida`, con la calificación anterior) en lugar de un `boolean`, y muestra "Corregida: 9.5 → 10.0".

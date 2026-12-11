---
titulo: "Paquetes: ordenar el código en carpetas"
resumen: "Mueve el proyecto del grupo a paquetes con `package` e `import`, decide qué es `public`, compílalo con `javac -d` y `--source-path`, y ejecútalo con su nombre completo."
minutos: 20
orden: 1
---

Hasta ahora tus proyectos eran una carpeta con todos los `.java` juntos. Con cinco archivos funciona; con cincuenta es un cajón revuelto, y dos clases no pueden llamarse igual aunque hagan cosas distintas. Java resuelve esto con **paquetes**: carpetas con nombre que agrupan clases relacionadas.

## Qué es un paquete

Un paquete es dos cosas a la vez:

1. Una **carpeta** dentro de tu código fuente.
2. Una línea `package` al principio de cada archivo de esa carpeta, que dice a qué paquete pertenece.

Las dos tienen que coincidir. Una clase en la carpeta `com/tunombre/escuela/modelo/` empieza con:

```java
package com.tunombre.escuela.modelo;
```

Los puntos del paquete son las diagonales de la carpeta.

### Cómo se nombran

Por costumbre, los paquetes empiezan con un **dominio al revés**: si tu sitio es `tunombre.com`, tus paquetes empiezan con `com.tunombre`. Así nunca chocan con los de otra persona. Después va el nombre del proyecto y, si hace falta, una parte del proyecto:

| Paquete | Qué guarda |
| --- | --- |
| `com.tunombre.escuela` | La clase principal del proyecto |
| `com.tunombre.escuela.modelo` | Las clases de datos: `Alumno`, `Grupo`, `Materia`… |
| `java.util` | Las colecciones del JDK |
| `org.apache.commons.text` | Una biblioteca de la fundación Apache |

Los nombres de paquete van **todo en minúsculas**, sin acentos ni guiones. Si no tienes dominio, usa `com.tunombre` o `io.github.tuusuario`; nadie lo va a verificar.

> [!nota] El nombre completo de una clase
>
> Con paquetes, el nombre real de una clase es **paquete + nombre**: `com.tunombre.escuela.modelo.Alumno`. Por eso puede existir un `Alumno` en tu proyecto y otro en una biblioteca sin problema: sus nombres completos son distintos. Ya conoces casos así: `java.util.List` y `java.awt.List` son dos clases diferentes.

## El proyecto en paquetes

Vas a reorganizar el proyecto de las estadísticas del grupo. Crea una carpeta `escuela` con esta estructura:

```texto
escuela/
└── src/
    └── com/
        └── tunombre/
            └── escuela/
                ├── App.java              ← la clase principal (antes Reporte.java)
                └── modelo/
                    ├── Alumno.java
                    ├── Calificacion.java
                    ├── Grupo.java
                    └── Materia.java
```

`src` (de *source*, fuente) es la costumbre para la carpeta del código. Dentro de ella empieza el árbol de paquetes.

En la terminal, la estructura se crea así (en Windows, usa `mkdir` con `\` y sin `-p`):

```consola
$ mkdir -p escuela/src/com/tunombre/escuela/modelo
$ cd escuela
```

### Las clases del modelo

Además del `package`, hay que agregar `public` a todo lo que se use **desde otro paquete**. Ahora verás por qué. Estos son los cuatro archivos del modelo:

```java title="src/com/tunombre/escuela/modelo/Materia.java" en="m4/paso1"
package com.tunombre.escuela.modelo;

public enum Materia {
    MATEMATICAS("Matemáticas"),
    ESPANOL("Español"),
    CIENCIAS("Ciencias Naturales"),
    HISTORIA("Historia"),
    INGLES("Inglés");

    private final String nombre;

    Materia(String nombre) {
        this.nombre = nombre;
    }

    public String getNombre() {
        return nombre;
    }
}
```

```java title="src/com/tunombre/escuela/modelo/Calificacion.java" en="m4/paso1"
package com.tunombre.escuela.modelo;

import java.util.Objects;

public record Calificacion(Materia materia, int periodo, double valor) {
    public static final int PERIODOS = 3;
    public static final double MINIMA = 6;

    public Calificacion {
        Objects.requireNonNull(materia, "la materia es obligatoria");
        if (periodo < 1 || periodo > PERIODOS) {
            throw new IllegalArgumentException("el periodo va de 1 a " + PERIODOS);
        }
        if (valor < 0 || valor > 10) {
            throw new IllegalArgumentException("la calificación va de 0 a 10");
        }
    }

    public boolean aprobada() {
        return valor >= MINIMA;
    }
}
```

```java title="src/com/tunombre/escuela/modelo/Alumno.java" en="m4/paso1"
package com.tunombre.escuela.modelo;

import java.util.ArrayList;
import java.util.List;
import java.util.OptionalDouble;

public class Alumno {
    private final String matricula;
    private final String nombre;
    private final List<Calificacion> calificaciones = new ArrayList<>();

    public Alumno(String matricula, String nombre) {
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

```java title="src/com/tunombre/escuela/modelo/Grupo.java" en="m4/paso1"
package com.tunombre.escuela.modelo;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class Grupo {
    private final String nombre;
    private final Map<String, Alumno> alumnos = new TreeMap<>();

    public Grupo(String nombre) {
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

Observa que el método `rango` de `Grupo` es `private`: solo lo usa `Grupo`, así que nadie más tiene por qué verlo. Y el constructor de `Materia` no lleva modificador: los constructores de un `enum` nunca se usan desde fuera.

### La clase principal

`App` está en otro paquete (`com.tunombre.escuela`), así que tiene que **importar** las clases del modelo, igual que importas `java.util.List`:

```java title="src/com/tunombre/escuela/App.java" en="m4/paso1"
package com.tunombre.escuela;

import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.modelo.Calificacion;
import com.tunombre.escuela.modelo.Grupo;
import com.tunombre.escuela.modelo.Materia;
import java.util.List;

public class App {
    public static void main(String[] args) {
        Grupo grupo = grupoDeEjemplo();

        System.out.println("REPORTE DEL GRUPO " + grupo.getNombre());
        System.out.println("=".repeat(40));
        grupo.getAlumnos().forEach(System.out::println);
        System.out.println("Promedio general: %.2f".formatted(grupo.promedioGeneral()));

        System.out.println();
        System.out.println("🏆 Cuadro de honor");
        List<Alumno> honor = grupo.cuadroDeHonor(3);
        for (int i = 0; i < honor.size(); i++) {
            System.out.println("%d. %s (%.2f)".formatted(i + 1, honor.get(i).getNombre(), honor.get(i).promedio()));
        }

        System.out.println();
        System.out.println("📊 Promedio por materia");
        grupo.promedioPorMateria().forEach((m, p) -> System.out.println("%-20s %5.2f".formatted(m.getNombre(), p)));

        System.out.println();
        System.out.println("⚠️ Reprobados por materia");
        grupo.reprobadosPorMateria().forEach((m, nombres) ->
                System.out.println("%-20s %s".formatted(m.getNombre(), String.join(", ", nombres))));

        System.out.println();
        System.out.println("📈 Distribución");
        grupo.distribucion().forEach((rango, cuantos) ->
                System.out.println("%-30s %s %d".formatted(rango.substring(3), "█".repeat(cuantos.intValue()), cuantos)));

        System.out.println();
        System.out.println(grupo.buscar("a-004").map(a -> "Buscado: " + a).orElse("No existe"));
        System.out.println(grupo.buscar("A-999").map(a -> "Buscado: " + a).orElse("A-999 no existe"));
    }

    private static Grupo grupoDeEjemplo() {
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
}
```

Dos cosas cambiaron respecto al archivo compacto del módulo anterior:

- La clase es `public class App` con el `main` clásico, `public static void main(String[] args)`, que viste en [static y el main clásico](/cursos/java/objetos/static-y-el-main-clasico.html). Los archivos compactos (`void main()` sin clase) son para un solo archivo; en un proyecto con paquetes se usa la forma clásica.
- Se usa `System.out.println` en lugar de `IO.println`. Los dos funcionan; `System.out` es lo que verás en casi todo el código Java que leas.

> [!consejo] Importar todo un paquete
>
> En lugar de cuatro líneas `import`, puedes escribir `import com.tunombre.escuela.modelo.*;` para importar todas las clases públicas de ese paquete. Funciona igual, pero la mayoría de los equipos prefieren una línea por clase: así se ve de un vistazo de dónde sale cada nombre. Tu editor escribe los `import` por ti.

## Quién puede ver qué

Con paquetes, la visibilidad tiene cuatro niveles. Ya conocías `private` y `public`; falta el que se obtiene **sin escribir nada**:

| Modificador | ¿Quién lo puede usar? |
| --- | --- |
| `private` | Solo la misma clase |
| *(nada)* | Las clases del **mismo paquete** |
| `protected` | El mismo paquete y las subclases, estén donde estén |
| `public` | Cualquiera |

Sin modificador, una clase o un método es **de paquete**: invisible fuera de su carpeta. En los módulos anteriores no se notaba porque todos tus archivos estaban en el mismo paquete (el "paquete sin nombre"). Ahora sí importa.

Mira lo que pasa si olvidas el `public` de `Materia`:

```consola
$ javac -d clases --source-path src src/com/tunombre/escuela/App.java
src/com/tunombre/escuela/App.java:6: error: Materia is not public in com.tunombre.escuela.modelo; cannot be accessed from outside package
import com.tunombre.escuela.modelo.Materia;
                                  ^
```

El mensaje lo dice todo: *Materia no es pública en com.tunombre.escuela.modelo; no se puede usar desde fuera del paquete*. Lo mismo pasa con métodos y constructores: si `Calificacion` es `public` pero su constructor no, `App` no puede crear calificaciones:

```consola
src/com/tunombre/escuela/App.java:58: error: Calificacion(Materia,int,double) is not public in Calificacion; cannot be accessed from outside package
                alumno.registrar(new Calificacion(materias[i], 1, Double.parseDouble(fila[i + 2])));
                                 ^
src/com/tunombre/escuela/modelo/Calificacion.java:9: error: invalid canonical constructor in record Calificacion
    Calificacion {
    ^
  (attempting to assign stronger access privileges; was public)
```

El segundo error es propio de los *records*: el constructor de un *record* público tiene que ser público. Por eso `Calificacion` dice `public Calificacion {`.

> [!consejo] La regla práctica
>
> Empieza con lo mínimo: atributos `private`, métodos auxiliares `private` y clases sin `public`. Agrega `public` solo cuando el compilador te diga que alguien de otro paquete lo necesita. Lo que no es público lo puedes cambiar cuando quieras sin romper a nadie.

## Compilar un proyecto con paquetes

Ya no basta con `java App.java`: el lanzador de un solo archivo encuentra otros archivos de **la misma carpeta**, pero no recorre el árbol de paquetes. Ahora compilas con `javac`, como en [compilar y ejecutar](/cursos/java/primeros-pasos/compilar-y-ejecutar.html), pero con dos opciones nuevas. Desde la carpeta `escuela`:

```consola
$ javac -d clases --source-path src src/com/tunombre/escuela/App.java
```

- `-d clases` guarda los `.class` en la carpeta `clases` (la crea si no existe), en vez de regarlos junto al código.
- `--source-path src` le dice a `javac` dónde está el código. Cuando `App` usa `Alumno`, `javac` busca `src/com/tunombre/escuela/modelo/Alumno.java` y lo compila también. Por eso basta con darle el archivo principal.

`javac` crea en `clases` el mismo árbol de paquetes:

```texto
clases/
└── com/
    └── tunombre/
        └── escuela/
            ├── App.class
            └── modelo/
                ├── Alumno.class
                ├── Calificacion.class
                ├── Grupo.class
                └── Materia.class
```

> [!nota] Compilar todos los archivos
>
> `--source-path` solo compila lo que el programa usa. Si quieres compilar **todos** los `.java` (por ejemplo, para encontrar errores en una clase que aún nadie usa), en macOS y Linux puedes pasarle la lista que arma `find`:
>
> ```consola
> $ javac -d clases $(find src -name "*.java")
> ```
>
> Es justo el tipo de comando que Gradle escribirá por ti dentro de unas lecciones.

## Ejecutar con el nombre completo

Para ejecutar, le das a `java` dos datos: **dónde están las clases** (`-cp`, de *classpath*) y el **nombre completo** de la clase con el `main`:

```consola
$ java -cp clases com.tunombre.escuela.App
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
…
```

El resto del reporte es igual al del proyecto anterior. Si le das solo el nombre corto, `java` no la encuentra:

```consola
$ java -cp clases App
Error: Could not find or load main class App
Caused by: java.lang.ClassNotFoundException: App
```

Y si olvidas el `-cp`, `java` busca en la carpeta actual, donde no hay ningún `.class`:

```consola
$ java com.tunombre.escuela.App
Error: Could not find or load main class com.tunombre.escuela.App
Caused by: java.lang.ClassNotFoundException: com.tunombre.escuela.App
```

> [!error] "Could not find or load main class"
>
> Es el error más común al ejecutar un proyecto. Revisa tres cosas, en este orden: que `-cp` apunte a la carpeta **raíz** de las clases (`clases`, no `clases/com/tunombre/escuela`); que escribiste el nombre **completo** con su paquete; y que compilaste después del último cambio.

> [!aviso] La línea `package` tiene que coincidir con la carpeta
>
> Si `App.java` está en `src/com/tunombre/escuela/` pero dice `package com.tunombre.escuelas;` (con una *s* de más), `javac` **no protesta**: guarda `App.class` en `clases/com/tunombre/escuelas/`, según su `package`. Luego nada funciona y el error no es obvio. Los editores marcan esta diferencia en rojo; con `javac` a mano, revisa que coincidan.

> [!resumen] En resumen
>
> Un paquete es una carpeta más una línea `package` que coincide con ella. Sus nombres empiezan con un dominio al revés y van en minúsculas. Sin modificador, una clase o un método solo se ve dentro de su paquete; lo que otro paquete use tiene que ser `public`. Se compila con `javac -d clases --source-path src <archivo principal>` y se ejecuta con `java -cp clases <paquete.Clase>`.

> [!ejercicio] Practica
>
> 1. Arma el proyecto `escuela` y ejecútalo. Luego quita el `public` de `getNombre()` en `Alumno` y lee el error.
> 2. Crea un paquete `com.tunombre.escuela.reportes` con una clase `ReporteTexto` que tenga un método `public static void imprimir(Grupo grupo)` con todo lo que hoy imprime `App`. Deja `App` en tres líneas: crear el grupo e imprimir el reporte.
> 3. Borra la carpeta `clases`, compila con `$(find src -name "*.java")` en lugar de `--source-path` y compara qué `.class` se generaron.
> 4. Agrega un archivo `Prueba.java` en `modelo` con un error de sintaxis y que nadie use. ¿Lo detecta `--source-path`? ¿Y la versión con `find`?

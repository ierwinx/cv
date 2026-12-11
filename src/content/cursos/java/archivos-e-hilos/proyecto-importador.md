---
titulo: "Proyecto: importador de calificaciones"
resumen: "Junta todo el módulo en un programa útil: lee su configuración, procesa en paralelo un CSV por grupo con hilos virtuales, valida cada línea, escribe un reporte por grupo, deja registros y muestra un resumen con los errores."
minutos: 30
orden: 9
---

Al principio de cada ciclo, la dirección de la escuela recibe un CSV de calificaciones por cada grupo, y alguien tiene que revisarlos, sacar promedios y avisar de los errores. Vas a escribir el programa que lo hace solo:

- Lee su **configuración** de `importador.properties` (carpeta de entrada, carpeta de salida y calificación mínima), con valores por defecto y una variable de entorno que manda sobre el archivo.
- Busca todos los `.csv` de la carpeta de entrada y procesa **cada grupo en su propio hilo virtual**.
- **Valida** cada línea y junta los errores con archivo, número de línea y motivo, sin detenerse.
- Escribe un **reporte por grupo** con el promedio de cada alumno y una marca en los reprobados.
- Deja **registros** de lo que va haciendo.
- Al final muestra un **resumen** de todos los grupos y la lista de líneas que no se pudieron importar.

Si la carpeta de entrada no existe, el programa crea unos datos de ejemplo, para que puedas probarlo de inmediato.

## El programa

Es un solo archivo, `Importador.java`:

```java title="Importador.java"
// Importa los CSV de calificaciones de cada grupo, en paralelo, y escribe un reporte por grupo.

System.Logger log = System.getLogger("Importador");

record Calificacion(String matricula, String nombre, String materia, double valor) {}

record ErrorDeLinea(String archivo, int linea, String motivo) {}

record Resumen(String grupo, int alumnos, double promedio, int reprobados, List<ErrorDeLinea> errores) {}

record Config(Path entrada, Path salida, double minima) {

    static Config cargar(Path archivo) throws IOException {
        Properties p = new Properties();
        if (Files.exists(archivo)) {
            try (Reader lector = Files.newBufferedReader(archivo)) {
                p.load(lector);
            }
        }
        String entrada = System.getenv().getOrDefault("IMPORTADOR_ENTRADA", p.getProperty("entrada", "grupos"));
        return new Config(Path.of(entrada),
                Path.of(p.getProperty("salida", "reportes")),
                Double.parseDouble(p.getProperty("minima", "6")));
    }
}

Resumen procesar(Path csv, Config config) throws IOException {
    String grupo = csv.getFileName().toString().replace(".csv", "");
    log.log(System.Logger.Level.INFO, "Procesando el grupo {0}", grupo);

    List<Calificacion> calificaciones = new ArrayList<>();
    List<ErrorDeLinea> errores = new ArrayList<>();
    List<String> lineas = Files.readAllLines(csv);
    for (int i = 1; i < lineas.size(); i++) {
        String linea = lineas.get(i);
        if (linea.isBlank()) {
            continue;
        }
        String[] campos = linea.split(",", -1);
        try {
            if (campos.length != 4) {
                throw new IllegalArgumentException("se esperaban 4 columnas y hay " + campos.length);
            }
            double valor = Double.parseDouble(campos[3].strip());
            if (valor < 0 || valor > 10) {
                throw new IllegalArgumentException("la calificación " + valor + " no está entre 0 y 10");
            }
            calificaciones.add(new Calificacion(campos[0].strip(), campos[1].strip(), campos[2].strip(), valor));
        } catch (NumberFormatException e) {
            errores.add(new ErrorDeLinea(csv.getFileName().toString(), i + 1, "\"" + campos[3] + "\" no es un número"));
        } catch (IllegalArgumentException e) {
            errores.add(new ErrorDeLinea(csv.getFileName().toString(), i + 1, e.getMessage()));
        }
    }
    errores.forEach(e -> log.log(System.Logger.Level.WARNING, "{0}, línea {1}: {2}", e.archivo(), e.linea(), e.motivo()));

    Map<String, Double> promedios = calificaciones.stream()
            .collect(Collectors.groupingBy(c -> c.matricula() + " " + c.nombre(), TreeMap::new,
                    Collectors.averagingDouble(Calificacion::valor)));

    Path reporte = config.salida().resolve(grupo + ".txt");
    try (BufferedWriter escritor = Files.newBufferedWriter(reporte)) {
        escritor.write("GRUPO " + grupo);
        escritor.newLine();
        for (var entrada : promedios.entrySet()) {
            String marca = entrada.getValue() < config.minima() ? "  ⚠️ reprobado" : "";
            escritor.write(String.format(Locale.ROOT, "%-22s %5.2f%s", entrada.getKey(), entrada.getValue(), marca));
            escritor.newLine();
        }
    }

    double promedioGrupo = promedios.values().stream().mapToDouble(Double::doubleValue).average().orElse(0);
    int reprobados = (int) promedios.values().stream().filter(p -> p < config.minima()).count();
    return new Resumen(grupo, promedios.size(), promedioGrupo, reprobados, errores);
}

void crearDatosDeEjemplo(Path carpeta) throws IOException {
    Files.createDirectories(carpeta);
    String encabezado = "matricula,nombre,materia,calificacion";
    Files.write(carpeta.resolve("1A.csv"), List.of(encabezado,
            "A-001,Ana Pérez,Matemáticas,9.5", "A-001,Ana Pérez,Español,9",
            "A-002,Luis Gómez,Matemáticas,5", "A-002,Luis Gómez,Español,6.5"));
    Files.write(carpeta.resolve("2B.csv"), List.of(encabezado,
            "B-001,Sofía Ruiz,Matemáticas,8", "B-001,Sofía Ruiz,Español,nueve",
            "B-002,Beto Díaz,Matemáticas,7", "B-002,Beto Díaz,Español,8",
            "B-003,Caro Méndez,Historia"));
    Files.write(carpeta.resolve("3C.csv"), List.of(encabezado,
            "C-001,Diego Torres,Matemáticas,10", "C-001,Diego Torres,Inglés,9.5",
            "C-002,Elena Cruz,Matemáticas,4", "C-002,Elena Cruz,Inglés,12"));
}

void main() throws Exception {
    System.setProperty("java.util.logging.SimpleFormatter.format", "%1$tT %4$s %5$s%n");
    Config config = Config.cargar(Path.of("importador.properties"));
    if (!Files.exists(config.entrada())) {
        crearDatosDeEjemplo(config.entrada());
    }
    Files.createDirectories(config.salida());

    List<Path> archivos;
    try (Stream<Path> contenido = Files.list(config.entrada())) {
        archivos = contenido.filter(p -> p.toString().endsWith(".csv")).sorted().toList();
    }

    List<Future<Resumen>> tareas = new ArrayList<>();
    try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
        for (Path csv : archivos) {
            tareas.add(ejecutor.submit(() -> procesar(csv, config)));
        }
    }

    IO.println("RESUMEN DE LA IMPORTACIÓN");
    IO.println("Grupo  Alumnos  Promedio  Reprobados  Errores");
    List<ErrorDeLinea> todosLosErrores = new ArrayList<>();
    for (Future<Resumen> tarea : tareas) {
        Resumen r = tarea.get();
        IO.println(String.format(Locale.ROOT, "%-6s %7d %9.2f %11d %8d",
                r.grupo(), r.alumnos(), r.promedio(), r.reprobados(), r.errores().size()));
        todosLosErrores.addAll(r.errores());
    }

    if (!todosLosErrores.isEmpty()) {
        IO.println();
        IO.println("Líneas que no se importaron:");
        todosLosErrores.forEach(e -> IO.println("  " + e.archivo() + ", línea " + e.linea() + ": " + e.motivo()));
    }
    IO.println();
    IO.println("Reportes en la carpeta " + config.salida());
}
```

Ejecútalo en una carpeta vacía:

```consola
$ java Importador.java
```

```salida
RESUMEN DE LA IMPORTACIÓN
Grupo  Alumnos  Promedio  Reprobados  Errores
1A           2      7.50           1        0
2B           2      7.75           0        2
3C           2      6.88           1        1

Líneas que no se importaron:
  2B.csv, línea 3: "nueve" no es un número
  2B.csv, línea 6: se esperaban 4 columnas y hay 3
  3C.csv, línea 5: la calificación 12.0 no está entre 0 y 10

Reportes en la carpeta reportes
```

Y en la carpeta `reportes` quedaron los tres reportes. Por ejemplo, `reportes/3C.txt`:

```texto title="reportes/3C.txt"
GRUPO 3C
C-001 Diego Torres      9.75
C-002 Elena Cruz        4.00  ⚠️ reprobado
```

Además del resumen, en la terminal aparecieron los registros (por la salida de errores). Su orden cambia en cada ejecución, porque los grupos se procesan al mismo tiempo:

```consola
11:51:35 INFO Procesando el grupo 3C
11:51:35 INFO Procesando el grupo 1A
11:51:35 INFO Procesando el grupo 2B
11:51:35 WARNING 3C.csv, línea 5: la calificación 12.0 no está entre 0 y 10
11:51:35 WARNING 2B.csv, línea 3: "nueve" no es un número
11:51:35 WARNING 2B.csv, línea 6: se esperaban 4 columnas y hay 3
```

## Cómo está hecho

### Los datos son *records*

`Calificacion`, `ErrorDeLinea`, `Resumen` y `Config` son *records*: datos inmutables. Eso no es casualidad. Cada hilo crea los suyos y nadie los modifica después, así que pasarlos de un hilo a otro (de la tarea a `main`) es seguro sin `synchronized` ni nada parecido.

### La configuración, en un solo lugar

`Config.cargar` es un método estático dentro del *record*: la forma de **construir** un `Config` a partir del archivo. Lee `importador.properties` si existe (si no, se queda con los valores por defecto) y, para la carpeta de entrada, la variable de entorno `IMPORTADOR_ENTRADA` manda sobre el archivo. El resto del programa recibe un `Config` ya listo y no sabe de dónde salieron los valores.

Prueba a cambiar la mínima sin tocar el código:

```consola
$ echo "minima=8" > importador.properties
$ java Importador.java
```

Ahora el resumen marca más reprobados.

### Una tarea por grupo, sin datos compartidos

```java
try (var ejecutor = Executors.newVirtualThreadPerTaskExecutor()) {
    for (Path csv : archivos) {
        tareas.add(ejecutor.submit(() -> procesar(csv, config)));
    }
}
```

Cada grupo es una tarea independiente: su propio archivo de entrada, su propio reporte, sus propias listas. `procesar` **devuelve** un `Resumen` en lugar de modificar algo compartido, y `main` junta los resultados al final, leyendo los `Future` en orden. Es la solución "no compartir" de la lección de datos compartidos. Por eso los registros salen en desorden, pero el resumen siempre en el mismo orden.

`procesar` lanza `IOException` y aun así se puede usar en `submit`, porque la lambda es un `Callable`, que sí puede lanzar excepciones. Si un archivo no se pudiera leer, `tarea.get()` lanzaría una `ExecutionException` con el error original adentro.

### Validar sin detenerse

La validación es la de la lección de CSV, con un truco para no repetir código: los errores de columnas y de rango se lanzan como `IllegalArgumentException` dentro del `try`, y un solo `catch` los convierte en `ErrorDeLinea`. El `catch` de `NumberFormatException` va **antes** porque es una subclase de `IllegalArgumentException`: si fuera después, nunca se ejecutaría (el compilador ni siquiera lo permitiría).

### Formatos para máquinas y para personas

Los reportes y el resumen usan `String.format(Locale.ROOT, …)` para que el punto decimal sea siempre punto, sin importar la región de la computadora. Los registros llevan la hora gracias al formato que se fija en la primera línea de `main`.

> [!resumen] En resumen
>
> El importador combina todo el módulo: `Path` y `Files` para encontrar y escribir archivos, CSV con validación por línea, configuración con valores por defecto y variables de entorno, registros con niveles, y un `ExecutorService` de hilos virtuales con una tarea por grupo que devuelve un *record* inmutable, sin datos compartidos.

> [!ejercicio] Retos
>
> 1. Agrega a `importador.properties` una opción `errores=errores.csv` y escribe ahí todas las líneas con error (`archivo,linea,motivo`).
> 2. Haz que el reporte de cada grupo muestre también el promedio de cada **materia**.
> 3. Valida que la materia sea una de las cinco de la escuela y que una misma matrícula no tenga dos calificaciones de la misma materia.
> 4. Simula archivos lentos agregando un `Thread.sleep(1000)` al principio de `procesar`, crea diez grupos y comprueba que todo sigue tardando alrededor de un segundo.
> 5. Convierte el importador en un proyecto de Gradle: el *record* `Config` y `procesar` en clases dentro de un paquete, y una prueba de JUnit que procese un CSV de prueba creado en una carpeta temporal (busca la anotación `@TempDir`).

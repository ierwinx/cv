---
titulo: "Importar y exportar CSV"
resumen: "Lee un CSV de calificaciones a una lista de *records*, salta el encabezado, reporta las líneas con errores sin detener el programa, y exporta un CSV de resultados que Excel abre bien, incluso con comas y comillas en los datos."
minutos: 20
orden: 3
---

**CSV** (*comma-separated values*, valores separados por comas) es el formato más común para mover datos entre programas: Excel, Google Sheets, bases de datos y casi cualquier sistema exportan e importan CSV. Una escuela que te pasa sus calificaciones probablemente te mande algo así:

```texto title="calificaciones.csv"
matricula,nombre,materia,calificacion
A-001,Ana Pérez,Matemáticas,9.5
A-002,Luis Gómez,Matemáticas,6
A-001,Ana Pérez,Español,9
```

La primera línea es el **encabezado** con el nombre de cada columna; cada línea siguiente es un registro, con sus valores separados por comas.

## Leer un CSV

La idea: leer las líneas, saltar el encabezado, partir cada línea por las comas y convertir cada valor a su tipo. Cada fila se guarda en un *record*:

```java title="LeerCsv.java"
record Calificacion(String matricula, String nombre, String materia, double valor) {}

void main() throws IOException {
    Path archivo = Path.of("calificaciones.csv");
    Files.write(archivo, List.of(
            "matricula,nombre,materia,calificacion",
            "A-001,Ana Pérez,Matemáticas,9.5",
            "A-002,Luis Gómez,Matemáticas,6",
            "A-001,Ana Pérez,Español,9",
            "A-002,Luis Gómez,Español,7.5"));

    List<Calificacion> calificaciones = new ArrayList<>();
    try (Stream<String> lineas = Files.lines(archivo)) {
        lineas.skip(1).forEach(linea -> {
            String[] campos = linea.split(",");
            calificaciones.add(new Calificacion(campos[0], campos[1], campos[2], Double.parseDouble(campos[3])));
        });
    }

    calificaciones.forEach(IO::println);

    Map<String, Double> promedios = calificaciones.stream()
            .collect(Collectors.groupingBy(Calificacion::nombre, TreeMap::new,
                    Collectors.averagingDouble(Calificacion::valor)));
    IO.println(promedios);
}
```

```salida
Calificacion[matricula=A-001, nombre=Ana Pérez, materia=Matemáticas, valor=9.5]
Calificacion[matricula=A-002, nombre=Luis Gómez, materia=Matemáticas, valor=6.0]
Calificacion[matricula=A-001, nombre=Ana Pérez, materia=Español, valor=9.0]
Calificacion[matricula=A-002, nombre=Luis Gómez, materia=Español, valor=7.5]
{Ana Pérez=9.25, Luis Gómez=6.75}
```

`skip(1)` salta el encabezado y `split(",")` parte la línea en un arreglo. A partir de ahí son los *records* y *streams* de siempre.

## Cuando los datos vienen mal

En la vida real, los CSV llegan con errores: una calificación escrita como `"nueve"`, una línea a la que le falta una columna, líneas vacías al final. Con el código anterior, **un solo error detiene todo** con una excepción. Lo correcto es procesar lo que se pueda y **reportar** lo que no, con su número de línea:

```java title="Importar.java"
record Calificacion(String matricula, String materia, double valor) {}

record ErrorDeLinea(int numero, String motivo) {}

void main() throws IOException {
    Path archivo = Path.of("calificaciones.csv");
    Files.write(archivo, List.of(
            "matricula,materia,calificacion",
            "A-001,Matemáticas,9.5",
            "A-002,Matemáticas,nueve",
            "A-003,Español",
            "",
            "A-004,Historia,11",
            "A-005,Inglés,8"));

    List<Calificacion> buenas = new ArrayList<>();
    List<ErrorDeLinea> errores = new ArrayList<>();

    List<String> lineas = Files.readAllLines(archivo);
    for (int i = 1; i < lineas.size(); i++) {
        int numero = i + 1;
        String linea = lineas.get(i);
        if (linea.isBlank()) {
            continue;
        }
        String[] campos = linea.split(",", -1);
        if (campos.length != 3) {
            errores.add(new ErrorDeLinea(numero, "se esperaban 3 columnas y hay " + campos.length));
            continue;
        }
        try {
            double valor = Double.parseDouble(campos[2].strip());
            if (valor < 0 || valor > 10) {
                errores.add(new ErrorDeLinea(numero, "la calificación " + valor + " no está entre 0 y 10"));
                continue;
            }
            buenas.add(new Calificacion(campos[0].strip(), campos[1].strip(), valor));
        } catch (NumberFormatException e) {
            errores.add(new ErrorDeLinea(numero, "\"" + campos[2] + "\" no es un número"));
        }
    }

    IO.println("Importadas: " + buenas.size());
    buenas.forEach(c -> IO.println("  " + c));
    IO.println("Con errores: " + errores.size());
    errores.forEach(e -> IO.println("  línea " + e.numero() + ": " + e.motivo()));
}
```

```salida
Importadas: 2
  Calificacion[matricula=A-001, materia=Matemáticas, valor=9.5]
  Calificacion[matricula=A-005, materia=Inglés, valor=8.0]
Con errores: 3
  línea 3: "nueve" no es un número
  línea 4: se esperaban 3 columnas y hay 2
  línea 6: la calificación 11.0 no está entre 0 y 10
```

Detalles importantes:

- Se usa un `for` con índice en lugar de `skip(1)` porque hace falta el **número de línea** para el reporte. La línea `i` de la lista es la línea `i + 1` del archivo (las listas empiezan en 0 y los editores cuentan desde 1).
- `split(",", -1)`: el `-1` hace que `split` conserve los campos vacíos del final. Sin él, `"A-003,Español,"` daría 2 campos en lugar de 3 (el último, vacío, se perdería) y el mensaje de error sería engañoso.
- `strip()` quita espacios que a veces quedan alrededor de las comas.
- Los errores se guardan como datos (`ErrorDeLinea`) en lugar de imprimirse en el momento. Así puedes mostrarlos juntos, guardarlos en un archivo o, en una aplicación web, mostrarlos en una tabla.

> [!consejo] Valida como lo harías con un formulario
>
> Un archivo que alguien te manda es **entrada de usuario**, igual que lo que se teclea. Nunca supongas que viene bien: revisa columnas, tipos y rangos, y explica cada error con la línea y el motivo, para que la persona pueda corregirlo.

## Exportar un CSV

Escribir es más sencillo, con un detalle: si un valor contiene una **coma**, una **comilla** o un **salto de línea**, hay que encerrarlo entre comillas dobles, y duplicar las comillas que tenga adentro. Si no, la coma partiría el valor en dos columnas:

```java title="Exportar.java"
String campo(String valor) {
    if (valor.contains(",") || valor.contains("\"") || valor.contains("\n")) {
        return "\"" + valor.replace("\"", "\"\"") + "\"";
    }
    return valor;
}

void main() throws IOException {
    record Fila(String matricula, String nombre, double promedio, String observaciones) {}

    List<Fila> filas = List.of(
            new Fila("A-001", "Ana Pérez", 9.4, "Excelente"),
            new Fila("A-002", "Gómez, Luis", 6.6, "Debe mejorar en Ciencias"),
            new Fila("A-003", "Sofía Ruiz", 9.0, "Dice que \"le encanta\" Historia"));

    Path salida = Path.of("promedios.csv");
    try (BufferedWriter escritor = Files.newBufferedWriter(salida)) {
        escritor.write("matricula,nombre,promedio,observaciones");
        escritor.newLine();
        for (Fila f : filas) {
            escritor.write(String.join(",",
                    campo(f.matricula()), campo(f.nombre()),
                    String.format(Locale.ROOT, "%.2f", f.promedio()), campo(f.observaciones())));
            escritor.newLine();
        }
    }

    IO.print(Files.readString(salida));
}
```

```salida
matricula,nombre,promedio,observaciones
A-001,Ana Pérez,9.40,Excelente
A-002,"Gómez, Luis",6.60,Debe mejorar en Ciencias
A-003,Sofía Ruiz,9.00,"Dice que ""le encanta"" Historia"
```

`"Gómez, Luis"` va entre comillas por su coma, y en `"Dice que ""le encanta"" Historia"` las comillas internas se duplicaron. Así lo exige el formato CSV (está descrito en el estándar RFC 4180), y así lo entienden Excel y Google Sheets.

> [!aviso] El punto decimal y Excel
>
> `"%.2f".formatted(9.4)` usa el formato de la región de tu computadora: en México escribe `9.40`, pero en España, `9,40`, ¡y esa coma partiría la columna! Por eso el ejemplo usa `String.format(Locale.ROOT, "%.2f", …)`, que siempre escribe punto. Usa `Locale.ROOT` en todo archivo que vayan a leer otros programas. Y si Excel abre el CSV con todo en una sola columna, es porque espera `;` como separador según la región; Google Sheets o "Datos › Desde texto/CSV" en Excel te dejan elegirlo.

## ¿Y una biblioteca?

Leer con `split(",")` funciona con CSV sencillos, pero **no entiende las comillas**: la línea que acabas de exportar, `A-002,"Gómez, Luis",6.60,…`, se partiría mal. Para CSV que vienen de fuera, con comillas y saltos de línea dentro de los valores, usa una biblioteca que implemente el formato completo, como **Apache Commons CSV** (`org.apache.commons:commons-csv`) o el módulo CSV de **Jackson**. Ya sabes agregarlas con Gradle.

> [!resumen] En resumen
>
> Un CSV es texto: se lee con `Files.lines` o `readAllLines`, se salta el encabezado y cada línea se parte con `split(",", -1)` y se convierte a un *record*. Los errores se reportan con número de línea y motivo, sin detener la importación. Al exportar, los valores con comas, comillas o saltos de línea van entre comillas dobles, con las comillas internas duplicadas. Para CSV complejos, una biblioteca como Commons CSV.

> [!ejercicio] Practica
>
> 1. Exporta a `reporte.csv` los alumnos del proyecto del grupo con su matrícula, nombre y promedio, y ábrelo en Excel o Google Sheets.
> 2. Agrega a `Importar.java` una validación: la materia debe ser una de las cinco de la escuela. Reporta "materia desconocida: …".
> 3. Guarda los errores de la importación en `errores.csv`, con columnas `linea,motivo`.
> 4. Escribe una función `List<String> partir(String linea)` que sí respete las comillas al leer (recorre la línea carácter por carácter y lleva la cuenta de si estás dentro de comillas). Pruébala con las líneas que exportaste.

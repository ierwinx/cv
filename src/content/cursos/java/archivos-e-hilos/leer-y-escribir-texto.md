---
titulo: "Leer y escribir archivos de texto"
resumen: "Escribe y lee archivos completos con `Files.writeString`, `readString` y `readAllLines`; agrega al final con `APPEND`; procesa archivos grandes línea por línea con `Files.lines` y `BufferedReader`/`BufferedWriter`, y cierra todo con `try`-con-recursos."
minutos: 18
orden: 2
---

Leer y escribir texto es la forma más simple de que un programa **recuerde** cosas entre una ejecución y otra. Java ofrece dos estilos: métodos de una línea para archivos pequeños, y lectores y escritores para archivos grandes.

## Archivos completos en una línea

```java title="Completo.java"
void main() throws IOException {
    Path archivo = Path.of("saludo.txt");

    Files.writeString(archivo, "Hola, grupo 3.º B\nBienvenidos al ciclo 2026–2027\n");

    String todo = Files.readString(archivo);
    IO.print(todo);

    List<String> lineas = Files.readAllLines(archivo);
    IO.println("Líneas: " + lineas.size());
    IO.println("Primera: " + lineas.getFirst());
}
```

```salida
Hola, grupo 3.º B
Bienvenidos al ciclo 2026–2027
Líneas: 2
Primera: Hola, grupo 3.º B
```

- `Files.writeString(ruta, texto)` crea el archivo (o lo **reemplaza** si existía) con ese texto.
- `Files.readString(ruta)` lo lee completo en un `String`.
- `Files.readAllLines(ruta)` lo lee como una `List<String>`, una por línea, sin los saltos de línea.

Para escribir una lista de líneas, `Files.write(ruta, lista)` agrega un salto después de cada una.

> [!nota] UTF-8 siempre
>
> Estos métodos usan **UTF-8**, la codificación que entiende cualquier sistema moderno y que guarda bien los acentos, la ñ y los emojis. Desde Java 18, UTF-8 es también la codificación por defecto de todo Java. Si algún día te toca leer un archivo viejo de Windows con acentos rotos (`PÃ©rez`), probablemente está en otra codificación: `Files.readString(ruta, Charset.forName("windows-1252"))` lo lee bien.

## Agregar al final

Por defecto, escribir **reemplaza** el contenido. Para agregar al final (por ejemplo, en una bitácora), se pasan opciones:

```java title="Agregar.java"
void main() throws IOException {
    Path bitacora = Path.of("bitacora.txt");
    Files.deleteIfExists(bitacora);

    for (String accion : List.of("Se inscribió a Ana", "Se registró una calificación", "Se generó la boleta")) {
        Files.writeString(bitacora, accion + "\n", StandardOpenOption.CREATE, StandardOpenOption.APPEND);
    }

    IO.print(Files.readString(bitacora));
}
```

```salida
Se inscribió a Ana
Se registró una calificación
Se generó la boleta
```

- `CREATE` crea el archivo si no existe.
- `APPEND` escribe al final en lugar de reemplazar.

Otras opciones útiles: `CREATE_NEW` (falla si el archivo ya existe, para no pisar nada por accidente) y `TRUNCATE_EXISTING` (vacía el archivo antes de escribir; es lo que se hace por defecto).

## Archivos grandes: línea por línea

`readString` y `readAllLines` cargan **todo** el archivo en memoria. Con un archivo de 2 GB, el programa se quedaría sin memoria. Para archivos grandes, se procesan **línea por línea** con `Files.lines`, que da un *stream* perezoso: lee una línea, la procesa y la suelta.

```java title="PorLineas.java"
void main() throws IOException {
    Path archivo = Path.of("calificaciones.txt");
    Files.write(archivo, List.of("Ana 9.5", "Luis 6.0", "Sofía 8.5", "", "Beto 5.0", "Caro 10"));

    try (Stream<String> lineas = Files.lines(archivo)) {
        double promedio = lineas
                .filter(l -> !l.isBlank())
                .mapToDouble(l -> Double.parseDouble(l.split(" ")[1]))
                .average()
                .orElse(0);
        IO.println("Promedio: %.2f".formatted(promedio));
    }
}
```

```salida
Promedio: 7.80
```

Es igual que los *streams* del módulo de colecciones, pero las líneas salen del disco a medida que se necesitan. Y como `Files.lines` mantiene el archivo abierto, va dentro de un `try`-con-recursos.

## `try`-con-recursos

Un archivo abierto es un **recurso** del sistema operativo, y los recursos son limitados: si un programa abre archivos sin cerrarlos, tarde o temprano el sistema se niega a abrir más. La forma segura de usarlos es `try`-con-recursos:

```java
try (Stream<String> lineas = Files.lines(archivo)) {
    // usar lineas
}   // ← aquí se cierra, pase lo que pase
```

Todo lo que declares entre los paréntesis del `try` se **cierra automáticamente** al salir del bloque, termine bien, con `return` o con una excepción. Funciona con cualquier clase que implemente la interfaz `AutoCloseable`: archivos, conexiones a bases de datos, conexiones de red. Lo usarás muchísimo en el módulo de bases de datos.

Puedes abrir varios recursos en el mismo `try`, separados por `;`. Se cierran en orden inverso al que se abrieron.

## Lectores y escritores

Para tener control total (escribir poco a poco, leer con lógica propia), están `BufferedWriter` y `BufferedReader`. Guardan los datos en un **búfer** en memoria y van al disco en bloques, lo que los hace rápidos:

```java title="Buffer.java"
void main() throws IOException {
    Path reporte = Path.of("reporte.txt");
    String[] nombres = {"Ana Pérez", "Luis Gómez", "Sofía Ruiz"};
    double[] promedios = {9.4, 6.6, 9.0};

    try (BufferedWriter escritor = Files.newBufferedWriter(reporte)) {
        escritor.write("REPORTE DEL GRUPO");
        escritor.newLine();
        for (int i = 0; i < nombres.length; i++) {
            escritor.write("%-12s %5.2f".formatted(nombres[i], promedios[i]));
            escritor.newLine();
        }
    }

    try (BufferedReader lector = Files.newBufferedReader(reporte)) {
        String linea;
        int numero = 0;
        while ((linea = lector.readLine()) != null) {
            numero++;
            IO.println(numero + ": " + linea);
        }
    }
}
```

```salida
1: REPORTE DEL GRUPO
2: Ana Pérez     9.40
3: Luis Gómez    6.60
4: Sofía Ruiz    9.00
```

- `Files.newBufferedWriter(ruta)` abre el archivo para escribir (reemplazándolo); acepta las mismas opciones (`APPEND`…) que `writeString`.
- `write` escribe texto y `newLine` el salto de línea del sistema.
- `Files.newBufferedReader(ruta)` abre para leer. `readLine()` devuelve la siguiente línea, o `null` cuando se acaba el archivo.
- El `while ((linea = lector.readLine()) != null)` asigna y compara en una sola expresión. Es una forma clásica que verás en mucho código.

> [!error] Si no cierras el escritor, el archivo puede quedar vacío
>
> El escritor guarda lo escrito en su búfer y lo manda al disco cuando se llena **o cuando se cierra**. Si olvidas cerrarlo (y no usas `try`-con-recursos), las últimas líneas, o todas, pueden no llegar nunca al archivo. Por eso: siempre `try (…)`.

## Cuándo usar cada uno

| Necesitas… | Usa |
| --- | --- |
| Leer o escribir un archivo pequeño de una vez | `Files.readString`, `readAllLines`, `writeString`, `write` |
| Procesar un archivo grande | `Files.lines` dentro de `try` |
| Escribir poco a poco, o con lógica compleja | `Files.newBufferedWriter` dentro de `try` |
| Leer con lógica propia línea por línea | `Files.newBufferedReader` dentro de `try` |

> [!resumen] En resumen
>
> Para archivos pequeños: `Files.writeString`, `readString`, `readAllLines` y `write`, con `StandardOpenOption.APPEND` para agregar al final. Para archivos grandes: `Files.lines` (un *stream* perezoso) o `BufferedReader`/`BufferedWriter`. Todo lo que abre un archivo va en un `try`-con-recursos, que lo cierra solo. Java usa UTF-8 por defecto.

> [!ejercicio] Practica
>
> 1. Haz un programa que pida nombres por teclado (hasta que escribas una línea vacía) y los agregue al final de `alumnos.txt`. Ejecútalo dos veces y comprueba que se conservan los de la primera vez.
> 2. Escribe un programa que lea `alumnos.txt` y escriba `alumnos-ordenados.txt` con los nombres en orden alfabético y sin repetidos.
> 3. Con `Files.lines`, cuenta cuántas líneas, palabras y caracteres tiene un archivo de texto (como el comando `wc`).
> 4. ¿Qué pasa si intentas `Files.readString` de un archivo que no existe? Atrapa la excepción y muestra "No encontré el archivo …".

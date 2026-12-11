---
titulo: "Rutas y archivos con Path y Files"
resumen: "Representa rutas con `Path` (relativas, absolutas, `resolve`, `getFileName`), y crea, revisa, lista, copia, mueve y borra archivos y carpetas con los métodos estáticos de `Files`."
minutos: 16
orden: 1
---

Java tiene dos piezas para trabajar con archivos, las dos en el paquete `java.nio.file`:

- **`Path`**: una **ruta**, como `datos/alumnos.csv`. Solo es una dirección: puede apuntar a algo que todavía no existe.
- **`Files`**: una clase llena de métodos estáticos que **hacen** cosas con esas rutas: crear, leer, escribir, copiar, borrar…

> [!nota] ¿Y `java.io.File`?
>
> En código viejo verás `new File("datos.txt")`. Es la forma original de Java 1.0 y sigue funcionando, pero `Path` y `Files` (desde Java 7) dan mejores mensajes de error y hacen más cosas. En código nuevo, usa siempre `Path` y `Files`. Si una biblioteca te pide un `File`, `ruta.toFile()` lo convierte.

## Crear rutas

```java title="Rutas.java"
void main() {
    Path archivo = Path.of("datos", "grupos", "3B.csv");
    IO.println(archivo);
    IO.println("Nombre: " + archivo.getFileName());
    IO.println("Carpeta: " + archivo.getParent());
    IO.println("¿Absoluta? " + archivo.isAbsolute());

    Path carpeta = Path.of("datos");
    Path otro = carpeta.resolve("alumnos.csv");
    IO.println(otro);

    Path respaldo = otro.resolveSibling("alumnos-respaldo.csv");
    IO.println(respaldo);

    IO.println(Path.of("datos/./grupos/../alumnos.csv").normalize());
    IO.println(archivo.toString().endsWith(".csv"));
}
```

```salida
datos/grupos/3B.csv
Nombre: 3B.csv
Carpeta: datos/grupos
¿Absoluta? false
datos/alumnos.csv
datos/alumnos-respaldo.csv
datos/alumnos.csv
true
```

- `Path.of(...)` arma una ruta con sus partes. Usa el separador del sistema (`/` en macOS y Linux, `\` en Windows), así que el mismo código funciona en los tres. También acepta la ruta escrita en un solo texto: `Path.of("datos/grupos/3B.csv")`.
- `getFileName()` da la última parte, y `getParent()`, la carpeta que la contiene.
- `resolve` **agrega** una parte al final: de la carpeta `datos` al archivo `datos/alumnos.csv`. `resolveSibling` cambia la última parte por otra.
- `normalize()` limpia los `.` (esta carpeta) y `..` (la de arriba).

### Relativas y absolutas

Una ruta **relativa** (`datos/alumnos.csv`) se cuenta desde la **carpeta de trabajo**: aquella desde donde ejecutaste `java`. Una **absoluta** empieza en la raíz del disco (`/Users/ana/…` o `C:\Users\ana\…`). `toAbsolutePath()` convierte una en la otra:

```java title="Absoluta.java"
void main() {
    Path relativa = Path.of("datos", "alumnos.csv");
    Path absoluta = relativa.toAbsolutePath();
    IO.println(absoluta.isAbsolute());
    IO.println(absoluta.endsWith(relativa));
}
```

```salida
true
true
```

> [!aviso] La carpeta de trabajo cambia
>
> Con `java Archivo.java`, la carpeta de trabajo es donde estás en la terminal. Con `./gradlew run`, es la carpeta del subproyecto (`app`). En un servidor, depende de cómo se arranque. Por eso los programas serios no dependen de rutas relativas sueltas: reciben la ruta de su carpeta de datos por configuración, como verás en la lección de configuración.

## Revisar y crear

```java title="Carpetas.java"
void main() throws IOException {
    Path carpeta = Path.of("datos", "grupos");
    IO.println("¿Existe? " + Files.exists(carpeta));

    Files.createDirectories(carpeta);
    IO.println("¿Existe? " + Files.exists(carpeta));
    IO.println("¿Es carpeta? " + Files.isDirectory(carpeta));

    Path archivo = carpeta.resolve("3B.csv");
    Files.writeString(archivo, "A-001,Ana Pérez\n");
    IO.println("¿Es archivo? " + Files.isRegularFile(archivo));
    IO.println("Tamaño: " + Files.size(archivo) + " bytes");

    Files.createDirectories(carpeta);
    IO.println("createDirectories no falla si ya existe");
}
```

```salida
¿Existe? false
¿Existe? true
¿Es carpeta? true
¿Es archivo? true
Tamaño: 17 bytes
createDirectories no falla si ya existe
```

- `Files.exists`, `isDirectory` e `isRegularFile` revisan qué hay en una ruta.
- `Files.createDirectories` crea la carpeta **y todas las que falten** en el camino (como `mkdir -p`). Si ya existe, no hace nada. Su hermano `createDirectory` crea solo una y falla si ya existe o si falta la de arriba.
- `Files.writeString` escribe un texto en un archivo (lo verás a fondo en la siguiente lección).
- `Files.size` da el tamaño en bytes. Observa que `"A-001,Ana Pérez\n"` tiene 16 caracteres pero ocupa 17 bytes: la `é` ocupa dos en UTF-8.

### `throws IOException`

Casi todos los métodos de `Files` pueden fallar por razones fuera de tu control: el disco está lleno, no tienes permiso, otro programa borró el archivo. Por eso lanzan **`IOException`**, una excepción *verificada* (*checked*): el compilador te obliga a atenderla, con `try`/`catch` o declarándola con `throws` en el método. Si no lo haces:

```java title="SinThrows.java" falla
void main() {
    Files.createDirectories(Path.of("datos"));
}
```

```consola
$ java SinThrows.java
SinThrows.java:2: error: unreported exception IOException; must be caught or declared to be thrown
    Files.createDirectories(Path.of("datos"));
                           ^
```

En estos ejemplos cortos, `void main() throws IOException` basta: si algo falla, el programa se detiene con la traza del error. En un programa real atrapas la excepción donde puedas hacer algo útil (avisar al usuario, reintentar).

## Listar una carpeta

```java title="Listar.java"
void main() throws IOException {
    Path carpeta = Path.of("escuela");
    Files.createDirectories(carpeta.resolve("grupos"));
    for (String nombre : List.of("1A.csv", "2B.csv", "notas.txt")) {
        Files.writeString(carpeta.resolve(nombre), "");
    }
    Files.writeString(carpeta.resolve("grupos").resolve("3C.csv"), "");

    IO.println("Directo en la carpeta:");
    try (Stream<Path> contenido = Files.list(carpeta)) {
        contenido.map(p -> p.getFileName().toString()).sorted().forEach(n -> IO.println("  " + n));
    }

    IO.println("Todos los CSV, en subcarpetas también:");
    try (Stream<Path> todo = Files.walk(carpeta)) {
        todo.filter(p -> p.toString().endsWith(".csv"))
            .map(p -> carpeta.relativize(p).toString())
            .sorted()
            .forEach(n -> IO.println("  " + n));
    }
}
```

```salida
Directo en la carpeta:
  1A.csv
  2B.csv
  grupos
  notas.txt
Todos los CSV, en subcarpetas también:
  1A.csv
  2B.csv
  grupos/3C.csv
```

- `Files.list` da un *stream* con lo que hay **directamente** en la carpeta.
- `Files.walk` recorre la carpeta **y todas sus subcarpetas**.
- `relativize` calcula la ruta de un archivo **desde** otra carpeta: de `escuela/grupos/3C.csv`, vista desde `escuela`, queda `grupos/3C.csv`.
- El orden en que el sistema devuelve los archivos no está garantizado; por eso se ordenan con `sorted()`.

> [!aviso] Cierra los *streams* de archivos
>
> `Files.list` y `Files.walk` mantienen abierta la carpeta mientras los recorres. Por eso van dentro de `try (…) { }`: al salir del bloque, se cierran solos aunque haya un error. Es la construcción `try`-con-recursos, que verás a fondo en la siguiente lección.

## Copiar, mover y borrar

```java title="Copiar.java"
void main() throws IOException {
    Path original = Path.of("calificaciones.csv");
    Files.writeString(original, "A-001,9.5\n");

    Path copia = Path.of("calificaciones-copia.csv");
    Files.copy(original, copia);
    IO.println("Copiado: " + Files.exists(copia));

    try {
        Files.copy(original, copia);
    } catch (FileAlreadyExistsException e) {
        IO.println("Ya existe: " + e.getFile());
    }
    Files.copy(original, copia, StandardCopyOption.REPLACE_EXISTING);
    IO.println("Reemplazado");

    Files.createDirectories(Path.of("respaldo"));
    Path movido = Files.move(copia, Path.of("respaldo", "calificaciones.csv"));
    IO.println("Movido a " + movido);

    Files.delete(movido);
    IO.println("Borrado: " + !Files.exists(movido));
    IO.println("¿Había algo que borrar? " + Files.deleteIfExists(movido));

    try {
        Files.delete(Path.of("no-existe.txt"));
    } catch (NoSuchFileException e) {
        IO.println("No existe: " + e.getFile());
    }
}
```

```salida
Copiado: true
Ya existe: calificaciones-copia.csv
Reemplazado
Movido a respaldo/calificaciones.csv
Borrado: true
¿Había algo que borrar? false
No existe: no-existe.txt
```

- `Files.copy(origen, destino)` copia; si el destino ya existe, lanza `FileAlreadyExistsException`, a menos que pases `StandardCopyOption.REPLACE_EXISTING`.
- `Files.move` mueve (o renombra, si es en la misma carpeta) y devuelve la ruta nueva.
- `Files.delete` borra y lanza `NoSuchFileException` si no existe; `deleteIfExists` no lanza nada y te dice si borró algo.
- `FileAlreadyExistsException` y `NoSuchFileException` son subclases de `IOException`: las puedes atrapar por separado para dar un mensaje claro.

> [!error] Borrar es para siempre
>
> `Files.delete` no manda nada a la papelera. Y `Files.delete` sobre una carpeta solo funciona si está **vacía** (si no, lanza `DirectoryNotEmptyException`). Para borrar una carpeta completa hay que recorrerla con `walk` y borrar de adentro hacia afuera; hazlo solo cuando estés seguro de la ruta.

## Información de un archivo

```java title="Info.java"
void main() throws IOException {
    Path archivo = Path.of("reporte.txt");
    Files.writeString(archivo, "Reporte del grupo\n");

    IO.println("Tamaño: " + Files.size(archivo));
    IO.println("¿Se puede leer? " + Files.isReadable(archivo));
    IO.println("¿Oculto? " + Files.isHidden(archivo));

    FileTime modificado = Files.getLastModifiedTime(archivo);
    LocalDate dia = LocalDate.ofInstant(modificado.toInstant(), ZoneId.systemDefault());
    IO.println("¿Modificado hoy? " + dia.equals(LocalDate.now()));
}
```

```salida
Tamaño: 18
¿Se puede leer? true
¿Oculto? false
¿Modificado hoy? true
```

`getLastModifiedTime` da un `FileTime`, que con `toInstant()` se convierte en un `Instant` de `java.time`, como los que viste en la [lección de fechas](/cursos/java/colecciones/fechas-y-horas.html). (`FileTime` está en `java.nio.file.attribute`, también dentro de `java.base`.)

> [!resumen] En resumen
>
> `Path.of(...)` arma rutas (`resolve`, `getFileName`, `getParent`, `normalize`, `toAbsolutePath`), relativas a la carpeta de trabajo si no empiezan en la raíz. `Files` hace el trabajo: `exists`, `createDirectories`, `list`, `walk`, `copy`, `move`, `delete`, `size`. Casi todo lanza `IOException`, que hay que atrapar o declarar con `throws`. Los *streams* de `list` y `walk` se usan dentro de `try (…)`.

> [!ejercicio] Practica
>
> 1. Escribe un programa que cree la carpeta `datos/2026/grupos` y muestre cuántas carpetas tuvo que crear (pista: revisa con `exists` cada nivel antes de crearla).
> 2. Lista todos los archivos `.java` de la carpeta donde guardas los ejercicios del curso, con su tamaño, ordenados del más grande al más chico.
> 3. Haz un programa que copie `calificaciones.csv` a `respaldos/calificaciones-AAAA-MM-DD.csv` con la fecha de hoy.
> 4. ¿Qué pasa si llamas a `Files.size` con una ruta que no existe? Pruébalo y atrapa la excepción con un mensaje en español.

---
titulo: "Importar alumnos desde un CSV"
resumen: "Dar de alta a todo un grupo con un archivo: leer CSV con Apache Commons CSV (encabezado, comillas, BOM de Excel), validar cada fila con el mismo `Validator` de `@Valid`, matrículas repetidas en el archivo y en la base, todo o nada con `@Transactional`, los errores de cada fila en el Problem Details y una simulación con `?simular=true`."
minutos: 35
orden: 2
---

Al empezar el ciclo, la dirección recibe la lista de alumnos nuevos en una hoja de cálculo. Darlos de alta uno por uno con `POST /api/alumnos` es lento; mejor un solo archivo **CSV** (valores separados por comas), que cualquier hoja de cálculo sabe guardar:

```texto title="pruebas/alumnos-nuevos.csv" en="escuela-api@l12"
matricula,nombre,apellidos,fechaNacimiento,grado,grupo
A-101,Pablo,Ortiz Vega,2019-05-02,2,B
A-102,Rosa,"Ruiz, de la Peña",2018-09-14,3,A
A-103,Tomás,Ávila Núñez,2020-02-29,1,C
```

La primera línea es el **encabezado**, con los nombres de las columnas, los mismos campos de `AlumnoPeticion`. Fíjate en `"Ruiz, de la Peña"`: un valor con comas va entre comillas, para que la coma no parta la columna.

## Decidir antes de programar

Un archivo de 40 alumnos con un error en el renglón 23. ¿Qué debe pasar?

- **Guardar los que están bien y avisar de los demás.** Parece cómodo, pero deja el trabajo a medias: hay que corregir el archivo, quitarle los que ya entraron y volver a subirlo.
- **Todo o nada.** Si una sola fila tiene errores, no se guarda **ninguna**, y la respuesta dice qué está mal en **cada** fila. Se corrige el archivo completo y se vuelve a subir tal cual.

La API hará lo segundo. Y como subir un archivo solo para ver si tiene errores también es útil, tendrá una **simulación**: `?simular=true` revisa todo y responde, pero no guarda nada.

| Respuesta | Cuándo |
| --- | --- |
| `201 Created` con `{"alumnos": 3}` | Se importaron |
| `200 OK` con `"simulacion": true` | El archivo está bien; no se guardó nada |
| `400 Bad Request` con `"filas": […]` | El archivo tiene errores; no se guardó nada |

## La biblioteca

Leer un CSV parece fácil (`linea.split(",")`) hasta que llegan las comillas, las comas dentro de un valor, los saltos de línea de Windows y el BOM de Excel. **Apache Commons CSV** ya resuelve todo eso:

```kotlin title="build.gradle.kts" en="escuela-api@l12" fragmento
// Leer archivos CSV, y quitarles el BOM que les pone Excel
implementation("org.apache.commons:commons-csv:1.14.1")
implementation("commons-io:commons-io:2.22.0")
```

`commons-io` la usa Commons CSV por dentro, y aquí se pide directamente para su `BOMInputStream` (abajo).

## Los errores de cada fila

```java title="src/main/java/com/tunombre/escuelaapi/importacion/ErrorDeFila.java" en="escuela-api@l12"
package com.tunombre.escuelaapi.importacion;

import java.util.Map;

/** Lo que está mal en una fila del archivo: la línea (la 1 es el encabezado) y el mensaje de cada campo. */
public record ErrorDeFila(long fila, Map<String, String> errores) {}
```

```java title="src/main/java/com/tunombre/escuelaapi/importacion/ImportacionInvalidaException.java" en="escuela-api@l12" fragmento
/** El archivo tiene errores: no se importó nada. El Problem Details lleva la lista de filas con errores. */
public class ImportacionInvalidaException extends ErrorResponseException {

    public ImportacionInvalidaException(String detalle, List<ErrorDeFila> filas) {
        super(HttpStatus.BAD_REQUEST, problema(detalle, filas), null);
    }

    private static ProblemDetail problema(String detalle, List<ErrorDeFila> filas) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detalle);
        problema.setTitle("Archivo con errores");
        if (!filas.isEmpty()) {
            problema.setProperty("filas", filas);
        }
        return problema;
    }
}
```

Es un Problem Details como los demás, con una propiedad más, `filas`, que Jackson convierte en una lista de JSON. Los errores generales (faltan columnas, el archivo es demasiado largo) no llevan `filas`.

## Revisar el archivo

```java title="src/main/java/com/tunombre/escuelaapi/importacion/ImportacionServicio.java" en="escuela-api@l12"
package com.tunombre.escuelaapi.importacion;

import com.tunombre.escuelaapi.api.AlumnoPeticion;
import com.tunombre.escuelaapi.repositorio.AlumnoRepositorio;
import com.tunombre.escuelaapi.servicio.AlumnoServicio;
import jakarta.validation.ConstraintViolation;
import jakarta.validation.Validator;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.apache.commons.io.input.BOMInputStream;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Da de alta a muchos alumnos desde un CSV. Todo o nada: si una sola fila tiene errores, no se guarda
 * ninguna, y la respuesta dice qué está mal en cada fila, para corregir el archivo y volver a mandarlo.
 */
@Service
public class ImportacionServicio {

    public static final List<String> COLUMNAS =
            List.of("matricula", "nombre", "apellidos", "fechaNacimiento", "grado", "grupo");
    public static final int MAXIMO_DE_FILAS = 1000;

    private static final CSVFormat FORMATO = CSVFormat.DEFAULT.builder()
            .setHeader()                // la primera línea tiene los nombres de las columnas
            .setSkipHeaderRecord(true)
            .setTrim(true)              // sin espacios al principio ni al final de cada valor
            .setIgnoreEmptyLines(true)
            .get();

    private final AlumnoServicio alumnos;
    private final AlumnoRepositorio repositorio;
    private final Validator validador;

    public ImportacionServicio(AlumnoServicio alumnos, AlumnoRepositorio repositorio, Validator validador) {
        this.alumnos = alumnos;
        this.repositorio = repositorio;
        this.validador = validador;
    }

    /** Cuántos alumnos hay en el archivo. Con simular, revisa todo pero no guarda nada. */
    @Transactional
    public int importar(InputStream archivo, boolean simular) {
        List<AlumnoPeticion> validos = revisar(archivo);
        if (!simular) {
            validos.forEach(alumnos::agregar);
        }
        return validos.size();
    }

    private List<AlumnoPeticion> revisar(InputStream archivo) {
        try (Reader lector = new InputStreamReader(sinBom(archivo), StandardCharsets.UTF_8);
             CSVParser csv = CSVParser.parse(lector, FORMATO)) {
            List<String> faltan = COLUMNAS.stream().filter(c -> !csv.getHeaderNames().contains(c)).toList();
            if (!faltan.isEmpty()) {
                throw new ImportacionInvalidaException("Faltan las columnas " + String.join(", ", faltan), List.of());
            }
            List<AlumnoPeticion> validos = new ArrayList<>();
            List<ErrorDeFila> errores = new ArrayList<>();
            Set<String> matriculas = new HashSet<>();
            for (CSVRecord registro : csv) {
                if (registro.getRecordNumber() > MAXIMO_DE_FILAS) {
                    throw new ImportacionInvalidaException("El archivo tiene más de " + MAXIMO_DE_FILAS + " filas", List.of());
                }
                Map<String, String> erroresDeLaFila = new TreeMap<>();
                AlumnoPeticion alumno = leer(registro, erroresDeLaFila);
                if (alumno != null) {
                    for (ConstraintViolation<AlumnoPeticion> v : validador.validate(alumno)) {
                        erroresDeLaFila.putIfAbsent(v.getPropertyPath().toString(), v.getMessage());
                    }
                    if (!erroresDeLaFila.containsKey("matricula")) {
                        if (!matriculas.add(alumno.matricula())) {
                            erroresDeLaFila.put("matricula", "está repetida en el archivo");
                        } else if (repositorio.existsByMatricula(alumno.matricula())) {
                            erroresDeLaFila.put("matricula", "ya existe un alumno con esta matrícula");
                        }
                    }
                }
                if (erroresDeLaFila.isEmpty()) {
                    validos.add(alumno);
                } else {
                    // getRecordNumber() empieza en 1 con la primera fila de datos; en el archivo es la línea 2
                    errores.add(new ErrorDeFila(registro.getRecordNumber() + 1, erroresDeLaFila));
                }
            }
            if (!errores.isEmpty()) {
                throw new ImportacionInvalidaException("No se importó nada: " + errores.size()
                        + (errores.size() == 1 ? " fila tiene errores" : " filas tienen errores"), errores);
            }
            return validos;
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo leer el archivo", e);
        }
    }

    /**
     * Excel guarda los CSV en UTF-8 con tres bytes invisibles al principio (EF BB BF, el BOM). Sin quitarlos,
     * la primera columna se llamaría "\uFEFFmatricula" y parecería que falta.
     */
    private static InputStream sinBom(InputStream archivo) throws IOException {
        return BOMInputStream.builder().setInputStream(archivo).get();
    }

    /** Convierte la fila en un AlumnoPeticion; los textos que no se pueden convertir van a los errores. */
    private static AlumnoPeticion leer(CSVRecord registro, Map<String, String> errores) {
        if (!registro.isConsistent()) {
            errores.put("fila", "tiene " + registro.size() + " columnas y deben ser " + COLUMNAS.size());
            return null;
        }
        LocalDate fecha = null;
        try {
            fecha = LocalDate.parse(registro.get("fechaNacimiento"));
        } catch (DateTimeParseException e) {
            errores.put("fechaNacimiento", "debe tener la forma AAAA-MM-DD");
        }
        Integer grado = null;
        try {
            grado = Integer.valueOf(registro.get("grado"));
        } catch (NumberFormatException e) {
            errores.put("grado", "debe ser un número");
        }
        return new AlumnoPeticion(registro.get("matricula"), registro.get("nombre"), registro.get("apellidos"),
                fecha, grado, registro.get("grupo"));
    }
}
```

Por partes:

- **`CSVFormat`**: `setHeader()` sin nombres significa "la primera línea los trae"; `setSkipHeaderRecord(true)`, que no es un alumno. `setTrim(true)` quita los espacios de cada valor, y `setIgnoreEmptyLines(true)`, las líneas vacías del final. `get()` arma el formato (es el *builder* de Commons CSV).
- **Las columnas**: si falta alguna, el archivo no sirve, y se dice cuáles faltan.
- **`registro.get("nombre")`** lee por el **nombre** de la columna, no por su posición: el archivo puede traer las columnas en otro orden, o columnas de más.
- **`leer`** convierte los textos a `LocalDate` e `Integer`. Si no se puede, el error va al mapa de esa fila y el campo queda `null` (que la validación también señalará, pero `putIfAbsent` deja el primer mensaje, el más claro).
- **El mismo `Validator`** que usa `@Valid`: Spring Boot lo configura como *bean*, y basta pedirlo en el constructor. Las reglas de `AlumnoPeticion` (`@NotBlank`, `@Pattern`, `@Past`…) son las mismas para un alumno que llega solo o en un archivo. Cada `ConstraintViolation` dice el campo (`getPropertyPath()`) y el mensaje.
- **Las matrículas**: un `Set` para las repetidas **dentro** del archivo, y `existsByMatricula` para las que ya están en la base.
- **El número de fila**: `getRecordNumber()` cuenta desde 1 con el primer alumno, que en el archivo está en la línea 2 (la 1 es el encabezado). La respuesta usa la línea del archivo, que es la que verá quien lo abra.
- **Un límite**: más de 1000 filas, error. Sin límite, un archivo enorme ocuparía el servidor un buen rato (el tamaño en bytes ya lo limita `max-file-size`).

Lo importante está en `importar`: primero se revisa **todo**, y solo si no hay ningún error se guardan, con el mismo `AlumnoServicio.agregar` de siempre. Y como todo va en una transacción, si algo falla a la mitad (otra persona dio de alta la misma matrícula un instante antes), se deshacen también los que ya se habían guardado.

> [!nota] Excel y el BOM
>
> Excel guarda los CSV en UTF-8 con tres bytes invisibles al principio, `EF BB BF`, llamados **BOM** (*byte order mark*). Sin quitarlos, la primera columna no se llamaría `matricula`, sino `﻿matricula`, y la API diría que falta. `BOMInputStream` los quita si están, y si no, no hace nada.

## La ruta

```java title="src/main/java/com/tunombre/escuelaapi/api/ImportacionApi.java" en="escuela-api@l12" fragmento
@Tag(name = "Alumnos")
@RestController
public class ImportacionApi {

    public record Resultado(int alumnos, boolean simulacion) {}

    private final ImportacionServicio importacion;

    public ImportacionApi(ImportacionServicio importacion) {
        this.importacion = importacion;
    }

    @Operation(summary = "Dar de alta a muchos alumnos desde un CSV", description = """
            Columnas: matricula, nombre, apellidos, fechaNacimiento (AAAA-MM-DD), grado y grupo, en UTF-8 \
            y con encabezado. Todo o nada: si una fila tiene errores, no se importa ninguna. \
            Con simular=true solo se revisa el archivo.""")
    @ApiResponse(responseCode = "201", description = "Se importaron")
    @ApiResponse(responseCode = "200", description = "Simulación: el archivo está bien, no se guardó nada")
    @ApiResponse(responseCode = "400", description = "El archivo tiene errores (en \"filas\")")
    @PostMapping(path = "/api/alumnos/importacion", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Resultado> importar(@RequestPart("archivo") MultipartFile archivo,
            @Parameter(description = "Solo revisar") @RequestParam(defaultValue = "false") boolean simular)
            throws IOException {
        try (InputStream contenido = archivo.getInputStream()) {
            int alumnos = importacion.importar(contenido, simular);
            return ResponseEntity.status(simular ? HttpStatus.OK : HttpStatus.CREATED).body(new Resultado(alumnos, simular));
        }
    }
}
```

- Va en `/api/alumnos/importacion` y no en `POST /api/alumnos`, porque recibe otra cosa (un archivo, no un alumno) y responde otra cosa.
- **`@Tag(name = "Alumnos")`**: en Swagger UI aparece junto a las demás operaciones de alumnos.
- El archivo se lee como **flujo** (`getInputStream`), sin cargarlo completo en memoria.

Y en `SeguridadConfig`, la importación también es solo de la dirección:

```java title="src/main/java/com/tunombre/escuelaapi/config/SeguridadConfig.java" en="escuela-api@l12" fragmento
.requestMatchers(HttpMethod.POST, "/api/alumnos", "/api/alumnos/importacion").hasRole("ADMIN")
```

## Probarlo

Un archivo con errores:

```texto title="pruebas/alumnos-con-errores.csv" en="escuela-api@l12"
matricula,nombre,apellidos,fechaNacimiento,grado,grupo
A-201,Sofía,Lara Gil,2019-04-10,2,A
A-001,Mario,Paz Soto,2019-13-01,2,B
A-202,,Ríos Mar,2020-01-15,siete,D
A-201,Iván,Mora Luz,2019-06-30,4,C
```

```consola
$ TOKEN=$(curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | jq -r .token)
$ curl -s -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/alumnos-con-errores.csv" http://localhost:8080/api/alumnos/importacion | jq
{
  "detail": "No se importó nada: 3 filas tienen errores",
  "status": 400,
  "title": "Archivo con errores",
  "filas": [
    {
      "fila": 3,
      "errores": {
        "fechaNacimiento": "debe tener la forma AAAA-MM-DD",
        "matricula": "ya existe un alumno con esta matrícula"
      }
    },
    {
      "fila": 4,
      "errores": {
        "grado": "debe ser un número",
        "grupo": "debe ser A, B o C",
        "nombre": "no debe estar vacío"
      }
    },
    {
      "fila": 5,
      "errores": {
        "matricula": "está repetida en el archivo"
      }
    }
  ]
}
$ curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:8080/api/alumnos?texto=Lara" | jq -c .page.totalElements
0
$ curl -s -w "\n%{http_code}\n" -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/alumnos-nuevos.csv" "http://localhost:8080/api/alumnos/importacion?simular=true"
{"alumnos":3,"simulacion":true}
200
$ curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:8080/api/alumnos?texto=A-10" | jq -c .page.totalElements
0
$ curl -s -w "\n%{http_code}\n" -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/alumnos-nuevos.csv" http://localhost:8080/api/alumnos/importacion
{"alumnos":3,"simulacion":false}
201
$ curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:8080/api/alumnos?texto=A-10" | jq -c '[.content[] | .matricula + " " + .apellidos]'
["A-103 Ávila Núñez","A-101 Ortiz Vega","A-102 Ruiz, de la Peña"]
$ curl -s -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/alumnos-nuevos.csv" http://localhost:8080/api/alumnos/importacion | jq -c '.detail, .filas[0]'
"No se importó nada: 3 filas tienen errores"
{"fila":2,"errores":{"matricula":"ya existe un alumno con esta matrícula"}}
$ head -c 3 pruebas/alumnos-desde-excel.csv | xxd
00000000: efbb bf                                  ...
$ curl -s -w "\n%{http_code}\n" -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/alumnos-desde-excel.csv" http://localhost:8080/api/alumnos/importacion
{"alumnos":1,"simulacion":false}
201
$ curl -s -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/ana.png" http://localhost:8080/api/alumnos/importacion | jq -c
{"detail":"Faltan las columnas matricula, nombre, apellidos, fechaNacimiento, grado, grupo","status":400,"title":"Archivo con errores"}
```

- El archivo con errores: `400`, y para cada fila, qué está mal. La fila 3 tiene **dos** problemas a la vez (una fecha con mes 13 y una matrícula que ya existe); la 4, tres; la 5 repite la matrícula de la 2. La fila 2 estaba bien, y **tampoco** se guardó: nadie se apellida Lara.
- La simulación del archivo bueno: `200` con `"simulacion": true`, y la búsqueda de `A-10` sigue en cero.
- La importación de verdad: `201`, y ahí están los tres, con la coma de `Ruiz, de la Peña` en su lugar y los acentos bien.
- Subir **otra vez** el mismo archivo: ahora todas las matrículas ya existen.
- `pruebas/alumnos-desde-excel.csv` empieza con el BOM (`efbbbf`), como los que guarda Excel, y se importa sin problema.
- Una imagen no es un CSV: no tiene ninguna de las columnas.

## Las pruebas

```java title="src/test/java/com/tunombre/escuelaapi/api/ImportacionApiTests.java" en="escuela-api@l12" fragmento
    private static MockMultipartFile csv(String archivo) throws Exception {
        return new MockMultipartFile("archivo", archivo, "text/csv", Files.readAllBytes(Path.of("pruebas", archivo)));
    }

    @Test
    void unArchivoConErroresNoImportaNada() throws Exception {
        long antes = alumnos.count();

        assertThat(mvc.post().uri("/api/alumnos/importacion").with(DIRECCION).multipart().file(csv("alumnos-con-errores.csv")))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .bodyJson()
                .hasPathSatisfying("$.filas[*].fila", filas -> filas.assertThat().asArray().containsExactly(3, 4, 5))
                .hasPathSatisfying("$.filas[2].errores.matricula",
                        m -> m.assertThat().isEqualTo("está repetida en el archivo"));
        // La fila 2 estaba bien, y tampoco se guardó
        assertThat(alumnos.count()).isEqualTo(antes);
    }

    @Test
    void unaSimulacionNoGuarda() throws Exception {
        assertThat(mvc.post().uri("/api/alumnos/importacion?simular=true").with(DIRECCION)
                .multipart().file(csv("alumnos-nuevos.csv")))
                .hasStatusOk()
                .bodyJson().extractingPath("$.alumnos").isEqualTo(3);
        assertThat(alumnos.existsByMatricula("A-101")).isFalse();
    }

    @Test
    void unArchivoCorrectoDaDeAltaATodos() throws Exception {
        assertThat(mvc.post().uri("/api/alumnos/importacion").with(DIRECCION).multipart().file(csv("alumnos-nuevos.csv")))
                .hasStatus(HttpStatus.CREATED);
        assertThat(alumnos.existsByMatricula("A-101")).isTrue();
        assertThat(alumnos.existsByMatricula("A-103")).isTrue();
    }

    @Test
    void unCsvDeExcelConBomTambienSirve() throws Exception {
        assertThat(mvc.post().uri("/api/alumnos/importacion").with(DIRECCION).multipart().file(csv("alumnos-desde-excel.csv")))
                .hasStatus(HttpStatus.CREATED);
        assertThat(alumnos.existsByMatricula("A-301")).isTrue();
    }
}
```

- **`$.filas[*].fila`** es JSONPath para "el campo `fila` de cada elemento de la lista": la prueba revisa que sean exactamente las filas 3, 4 y 5.
- Contar los alumnos antes y después demuestra el **todo o nada**: la fila buena tampoco entró.
- Las pruebas llevan `@Transactional`: lo que importa `unArchivoCorrectoDaDeAltaATodos` se deshace al terminar, y no choca con las demás.

> [!resumen] En resumen
>
> **Apache Commons CSV** lee archivos CSV con encabezado, comillas y saltos de línea de cualquier sistema; **`BOMInputStream`** quita el BOM que pone Excel. Cada fila se convierte en el mismo *record* de siempre y se valida con el **`Validator`** de Spring, así las reglas son las mismas que con `@Valid`. **Todo o nada**: se revisan todas las filas, y si alguna tiene errores, `400` con un Problem Details que lleva los errores de cada fila (con su número de línea), sin guardar nada; si no, se guardan todas en una sola **transacción**. `?simular=true` revisa sin guardar.

> [!ejercicio] Practica
>
> 1. Hoy, una columna de más (`telefono`) se ignora en silencio. Haz que sea un error: *"La columna telefono no existe"*.
> 2. Acepta también archivos separados con punto y coma (`;`), como los que guarda Excel en español: mira la primera línea y elige `setDelimiter(';')` si trae punto y coma y no comas.
> 3. Con un archivo de 1000 filas buenas, `existsByMatricula` hace 1000 consultas. Cámbialo por **una** consulta con todas las matrículas del archivo (`findMatriculasIn(Collection<String>)`, con `@Query`) antes de revisar las filas.

---
titulo: "Un recurso, varios formatos: CSV y PDF"
resumen: "Negociación de contenido: la misma dirección responde JSON o CSV según el encabezado `Accept` (o `?formato=csv`), con dos métodos y `produces`. Escribir CSV con `CSVPrinter` y BOM para Excel, `Content-Disposition` para descargar o mostrar, `406 Not Acceptable`, y la boleta en PDF con OpenPDF."
minutos: 30
orden: 3
---

Ahora la dirección también quiere **sacar** la lista: abrirla en una hoja de cálculo, editarla y, por qué no, volver a importarla. Y los docentes, la boleta de un alumno en PDF, para imprimirla.

Lo primero se podría resolver con otra dirección, `/api/alumnos/exportar`. Pero en REST, la dirección nombra un **recurso** (la lista de alumnos), y el **formato** es otra cosa: la misma lista puede representarse en JSON, en CSV o en una hoja de Excel. HTTP ya trae cómo pedir un formato: el encabezado **`Accept`**.

```texto
GET /api/alumnos?grado=1&grupo=B
Accept: text/csv
```

Eso se llama **negociación de contenido**: el cliente dice qué formatos entiende, y el servidor responde en uno de ellos.

## Dos métodos, una dirección

En Spring, cada formato es un método con su **`produces`**. Primero, la búsqueda de siempre declara que responde JSON:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l13" fragmento
@GetMapping(produces = MediaType.APPLICATION_JSON_VALUE)
public PagedModel<AlumnoRespuesta> lista(@ParameterObject FiltroAlumnos filtro,
```

Y uno nuevo, en la misma dirección, responde CSV:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l13" fragmento
@Operation(summary = "Exportar alumnos a CSV", description = "Los mismos filtros que la búsqueda, sin páginas. "
        + "Con Accept: text/csv o ?formato=csv. Las columnas son las de la importación.")
@GetMapping(produces = "text/csv")
public ResponseEntity<String> listaEnCsv(@ParameterObject FiltroAlumnos filtro,
                                         @ParameterObject @SortDefault(sort = {"apellidos", "nombre"}) Sort orden,
                                         Authentication usuario) {
    String csv = CsvDeAlumnos.escribir(alumnos.todos(filtro, Permisos.docenteOTodos(usuario), orden));
    return ResponseEntity.ok()
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            // "Guárdalo como alumnos.csv", en lugar de mostrarlo en el navegador
            .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename("alumnos.csv").build().toString())
            .body(csv);
}
```

Spring compara el `Accept` de la petición con el `produces` de cada método y elige el que mejor coincide. Si el cliente no manda `Accept` (o manda `*/*`, como `curl`), gana el **primero**: JSON, como hasta ahora. Ningún cliente que ya existía nota la diferencia.

- **Sin páginas.** Una exportación quiere a **todos** los que cumplen los filtros. `Sort` en lugar de `Pageable`, con `@SortDefault`: el mismo `?orden=` de siempre, sin `?pagina=`.
- **`charset=UTF-8`** en el tipo, para que los acentos lleguen bien.
- **`Content-Disposition: attachment; filename="alumnos.csv"`** le dice al navegador que lo **guarde** como archivo, con ese nombre, en lugar de mostrarlo. `ContentDisposition` arma el encabezado correcto, también si el nombre lleva acentos o espacios.

En el servicio, las condiciones de la búsqueda pasaron a un método propio, `consulta`, para usarlas en los dos casos:

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l13" fragmento
public Page<Alumno> buscar(FiltroAlumnos filtro, String correoDocente, Pageable pagina) {
    return repositorio.findAll(consulta(filtro, correoDocente), pagina);
}

private static Specification<Alumno> consulta(FiltroAlumnos filtro, String correoDocente) {
    Specification<Alumno> consulta = Specification.unrestricted();
    if (correoDocente != null) {
        consulta = consulta.and(deLosGruposDe(correoDocente));
    }
    if (filtro.tieneTexto()) {
        consulta = consulta.and(contiene(filtro.texto()));
    }
    if (filtro.grado() != null) {
        consulta = consulta.and(delGrado(filtro.grado()));
    }
    if (filtro.tieneGrupo()) {
        consulta = consulta.and(delGrupo(filtro.grupo()));
    }
    return consulta;
}

/** Todos los que cumplen los filtros, sin páginas: para exportar. */
public List<Alumno> todos(FiltroAlumnos filtro, String correoDocente, Sort orden) {
    return repositorio.findAll(consulta(filtro, correoDocente), orden);
}
```

> [!aviso] Sin páginas, sin límite
>
> Una exportación sin páginas de una tabla de un millón de filas carga un millón de entidades en memoria. Aquí son unos cientos y no importa. Con muchas más, se responde por partes (`StreamingResponseBody`) leyendo de la base con un `Stream` en lugar de una `List`.

## Escribir el CSV

```java title="src/main/java/com/tunombre/escuelaapi/documentos/CsvDeAlumnos.java" en="escuela-api@l13"
package com.tunombre.escuelaapi.documentos;

import com.tunombre.escuelaapi.importacion.ImportacionServicio;
import com.tunombre.escuelaapi.modelo.Alumno;
import java.io.IOException;
import java.io.StringWriter;
import java.io.UncheckedIOException;
import java.util.List;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVPrinter;

/** Una lista de alumnos en CSV, con las mismas columnas que acepta la importación: se puede editar y volver a subir. */
public final class CsvDeAlumnos {

    /** El BOM al principio: así Excel sabe que el archivo es UTF-8 y muestra bien los acentos. */
    private static final String BOM = "﻿";

    private static final CSVFormat FORMATO = CSVFormat.DEFAULT.builder()
            .setHeader(ImportacionServicio.COLUMNAS.toArray(String[]::new))
            .get();

    private CsvDeAlumnos() {}

    public static String escribir(List<Alumno> alumnos) {
        StringWriter texto = new StringWriter().append(BOM);
        try (CSVPrinter csv = new CSVPrinter(texto, FORMATO)) {
            for (Alumno a : alumnos) {
                // CSVPrinter pone comillas donde hacen falta: "Ruiz, de la Peña"
                csv.printRecord(a.getMatricula(), a.getNombre(), a.getApellidos(), a.getFechaNacimiento(),
                        a.getGrado(), a.getGrupo());
            }
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        return texto.toString();
    }
}
```

- **Las mismas columnas que la importación** (`ImportacionServicio.COLUMNAS`): el archivo que sale se puede editar y volver a subir.
- **`CSVPrinter`** escribe cada registro y pone comillas solo donde hacen falta.
- **El BOM**, ahora al revés: sin él, Excel abre el archivo como si fuera de Windows en latín, y `Ávila` se ve como `Ãvila`. La importación lo quita (lección anterior), así que no estorba.

## Pedir el formato en la dirección

El encabezado `Accept` es lo correcto, pero un enlace en una página no puede mandarlo. Spring también puede leer el formato de un parámetro:

```properties title="src/main/resources/application.properties" en="escuela-api@l13" fragmento
# Además del encabezado Accept, el formato se puede pedir en la dirección: ?formato=csv
spring.mvc.contentnegotiation.favor-parameter=true
spring.mvc.contentnegotiation.parameter-name=formato
spring.mvc.contentnegotiation.media-types.csv=text/csv
spring.mvc.contentnegotiation.media-types.json=application/json
```

Con eso, `/api/alumnos?formato=csv` es lo mismo que mandar `Accept: text/csv`. `media-types` dice qué tipo corresponde a cada nombre.

## Un formato que no hay

Si el cliente pide `Accept: application/xml`, ningún método lo produce: **`406 Not Acceptable`**. Su título y su detalle, en `messages.properties`:

```properties title="src/main/resources/messages.properties" en="escuela-api@l13" fragmento
problemDetail.title.org.springframework.web.HttpMediaTypeNotAcceptableException=Formato no disponible
problemDetail.org.springframework.web.HttpMediaTypeNotAcceptableException=Esta dirección responde en {0}
```

`{0}` son los formatos que sí hay.

> [!nota] 406 y 415, al revés uno del otro
>
> **`415 Unsupported Media Type`** es "no entiendo lo que me **mandas**" (el `Content-Type` de la petición, como el texto disfrazado de foto). **`406 Not Acceptable`** es "no sé responder en lo que me **pides**" (el `Accept`).

## La boleta en PDF

La boleta es otro recurso del alumno, en PDF. Como en el control escolar ([Boletas en PDF](/cursos/java/proyecto-escuela/boletas-en-pdf.html)), con **OpenPDF**:

```kotlin title="build.gradle.kts" en="escuela-api@l13" fragmento
// La boleta en PDF
implementation("com.github.librepdf:openpdf:4.0.0")
```

```java title="src/main/java/com/tunombre/escuelaapi/documentos/BoletaPdf.java" en="escuela-api@l13"
package com.tunombre.escuelaapi.documentos;

import com.tunombre.escuelaapi.modelo.Alumno;
import com.tunombre.escuelaapi.modelo.Calificacion;
import com.tunombre.escuelaapi.modelo.Materia;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.util.List;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfWriter;

/** La boleta de un alumno en PDF: sus datos y una tabla de materias por periodo (como en el control escolar). */
public final class BoletaPdf {

    private static final Color AZUL = new Color(0x1d, 0x4e, 0x89);
    private static final Font TITULO = new Font(Font.HELVETICA, 14, Font.BOLD, AZUL);
    private static final Font ENCABEZADO = new Font(Font.HELVETICA, 10, Font.BOLD, Color.WHITE);
    private static final Font NORMAL = new Font(Font.HELVETICA, 10);
    private static final Font REPROBADA = new Font(Font.HELVETICA, 10, Font.BOLD, new Color(0xc6, 0x28, 0x28));
    private static final BigDecimal MINIMA_APROBATORIA = new BigDecimal("6.0");

    private BoletaPdf() {}

    public static byte[] de(Alumno alumno, List<Calificacion> calificaciones) {
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        Document documento = new Document(PageSize.LETTER, 50, 50, 50, 50);
        PdfWriter.getInstance(documento, salida);
        documento.addTitle("Boleta de " + alumno.getNombreCompleto());
        documento.open();
        documento.add(new Paragraph("Boleta de calificaciones", TITULO));
        documento.add(new Paragraph(alumno.getApellidos() + ", " + alumno.getNombre() + " · " + alumno.getMatricula()
                + " · " + alumno.getGradoYGrupo(), NORMAL));

        PdfPTable tabla = new PdfPTable(new float[] {4, 1, 1, 1});
        tabla.setWidthPercentage(100);
        tabla.setSpacingBefore(16);
        for (String titulo : List.of("Materia", "1", "2", "3")) {
            PdfPCell celda = new PdfPCell(new Phrase(titulo, ENCABEZADO));
            celda.setBackgroundColor(AZUL);
            celda.setPadding(6);
            celda.setHorizontalAlignment(titulo.equals("Materia") ? Element.ALIGN_LEFT : Element.ALIGN_CENTER);
            tabla.addCell(celda);
        }
        for (Materia materia : Materia.values()) {
            tabla.addCell(celda(materia.getNombre(), NORMAL, Element.ALIGN_LEFT));
            for (int periodo = 1; periodo <= 3; periodo++) {
                BigDecimal valor = buscar(calificaciones, materia, periodo);
                Font fuente = valor != null && valor.compareTo(MINIMA_APROBATORIA) < 0 ? REPROBADA : NORMAL;
                tabla.addCell(celda(valor == null ? "—" : valor.toPlainString(), fuente, Element.ALIGN_CENTER));
            }
        }
        documento.add(tabla);
        documento.close();
        return salida.toByteArray();
    }

    private static BigDecimal buscar(List<Calificacion> calificaciones, Materia materia, int periodo) {
        return calificaciones.stream()
                .filter(c -> c.getMateria() == materia && c.getPeriodo() == periodo)
                .map(Calificacion::getCalificacion)
                .findFirst().orElse(null);
    }

    private static PdfPCell celda(String texto, Font fuente, int alineacion) {
        PdfPCell celda = new PdfPCell(new Phrase(texto, fuente));
        celda.setHorizontalAlignment(alineacion);
        celda.setPadding(6);
        celda.setBorderColor(Color.LIGHT_GRAY);
        return celda;
    }
}
```

Es una versión más corta que la del control escolar: los datos del alumno y la tabla de materias por periodo, con las reprobatorias en rojo. `Materia.values()` recorre todas las materias, también las que aún no tienen calificación (un guion).

```java title="src/main/java/com/tunombre/escuelaapi/servicio/CalificacionServicio.java" en="escuela-api@l13" fragmento
/** La boleta del alumno en PDF. */
public byte[] boleta(Long alumnoId) {
    return BoletaPdf.de(alumnos.obtener(alumnoId), delAlumno(alumnoId));
}
```

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l13" fragmento
/** La boleta en PDF, para mostrarla en el navegador ("inline") o guardarla. */
@Operation(summary = "La boleta de un alumno, en PDF")
@GetMapping(path = "/{id}/boleta", produces = MediaType.APPLICATION_PDF_VALUE)
@PreAuthorize("@permisos.puedeVerAlumno(#id)")
public ResponseEntity<byte[]> boleta(@PathVariable Long id) {
    AlumnoRespuesta alumno = uno(id);
    return ResponseEntity.ok()
            .contentType(MediaType.APPLICATION_PDF)
            .header(HttpHeaders.CONTENT_DISPOSITION,
                    ContentDisposition.inline().filename("boleta-" + alumno.matricula() + ".pdf").build().toString())
            .body(calificaciones.boleta(id));
}
```

- **`ResponseEntity<byte[]>`**: un PDF pequeño, ya completo en memoria.
- **`ContentDisposition.inline()`**: el navegador lo **muestra** (con su visor de PDF), y si alguien lo guarda, el nombre sugerido es `boleta-A-003.pdf`.
- **`@PreAuthorize`** con la misma regla que el alumno: un docente solo ve la boleta de sus grupos.

## Probarlo

```consola
$ TOKEN=$(curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | jq -r .token)
$ curl -s -D - -o /dev/null -H "Authorization: Bearer $TOKEN" "http://localhost:8080/api/alumnos?tamano=1" | tr -d '\r' | grep -i "^content-type"
Content-Type: application/json
$ curl -s -i -H "Authorization: Bearer $TOKEN" -H "Accept: text/csv" "http://localhost:8080/api/alumnos?grado=1&grupo=B" | tr -d '\r' | grep -viE "^(vary|x-|pragma|expires|cache-control|date)"
HTTP/1.1 200
Content-Disposition: attachment; filename="alumnos.csv"
Content-Type: text/csv;charset=UTF-8
Content-Length: 184

﻿matricula,nombre,apellidos,fechaNacimiento,grado,grupo
A-005,Elena,Cruz Ortiz,2020-05-18,1,B
A-007,Gabriela,Morales Pino,2020-08-25,1,B
A-006,Fernando,Reyes Luna,2019-12-09,1,B
$ LUCIA=$(curl -s -H "Content-Type: application/json" -d '{"correo": "lucia.mendez@escuela.local", "contrasena": "docente123"}' http://localhost:8080/api/token | jq -r .token)
$ curl -s -H "Authorization: Bearer $LUCIA" "http://localhost:8080/api/alumnos?formato=csv&orden=matricula" | cut -d, -f1-3
﻿matricula,nombre,apellidos
A-001,Ana,López García
A-002,Bruno,Hernández Ruiz
A-003,Camila,Torres Vega
A-004,Diego,Martínez Sol
A-005,Elena,Cruz Ortiz
A-006,Fernando,Reyes Luna
A-007,Gabriela,Morales Pino
$ curl -s -w "\n%{http_code}\n" -H "Authorization: Bearer $TOKEN" -H "Accept: application/xml" http://localhost:8080/api/alumnos
{"detail":"Esta dirección responde en [application/json, text/csv]","status":406,"title":"Formato no disponible"}
406
$ curl -s -D - -o boleta.pdf -H "Authorization: Bearer $LUCIA" http://localhost:8080/api/alumnos/3/boleta | tr -d '\r' | grep -iE "^(HTTP|content-)"
HTTP/1.1 200
Content-Disposition: inline; filename="boleta-A-003.pdf"
Content-Type: application/pdf
Content-Length: 10155
$ head -c 8 boleta.pdf; echo
%PDF-2.0
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $LUCIA" http://localhost:8080/api/alumnos/8/boleta
403
$ curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/alumnos/999/boleta | jq -c
{"detail":"No existe el alumno 999","status":404,"title":"No encontrado"}
$ rm boleta.pdf
```

- Sin `Accept`, la lista sigue siendo `application/json`.
- Con `Accept: text/csv`, la misma dirección con los mismos filtros responde un CSV, para guardarse como `alumnos.csv`. (La primera línea empieza con el BOM, que no se ve.)
- `?formato=csv` hace lo mismo, y respeta el resto: Lucía solo exporta a los alumnos de sus grupos, en el orden que pidió.
- XML no hay: `406`, y el detalle dice qué formatos sí.
- La boleta es `application/pdf`, para mostrarse (`inline`) con el nombre `boleta-A-003.pdf`, y el archivo empieza con `%PDF-`, como todo PDF. Abre `http://localhost:8080/api/alumnos/3/boleta` en Swagger UI para verla.
- La boleta de un alumno de otro grupo, `403`; la de uno que no existe, `404`.

## Las pruebas

```java title="src/test/java/com/tunombre/escuelaapi/api/FormatosApiTests.java" en="escuela-api@l13" fragmento
    @Test
    void sinPedirNadaLaListaEsJson() {
        assertThat(mvc.get().uri("/api/alumnos").with(LUCIA)).hasStatusOk().hasContentType(MediaType.APPLICATION_JSON);
    }

    @Test
    void conAcceptTextCsvLaListaEsCsvConSusAlumnos() {
        assertThat(mvc.get().uri("/api/alumnos?grado=1&grupo=B").with(LUCIA).accept("text/csv"))
                .hasStatusOk()
                .hasHeader("Content-Disposition", "attachment; filename=\"alumnos.csv\"")
                .bodyText()
                .startsWith("﻿matricula,nombre,apellidos,fechaNacimiento,grado,grupo")
                .contains("A-005,Elena,Cruz Ortiz,2020-05-18,1,B")
                .doesNotContain("A-001");
    }

    @Test
    void elFormatoTambienSePideEnLaDireccion() {
        assertThat(mvc.get().uri("/api/alumnos?formato=csv").with(LUCIA))
                .hasStatusOk().bodyText().startsWith("﻿matricula");
    }

    @Test
    void unFormatoQueNoExisteEs406() {
        assertThat(mvc.get().uri("/api/alumnos").with(LUCIA).accept(MediaType.APPLICATION_XML))
                .hasStatus(HttpStatus.NOT_ACCEPTABLE);
    }

    @Test
    void laBoletaEsUnPdf() throws Exception {
        var respuesta = mvc.get().uri("/api/alumnos/{id}/boleta", 1).with(LUCIA).exchange();
        assertThat(respuesta).hasStatusOk().hasContentType(MediaType.APPLICATION_PDF);
        // Todo PDF empieza con "%PDF-"
        assertThat(new String(respuesta.getResponse().getContentAsByteArray(), 0, 5)).isEqualTo("%PDF-");
    }
}
```

- **`.accept("text/csv")`** pone el encabezado `Accept` en la petición de prueba.
- **`bodyText()`** revisa la respuesta como texto: con qué empieza, qué contiene y qué **no** (el alumno `A-001`, que es de 1° A).
- Para el PDF basta revisar el tipo y los primeros bytes. Revisar el contenido del PDF (que diga "Torres Vega") se puede, leyéndolo con una biblioteca como Apache PDFBox, pero casi nunca vale la pena: lo que se rompe es que se genere, no el acomodo.

> [!resumen] En resumen
>
> Un recurso puede tener **varias representaciones**: el cliente pide la suya con **`Accept`**, y Spring elige entre los métodos de la misma dirección por su **`produces`** (sin `Accept`, el primero). Con `spring.mvc.contentnegotiation.favor-parameter`, también con **`?formato=csv`**. Si no hay ese formato, **`406`**. **`CSVPrinter`** escribe el CSV, con BOM para que Excel lo abra bien. **`Content-Disposition`** dice si el archivo se descarga (`attachment`) o se muestra (`inline`), y con qué nombre. La boleta es un `byte[]` de **OpenPDF** con `produces = application/pdf`.

> [!ejercicio] Practica
>
> 1. Agrega una tercera representación de la lista: `text/plain`, una línea por alumno (`A-001 López García, Ana · 1° A`). ¿Hace falta tocar algo más que `AlumnoApi`?
> 2. Haz que `GET /api/alumnos/{id}/calificaciones` también responda en CSV (`materia,periodo,calificacion`).
> 3. Agrega `?descargar=true` a la boleta para que use `attachment` en lugar de `inline`.

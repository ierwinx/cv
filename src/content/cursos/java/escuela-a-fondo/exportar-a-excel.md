---
titulo: "Exportar a Excel con Apache POI"
resumen: "Las calificaciones de un grupo en un archivo `.xlsx`: Apache POI para escribir libros, hojas, estilos y celdas, fórmulas de Excel que se recalculan, formato condicional, paneles inmovilizados y filtros. Un `.xlsx` es un zip de XML, números que son números y la respuesta como descarga (`attachment`)."
minutos: 35
orden: 3
---

Una boleta en PDF es para **leer** e imprimir. Pero a la dirección también le toca **trabajar** con las calificaciones: ordenarlas, filtrar a los reprobados, sacar un promedio por materia, mezclarlas con otra lista. Para eso no sirve un PDF: sirve una hoja de cálculo. En esta lección el grupo se descarga como un archivo **`.xlsx`**, el formato de Excel (que también abren Numbers, LibreOffice y Google Sheets).

## Qué es un `.xlsx`

Un `.xlsx` es un **archivo zip** con varios archivos XML dentro: uno por hoja, uno con la lista de hojas, uno con los estilos. No hace falta escribir ese XML a mano: **Apache POI** es la biblioteca de Java que lo hace, con una API que se parece a lo que ves en Excel: un **libro** (*workbook*) tiene **hojas** (*sheets*), una hoja tiene **filas** (*rows*), una fila tiene **celdas** (*cells*).

```kotlin title="build.gradle.kts" en="escuela@l14" fragmento
// Escribir hojas de cálculo de Excel (.xlsx)
implementation("org.apache.poi:poi-ooxml:5.5.1")
```

`poi-ooxml` trae la parte de `.xlsx` (el nombre viene de *Office Open XML*). El formato viejo, `.xls`, es otra clase (`HSSFWorkbook`) y no hay razón para usarlo hoy.

## Lo que tendrá el libro

- **Resumen**: un renglón por alumno, una columna por materia (con su promedio) y un **promedio general**. Al final, el promedio del grupo.
- **Detalle**: una fila por cada calificación (alumno, materia, periodo, nota): el formato ideal para filtrar y para tablas dinámicas.

Dos reglas para que sirva de verdad:

1. **Los números son números.** Una nota `9.5` va como celda numérica, no como el texto «9.5». Si no, Excel no puede sumarla, ordenarla ni promediarla (y la alinea a la izquierda, como texto).
2. **Los totales son fórmulas**, no valores calculados en Java. Si alguien corrige una nota en la hoja, el promedio cambia solo.

## El servicio

```java title="src/main/java/com/tunombre/escuela/servicio/ExcelServicio.java" en="escuela@l14"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.modelo.Materia;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.math.BigDecimal;
import java.util.List;
import org.apache.poi.ss.usermodel.BorderStyle;
import org.apache.poi.ss.usermodel.Cell;
import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.ComparisonOperator;
import org.apache.poi.ss.usermodel.ConditionalFormattingRule;
import org.apache.poi.ss.usermodel.FillPatternType;
import org.apache.poi.ss.usermodel.Font;
import org.apache.poi.ss.usermodel.HorizontalAlignment;
import org.apache.poi.ss.usermodel.IndexedColors;
import org.apache.poi.ss.usermodel.FontFormatting;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.SheetConditionalFormatting;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.ss.util.CellRangeAddress;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Las calificaciones de un grupo en una hoja de cálculo de Excel (.xlsx). */
@Service
@Transactional(readOnly = true)
public class ExcelServicio {

    private final AlumnoServicio alumnos;
    private final CalificacionServicio calificaciones;

    public ExcelServicio(AlumnoServicio alumnos, CalificacionServicio calificaciones) {
        this.alumnos = alumnos;
        this.calificaciones = calificaciones;
    }

    /** Un libro con dos hojas: «Resumen» (un renglón por alumno, con fórmulas) y «Detalle» (una fila por calificación). */
    public byte[] deGrupo(int grado, String grupo) {
        List<Alumno> lista = alumnos.listaDelGrupo(grado, grupo);
        if (lista.isEmpty()) {
            throw new NoEncontradoException("El grupo " + grado + "° " + grupo + " no tiene alumnos");
        }
        // try-con-recursos: un libro de POI guarda su contenido en memoria hasta que se cierra
        try (Workbook libro = new XSSFWorkbook(); ByteArrayOutputStream salida = new ByteArrayOutputStream()) {
            Estilos estilos = new Estilos(libro);
            resumen(libro.createSheet("Resumen"), lista, estilos);
            detalle(libro.createSheet("Detalle"), lista, estilos);
            libro.write(salida);
            return salida.toByteArray();
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo armar la hoja de cálculo", e);
        }
    }

    private void resumen(Sheet hoja, List<Alumno> lista, Estilos estilos) {
        Materia[] materias = Materia.values();
        Row encabezado = hoja.createRow(0);
        escribir(encabezado, 0, "Matrícula", estilos.encabezado);
        escribir(encabezado, 1, "Alumno", estilos.encabezado);
        for (int m = 0; m < materias.length; m++) {
            escribir(encabezado, 2 + m, materias[m].getNombre(), estilos.encabezado);
        }
        int columnaGeneral = 2 + materias.length;
        escribir(encabezado, columnaGeneral, "Promedio", estilos.encabezado);

        int fila = 1;
        for (Alumno alumno : lista) {
            Row renglon = hoja.createRow(fila++);
            renglon.createCell(0).setCellValue(alumno.getMatricula());
            renglon.createCell(1).setCellValue(alumno.getApellidos() + ", " + alumno.getNombre());
            TablaCalificaciones tabla = calificaciones.tablaDe(alumno);
            for (int m = 0; m < materias.length; m++) {
                BigDecimal promedio = tabla.materias().get(m).promedio();
                if (promedio != null) {
                    numero(renglon, 2 + m, promedio, estilos.nota);
                }
            }
            // Una fórmula de Excel, no un número calculado aquí: si alguien corrige una nota en la hoja, el promedio se actualiza
            Cell general = renglon.createCell(columnaGeneral);
            general.setCellFormula("IFERROR(ROUND(AVERAGE(C" + fila + ":G" + fila + "),1),\"\")");
            general.setCellStyle(estilos.nota);
        }

        Row pie = hoja.createRow(fila);
        escribir(pie, 1, "Promedio del grupo", estilos.total);
        for (int c = 2; c <= columnaGeneral; c++) {
            String letra = String.valueOf((char) ('A' + c));
            Cell celda = pie.createCell(c);
            celda.setCellFormula("IFERROR(ROUND(AVERAGE(" + letra + "2:" + letra + fila + "),1),\"\")");
            celda.setCellStyle(estilos.total);
        }

        reprobadasEnRojo(hoja, new CellRangeAddress(1, fila - 1, 2, columnaGeneral));
        hoja.createFreezePane(2, 1);      // el encabezado y las dos primeras columnas no se mueven al desplazarse
        hoja.setAutoFilter(new CellRangeAddress(0, fila - 1, 0, columnaGeneral));
        for (int c = 0; c <= columnaGeneral; c++) {
            hoja.autoSizeColumn(c);
        }
    }

    private void detalle(Sheet hoja, List<Alumno> lista, Estilos estilos) {
        Row encabezado = hoja.createRow(0);
        String[] titulos = {"Matrícula", "Alumno", "Materia", "Periodo", "Calificación"};
        for (int c = 0; c < titulos.length; c++) {
            escribir(encabezado, c, titulos[c], estilos.encabezado);
        }
        int fila = 1;
        for (Alumno alumno : lista) {
            for (TablaCalificaciones.Renglon renglon : calificaciones.tablaDe(alumno).materias()) {
                for (int periodo = 0; periodo < renglon.periodos().size(); periodo++) {
                    BigDecimal valor = renglon.periodos().get(periodo);
                    if (valor == null) {
                        continue;
                    }
                    Row r = hoja.createRow(fila++);
                    r.createCell(0).setCellValue(alumno.getMatricula());
                    r.createCell(1).setCellValue(alumno.getApellidos() + ", " + alumno.getNombre());
                    r.createCell(2).setCellValue(renglon.materia().getNombre());
                    r.createCell(3).setCellValue(periodo + 1);
                    numero(r, 4, valor, estilos.nota);
                }
            }
        }
        reprobadasEnRojo(hoja, new CellRangeAddress(1, Math.max(1, fila - 1), 4, 4));
        hoja.createFreezePane(0, 1);
        hoja.setAutoFilter(new CellRangeAddress(0, Math.max(1, fila - 1), 0, titulos.length - 1));
        for (int c = 0; c < titulos.length; c++) {
            hoja.autoSizeColumn(c);
        }
    }

    /** Formato condicional: las notas menores a 6 se ven en rojo, y si alguien las corrige en la hoja, el color cambia solo. */
    private static void reprobadasEnRojo(Sheet hoja, CellRangeAddress zona) {
        SheetConditionalFormatting formatos = hoja.getSheetConditionalFormatting();
        ConditionalFormattingRule regla = formatos.createConditionalFormattingRule(ComparisonOperator.LT, "6");
        FontFormatting fuente = regla.createFontFormatting();
        fuente.setFontColorIndex(IndexedColors.RED.getIndex());
        fuente.setFontStyle(false, true);
        formatos.addConditionalFormatting(new CellRangeAddress[] {zona}, regla);
    }

    private static void escribir(Row renglon, int columna, String texto, CellStyle estilo) {
        Cell celda = renglon.createCell(columna);
        celda.setCellValue(texto);
        celda.setCellStyle(estilo);
    }

    /** Un número de verdad (no un texto), para que Excel pueda sumarlo, ordenarlo y promediarlo. */
    private static void numero(Row renglon, int columna, BigDecimal valor, CellStyle estilo) {
        Cell celda = renglon.createCell(columna);
        celda.setCellValue(valor.doubleValue());
        celda.setCellStyle(estilo);
    }

    /** Los estilos se crean una vez por libro: Excel limita cuántos puede tener, y cada celda solo apunta a uno. */
    private static final class Estilos {
        final CellStyle encabezado;
        final CellStyle nota;
        final CellStyle total;

        Estilos(Workbook libro) {
            Font negrita = libro.createFont();
            negrita.setBold(true);
            Font blanca = libro.createFont();
            blanca.setBold(true);
            blanca.setColor(IndexedColors.WHITE.getIndex());

            encabezado = libro.createCellStyle();
            encabezado.setFont(blanca);
            encabezado.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
            encabezado.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            encabezado.setAlignment(HorizontalAlignment.CENTER);

            nota = libro.createCellStyle();
            nota.setDataFormat(libro.createDataFormat().getFormat("0.0"));
            nota.setAlignment(HorizontalAlignment.CENTER);

            total = libro.createCellStyle();
            total.cloneStyleFrom(nota);
            total.setFont(negrita);
            total.setBorderTop(BorderStyle.THIN);
        }
    }
}
```

Por partes:

- **`new XSSFWorkbook()`** es un libro vacío (`XSSF` es la implementación de `.xlsx`). Un libro guarda todo en **memoria** hasta que se escribe, y por eso va en un `try`-con-recursos: se cierra siempre. Para un grupo de 30 alumnos sobra; para cientos de miles de filas existe `SXSSFWorkbook`, que va escribiendo a disco y solo guarda en memoria las últimas filas.
- **`createSheet`, `createRow`, `createCell`**: así se arma todo. Las filas y las columnas se cuentan desde **0** (la fila 0 es el renglón 1 de Excel). Las fórmulas, en cambio, usan las **referencias de Excel** (`C2:G2`, desde 1): por eso `"C" + fila`, con `fila` ya incrementada, apunta al renglón correcto.
- **`setCellFormula("IFERROR(ROUND(AVERAGE(C2:G2),1),\"\")")`**: la fórmula se escribe **sin el signo igual**, tal como la escribirías en Excel y en inglés (`AVERAGE`, no `PROMEDIO`: en el archivo las funciones siempre van con su nombre en inglés, y Excel las muestra traducidas). `AVERAGE` ignora las celdas vacías; `IFERROR` evita el `#DIV/0!` de un alumno sin calificaciones.
- **`Estilos`**: cada estilo (negritas, fondo azul, formato `0.0`) se crea **una vez** y todas las celdas apuntan a él. Un libro de Excel tiene un máximo de unos 64 000 estilos, y crear uno por celda lo agota con una hoja grande.
- **`createFreezePane(2, 1)`** inmoviliza las dos primeras columnas y el encabezado: al desplazarte, el nombre del alumno no se pierde.
- **`setAutoFilter`** pone las flechitas de filtro en el encabezado.
- **`autoSizeColumn`** ajusta el ancho de cada columna a lo que contiene. (Es lo más lento de todo el método, porque mide el texto de cada celda: no lo uses en hojas enormes.)
- **Formato condicional** (`reprobadasEnRojo`): una regla que dice «si el valor es menor a 6, ponlo en rojo». No pinta las celdas desde Java; le da la regla a Excel, que la aplica siempre, **incluso si alguien cambia la nota después**.

> [!aviso] Esto lee las calificaciones alumno por alumno
>
> `calificaciones.tablaDe(alumno)` hace una consulta **por alumno**: para 30 alumnos, 30 consultas (y el `Detalle` las repite). Funciona, pero es el problema de las «N+1 consultas», y lo vas a medir y a arreglar en [Rendimiento](/cursos/java/escuela-a-fondo/n-mas-1-y-explain.html).

## La respuesta es una descarga

```java title="src/main/java/com/tunombre/escuela/controlador/ExcelControlador.java" en="escuela@l14"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.servicio.ExcelServicio;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@Controller
public class ExcelControlador {

    /** El tipo MIME de un .xlsx (el de Office Open XML). */
    private static final MediaType XLSX =
            MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");

    private final ExcelServicio excel;

    public ExcelControlador(ExcelServicio excel) {
        this.excel = excel;
    }

    /** Las calificaciones de un grupo en Excel. Las ve quien puede ver ese grupo, como en las boletas. */
    @GetMapping("/calificaciones/{grado}/{grupo}/calificaciones.xlsx")
    @PreAuthorize("@permisos.puedeVerGrupo(#grado, #grupo)")
    public ResponseEntity<byte[]> deGrupo(@PathVariable int grado, @PathVariable String grupo) {
        return ResponseEntity.ok()
                .contentType(XLSX)
                // attachment: el navegador lo descarga en vez de intentar mostrarlo
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("calificaciones-" + grado + grupo + ".xlsx").build().toString())
                .body(excel.deGrupo(grado, grupo));
    }
}
```

- **El tipo** de un `.xlsx` es `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`. Es largo, pero es el que reconocen los navegadores y los sistemas operativos.
- **`ContentDisposition.attachment()`** le dice al navegador «descárgalo con este nombre». En la boleta se usó `inline` (el navegador **muestra** el PDF); un `.xlsx` no se puede mostrar, así que `attachment`.
- **`@PreAuthorize("@permisos.puedeVerGrupo(#grado, #grupo)")`**: la misma regla de las boletas. Un docente descarga las calificaciones de **sus** grupos y de ningún otro. Es la parte que más fácil se olvida al agregar una exportación: **cada formato nuevo es otra puerta a los mismos datos**, y tiene que cerrar con la misma llave.
- El enlace está en la página de captura, junto al de las boletas:

```html title="src/main/resources/templates/calificaciones/captura.html" en="escuela@l14" fragmento
<p><a th:href="@{/calificaciones/{grado}/{grupo}/boletas.pdf(grado=${grado}, grupo=${grupo})}">Boletas del grupo en PDF</a>
    · <a th:href="@{/calificaciones/{grado}/{grupo}/calificaciones.xlsx(grado=${grado}, grupo=${grupo})}">Calificaciones en Excel</a></p>
```

## Pruébalo

Como un `.xlsx` es un zip, se puede abrir **sin Excel**:

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt -D - -o grupo.xlsx http://localhost:8080/calificaciones/1/A/calificaciones.xlsx | tr -d '\r' | grep -iE "^(HTTP|content-type|content-disposition)"
HTTP/1.1 200
Content-Disposition: attachment; filename="calificaciones-1A.xlsx"
Content-Type: application/vnd.openxmlformats-officedocument.spreadsheetml.sheet
$ file grupo.xlsx
grupo.xlsx: Microsoft OOXML
$ unzip -l grupo.xlsx | grep -E "workbook|sheet"
      635  12-11-2026 16:29   xl/workbook.xml
      705  12-11-2026 16:29   xl/_rels/workbook.xml.rels
     3041  12-11-2026 16:29   xl/worksheets/sheet1.xml
     3572  12-11-2026 16:29   xl/worksheets/sheet2.xml
$ unzip -p grupo.xlsx xl/workbook.xml | grep -o '<sheet [^>]*name="[^"]*"'
<sheet name="Resumen"
<sheet name="Detalle"
$ unzip -p grupo.xlsx xl/worksheets/sheet1.xml | grep -o '<f>[^<]*</f>' | head -3
<f>IFERROR(ROUND(AVERAGE(C2:G2),1),"")</f>
<f>IFERROR(ROUND(AVERAGE(C3:G3),1),"")</f>
<f>IFERROR(ROUND(AVERAGE(C4:G4),1),"")</f>
$ unzip -p grupo.xlsx xl/worksheets/sheet1.xml | grep -o '<conditionalFormatting.*</conditionalFormatting>' | head -c 300; echo
<conditionalFormatting sqref="C2:H5"><cfRule type="cellIs" operator="lessThan" dxfId="0" priority="1"><formula>6</formula></cfRule></conditionalFormatting>
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/calificaciones/2/A/calificaciones.xlsx
403
$ rm grupo.xlsx
```

Se ven las dos hojas (`Resumen` y `Detalle`), las fórmulas como texto dentro del XML (Excel las calcula al abrir el archivo) y la regla de formato condicional. Y Lucía no puede descargar el grupo de 2.° A.

## Las pruebas

Una prueba puede abrir el `.xlsx` con la misma POI y revisar su contenido, incluso calcular las fórmulas con un **`FormulaEvaluator`**:

```java title="src/test/java/com/tunombre/escuela/ExcelTest.java" en="escuela@l14" fragmento
void elLibroTraeUnRenglonPorAlumnoConFormulasQueCalculan() throws IOException {
    var respuesta = mvc.get().uri("/calificaciones/1/A/calificaciones.xlsx").exchange();
    assertThat(respuesta).hasStatusOk();
    assertThat(respuesta.getResponse().getHeader(HttpHeaders.CONTENT_DISPOSITION)).contains("attachment", "calificaciones-1A.xlsx");

    try (Workbook libro = new XSSFWorkbook(new ByteArrayInputStream(respuesta.getResponse().getContentAsByteArray()))) {
        assertThat(libro.getSheetName(0)).isEqualTo("Resumen");
        assertThat(libro.getSheetName(1)).isEqualTo("Detalle");

        Sheet resumen = libro.getSheet("Resumen");
        assertThat(resumen.getRow(0).getCell(1).getStringCellValue()).isEqualTo("Alumno");
        // Encabezado (fila 0), un renglón por alumno y el promedio del grupo
        assertThat(resumen.getLastRowNum()).isEqualTo(alumnos.countByGradoAndGrupo(1, "A") + 1);
        var evaluador = libro.getCreationHelper().createFormulaEvaluator();
        var general = resumen.getRow(1).getCell(7);
        assertThat(general.getCellType()).isEqualTo(CellType.FORMULA);
        assertThat(evaluador.evaluate(general).getNumberValue()).isBetween(0.0, 10.0);
    }
}
```

```consola
$ ./gradlew test --tests '*ExcelTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
ExcelTest > elLibroTraeUnRenglonPorAlumnoConFormulasQueCalculan() PASSED
ExcelTest > unDocenteNoDescargaElGrupoDeOtro() PASSED
BUILD SUCCESSFUL in 6s
```

> [!resumen] En resumen
>
> Apache POI arma un `.xlsx` con `XSSFWorkbook`: libro → hojas → filas → celdas (contadas desde 0). Los números van como números, los totales como **fórmulas** (en inglés y sin `=`), los estilos se crean una vez, y el formato condicional, los filtros y los paneles inmovilizados hacen que la hoja sea cómoda de usar. Se responde con `attachment`, y la exportación respeta los mismos permisos que la pantalla de la que sale.

> [!ejercicio] Retos
>
> 1. Agrega una tercera hoja, «Reprobados», con solo los alumnos que tienen alguna materia con promedio menor a 6.
> 2. Pon una **fila de título** arriba («Calificaciones de 1.° A, ciclo 2026-2027») combinando celdas con `addMergedRegion`.
> 3. Exporta la **lista de alumnos** con sus datos (matrícula, nombre, nacimiento) en otra ruta `/alumnos/exportar.xlsx`. ¿A quién le toca verla y cómo lo decides?
> 4. Haz el camino contrario: **importar** calificaciones desde un `.xlsx` con `WorkbookFactory.create(inputStream)`, igual que la importación del CSV, con vista previa. ¿Qué cambia respecto al CSV?
> 5. Cambia a `SXSSFWorkbook` y exporta 100 000 filas de prueba. Mide la memoria que usa cada uno.

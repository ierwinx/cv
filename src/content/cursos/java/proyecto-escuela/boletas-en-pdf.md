---
titulo: "Boletas en PDF"
resumen: "La boleta oficial de cada alumno con OpenPDF: encabezado de la escuela, datos del alumno, tabla de calificaciones con promedios y reprobatorias en rojo, firma y fecha. La de un alumno, o las de todo un grupo en un solo PDF de una página por alumno, protegidas con los mismos permisos que las páginas."
minutos: 25
orden: 9
---

Al final de cada periodo, la escuela imprime una boleta por alumno. Con lo que ya tienes, es reunir dos piezas: la tabla de calificaciones de la lección 7 (`TablaCalificaciones`) y lo que aprendiste en [Generar PDF](/cursos/java/spring/generar-pdf.html) con la agenda.

## La dependencia

```kotlin title="build.gradle.kts" en="escuela@l09" fragmento
implementation("com.github.librepdf:openpdf:4.0.0")
```

## El servicio

Una boleta tiene cuatro partes: el encabezado con el nombre de la escuela y el ciclo, los datos del alumno, la tabla de calificaciones y la firma con la fecha.

```java title="src/main/java/com/tunombre/escuela/servicio/BoletaServicio.java" en="escuela@l09"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.config.EscuelaPropiedades;
import com.tunombre.escuela.modelo.Alumno;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Las boletas de calificaciones en PDF: la de un alumno, o las de todo un grupo (una por página). */
@Service
@Transactional(readOnly = true)
public class BoletaServicio {

    private static final Color AZUL = new Color(0x1d, 0x4e, 0x89);
    private static final Color CLARO = new Color(0xe8, 0xf0, 0xfa);
    private static final Color ROJO = new Color(0xc6, 0x28, 0x28);
    private static final Font ESCUELA = new Font(Font.HELVETICA, 16, Font.BOLD, AZUL);
    private static final Font TITULO = new Font(Font.HELVETICA, 12, Font.BOLD);
    private static final Font ENCABEZADO = new Font(Font.HELVETICA, 10, Font.BOLD, Color.WHITE);
    private static final Font ETIQUETA = new Font(Font.HELVETICA, 10, Font.BOLD);
    private static final Font NORMAL = new Font(Font.HELVETICA, 10);
    private static final Font REPROBADA = new Font(Font.HELVETICA, 10, Font.BOLD, ROJO);
    private static final Font PEQUENA = new Font(Font.HELVETICA, 8, Font.NORMAL, Color.GRAY);
    private static final BigDecimal MINIMA_APROBATORIA = new BigDecimal("6.0");
    private static final DateTimeFormatter FECHA =
            DateTimeFormatter.ofPattern("d 'de' MMMM 'de' yyyy", Locale.of("es", "MX"));

    private final AlumnoServicio alumnos;
    private final CalificacionServicio calificaciones;
    private final EscuelaPropiedades escuela;
    private final Clock reloj;

    public BoletaServicio(AlumnoServicio alumnos, CalificacionServicio calificaciones, EscuelaPropiedades escuela,
                          Clock reloj) {
        this.alumnos = alumnos;
        this.calificaciones = calificaciones;
        this.escuela = escuela;
        this.reloj = reloj;
    }

    public byte[] deAlumno(Long id) {
        return pdf(List.of(alumnos.obtener(id)));
    }

    public byte[] deGrupo(int grado, String grupo) {
        List<Alumno> delGrupo = alumnos.listaDelGrupo(grado, grupo);
        if (delGrupo.isEmpty()) {
            throw new NoEncontradoException("El grupo " + grado + "° " + grupo + " no tiene alumnos");
        }
        return pdf(delGrupo);
    }

    private byte[] pdf(List<Alumno> lista) {
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        Document documento = new Document(PageSize.LETTER, 50, 50, 50, 50);
        PdfWriter.getInstance(documento, salida);
        documento.addTitle("Boleta de calificaciones");
        documento.open();
        for (int i = 0; i < lista.size(); i++) {
            if (i > 0) {
                documento.newPage();
            }
            escribir(documento, lista.get(i));
        }
        documento.close();
        return salida.toByteArray();
    }

    /** Una boleta: encabezado, datos del alumno, tabla de calificaciones y firma. */
    private void escribir(Document documento, Alumno alumno) {
        Paragraph nombreEscuela = new Paragraph(escuela.nombre(), ESCUELA);
        nombreEscuela.setAlignment(Element.ALIGN_CENTER);
        documento.add(nombreEscuela);
        Paragraph titulo = new Paragraph("Boleta de calificaciones · ciclo " + escuela.ciclo(), TITULO);
        titulo.setAlignment(Element.ALIGN_CENTER);
        titulo.setSpacingAfter(20);
        documento.add(titulo);

        PdfPTable datos = new PdfPTable(new float[] {1, 3});
        datos.setWidthPercentage(100);
        fila(datos, "Alumno", alumno.getApellidos() + ", " + alumno.getNombre());
        fila(datos, "Matrícula", alumno.getMatricula());
        fila(datos, "Grado y grupo", alumno.getGradoYGrupo());
        documento.add(datos);

        TablaCalificaciones tabla = calificaciones.tablaDe(alumno);
        PdfPTable notas = new PdfPTable(new float[] {4, 1, 1, 1, 1.4f});
        notas.setWidthPercentage(100);
        notas.setSpacingBefore(20);
        for (String encabezado : List.of("Materia", "1", "2", "3", "Promedio")) {
            PdfPCell celda = new PdfPCell(new Phrase(encabezado, ENCABEZADO));
            celda.setBackgroundColor(AZUL);
            celda.setPadding(6);
            celda.setHorizontalAlignment(encabezado.equals("Materia") ? Element.ALIGN_LEFT : Element.ALIGN_CENTER);
            notas.addCell(celda);
        }
        for (TablaCalificaciones.Renglon renglon : tabla.materias()) {
            notas.addCell(celda(new Phrase(renglon.materia().getNombre(), NORMAL), Element.ALIGN_LEFT, null));
            for (BigDecimal periodo : renglon.periodos()) {
                notas.addCell(numero(periodo, null));
            }
            notas.addCell(numero(renglon.promedio(), CLARO));
        }
        PdfPCell etiqueta = celda(new Phrase("Promedio general", ETIQUETA), Element.ALIGN_RIGHT, CLARO);
        etiqueta.setColspan(4);
        notas.addCell(etiqueta);
        notas.addCell(numero(tabla.promedioGeneral(), CLARO));
        documento.add(notas);

        documento.add(new Paragraph("Las calificaciones menores a 6.0 son reprobatorias.", PEQUENA));

        Paragraph firma = new Paragraph("______________________________\nDirección de la escuela", NORMAL);
        firma.setAlignment(Element.ALIGN_CENTER);
        firma.setSpacingBefore(60);
        documento.add(firma);
        Paragraph fecha = new Paragraph("Emitida el " + LocalDate.now(reloj).format(FECHA), PEQUENA);
        fecha.setAlignment(Element.ALIGN_CENTER);
        documento.add(fecha);
    }

    /** Una calificación centrada; en rojo si es reprobatoria, un guion si falta. */
    private static PdfPCell numero(BigDecimal valor, Color fondo) {
        Font fuente = valor != null && valor.compareTo(MINIMA_APROBATORIA) < 0 ? REPROBADA : NORMAL;
        return celda(new Phrase(valor == null ? "—" : valor.toPlainString(), fuente), Element.ALIGN_CENTER, fondo);
    }

    private static PdfPCell celda(Phrase texto, int alineacion, Color fondo) {
        PdfPCell celda = new PdfPCell(texto);
        celda.setHorizontalAlignment(alineacion);
        celda.setPadding(6);
        celda.setBorderColor(Color.LIGHT_GRAY);
        if (fondo != null) {
            celda.setBackgroundColor(fondo);
        }
        return celda;
    }

    private static void fila(PdfPTable tabla, String etiqueta, String valor) {
        PdfPCell izquierda = new PdfPCell(new Phrase(etiqueta, ETIQUETA));
        PdfPCell derecha = new PdfPCell(new Phrase(valor, NORMAL));
        for (PdfPCell celda : List.of(izquierda, derecha)) {
            celda.setBorder(PdfPCell.BOTTOM);
            celda.setBorderColor(Color.LIGHT_GRAY);
            celda.setPadding(5);
            tabla.addCell(celda);
        }
    }
}
```

Lo que conviene notar:

- **Las fuentes y los colores son constantes** al principio de la clase. Cambiar el azul de la escuela es cambiar una línea, y cada `Font` se crea una sola vez, no una por celda.
- **`deGrupo` reutiliza todo**: `pdf` recibe una lista de alumnos y escribe una boleta por cada uno, con **`documento.newPage()`** entre ellas. Así, imprimir las boletas de un grupo es imprimir un solo archivo.
- **Un grupo vacío es un 404**, no un PDF en blanco: `NoEncontradoException`, que ya sabe convertir `ManejoDeErrores`.
- **`PdfPTable(new float[] {4, 1, 1, 1, 1.4f})`**: los números son anchos **relativos**. La materia ocupa cuatro veces lo que un periodo, y el promedio un poco más, para que quepa la palabra.
- **`setColspan(4)`**: la celda "Promedio general" ocupa cuatro columnas, como en HTML.
- **Las calificaciones se comparan con `compareTo`**, nunca con `equals`: para `BigDecimal`, `new BigDecimal("6.0").equals(new BigDecimal("6"))` es `false` porque la escala es distinta. `compareTo` compara solo el valor.
- **`toPlainString()`** escribe el número tal cual (`9.5`), sin notación científica.
- **La fecha sale del reloj de la aplicación** (`LocalDate.now(reloj)`), en español con `Locale.of("es", "MX")`. En las pruebas se puede fijar el reloj y la boleta siempre dirá la misma fecha.

> [!nota] El servicio de boletas usa a otros servicios
>
> `BoletaServicio` no lee la base de datos directamente: pide los alumnos a `AlumnoServicio` y las calificaciones a `CalificacionServicio`. Así, las reglas (el orden de los alumnos, cómo se calcula un promedio) están en un solo lugar, y si un día cambian, la página del alumno y su boleta cambian juntas.

## El controlador

```java title="src/main/java/com/tunombre/escuela/controlador/BoletaControlador.java" en="escuela@l09"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.servicio.BoletaServicio;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;

@Controller
public class BoletaControlador {

    private final BoletaServicio boletas;

    public BoletaControlador(BoletaServicio boletas) {
        this.boletas = boletas;
    }

    /** La boleta de un alumno, para verla en el navegador. */
    @GetMapping("/alumnos/{id}/boleta.pdf")
    @PreAuthorize("@permisos.puedeVerAlumno(#id)")
    public ResponseEntity<byte[]> deAlumno(@PathVariable Long id) {
        return pdf(boletas.deAlumno(id), "boleta-" + id + ".pdf");
    }

    /** Las boletas de todo un grupo en un solo PDF, una por página, para imprimirlas. */
    @GetMapping("/calificaciones/{grado}/{grupo}/boletas.pdf")
    @PreAuthorize("@permisos.puedeVerGrupo(#grado, #grupo)")
    public ResponseEntity<byte[]> deGrupo(@PathVariable int grado, @PathVariable String grupo) {
        return pdf(boletas.deGrupo(grado, grupo), "boletas-" + grado + grupo + ".pdf");
    }

    private static ResponseEntity<byte[]> pdf(byte[] contenido, String nombre) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                // inline: el navegador lo muestra; con el nombre, por si se descarga
                .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.inline().filename(nombre).build().toString())
                .body(contenido);
    }
}
```

- **Los mismos permisos que las páginas**: la boleta de un alumno la ve quien puede ver al alumno, y las del grupo, quien tiene el grupo. Una boleta es información tan privada como la página del alumno; olvidar el `@PreAuthorize` aquí sería dejar una puerta abierta.
- **`ResponseEntity<byte[]>`** permite elegir el tipo (`application/pdf`) y los encabezados de la respuesta.
- **`ContentDisposition.inline()`** le pide al navegador que lo muestre en lugar de descargarlo, y `filename` le da nombre si alguien lo guarda. `ContentDisposition` arma el encabezado con el formato correcto, incluso si el nombre tuviera acentos.
- La ruta de las boletas del grupo vive dentro de `/calificaciones/{grado}/{grupo}`, junto a la captura.

Los enlaces van en la página del alumno y en la de captura:

```html title="src/main/resources/templates/alumnos/detalle.html" en="escuela@l09" fragmento
<a th:href="@{/alumnos/{id}/boleta.pdf(id=${alumno.id})}" class="boton">Boleta en PDF</a>
```

```html title="src/main/resources/templates/calificaciones/captura.html" en="escuela@l09" fragmento
<p><a th:href="@{/calificaciones/{grado}/{grupo}/boletas.pdf(grado=${grado}, grupo=${grupo})}">Boletas del grupo en PDF</a></p>
```

## Probarlo

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt -D - -o boleta.pdf http://localhost:8080/alumnos/1/boleta.pdf | grep -E "HTTP|Content-Type|Content-Disposition"
HTTP/1.1 200
Content-Disposition: inline; filename="boleta-1.pdf"
X-Content-Type-Options: nosniff
Content-Type: application/pdf
$ head -c 8 boleta.pdf; echo
%PDF-2.0
$ curl -s -b galletas.txt -o grupo.pdf -w "%{http_code} %{content_type} %{size_download} bytes\n" http://localhost:8080/calificaciones/1/A/boletas.pdf
200 application/pdf 14486 bytes
$ grep -a -o "/Count [0-9]*" grupo.pdf
/Count 4
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/8/boleta.pdf
403
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/calificaciones/2/A/boletas.pdf
403
$ rm boleta.pdf grupo.pdf
```

Todo PDF empieza con `%PDF-` y la versión del formato. Dentro del archivo, `/Count` dice cuántas páginas tiene: el de 1° A, cuatro, una por alumno. Y Lucía no puede sacar la boleta de Héctor ni las de 2° A.

Abre `http://localhost:8080/alumnos/1/boleta.pdf` en el navegador (después de iniciar sesión) para ver la boleta de Ana: el nombre de la escuela en azul, sus datos, la tabla con encabezados azules y promedios sombreados, la nota sobre las reprobatorias, la línea de la firma y la fecha. La de Camila (`/alumnos/3/boleta.pdf`) tiene un 6.0, en el límite: sale en negro, porque 6.0 aprueba.

> [!resumen] En resumen
>
> La boleta reúne `TablaCalificaciones` y OpenPDF: párrafos con fuentes constantes, tablas con anchos relativos y `setColspan`, y `newPage()` para poner varias boletas en un solo PDF. El servicio de boletas usa a los otros servicios en lugar de repetir sus consultas. El controlador devuelve `ResponseEntity<byte[]>` con `application/pdf` y `Content-Disposition: inline`, y lleva los mismos `@PreAuthorize` que las páginas: un PDF es tan privado como la página de donde sale. Los `BigDecimal` se comparan con `compareTo`.

> [!ejercicio] Practica
>
> 1. Agrega al pie de cada boleta "Página 1 de 1" (pista: en [Generar PDF](/cursos/java/spring/generar-pdf.html) viste cómo poner el número de página con un evento).
> 2. Agrega el escudo de la escuela (una imagen en `src/main/resources/static/`) en el encabezado de la boleta.
> 3. Haz que la boleta del grupo se **descargue** con `attachment` en lugar de abrirse. ¿Cuándo conviene cada opción?

---
titulo: "Generar PDF"
resumen: "Crea PDF desde Java con OpenPDF: `Document`, `PdfWriter`, párrafos con fuentes y colores, tablas con `PdfPTable`, imágenes y número de página con un evento. Entrégalos desde un controlador como `application/pdf`, para verlos en el navegador o descargarlos."
minutos: 25
orden: 17
---

Un directorio impreso, una ficha para compartir, una boleta de calificaciones, una factura: tarde o temprano, toda aplicación necesita generar **PDF**. En esta lección la agenda tendrá dos: un **directorio** con todos los contactos y la **ficha** de cada uno, con su foto.

## ¿Con qué se hace un PDF en Java?

Hay dos caminos:

1. **Dibujarlo con código**: una biblioteca te da objetos como "párrafo", "tabla" o "imagen" y tú armas el documento. Las más usadas son **OpenPDF** (libre, LGPL/MPL, heredera de la versión libre de iText), iText (con licencia AGPL o comercial) y Apache PDFBox (más de bajo nivel).
2. **Convertir HTML a PDF**: escribes una plantilla HTML con CSS (¡incluso con Thymeleaf!) y una biblioteca como OpenHTMLtoPDF la convierte. Es cómodo si ya sabes HTML, aunque el CSS que entienden es limitado.

El curso usa **OpenPDF**: sin licencias complicadas, sin dependencias externas y con control total de cada línea. Si después necesitas el otro camino, las ideas (servicio que devuelve bytes, controlador que los entrega) son las mismas.

## La dependencia

```kotlin title="build.gradle.kts" en="agenda@l17" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-security")
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.thymeleaf.extras:thymeleaf-extras-springsecurity6")
	implementation("com.github.librepdf:openpdf:4.0.0")
	runtimeOnly("org.flywaydb:flyway-database-postgresql")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

OpenPDF no es parte de Spring, así que **sí** lleva versión. Desde su versión 3, sus clases están en los paquetes `org.openpdf.text` y `org.openpdf.text.pdf`. (En tutoriales viejos verás `com.lowagie.text`: es la misma biblioteca, antes de cambiar de paquete.)

## Las piezas de un PDF

Así se arma cualquier PDF con OpenPDF:

```java
ByteArrayOutputStream salida = new ByteArrayOutputStream();   // a dónde se escribe
Document documento = new Document(PageSize.LETTER, 50, 50, 50, 60);   // tamaño y márgenes
PdfWriter.getInstance(documento, salida);   // el documento se escribirá en "salida" como PDF
documento.open();
documento.add(new Paragraph("Hola"));   // contenido
documento.close();   // termina el PDF
byte[] pdf = salida.toByteArray();
```

- **`Document`** es el documento: el tamaño de página (`PageSize.LETTER`, `A4`, `A5`…) y los márgenes izquierdo, derecho, superior e inferior, en **puntos** (1 punto = 1/72 de pulgada; 72 puntos ≈ 2.54 cm).
- **`PdfWriter`** conecta el documento con un `OutputStream`. Aquí es un `ByteArrayOutputStream` (en memoria), porque el PDF irá en una respuesta HTTP; podría ser un `FileOutputStream` para guardarlo en disco.
- Entre `open()` y `close()` se **agregan elementos**, que fluyen de arriba hacia abajo y pasan solos a la página siguiente cuando no caben.

Los elementos más usados:

| Clase | Qué es |
| --- | --- |
| `Paragraph` | Un párrafo, con salto de línea al final |
| `Phrase` | Un texto sin salto, para meter en celdas o combinar |
| `Font` | Tipo de letra, tamaño, estilo y color |
| `PdfPTable` / `PdfPCell` | Una tabla y sus celdas |
| `Image` | Una imagen (PNG, JPG…) |

## El servicio

```java title="src/main/java/com/tunombre/agenda/servicio/PdfServicio.java" en="agenda@l17"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.modelo.Contacto;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Path;
import java.time.Clock;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.openpdf.text.Document;
import org.openpdf.text.Element;
import org.openpdf.text.Font;
import org.openpdf.text.Image;
import org.openpdf.text.PageSize;
import org.openpdf.text.Paragraph;
import org.openpdf.text.Phrase;
import org.openpdf.text.pdf.ColumnText;
import org.openpdf.text.pdf.PdfPCell;
import org.openpdf.text.pdf.PdfPTable;
import org.openpdf.text.pdf.PdfPageEventHelper;
import org.openpdf.text.pdf.PdfWriter;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Arma los PDF de la agenda con OpenPDF. */
@Service
@Transactional(readOnly = true)
public class PdfServicio {

    private static final Color VERDE = new Color(0x2f, 0x6f, 0x3e);
    private static final Color GRIS = new Color(0xf0, 0xf4, 0xf8);
    private static final Font TITULO = new Font(Font.HELVETICA, 20, Font.BOLD, VERDE);
    private static final Font ENCABEZADO = new Font(Font.HELVETICA, 10, Font.BOLD, Color.WHITE);
    private static final Font ETIQUETA = new Font(Font.HELVETICA, 10, Font.BOLD);
    private static final Font NORMAL = new Font(Font.HELVETICA, 10);
    private static final Font PEQUENA = new Font(Font.HELVETICA, 8, Font.NORMAL, Color.GRAY);
    private static final DateTimeFormatter FECHA =
            DateTimeFormatter.ofPattern("d 'de' MMMM 'de' yyyy", Locale.of("es", "MX"));

    private final ContactoServicio contactos;
    private final FotoServicio fotos;
    private final Clock reloj;

    public PdfServicio(ContactoServicio contactos, FotoServicio fotos, Clock reloj) {
        this.contactos = contactos;
        this.fotos = fotos;
        this.reloj = reloj;
    }

    /** Todos los contactos en una tabla, con número de página al pie. */
    public byte[] directorio() {
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        Document documento = new Document(PageSize.LETTER, 50, 50, 50, 60);
        PdfWriter escritor = PdfWriter.getInstance(documento, salida);
        escritor.setPageEvent(new PieDePagina());
        documento.addTitle("Directorio de contactos");
        documento.open();

        documento.add(new Paragraph("Directorio de contactos", TITULO));
        documento.add(new Paragraph("Generado el " + LocalDate.now(reloj).format(FECHA), PEQUENA));

        PdfPTable tabla = new PdfPTable(new float[] {3, 2, 3, 1.5f});
        tabla.setWidthPercentage(100);
        tabla.setSpacingBefore(15);
        tabla.setHeaderRows(1);
        for (String titulo : List.of("Nombre", "Teléfono", "Correo", "Grupo")) {
            PdfPCell celda = new PdfPCell(new Phrase(titulo, ENCABEZADO));
            celda.setBackgroundColor(VERDE);
            celda.setPadding(6);
            tabla.addCell(celda);
        }
        List<Contacto> todos = contactos.listar();
        for (int i = 0; i < todos.size(); i++) {
            Contacto c = todos.get(i);
            Color fondo = i % 2 == 0 ? Color.WHITE : GRIS;
            tabla.addCell(celda(c.getNombre(), fondo));
            tabla.addCell(celda(c.getTelefono(), fondo));
            tabla.addCell(celda(c.getCorreo(), fondo));
            tabla.addCell(celda(c.getGrupo() == null ? null : c.getGrupo().getNombre(), fondo));
        }
        documento.add(tabla);
        documento.add(new Paragraph(todos.size() + " contactos", PEQUENA));

        documento.close();
        return salida.toByteArray();
    }

    /** La ficha de un contacto, con su foto si tiene. */
    public byte[] ficha(Long id) {
        Contacto contacto = contactos.obtener(id);
        ByteArrayOutputStream salida = new ByteArrayOutputStream();
        Document documento = new Document(PageSize.A5, 40, 40, 40, 40);
        PdfWriter.getInstance(documento, salida);
        documento.addTitle(contacto.getNombre());
        documento.open();

        Optional<Path> foto = fotos.ruta(contacto);
        if (foto.isPresent()) {
            documento.add(imagen(foto.get()));
        }
        documento.add(new Paragraph(contacto.getNombre(), TITULO));

        PdfPTable datos = new PdfPTable(new float[] {1, 2});
        datos.setWidthPercentage(100);
        datos.setSpacingBefore(10);
        fila(datos, "Teléfono", contacto.getTelefono());
        fila(datos, "Correo", contacto.getCorreo());
        fila(datos, "Cumpleaños", contacto.getCumpleanos() == null ? null : contacto.getCumpleanos().format(FECHA));
        fila(datos, "Grupo", contacto.getGrupo() == null ? null : contacto.getGrupo().getNombre());
        documento.add(datos);

        documento.close();
        return salida.toByteArray();
    }

    private static PdfPCell celda(String texto, Color fondo) {
        PdfPCell celda = new PdfPCell(new Phrase(texto == null ? "—" : texto, NORMAL));
        celda.setBackgroundColor(fondo);
        celda.setPadding(5);
        celda.setBorderColor(Color.LIGHT_GRAY);
        return celda;
    }

    private static void fila(PdfPTable tabla, String etiqueta, String valor) {
        PdfPCell izquierda = new PdfPCell(new Phrase(etiqueta, ETIQUETA));
        PdfPCell derecha = new PdfPCell(new Phrase(valor == null ? "—" : valor, NORMAL));
        for (PdfPCell celda : List.of(izquierda, derecha)) {
            celda.setBorder(PdfPCell.BOTTOM);
            celda.setBorderColor(Color.LIGHT_GRAY);
            celda.setPadding(6);
            tabla.addCell(celda);
        }
    }

    private static Image imagen(Path archivo) {
        try {
            Image imagen = Image.getInstance(archivo.toString());
            imagen.scaleToFit(100, 100);
            imagen.setAlignment(Element.ALIGN_CENTER);
            return imagen;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Escribe "Página N" al pie de cada página, cuando la página ya está terminada. */
    private static class PieDePagina extends PdfPageEventHelper {

        @Override
        public void onEndPage(PdfWriter escritor, Document documento) {
            float centro = (documento.left() + documento.right()) / 2;
            ColumnText.showTextAligned(escritor.getDirectContent(), Element.ALIGN_CENTER,
                    new Phrase("Página " + escritor.getPageNumber(), PEQUENA), centro, documento.bottom() - 25, 0);
        }
    }
}
```

Recorrámoslo.

### Fuentes y colores

Las fuentes se definen una vez, como constantes. **`Font.HELVETICA`** es una de las 14 fuentes estándar de PDF (con Times, Courier y algunas más): todos los lectores de PDF la tienen, así que no hay que incrustar nada y el archivo pesa poco. Escriben bien el español (acentos, ñ, ¿, ¡). Para una fuente propia (la de tu marca, o para otros alfabetos), se carga un archivo `.ttf` con `FontFactory.register` y se incrusta en el PDF.

Los colores son `java.awt.Color`, en RGB: `new Color(0x2f, 0x6f, 0x3e)` es el mismo verde del CSS de la agenda.

### El directorio: una tabla

- **`new PdfPTable(new float[] {3, 2, 3, 1.5f})`**: cuatro columnas con anchos **relativos** (la de nombre mide el doble que la de teléfono…). `setWidthPercentage(100)` la estira a todo el ancho.
- **`setHeaderRows(1)`**: la primera fila es de encabezados y **se repite** en cada página si la tabla es larga. Detalles así son la razón de usar una biblioteca.
- Las celdas se agregan **de izquierda a derecha y de arriba hacia abajo**: cada cuatro `addCell`, empieza una fila nueva.
- Las filas se alternan entre blanco y gris con `i % 2`, como hiciste en la lista con `th:classappend`.
- Un valor `null` se muestra como raya, igual que en la página web.

### El número de página: un evento

¿Cómo escribir "Página 1" al pie, si no sabes cuántas páginas ocupará la tabla? Con un **evento de página**: una clase que extiende **`PdfPageEventHelper`** y que OpenPDF llama en momentos clave. `onEndPage` se ejecuta cada vez que una página se termina; ahí, **`ColumnText.showTextAligned`** escribe un texto en una posición exacta (en puntos, con el origen en la esquina **inferior** izquierda de la página).

Se registra con `escritor.setPageEvent(new PieDePagina())`. Es una clase anidada `private static`: solo la usa este servicio.

### La ficha: imagen y datos

- **`Image.getInstance(ruta)`** carga la foto del disco (por eso `FotoServicio` ganó un método `ruta` que devuelve dónde está, si existe). `scaleToFit(100, 100)` la reduce sin deformarla, y `setAlignment` la centra.
- Los datos van en una tabla de dos columnas **sin bordes** salvo el inferior (`setBorder(PdfPCell.BOTTOM)`), un truco común para alinear etiquetas y valores.
- La página es `A5` (media carta), más adecuada para una ficha.
- `documento.addTitle(…)` pone el título en las propiedades del PDF: es lo que muestra la pestaña del navegador.

## El controlador

```java title="src/main/java/com/tunombre/agenda/controlador/PdfControlador.java" en="agenda@l17"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.servicio.PdfServicio;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;

@Controller
@RequestMapping("/contactos")
public class PdfControlador {

    private final PdfServicio pdf;

    public PdfControlador(PdfServicio pdf) {
        this.pdf = pdf;
    }

    @GetMapping("/pdf")
    public ResponseEntity<byte[]> directorio() {
        return pdf("directorio.pdf", pdf.directorio());
    }

    @GetMapping("/{id}/pdf")
    public ResponseEntity<byte[]> ficha(@PathVariable Long id) {
        return pdf("contacto-" + id + ".pdf", pdf.ficha(id));
    }

    /** Un PDF que el navegador muestra (inline) y que, al guardarlo, se llama como nombreDeArchivo. */
    private static ResponseEntity<byte[]> pdf(String nombreDeArchivo, byte[] contenido) {
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.inline().filename(nombreDeArchivo).build().toString())
                .body(contenido);
    }
}
```

Es un controlador aparte, con su propio `@RequestMapping("/contactos")`: varios controladores pueden compartir el prefijo. ¿Y `/contactos/pdf` no choca con `/contactos/{id}`? No: cuando una ruta fija y un patrón coinciden, Spring elige siempre la más **específica**, la fija.

- **`ResponseEntity<byte[]>`**: el cuerpo son los bytes del PDF.
- **`MediaType.APPLICATION_PDF`** (`application/pdf`) le dice al navegador qué es.
- **`ContentDisposition.inline()`**: a diferencia del CSV, el navegador lo **muestra** en su visor de PDF; si la persona lo guarda, se llamará `directorio.pdf`. Con `attachment()`, se descargaría directo.

Y los enlaces, en la lista y en el detalle:

```html title="src/main/resources/templates/contactos/lista.html" en="agenda@l17" fragmento
<a th:href="@{/contactos/exportar}">Descargar en CSV</a>
<a th:href="@{/contactos/pdf}">Directorio en PDF</a>
```

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l17" fragmento
<p><a th:href="@{/contactos/{id}/pdf(id=${contacto.id})}">Ficha en PDF</a></p>
```

## Probarlo

En el navegador, entra a la lista y haz clic en "Directorio en PDF": se abre en el visor del navegador, con el título en verde, la fecha, la tabla con los encabezados en verde y las filas alternadas, y "Página 1" al pie. Sube una foto a un contacto y abre su "Ficha en PDF".

Con `curl` (primero se sube una foto, como en la lección anterior):

```consola
$ curl -s -u admin@agenda.local:admin123 -c galletas.txt http://localhost:8080/contactos/1 | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4 > token.txt
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -o /dev/null -w "%{http_code}\n" -F "_csrf=$(cat token.txt)" -F "foto=@ana.png" http://localhost:8080/contactos/1/foto
302
$ curl -s -u lectora@agenda.local:lectora123 -D - -o directorio.pdf http://localhost:8080/contactos/pdf
HTTP/1.1 200
Content-Disposition: inline; filename="directorio.pdf"
X-Content-Type-Options: nosniff
X-XSS-Protection: 0
Cache-Control: no-cache, no-store, max-age=0, must-revalidate
Pragma: no-cache
Expires: 0
X-Frame-Options: DENY
Content-Type: application/pdf
Content-Length: 10845
Date: Thu, 10 Dec 2026 22:04:08 GMT
$ file directorio.pdf
directorio.pdf: PDF document, version 2.0, 1 pages (zip deflate encoded)
$ curl -s -u lectora@agenda.local:lectora123 -o ficha.pdf http://localhost:8080/contactos/1/pdf; file ficha.pdf
ficha.pdf: PDF document, version 2.0, 1 pages (zip deflate encoded)
$ curl -s -o /dev/null -w "%{http_code}\n" -u lectora@agenda.local:lectora123 http://localhost:8080/contactos/99/pdf
404
```

`file` confirma que son PDF de verdad. Ábrelos con `open directorio.pdf` en macOS (o `xdg-open` en Linux, `start` en Windows). Y una ficha de un contacto que no existe da 404: `PdfServicio` usa `contactos.obtener(id)`, y su `NoEncontradoException` la atiende el `@ControllerAdvice` de siempre.

> [!consejo] PDF grandes
>
> Aquí el PDF se arma completo en memoria (`ByteArrayOutputStream`) antes de enviarlo. Para un directorio de miles de páginas, conviene escribirlo **directo** a la respuesta: el método del controlador recibe un `HttpServletResponse`, pone los encabezados y le pasa `response.getOutputStream()` al `PdfWriter`. Así nunca está entero en memoria.

> [!resumen] En resumen
>
> OpenPDF (`com.github.librepdf:openpdf`, paquete `org.openpdf.text`) arma PDF con código: un `Document` con tamaño y márgenes, un `PdfWriter` que lo escribe en un `OutputStream`, y entre `open()` y `close()`, elementos como `Paragraph`, `PdfPTable`/`PdfPCell` e `Image`, con `Font` y `Color`. Lo que va en cada página (como el número) se hace con un `PdfPageEventHelper`. El servicio devuelve los bytes y el controlador los entrega como `ResponseEntity<byte[]>` con `application/pdf` y `Content-Disposition` `inline` (verlo) o `attachment` (descargarlo).

> [!ejercicio] Practica
>
> 1. Agrega al pie de cada página del directorio, a la derecha, la fecha de generación.
> 2. Haz que el directorio agrupe los contactos por grupo: un subtítulo con el nombre del grupo y su tabla debajo.
> 3. Genera un PDF de "Cumpleaños del mes" con los contactos de `cumpleanerosDelMes()`.
> 4. Cambia el directorio a `attachment` y comprueba la diferencia en el navegador. ¿Cuál prefieres para cada caso?

---
titulo: "Fotos en la ficha y en la boleta"
resumen: "El alumno ahora tiene cara: un formulario con `enctype=\"multipart/form-data\"`, el tipo de imagen reconocido por sus primeros bytes, un nombre al azar en el disco, el límite de 2 MB con su página `413`, la imagen con `ETag` y `304`, y la foto dentro del PDF de la boleta con OpenPDF."
minutos: 35
orden: 1
---

Hasta ahora la ficha de un alumno es una tabla de texto. En esta lección le pones **foto**, tanto en la página como en la boleta en PDF. Ya conoces la idea de [subir y descargar archivos](/cursos/java/spring/subir-y-descargar-archivos.html) y la de [las fotos en la API](/cursos/java/api-a-fondo/fotos-de-los-alumnos.html); aquí las llevas a la aplicación web, con tres diferencias: el archivo llega de un **formulario HTML**, los errores se muestran **en la página** en vez de como JSON, y la imagen también tiene que salir en un **PDF**.

| Método | Dirección | Quién | Qué hace |
| --- | --- | --- | --- |
| `GET` | `/alumnos/1/foto` | quien puede ver al alumno | La imagen |
| `POST` | `/alumnos/1/foto` | la dirección | Pone o cambia la foto |
| `POST` | `/alumnos/1/foto/quitar` | la dirección | La quita |

Un formulario HTML solo sabe hacer `GET` y `POST`, por eso «quitar» es otro `POST` y no un `DELETE`.

## La columna y la carpeta

```sql title="src/main/resources/db/migration/V3__fotos.sql" en="escuela@l12"
-- El nombre del archivo de la foto de cada alumno (null si no tiene). El archivo vive en disco, no en la base
ALTER TABLE alumnos ADD COLUMN foto VARCHAR(60);
```

Es la migración `V3`: Flyway ya aplicó la `V1` (el esquema) y la `V2` (los tokens de recuperación). En la base solo va el **nombre** del archivo; la imagen vive en una carpeta del disco. Para la carpeta, una propiedad más en `EscuelaPropiedades`, que Spring convierte solo en un `Path`:

```java title="src/main/java/com/tunombre/escuela/config/EscuelaPropiedades.java" en="escuela@l12" fragmento
@NotBlank String remitente,
@NotNull Path fotos,
```

```properties title="src/main/resources/application.properties" en="escuela@l12" fragmento
# Las fotos de los alumnos: en qué carpeta y de qué tamaño (más grande, 413 Payload Too Large)
escuela.fotos=fotos
spring.servlet.multipart.max-file-size=2MB
spring.servlet.multipart.max-request-size=3MB
```

`max-file-size` es lo más que puede pesar un archivo; `max-request-size`, la petición completa. La carpeta `fotos/` se agrega a `.gitignore`: son datos de los usuarios, no código. Y `Alumno` guarda el nombre:

```java title="src/main/java/com/tunombre/escuela/modelo/Alumno.java" en="escuela@l12" fragmento
/** El nombre del archivo de su foto, o null si no tiene. */
private String foto;
```

## Qué es una foto

El nombre de un archivo (`ana.png`) y su `Content-Type` los escribe **quien lo sube**. Lo único confiable es el contenido: cada formato empieza con unos bytes fijos, su **número mágico**.

```java title="src/main/java/com/tunombre/escuela/archivos/TipoDeImagen.java" en="escuela@l12"
package com.tunombre.escuela.archivos;

import java.util.Arrays;
import java.util.Optional;
import org.springframework.http.MediaType;

/**
 * Las imágenes que se aceptan, reconocidas por sus primeros bytes (su "número mágico"), no por el nombre
 * del archivo ni por el Content-Type que manda el cliente: esos dos los escribe quien sube el archivo.
 */
public enum TipoDeImagen {
    JPEG(MediaType.IMAGE_JPEG, "jpg"),
    PNG(MediaType.IMAGE_PNG, "png"),
    WEBP(MediaType.parseMediaType("image/webp"), "webp");

    private static final byte[] FIRMA_JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
    private static final byte[] FIRMA_PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};

    private final MediaType tipo;
    private final String extension;

    TipoDeImagen(MediaType tipo, String extension) {
        this.tipo = tipo;
        this.extension = extension;
    }

    public MediaType tipo() {
        return tipo;
    }

    public String extension() {
        return extension;
    }

    /** El tipo de imagen según los primeros 12 bytes del archivo, o vacío si no es ninguna de las aceptadas. */
    public static Optional<TipoDeImagen> reconocer(byte[] inicio) {
        if (empiezaCon(inicio, FIRMA_JPEG)) {
            return Optional.of(JPEG);
        }
        if (empiezaCon(inicio, FIRMA_PNG)) {
            return Optional.of(PNG);
        }
        // WebP: "RIFF", 4 bytes con el tamaño y luego "WEBP"
        if (inicio.length >= 12 && new String(inicio, 0, 4).equals("RIFF") && new String(inicio, 8, 4).equals("WEBP")) {
            return Optional.of(WEBP);
        }
        return Optional.empty();
    }

    /** Por la extensión del nombre guardado (que puso la aplicación, no el cliente). */
    public static TipoDeImagen deArchivo(String nombre) {
        return Arrays.stream(values()).filter(t -> nombre.endsWith("." + t.extension)).findFirst().orElseThrow();
    }

    private static boolean empiezaCon(byte[] datos, byte[] firma) {
        return datos.length >= firma.length && Arrays.equals(datos, 0, firma.length, firma, 0, firma.length);
    }
}
```

- `reconocer` mira los primeros bytes (JPEG: `FF D8 FF`; PNG: `89 50 4E 47…`; WebP: `RIFF`, cuatro bytes y `WEBP`) y devuelve un `Optional`, vacío si no es ninguno.
- `deArchivo` hace lo contrario: del nombre guardado (que puso la aplicación) saca el tipo para responder con el `Content-Type` correcto.

Y una excepción propia, cuyo mensaje es para quien subió el archivo:

```java title="src/main/java/com/tunombre/escuela/archivos/ArchivoInvalidoException.java" en="escuela@l12"
package com.tunombre.escuela.archivos;

/** El archivo que llegó no es de un tipo que se acepte. El mensaje es para quien lo subió. */
public class ArchivoInvalidoException extends RuntimeException {

    public ArchivoInvalidoException(String mensaje) {
        super(mensaje);
    }
}
```

> [!aviso] Reconocer el tipo no es revisar la imagen
>
> Los primeros bytes dicen qué formato **dice ser** el archivo, no que sea una imagen sana. Para algo más estricto se abre con `ImageIO.read` y se vuelve a guardar: se descarta lo que traiga escondido y se le quitan los datos de ubicación (EXIF) de las fotos de celular.

## La carpeta de fotos

```java title="src/main/java/com/tunombre/escuela/archivos/CarpetaDeFotos.java" en="escuela@l12"
package com.tunombre.escuela.archivos;

import com.tunombre.escuela.config.EscuelaPropiedades;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

/** La carpeta del disco donde viven las fotos. Solo sabe de archivos, no de alumnos. */
@Component
public class CarpetaDeFotos {

    private final Path carpeta;

    public CarpetaDeFotos(EscuelaPropiedades escuela) throws IOException {
        this.carpeta = Files.createDirectories(escuela.fotos().toAbsolutePath().normalize());
    }

    /** Guarda el contenido con un nombre nuevo, al azar, y lo devuelve. */
    public String guardar(InputStream contenido, String extension) {
        String nombre = UUID.randomUUID() + "." + extension;
        try {
            Files.copy(contenido, carpeta.resolve(nombre));
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo guardar la foto", e);
        }
        return nombre;
    }

    public Resource leer(String nombre) {
        return new FileSystemResource(carpeta.resolve(nombre));
    }

    public Path ruta(String nombre) {
        return carpeta.resolve(nombre);
    }

    public void borrar(String nombre) {
        if (nombre == null) {
            return;
        }
        try {
            Files.deleteIfExists(carpeta.resolve(nombre));
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo borrar la foto " + nombre, e);
        }
    }
}
```

- **El nombre lo pone la aplicación**, al azar (`UUID`). Nunca uses el nombre que manda el cliente para escribir en el disco: `../../application.properties` también es un nombre de archivo.
- **`FileSystemResource`** es un archivo que Spring sabe mandar como respuesta sin cargarlo completo en memoria.
- `CarpetaDeFotos` solo sabe de archivos, no de alumnos; por eso la usan sin enredos el servicio de fotos y, más abajo, la boleta.

## Las reglas

```java title="src/main/java/com/tunombre/escuela/archivos/FotoServicio.java" en="escuela@l12"
package com.tunombre.escuela.archivos;

import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.servicio.AlumnoServicio;
import com.tunombre.escuela.servicio.NoEncontradoException;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Optional;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

/** Las reglas de las fotos de los alumnos: qué se acepta, qué nombre lleva y qué pasa con la anterior. */
@Service
@Transactional(readOnly = true)
public class FotoServicio {

    /** Lo que hace falta para responder con una foto. La etiqueta (ETag) cambia cada vez que cambia la foto. */
    public record Foto(Resource contenido, MediaType tipo, String etiqueta) {}

    private final AlumnoServicio alumnos;
    private final CarpetaDeFotos carpeta;

    public FotoServicio(AlumnoServicio alumnos, CarpetaDeFotos carpeta) {
        this.alumnos = alumnos;
        this.carpeta = carpeta;
    }

    public Foto obtener(Long alumnoId) {
        Alumno alumno = alumnos.obtener(alumnoId);
        if (alumno.getFoto() == null) {
            throw new NoEncontradoException(alumno.getNombreCompleto() + " no tiene foto");
        }
        String nombre = alumno.getFoto();
        return new Foto(carpeta.leer(nombre), TipoDeImagen.deArchivo(nombre).tipo(), nombre);
    }

    /** Dónde está la foto en el disco, para la boleta. Vacío si el alumno no tiene o el archivo se perdió. */
    public Optional<Path> ruta(Alumno alumno) {
        return Optional.ofNullable(alumno.getFoto()).map(carpeta::ruta).filter(Files::exists);
    }

    /** Guarda la foto nueva y borra la anterior. */
    @Transactional
    public void guardar(Long alumnoId, MultipartFile archivo) {
        Alumno alumno = alumnos.obtener(alumnoId);
        if (archivo.isEmpty()) {
            throw new ArchivoInvalidoException("Elige una imagen");
        }
        TipoDeImagen tipo = TipoDeImagen.reconocer(primerosBytes(archivo))
                .orElseThrow(() -> new ArchivoInvalidoException("La foto debe ser JPEG, PNG o WebP"));
        String anterior = alumno.getFoto();
        try (InputStream contenido = archivo.getInputStream()) {
            // Un nombre nuevo cada vez: la etiqueta cambia y nadie se queda con la foto vieja en su caché
            alumno.setFoto(carpeta.guardar(contenido, tipo.extension()));
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo leer la foto", e);
        }
        carpeta.borrar(anterior);
    }

    @Transactional
    public void quitar(Long alumnoId) {
        Alumno alumno = alumnos.obtener(alumnoId);
        carpeta.borrar(alumno.getFoto());
        alumno.setFoto(null);
    }

    /** Los primeros 12 bytes bastan para reconocer el tipo. */
    private static byte[] primerosBytes(MultipartFile archivo) {
        try (InputStream contenido = archivo.getInputStream()) {
            return contenido.readNBytes(12);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo leer la foto", e);
        }
    }
}
```

- Para reconocer el tipo bastan los primeros **12 bytes**: no hace falta leer los 2 MB.
- **Un nombre nuevo cada vez** que cambia la foto, y después se borra la anterior. El nombre sirve de etiqueta para la caché (abajo).
- `ruta` le sirve a la boleta: la foto en el disco, si existe.

> [!aviso] Los archivos no se deshacen
>
> `@Transactional` deshace lo que se hizo **en la base de datos** si algo falla; un archivo escrito en el disco **se queda**. Por eso el orden: primero se valida, luego se escribe el archivo nuevo, luego se cambia la columna y al final se borra el viejo. Si algo falla después de escribir el nuevo, queda un archivo huérfano (estorba, pero no rompe nada); si se borrara el viejo antes y algo fallara, el alumno apuntaría a un archivo que ya no existe.

## El controlador

```java title="src/main/java/com/tunombre/escuela/controlador/FotoControlador.java" en="escuela@l12"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.archivos.ArchivoInvalidoException;
import com.tunombre.escuela.archivos.FotoServicio;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/** La foto de un alumno: verla (quien puede ver al alumno), ponerla y quitarla (la dirección). */
@Controller
@PreAuthorize("@permisos.puedeVerAlumno(#id)")
public class FotoControlador {

    private final FotoServicio fotos;

    public FotoControlador(FotoServicio fotos) {
        this.fotos = fotos;
    }

    /** La imagen, con su ETag: si el navegador ya la tiene y la manda en If-None-Match, la respuesta es 304 sin imagen. */
    @GetMapping("/alumnos/{id}/foto")
    public ResponseEntity<Resource> ver(@PathVariable Long id) {
        FotoServicio.Foto foto = fotos.obtener(id);
        return ResponseEntity.ok()
                .contentType(foto.tipo())
                .eTag(foto.etiqueta())
                // Solo el navegador de quien la pidió la guarda, y debe preguntar antes de reusarla
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(foto.contenido());
    }

    /** Llega de un formulario con enctype="multipart/form-data" y un campo llamado "archivo". */
    @PostMapping("/alumnos/{id}/foto")
    public String poner(@PathVariable Long id, @RequestParam("archivo") MultipartFile archivo,
                        RedirectAttributes redireccion) {
        try {
            fotos.guardar(id, archivo);
            redireccion.addFlashAttribute("aviso", "Se guardó la foto");
        } catch (ArchivoInvalidoException e) {
            redireccion.addFlashAttribute("alerta", e.getMessage());
        }
        return "redirect:/alumnos/" + id;
    }

    @PostMapping("/alumnos/{id}/foto/quitar")
    public String quitar(@PathVariable Long id, RedirectAttributes redireccion) {
        fotos.quitar(id);
        redireccion.addFlashAttribute("aviso", "Se quitó la foto");
        return "redirect:/alumnos/" + id;
    }
}
```

- **`@PreAuthorize` en la clase**: la misma regla de [seguridad](/cursos/java/proyecto-escuela/docentes-y-grupos.html) de siempre, `@permisos.puedeVerAlumno(#id)`, vale para los tres métodos. Un docente no ve la foto de un alumno de otro grupo. Quién **sube** fotos lo dice `SeguridadConfig`: todo `POST` a `/alumnos/**` es de la dirección.
- **`eTag(...)`**: la etiqueta de esta versión de la foto. El navegador la guarda y la próxima vez pregunta `If-None-Match: "<etiqueta>"`; si sigue siendo la misma, Spring responde **`304 Not Modified`** sin cuerpo y el navegador usa la que ya tenía. Como el nombre cambia con cada foto, la etiqueta también.
- **`Cache-Control: no-cache, private`**: `private` porque la foto de un alumno no debe quedarse en un servidor intermedio; `no-cache` no es «no guardar», es «pregunta antes de reusarla».
- **`@RequestParam("archivo") MultipartFile`**: el campo `archivo` del formulario.
- Si el archivo no sirve, el controlador **no** lanza un error: guarda el mensaje como atributo *flash* (`alerta`) y redirige a la ficha. El patrón *Post/Redirect/Get* de siempre, con un mensaje de error en vez de uno de éxito.

## El formulario

```html title="src/main/resources/templates/alumnos/detalle.html" en="escuela@l12" fragmento
<div class="ficha">
    <div class="foto">
        <img th:if="${alumno.foto}" th:src="@{/alumnos/{id}/foto(id=${alumno.id})}"
             th:alt="|Foto de ${alumno.nombreCompleto}|" width="150" height="150">
        <span th:unless="${alumno.foto}" class="sin-foto" aria-hidden="true"
              th:text="${#strings.substring(alumno.nombre, 0, 1) + #strings.substring(alumno.apellidos, 0, 1)}">AL</span>

        <div sec:authorize="hasRole('ADMIN')">
            <form method="post" enctype="multipart/form-data" th:action="@{/alumnos/{id}/foto(id=${alumno.id})}">
                <input type="file" name="archivo" accept="image/jpeg,image/png,image/webp" required
                       aria-label="Foto del alumno">
                <button class="secundario">Subir foto</button>
            </form>
            <form method="post" th:if="${alumno.foto}" th:action="@{/alumnos/{id}/foto/quitar(id=${alumno.id})}">
                <button class="peligro">Quitar foto</button>
            </form>
        </div>
```

Dos detalles que no se pueden olvidar:

- **`enctype="multipart/form-data"`**: sin él, el navegador manda solo el **nombre** del archivo, no su contenido.
- **`th:action`**: es lo que hace que Thymeleaf agregue el token CSRF. En un formulario con `enctype` multipart también viaja, como un campo más.
- `accept` y `required` son una ayuda para el usuario, **no una defensa**: quien use `curl` se los salta. La defensa es `TipoDeImagen`.

Cuando el alumno no tiene foto, se muestra un cuadro con sus iniciales; es solo CSS (`.sin-foto`), sin imagen.

## El archivo muy grande

Si llega algo de más de 2 MB, Spring ni siquiera llama al controlador: lanza `MaxUploadSizeExceededException`. El `ManejoDeErrores` de la aplicación la convierte en una página con el código HTTP correcto, **413 Content Too Large**:

```java title="src/main/java/com/tunombre/escuela/controlador/ManejoDeErrores.java" en="escuela@l12" fragmento
/** Se subió un archivo de más de 2 MB (spring.servlet.multipart.max-file-size): 413 Content Too Large. */
@ExceptionHandler(MaxUploadSizeExceededException.class)
@ResponseStatus(HttpStatus.CONTENT_TOO_LARGE)
public String archivoMuyGrande(Model modelo) {
    modelo.addAttribute("escuela", escuela);
    return "error/413";
}
```

## La foto en la boleta

La boleta de [la lección del PDF](/cursos/java/proyecto-escuela/boletas-en-pdf.html) tiene una tabla con los datos del alumno. Ahora esa tabla va en la izquierda de **otra tabla** de dos columnas, y la foto en la derecha:

```java title="src/main/java/com/tunombre/escuela/servicio/BoletaServicio.java" en="escuela@l12" fragmento
/** Los datos del alumno a la izquierda y su foto a la derecha; sin foto, solo los datos. */
private PdfPTable conFoto(PdfPTable datos, Alumno alumno) {
    Path ruta = fotos.ruta(alumno).orElse(null);
    if (ruta == null) {
        return datos;
    }
    try {
        Image foto = Image.getInstance(ruta.toString());
        foto.scaleToFit(90, 110);
        PdfPTable fila = new PdfPTable(new float[] {4, 1.2f});
        fila.setWidthPercentage(100);
        PdfPCell izquierda = new PdfPCell(datos);
        izquierda.setBorder(PdfPCell.NO_BORDER);
        PdfPCell derecha = new PdfPCell(foto);
        derecha.setBorder(PdfPCell.NO_BORDER);
        derecha.setHorizontalAlignment(Element.ALIGN_RIGHT);
        fila.addCell(izquierda);
        fila.addCell(derecha);
        return fila;
    } catch (IOException e) {
        throw new UncheckedIOException("No se pudo leer la foto de " + alumno.getMatricula(), e);
    }
}
```

- **`Image.getInstance(ruta)`** lee la imagen y la incrusta en el PDF.
- **`scaleToFit(90, 110)`** la reduce para que quepa, sin deformarla.
- Una tabla dentro de una celda (`new PdfPCell(datos)`) es la forma normal de armar una disposición en OpenPDF.
- Un alumno sin foto, o cuyo archivo se perdió, sale con su boleta de siempre.

## Pruébalo

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ echo "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/q842iQAAAABJRU5ErkJggg==" | base64 -d > ana.png
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/alumnos/1 | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/1/foto
404
$ curl -s -b galletas.txt -F "_csrf=$TOKEN" -F "archivo=@ana.png;type=image/png" -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/alumnos/1/foto
302 http://localhost:8080/alumnos/1
$ curl -s -b galletas.txt http://localhost:8080/alumnos/1 | grep -E 'class="aviso"|<img'
        <p class="aviso">Se guardó la foto</p>
                <img src="/alumnos/1/foto"
$ curl -s -b galletas.txt -D - -o /dev/null http://localhost:8080/alumnos/1/foto | tr -d '\r' | grep -iE "^(HTTP|content-type|etag|cache-control)"
HTTP/1.1 200
Cache-Control: no-cache, private
ETag: "217ede4e-3789-418b-aff1-0cdf5e998753.png"
Content-Type: image/png
$ ETAG=$(curl -s -b galletas.txt -D - -o /dev/null http://localhost:8080/alumnos/1/foto | tr -d '\r' | grep -i '^etag' | cut -d' ' -f2)
$ curl -s -b galletas.txt -H "If-None-Match: $ETAG" -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/1/foto
304
$ curl -s -b galletas.txt -o boleta.pdf http://localhost:8080/alumnos/1/boleta.pdf && grep -a -c "/Image" boleta.pdf
1
$ echo "<script>alert(1)</script>" > falsa.png
$ curl -s -b galletas.txt -F "_csrf=$TOKEN" -F "archivo=@falsa.png;type=image/png" -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/alumnos/1/foto
302 http://localhost:8080/alumnos/1
$ curl -s -b galletas.txt http://localhost:8080/alumnos/1 | grep 'class="alerta"'
        <p class="alerta">La foto debe ser JPEG, PNG o WebP</p>
$ head -c 3000000 /dev/zero > grande.png
$ curl -s -b galletas.txt -F "_csrf=$TOKEN" -F "archivo=@grande.png;type=image/png" -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/1/foto
413
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/1/foto
200
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/8/foto
403
$ rm -rf ana.png falsa.png grande.png boleta.pdf fotos
```

Lo que muestra, de arriba abajo:

1. Sin foto, `GET …/foto` es un `404`: el alumno existe, la foto no.
2. La dirección sube `ana.png` y la respuesta es un **redirect** a la ficha (`302`).
3. La ficha que se abre después trae el aviso (*flash*) y la etiqueta `<img>`, y la imagen responde con su `Content-Type`, su `ETag` y `Cache-Control: no-cache, private`.
4. Con esa misma etiqueta en `If-None-Match`, el servidor contesta **`304`** y no manda la imagen.
5. El PDF de la boleta ya trae una imagen incrustada.
6. Un «PNG» que en realidad es HTML se rechaza **por su contenido**: el `POST` redirige igual, pero la ficha que se abre después trae la alerta (el mensaje *flash* viaja en la sesión y se muestra una sola vez).
7. Un archivo de 3 MB recibe **`413`**.
8. Lucía (docente de 1.° A) ve la foto de su alumno; la de uno de 2.° A, no: `403`.

## Las pruebas

Todo lo anterior queda como pruebas, con los datos de ejemplo y deshaciéndose al terminar cada una:

```java title="src/test/java/com/tunombre/escuela/FotosTest.java" en="escuela@l12" fragmento
void unHtmlDisfrazadoDeImagenSeRechaza() {
    Alumno ana = ana();
    byte[] html = "<script>alert(1)</script>".getBytes(StandardCharsets.UTF_8);

    assertThat(mvc.perform(multipart("/alumnos/{id}/foto", ana.getId()).file(archivo("ana.png", "image/png", html)).with(csrf())))
            .hasStatus(HttpStatus.FOUND)
            .flash().containsKey("alerta");

    assertThat(mvc.get().uri("/alumnos/{id}/foto", ana.getId())).hasStatus(HttpStatus.NOT_FOUND);
}
```

```consola
$ ./gradlew test --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
EscuelaApplicationTests > noSePuedeCalificarAUnAlumnoDeOtroGrupoCambiandoElId() PASSED
EscuelaApplicationTests > unaCapturaValidaSeGuarda() PASSED
EscuelaApplicationTests > unDocenteSoloVeLosAlumnosDeSusGrupos() PASSED
EscuelaApplicationTests > laBoletaEsUnPdf() PASSED
EscuelaApplicationTests > unDocenteNoEntraAUnGrupoAjeno() PASSED
EscuelaApplicationTests > unDocenteNoEntraALasPaginasDeLaDireccion() PASSED
EscuelaApplicationTests > unaCalificacionFueraDeRangoNoSeGuarda() PASSED
FotosTest > unHtmlDisfrazadoDeImagenSeRechaza() PASSED
FotosTest > laDireccionSubeUnaFotoYSeVeConSuEtiqueta() PASSED
FotosTest > unDocenteNoSubeFotosNiVeLasDeOtroGrupo() PASSED
FotosTest > laBoletaLlevaLaFoto() PASSED
TipoDeImagenTest > noSeDejaEngañarPorElNombreNiPorElContentType() PASSED
TipoDeImagenTest > reconoceLasTresImagenesPorSusPrimerosBytes() PASSED
CalificacionServicioTest > sinCalificacionesNoHayPromedio() PASSED
CalificacionServicioTest > elPromedioIgnoraLosPeriodosSinCalificarYRedondeaAUnDecimal() PASSED
RecuperacionServicioTest > unEnlaceVencidoNoSirve() PASSED
RecuperacionServicioTest > aUnCorreoQueNoExisteNoSeLeMandaNada() PASSED
RecuperacionServicioTest > unEnlaceSirveUnaSolaVez() PASSED
BUILD SUCCESSFUL in 10s
```

> [!resumen] En resumen
>
> Un formulario con `enctype="multipart/form-data"` sube la imagen a un `@RequestParam MultipartFile`. El tipo se reconoce por los **primeros bytes**, el nombre en el disco lo pone la aplicación, y el límite de tamaño (`413`) lo aplica Spring antes de llamar al controlador. La imagen se sirve con `ETag` y `304`, con la misma regla de permisos que la ficha, y se incrusta en el PDF con `Image.getInstance`. Los archivos no se deshacen con la transacción: valida primero, escribe, cambia la columna y borra el viejo al final.

> [!ejercicio] Retos
>
> 1. Muestra una **miniatura** de 40 px en la lista de alumnos. ¿Qué problema aparece si la lista tiene 10 fotos y cada una se pide con su propio `GET`? ¿Qué te ahorra el `304`?
> 2. Registra en la **bitácora** cuándo se pone o se quita una foto (agrega una `Accion` y publica un `Cambio`, como hace `AlumnoServicio`).
> 3. Con `ImageIO`, rechaza las imágenes de más de 4000 píxeles de ancho y reduce las demás a 600 píxeles antes de guardarlas.
> 4. Cuando se da de baja a un alumno, su foto sigue en el disco. Haz que `AlumnoServicio.eliminar` la borre **después** de borrar al alumno, y explica por qué en ese orden.
> 5. Permite que cada **docente** suba la foto de los alumnos de sus grupos (cambia la regla de `SeguridadConfig` y agrégale un `@PreAuthorize` al método).

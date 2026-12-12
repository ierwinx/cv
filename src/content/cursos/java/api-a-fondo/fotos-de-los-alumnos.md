---
titulo: "Fotos de los alumnos"
resumen: "Subir archivos a una API: `multipart/form-data` con `@RequestPart` y `MultipartFile`, el tipo reconocido por sus primeros bytes (no por el nombre), un nombre al azar en el disco, el límite de tamaño con `413`, y la descarga con `Resource`, `ETag` y `304 Not Modified`. Y por qué un archivo no se deshace con la transacción."
minutos: 35
orden: 1
---

En el control escolar ya subiste archivos desde un formulario ([Subir y descargar archivos](/cursos/java/spring/subir-y-descargar-archivos.html)). Ahora la API también tendrá fotos: cada alumno puede tener una, en su propia dirección.

| Método | Dirección | Qué hace |
| --- | --- | --- |
| `GET` | `/api/alumnos/1/foto` | La imagen (`image/png`, `image/jpeg`…) |
| `PUT` | `/api/alumnos/1/foto` | Pone o cambia la foto |
| `DELETE` | `/api/alumnos/1/foto` | La quita |

La foto es un **recurso dentro de otro**, como las calificaciones, pero no es JSON: es una imagen. Va con `PUT` porque el alumno tiene **una** foto: mandarla dos veces deja lo mismo que mandarla una.

## Cómo viaja un archivo

Un archivo no cabe bien en un JSON (habría que convertirlo a Base64, y crecería un tercio). Se manda como **`multipart/form-data`**, igual que en un formulario con `<input type="file">`: el cuerpo se divide en **partes**, cada una con su nombre, y aquí la parte se llamará `archivo`. Con `curl`, `-F "archivo=@ana.png"` arma esa petición.

## La columna

```sql title="src/main/resources/db/migration/V3__fotos.sql" en="escuela-api@l11"
-- El nombre del archivo de la foto de cada alumno (null si no tiene). El archivo vive en disco, no en la base
ALTER TABLE alumnos ADD COLUMN foto VARCHAR(60);
```

En la base se guarda solo el **nombre** del archivo; la imagen va en una carpeta del disco. Guardar imágenes dentro de la base (`BYTEA`) también funciona, pero la hace crecer, y con ella los respaldos. En `Alumno` hay un campo más, con su *getter* y su *setter*:

```java title="src/main/java/com/tunombre/escuelaapi/modelo/Alumno.java" en="escuela-api@l11" fragmento
/** El nombre del archivo de su foto en la carpeta de fotos, o null. */
private String foto;
```

Y la respuesta dice **dónde** está la foto, para que el cliente no tenga que armar la dirección:

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoRespuesta.java" en="escuela-api@l11" fragmento
public record AlumnoRespuesta(Long id, String matricula, String nombre, String apellidos,
                              LocalDate fechaNacimiento, int grado, String grupo, String foto) {

    /** foto: la dirección de su foto en la API, o null si no tiene. */
    public static AlumnoRespuesta de(Alumno alumno) {
        String foto = alumno.getFoto() == null ? null : "/api/alumnos/" + alumno.getId() + "/foto";
        return new AlumnoRespuesta(alumno.getId(), alumno.getMatricula(), alumno.getNombre(), alumno.getApellidos(),
                alumno.getFechaNacimiento(), alumno.getGrado(), alumno.getGrupo(), foto);
    }
}
```

Agregar un campo a una respuesta **no rompe** a los clientes que ya existían: el cliente del módulo anterior ignora los campos que no conoce. Quitar uno o cambiarle el tipo, sí (eso lo verás en [Versiones de la API](/cursos/java/api-a-fondo/versiones-de-la-api.html)).

## ¿Qué es una foto?

El nombre del archivo (`ana.jpg`) y el `Content-Type` de la parte los escribe **quien sube el archivo**: alguien puede mandar un programa llamado `foto.jpg`. Lo único confiable es el **contenido**. Cada formato empieza con unos bytes fijos, su **número mágico**: un JPEG con `FF D8 FF`, un PNG con `89 50 4E 47 0D 0A 1A 0A` (`.PNG` y unos caracteres de control), un WebP con `RIFF`, cuatro bytes y `WEBP`.

```java title="src/main/java/com/tunombre/escuelaapi/archivos/TipoDeImagen.java" en="escuela-api@l11"
package com.tunombre.escuelaapi.archivos;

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

- `reconocer` devuelve un `Optional`: vacío si no es ninguno de los tres.
- `deArchivo` hace lo contrario: del nombre guardado (que puso la API, no el cliente) saca el tipo, para responder con el `Content-Type` correcto.

Si no es una foto, `415 Unsupported Media Type`, con su Problem Details:

```java title="src/main/java/com/tunombre/escuelaapi/archivos/ArchivoInvalidoException.java" en="escuela-api@l11" fragmento
public class ArchivoInvalidoException extends ErrorResponseException {

    public ArchivoInvalidoException(String detalle) {
        super(HttpStatus.UNSUPPORTED_MEDIA_TYPE, problema(detalle), null);
    }

    private static ProblemDetail problema(String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.UNSUPPORTED_MEDIA_TYPE, detalle);
        problema.setTitle("Archivo no aceptado");
        return problema;
    }
}
```

> [!aviso] Reconocer el tipo no es revisar la imagen
>
> Los primeros bytes dicen qué formato **dice ser** el archivo, no que sea una imagen sana. Para algo más estricto, se abre la imagen con una biblioteca (`ImageIO.read`) y se vuelve a guardar: así se descarta lo que traiga escondido y, de paso, se le quitan los datos de ubicación (EXIF) que guardan las fotos de los celulares.

## La carpeta

```java title="src/main/java/com/tunombre/escuelaapi/archivos/CarpetaDeFotos.java" en="escuela-api@l11"
package com.tunombre.escuelaapi.archivos;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Component;

/** La carpeta del disco donde viven las fotos. Solo sabe de archivos, no de alumnos. */
@Component
public class CarpetaDeFotos {

    private final Path carpeta;

    public CarpetaDeFotos(@Value("${escuela.fotos}") Path carpeta) throws IOException {
        this.carpeta = Files.createDirectories(carpeta.toAbsolutePath().normalize());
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

- **El nombre lo pone la API**, al azar (`UUID`). Nunca uses el nombre que manda el cliente para escribir en el disco: `../../config/application.properties` también es un nombre de archivo.
- **`FileSystemResource`** es un archivo del disco que Spring sabe mandar como respuesta, sin cargarlo completo en memoria.
- `CarpetaDeFotos` solo sabe de archivos. Está separada de `FotoServicio` porque `AlumnoServicio` también la necesita (para borrar la foto de un alumno dado de baja), y `FotoServicio` necesita a `AlumnoServicio`: si se usaran el uno al otro, Spring no podría crear a ninguno de los dos.

En `application.properties`:

```properties title="src/main/resources/application.properties" en="escuela-api@l11" fragmento
# Las fotos de los alumnos: en qué carpeta y de qué tamaño (más grande, 413 Payload Too Large)
escuela.fotos=fotos
spring.servlet.multipart.max-file-size=2MB
spring.servlet.multipart.max-request-size=3MB
```

`max-file-size` es lo más que puede pesar un archivo; `max-request-size`, la petición completa. Si llega algo más grande, Spring ni siquiera llama al controlador: lanza `MaxUploadSizeExceededException`, que `ResponseEntityExceptionHandler` convierte en **`413 Content Too Large`**. La carpeta `fotos/` va en `.gitignore`: son datos, no código.

## Las reglas

```java title="src/main/java/com/tunombre/escuelaapi/archivos/FotoServicio.java" en="escuela-api@l11"
package com.tunombre.escuelaapi.archivos;

import com.tunombre.escuelaapi.modelo.Alumno;
import com.tunombre.escuelaapi.servicio.AlumnoServicio;
import com.tunombre.escuelaapi.servicio.NoEncontradoException;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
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
        String nombre = nombreDeLaFoto(alumnos.obtener(alumnoId));
        return new Foto(carpeta.leer(nombre), TipoDeImagen.deArchivo(nombre).tipo(), nombre);
    }

    /** Guarda la foto nueva y borra la anterior. */
    @Transactional
    public void guardar(Long alumnoId, MultipartFile archivo) {
        Alumno alumno = alumnos.obtener(alumnoId);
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
    public void eliminar(Long alumnoId) {
        Alumno alumno = alumnos.obtener(alumnoId);
        carpeta.borrar(nombreDeLaFoto(alumno));
        alumno.setFoto(null);
    }

    private static String nombreDeLaFoto(Alumno alumno) {
        if (alumno.getFoto() == null) {
            throw new NoEncontradoException("El alumno " + alumno.getId() + " no tiene foto");
        }
        return alumno.getFoto();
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

- Para reconocer el tipo bastan los primeros **12 bytes**: `readNBytes(12)`. No hace falta leer los 2 MB.
- **Un nombre nuevo cada vez** que cambia la foto, y después se borra la anterior. El nombre servirá de etiqueta para la caché (abajo).
- Una foto que no existe es un `404` con su detalle, como un alumno que no existe.

> [!aviso] Los archivos no se deshacen
>
> `@Transactional` deshace lo que se hizo **en la base de datos** si algo falla. Un archivo escrito en el disco **se queda**. Por eso el orden importa: primero se valida todo, luego se escribe el archivo nuevo, luego se cambia la columna y al final se borra el viejo. Si algo falla después de escribir el nuevo, queda un archivo huérfano (estorba, pero no rompe nada); si se borrara el viejo antes y algo fallara, el alumno apuntaría a un archivo que ya no existe. Por la misma razón, en `AlumnoServicio.eliminar` la foto se borra **después** de borrar al alumno.

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l11" fragmento
public void eliminar(Long id) {
    Alumno alumno = obtener(id);
    repositorio.delete(alumno);
    fotos.borrar(alumno.getFoto());
}
```

## La API

```java title="src/main/java/com/tunombre/escuelaapi/api/FotoApi.java" en="escuela-api@l11"
package com.tunombre.escuelaapi.api;

import com.tunombre.escuelaapi.archivos.FotoServicio;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.time.Duration;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/** La foto de un alumno: /api/alumnos/1/foto. Un recurso que no es JSON, sino una imagen. */
@Tag(name = "Fotos", description = "La foto de cada alumno")
@RestController
@RequestMapping("/api/alumnos/{alumnoId}/foto")
public class FotoApi {

    private final FotoServicio fotos;

    public FotoApi(FotoServicio fotos) {
        this.fotos = fotos;
    }

    /**
     * La imagen, con su tipo y su etiqueta (ETag). Si el cliente ya tiene esa versión y la manda en
     * If-None-Match, Spring responde 304 Not Modified, sin volver a mandar la imagen.
     */
    @Operation(summary = "La foto de un alumno")
    @GetMapping
    @PreAuthorize("@permisos.puedeVerAlumno(#alumnoId)")
    public ResponseEntity<Resource> obtener(@PathVariable Long alumnoId) {
        FotoServicio.Foto foto = fotos.obtener(alumnoId);
        return ResponseEntity.ok()
                .contentType(foto.tipo())
                .eTag(foto.etiqueta())
                // Solo el navegador de quien la pidió puede guardarla, y debe preguntar antes de reusarla
                .cacheControl(CacheControl.noCache().cachePrivate())
                .body(foto.contenido());
    }

    /** Llega como multipart/form-data, en una parte llamada "archivo" (como en un formulario con un <input type="file">). */
    @Operation(summary = "Poner o cambiar la foto", description = "JPEG, PNG o WebP, de hasta 2 MB.")
    @ApiResponse(responseCode = "204", description = "Se guardó")
    @ApiResponse(responseCode = "413", description = "Pesa más de 2 MB")
    @ApiResponse(responseCode = "415", description = "No es JPEG, PNG ni WebP")
    @PutMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void guardar(@PathVariable Long alumnoId, @RequestPart("archivo") MultipartFile archivo) {
        fotos.guardar(alumnoId, archivo);
    }

    @Operation(summary = "Quitar la foto")
    @ApiResponse(responseCode = "204", description = "Se quitó")
    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void eliminar(@PathVariable Long alumnoId) {
        fotos.eliminar(alumnoId);
    }
}
```

- **`consumes = MULTIPART_FORM_DATA_VALUE`**: el `PUT` solo acepta `multipart/form-data`. Con otro tipo, `415`.
- **`@RequestPart("archivo") MultipartFile`**: la parte llamada `archivo`. Si falta, `400`, con el detalle de `messages.properties`: *Falta la parte "archivo" de la petición*.
- **`ResponseEntity<Resource>`**: la respuesta es el archivo, con el tipo que dijo `TipoDeImagen`.
- **`eTag(...)`**: la **etiqueta** de esta versión de la foto. El cliente la guarda, y la próxima vez pregunta `If-None-Match: "<etiqueta>"`. Si sigue siendo la misma, Spring responde **`304 Not Modified`** sin cuerpo, y el cliente usa la que ya tenía. Como el nombre cambia con cada foto, la etiqueta también.
- **`Cache-Control: no-cache, private`**: `private`, porque la foto de un alumno no debe quedarse en la caché de un servidor intermedio; `no-cache` no significa "no guardar", sino "pregunta antes de reusarla" (con `If-None-Match`).

En `SeguridadConfig`, verla sigue la regla de `puedeVerAlumno`; cambiarla o quitarla, solo la dirección:

```java title="src/main/java/com/tunombre/escuelaapi/config/SeguridadConfig.java" en="escuela-api@l11" fragmento
// Poner o quitar fotos, también
.requestMatchers(HttpMethod.PUT, "/api/alumnos/*/foto").hasRole("ADMIN")
.requestMatchers(HttpMethod.DELETE, "/api/alumnos/*/foto").hasRole("ADMIN")
```

> [!consejo] El orden de las reglas
>
> ¿Estas dos tienen que ir antes de `.requestMatchers(HttpMethod.PUT, "/api/alumnos/*")`? No: `*` es **un solo** segmento de la dirección, así que `/api/alumnos/*` no incluye `/api/alumnos/1/foto`. Para "cualquier cosa debajo" sería `/api/alumnos/**`, y entonces sí importaría el orden: Spring usa la **primera** regla que coincide.

## Probarlo

`pruebas/ana.png` es una imagen PNG pequeña; `pruebas/no-es-foto.jpg`, un texto con nombre de foto.

```consola
$ TOKEN=$(curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | jq -r .token)
$ curl -s -o /dev/null -w "%{http_code}\n" -X PUT -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/ana.png" http://localhost:8080/api/alumnos/1/foto
204
$ curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/alumnos/1 | jq -c
{"id":1,"matricula":"A-001","nombre":"Ana","apellidos":"López García","fechaNacimiento":"2020-03-14","grado":1,"grupo":"A","foto":"/api/alumnos/1/foto"}
$ curl -s -D - -o descargada.png -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/alumnos/1/foto | tr -d '\r' | grep -iE "^(HTTP|content-type|etag|cache-control)"
HTTP/1.1 200
Cache-Control: no-cache, private
ETag: "12bfcd0d-e970-47d8-92c0-8fece34d2a1e.png"
Content-Type: image/png
$ cmp pruebas/ana.png descargada.png && echo "Iguales"
Iguales
$ ETIQUETA=$(curl -s -D - -o /dev/null -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/alumnos/1/foto | tr -d '\r' | grep -i "^etag" | cut -d" " -f2)
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $TOKEN" -H "If-None-Match: $ETIQUETA" http://localhost:8080/api/alumnos/1/foto
304
$ curl -s -X PUT -H "Authorization: Bearer $TOKEN" -F "archivo=@pruebas/no-es-foto.jpg" http://localhost:8080/api/alumnos/1/foto | jq -c
{"detail":"La foto debe ser JPEG, PNG o WebP","status":415,"title":"Archivo no aceptado"}
$ head -c 3000000 /dev/zero | curl -s -X PUT -H "Authorization: Bearer $TOKEN" -F "archivo=@-;filename=grande.png" http://localhost:8080/api/alumnos/1/foto | jq -c
{"detail":"El archivo pesa más de lo permitido","status":413,"title":"Archivo demasiado grande"}
$ curl -s -X PUT -H "Authorization: Bearer $TOKEN" -F "otra=@pruebas/ana.png" http://localhost:8080/api/alumnos/1/foto | jq -c
{"detail":"Falta la parte \"archivo\" de la petición","status":400,"title":"Falta un archivo"}
$ LUCIA=$(curl -s -H "Content-Type: application/json" -d '{"correo": "lucia.mendez@escuela.local", "contrasena": "docente123"}' http://localhost:8080/api/token | jq -r .token)
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $LUCIA" http://localhost:8080/api/alumnos/1/foto
200
$ curl -s -o /dev/null -w "%{http_code}\n" -X PUT -H "Authorization: Bearer $LUCIA" -F "archivo=@pruebas/ana.png" http://localhost:8080/api/alumnos/1/foto
403
$ curl -s -o /dev/null -w "%{http_code}\n" -X DELETE -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/alumnos/1/foto
204
$ curl -s -H "Authorization: Bearer $TOKEN" http://localhost:8080/api/alumnos/1/foto | jq -c
{"detail":"El alumno 1 no tiene foto","status":404,"title":"No encontrado"}
$ ls fotos | wc -l
       0
$ rm descargada.png
```

- `204`: la foto se guardó. El alumno ya trae `"foto": "/api/alumnos/1/foto"`.
- La descarga es `image/png`, con su `ETag` (el nombre del archivo, entre comillas), y es **idéntica** a la que se subió (`cmp` no encuentra diferencias).
- Con `If-None-Match` y la misma etiqueta: `304`, sin volver a mandar la imagen.
- Un texto con nombre de foto: `415`. Tres millones de bytes: `413` (`-F "archivo=@-"` toma el contenido de la entrada, aquí, ceros). Sin la parte `archivo`: `400`.
- Lucía puede **ver** la foto de Ana (es de su grupo), pero no cambiarla: `403`.
- Al quitarla, `204`, y luego `404`. En la carpeta no queda ningún archivo: el de la foto se borró.

En Swagger UI, `PUT /api/alumnos/{alumnoId}/foto` muestra un botón para elegir el archivo: springdoc ve el `MultipartFile` y documenta el cuerpo como `multipart/form-data`.

## Las pruebas

```java title="src/test/java/com/tunombre/escuelaapi/api/FotoApiTests.java" en="escuela-api@l11" fragmento
    private static final RequestPostProcessor DIRECCION = jwt()
            .jwt(token -> token.subject("direccion@escuela.local"))
            .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));

    private static final RequestPostProcessor LUCIA = jwt()
            .jwt(token -> token.subject("lucia.mendez@escuela.local"))
            .authorities(new SimpleGrantedAuthority("ROLE_DOCENTE"));

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private AlumnoRepositorio alumnos;

    private String fotoDeAna() {
        Long id = alumnos.findAll().stream().filter(a -> a.getMatricula().equals("A-001")).findFirst().orElseThrow().getId();
        return "/api/alumnos/" + id + "/foto";
    }

    private static MockMultipartFile archivo(byte[] contenido) {
        // El nombre y el tipo que dice el cliente no importan: la API mira el contenido
        return new MockMultipartFile("archivo", "foto.jpg", MediaType.IMAGE_JPEG_VALUE, contenido);
    }

    @Test
    void unaFotoSeSubeYSeDescargaIgual() throws Exception {
        byte[] png = Files.readAllBytes(Path.of("pruebas/ana.png"));
        assertThat(mvc.put().uri(fotoDeAna()).with(DIRECCION).multipart().file(archivo(png)))
                .hasStatus(HttpStatus.NO_CONTENT);

        var respuesta = mvc.get().uri(fotoDeAna()).with(LUCIA).exchange();
        assertThat(respuesta).hasStatusOk().hasContentType(MediaType.IMAGE_PNG);
        assertThat(respuesta.getResponse().getContentAsByteArray()).isEqualTo(png);

        // Con la misma etiqueta, 304 y sin cuerpo
        String etiqueta = respuesta.getResponse().getHeader("ETag");
        assertThat(mvc.get().uri(fotoDeAna()).with(LUCIA).header("If-None-Match", etiqueta))
                .hasStatus(HttpStatus.NOT_MODIFIED);
    }

    @Test
    void unTextoConNombreDeFotoNoSeAcepta() {
        byte[] texto = "no soy una foto".getBytes(StandardCharsets.UTF_8);
        assertThat(mvc.put().uri(fotoDeAna()).with(DIRECCION).multipart().file(archivo(texto)))
                .hasStatus(HttpStatus.UNSUPPORTED_MEDIA_TYPE)
                .bodyJson().extractingPath("$.detail").isEqualTo("La foto debe ser JPEG, PNG o WebP");
    }

    @Test
    void unDocenteNoCambiaFotos() throws Exception {
        byte[] png = Files.readAllBytes(Path.of("pruebas/ana.png"));
        assertThat(mvc.put().uri(fotoDeAna()).with(LUCIA).multipart().file(archivo(png)))
                .hasStatus(HttpStatus.FORBIDDEN);
    }
}
```

- **`.multipart().file(MockMultipartFile)`** arma una petición `multipart/form-data`, también con `put()`. El nombre y el tipo que lleva el archivo de prueba (`foto.jpg`, `image/jpeg`) son mentira a propósito: la API debe fijarse en el contenido.
- La prueba que sube y descarga compara los **bytes**, y luego pide con la etiqueta para comprobar el `304`.
- `fotoDeAna()` busca el id de Ana por su matrícula: los ids cambian de una base a otra; la matrícula, no.

En `application-test.properties`, las pruebas usan su propia carpeta: `escuela.fotos=build/fotos-de-prueba`. Ahí se van juntando las fotos que suben, porque `@Transactional` deshace la base de datos, pero no el disco (lo de arriba otra vez). Como está dentro de `build/`, `./gradlew clean` la borra.

> [!resumen] En resumen
>
> Los archivos llegan como **`multipart/form-data`**, en una parte con nombre: **`@RequestPart("archivo") MultipartFile`**, con `consumes` para exigir ese tipo. El tipo se reconoce por los **primeros bytes**, nunca por el nombre ni por el `Content-Type` del cliente, y en el disco se guarda con un **nombre al azar**. `spring.servlet.multipart.max-file-size` pone el límite (**`413`**). Para descargar, **`ResponseEntity<Resource>`** con su tipo, una **`ETag`** que cambia con la foto (Spring responde **`304`** solo) y `Cache-Control: no-cache, private`. Y recuerda: la transacción deshace la base, **no los archivos**; ordena los pasos para que un fallo deje, a lo más, un archivo de sobra.

> [!ejercicio] Practica
>
> 1. Agrega `GIF` a `TipoDeImagen` (empieza con `GIF87a` o `GIF89a`). ¿Qué más hay que cambiar? (Pista: nada.)
> 2. Haz que `FotoServicio.guardar` rechace imágenes de más de 1000 × 1000 píxeles: ábrela con `ImageIO.read(archivo.getInputStream())` y revisa `getWidth()` y `getHeight()`. ¿Qué código de estado usarías?
> 3. Escribe una prueba que dé de baja a un alumno con foto y verifique que su archivo ya no está en `build/fotos-de-prueba`.

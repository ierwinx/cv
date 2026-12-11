---
titulo: "Subir y descargar archivos"
resumen: "Recibe una foto con `MultipartFile` desde un formulario `multipart/form-data`, valídala, guárdala en disco con un nombre que decide la aplicación y sírvela con `ResponseEntity<Resource>`. Descarga la agenda en CSV con `Content-Disposition: attachment`. Límites de tamaño y por qué nunca usar el nombre del archivo que llega."
minutos: 25
orden: 16
---

Una agenda con fotos se ve mejor, y una agenda que puedes descargar a una hoja de cálculo es más útil. En esta lección harás las dos cosas: **subir** un archivo al servidor y **descargar** uno generado por la aplicación.

## Dónde se guardan los archivos

Las fotos no van en la base de datos (se puede, con columnas `bytea`, pero la base crece y los respaldos se vuelven lentos). Van en una **carpeta del disco**, y en la tabla solo se guarda su nombre:

```sql title="src/main/resources/db/migration/V5__fotos.sql" en="agenda@l16"
-- El nombre del archivo de la foto (en la carpeta agenda.fotos), o NULL si no tiene
ALTER TABLE contactos ADD COLUMN foto VARCHAR(100);
```

El campo en la entidad:

```java title="src/main/java/com/tunombre/agenda/modelo/Contacto.java" en="agenda@l16" fragmento
/** El nombre del archivo de su foto, o null. */
private String foto;
```

(con su *getter* y su *setter*). La carpeta es una propiedad más, y Spring la convierte en un `Path`:

```properties title="src/main/resources/application.properties" en="agenda@l16" fragmento
# Dónde se guardan las fotos de los contactos (relativa a la carpeta desde donde se arranca)
agenda.fotos=datos/fotos

# Tamaño máximo de un archivo subido y de toda la petición
spring.servlet.multipart.max-file-size=2MB
spring.servlet.multipart.max-request-size=2MB
```

```java title="src/main/java/com/tunombre/agenda/config/AgendaPropiedades.java" en="agenda@l16" fragmento
public record AgendaPropiedades(
        @NotBlank String nombre,
        @Min(1) @Max(100) int contactosPorPagina,
        @NotNull Path fotos,
        @Valid Admin admin) {
```

- `datos/fotos` es relativa: en desarrollo queda dentro del proyecto. En un servidor la apuntarás a una carpeta fija con `AGENDA_FOTOS=/var/lib/agenda/fotos`.
- **`spring.servlet.multipart.max-file-size`** y **`max-request-size`** limitan el tamaño de lo que se sube (por omisión, 1 MB). Sin límite, cualquiera podría llenar tu disco o tu memoria.
- La carpeta `datos/` va en `.gitignore`: son datos, no código.

## Recibir el archivo

Un formulario que sube archivos necesita **`enctype="multipart/form-data"`**: el cuerpo de la petición ya no es `nombre=valor&…`, sino varias **partes**, cada una con sus encabezados y su contenido (texto o bytes).

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l16" fragmento
<form method="post" enctype="multipart/form-data"
      th:action="@{/contactos/{id}/foto(id=${contacto.id})}">
    <label>Foto (JPG, PNG o WebP, hasta 2 MB)
        <input type="file" name="foto" accept="image/jpeg,image/png,image/webp" required>
    </label>
    <button>Subir foto</button>
</form>
```

El atributo `accept` hace que el navegador solo ofrezca imágenes al elegir. Como siempre, es comodidad, no seguridad. Y como el formulario usa `th:action`, lleva su token CSRF.

En el controlador, el archivo llega como un **`MultipartFile`**:

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l16" fragmento
@PostMapping("/{id}/foto")
public String subirFoto(@PathVariable Long id, @RequestParam MultipartFile foto, RedirectAttributes redireccion) {
    try {
        fotos.guardar(id, foto);
        redireccion.addFlashAttribute("aviso", "Se guardó la foto");
    } catch (ArchivoInvalidoException e) {
        redireccion.addFlashAttribute("aviso", e.getMessage());
    }
    return "redirect:/contactos/" + id;
}
```

`@RequestParam MultipartFile foto` toma la parte llamada `foto`. Un `MultipartFile` da el contenido (`getInputStream()`, `getBytes()`), su tamaño, su tipo (`getContentType()`), si está vacío y el nombre original del archivo.

## Guardarlo en disco

El trabajo de verdad va en un servicio:

```java title="src/main/java/com/tunombre/agenda/servicio/FotoServicio.java" en="agenda@l16"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.config.AgendaPropiedades;
import com.tunombre.agenda.modelo.Contacto;
import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Map;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
@Transactional(readOnly = true)
public class FotoServicio {

    /** Los tipos de imagen que se aceptan, con la extensión que tendrá el archivo. */
    private static final Map<String, String> TIPOS = Map.of(
            "image/jpeg", "jpg",
            "image/png", "png",
            "image/webp", "webp");

    private final ContactoServicio contactos;
    private final Path carpeta;

    public FotoServicio(ContactoServicio contactos, AgendaPropiedades propiedades) {
        this.contactos = contactos;
        this.carpeta = propiedades.fotos().toAbsolutePath();
    }

    @Transactional
    public void guardar(Long id, MultipartFile archivo) {
        Contacto contacto = contactos.obtener(id);
        if (archivo.isEmpty()) {
            throw new ArchivoInvalidoException("Elige una imagen");
        }
        String extension = TIPOS.get(archivo.getContentType());
        if (extension == null) {
            throw new ArchivoInvalidoException("La foto debe ser JPG, PNG o WebP");
        }
        // El nombre lo decide la aplicación, nunca quien sube el archivo
        String nombre = contacto.getId() + "." + extension;
        try (InputStream entrada = archivo.getInputStream()) {
            Files.createDirectories(carpeta);
            Files.copy(entrada, carpeta.resolve(nombre), StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo guardar la foto de " + id, e);
        }
        if (contacto.getFoto() != null && !contacto.getFoto().equals(nombre)) {
            borrarArchivo(contacto.getFoto());
        }
        contacto.setFoto(nombre);
    }

    public Resource leer(Long id) {
        Contacto contacto = contactos.obtener(id);
        if (contacto.getFoto() == null) {
            throw new NoEncontradoException(contacto.getNombre() + " no tiene foto");
        }
        return new FileSystemResource(carpeta.resolve(contacto.getFoto()));
    }

    private void borrarArchivo(String nombre) {
        try {
            Files.deleteIfExists(carpeta.resolve(nombre));
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
```

Lo importante:

- **Validar el tipo**. Solo se aceptan tres tipos de imagen, y de paso el mapa da la extensión. Ojo: `getContentType()` lo manda el cliente y se puede falsificar. Para una agenda personal basta; si recibes archivos de desconocidos, revisa los primeros bytes del archivo (los PNG empiezan con `\x89PNG`) o vuelve a procesar la imagen.
- **El nombre lo decide la aplicación**: `1.png`, el `id` del contacto. **Nunca** uses `getOriginalFilename()` para guardar: alguien podría mandar `../../application.properties` como nombre y escribir fuera de tu carpeta (*path traversal*), o dos personas subir `foto.jpg` y pisarse.
- **`Files.copy(entrada, destino, REPLACE_EXISTING)`** copia el contenido a disco, del paquete `java.nio.file` que usaste en el módulo de archivos. `toAbsolutePath()` fija la carpeta al arrancar: una ruta relativa dentro de Tomcat podría resolverse contra su carpeta temporal.
- Si la foto anterior tenía otra extensión, se borra, para no dejar archivos huérfanos.
- `contacto.setFoto(nombre)` sin `save`: es *dirty checking*, dentro de la transacción del método.
- `ArchivoInvalidoException` es una excepción más del dominio, que el controlador convierte en aviso.

## Servir el archivo

La foto no está en `static/`, así que la entrega un método del controlador:

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l16" fragmento
@GetMapping("/{id}/foto")
public ResponseEntity<Resource> foto(@PathVariable Long id) {
    Resource foto = fotos.leer(id);
    MediaType tipo = MediaTypeFactory.getMediaType(foto).orElse(MediaType.APPLICATION_OCTET_STREAM);
    return ResponseEntity.ok()
            .contentType(tipo)
            .cacheControl(CacheControl.maxAge(Duration.ofMinutes(10)).cachePrivate())
            .body(foto);
}
```

- Un **`Resource`** de Spring es "algo que se puede leer": un archivo, un recurso del *classpath*, una URL. `FileSystemResource` es un archivo del disco. Spring lo copia a la respuesta sin cargarlo entero en memoria.
- **`MediaTypeFactory.getMediaType`** deduce el `Content-Type` por la extensión (`image/png`).
- **`CacheControl`**: el navegador puede guardar la foto 10 minutos sin volver a pedirla. `cachePrivate()` le dice a los intermediarios (*proxies*) que no la guarden: es de un usuario con sesión.

Como pasa por un controlador, la foto también está protegida por Spring Security: sin sesión, no se ve. En la plantilla del detalle:

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l16" fragmento
<img th:if="${contacto.foto != null}" th:src="@{/contactos/{id}/foto(id=${contacto.id})}"
     th:alt="|Foto de ${contacto.nombre}|" class="foto" width="160" height="160">
```

## Descargar un CSV

**CSV** (*comma-separated values*) es el formato más sencillo para pasar una tabla a una hoja de cálculo: una línea por fila, valores separados por comas. El servicio lo arma:

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l16" fragmento
/** Todos los contactos en CSV: una línea de encabezados y una por contacto. */
public String csv() {
    StringBuilder csv = new StringBuilder("nombre,telefono,correo,cumpleanos,grupo\n");
    for (Contacto c : repositorio.findAllByOrderByNombre()) {
        csv.append(String.join(",",
                campo(c.getNombre()),
                campo(c.getTelefono()),
                campo(c.getCorreo()),
                c.getCumpleanos() == null ? "" : c.getCumpleanos().toString(),
                campo(c.getGrupo() == null ? null : c.getGrupo().getNombre())))
           .append('\n');
    }
    return csv.toString();
}

/** Un valor de CSV: entre comillas si trae comas, comillas o saltos de línea (y las comillas, dobles). */
private static String campo(String valor) {
    if (valor == null) {
        return "";
    }
    if (valor.contains(",") || valor.contains("\"") || valor.contains("\n")) {
        return "\"" + valor.replace("\"", "\"\"") + "\"";
    }
    return valor;
}
```

Si un valor trae una coma (un nombre como "Pérez, Ana"), va entre comillas, y si trae comillas, se duplican. Es la regla del formato (RFC 4180). Para CSV más complicados, o para **leerlos**, usa una biblioteca como Apache Commons CSV.

Y el controlador lo entrega como **descarga**:

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l16" fragmento
@GetMapping("/exportar")
public ResponseEntity<String> exportar() {
    ContentDisposition adjunto = ContentDisposition.attachment().filename("contactos.csv").build();
    return ResponseEntity.ok()
            .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
            .header(HttpHeaders.CONTENT_DISPOSITION, adjunto.toString())
            .body(contactos.csv());
}
```

El encabezado **`Content-Disposition: attachment; filename="contactos.csv"`** le dice al navegador "no lo muestres: guárdalo con este nombre". `ContentDisposition` lo arma correctamente aunque el nombre tenga acentos o espacios. Sin él (o con `inline`), el navegador intentaría mostrarlo. En la lista, un enlace normal basta: `<a th:href="@{/contactos/exportar}">Descargar en CSV</a>`.

## Probarlo

En el navegador, entra como administrador, abre un contacto y sube cualquier foto tuya. Con `curl`, el formulario con archivos se manda con **`-F`** (que usa `multipart/form-data`; `foto=@ana.png` significa "el contenido del archivo `ana.png`").

Para el token CSRF, esta vez lo guardamos una sola vez en un archivo: el token pertenece a la sesión, así que sirve para todos los `POST` de esa sesión (la *cookie* está en `galletas.txt`).

```consola
$ curl -s -u admin@agenda.local:admin123 -c galletas.txt http://localhost:8080/contactos/1 | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4 > token.txt
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -o /dev/null -w "%{http_code}\n" -F "_csrf=$(cat token.txt)" -F "foto=@ana.png" http://localhost:8080/contactos/1/foto
302
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt http://localhost:8080/contactos/1 | grep -E 'class="aviso"|<img' -A1
    <img src="/contactos/1/foto"
         alt="Foto de Ana Pérez" class="foto" width="160" height="160">
    <p class="aviso">Se guardó la foto</p>
$ curl -s -u admin@agenda.local:admin123 -D - -o foto.png http://localhost:8080/contactos/1/foto; file foto.png
HTTP/1.1 200
Cache-Control: max-age=600, private
Accept-Ranges: bytes
X-Content-Type-Options: nosniff
X-XSS-Protection: 0
X-Frame-Options: DENY
Content-Type: image/png
Content-Length: 450
Date: Thu, 10 Dec 2026 22:01:32 GMT

foto.png: PNG image data, 160 x 160, 8-bit/color RGB, non-interlaced
$ ls datos/fotos
1.png
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -o /dev/null -F "_csrf=$(cat token.txt)" -F "foto=@notas.txt" http://localhost:8080/contactos/1/foto; curl -s -u admin@agenda.local:admin123 -b galletas.txt http://localhost:8080/contactos/1 | grep 'class="aviso"'
    <p class="aviso">La foto debe ser JPG, PNG o WebP</p>
$ ls -lh grande.png | awk '{print $5}'
2.9M
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -o /dev/null -w "%{http_code}\n" -F "_csrf=$(cat token.txt)" -F "foto=@grande.png" http://localhost:8080/contactos/1/foto
413
$ curl -s -o /dev/null -w "%{http_code}\n" -u admin@agenda.local:admin123 http://localhost:8080/contactos/2/foto
404
```

1. La foto se subió: redirección al detalle, con el aviso y la imagen.
2. Al descargarla, llega con `Content-Type: image/png` y el `Cache-Control` que pusiste. (Los demás encabezados, como `X-Frame-Options: DENY`, los agrega Spring Security en todas las respuestas para protegerte de otros ataques.)
3. En disco quedó `1.png`, con el nombre que decidió la aplicación.
4. Un archivo de texto: rechazado con un aviso.
5. Un archivo de casi 3 MB: **413** (*Content Too Large*), antes de llegar a tu código.
6. Un contacto sin foto: 404.

Y la descarga del CSV, que cualquier usuario con sesión puede hacer:

```consola
$ curl -s -u lectora@agenda.local:lectora123 -D - http://localhost:8080/contactos/exportar
HTTP/1.1 200
Content-Disposition: attachment; filename="contactos.csv"
X-Content-Type-Options: nosniff
X-XSS-Protection: 0
Cache-Control: no-cache, no-store, max-age=0, must-revalidate
Pragma: no-cache
Expires: 0
X-Frame-Options: DENY
Content-Type: text/csv;charset=UTF-8
Content-Length: 735
Date: Thu, 10 Dec 2026 22:01:37 GMT

nombre,telefono,correo,cumpleanos,grupo
Ana Pérez,222 123 4567,ana@ejemplo.com,1990-03-14,Familia
Carlos Méndez,33 2345 6789,carlos@correo.mx,1978-12-03,Trabajo
Daniela Ortiz,81 3456 7890,dani@correo.mx,2001-07-19,Amigos
Elena Vargas,222 234 5678,elena@escuela.edu.mx,1995-12-31,Trabajo
Fernando Castro,55 4567 8901,,,
Gabriela Núñez,222 345 6789,gaby@ejemplo.com,1988-05-02,Familia
Héctor Ramos,33 5678 9012,hector@correo.mx,1969-11-11,Familia
Irene Salas,81 6789 0123,irene@escuela.edu.mx,1999-02-28,Trabajo
Jorge Treviño,222 456 7890,jorge@ejemplo.com,1983-12-10,Amigos
Karla Zamora,55 7890 1234,karla@correo.mx,,
Luis Gómez,222 765 4321,luis@ejemplo.com,,Trabajo
Sofía Ruiz,55 1234 5678,sofia@ejemplo.com,1985-12-24,Amigos
$ curl -s -u lectora@agenda.local:lectora123 -O -J http://localhost:8080/contactos/exportar; ls *.csv
contactos.csv
```

Con `-O -J`, `curl` hace lo mismo que el navegador: guarda la respuesta con el nombre de `Content-Disposition`.

> [!consejo] Abrir el CSV en Excel
>
> Excel a veces abre los CSV con UTF-8 mostrando "PÃ©rez" en lugar de "Pérez". Si te pasa, el truco es empezar el archivo con la marca BOM (`"﻿"`), que le dice a Excel que es UTF-8. Numbers, LibreOffice y Google Sheets lo abren bien sin ella.

> [!resumen] En resumen
>
> Un formulario con `enctype="multipart/form-data"` sube archivos; en el controlador llegan como `MultipartFile`. Valida el tipo y limita el tamaño (`spring.servlet.multipart.*`). Guarda el archivo en una carpeta configurable, con un nombre que decide la aplicación (nunca `getOriginalFilename()`), y en la base de datos solo su nombre. Para entregar un archivo, devuelve `ResponseEntity<Resource>` con su `Content-Type`; para que se descargue, agrega `Content-Disposition: attachment` con `ContentDisposition`.

> [!ejercicio] Practica
>
> 1. Agrega un botón "Quitar foto" que borre el archivo y ponga `foto` en `null`.
> 2. Muestra una foto pequeña de cada contacto en la lista (con `width="32" height="32"`), o sus iniciales si no tiene.
> 3. Al eliminar un contacto, borra también su foto del disco. ¿En qué servicio va?
> 4. Haz lo contrario de exportar: un formulario para **importar** contactos desde un CSV. Pon el método del servicio en una transacción y comprueba que, si una línea trae un teléfono repetido, no se importa **ninguna**.

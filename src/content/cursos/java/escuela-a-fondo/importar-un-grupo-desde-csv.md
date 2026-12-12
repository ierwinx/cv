---
titulo: "Importar un grupo desde un CSV"
resumen: "Dar de alta a todo un grupo con un archivo, en tres pasos: elegir el CSV, ver una vista previa fila por fila (con los errores de cada una) y confirmar. Apache Commons CSV, el BOM de Excel, el mismo `Validator` del formulario, todo o nada con `@Transactional` y lo que se guarda en la sesión entre un paso y otro."
minutos: 40
orden: 2
---

Al empezar el ciclo, la dirección recibe la lista de alumnos nuevos en una hoja de cálculo. Darlos de alta uno por uno con el formulario es lento; mejor un solo archivo **CSV** (valores separados por comas), que cualquier hoja de cálculo sabe guardar. Ya hiciste esto en la API ([Importar alumnos desde un CSV](/cursos/java/api-a-fondo/importar-desde-csv.html)); aquí lo haces para una **persona** frente a una pantalla, y eso cambia el diseño: una persona quiere **ver** qué va a pasar antes de que pase.

## Tres pasos

1. **Elegir el archivo**: un formulario con un campo `file`.
2. **Vista previa**: se lee todo el archivo y se muestra una tabla con **cada fila** y su estado: ✔ lista, o la lista de errores. **Todavía no se guardó nada.**
3. **Confirmar**: solo si **todas** las filas están bien aparece el botón. Se guardan todos, o ninguno.

| Método | Dirección | Qué hace |
| --- | --- | --- |
| `GET` | `/alumnos/importar` | El formulario |
| `GET` | `/alumnos/importar/plantilla.csv` | Un archivo de ejemplo con el encabezado |
| `POST` | `/alumnos/importar` | Lee el archivo y muestra la vista previa |
| `POST` | `/alumnos/importar/confirmar` | Guarda lo que se vio |

> [!nota] ¿Por qué todo o nada?
>
> Con un error en la línea 23 de 40, se podrían guardar los 39 buenos y avisar del malo. Pero entonces hay que corregir el archivo, **quitarle** los que ya entraron y volver a subirlo: cualquier descuido los duplica. Con todo o nada, se corrige el archivo completo y se vuelve a subir **tal cual**.

## La biblioteca

Leer un CSV parece fácil (`linea.split(",")`) hasta que llegan las comillas, las comas dentro de un valor, los saltos de línea de Windows y el BOM de Excel. **Apache Commons CSV** resuelve todo eso:

```kotlin title="build.gradle.kts" en="escuela@l13" fragmento
// Leer archivos CSV (commons-io, para quitar el BOM que pone Excel)
```

## Lo que dice cada fila

La vista previa necesita guardar, de cada fila, lo que **llegó** (aunque esté mal, para mostrarlo), el alumno ya convertido (si se pudo) y los errores:

```java title="src/main/java/com/tunombre/escuela/importacion/VistaPrevia.java" en="escuela@l13"
package com.tunombre.escuela.importacion;

import com.tunombre.escuela.formulario.AlumnoFormulario;
import java.io.Serializable;
import java.util.List;
import java.util.Map;

/** Lo que dice un archivo CSV antes de guardar nada: cada fila, tal como llegó, con sus errores si los tiene. */
public record VistaPrevia(List<Fila> filas) implements Serializable {

    /**
     * Una fila del archivo. {@code linea} es la del archivo (la 1 es el encabezado); {@code datos} es el alumno ya
     * convertido, o null si la fila tiene errores; {@code errores} dice qué está mal en cada campo.
     */
    public record Fila(long linea, Map<String, String> textos, AlumnoFormulario datos, Map<String, String> errores)
            implements Serializable {

        public boolean esValida() {
            return errores.isEmpty();
        }

        public String texto(String columna) {
            return textos.getOrDefault(columna, "");
        }

        public String error(String columna) {
            return errores.get(columna);
        }
    }

    public boolean tieneErrores() {
        return filas.stream().anyMatch(fila -> !fila.esValida());
    }

    public long conErrores() {
        return filas.stream().filter(fila -> !fila.esValida()).count();
    }

    /** Los alumnos listos para guardar (solo tiene sentido si no hay errores). */
    public List<AlumnoFormulario> alumnos() {
        return filas.stream().map(Fila::datos).toList();
    }
}
```

- Un `record` dentro de un `record`: `Fila` solo tiene sentido dentro de `VistaPrevia`.
- **`textos`** es lo que dice el archivo, tal cual: si la fecha es `14/09/2018`, la tabla muestra eso, no un `null`.
- **`datos`** es un `AlumnoFormulario`, el mismo del formulario de alta, o `null` si la fila tiene errores.
- **`implements Serializable`**: la vista previa se guardará en la sesión (abajo), y todo lo que va en una sesión debería poder serializarse (el servidor puede guardarla en disco o repartirla entre varios servidores).
- `tieneErrores()`, `conErrores()` y `alumnos()` son preguntas que la plantilla hace sin repetir lógica.

## Revisar el archivo

```java title="src/main/java/com/tunombre/escuela/importacion/ImportacionServicio.java" en="escuela@l13"
package com.tunombre.escuela.importacion;

import com.tunombre.escuela.bitacora.Accion;
import com.tunombre.escuela.bitacora.Cambio;
import com.tunombre.escuela.formulario.AlumnoFormulario;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.servicio.AlumnoServicio;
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
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.apache.commons.io.input.BOMInputStream;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Da de alta a muchos alumnos desde un CSV, en dos tiempos: primero {@link #revisar} lee todo el archivo y dice qué
 * pasaría (sin guardar nada); si no hay errores, {@link #confirmar} guarda todos o ninguno.
 */
@Service
public class ImportacionServicio {

    public static final List<String> COLUMNAS =
            List.of("matricula", "nombre", "apellidos", "fechaNacimiento", "grado", "grupo");
    public static final int MAXIMO_DE_FILAS = 500;

    private static final CSVFormat FORMATO = CSVFormat.DEFAULT.builder()
            .setHeader()                // la primera línea tiene los nombres de las columnas
            .setSkipHeaderRecord(true)
            .setTrim(true)              // sin espacios al principio ni al final de cada valor
            .setIgnoreEmptyLines(true)
            .get();

    private final AlumnoServicio alumnos;
    private final AlumnoRepositorio repositorio;
    private final Validator validador;
    private final ApplicationEventPublisher eventos;

    public ImportacionServicio(AlumnoServicio alumnos, AlumnoRepositorio repositorio, Validator validador,
                               ApplicationEventPublisher eventos) {
        this.alumnos = alumnos;
        this.repositorio = repositorio;
        this.validador = validador;
        this.eventos = eventos;
    }

    /** Lee y revisa todo el archivo. No guarda nada. */
    @Transactional(readOnly = true)
    public VistaPrevia revisar(InputStream archivo) {
        try (Reader lector = new InputStreamReader(sinBom(archivo), StandardCharsets.UTF_8);
             CSVParser csv = CSVParser.parse(lector, FORMATO)) {
            List<String> faltan = COLUMNAS.stream().filter(c -> !csv.getHeaderNames().contains(c)).toList();
            if (!faltan.isEmpty()) {
                throw new ImportacionInvalidaException("Al archivo le faltan las columnas: " + String.join(", ", faltan));
            }
            List<VistaPrevia.Fila> filas = new ArrayList<>();
            Set<String> matriculas = new HashSet<>();
            for (CSVRecord registro : csv) {
                if (registro.getRecordNumber() > MAXIMO_DE_FILAS) {
                    throw new ImportacionInvalidaException("El archivo tiene más de " + MAXIMO_DE_FILAS + " alumnos");
                }
                filas.add(revisarFila(registro, matriculas));
            }
            if (filas.isEmpty()) {
                throw new ImportacionInvalidaException("El archivo no tiene alumnos");
            }
            return new VistaPrevia(filas);
        } catch (IOException e) {
            throw new UncheckedIOException("No se pudo leer el archivo", e);
        }
    }

    /** Guarda todos los alumnos o ninguno: si uno falla, la transacción deshace los que ya se habían guardado. */
    @Transactional
    public int confirmar(List<AlumnoFormulario> lista) {
        lista.forEach(alumnos::agregar);
        eventos.publishEvent(new Cambio(Accion.IMPORTACION, lista.size() + " alumnos importados desde un archivo CSV"));
        return lista.size();
    }

    private VistaPrevia.Fila revisarFila(CSVRecord registro, Set<String> matriculas) {
        // getRecordNumber() empieza en 1 con la primera fila de datos; en el archivo es la línea 2
        long linea = registro.getRecordNumber() + 1;
        Map<String, String> errores = new TreeMap<>();
        if (!registro.isConsistent()) {
            errores.put("fila", "tiene " + registro.size() + " columnas y deben ser " + COLUMNAS.size());
            return new VistaPrevia.Fila(linea, Map.of(), null, errores);
        }
        Map<String, String> textos = new LinkedHashMap<>();
        COLUMNAS.forEach(columna -> textos.put(columna, registro.get(columna)));

        LocalDate fecha = null;
        try {
            fecha = LocalDate.parse(textos.get("fechaNacimiento"));
        } catch (DateTimeParseException e) {
            errores.put("fechaNacimiento", "debe tener la forma AAAA-MM-DD");
        }
        Integer grado = null;
        try {
            grado = Integer.valueOf(textos.get("grado"));
        } catch (NumberFormatException e) {
            errores.put("grado", "debe ser un número");
        }
        AlumnoFormulario alumno = new AlumnoFormulario(textos.get("matricula"), textos.get("nombre"),
                textos.get("apellidos"), fecha, grado, textos.get("grupo"));
        // El mismo Validator que usa @Valid: las reglas son las del formulario de alta
        for (ConstraintViolation<AlumnoFormulario> v : validador.validate(alumno)) {
            errores.putIfAbsent(v.getPropertyPath().toString(), v.getMessage());
        }
        if (!errores.containsKey("matricula")) {
            if (!matriculas.add(alumno.matricula())) {
                errores.put("matricula", "está repetida en el archivo");
            } else if (repositorio.existsByMatricula(alumno.matricula())) {
                errores.put("matricula", "ya pertenece a otro alumno");
            }
        }
        return new VistaPrevia.Fila(linea, textos, errores.isEmpty() ? alumno : null, errores);
    }

    /**
     * Excel guarda los CSV en UTF-8 con tres bytes invisibles al principio (EF BB BF, el BOM). Sin quitarlos,
     * la primera columna se llamaría "﻿matricula" y parecería que falta.
     */
    private static InputStream sinBom(InputStream archivo) throws IOException {
        return BOMInputStream.builder().setInputStream(archivo).get();
    }
}
```

Por partes:

- **`CSVFormat`**: `setHeader()` sin nombres significa «la primera línea los trae»; `setSkipHeaderRecord(true)`, que esa línea no es un alumno; `setTrim(true)` quita los espacios de cada valor; `setIgnoreEmptyLines(true)`, las líneas vacías del final.
- **`registro.get("nombre")`** lee por el **nombre** de la columna, no por su posición: el archivo puede traer las columnas en otro orden o columnas de más.
- **El mismo `Validator`** que usa `@Valid` en el formulario. Spring Boot lo configura como *bean* y basta pedirlo en el constructor. Las reglas de `AlumnoFormulario` (`@NotBlank`, `@Pattern`, `@Past`…) son las mismas para un alumno que llega solo o en un archivo: **una sola fuente de reglas**.
- **Las matrículas**: un `Set` detecta las repetidas **dentro** del archivo, y `existsByMatricula`, las que ya están en la base.
- **El número de línea**: `getRecordNumber()` cuenta desde 1 con el primer alumno, que en el archivo está en la línea 2 (la 1 es el encabezado). La tabla muestra la línea del archivo, que es la que verá quien lo abra.
- **Dos clases de errores**: los de **una fila** (van en la tabla) y los de **todo el archivo** (faltan columnas, está vacío, es demasiado largo), que lanzan `ImportacionInvalidaException` y el controlador muestra arriba del formulario.
- **`revisar` es `readOnly`**: nada se escribe. `confirmar` es el único método que guarda, con el mismo `AlumnoServicio.agregar` de siempre (que además deja cada alta en la bitácora), y publica **un** evento más: «20 alumnos importados».

> [!nota] Excel y el BOM
>
> Excel guarda los CSV en UTF-8 con tres bytes invisibles al principio, `EF BB BF`, llamados **BOM** (*byte order mark*). Sin quitarlos, la primera columna no se llamaría `matricula`, sino `﻿matricula`, y la aplicación diría que falta. `BOMInputStream` los quita si están, y si no, no hace nada.

## ¿Dónde se recuerda la vista previa?

Entre el paso 2 y el paso 3 hay **dos peticiones distintas**, y HTTP no recuerda nada de una a otra. Hay tres formas de resolverlo:

| Forma | Ventaja | Problema |
| --- | --- | --- |
| Mandar el archivo otra vez en el paso 3 | Nada que guardar | El usuario tiene que volver a elegirlo |
| Mandar las filas en campos ocultos del formulario | Sin sesión | Quien edite el HTML **cambia lo que se guarda**: las filas ya no son confiables |
| **Guardarlas en la sesión** | Lo que se confirma es exactamente lo que se revisó | Ocupa memoria del servidor mientras tanto |

La aplicación usa la sesión (`HttpSession`): lo que se guarda es lo que **el servidor** revisó, no lo que vuelva del navegador. Y solo se guarda si **todas** las filas están bien.

## El controlador

```java title="src/main/java/com/tunombre/escuela/controlador/ImportacionControlador.java" en="escuela@l13"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.importacion.ImportacionInvalidaException;
import com.tunombre.escuela.importacion.ImportacionServicio;
import com.tunombre.escuela.importacion.VistaPrevia;
import com.tunombre.escuela.servicio.MatriculaRepetidaException;
import jakarta.servlet.http.HttpSession;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/** Importar alumnos desde un CSV, en tres pasos: elegir el archivo, ver qué pasaría y confirmar. */
@Controller
@RequestMapping("/alumnos/importar")
public class ImportacionControlador {

    /** Con qué nombre se guarda en la sesión lo que está esperando confirmación. */
    private static final String PENDIENTE = "importacionPendiente";

    private final ImportacionServicio importacion;

    public ImportacionControlador(ImportacionServicio importacion) {
        this.importacion = importacion;
    }

    /** Paso 1: el formulario para elegir el archivo. */
    @GetMapping
    public String formulario() {
        return "alumnos/importar";
    }

    /** Un archivo de ejemplo con el encabezado, para que nadie tenga que adivinar las columnas. */
    @GetMapping("/plantilla.csv")
    public ResponseEntity<String> plantilla() {
        String csv = String.join(",", ImportacionServicio.COLUMNAS) + "\nA-900,Nombre,Apellidos,2018-04-12,2,A\n";
        return ResponseEntity.ok()
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        ContentDisposition.attachment().filename("alumnos.csv").build().toString())
                .body(csv);
    }

    /** Paso 2: se lee el archivo y se muestra qué pasaría. Todavía no se guarda nada. */
    @PostMapping
    public String vistaPrevia(@RequestParam("archivo") MultipartFile archivo, HttpSession sesion, Model modelo)
            throws IOException {
        sesion.removeAttribute(PENDIENTE);
        if (archivo.isEmpty()) {
            modelo.addAttribute("error", "Elige un archivo CSV");
            return "alumnos/importar";
        }
        try {
            VistaPrevia vista = importacion.revisar(archivo.getInputStream());
            if (!vista.tieneErrores()) {
                // Solo se recuerdan las filas buenas, y solo si todas lo son: es todo o nada
                sesion.setAttribute(PENDIENTE, vista);
            }
            modelo.addAttribute("vista", vista);
            return "alumnos/vista-previa";
        } catch (ImportacionInvalidaException e) {
            modelo.addAttribute("error", e.getMessage());
            return "alumnos/importar";
        }
    }

    /** Paso 3: la dirección vio la vista previa y confirma. Se guardan los alumnos que se mostraron. */
    @PostMapping("/confirmar")
    public String confirmar(HttpSession sesion, RedirectAttributes redireccion) {
        VistaPrevia vista = (VistaPrevia) sesion.getAttribute(PENDIENTE);
        if (vista == null) {
            redireccion.addFlashAttribute("alerta", "No hay una importación pendiente. Sube el archivo otra vez.");
            return "redirect:/alumnos/importar";
        }
        sesion.removeAttribute(PENDIENTE);
        try {
            int cuantos = importacion.confirmar(vista.alumnos());
            redireccion.addFlashAttribute("aviso", "Se dio de alta a " + cuantos + " alumnos");
            return "redirect:/alumnos";
        } catch (MatriculaRepetidaException e) {
            // Otra persona dio de alta esa matrícula entre la vista previa y la confirmación: no se guardó ninguno
            redireccion.addFlashAttribute("alerta", "No se guardó ninguno. " + e.getMessage() + ". Sube el archivo otra vez.");
            return "redirect:/alumnos/importar";
        }
    }
}
```

- **`@RequestMapping("/alumnos/importar")`** en la clase: todas las rutas empiezan así. Spring prefiere una ruta fija (`/alumnos/importar`) sobre una con variable (`/alumnos/{id}`), por eso no choca con la ficha de un alumno.
- **`HttpSession`** como parámetro: Spring entrega la sesión de quien hace la petición. `setAttribute` y `getAttribute` la usan como un mapa.
- Al subir un archivo nuevo, **`removeAttribute`** descarta lo pendiente: nunca se confirma algo viejo.
- **`confirmar`** no recibe datos del navegador: toma la vista previa de la sesión y la **quita** antes de guardar. Un segundo clic, o el botón «atrás», no puede duplicar la importación.
- Si entre la vista previa y la confirmación **otra persona** dio de alta una de esas matrículas, `agregar` lanza `MatriculaRepetidaException` y la transacción deshace los que ya se habían guardado: el aviso dice que no se guardó ninguno.
- **`plantilla.csv`** responde con `Content-Disposition: attachment`, para que el navegador lo descargue en vez de mostrarlo. Un archivo de ejemplo evita la mitad de los errores de columnas.

Y la ruta es solo de la dirección:

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l13" fragmento
.requestMatchers("/docentes/**", "/bitacora/**", "/alumnos/nuevo", "/alumnos/*/editar", "/alumnos/importar/**").hasRole("ADMIN")
```

## Las páginas

```html title="src/main/resources/templates/alumnos/importar.html" en="escuela@l13"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Importar alumnos')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <p><a th:href="@{/alumnos}">← Alumnos</a></p>
        <h1>Importar alumnos desde un archivo</h1>
        <p th:replace="~{fragmentos :: aviso}"></p>
        <p th:if="${alerta}" class="alerta" th:text="${alerta}">Alerta</p>
        <p th:if="${error}" class="alerta" th:text="${error}">El archivo no sirve</p>

        <p>Sube un archivo <strong>CSV</strong> (cualquier hoja de cálculo sabe guardarlo así) con una fila por
            alumno y estas columnas:</p>
        <p><code>matricula, nombre, apellidos, fechaNacimiento, grado, grupo</code></p>
        <p>Antes de guardar nada verás una <strong>vista previa</strong>. Si una sola fila tiene errores, no se guarda
            ninguna: corrige el archivo y súbelo de nuevo.
            <a th:href="@{/alumnos/importar/plantilla.csv}">Descargar un archivo de ejemplo</a></p>

        <form method="post" enctype="multipart/form-data" th:action="@{/alumnos/importar}" class="campos">
            <label for="archivo">Archivo CSV</label>
            <input type="file" id="archivo" name="archivo" accept=".csv,text/csv" required>
            <button>Ver vista previa</button>
        </form>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

```html title="src/main/resources/templates/alumnos/vista-previa.html" en="escuela@l13" fragmento
<table>
    <thead>
        <tr><th class="numero">Línea</th><th>Matrícula</th><th>Nombre</th><th>Apellidos</th>
            <th>Nacimiento</th><th class="numero">Grado</th><th>Grupo</th><th>Estado</th></tr>
    </thead>
    <tbody>
        <tr th:each="fila : ${vista.filas}" th:classappend="${!fila.esValida()} ? 'reprobada'">
            <td class="numero" th:text="${fila.linea}">2</td>
            <td th:text="${fila.texto('matricula')}">A-101</td>
            <td th:text="${fila.texto('nombre')}">Pablo</td>
            <td th:text="${fila.texto('apellidos')}">Ortiz</td>
            <td th:text="${fila.texto('fechaNacimiento')}">2019-05-02</td>
            <td class="numero" th:text="${fila.texto('grado')}">2</td>
            <td th:text="${fila.texto('grupo')}">B</td>
            <td>
                <span th:if="${fila.esValida()}">✔ Lista</span>
                <ul th:unless="${fila.esValida()}" class="errores-de-fila">
                    <li th:each="error : ${fila.errores}" th:text="|${error.key}: ${error.value}|">matricula: error</li>
                </ul>
            </td>
        </tr>
    </tbody>
</table>
```

- **`fila.texto('matricula')`**: Thymeleaf llama al método `texto("matricula")` del *record*; lo que se muestra es lo que dijo el archivo.
- **`th:classappend`** pone en rojo las filas con errores (la clase `.reprobada` que ya existía).
- **`th:each="error : ${fila.errores}"`** recorre un `Map`: cada `error` tiene `key` y `value`.
- El botón de confirmar solo existe con `th:unless="${vista.tieneErrores()}"`: sin errores, el botón; con errores, el mensaje de que **no se guardó nada**.

## Pruébalo

Un archivo con tres alumnos, uno con una coma dentro del apellido:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ printf 'matricula,nombre,apellidos,fechaNacimiento,grado,grupo\nA-901,Pablo,Ortiz Vega,2019-05-02,2,B\nA-902,Rosa,"Ruiz, de la Peña",2018-09-14,3,A\nA-903,Tomás,Ávila Núñez,2020-02-29,1,C\n' > bueno.csv
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/alumnos/importar | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ curl -s -b galletas.txt -F "_csrf=$TOKEN" -F "archivo=@bueno.csv" http://localhost:8080/alumnos/importar | grep -E 'class="(aviso|alerta)"|Lista|Confirmar'
        <p class="aviso">
                        <span>✔ Lista</span>
                        <span>✔ Lista</span>
                        <span>✔ Lista</span>
            <button>Confirmar: dar de alta a <span>3</span> alumnos</button>
$ curl -s -b galletas.txt "http://localhost:8080/alumnos?texto=A-90" | grep -c "A-90[0-9]"
0
```

Hasta aquí **no se guardó nada** (la búsqueda no encuentra ninguno). Ahora la confirmación:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ printf 'matricula,nombre,apellidos,fechaNacimiento,grado,grupo\nA-901,Pablo,Ortiz Vega,2019-05-02,2,B\nA-902,Rosa,"Ruiz, de la Peña",2018-09-14,3,A\n' > bueno.csv
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/alumnos/importar | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ curl -s -b galletas.txt -F "_csrf=$TOKEN" -F "archivo=@bueno.csv" -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/importar
200
$ curl -s -b galletas.txt -d "_csrf=$TOKEN" -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/alumnos/importar/confirmar
302 http://localhost:8080/alumnos
$ curl -s -b galletas.txt http://localhost:8080/alumnos | grep 'class="aviso"'
        <p class="aviso">Se dio de alta a 2 alumnos</p>
$ curl -s -b galletas.txt "http://localhost:8080/alumnos?texto=A-90" | grep -o "A-90[0-9]"
A-901
A-902
$ curl -s -b galletas.txt -d "_csrf=$TOKEN" -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/alumnos/importar/confirmar
302 http://localhost:8080/alumnos/importar
```

La segunda confirmación (un doble clic, o volver atrás) **no hace nada**: ya no hay importación pendiente. Y un archivo con errores:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ printf 'matricula,nombre,apellidos,fechaNacimiento,grado,grupo\nA-904,Pablo,Ortiz,2019-05-02,2,B\nA-905,Rosa,Ruiz,14/09/2018,3,A\nA-001,Ana,Otra,2018-01-01,1,A\nA-904,Luis,Repetido,2018-01-01,9,Z\n' > malo.csv
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/alumnos/importar | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ curl -s -b galletas.txt -F "_csrf=$TOKEN" -F "archivo=@malo.csv" http://localhost:8080/alumnos/importar | grep -E 'class="alerta"|<li|Confirmar'
    <link rel="stylesheet" href="/css/estilos.css">
        <p class="alerta">
                            <li>fechaNacimiento: debe tener la forma AAAA-MM-DD</li>
                            <li>matricula: ya pertenece a otro alumno</li>
                            <li>grado: debe ser menor que o igual a 6</li>
                            <li>grupo: debe ser A, B o C</li>
                            <li>matricula: está repetida en el archivo</li>
$ curl -s -b galletas.txt -d "_csrf=$TOKEN" -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/alumnos/importar/confirmar
302 http://localhost:8080/alumnos/importar
$ curl -s -b galletas.txt http://localhost:8080/alumnos/importar | grep 'class="alerta"'
        <p class="alerta">No hay una importación pendiente. Sube el archivo otra vez.</p>
$ printf 'matricula,nombre,apellidos,fechaNacimiento,grado\nA-906,Pablo,Ortiz,2019-05-02,2\n' > corto.csv
$ curl -s -b galletas.txt -F "_csrf=$TOKEN" -F "archivo=@corto.csv" http://localhost:8080/alumnos/importar | grep 'class="alerta"'
        <p class="alerta">Al archivo le faltan las columnas: grupo</p>
$ rm -f bueno.csv malo.csv corto.csv
```

La línea 3 tiene la fecha mal escrita; la 4 repite una matrícula **que ya está en la base**; la 5 tiene tres errores a la vez (matrícula repetida **en el archivo**, grado y grupo). No hay botón de confirmar, y si se intenta confirmar de todos modos, el servidor responde que no hay nada pendiente. Un archivo al que le falta una columna ni siquiera llega a la vista previa.

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/importacion/ImportacionTest.java" en="escuela@l13" fragmento
void laVistaPreviaNoGuardaNadaYLaConfirmacionGuardaTodo() {
    long antes = alumnos.count();
    MockHttpSession sesion = new MockHttpSession();
    String archivo = ENCABEZADO + "A-901,Pablo,Ortiz Vega,2019-05-02,2,B\nA-902,Rosa,\"Ruiz, de la Peña\",2018-09-14,3,A\n";

    assertThat(mvc.perform(multipart("/alumnos/importar").file(csv(archivo)).session(sesion).with(csrf())))
            .hasStatusOk().hasViewName("alumnos/vista-previa");
    assertThat(alumnos.count()).isEqualTo(antes);

    assertThat(mvc.post().uri("/alumnos/importar/confirmar").session(sesion).with(csrf()))
            .hasStatus(HttpStatus.FOUND).hasRedirectedUrl("/alumnos");
    assertThat(alumnos.count()).isEqualTo(antes + 2);
    assertThat(alumnos.existsByMatricula("A-902")).isTrue();
}
```

`MockHttpSession` es la sesión de las pruebas: pasarla a las dos peticiones es lo que las hace «del mismo usuario».

```consola
$ ./gradlew test --tests '*ImportacionTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
ImportacionTest > unArchivoDeExcelConBomYUnaColumnaDeMenosSeExplican() PASSED
ImportacionTest > unDocenteNoImporta() PASSED
ImportacionTest > unaFilaConErroresImpideConfirmarTodo() PASSED
ImportacionTest > laVistaPreviaNoGuardaNadaYLaConfirmacionGuardaTodo() PASSED
BUILD SUCCESSFUL in 5s
```

> [!resumen] En resumen
>
> Importar con una persona delante son tres pasos: elegir, **ver qué pasaría** y confirmar. Commons CSV lee el archivo (con `BOMInputStream` para el BOM de Excel), el mismo `Validator` del formulario revisa cada fila, y lo que se confirma es lo que el **servidor** guardó en la sesión, no lo que vuelva del navegador. Todo o nada: con un solo error no hay botón, y si algo falla al guardar, la transacción deshace los que ya habían entrado.

> [!ejercicio] Retos
>
> 1. Acepta archivos con **punto y coma** (`;`), que es lo que guarda Excel en español. ¿Cómo sabes cuál separador usa el archivo? (Pista: mira la primera línea.)
> 2. En la vista previa, marca con otro color las filas que **ya existen** y ofrece actualizarlas en vez de rechazarlas (`INSERT … ON CONFLICT`).
> 3. Limpia la sesión si el usuario no confirma en 10 minutos. ¿Qué cambia si guardas la vista previa en la base de datos en vez de en la sesión?
> 4. Agrega el botón «Descargar las filas con errores» que devuelva un CSV con solo esas filas y una columna `error`, para corregirlo en la hoja de cálculo.
> 5. Importa también la **foto** de cada alumno desde un `.zip`: ¿qué riesgos tiene descomprimir un archivo que subió un usuario? (Pista: *zip slip*.)

---
titulo: "Respuestas estructuradas: un comentario para la boleta"
resumen: "Pedirle al modelo un objeto y no un texto: `.entity(Clase.class)`, el esquema JSON que Spring AI genera y explica al modelo, plantillas de usuario con datos de la escuela, minimizar lo que sale hacia el modelo, validar y reintentar cuando se sale del formato, y por qué lo que redacta es solo un borrador."
minutos: 50
orden: 2
---

En la lección anterior el modelo devolvía **texto libre**, que se muestra tal cual. Pero casi siempre que un programa usa un modelo quiere **datos**: una lista, un campo para cada cosa, algo que el código pueda revisar y usar. Spring AI lo resuelve con una idea sencilla: tú describes con una clase de Java lo que quieres, y él se encarga de pedírselo al modelo y de convertir su respuesta de vuelta.

Lo vas a usar para algo concreto: en la página de cada alumno, un botón **«Sugerir comentario para la boleta»** que redacta un **borrador** a partir de sus calificaciones.

## Lo que se le pide: un `record`

```java title="src/main/java/com/tunombre/escuela/asistente/ComentarioSugerido.java" en="escuela@l23"
package com.tunombre.escuela.asistente;

import com.fasterxml.jackson.annotation.JsonPropertyDescription;
import java.util.List;

/**
 * Lo que se le pide al modelo que devuelva. Spring AI convierte esta clase en un esquema JSON, se lo explica al modelo
 * (las descripciones ayudan) y convierte lo que contesta de vuelta en un objeto.
 */
public record ComentarioSugerido(
        @JsonPropertyDescription("De una a tres cosas que el alumno hace bien, en frases cortas")
        List<String> fortalezas,
        @JsonPropertyDescription("De una a tres materias o habilidades por reforzar, en frases cortas; vacío si no hay")
        List<String> areasDeMejora,
        @JsonPropertyDescription("El comentario para la boleta: de dos a cuatro oraciones dirigidas a la familia")
        String comentario) {
}
```

Las descripciones (`@JsonPropertyDescription`) **no son comentarios para ti**: viajan al modelo. Son parte de las instrucciones, y un modelo pequeño las sigue mejor cuanto más concretas sean («de dos a cuatro oraciones», «vacío si no hay»).

## Las instrucciones: dos archivos

El papel del modelo (siempre igual) va en el mensaje de sistema; lo que cambia en cada petición, en el de usuario:

```text title="src/main/resources/asistente/comentario-sistema.st" en="escuela@l23"
Eres un docente de primaria con experiencia que redacta comentarios para la boleta de calificaciones de sus alumnos.

Reglas:
- Escribe en español, con un tono cálido, respetuoso y constructivo, dirigido a la familia.
- Usa SOLO los datos que se te dan. No inventes calificaciones, conductas, nombres ni hechos que no aparezcan.
- No menciones el nombre del alumno: escribe «el alumno» o «su hijo o hija».
- No hagas diagnósticos médicos ni psicológicos, ni compares al alumno con otros.
- Una calificación menor a 6.0 es reprobatoria: menciónala con tacto y propón cómo reforzarla.
```

```text title="src/main/resources/asistente/comentario-usuario.st" en="escuela@l23"
Redacta el comentario de boleta de un alumno de {grado}° de primaria.

Sus calificaciones por materia (periodo 1, 2 y 3; «—» significa que todavía no se captura) y el promedio de cada materia:
{materias}

Promedio general: {general}
```

Fíjate en lo que **no** lleva: ni el nombre del alumno, ni su matrícula, ni sus apellidos. El comentario no los necesita (hasta se le pide que escriba «el alumno»), y lo que no sale de tu aplicación no se puede filtrar. Es el principio de **minimización de datos**: al modelo, solo lo indispensable.

## `.entity(…)`

```java title="src/main/java/com/tunombre/escuela/asistente/ComentarioServicio.java" en="escuela@l23"
package com.tunombre.escuela.asistente;

import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.servicio.AlumnoServicio;
import com.tunombre.escuela.servicio.CalificacionServicio;
import com.tunombre.escuela.servicio.DatosInvalidosException;
import com.tunombre.escuela.servicio.TablaCalificaciones;
import java.math.BigDecimal;
import java.util.List;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.converter.BeanOutputConverter;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;

/** Un BORRADOR del comentario de la boleta: la docente lo lee, lo corrige y decide si lo usa. El modelo no escribe en ningún lado. */
@Service
public class ComentarioServicio {

    private static final Logger log = LoggerFactory.getLogger(ComentarioServicio.class);
    private static final int INTENTOS = 2;
    private static final int MAXIMO_DEL_COMENTARIO = 600;

    private final ChatClient chat;
    private final AlumnoServicio alumnos;
    private final CalificacionServicio calificaciones;
    private final Resource plantillaDeUsuario;

    public ComentarioServicio(ChatClient.Builder constructor, AlumnoServicio alumnos, CalificacionServicio calificaciones,
                              @Value("classpath:asistente/comentario-sistema.st") Resource sistema,
                              @Value("classpath:asistente/comentario-usuario.st") Resource plantillaDeUsuario) {
        // Otro cliente, con otro papel: el Builder es un bean de "prototipo", cada inyección recibe uno nuevo
        this.chat = constructor.defaultSystem(sistema).build();
        this.alumnos = alumnos;
        this.calificaciones = calificaciones;
        this.plantillaDeUsuario = plantillaDeUsuario;
    }

    public ComentarioSugerido sugerirPara(Long alumnoId) {
        Alumno alumno = alumnos.obtener(alumnoId);
        TablaCalificaciones tabla = calificaciones.tablaDe(alumno);
        if (tabla.promedioGeneral() == null) {
            // Sin datos, el modelo inventaría: ni siquiera se le pregunta
            throw new DatosInvalidosException("Todavía no hay calificaciones capturadas para sugerir un comentario");
        }
        // Minimización de datos: al modelo van el grado y las calificaciones. Ni el nombre ni la matrícula.
        // .entity(convertidor) añade solo, al final del mensaje, las instrucciones del formato y el esquema JSON
        var convertidor = new BeanOutputConverter<>(ComentarioSugerido.class);
        RuntimeException ultimoFallo = null;
        for (int intento = 1; intento <= INTENTOS; intento++) {
            try {
                ComentarioSugerido sugerido = chat.prompt()
                        .user(usuario -> usuario.text(plantillaDeUsuario)
                                .param("grado", alumno.getGrado())
                                .param("materias", materias(tabla))
                                .param("general", tabla.promedioGeneral()))
                        .call()
                        .entity(convertidor);
                return validar(sugerido);
            } catch (RespuestaInvalidaException | JacksonException e) {
                // Un modelo pequeño a veces se sale del formato (texto de más, JSON incompleto): se vuelve a pedir.
                // JacksonException es lo que lanza el convertidor cuando lo que llegó no se puede leer como JSON
                log.warn("La respuesta del modelo no sirvió (intento {} de {}): {}", intento, INTENTOS, e.toString());
                ultimoFallo = e;
            } catch (RuntimeException e) {
                log.warn("El asistente no respondió: {}", e.toString());
                throw new AsistenteNoDisponibleException(e);
            }
        }
        throw new RespuestaInvalidaException("El modelo no devolvió un comentario válido", ultimoFallo);
    }

    /** Lo que sale de un modelo es una entrada más: se revisa antes de usarlo. */
    private static ComentarioSugerido validar(ComentarioSugerido sugerido) {
        if (sugerido == null || sugerido.comentario() == null || sugerido.comentario().isBlank()) {
            throw new RespuestaInvalidaException("El comentario viene vacío");
        }
        if (sugerido.comentario().length() > MAXIMO_DEL_COMENTARIO) {
            throw new RespuestaInvalidaException("El comentario es demasiado largo");
        }
        return new ComentarioSugerido(limpiar(sugerido.fortalezas()), limpiar(sugerido.areasDeMejora()), sugerido.comentario().strip());
    }

    /** Sin nulos ni renglones vacíos, y como máximo cinco. */
    private static List<String> limpiar(List<String> textos) {
        return textos == null ? List.of() : textos.stream().filter(t -> t != null && !t.isBlank()).map(String::strip).limit(5).toList();
    }

    private static String materias(TablaCalificaciones tabla) {
        return tabla.materias().stream()
                .map(r -> r.materia().getNombre() + ": " + r.periodos().stream().map(ComentarioServicio::nota).collect(Collectors.joining(", "))
                        + " (promedio " + nota(r.promedio()) + ")")
                .collect(Collectors.joining("\n"));
    }

    private static String nota(BigDecimal valor) {
        return valor == null ? "—" : valor.toPlainString();
    }
}
```

Lo central está en estas pocas líneas:

```java
var convertidor = new BeanOutputConverter<>(ComentarioSugerido.class);
… .call().entity(convertidor);
```

`entity(…)` hace tres cosas: (1) **agrega al final del mensaje** las instrucciones de formato, con el esquema JSON generado de tu `record`; (2) manda la petición; (3) **lee la respuesta como JSON** y construye el objeto. Si lo que llegó no es JSON, lanza una excepción de Jackson. (Con `.entity(ComentarioSugerido.class)` basta si no necesitas el convertidor aparte.)

Mira exactamente qué recibe el modelo. Esto lo imprime una prueba (`verElPromptCompleto`) con las calificaciones de la primera alumna del proyecto:

```consola
$ ./gradlew test --tests '*verElPromptCompleto' -i --rerun-tasks 2>&1 | sed -n '/=== SISTEMA/,/=== FIN/p' | sed 's/^    //' | sed '/=== FIN/d'
=== SISTEMA ===
Eres un docente de primaria con experiencia que redacta comentarios para la boleta de calificaciones de sus alumnos.

Reglas:
- Escribe en español, con un tono cálido, respetuoso y constructivo, dirigido a la familia.
- Usa SOLO los datos que se te dan. No inventes calificaciones, conductas, nombres ni hechos que no aparezcan.
- No menciones el nombre del alumno: escribe «el alumno» o «su hijo o hija».
- No hagas diagnósticos médicos ni psicológicos, ni compares al alumno con otros.
- Una calificación menor a 6.0 es reprobatoria: menciónala con tacto y propón cómo reforzarla.

=== USUARIO ===
Redacta el comentario de boleta de un alumno de 1° de primaria.

Sus calificaciones por materia (periodo 1, 2 y 3; «—» significa que todavía no se captura) y el promedio de cada materia:
Español: 9.5, —, — (promedio 9.5)
Matemáticas: 10.0, —, — (promedio 10.0)
Ciencias naturales: 9.0, —, — (promedio 9.0)
Historia: —, —, — (promedio —)
Formación cívica y ética: —, —, — (promedio —)

Promedio general: 9.5

Your response should be in JSON format.
Do not include any explanations, only provide a RFC8259 compliant JSON response following this format without deviation.
Do not include markdown code blocks in your response.
Remove the ```json markdown from the output.
Here is the JSON Schema instance your output must adhere to:
```{
  "$schema" : "https://json-schema.org/draft/2020-12/schema",
  "type" : "object",
  "properties" : {
    "areasDeMejora" : {
      "description" : "De una a tres materias o habilidades por reforzar, en frases cortas; vacío si no hay",
      "type" : "array",
      "items" : {
        "type" : "string"
      }
    },
    "comentario" : {
      "type" : "string",
      "description" : "El comentario para la boleta: de dos a cuatro oraciones dirigidas a la familia"
    },
    "fortalezas" : {
      "description" : "De una a tres cosas que el alumno hace bien, en frases cortas",
      "type" : "array",
      "items" : {
        "type" : "string"
      }
    }
  },
  "required" : [ "areasDeMejora", "comentario", "fortalezas" ],
  "additionalProperties" : false
}```
```

La parte final, desde «Your response should be in JSON format», **la puso Spring AI**: está en inglés porque así funcionan mejor esas instrucciones con casi todos los modelos, y tus propias instrucciones en español conviven con ella sin problema.

> [!aviso] No repitas el formato a mano
> Un error fácil: poner tú el esquema en tu plantilla **y** llamar a `entity(…)`. El modelo lo recibe dos veces. Es lo que hizo la primera versión de esta lección; la prueba que imprime el *prompt* lo delató. **Mirar lo que de verdad se manda** es la mejor herramienta para depurar un modelo.

## Cuando el modelo se sale del formato

Un modelo pequeño, a veces, contesta «¡Claro! Aquí tienes el comentario: …» antes del JSON, o lo corta a la mitad. No es un fallo raro: es **parte del trato** con un modelo. Por eso el servicio:

1. **Atrapa** `JacksonException` (no se pudo leer) y `RespuestaInvalidaException` (se leyó, pero no sirve).
2. **Reintenta una vez**: lo que cambia entre intentos es el azar del modelo, así que el segundo suele salir.
3. Si tampoco, falla con un mensaje claro (`502 Bad Gateway`: el servicio del que dependemos contestó algo inservible), no con un error 500.

Y **valida** lo que sí se leyó (`validar`): que el comentario no venga vacío, que no pase de 600 caracteres, que las listas no traigan renglones en blanco ni más de cinco elementos. La respuesta de un modelo es **entrada no confiable**: igual que un formulario, se revisa antes de usarla.

Otra decisión que cuesta cero: **si el alumno no tiene calificaciones, ni siquiera se le pregunta al modelo** (`400`). Sin datos, inventaría un comentario convincente y falso, que es lo peor que podría pasar en una boleta.

## El controlador

```java title="src/main/java/com/tunombre/escuela/asistente/ComentarioControlador.java" en="escuela@l23"
package com.tunombre.escuela.asistente;

import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;

/**
 * «Sugerir comentario» en la página de un alumno: solo para quien puede ver a ese alumno.
 * La ruta cuelga de /asistente y no de /alumnos: en SeguridadConfig, todo POST bajo /alumnos/** es de la dirección.
 */
@Controller
@RequestMapping("/asistente/comentario/{id}")
public class ComentarioControlador {

    private final ComentarioServicio comentarios;

    public ComentarioControlador(ComentarioServicio comentarios) {
        this.comentarios = comentarios;
    }

    @PostMapping
    @PreAuthorize("@permisos.puedeVerAlumno(#id)")
    public String sugerir(@PathVariable Long id, Model modelo) {
        modelo.addAttribute("sugerencia", comentarios.sugerirPara(id));
        return "alumnos/comentario :: sugerencia";
    }

    @ExceptionHandler(RespuestaInvalidaException.class)
    @ResponseStatus(HttpStatus.BAD_GATEWAY)
    public String respuestaInvalida(Model modelo) {
        modelo.addAttribute("fallo", "El asistente no logró redactar un comentario válido. Inténtalo de nuevo.");
        return "alumnos/comentario :: sugerencia";
    }

    @ExceptionHandler(AsistenteNoDisponibleException.class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    public String noDisponible(Model modelo) {
        modelo.addAttribute("fallo", "El asistente no está disponible en este momento. Inténtalo más tarde.");
        return "alumnos/comentario :: sugerencia";
    }
}
```

Dos cosas que importan:

- **`@PreAuthorize("@permisos.puedeVerAlumno(#id)")`**, la misma regla de la página del alumno. Una docente solo pide borradores de **sus** alumnos, y si no puede, el modelo ni se entera. La seguridad la decide tu código, nunca el modelo.
- La ruta empieza con `/asistente/…` y **no** con `/alumnos/…`. Una primera versión usaba `/alumnos/{id}/comentario` y daba `403` a las docentes: en la configuración de seguridad, todo `POST` bajo `/alumnos/**` es de la dirección. Un `POST` que no cambia nada (solo *pide* un borrador) pertenece a otra parte de la ruta.

## La pantalla

En la página del alumno, el botón:

```html title="src/main/resources/templates/alumnos/detalle.html" en="escuela@l23" fragmento
<!-- Un formulario y no un botón suelto: th:action le agrega el token CSRF, y htmx manda los campos del formulario -->
<form method="post" th:action="@{/asistente/comentario/{id}(id=${alumno.id})}"
      th:hx-post="@{/asistente/comentario/{id}(id=${alumno.id})}"
      hx-target="#sugerencia" hx-swap="outerHTML" hx-indicator="#redactando">
    <button class="secundario">Sugerir comentario para la boleta</button>
    <span id="redactando" class="htmx-indicator">Redactando…</span>
</form>
```

Va **dentro de un formulario**, aunque no tenga campos que llenar. Un `<button hx-post="…">` suelto también haría la petición, pero **sin el token CSRF**: Spring Security la rechaza con `403` y el borrador nunca aparece. Es la regla de [la lección de calificaciones del proyecto](/cursos/java/proyecto-escuela/calificaciones.html): un `<form>` con `th:action` es lo que hace que Thymeleaf agregue el campo oculto `_csrf`, y htmx manda los campos del formulario donde está el botón. Una prueba lo revisa en la página real, porque las demás pruebas agregan el token por su cuenta (`with(csrf())`) y nunca lo notarían.

La respuesta reemplaza el `<div id="sugerencia">` vacío:

```html title="src/main/resources/templates/alumnos/comentario.html" en="escuela@l23"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<body>
    <!-- Lo que htmx pone en #sugerencia de la página del alumno -->
    <div id="sugerencia" th:fragment="sugerencia" aria-live="polite">
        <p th:if="${fallo}" class="alerta" th:text="${fallo}">No disponible</p>
        <div th:if="${sugerencia}" class="sugerencia">
            <p class="nota"><strong>Borrador del asistente.</strong> Léelo y corrígelo: puede equivocarse. No se guarda en ningún lado.</p>
            <div th:if="${!sugerencia.fortalezas.isEmpty()}">
                <strong>Fortalezas</strong>
                <ul><li th:each="f : ${sugerencia.fortalezas}" th:text="${f}">Participa en clase</li></ul>
            </div>
            <div th:if="${!sugerencia.areasDeMejora.isEmpty()}">
                <strong>Por reforzar</strong>
                <ul><li th:each="a : ${sugerencia.areasDeMejora}" th:text="${a}">Matemáticas</li></ul>
            </div>
            <label for="comentario-sugerido"><strong>Comentario sugerido</strong></label>
            <textarea id="comentario-sugerido" rows="5" th:text="${sugerencia.comentario}">…</textarea>
        </div>
    </div>
</body>
</html>
```

El texto sugerido aparece **dentro de un `<textarea>`**, para que la docente lo corrija, y con un aviso de que es un borrador que **no se guarda en ningún lado**: el modelo no escribe en la base de datos. Quien decide qué va a la boleta es una persona.

## Pruébalo

Las pruebas usan el modelo de mentira de la lección anterior, ahora con una cola de respuestas (`contestaEnOrden`) para simular que el primero falla y el segundo acierta:

```java title="src/test/java/com/tunombre/escuela/asistente/ComentarioTest.java" en="escuela@l23" fragmento
void alModeloVanLasCalificacionesNoElNombreNiLaMatricula() {
    Alumno ana = ana();
    modelo.contesta(JSON_VALIDO);

    pedir(ana.getId()).exchange();

    String usuario = modelo.ultimo().getUserMessage().getText();
    assertThat(usuario).contains("1° de primaria", "Español:", "Promedio general:")
            .doesNotContain(ana.getNombre()).doesNotContain(ana.getApellidos()).doesNotContain(ana.getMatricula());
    // Y Spring AI le explicó el formato: el esquema JSON de ComentarioSugerido, con las descripciones de cada campo
    assertThat(usuario).contains("\"comentario\"", "fortalezas", "dos a cuatro oraciones");
    assertThat(modelo.ultimo().getSystemMessage().getText()).contains("No menciones el nombre del alumno");
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/ComentarioTest.java" en="escuela@l23" fragmento
void siElModeloSeSaleDelFormatoSeVuelveAPedirUnaVez() {
    modelo.contestaEnOrden("Claro, aquí tienes el comentario: ¡Es un gran alumno!", JSON_VALIDO);

    assertThat(pedir(ana().getId())).hasStatusOk().bodyText().contains("El alumno muestra constancia");
    assertThat(modelo.recibidos()).hasSize(2);
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/ComentarioTest.java" en="escuela@l23" fragmento
void unDocenteNoPideBorradoresDeAlumnosDeOtroGrupoYElModeloNiSeEntera() {
    // Jorge solo tiene 2° A; Ana es de 1° A
    assertThat(pedir(ana().getId())).hasStatus(HttpStatus.FORBIDDEN);
    assertThat(modelo.recibidos()).isEmpty();
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/ComentarioTest.java" en="escuela@l23" fragmento
void elBotonDeLaFichaVaEnUnFormularioConElTokenCsrf() throws Exception {
    // Un hx-post sin el token CSRF recibe 403. Las demás pruebas lo agregan con csrf(), así que no lo verían:
    // esta revisa que la página de verdad lo mande
    String ficha = mvc.get().uri("/alumnos/{id}", ana().getId()).exchange().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);

    var formulario = java.util.regex.Pattern.compile("<form[^>]*hx-post=\"/asistente/comentario/\\d+\"[\\s\\S]*?</form>").matcher(ficha);
    assertThat(formulario.find()).as("el botón del comentario va dentro de un formulario con hx-post").isTrue();
    assertThat(formulario.group()).contains("name=\"_csrf\"");
}
```

```consola
$ ./gradlew test --tests '*ComentarioTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|BUILD"
ComentarioTest > siElModeloSeSaleDelFormatoSeVuelveAPedirUnaVez() PASSED
ComentarioTest > elBotonDeLaFichaVaEnUnFormularioConElTokenCsrf() PASSED
ComentarioTest > unComentarioDemasiadoLargoOVacioSeRechaza() PASSED
ComentarioTest > sinCalificacionesNiSiquieraSePreguntaAlModelo() PASSED
ComentarioTest > elBorradorSeLeeDeLaRespuestaEstructuradaDelModelo() PASSED
ComentarioTest > alModeloVanLasCalificacionesNoElNombreNiLaMatricula() PASSED
ComentarioTest > siTampocoLaSegundaVezSirveElResultadoEsUnAvisoNoUnError500() PASSED
ComentarioTest > verElPromptCompleto() PASSED
ComentarioTest > unDocenteNoPideBorradoresDeAlumnosDeOtroGrupoYElModeloNiSeEntera() PASSED
BUILD SUCCESSFUL in 7s
```

> [!nota] Lo que dijo un modelo real
> Las pruebas comprueban **tu** código con respuestas inventadas por nosotros. Para ver el texto de verdad se pidió el borrador de la alumna A-001 (Español 9.5, Matemáticas 10.0, Ciencias naturales 9.0, sin más calificaciones) **tres veces** a `qwen3:1.7b`. Las tres salidas **cumplieron el formato** (JSON válido, sin reintentos), pero:
>
> - Las tres **inventaron** cosas que no estaban en los datos: «atención en clase», «trabajo en equipo», «es un buen observador y organizado en sus tareas». Justo lo que la regla «usa SOLO los datos que se te dan» prohíbe.
> - Una puso «Ciencias naturales» entre lo **por reforzar**, con 9.0.
> - Dos veces escribió «el alumno» y una «tu hijo», aunque el nombre nunca viajó: la minimización funcionó.
> - Cada ejecución salió distinta, y tardó unos 15 segundos.
>
> Un modelo más grande se equivoca menos en esto, pero **ninguno** lo garantiza. Es la mejor razón para que el texto aparezca como borrador editable y no se guarde solo: **quien firma la boleta es una persona**.

> [!resumen] En resumen
>
> `.entity(Clase.class)` convierte la respuesta del modelo en un objeto: Spring AI genera el esquema JSON de tu `record`, se lo explica al modelo y lee lo que contesta. Hay que: mandarle solo los datos indispensables, atrapar lo que no se pudo leer, reintentar una vez, validar lo que sí se leyó, no preguntar cuando no hay datos y mantener a una persona como quien decide.

> [!ejercicio] Retos
>
> 1. Agrega al `record` un campo `tono` (`enum Tono { POSITIVO, NEUTRO, PREOCUPANTE }`). ¿Cómo aparece en el esquema? Úsalo para colorear el borrador en pantalla.
> 2. Ahora los alumnos con promedio menor a 6.0 reciben el mismo tipo de comentario que los demás. Cambia las instrucciones para que en ese caso se sugiera una plática con la familia y escribe la prueba que verifique que el aviso **llega** al modelo.
> 3. El borrador se pierde al recargar la página. ¿Qué cambiaría si lo guardaras? Piensa en la bitácora y en quién lo escribió: ¿el modelo o la docente que lo aprobó?
> 4. Con Ollama encendido, pide diez borradores del mismo alumno. ¿Cuántos cumplen el formato? ¿Cuántos mencionan su nombre aunque no se les dio? Anótalo.
> 5. El reintento de `ComentarioServicio` está escrito a mano para que veas cada paso. Spring AI 2.1 trae `StructuredOutputValidationAdvisor` (`builder().outputType(ComentarioSugerido.class).maxRepeatAttempts(1)`), un *advisor* que revisa la respuesta contra el esquema y vuelve a preguntar si no lo cumple. Cámbialo por el bucle y corre `ComentarioTest`: ¿qué pruebas siguen pasando sin tocarlas? ¿Qué parte de `validar` sigue haciendo falta (pista: el esquema no sabe de «600 caracteres»)?

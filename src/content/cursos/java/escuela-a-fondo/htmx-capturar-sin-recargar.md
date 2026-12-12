---
titulo: "htmx: capturar sin recargar"
resumen: "Guardar cada calificación al salir del campo, sin recargar y sin perder el lugar: un formulario por renglón, `hx-post` con `hx-trigger=\"change\"`, varios fragmentos en una respuesta (`FragmentsRendering` y `hx-swap-oob`), errores de validación con `422` y qué respuestas no pinta htmx (`noSwap`), y la mejora progresiva que mantiene el formulario funcionando sin JavaScript."
minutos: 45
orden: 5
---

La captura de calificaciones de [la lección 7 del proyecto](/cursos/java/proyecto-escuela/calificaciones.html) es un formulario grande: la docente escribe 30 notas y presiona «Guardar» una sola vez. Si se equivoca en una, ve el error **después** de enviar todo, con la página recargada. Con htmx puedes hacerlo como en una hoja de cálculo: cada nota **se guarda al salir del campo**, con su ✔ o su error **al lado**, y un contador de avance (*«Capturadas: 12 de 30»*) que se actualiza solo.

## El diseño: un formulario por renglón

htmx manda los valores del formulario donde está el elemento. En un formulario con 30 notas, eso sería **las 30** cada vez. La solución más simple es **dejar de tener un solo formulario**: cada renglón es su propio `<form>`, con su `alumnoId`, la materia, el periodo y **una** nota.

| | Un formulario grande | Un formulario por renglón |
| --- | --- | --- |
| Se envía | Todo junto, con «Guardar» | Cada nota, al salir del campo |
| Errores | Todos, después de enviar | El de esa nota, al momento |
| Sin JavaScript | Funciona | Funciona (Intro envía el renglón) |
| Una nota se pierde si… | Se cierra la página sin guardar | Nunca: ya se guardó |

Y como cada renglón es un formulario normal, **sin JavaScript sigue funcionando**: Intro lo envía y la página se recarga con un aviso.

## El fragmento de una celda

```html title="src/main/resources/templates/calificaciones/celda.html" en="escuela@l16"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<body>
    <!-- Cada renglón es su propio formulario: guarda solo a ese alumno. Sin JavaScript, Intro lo envía y la página se recarga.
         `renglon` es el de la vuelta del th:each o, en la respuesta de htmx, el que llegó; `valor` y `error` solo existen si no era válido -->
    <form th:fragment="celda" method="post" class="celda" th:id="|celda-${renglon.alumnoId}|"
          th:action="@{/calificaciones/{grado}/{grupo}/celda(grado=${grado}, grupo=${grupo})}"
          th:hx-post="@{/calificaciones/{grado}/{grupo}/celda(grado=${grado}, grupo=${grupo})}"
          hx-trigger="change, submit" hx-sync="this:replace" hx-target="this" hx-swap="outerHTML">
        <input type="hidden" name="materia" th:value="${captura.materia}">
        <input type="hidden" name="periodo" th:value="${captura.periodo}">
        <input type="hidden" name="alumnoId" th:value="${renglon.alumnoId}">
        <input name="calificacion" th:id="|calificacion-${renglon.alumnoId}|" class="calificacion"
               inputmode="decimal" autocomplete="off" th:classappend="${error} ? 'invalido'"
               th:value="${valor != null} ? ${valor} : ${renglon.calificacion}"
               th:attr="aria-label=|Calificación de ${renglon.nombre}|">
        <span class="ok" th:if="${guardada}">✔ Guardada</span>
        <span class="error" th:if="${error}" th:text="${error}">Error</span>
    </form>
</body>
</html>
```

- **`hx-post`** (con `th:hx-post`, igual que `th:href`) envía el formulario con `POST` y el token CSRF: por eso el `th:action`, que hace que Thymeleaf agregue el campo oculto `_csrf`, que htmx manda con el resto.
- **`hx-trigger="change, submit"`**: `change` ocurre cuando el campo **pierde el foco** habiendo cambiado de valor; `submit`, cuando se presiona Intro. Las dos cosas pueden ocurrir juntas (Intro dispara las dos), así que…
- **`hx-sync="this:replace"`**: si ya hay una petición de este formulario en vuelo, la nueva **reemplaza** a la anterior en vez de mandar las dos.
- **`hx-target="this"` con `hx-swap="outerHTML"`**: la respuesta **reemplaza al formulario completo** (la celda con su mensaje), no solo su contenido.
- **`th:value="${valor != null} ? ${valor} : ${renglon.calificacion}"`**: si la nota no era válida, se vuelve a mostrar **lo que se escribió** (`valor`, aunque ni siquiera sea un número), no la guardada.
- **Fragmento en su propio archivo.** Un `th:fragment` dentro de la página también se dibuja **en la página** (con variables que todavía no existen). En un archivo aparte, solo se usa cuando alguien lo pide.
- **La raíz del fragmento es el `<form>`, no el `<td>`.** Un `<td>` suelto en una respuesta de htmx no sirve: el navegador, al interpretar el HTML fuera de una tabla, descarta la etiqueta. La celda `<td>` se queda en la página, y el fragmento es solo lo que cambia.
- **El nombre del alumno no viaja en la petición** (para qué mandarlo, si el servidor lo sabe): el controlador lo toma de la captura, que sale de la base. Es lo que usa el `aria-label` («Calificación de López García, Ana»), que sirve a los lectores de pantalla.

La página lo usa una vez por alumno, con `th:replace`:

```html title="src/main/resources/templates/calificaciones/captura.html" en="escuela@l16" fragmento
<div th:unless="${captura.renglones.isEmpty()}">
    <p class="nota">Del 5.0 al 10.0, con un decimal. Cada calificación se guarda al salir del campo
        (o con Intro). Déjala vacía para quitarla.</p>

    <!-- El contador de avance: htmx lo reemplaza desde la respuesta de cada celda (hx-swap-oob) -->
    <p id="avance" th:fragment="avance" class="nota"
       th:attr="hx-swap-oob=${oob} ? 'true' : null">
        Capturadas: <strong th:text="${captura.capturadas()}">3</strong> de
        <strong th:text="${#lists.size(captura.renglones)}">4</strong>
    </p>

    <table>
        <thead><tr><th>Alumno</th><th class="numero">Calificación</th></tr></thead>
        <tbody>
            <tr th:each="renglon : ${captura.renglones}">
                <td th:text="${renglon.nombre}">López García, Ana</td>
                <td class="numero"><th:block th:replace="~{calificaciones/celda :: celda}"></th:block></td>
            </tr>
        </tbody>
    </table>
```

`renglon` es la variable de `th:each`; el fragmento la lee tal cual. Y en la respuesta de htmx, `renglon` es el que **llegó** en la petición.

## El contador: un segundo fragmento en la misma respuesta

Al guardar una nota, hay que cambiar **dos** cosas de la página: la celda y el contador «Capturadas: 12 de 30». htmx solo reemplaza **un** objetivo por respuesta… salvo que la respuesta traiga otros elementos marcados con **`hx-swap-oob="true"`** (*out of band*, «fuera de banda»): htmx los busca en la página **por su `id`** y los reemplaza donde estén.

Para armar una respuesta con dos fragmentos, Spring tiene **`FragmentsRendering`**: una lista de vistas (o fragmentos de Thymeleaf) que se escriben una tras otra en la misma respuesta. Y el contador, que es el mismo fragmento `avance` de la página, se marca como *oob* solo cuando va en la respuesta de htmx:

```html title="src/main/resources/templates/calificaciones/captura.html" en="escuela@l16" fragmento
<!-- El contador de avance: htmx lo reemplaza desde la respuesta de cada celda (hx-swap-oob) -->
<p id="avance" th:fragment="avance" class="nota"
   th:attr="hx-swap-oob=${oob} ? 'true' : null">
    Capturadas: <strong th:text="${captura.capturadas()}">3</strong> de
    <strong th:text="${#lists.size(captura.renglones)}">4</strong>
</p>
```

`th:attr="hx-swap-oob=${oob} ? 'true' : null"` pone el atributo solo si la variable `oob` existe; con `null`, Thymeleaf **omite** el atributo. En la página normal no hay `oob`, y en la respuesta de htmx sí.

## El controlador

```java title="src/main/java/com/tunombre/escuela/controlador/CalificacionControlador.java" en="escuela@l16" fragmento
/** La captura de calificaciones de un grupo: /calificaciones/1/A?materia=ESPANOL&periodo=1 */
@Controller
@RequestMapping("/calificaciones/{grado}/{grupo}")
@PreAuthorize("@permisos.puedeVerGrupo(#grado, #grupo)")
public class CalificacionControlador {

    private final CalificacionServicio calificaciones;

    public CalificacionControlador(CalificacionServicio calificaciones) {
        this.calificaciones = calificaciones;
    }
```

Lo importante:

- **Reutiliza todo.** `CapturaFormulario.Renglon` ya tenía `alumnoId` y `calificacion` con sus reglas (`@DecimalMin`, `@Digits`…); el formulario de un renglón se llama igual, así que Spring lo llena **con el mismo objeto** y `@Valid` lo valida con **las mismas reglas**. Y `calificaciones.guardar(…)` es el mismo método de siempre (que además revisa que el alumno sea **de ese grupo**: un `alumnoId` cambiado a mano da `400`, no guarda la nota de otro grupo).
- **`@RequestHeader("HX-Request")`**: sin htmx (el formulario sin JavaScript), guarda y **redirige** con un aviso, el patrón *Post/Redirect/Get* de siempre.
- **`FragmentsRendering`**: la celda y el contador, en una respuesta. `fragment(…)` es la forma actual de agregarlos.
- **`422 Unprocessable Content`** si la nota no es válida: la petición llegó bien, pero lo que dice no se puede guardar. Es el código que mejor describe un error de validación.
- El `valor` y el `error` que lee el fragmento salen del `BindingResult`: `getFieldValue("calificacion")` devuelve lo que se escribió, **incluso si no era un número**.

## htmx y los errores: qué respuestas no se pintan

htmx pinta **cualquier** respuesta que llegue, también un `422`: el mensaje de error de **esa** nota es justo lo que queremos ver en la celda. Solo hay dos excepciones de fábrica, `204` y `304`, que no traen nada que poner. Pero no toda respuesta de error es un fragmento: si la sesión venció, Spring contesta un `403`, y si algo falla en el servidor, la **página de error completa** (con su menú y su pie). Meter esa página dentro de una celda de la tabla sería peor que no hacer nada.

La lista de códigos que htmx **no** pinta se llama `noSwap`, y se configura en una etiqueta `<meta>` del `<head>` común:

```html title="src/main/resources/templates/fragmentos.html" en="escuela@l16" fragmento
<!-- htmx pinta toda respuesta salvo las de noSwap. Las páginas de error completas (400–409, 413, 500) no se meten en un
     bloque; los errores que el servidor contesta con un fragmento (422) sí -->
<meta name="htmx-config" content='{"noSwap": [204, 304, "40x", 413, 500]}'>
```

Cada elemento de la lista es un código exacto (`413`, `500`) o un patrón con `x`: `"40x"` son del `400` al `409`, y `"4xx"` serían **todos** los `4xx`. Aquí no sirve `"4xx"`, porque se tragaría el `422`.

| Código | Qué pasa |
| --- | --- |
| `200` | Se pinta la celda (y el contador) |
| **`422`** | **Se pinta la celda** con lo que se escribió y su error |
| `204`, `304` | No se cambia nada: no hay contenido |
| `400`–`409`, `413`, `500` | No se cambia nada: es una página de error completa |

Un `403` (sesión vencida) o un `500` **no** pintan nada dentro de la celda, y es lo correcto. Si algún día un elemento necesita algo distinto para un código, htmx también acepta reglas en el propio elemento, como `hx-status:422="swap:none"`; la regla general, para todo el sitio, va en el `<meta>`.

## Pruébalo

Lo que htmx manda y recibe, con `curl`:

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ TOKEN=$(curl -s -b galletas.txt "http://localhost:8080/calificaciones/1/A?materia=HISTORIA&periodo=3" | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ curl -s -b galletas.txt -H "HX-Request: true" -d "_csrf=$TOKEN&materia=HISTORIA&periodo=3&alumnoId=1&calificacion=8.5" -o celda.html -w "%{http_code}\n" http://localhost:8080/calificaciones/1/A/celda
200
$ grep -E 'id="(celda|avance)|Guardada|hx-swap-oob|<strong' celda.html
<form method="post" class="celda" id="celda-1"
        <span class="ok">✔ Guardada</span>
    </form><p id="avance" class="nota" hx-swap-oob="true">
                Capturadas: <strong>1</strong> de
                <strong>4</strong>
$ curl -s -b galletas.txt -H "HX-Request: true" -d "_csrf=$TOKEN&materia=HISTORIA&periodo=3&alumnoId=2&calificacion=11" -o error.html -w "%{http_code}\n" http://localhost:8080/calificaciones/1/A/celda
422
$ grep -E 'class="(error|ok)|invalido|value="11"' error.html
        <input name="calificacion" id="calificacion-2" class="calificacion invalido"
               inputmode="decimal" autocomplete="off" value="11" aria-label="Calificación de Hernández Ruiz, Bruno">
        <span class="error">va del 5.0 al 10.0</span>
$ curl -s -b galletas.txt -d "_csrf=$TOKEN&materia=HISTORIA&periodo=3&alumnoId=1&calificacion=9" -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/calificaciones/1/A/celda
302 http://localhost:8080/calificaciones/1/A?materia=HISTORIA&periodo=3
$ curl -s -b galletas.txt -d "_csrf=$TOKEN&materia=HISTORIA&periodo=3&alumnoId=8&calificacion=9" -o /dev/null -w "%{http_code}\n" http://localhost:8080/calificaciones/1/A/celda
400
$ rm celda.html error.html
```

La primera respuesta es `200` y trae **dos** elementos: el formulario de la celda con su «✔ Guardada» y el `<p id="avance" hx-swap-oob="true">` con el contador nuevo. La segunda es `422`, con la nota mal escrita (`11`) todavía en el campo, la clase `invalido` y el mensaje. La tercera, sin `HX-Request`, es el formulario de siempre: guarda y redirige. Y la última intenta calificar a un alumno de **otro grupo** cambiando el `alumnoId`: `400`.

Para verlo en el navegador, entra como Lucía a `/calificaciones/1/A`, escribe una nota y presiona Tab: la celda dice «✔ Guardada», el contador sube, la página no parpadea y el cursor ya está en el campo del siguiente alumno. Escribe un `11` y verás el error **en ese renglón**, con lo que escribiste todavía ahí.

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/HtmxCapturaTest.java" en="escuela@l16" fragmento
void unaCeldaValidaSeGuardaYLaRespuestaTraeLaCeldaYElContador() {
    Alumno ana = ana();
    var respuesta = mvc.post().uri("/calificaciones/1/A/celda").with(csrf()).header("HX-Request", "true")
            .param("materia", Materia.HISTORIA.name()).param("periodo", "2")
            .param("alumnoId", ana.getId().toString()).param("calificacion", "8.5").exchange();

    assertThat(respuesta).hasStatusOk().bodyText()
            .contains("✔ Guardada", "id=\"celda-" + ana.getId() + "\"")
            .contains("id=\"avance\"", "hx-swap-oob=\"true\"")
            .doesNotContain("<html");
    assertThat(calificaciones.findByAlumno(ana))
            .anySatisfy(c -> assertThat(c.getCalificacion()).isEqualByComparingTo("8.5"));
}
```

```java title="src/test/java/com/tunombre/escuela/HtmxCapturaTest.java" en="escuela@l16" fragmento
void unaCeldaInvalidaRespondeCuatroCientosVeintidosConSuErrorYNoGuarda() {
    Alumno ana = ana();
    long antes = calificaciones.count();
    var respuesta = mvc.post().uri("/calificaciones/1/A/celda").with(csrf()).header("HX-Request", "true")
            .param("materia", Materia.HISTORIA.name()).param("periodo", "2")
            .param("alumnoId", ana.getId().toString()).param("calificacion", "11").exchange();

    assertThat(respuesta).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT).bodyText()
            .contains("va del 5.0 al 10.0", "value=\"11\"", "Calificación de López García, Ana");
    assertThat(calificaciones.count()).isEqualTo(antes);
}
```

```consola
$ ./gradlew test --tests '*HtmxCapturaTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
HtmxCapturaTest > unaCeldaValidaSeGuardaYLaRespuestaTraeLaCeldaYElContador() PASSED
HtmxCapturaTest > sinHtmxElFormularioDeSiempreGuardaYRedirige() PASSED
HtmxCapturaTest > noSeCalificaAUnAlumnoDeOtroGrupoCambiandoElId() PASSED
HtmxCapturaTest > unaCeldaInvalidaRespondeCuatroCientosVeintidosConSuErrorYNoGuarda() PASSED
HtmxCapturaTest > laPaginaDeCapturaTraeUnFormularioPorAlumno() PASSED
BUILD SUCCESSFUL in 5s
```

> [!resumen] En resumen
>
> Con htmx, cada renglón es su propio formulario: `hx-post` con `hx-trigger="change, submit"` lo guarda al salir del campo, `hx-target="this"` y `outerHTML` reemplazan esa celda, y la misma respuesta puede traer otro fragmento (el contador, con `hx-swap-oob`) gracias a `FragmentsRendering`. Los errores de validación son `422` y htmx los pinta; las páginas de error completas (`403`, `500`…) no, porque van en la lista `noSwap` de `htmx-config`. Sin JavaScript, el mismo formulario guarda y redirige: **mejora progresiva**.

> [!ejercicio] Retos
>
> 1. Muestra un «Guardando…» al lado de la nota mientras la petición está en curso (`hx-indicator`).
> 2. Haz que el ✔ **desaparezca** a los 3 segundos (Pista: htmx puede esperar con `hx-trigger="load delay:3s"` en un elemento de la respuesta).
> 3. Agrega el **promedio del grupo** en esa materia y periodo como otro fragmento `oob`, para que se actualice con cada nota.
> 4. Qué pasa si la docente escribe una nota y **cierra la pestaña antes de salir del campo**? ¿Cómo lo evitarías? (Pista: el evento `input` con `delay`.)
> 5. ¿Qué pasa con la bitácora? Cada nota guardada publica un evento «Captura». Cambia el servicio para que varias notas seguidas del mismo grupo no llenen la bitácora.

---
titulo: "La respuesta palabra por palabra"
resumen: "Por qué un asistente que tarda 20 segundos se siente roto si no muestra nada, cómo `.stream().content()` entrega la respuesta en pedazos, contestar el POST del formulario con Server-Sent Events para que la pregunta nunca viaje en la URL, cómo la extensión SSE de htmx pinta cada trozo al llegar, escapar cada trozo (y sus saltos de línea), y por qué en un flujo las herramientas se quedan sin identidad."
minutos: 50
orden: 5
---

Un modelo local genera unas pocas palabras por segundo. Una respuesta de un párrafo puede tardar medio minuto. Si la pantalla se queda en «Pensando…» todo ese tiempo, parece que se rompió; si las palabras van apareciendo, la persona empieza a leer a los dos segundos y el mismo tiempo se siente razonable. Por eso los asistentes escriben «en vivo».

Ya conoces las piezas: en la lección de la bitácora el servidor empujaba mensajes con **SSE** y htmx los pintaba con su extensión. Aquí es lo mismo, con dos diferencias: los mensajes son **los pedazos de la respuesta del modelo**, y no hay una conexión que se quede abierta esperando: el flujo es **la respuesta del formulario**, y termina cuando el modelo termina.

## Del lado del modelo: `.stream().content()`

```java title="src/main/java/com/tunombre/escuela/asistente/AsistenteServicio.java" en="escuela@l26" fragmento
public AsistenteServicio(ChatClient.Builder constructor, EscuelaPropiedades escuela, HerramientasEscuela herramientas,
                         @Value("classpath:asistente/sistema.st") Resource sistema) {
    var base = constructor
            .defaultSystem(instrucciones -> instrucciones.text(sistema)
                    .param("escuela", escuela.nombre())
                    .param("ciclo", escuela.ciclo()));
    // clone(): un segundo cliente que parte de lo mismo (las instrucciones) pero con otra configuración
    this.chatEnFlujo = base.clone().build();
    // Los métodos con @Tool de este objeto quedan a disposición del modelo en cada pregunta
    this.chat = base.defaultTools(herramientas).build();
}
```

```java title="src/main/java/com/tunombre/escuela/asistente/AsistenteServicio.java" en="escuela@l26" fragmento
public Flux<String> preguntarEnFlujo(String pregunta) {
    return chatEnFlujo.prompt().user(pregunta).stream().content();
}
```

En lugar de `.call().content()` (que espera la respuesta completa y regresa un `String`), `.stream().content()` regresa un **`Flux<String>`**: una secuencia reactiva que emite cada pedazo cuando el modelo lo produce. `Flux` viene de **Project Reactor**, que ya trae Spring AI; no necesitas volver reactiva tu aplicación, Spring MVC sabe devolver un `Flux` desde un controlador.

Fíjate en dos detalles del constructor:

- **`base.clone()`**: el `Builder` se puede clonar. Salen dos clientes con las mismas instrucciones del sistema pero configurados distinto: uno **con herramientas** (el de siempre) y otro **sin ellas**, el del flujo.
- **¿Por qué sin herramientas?** Las herramientas leen quién pregunta de `SecurityContextHolder`, que guarda la identidad **en el hilo de la petición**. Con `.call()` todo ocurre en ese hilo. En un flujo reactivo, el modelo puede ejecutar la herramienta **en otro hilo**, donde esa identidad ya no está. Esa es una trampa clásica de la programación reactiva: lo que se guarda «en el hilo» se pierde al cambiar de hilo.

Para no depender de la suerte, las herramientas **fallan cerradas**: si no encuentran una identidad válida, no devuelven datos.

```java title="src/main/java/com/tunombre/escuela/asistente/HerramientasEscuela.java" en="escuela@l26" fragmento
private static final String SIN_SESION = "No hay una sesión válida para consultar datos.";

/**
 * Quién pregunta. Si la herramienta se ejecuta en un hilo donde no está la identidad (por ejemplo, un flujo
 * reactivo), se FALLA CERRADO: ningún dato, en vez de datos «para nadie en particular».
 */
private static Authentication usuario() {
    Authentication a = SecurityContextHolder.getContext().getAuthentication();
    return a == null || !a.isAuthenticated() || a instanceof AnonymousAuthenticationToken ? null : a;
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/HerramientasTest.java" en="escuela@l26" fragmento
void enOtroHiloSinLaIdentidadLasHerramientasNoDanNada() throws Exception {
    // Es lo que pasaría en un flujo reactivo: la herramienta corre en un hilo donde SecurityContextHolder está vacío
    var otroHilo = java.util.concurrent.Executors.newSingleThreadExecutor();
    try {
        String resultado = otroHilo.submit(() -> herramienta("misGrupos").call("{}")).get();
        assertThat(resultado).contains("No hay una sesión válida").doesNotContain("\"grado\"");
    } finally {
        otroHilo.shutdown();
    }
}
```

> [!nota] Lo que no se comprobó
> Que Spring AI ejecute de verdad las herramientas de un flujo en otro hilo es lo que indica su diseño reactivo, pero **no se comprobó** con un modelo real: en este módulo el flujo nunca ofrece herramientas, así que no hubo nada que observar. Lo que sí está probado es lo que importa: aunque se ejecutaran donde no hay identidad, no entregan nada. Si quieres un asistente que además consulte datos mientras escribe en vivo, el camino es propagar la identidad al hilo reactivo (con la biblioteca *context-propagation* de Micrometer); queda como reto.

## Del lado del servidor: la respuesta del POST es el flujo

Un flujo SSE no es nada especial para HTTP: es una respuesta con `Content-Type: text/event-stream` que llega poco a poco. **Cualquier** petición puede contestarla, también un `POST`. La API que trae el navegador para SSE, `EventSource`, solo sabe hacer `GET`, y con ella la tentación sería mandar la pregunta en la URL: `/asistente/flujo?pregunta=…`. **No lo hagas.** Las URL quedan en los registros del servidor, en el historial, en los sistemas de monitoreo; y una pregunta puede llevar datos personales.

La extensión SSE de htmx no usa `EventSource`: lee las respuestas con `fetch`. Así que el formulario hace un `POST` de los de siempre (la pregunta en el cuerpo, con su token CSRF y su validación) y el servidor le **contesta** con el flujo. Una sola petición, y nada que guardar en la sesión mientras tanto.

```java title="src/main/java/com/tunombre/escuela/asistente/AsistenteControlador.java" en="escuela@l26"
package com.tunombre.escuela.asistente;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.util.HtmlUtils;
import reactor.core.publisher.Flux;

/** El asistente: una página con un formulario que, con htmx, cambia solo la respuesta. */
@Controller
@RequestMapping("/asistente")
public class AsistenteControlador {

    private static final Logger log = LoggerFactory.getLogger(AsistenteControlador.class);

    private final AsistenteServicio asistente;

    public AsistenteControlador(AsistenteServicio asistente) {
        this.asistente = asistente;
    }

    @GetMapping
    public String pagina() {
        return "asistente/pagina";
    }

    @PostMapping("/preguntar")
    public String preguntar(@RequestParam @NotBlank @Size(max = 500) String pregunta, Model modelo) {
        modelo.addAttribute("pregunta", pregunta);
        modelo.addAttribute("respuesta", asistente.preguntar(pregunta));
        return "asistente/pagina :: respuesta";
    }

    /**
     * La respuesta del modelo trozo a trozo. Es la respuesta de un POST cualquiera: htmx la lee con fetch y, como es
     * text/event-stream, pinta cada mensaje en cuanto llega. La pregunta va en el cuerpo de la petición, nunca en la URL.
     */
    @PostMapping(value = "/flujo", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @ResponseBody // el cuerpo ES la respuesta: sin esto, al terminar el flujo Spring buscaría una vista que mostrar
    public Flux<ServerSentEvent<String>> flujo(@RequestParam @NotBlank @Size(max = 500) String pregunta) {
        return asistente.preguntarEnFlujo(pregunta)
                .map(AsistenteControlador::comoHtml)
                .map(AsistenteControlador::mensaje)
                .onErrorResume(e -> {
                    log.warn("El asistente se cortó a media respuesta: {}", e.toString());
                    return Flux.just(mensaje("<span class=\"alerta\">El asistente no está disponible en este momento.</span>"));
                });
    }

    /**
     * htmx inserta cada mensaje como HTML: lo que dice el modelo se ESCAPA aquí. Y los saltos de línea se vuelven
     * {@code <br>}: un trozo que solo trae espacios o un salto de línea, htmx lo descarta por vacío.
     */
    static String comoHtml(String trozo) {
        return HtmlUtils.htmlEscape(trozo).replace("\r\n", "\n").replace("\n", "<br>");
    }

    /** Un mensaje sin nombre de evento: htmx pinta los que no tienen nombre (los que lo tienen son eventos del DOM). */
    private static ServerSentEvent<String> mensaje(String html) {
        return ServerSentEvent.builder(html).build();
    }

    /** Sin modelo no hay respuesta: 503 Service Unavailable, con el mismo fragmento para mostrar el aviso. */
    @ExceptionHandler(AsistenteNoDisponibleException.class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    public String noDisponible(Model modelo) {
        modelo.addAttribute("noDisponible", true);
        return "asistente/pagina :: respuesta";
    }
}
```

Puntos que importan:

- **`produces = TEXT_EVENT_STREAM_VALUE`** y un **`Flux<ServerSentEvent<String>>`**: Spring MVC escribe cada mensaje en cuanto el `Flux` lo emite, sin ocupar un hilo mientras espera al modelo.
- **`@ResponseBody`**: en un `@Controller`, lo que devuelve un método es el nombre de una vista, salvo que diga lo contrario. La primera versión no lo llevaba: el flujo llegaba completo, pero al terminar Spring buscaba una vista que mostrar y el registro de la aplicación se llenaba de `getOutputStream() has already been called for this response`. Con `@ResponseBody`, el cuerpo **es** el `Flux`.
- **Mensajes sin nombre** (`ServerSentEvent.builder(html).build()`): igual que en la bitácora, htmx pinta los mensajes que no traen `event:`; los que lo traen los convierte en eventos del navegador.
- **`comoHtml`**: htmx inserta cada mensaje **como HTML**. Un modelo (o un documento que el modelo leyó) puede producir `<img src=x onerror=…>`; sin escapar, sería una vulnerabilidad XSS. Se escapa **aquí**, en el servidor, antes de enviarlo. Y cada salto de línea se vuelve `<br>`: los modelos mandan muchos trozos que solo traen `\n`, y htmx **descarta** un mensaje que no trae nada que pintar. Sin el `<br>`, la respuesta saldría en un solo párrafo apretado.
- **`onErrorResume`**: si el modelo se cae a media respuesta, llega un aviso en lugar de un texto que se corta sin explicación. Desde la lección 1 sabes por qué el aviso no incluye el texto de la excepción.
- **`@NotBlank @Size(max = 500)`**, como en `/preguntar`: una pregunta vacía da `400` y el modelo ni se entera.
- **Cuándo termina**: cuando el `Flux` se completa, Spring cierra la respuesta. htmx solo se **reconecta** a las conexiones que abrió con `hx-sse:connect` (como la bitácora); la respuesta de un formulario termina y ya. No hace falta un mensaje de «fin».
- **Los plazos**: en cuanto la extensión ve que la respuesta es `text/event-stream`, quita el plazo de htmx (los 120 s de `defaultTimeout`): el flujo puede durar lo que dure. El que queda es el de Spring, que no se ve en el código: `spring.mvc.async.request-timeout=120s` en `application.properties`. Una respuesta en flujo es una petición asíncrona, y su plazo por omisión puede ser menor que lo que tarda un modelo local.

## Del lado del navegador: la página

```html title="src/main/resources/templates/asistente/pagina.html" en="escuela@l26" fragmento
<!-- Con htmx, la respuesta llega por trozos y cada uno se agrega al final de #texto (que se vacía antes de preguntar) -->
<form method="post" th:action="@{/asistente/preguntar}" th:hx-post="@{/asistente/flujo}"
      hx-target="#texto" hx-swap="beforeend" hx-indicator="#pensando"
      hx-on::before:request="document.getElementById('texto').replaceChildren()" class="campos">
    <label for="pregunta">Tu pregunta</label>
    <textarea id="pregunta" name="pregunta" rows="3" maxlength="500" required autofocus></textarea>
    <button>Preguntar</button>
    <span id="pensando" class="htmx-indicator">Pensando…</span>
</form>

<!-- Aquí se va escribiendo la respuesta mientras llega -->
<div id="texto" class="texto-respuesta" aria-live="polite"></div>
```

- **`th:hx-post="@{/asistente/flujo}"`** con **`th:action="@{/asistente/preguntar}"`**: con htmx, el flujo; sin JavaScript, el formulario de la primera lección, que espera la respuesta completa. La mejora progresiva de siempre.
- **`hx-target="#texto"` con `hx-swap="beforeend"`**: cada mensaje que llega se agrega **al final** de `#texto`. Así se va escribiendo la respuesta.
- **`hx-on::before:request`**: antes de cada pregunta, vacía `#texto`, o la respuesta nueva se pegaría a la anterior. Es la única línea de JavaScript de la página, y va en el mismo elemento al que se refiere. (`hx-on::before:request` es la forma corta de `hx-on:htmx:before:request`.)
- **`hx-indicator="#pensando"`**: «Pensando…» se queda visible hasta que **termina** el flujo, no solo hasta que llega el primer trozo. Y si alguien vuelve a preguntar mientras tanto, htmx forma la segunda pregunta y la manda al terminar la primera.

Y al final de la página, la extensión:

```html title="src/main/resources/templates/asistente/pagina.html" en="escuela@l26" fragmento
<!-- La extensión SSE de htmx: lee la respuesta text/event-stream del POST mensaje por mensaje -->
<script th:src="@{/webjars/htmx.org/dist/ext/hx-sse.min.js}" defer></script>
```

Esa etiqueta `defer` **no es decorativa**. La primera versión de esta página no la llevaba y la respuesta nunca aparecía: la consola del navegador decía «`htmx is not defined`», porque la extensión se ejecutaba **antes** de que cargara htmx (que sí es `defer`). Los scripts con `defer` corren en el orden en que aparecen, después de leer la página. Un fallo de orden de carga que ninguna prueba del servidor puede ver; solo lo encontró abrir la página en un navegador real.

## Pruébalo

Con el modelo de mentira, que ahora también sabe emitir por pedazos (una palabra a la vez):

```java title="src/test/java/com/tunombre/escuela/asistente/ModeloFalso.java" en="escuela@l26" fragmento
public synchronized Flux<ChatResponse> stream(Prompt prompt) {
    recibidos.add(prompt);
    String[] palabras = String.valueOf(siguiente()).split("(?<= )");
    return Flux.fromArray(palabras)
            .map(palabra -> new ChatResponse(List.of(new Generation(new AssistantMessage(palabra)))));
}
```

Las pruebas mandan lo mismo que htmx (un `POST` que acepta `text/event-stream`) y esperan a que el `Flux` termine:

```java title="src/test/java/com/tunombre/escuela/asistente/FlujoTest.java" en="escuela@l26" fragmento
private MvcResult preguntar(String pregunta) throws Exception {
    MvcResult resultado = mvc.perform(post("/asistente/flujo").with(csrf()).header("HX-Request", "true")
            .accept("text/html, text/event-stream").param("pregunta", pregunta)).andReturn();
    // Un Flux se escribe en la respuesta a medida que emite (no hay un «resultado» que despachar): se espera a que
    // la petición asíncrona termine, que es cuando el Flux se completa
    for (int i = 0; i < 100 && resultado.getRequest().isAsyncStarted(); i++) {
        Thread.sleep(50);
    }
    return resultado;
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/FlujoTest.java" en="escuela@l26" fragmento
void laRespuestaLlegaEnVariosMensajesSinNombre() throws Exception {
    modelo.contesta("Entra a Calificaciones y elige el grupo.");

    MvcResult resultado = preguntar("¿Cómo capturo?");

    assertThat(resultado.getResponse().getContentType()).startsWith("text/event-stream");
    // Una palabra por mensaje, en orden, y ninguno con nombre de evento: htmx pinta solo los que no tienen nombre
    String flujo = cuerpo(resultado);
    assertThat(flujo).contains("data: Entra ", "data: a ", "data: Calificaciones ").doesNotContain("event:");
    assertThat(flujo.indexOf("data: Entra ")).isLessThan(flujo.indexOf("data: grupo."));
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/FlujoTest.java" en="escuela@l26" fragmento
void loQueDiceElModeloSeEscapaAntesDeEnviarseComoHtml() throws Exception {
    modelo.contesta("<img src=x onerror=alert(1)>");

    assertThat(cuerpo(preguntar("hola"))).contains("&lt;img").doesNotContain("<img");
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/FlujoTest.java" en="escuela@l26" fragmento
void losSaltosDeLineaSeVuelvenBrParaQueHtmxNoLosDescarte() {
    assertThat(AsistenteControlador.comoHtml("\n\n")).isEqualTo("<br><br>");
    assertThat(AsistenteControlador.comoHtml("uno\r\ndos")).isEqualTo("uno<br>dos");
    assertThat(AsistenteControlador.comoHtml("<b>\n")).isEqualTo("&lt;b&gt;<br>");
}
```

```consola
$ ./gradlew test --tests '*FlujoTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|BUILD"
FlujoTest > loQueDiceElModeloSeEscapaAntesDeEnviarseComoHtml() PASSED
FlujoTest > laRespuestaLlegaEnVariosMensajesSinNombre() PASSED
FlujoTest > elClienteDelFlujoNoLlevaHerramientas() PASSED
FlujoTest > unaPreguntaVaciaSeRechazaSinLlegarAlModelo() PASSED
FlujoTest > losSaltosDeLineaSeVuelvenBrParaQueHtmxNoLosDescarte() PASSED
BUILD SUCCESSFUL in 23s
```

Y con la aplicación corriendo **sin Ollama**, lo que recibe htmx al enviar el formulario: una respuesta `text/event-stream` con un solo mensaje, el aviso, y la conexión cerrada:

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/asistente | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ curl -s -N -b galletas.txt -D - -H "HX-Request: true" -H "Accept: text/html, text/event-stream" -d "_csrf=$TOKEN" --data-urlencode "pregunta=¿Cómo capturo?" http://localhost:8080/asistente/flujo | tr -d '\r' | grep -iE "^(HTTP|content-type)|^data"
HTTP/1.1 200
Content-Type: text/event-stream
data: <span class="alerta">El asistente no está disponible en este momento.</span>
$ curl -s -b galletas.txt -d "_csrf=$TOKEN" --data-urlencode "pregunta=   " -o /dev/null -w "pregunta vacía: %{http_code}\n" http://localhost:8080/asistente/flujo
pregunta vacía: 400
```

En el navegador, la pestaña *Red* de las herramientas de desarrollo muestra **una sola** petición `POST /asistente/flujo`, de tipo `text/event-stream`, que se queda abierta mientras llegan los trozos y termina con la respuesta. Con un modelo de mentira que contestaba despacio, el texto apareció trozo a trozo en `#texto`.

> [!nota] Con un modelo real
> Con `qwen3:1.7b`, pidiendo «Explica en dos frases qué es un promedio», la respuesta llegó en **trozos de una palabra o de una sílaba** («Un», « prom», «edio», « es»…): los modelos parten el texto en *tokens*, no en palabras. Por eso cada trozo se escapa por separado, sin suponer que trae palabras completas, y por eso los saltos de línea se convierten uno por uno en `<br>`.

> [!resumen] En resumen
>
> `.stream().content()` devuelve un `Flux<String>` con la respuesta por pedazos, y un controlador con `@ResponseBody` puede devolverlo como `Flux<ServerSentEvent<String>>` en respuesta al `POST` del formulario: la pregunta va en el cuerpo, nunca en la URL. La extensión SSE de htmx lee esa respuesta con `fetch` y agrega cada mensaje sin nombre a `#texto`; cada trozo se escapa (y sus saltos de línea se vuelven `<br>`) antes de enviarse como HTML. Las herramientas no se ofrecen en el flujo porque la identidad vive en el hilo de la petición, y se hacen fallar cerradas.

> [!ejercicio] Retos
>
> 1. Agrega un botón «Detener» que corte la respuesta: dispara el evento `htmx:abort` sobre el formulario (`htmx.trigger(…)`). ¿Qué pasa en el servidor con el modelo mientras tanto? Investiga cancelación en `Flux`.
> 2. Propaga la identidad al hilo reactivo con `Hooks.enableAutomaticContextPropagation()` y la biblioteca `context-propagation`, y ofrece las herramientas también en el flujo. Escribe la prueba que lo demuestre, y la que demuestre que sigue fallando cerrado si se quita la propagación.
> 3. Cuenta cuántos eventos y cuántos bytes se envían por una respuesta de 200 palabras. ¿Valdría la pena agrupar cinco palabras por evento?
> 4. Mientras una respuesta se escribe, la persona vuelve a preguntar: htmx forma la segunda pregunta y la manda al terminar la primera. Cámbialo con `hx-sync` para que la pregunta nueva **corte** la anterior. ¿Qué debería pasar con el texto que ya estaba en `#texto`?

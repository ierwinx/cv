---
titulo: "La respuesta palabra por palabra"
resumen: "Por qué un asistente que tarda 20 segundos se siente roto si no muestra nada, cómo `.stream().content()` entrega la respuesta en pedazos, enviarla al navegador con Server-Sent Events y la extensión SSE de htmx, la ficha de un solo uso para que la pregunta no viaje en la URL, escapar cada trozo, y por qué en un flujo las herramientas se quedan sin identidad."
minutos: 50
orden: 5
---

Un modelo local genera unas pocas palabras por segundo. Una respuesta de un párrafo puede tardar medio minuto. Si la pantalla se queda en «Pensando…» todo ese tiempo, parece que se rompió; si las palabras van apareciendo, la persona empieza a leer a los dos segundos y el mismo tiempo se siente razonable. Por eso los asistentes escriben «en vivo».

Ya conoces las piezas: en la lección de la bitácora el servidor empujaba eventos con **SSE** y htmx los pintaba con su extensión. Aquí es lo mismo, con una diferencia: los eventos son **los pedazos de la respuesta del modelo**.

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

## Del lado del navegador: dos pasos

`EventSource`, lo que usa el navegador para recibir SSE, solo sabe hacer **GET**. Una solución ingenua es mandar la pregunta en la URL: `/asistente/flujo?pregunta=…`. **No lo hagas.** Las URL quedan en los registros del servidor, en el historial, en los sistemas de monitoreo; y una pregunta puede llevar datos personales.

Se hace en dos pasos:

1. **POST `/asistente/iniciar`**: la pregunta va en el cuerpo (no queda en ninguna URL), se guarda en la **sesión** del usuario bajo una **ficha** aleatoria, y se devuelve un fragmento de HTML que abre el canal.
2. **GET `/asistente/flujo/{ficha}`**: el canal. Usa la ficha, la **gasta** (una segunda vez, o con una ficha de otra persona, da `404`) y emite la respuesta.

```java title="src/main/java/com/tunombre/escuela/asistente/AsistenteControlador.java" en="escuela@l26"
package com.tunombre.escuela.asistente;

import jakarta.servlet.http.HttpSession;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.codec.ServerSentEvent;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.util.HtmlUtils;
import reactor.core.publisher.Flux;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;

/** El asistente: una página con un formulario que, con htmx, cambia solo la respuesta. */
@Controller
@RequestMapping("/asistente")
public class AsistenteControlador {

    private static final Logger log = LoggerFactory.getLogger(AsistenteControlador.class);
    private static final String PENDIENTES = "asistente.preguntasPendientes";
    private static final int MAXIMO_PENDIENTES = 5;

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
     * Paso 1 del flujo: la pregunta se guarda en la SESIÓN y se devuelve un fragmento que abre el canal de eventos.
     * La pregunta no viaja en la URL del canal (EventSource solo sabe hacer GET): las URL quedan en registros de
     * servidores, historiales y herramientas de monitoreo, y una pregunta puede contener datos personales.
     */
    @PostMapping("/iniciar")
    public String iniciar(@RequestParam @NotBlank @Size(max = 500) String pregunta, HttpSession sesion, Model modelo) {
        Map<String, String> pendientes = pendientes(sesion);
        if (pendientes.size() >= MAXIMO_PENDIENTES) {
            pendientes.clear(); // quien abre preguntas y nunca las lee no llena la memoria del servidor
        }
        String ficha = UUID.randomUUID().toString();
        pendientes.put(ficha, pregunta);
        modelo.addAttribute("pregunta", pregunta);
        modelo.addAttribute("ficha", ficha);
        return "asistente/flujo :: flujo";
    }

    /** Paso 2: el navegador abre este canal y recibe la respuesta trozo a trozo (Server-Sent Events). */
    @GetMapping(value = "/flujo/{ficha}", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public Flux<ServerSentEvent<String>> flujo(@PathVariable String ficha, HttpSession sesion) {
        // La ficha se gasta al usarla: abrir el mismo canal dos veces (o con una ficha ajena) da 404
        String pregunta = pendientes(sesion).remove(ficha);
        if (pregunta == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        }
        return asistente.preguntarEnFlujo(pregunta)
                // Los eventos se insertan como HTML en la página: lo que dice el modelo se ESCAPA aquí
                .map(trozo -> evento("trozo", HtmlUtils.htmlEscape(trozo)))
                .onErrorResume(e -> {
                    log.warn("El asistente se cortó a media respuesta: {}", e.toString());
                    return Flux.just(evento("trozo", "<span class=\"alerta\">El asistente no está disponible en este momento.</span>"));
                })
                // «fin» le dice a la página que cierre el canal; si no, el navegador lo reabriría solo
                .concatWith(Flux.just(evento("fin", "")));
    }

    private static ServerSentEvent<String> evento(String nombre, String datos) {
        return ServerSentEvent.<String>builder().event(nombre).data(datos).build();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, String> pendientes(HttpSession sesion) {
        synchronized (sesion) {
            var mapa = (Map<String, String>) sesion.getAttribute(PENDIENTES);
            if (mapa == null) {
                mapa = new ConcurrentHashMap<>();
                sesion.setAttribute(PENDIENTES, mapa);
            }
            return mapa;
        }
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

- **`ServerSentEvent`** deja ponerle nombre al evento (`trozo`, `fin`). La página escucha por nombre.
- **`HtmlUtils.htmlEscape(trozo)`**: htmx inserta lo que llega **como HTML**. Un modelo (o un documento que el modelo leyó) puede producir `<img src=x onerror=…>`; sin escapar, sería una vulnerabilidad XSS. Se escapa **aquí**, en el servidor, antes de enviarlo.
- **`onErrorResume`**: si el modelo se cae a media respuesta, el evento trae un aviso en lugar de cortar el canal sin explicación. Desde la lección 1 sabes por qué el aviso no incluye el texto de la excepción.
- **`concatWith(fin)`** y `sse-close="fin"`: sin esa señal, cuando el servidor cierra la conexión el navegador **la reabre solo** y volvería a pedir la respuesta. El evento `fin` cierra el canal desde la página.
- **`MAXIMO_PENDIENTES`**: alguien que abra y nunca lea preguntas no llena la memoria del servidor.
- Un detalle de configuración que no se ve en el código: `spring.mvc.async.request-timeout=120s`. Una respuesta larga es una petición asíncrona, y su plazo por omisión puede ser menor que lo que tarda un modelo local.

El fragmento y la página:

```html title="src/main/resources/templates/asistente/flujo.html" en="escuela@l26"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<body>
    <!-- Lo que htmx pone en #respuesta al enviar la pregunta; su texto llega después, trozo a trozo, por SSE -->
    <div id="respuesta" th:fragment="flujo" aria-live="polite">
        <div class="respuesta">
            <p class="nota">Pregunta: <span th:text="${pregunta}">¿Cómo capturo calificaciones?</span></p>
            <p class="texto-respuesta" hx-ext="sse" th:attr="sse-connect=@{/asistente/flujo/{f}(f=${ficha})}"
               sse-swap="trozo" sse-close="fin" hx-swap="beforeend"></p>
        </div>
    </div>
</body>
</html>
```

```html title="src/main/resources/templates/asistente/pagina.html" en="escuela@l26" fragmento
<script th:src="@{/webjars/htmx-ext-sse/dist/sse.min.js}" defer></script>
```

Esa etiqueta `defer` **no es decorativa**. La primera versión de esta página no la llevaba y la respuesta nunca aparecía: la consola del navegador decía «`htmx is not defined`», porque la extensión SSE se ejecutaba **antes** de que cargara htmx (que sí es `defer`). Un fallo de orden de carga que ninguna prueba del servidor puede ver; solo lo encontró abrir la página en un navegador real.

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

```java title="src/test/java/com/tunombre/escuela/asistente/FlujoTest.java" en="escuela@l26" fragmento
void laRespuestaLlegaEnVariosEventosYTerminaConFin() throws Exception {
    modelo.contesta("Entra a Calificaciones y elige el grupo.");
    var sesion = new MockHttpSession();

    String flujo = leerElFlujo(sesion, iniciar(sesion, "¿Cómo capturo?"));

    // Una palabra por evento, en orden, y al final «fin», que le dice a la página que cierre el canal
    assertThat(flujo).contains("event:trozo", "data: Entra ", "data: a ", "data: Calificaciones ");
    assertThat(flujo.indexOf("data: Entra ")).isLessThan(flujo.indexOf("data: grupo."));
    assertThat(flujo.trim()).endsWith("event:fin\ndata:");
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/FlujoTest.java" en="escuela@l26" fragmento
void loQueDiceElModeloSeEscapaAntesDeEnviarseComoHtml() throws Exception {
    modelo.contesta("<img src=x onerror=alert(1)>");
    var sesion = new MockHttpSession();

    String flujo = leerElFlujo(sesion, iniciar(sesion, "hola"));

    assertThat(flujo).contains("&lt;img").doesNotContain("<img");
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/FlujoTest.java" en="escuela@l26" fragmento
void laFichaSeGastaAlUsarlaYUnaAjenaNoSirve() throws Exception {
    var sesion = new MockHttpSession();
    String ficha = iniciar(sesion, "hola");

    assertThat(leerElFlujo(sesion, ficha)).contains("event:trozo");
    // Segunda vez: ya no existe
    mvc.perform(MockMvcRequestBuilders.get("/asistente/flujo/" + ficha).session(sesion).accept("text/event-stream"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNotFound());
    // Otra sesión (otra persona) con una ficha que no es suya
    String deOtra = iniciar(new MockHttpSession(), "otra");
    mvc.perform(MockMvcRequestBuilders.get("/asistente/flujo/" + deOtra).session(new MockHttpSession()).accept("text/event-stream"))
            .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.status().isNotFound());
}
```

```consola
$ ./gradlew test --tests '*FlujoTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|BUILD"
FlujoTest > loQueDiceElModeloSeEscapaAntesDeEnviarseComoHtml() PASSED
FlujoTest > unaPreguntaVaciaSeRechazaAntesDeAbrirNingunCanal() PASSED
FlujoTest > elClienteDelFlujoNoLlevaHerramientas() PASSED
FlujoTest > laPreguntaNoViajaEnLaUrlDelCanal() PASSED
FlujoTest > laRespuestaLlegaEnVariosEventosYTerminaConFin() PASSED
FlujoTest > laFichaSeGastaAlUsarlaYUnaAjenaNoSirve() PASSED
BUILD SUCCESSFUL in 6s
```

Y en el navegador, con la aplicación corriendo **sin Ollama**: al enviar la pregunta se abre el canal una sola vez, llega el evento con el aviso, llega `fin` y el canal se cierra (la solicitud aparece como «abortada» porque la cerró la propia página, que es lo que se busca):

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/asistente | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ curl -s -b galletas.txt -H "HX-Request: true" -d "_csrf=$TOKEN" --data-urlencode "pregunta=¿Cómo capturo?" http://localhost:8080/asistente/iniciar | grep -o 'sse-connect="[^"]*"' | sed -E 's|/flujo/[0-9a-f-]{36}|/flujo/<ficha>|'
sse-connect="/asistente/flujo/<ficha>"
```

> [!nota] Con un modelo real
> Con `qwen3:1.7b`, pidiendo «Explica en dos frases qué es un promedio», el canal entregó la respuesta en **eventos de una palabra o de una sílaba** («Un», « prom», «edio», « es»…): los modelos parten el texto en *tokens*, no en palabras. Por eso conviene que cada trozo se escape por separado y que el texto no se trate como palabras completas. Los saltos de línea de la respuesta importan: la página usa `white-space: pre-wrap` para respetarlos.

> [!resumen] En resumen
>
> `.stream().content()` devuelve un `Flux<String>` con la respuesta por pedazos, y un controlador puede devolverlo como `Flux<ServerSentEvent<String>>`. La pregunta se manda por `POST` y se canjea por una ficha de un solo uso (nunca en la URL), cada trozo se escapa antes de enviarse como HTML, el evento `fin` cierra el canal, y las herramientas no se ofrecen en el flujo porque la identidad vive en el hilo de la petición, y se hacen fallar cerradas.

> [!ejercicio] Retos
>
> 1. Agrega un botón «Detener» que cierre el canal (`htmx.trigger` sobre el elemento con `sse-close`). ¿Qué pasa en el servidor con el modelo mientras tanto? Investiga cancelación en `Flux`.
> 2. Propaga la identidad al hilo reactivo con `Hooks.enableAutomaticContextPropagation()` y la biblioteca `context-propagation`, y ofrece las herramientas también en el flujo. Escribe la prueba que lo demuestre, y la que demuestre que sigue fallando cerrado si se quita la propagación.
> 3. Cuenta cuántos eventos y cuántos bytes se envían por una respuesta de 200 palabras. ¿Valdría la pena agrupar cinco palabras por evento?
> 4. La ficha vive en la sesión: ¿qué pasa si la persona abre dos pestañas y pregunta en ambas a la vez? ¿Y si cierra sesión antes de que abra el canal?

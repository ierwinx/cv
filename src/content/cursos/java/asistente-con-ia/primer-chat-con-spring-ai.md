---
titulo: "Tu primer chat con Spring AI y Ollama"
resumen: "Qué es un modelo de lenguaje y por qué uno local: Ollama, Spring AI y `ChatClient`; las instrucciones del sistema como plantilla en un archivo, la configuración del modelo, un formulario con htmx, qué hacer cuando el modelo no está (503, reintentos rápidos), mostrar lo que contesta como texto y no como HTML, y cómo probar todo con un modelo de mentira."
minutos: 50
orden: 1
---

Un **modelo de lenguaje** (LLM, *large language model*) es un programa que, dado un texto, **predice cómo continuaría**. Entrenado con muchísimo texto, esa predicción resulta ser, muchas veces, una respuesta útil. Pero conviene tener claras cuatro cosas desde el principio, porque cambian cómo se programa con él:

| Propiedad | Lo que implica para tu código |
| --- | --- |
| **Probabilista** | La misma pregunta puede dar respuestas distintas. No se puede probar con `assertEquals` sobre lo que contesta |
| **No sabe lo que no vio** | No conoce tu escuela, sus alumnos ni sus reglas, y **si no sabe, inventa con seguridad** (a eso se le llama «alucinar») |
| **No recuerda** | Cada petición empieza de cero. La «conversación» es **tú reenviando** lo anterior |
| **Lento y con límites** | Segundos por respuesta, y un máximo de texto (el *contexto*) que cabe en cada petición |

## ¿Por qué uno local?

Hay modelos en la nube (de pago, con una clave, rapidísimos y muy capaces) y modelos que corren **en tu propia computadora**. Para una escuela, el local tiene una ventaja que pesa más que la velocidad: **lo que le preguntas no sale de tu red**. Los datos de menores de edad no se mandan a un tercero, no hay un contrato que revisar y no hay una factura por cada pregunta. A cambio: un modelo más pequeño y una computadora con memoria suficiente.

**Ollama** es el programa que descarga y ejecuta esos modelos y los ofrece por HTTP en el puerto `11434`. **Spring AI** es la biblioteca de Spring para hablar con ellos: una API **única** (`ChatClient`) que sirve igual para Ollama, OpenAI, Anthropic, Google… Cambiar de proveedor es cambiar una dependencia y unas propiedades, no reescribir el código.

> [!nota] Cómo preparas Ollama
> Esta parte se hace **una vez**, en tu computadora, y la lección **no la ejecutó por ti**: instalar el programa y bajar un modelo son descargas grandes y es decisión tuya. En macOS: instala Ollama (desde [ollama.com](https://ollama.com) o con Homebrew), y en una terminal:
>
> ```bash
> ollama pull qwen3:4b
> ```
>
> `qwen3:4b` es un modelo de cuatro mil millones de parámetros que pesa unos **2.5 GB**, sabe español, y es de los que pueden usar herramientas (lo necesitarás en la lección de las herramientas). Con el programa abierto (o `ollama serve`), el servidor queda en `http://localhost:11434`. Todo lo demás de la lección funciona **sin** Ollama: las pruebas usan un modelo de mentira.

## La dependencia

Spring AI publica una **BOM**, un archivo que fija la versión compatible de todos sus módulos:

```kotlin title="build.gradle.kts" en="escuela@l22" fragmento
// Spring AI publica un BOM: fija la versión de todos sus módulos con una sola línea
dependencyManagement {
	imports {
		mavenBom("org.springframework.ai:spring-ai-bom:2.1.0")
	}
}
```

```kotlin title="build.gradle.kts" en="escuela@l22" fragmento
// Spring AI con Ollama: un modelo de lenguaje que corre en esta misma computadora
implementation("org.springframework.ai:spring-ai-starter-model-ollama")
```

Spring AI 2.1 está hecho para Spring Boot 4.2, el de este proyecto. Y el *starter* trae la configuración automática: un `OllamaChatModel` y un `ChatClient.Builder` listos para inyectar.

## La configuración

```properties title="src/main/resources/application.properties" en="escuela@l22" fragmento
# El asistente (Spring AI + Ollama). Ollama es un programa aparte que corre modelos de lenguaje en tu computadora:
#   ollama pull qwen3:4b   (unos 2.5 GB, una sola vez)   y   ollama serve   (o la app de Ollama abierta)
spring.ai.ollama.base-url=http://localhost:11434
spring.ai.ollama.chat.model=qwen3:4b
# Temperatura baja: respuestas más consistentes y menos creativas (0 = lo más predecible)
spring.ai.ollama.chat.temperature=0.2
# Si Ollama no está, que falle rápido (por omisión reintenta 10 veces con esperas de minutos)
spring.ai.retry.max-attempts=2
spring.ai.retry.backoff.initial-interval=500ms
spring.ai.retry.backoff.max-interval=1s
```

- **`model`**: cuál modelo de los que Ollama tiene descargados. Si no está descargado, la petición falla.
- **`temperature`**: de 0 a 1 y más. Baja = el modelo escoge casi siempre la palabra más probable (consistente, sobrio); alta = más variada y «creativa». Para un asistente que debe ser exacto, baja.
- **Los reintentos**: Spring AI reintenta ante fallos transitorios, y por omisión lo hace **10 veces con esperas que crecen hasta minutos**. Con Ollama apagado, la persona esperaría eternidades. Con dos intentos y esperas de medio segundo, falla en un par de segundos y la aplicación puede avisar.

## Las instrucciones del sistema: un archivo

Un mensaje de **sistema** es lo primero que lee el modelo en cada petición y define su papel y sus reglas. Es parte del **comportamiento de la aplicación**, así que vive en un archivo, no escondido en una cadena de Java:

```text title="src/main/resources/asistente/sistema.st" en="escuela@l22"
Eres el asistente del control escolar de {escuela}, ciclo {ciclo}.

Ayudas al personal de la escuela (la dirección y los docentes) con dudas sobre el uso del sistema y sobre la escuela.

Reglas:
- Responde siempre en español, en un tono amable y profesional, y con brevedad (máximo tres párrafos cortos).
- Si no sabes algo o no tienes el dato, dilo con claridad. Nunca inventes calificaciones, nombres de alumnos, fechas ni cifras.
- No des consejos médicos, legales ni psicológicos: sugiere acudir a la persona o área responsable de la escuela.
```

Las `{llaves}` son **variables** que Spring AI rellena (con *StringTemplate*): la escuela y el ciclo salen de la configuración, no se escriben a mano. Fíjate en las reglas: respuesta breve, **«nunca inventes»**, y no dar consejo médico ni legal. Un modelo pequeño **no las cumple siempre**: son una guía, no una garantía; por eso, más adelante, lo importante nunca depende de que el modelo obedezca.

## `ChatClient`

```java title="src/main/java/com/tunombre/escuela/asistente/AsistenteServicio.java" en="escuela@l22"
package com.tunombre.escuela.asistente;

import com.tunombre.escuela.config.EscuelaPropiedades;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.Resource;
import org.springframework.stereotype.Service;

/** Conversa con el modelo de lenguaje (Ollama) a través de ChatClient, la API de Spring AI. */
@Service
public class AsistenteServicio {

    private static final Logger log = LoggerFactory.getLogger(AsistenteServicio.class);

    private final ChatClient chat;

    /**
     * El constructor (Builder) lo arma Spring AI con el modelo configurado en application.properties.
     * Aquí se le agrega lo que no cambia en ninguna pregunta: las instrucciones del sistema.
     */
    public AsistenteServicio(ChatClient.Builder constructor, EscuelaPropiedades escuela,
                             @Value("classpath:asistente/sistema.st") Resource sistema) {
        this.chat = constructor
                .defaultSystem(instrucciones -> instrucciones.text(sistema)
                        .param("escuela", escuela.nombre())
                        .param("ciclo", escuela.ciclo()))
                .build();
    }

    public String preguntar(String pregunta) {
        try {
            return chat.prompt()
                    .user(pregunta)
                    .call()
                    .content();
        } catch (RuntimeException e) {
            // Sin Ollama, sin el modelo o con la respuesta muy lenta, la persona ve un aviso, no un error 500
            log.warn("El asistente no respondió: {}", e.toString());
            throw new AsistenteNoDisponibleException(e);
        }
    }
}
```

- **`ChatClient.Builder`** lo entrega Spring AI ya conectado al modelo configurado. Lo que se le agrega con `defaultSystem(…)` vale para **todas** las preguntas.
- **`.prompt().user(pregunta).call().content()`** es la forma de preguntar: arma el *prompt* (sistema + usuario), lo manda, espera la respuesta completa y entrega su texto. Hay otras salidas: `.chatResponse()` trae también los metadatos (cuántos *tokens* se gastaron), `.entity(Clase.class)` convierte la respuesta en un objeto (lección siguiente) y `.stream()` la entrega en pedazos (la última lección).
- **El `catch`**: sin Ollama, sin el modelo o con una respuesta que no llega, la persona no debe ver un error 500 con un *stack trace*. Se registra la causa (`warn`) y se lanza **una excepción propia** que el controlador convierte en un aviso.

## El controlador y la pantalla

```java title="src/main/java/com/tunombre/escuela/asistente/AsistenteControlador.java" en="escuela@l22"
package com.tunombre.escuela.asistente;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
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

    /** Sin modelo no hay respuesta: 503 Service Unavailable, con el mismo fragmento para mostrar el aviso. */
    @ExceptionHandler(AsistenteNoDisponibleException.class)
    @ResponseStatus(HttpStatus.SERVICE_UNAVAILABLE)
    public String noDisponible(Model modelo) {
        modelo.addAttribute("noDisponible", true);
        return "asistente/pagina :: respuesta";
    }
}
```

- **`@NotBlank @Size(max = 500)`** sobre el parámetro: una pregunta vacía o enorme se rechaza (`400`) **antes** de gastar tiempo del modelo. Todo lo que entra a un modelo cuesta tiempo (y, en la nube, dinero): se valida igual que cualquier otro dato.
- **`503 Service Unavailable`** cuando el modelo no está: el servidor sigue bien, el servicio que necesita no. El mismo fragmento se usa para mostrar el aviso.

El `503` no está en la lista `noSwap` que armaste en la lección de la captura, así que htmx **pinta** el aviso en lugar de la respuesta, sin tocar nada más. Lo que sí cambia es el **tiempo**: htmx abandona una petición que tarda más de 60 segundos, y un modelo local, la primera vez que carga en memoria o en una computadora modesta, puede tardar más. `defaultTimeout` (en milisegundos) lo sube a dos minutos, en la misma etiqueta:

```html title="src/main/resources/templates/fragmentos.html" en="escuela@l22" fragmento
<!-- htmx pinta toda respuesta salvo las de noSwap. Las páginas de error completas (400–409, 413, 500) no se meten en un
     bloque; los errores que el servidor contesta con un fragmento (422, 503) sí. Y como una respuesta de un
     modelo local puede tardar más de los 60 s que htmx espera por omisión, 120 s -->
<meta name="htmx-config" content='{"noSwap": [204, 304, "40x", 413, 500], "defaultTimeout": 120000}'>
```

```html title="src/main/resources/templates/asistente/pagina.html" en="escuela@l22"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Asistente')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1>Asistente</h1>
        <p class="nota">Pregúntale sobre el uso del sistema. Es un modelo de lenguaje que corre en esta misma computadora:
            <strong>puede equivocarse</strong>. No le preguntes por datos de alumnos ni lo uses para decidir nada importante.</p>

        <form method="post" th:action="@{/asistente/preguntar}" th:hx-post="@{/asistente/preguntar}"
              hx-target="#respuesta" hx-swap="outerHTML" hx-indicator="#pensando" class="campos">
            <label for="pregunta">Tu pregunta</label>
            <textarea id="pregunta" name="pregunta" rows="3" maxlength="500" required autofocus></textarea>
            <button>Preguntar</button>
            <span id="pensando" class="htmx-indicator">Pensando…</span>
        </form>

        <!-- La respuesta: htmx reemplaza este bloque por el fragmento que regresa el servidor -->
        <div id="respuesta" th:fragment="respuesta" aria-live="polite">
            <p th:if="${noDisponible}" class="alerta">El asistente no está disponible en este momento. Inténtalo más tarde.</p>
            <div th:if="${respuesta}" class="respuesta">
                <p class="nota">Pregunta: <span th:text="${pregunta}">¿Cómo capturo calificaciones?</span></p>
                <!-- th:text escapa el HTML: lo que diga el modelo se muestra como texto, nunca se ejecuta -->
                <p class="texto-respuesta" th:text="${respuesta}">Para capturar calificaciones…</p>
            </div>
        </div>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

Dos cosas en esa plantilla importan más de lo que parecen:

1. **`th:text`, no `th:utext`**: lo que contesta el modelo se muestra **como texto**. Si dijera `<script>…</script>`, el navegador mostraría las letras, no las ejecutaría. Un modelo puede repetir lo que le pusieron en una pregunta, en un documento o en una página web: **su salida es entrada no confiable**, igual que un formulario.
2. **La advertencia de la pantalla** («puede equivocarse»). No es adorno: quien usa el asistente tiene que saberlo.

## Pruébalo

La parte que no depende de que tengas Ollama: qué pasa **sin él** (lo que verías si tu servidor está apagado):

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/asistente | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4)
$ time curl -s -b galletas.txt -H "HX-Request: true" -d "_csrf=$TOKEN" --data-urlencode "pregunta=¿Cómo capturo calificaciones?" -w "\nHTTP %{http_code}\n" http://localhost:8080/asistente/preguntar | grep -E "alerta|HTTP"
            <p class="alerta">El asistente no está disponible en este momento. Inténtalo más tarde.</p>
HTTP 503
$ curl -s -b galletas.txt -d "_csrf=$TOKEN" --data-urlencode "pregunta=   " -o /dev/null -w "pregunta vacía: %{http_code}\n" http://localhost:8080/asistente/preguntar
pregunta vacía: 400
```

Sin Ollama, el aviso sale con `503` en un par de segundos, y una pregunta vacía se rechaza con `400` sin intentarlo siquiera. Con Ollama y el modelo descargados, el mismo formulario te devuelve la respuesta del modelo (tarda de unos segundos a medio minuto, según tu computadora; la primera vez carga el modelo en memoria).

## Las pruebas: un modelo de mentira

Las pruebas de una aplicación **no deben depender de un modelo real**: son lentas, cambian de una ejecución a otra y no existen en la máquina de quien las corre. Lo que se prueba es **tu** código: qué le mandas al modelo y qué haces con lo que contesta. Para eso, un `ChatModel` de mentira:

```java title="src/test/java/com/tunombre/escuela/asistente/ModeloFalso.java" en="escuela@l22"
package com.tunombre.escuela.asistente;

import java.util.ArrayList;
import java.util.List;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;
import reactor.core.publisher.Flux;

/**
 * Un modelo de lenguaje de mentira para las pruebas: contesta lo que se le diga y guarda lo que recibió.
 * Las pruebas de la aplicación no deben depender de un modelo real: son lentos, cambian de una ejecución a otra
 * y no están en la máquina de quien corre las pruebas. Lo que se prueba es NUESTRO código: qué se le manda al
 * modelo y qué se hace con lo que contesta.
 */
public class ModeloFalso implements ChatModel {

    private volatile String respuesta = "Respuesta de prueba.";
    private final List<Prompt> recibidos = new ArrayList<>();

    public ModeloFalso contesta(String texto) {
        this.respuesta = texto;
        return this;
    }

    /** Lo que recibió, en orden: el último es el de la pregunta más reciente. */
    public synchronized List<Prompt> recibidos() {
        return List.copyOf(recibidos);
    }

    public synchronized Prompt ultimo() {
        return recibidos.get(recibidos.size() - 1);
    }

    public synchronized void olvidar() {
        recibidos.clear();
    }

    @Override
    public synchronized ChatResponse call(Prompt prompt) {
        recibidos.add(prompt);
        return new ChatResponse(List.of(new Generation(new AssistantMessage(respuesta))));
    }

    /** Como un modelo de verdad en modo de flujo: la respuesta llega en pedazos (aquí, una palabra a la vez). */
    @Override
    public synchronized Flux<ChatResponse> stream(Prompt prompt) {
        recibidos.add(prompt);
        String[] palabras = respuesta.split("(?<= )");
        return Flux.fromArray(palabras)
                .map(palabra -> new ChatResponse(List.of(new Generation(new AssistantMessage(palabra)))));
    }
}
```

Se registra con `@Primary` y reemplaza al de Ollama:

```java title="src/test/java/com/tunombre/escuela/asistente/AsistenteTest.java" en="escuela@l22" fragmento
static class Falso {
    /** @Primary: entre este y el OllamaChatModel real, ChatClient usa el de mentira. */
    @Bean
    @Primary
    ModeloFalso modeloFalso() {
        return new ModeloFalso();
    }
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/AsistenteTest.java" en="escuela@l22" fragmento
void laPreguntaLlegaAlModeloConLasInstruccionesDeLaEscuela() {
    assertThat(mvc.post().uri("/asistente/preguntar").with(csrf()).header("HX-Request", "true")
            .param("pregunta", "¿Cómo capturo calificaciones?"))
            .hasStatusOk().bodyText()
            .contains("Respuesta de prueba.", "¿Cómo capturo calificaciones?")
            .doesNotContain("<html");

    var prompt = modelo.ultimo();
    // Las instrucciones del sistema, con los datos de la escuela ya puestos en las {llaves}
    assertThat(prompt.getSystemMessage().getText())
            .contains("Escuela Primaria Benito Juárez", "2026-2027", "Responde siempre en español")
            .doesNotContain("{escuela}", "{ciclo}");
    assertThat(prompt.getUserMessage().getText()).isEqualTo("¿Cómo capturo calificaciones?");
    assertThat(prompt.getInstructions()).extracting(m -> m.getMessageType())
            .containsExactly(MessageType.SYSTEM, MessageType.USER);
}
```

```java title="src/test/java/com/tunombre/escuela/asistente/AsistenteTest.java" en="escuela@l22" fragmento
void loQueContestaElModeloSeMuestraComoTextoNuncaComoHtml() {
    modelo.contesta("<script>alert('hola')</script> y <b>negritas</b>");

    assertThat(mvc.post().uri("/asistente/preguntar").with(csrf()).header("HX-Request", "true")
            .param("pregunta", "hola"))
            .hasStatusOk().bodyText()
            .contains("&lt;script&gt;alert(&#39;hola&#39;)&lt;/script&gt;", "&lt;b&gt;negritas&lt;/b&gt;")
            .doesNotContain("<script>alert", "<b>negritas");
}
```

Y una prueba con el modelo **real** de Spring AI apuntando a un puerto vacío, para comprobar la ruta de fallo y que tarde poco:

```java title="src/test/java/com/tunombre/escuela/asistente/AsistenteSinOllamaTest.java" en="escuela@l22" fragmento
void sinOllamaLaPersonaVeUnAvisoYNoUnError500() {
    long inicio = System.nanoTime();
    var respuesta = mvc.post().uri("/asistente/preguntar").with(csrf()).header("HX-Request", "true")
            .param("pregunta", "hola");
    Duration tardo = Duration.ofNanos(System.nanoTime() - inicio);

    assertThat(respuesta).hasStatus(HttpStatus.SERVICE_UNAVAILABLE).bodyText()
            .contains("El asistente no está disponible en este momento")
            .doesNotContain("Connection refused", "Exception");
    // Con spring.ai.retry.max-attempts=2 falla en un par de segundos; con los valores por omisión tardaría minutos
    assertThat(tardo).isLessThan(Duration.ofSeconds(15));
}
```

```consola
$ ./gradlew test --tests '*AsistenteTest' --tests '*AsistenteSinOllamaTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
AsistenteSinOllamaTest > sinOllamaLaPersonaVeUnAvisoYNoUnError500() PASSED
AsistenteTest > laPreguntaLlegaAlModeloConLasInstruccionesDeLaEscuela() PASSED
AsistenteTest > sinSesionNoHayAsistente() PASSED
AsistenteTest > loQueContestaElModeloSeMuestraComoTextoNuncaComoHtml() PASSED
AsistenteTest > laConfiguracionDeApplicationPropertiesLlegaAlModeloDeOllama() PASSED
AsistenteTest > unaPreguntaVaciaOMuyLargaSeRechazaSinLlamarAlModelo() PASSED
AsistenteTest > laPaginaDelAsistenteTraeSuFormularioHtmx() PASSED
BUILD SUCCESSFUL in 9s
```

Una más, que enseña algo útil sobre la configuración: `laConfiguracionDeApplicationPropertiesLlegaAlModeloDeOllama` lee las opciones por omisión del `OllamaChatModel` **real** y comprueba que son las de `application.properties` (`qwen3:4b`, temperatura 0.2). Un error de ortografía en una propiedad de Spring AI no falla al arrancar: simplemente se usa **otro modelo** por omisión. Esa prueba lo atrapa.

> [!nota] Una ejecución real
> Con `qwen3:1.7b` (un modelo aún más pequeño que el de la configuración, por la memoria de la computadora donde se escribió el curso; una Mac con 8 GB de RAM) y la aplicación corriendo, la pregunta «¿Cómo capturo calificaciones en el sistema?» tardó unos **7 segundos** y el modelo contestó que no podía hacerlo con las herramientas disponibles: **no conoce tu sistema**, solo lo que le pusiste en las instrucciones. Es lo esperado, y es la razón de las lecciones siguientes (herramientas y documentos). Otra corrida puede dar otras palabras.

> [!aviso] Privacidad desde el primer día
> Aunque el modelo sea local, lo que se pregunta puede terminar en un registro (los de la aplicación, los de Ollama). **No le mandes datos de alumnos**: una pregunta sobre cómo se usa el sistema no los necesita. En las siguientes lecciones, cuando el asistente consulte datos, lo hará con los **permisos de quien pregunta** y mostrando solo lo necesario.

> [!resumen] En resumen
>
> Un modelo de lenguaje predice texto: no es determinista, no sabe lo que no vio, no recuerda y es lento. Ollama lo ejecuta en tu computadora (los datos no salen), y Spring AI lo ofrece con `ChatClient`: instrucciones del sistema en un archivo con `{variables}`, `prompt().user(…).call().content()`, y la configuración en `application.properties`. Se valida la pregunta, se fallan rápido los reintentos, se muestra la respuesta como texto y se prueba con un `ChatModel` de mentira.

> [!ejercicio] Retos
>
> 1. Cambia `temperature` a `1.2` y pregunta lo mismo cinco veces con Ollama. ¿Qué cambia? Vuelve a `0.2`.
> 2. Agrega una regla al archivo de sistema («si preguntan por calificaciones de un alumno concreto, explica que no tienes acceso») y escribe la prueba que verifique que **llega** al modelo.
> 3. Hoy cada pregunta empieza de cero. Investiga `MessageChatMemoryAdvisor` y `MessageWindowChatMemory`: ¿cómo darías «memoria» a la conversación? ¿Dónde guardarías el historial de **cada persona**?
> 4. Muestra los *tokens* gastados (`chatResponse().getMetadata().getUsage()`) en el registro de la aplicación.
> 5. ¿Qué pasaría si dos docentes preguntan **al mismo tiempo** y el modelo solo atiende una petición a la vez? Haz la prueba con dos terminales.

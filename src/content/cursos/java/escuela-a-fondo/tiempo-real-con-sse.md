---
titulo: "Tiempo real con Server-Sent Events"
resumen: "Una bitácora que se actualiza sola: una conexión HTTP que no termina (`SseEmitter`), un evento que se publica al guardar un registro y se escucha después del commit, el HTML de la fila armado en el servidor, la extensión SSE de htmx (`hx-sse:connect`) que lo agrega a la tabla y se reconecta sola, el latido que mantiene viva la conexión y la limpieza de las pestañas que se cierran."
minutos: 45
orden: 6
---

La bitácora de [la lección 8 del proyecto](/cursos/java/proyecto-escuela/bitacora.html) se consulta recargando la página. Para la dirección de la escuela sería más útil tenerla abierta en una pantalla y **ver pasar** lo que ocurre: «Lucía inició sesión», «se capturaron 30 calificaciones», «alguien intentó entrar con una contraseña incorrecta». Aquí la haces **en vivo**, sin recargar y sin escribir JavaScript.

## Tres formas de enterarse de algo nuevo

| Técnica | Cómo funciona | Cuándo |
| --- | --- | --- |
| **Sondeo** (*polling*) | El navegador pregunta cada N segundos | Lo más simple; gasta peticiones y llega tarde |
| **WebSocket** | Una conexión de dos vías | Chats, juegos: el cliente también manda mucho |
| **Server-Sent Events** (SSE) | Una respuesta HTTP que **no termina**; el servidor escribe cuando quiere | Avisos del servidor al navegador: la bitácora, el avance de un proceso, notificaciones |

SSE es **HTTP normal**: pasa por los mismos filtros de seguridad, usa la misma sesión y cookies, el navegador **se reconecta solo** si se corta, y el formato es texto plano. Para «el servidor avisa y el cliente mira», es lo más sencillo que existe.

El formato de lo que viaja es este (así lo verás en la sección «Pruébalo»):

```texto
data: <tr>…una línea…</tr>

:latido
```

Cada mensaje es un bloque de líneas `campo: valor` que termina con **una línea en blanco**. `data` es el contenido (si ocupa varias líneas, cada una lleva su `data:`); un mensaje puede llevar además `event` (un nombre) e `id`. Una línea que empieza con `:` es un **comentario**, que el navegador ignora.

## El diseño

1. Cuando se guarda un registro en la bitácora, `BitacoraServicio` **publica un evento** de Spring (`RegistroGuardado`).
2. `BitacoraEnVivo` lo escucha **después del commit**, dibuja la fila con la misma plantilla de siempre y la manda a **todas las pestañas conectadas**.
3. La página `/bitacora/en-vivo` abre la conexión con la **extensión SSE de htmx** y pone cada fila que llega al principio de la tabla.

Tres piezas, y la que guarda registros (`BitacoraServicio`) **no sabe nada de SSE**: solo anuncia lo que pasó. Mañana alguien más (un correo, una alarma) puede escuchar el mismo evento sin tocarla.

## Publicar el evento

```java title="src/main/java/com/tunombre/escuela/bitacora/RegistroGuardado.java" en="escuela@l17"
package com.tunombre.escuela.bitacora;

import com.tunombre.escuela.modelo.RegistroBitacora;

/** Se publica cuando un registro de la bitácora ya quedó guardado; lo escuchan quienes la miran en vivo. */
public record RegistroGuardado(RegistroBitacora registro) {}
```

```java title="src/main/java/com/tunombre/escuela/bitacora/BitacoraServicio.java" en="escuela@l17" fragmento
public void registrar(String usuario, Accion accion, String detalle) {
    RegistroBitacora registro = repositorio.save(
            new RegistroBitacora(Instant.now(reloj), usuario, accion, recortar(detalle), ipActual()));
    // Se escucha después del commit de ESTA transacción (REQUIRES_NEW): quien mira en vivo ve solo lo que quedó guardado
    eventos.publishEvent(new RegistroGuardado(registro));
}
```

`repositorio.save` devuelve el registro con su `id` ya asignado; ese es el que viaja en el evento. Y como `registrar` corre en su propia transacción (`REQUIRES_NEW`, de la lección de la bitácora), el evento se escucha **al terminar ESA transacción**.

## El emisor de cada pestaña

```java title="src/main/java/com/tunombre/escuela/bitacora/BitacoraEnVivo.java" en="escuela@l17"
package com.tunombre.escuela.bitacora;

import com.tunombre.escuela.config.EscuelaPropiedades;
import java.io.IOException;
import java.time.Duration;
import java.util.List;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import org.thymeleaf.context.Context;
import org.thymeleaf.spring6.SpringTemplateEngine;

/**
 * Reparte cada registro nuevo de la bitácora a quienes la tienen abierta en vivo.
 * Cada pestaña abierta es un SseEmitter: una respuesta HTTP que no termina y por la que el servidor escribe cuando quiere.
 */
@Component
public class BitacoraEnVivo {

    private static final Logger log = LoggerFactory.getLogger(BitacoraEnVivo.class);

    private final List<SseEmitter> suscriptores = new CopyOnWriteArrayList<>();
    private final SpringTemplateEngine plantillas;
    private final EscuelaPropiedades escuela;

    public BitacoraEnVivo(SpringTemplateEngine plantillas, EscuelaPropiedades escuela) {
        this.plantillas = plantillas;
        this.escuela = escuela;
    }

    /** Una pestaña nueva. Se quita sola cuando termina, se agota o falla: la conexión ya no existe. */
    public SseEmitter suscribir() {
        SseEmitter emisor = new SseEmitter(Duration.ofMinutes(30).toMillis());
        suscriptores.add(emisor);
        emisor.onCompletion(() -> suscriptores.remove(emisor));
        emisor.onTimeout(() -> suscriptores.remove(emisor));
        emisor.onError(e -> suscriptores.remove(emisor));
        return emisor;
    }

    public int conectados() {
        return suscriptores.size();
    }

    /** Después del commit de quien la guardó: si se deshiciera, nadie vería un registro que no existe. */
    @TransactionalEventListener
    public void alGuardar(RegistroGuardado evento) {
        // La fila se dibuja aquí, una sola vez, y se manda igual a todos
        Context contexto = new Context();
        contexto.setVariable("r", evento.registro());
        // Fuera de una petición no hay modelo: lo que las plantillas esperan de @ModelAttribute se pone a mano
        contexto.setVariable("escuela", escuela);
        contexto.setVariable("nueva", true); // para resaltarla un momento (css: tr.nueva)
        String fila = plantillas.process("bitacora/fila", Set.of("fila"), contexto);
        // Sin nombre de evento: htmx pinta los mensajes sin nombre; a los que llevan nombre los trata como eventos del DOM
        enviar(SseEmitter.event().data(fila, MediaType.TEXT_HTML));
    }

    /** Un comentario cada 20 s: sin esto, un proxy o el navegador cierran una conexión que lleva rato callada. */
    @Scheduled(fixedRate = 20_000)
    public void latido() {
        enviar(SseEmitter.event().comment("latido"));
    }

    private void enviar(SseEmitter.SseEventBuilder evento) {
        for (SseEmitter emisor : suscriptores) {
            try {
                emisor.send(evento);
            } catch (IOException | IllegalStateException e) {
                // La pestaña se cerró: se descarta y las demás siguen
                suscriptores.remove(emisor);
                log.debug("Suscriptor descartado: {}", e.toString());
            }
        }
    }
}
```

Pieza por pieza:

- **`SseEmitter`** es la respuesta que no termina. Un método de controlador que **devuelve** uno hace que Spring MVC suelte el hilo de la petición y deje la conexión abierta; cada `send(…)` escribe en ella. Mil pestañas abiertas **no son mil hilos ocupados**.
- **`suscriptores`** es una `CopyOnWriteArrayList`: se **recorre** muy seguido (cada evento) y se **modifica** poco (cuando alguien abre o cierra una pestaña), y varios hilos la tocan a la vez. Es exactamente para lo que sirve esa lista.
- **`onCompletion`, `onTimeout`, `onError`**: tres razones por las que una conexión termina (la pestaña se cerró, se agotó el tiempo, falló una escritura). En las tres se **quita de la lista**: si no, la lista crece para siempre con conexiones muertas, y es la fuga de memoria clásica de SSE.
- **`@TransactionalEventListener`** (por omisión, `AFTER_COMMIT`): si la transacción se deshace, el evento **no se entrega**. Nadie ve en vivo un registro que luego no existe.
- **La fila se dibuja una sola vez** con `SpringTemplateEngine`, y se manda **el mismo HTML** a todos. Fuera de una petición no hay modelo, así que lo que las plantillas esperan de `@ModelAttribute` (`escuela`) se pone a mano en el `Context`. `Set.of("fila")` elige el fragmento `th:fragment="fila"` del archivo.
- **`latido()`**: un comentario SSE cada 20 segundos. Un servidor intermedio (un proxy, un balanceador) o el propio navegador **cierran una conexión que lleva rato callada**. Es `@Scheduled`, que necesita `@EnableScheduling` en la clase principal.
- **`enviar`**: si escribir falla (`IOException`: la pestaña ya no está), se descarta ese emisor y **se sigue con los demás**. Un cliente roto no puede dejar sin servicio a los otros.

## El controlador y la fila

```java title="src/main/java/com/tunombre/escuela/controlador/BitacoraControlador.java" en="escuela@l17" fragmento
    /** La página: lo más reciente, y debajo de la tabla, la conexión que va agregando filas. */
    @GetMapping("/en-vivo")
    public String enVivo(Model modelo) {
        modelo.addAttribute("recientes", bitacora.buscar(null, null, 0).getContent());
        return "bitacora/en-vivo";
    }

    /** La conexión que no termina: text/event-stream. Se escribe en ella cada vez que la bitácora recibe un registro. */
    @GetMapping(path = "/flujo", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter flujo() {
        return enVivo.suscribir();
    }
}
```

`produces = TEXT_EVENT_STREAM_VALUE` es lo que le dice al navegador que **esto es un flujo**. Y la ruta está bajo `/bitacora/**`, que ya es **solo para la dirección**: la seguridad de siempre cubre también la conexión en vivo (no hay que escribir nada nuevo).

La fila es un fragmento en su propio archivo, **el mismo** para el historial y para lo que llega en vivo:

```html title="src/main/resources/templates/bitacora/fila.html" en="escuela@l17"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<body>
    <table>
        <tbody>
            <!-- Una fila de la bitácora: la usan la tabla de /bitacora/en-vivo y cada evento que llega por SSE (solo estos llevan «nueva») -->
            <tr th:fragment="fila" th:classappend="${nueva} ? 'nueva'">
                <td th:text="${#temporals.format(r.fecha.atZone(escuela.zonaHoraria), 'd MMM yyyy HH:mm:ss')}">11 dic 2026 10:00:00</td>
                <td th:text="${r.usuario} ?: '—'">direccion@escuela.local</td>
                <td th:text="${r.accion.descripcion}">Inició sesión</td>
                <td th:text="${r.detalle}">Entró al sistema</td>
                <td th:text="${r.ip}">127.0.0.1</td>
            </tr>
        </tbody>
    </table>
</body>
</html>
```

La variable `nueva` solo existe en lo que llega por SSE (el emisor la pone); en el historial inicial es `null` y la fila no se resalta. La animación es de CSS:

```css title="src/main/resources/static/css/estilos.css" en="escuela@l17" fragmento
/* Una fila que llega en vivo se resalta un momento */
tr.nueva {
    animation: aparece 2s ease-out;
}
```

## La página: htmx hace de cliente

```html title="src/main/resources/templates/bitacora/en-vivo.html" en="escuela@l17"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Bitácora en vivo')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1>Bitácora en vivo</h1>
        <p class="nota">Lo que pasa en el sistema aparece aquí al instante, sin recargar.
            <a th:href="@{/bitacora}">Ver el historial con filtros</a></p>

        <table>
            <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th><th>IP</th></tr></thead>
            <!-- hx-sse:connect abre la conexión a /bitacora/flujo; cada mensaje que llega se agrega al principio del cuerpo -->
            <tbody id="registros" th:hx-sse:connect="@{/bitacora/flujo}" hx-swap="afterbegin">
                <th:block th:each="r : ${recientes}">
                    <tr th:replace="~{bitacora/fila :: fila}"></tr>
                </th:block>
            </tbody>
        </table>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>

    <!-- La extensión SSE viene con htmx; se carga después de él -->
    <script th:src="@{/webjars/htmx.org/dist/ext/hx-sse.min.js}" defer></script>
</body>
</html>
```

- **La extensión SSE** viene en el mismo WebJar de htmx, en `dist/ext/hx-sse.min.js`. Basta con cargar el script **después** de htmx: una extensión cargada queda activa en toda la página.
- **`hx-sse:connect`** es la URL de la conexión. htmx la abre en cuanto aparece el elemento, con una petición `GET` de las suyas (lleva la cookie de sesión, como cualquier otra). Se escribe `th:hx-sse:connect` para que Thymeleaf resuelva `@{…}`, igual que `th:hx-get`.
- **Cada mensaje sin nombre** (solo `data`) se pinta en el propio elemento, con su `hx-swap`. Aquí, `afterbegin`: **al principio** del cuerpo de la tabla, lo más nuevo arriba. Un mensaje vacío nunca se pinta.
- **Un mensaje con nombre** (`event:algo`) no se pinta: htmx lo convierte en un **evento del navegador** con ese nombre sobre el elemento, y otro elemento puede reaccionar a él con `hx-trigger="algo from:#registros"`. Por eso el emisor manda las filas **sin nombre**.
- **Si se corta, se reconecta sola**: primero espera medio segundo y luego el doble cada vez, hasta un minuto. Y si la pestaña queda **en segundo plano**, cierra la conexión y la vuelve a abrir al regresar: una pestaña olvidada no ocupa un lugar en `suscriptores` toda la noche.

> [!nota] Sin JavaScript propio
> Toda la parte del navegador es un atributo y un `<script>`. El navegador también trae una API estándar para SSE, `EventSource`; la extensión no la usa: lee la respuesta con `fetch`, y así la conexión pasa por htmx como cualquier otra petición (sus cabeceras, sus eventos, su manera de pintar), y puede controlar cuándo y cómo se reconecta.

## Pruébalo

Abre la conexión como la dirección, y mientras está abierta inicia sesión como una docente en otra terminal:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ cp galletas.txt direccion.txt
$ curl -s -N -m 5 -b direccion.txt -D cabeceras.txt http://localhost:8080/bitacora/flujo > flujo.txt & sleep 1; ./entrar.sh lucia.mendez@escuela.local docente123; wait
302 http://localhost:8080/
$ grep -i "content-type" cabeceras.txt
X-Content-Type-Options: nosniff
Content-Type: text/event-stream
$ cat flujo.txt
data: <tr class="nueva">
data:                 <td>12 dic 2026 13:39:35</td>
data:                 <td>lucia.mendez@escuela.local</td>
data:                 <td>Inició sesión</td>
data:                 <td>Entró al sistema</td>
data:                 <td>0:0:0:0:0:0:0:1</td>
data:             </tr>
$ ./entrar.sh lucia.mendez@escuela.local docente123 >/dev/null; curl -s -o /dev/null -w "%{http_code}\n" -b galletas.txt http://localhost:8080/bitacora/flujo
403
$ rm direccion.txt cabeceras.txt flujo.txt
```

La primera conexión (5 segundos, el `&` la deja en segundo plano y `wait` espera a que termine) recibió **un** mensaje, del inicio de sesión de Lucía, con el HTML de la fila y sin nombre de evento. `Content-Type: text/event-stream` es la marca de SSE. Y Lucía, que no es de la dirección, recibe `403` si intenta conectarse.

Para verlo en el navegador: entra como la dirección a `/bitacora/en-vivo`, abre en otra ventana de incógnito la pantalla de acceso y entra con otra cuenta (o equivócate de contraseña): la fila aparece arriba, resaltada, sin tocar nada.

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/BitacoraEnVivoTest.java" en="escuela@l17" fragmento
void unRegistroNuevoLlegaPorLaConexionAbierta() throws Exception {
    int antes = enVivo.conectados();
    var resultado = mockMvc.perform(get("/bitacora/flujo")).andExpect(request().asyncStarted()).andReturn();
    assertThat(enVivo.conectados()).isEqualTo(antes + 1);

    bitacora.registrar("prueba@escuela.local", Accion.INICIO_SESION, "Entró desde la prueba en vivo");

    String flujo = resultado.getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
    assertThat(resultado.getResponse().getContentType()).startsWith("text/event-stream");
    assertThat(flujo).doesNotContain("event:").contains("prueba@escuela.local", "Entró desde la prueba en vivo", "<tr class=\"nueva\"", "Inició sesión");
}
```

```java title="src/test/java/com/tunombre/escuela/BitacoraEnVivoTest.java" en="escuela@l17" fragmento
void unaPestanaQueSeCierraDejaDeContar() throws Exception {
    int antes = enVivo.conectados();
    var resultado = mockMvc.perform(get("/bitacora/flujo")).andExpect(request().asyncStarted()).andReturn();
    assertThat(enVivo.conectados()).isEqualTo(antes + 1);

    // Termina la conexión (lo que pasa cuando el navegador la cierra): ya no hay a quién escribirle
    resultado.getRequest().getAsyncContext().complete();
    assertThat(enVivo.conectados()).isEqualTo(antes);
}
```

`mockMvc.perform(…)` con `asyncStarted()` **no espera** a que la respuesta termine, y lo que se escribe después se lee de `getResponse()`. La prueba lee el cuerpo como UTF-8 porque `MockHttpServletResponse` supone ISO-8859-1 si nadie le dice otra cosa (el servidor real manda UTF-8).

```consola
$ ./gradlew test --tests '*BitacoraEnVivoTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
BitacoraEnVivoTest > unRegistroNuevoLlegaPorLaConexionAbierta() PASSED
BitacoraEnVivoTest > unaDocenteNoPuedeMirarLaBitacora() PASSED
BitacoraEnVivoTest > laPaginaEnVivoTraeLaConexionYLaExtension() PASSED
BitacoraEnVivoTest > unaPestanaQueSeCierraDejaDeContar() PASSED
BUILD SUCCESSFUL in 7s
```

## Límites que conviene conocer

- **Un solo servidor.** La lista de suscriptores vive **en la memoria de esa instancia**. Con dos copias de la aplicación, un evento que ocurre en una **no** llega a las pestañas conectadas a la otra. La solución habitual es un intermediario (Redis *pub/sub*, PostgreSQL `LISTEN/NOTIFY`, un bus de mensajes) que reparta el evento a todas las instancias. Para una sola escuela, una instancia basta.
- **Seis conexiones por dominio en HTTP/1.1.** Cada pestaña con SSE ocupa una de las seis que el navegador permite hacia el mismo sitio. Con HTTP/2 (lo normal detrás de un proxy moderno) el límite desaparece.
- **Los proxies.** Algunos *amortiguan* (*buffer*) las respuestas y el evento tarda en llegar; en nginx se apaga con `proxy_buffering off` o con la cabecera `X-Accel-Buffering: no`.
- **Se pierde lo que ocurre sin conexión.** Si la pestaña estuvo desconectada 10 segundos (o en segundo plano), esos mensajes no se repiten. SSE tiene un mecanismo para pedir lo que falta: un `id` en cada mensaje, que la extensión devuelve en la cabecera `Last-Event-ID` al reconectar. Aquí no se usa, porque al recargar la página ya trae lo reciente.

> [!resumen] En resumen
>
> SSE es una respuesta HTTP que no termina: en Spring, un método que devuelve `SseEmitter` y una lista de emisores a los que se escribe cuando pasa algo. El servicio solo **publica un evento** (`RegistroGuardado`); `BitacoraEnVivo` lo escucha **después del commit**, dibuja la fila con la plantilla de siempre y la manda a todos, descartando las pestañas muertas y mandando un latido cada 20 s. En el navegador, la extensión SSE de htmx (`hx-sse:connect` y el `hx-swap` del mismo elemento) pone cada mensaje sin nombre en la tabla, se reconecta sola y no necesita una línea de JavaScript.

> [!ejercicio] Retos
>
> 1. Agrega un **contador de pestañas conectadas** visible solo para la dirección (`BitacoraEnVivo.conectados()` ya existe).
> 2. Manda también el número de conectados cada vez que alguien abre o cierra la bitácora, como un `<span id="conectados" hx-swap-oob="true">` dentro del mensaje: htmx lo coloca fuera de banda, como el contador de la captura.
> 3. Haz una versión que solo reciba los registros de **una acción** (`/bitacora/flujo?accion=INICIO_FALLIDO`): ¿dónde guardarías el filtro de cada suscriptor?
> 4. Agrega `id` a cada mensaje (el del registro) y, cuando la extensión se reconecte con `Last-Event-ID`, manda lo que se perdió.
> 5. ¿Qué pasa si `alGuardar` tarda mucho porque una pestaña está lenta? Piensa cómo evitar que una conexión lenta retrase a las demás.

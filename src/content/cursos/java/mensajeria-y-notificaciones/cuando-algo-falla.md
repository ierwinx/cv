---
titulo: "Cuando algo falla"
resumen: "Errores que se arreglan solos y errores sin remedio: reintentos con espera creciente, un *dead letter exchange* y una cola de fallidos donde RabbitMQ aparta lo que no se pudo atender, un `MessageRecoverer` que marca la publicación, el mensaje venenoso, el consumidor idempotente y un botón para reintentar. Y por qué no se pueden cambiar los argumentos de una cola que ya existe."
minutos: 50
orden: 3
---

Hasta ahora, `GeneradorDeBoletas` atrapaba **cualquier** error, marcaba la publicación como fallida y daba el mensaje por atendido. Es seguro, pero tira a la basura trabajo que se habría podido salvar: si el disco estuvo lleno dos segundos, o la base tardó en contestar, un segundo intento habría funcionado. Y lo contrario también pasa: hay errores que **ningún** intento arregla. Esta lección separa los dos casos.

| Tipo de error | Ejemplos | Qué hacer |
| --- | --- | --- |
| **Transitorio** | El disco lleno o sin permisos un momento, la base que no contesta, un servicio externo caído | Reintentar, esperando cada vez un poco más |
| **Sin remedio** | Un grupo sin alumnos, un trabajo que nadie pidió, un mensaje que no es JSON | No insistir: apartarlo para que alguien lo revise |

## El problema de no hacer nada

Si el consumidor deja escapar la excepción y no se configura nada, Spring **devuelve el mensaje a la cola**, que se lo vuelve a dar enseguida, que vuelve a fallar… Un mensaje sin remedio se queda dando vueltas para siempre, gastando CPU y llenando el log, y con `prefetch=1` ocupa a un consumidor entero. Por eso hacen falta tres piezas: reintentos **limitados** y espaciados, un lugar a donde mandar lo que se rinde, y una forma de saber qué errores no merecen otro intento.

## Reintentar, esperando cada vez más

```properties title="src/main/resources/application.properties" en="escuela@l31" fragmento
# Si el consumidor lanza una excepción: 3 reintentos más, esperando 1, 2 y 4 segundos (y nunca más de 10)
spring.rabbitmq.listener.simple.retry.enabled=true
spring.rabbitmq.listener.simple.retry.max-retries=3
spring.rabbitmq.listener.simple.retry.initial-interval=1s
spring.rabbitmq.listener.simple.retry.multiplier=2
spring.rabbitmq.listener.simple.retry.max-interval=10s
```

Con estos valores, un error transitorio se intenta **4 veces** en total: la original y 3 reintentos, a 1, 2 y 4 segundos (cada espera es el doble de la anterior, hasta 10 como máximo). La espera creciente (*exponential backoff*) le da tiempo al problema para resolverse y no satura a un servicio que ya está mal.

Estos reintentos son **en memoria**, dentro del mismo hilo (*stateless*, sin estado en el broker). Es lo más simple, pero tiene un costo: mientras espera, el consumidor no hace nada más. Con dos consumidores, dos mensajes con problemas detienen la cola entera 7 segundos. Si los reintentos fueran de minutos, la alternativa es devolver el mensaje al broker con un retraso (una cola de espera con TTL, por ejemplo) y dejar libre al consumidor.

> [!nota] Spring Boot 4 y sus reintentos
> Spring Boot 4 y Spring AMQP 4 ya no usan la biblioteca Spring Retry: los reintentos son los de Spring Framework 7 (`org.springframework.core.retry`). Por eso la propiedad se llama `max-retries` (los reintentos, sin contar el primer intento), y la vieja `max-attempts` está deprecada.

## Lo que no se reintenta

```java title="src/main/java/com/tunombre/escuela/mensajeria/MensajeriaConfig.java" en="escuela@l31" fragmento
/**
 * Qué errores merecen otro intento. Los reintentos (cuántos y cada cuánto) están en application.properties;
 * aquí se excluyen los que no se arreglan solos: intentarlo otra vez daría el mismo error.
 */
@Bean
RabbitListenerRetrySettingsCustomizer sinReintentarLoImposible() {
    return reintentos -> reintentos.setExceptionPredicate(e -> !sinRemedio(e));
}

/**
 * Un trabajo que nadie pidió (o de un grupo sin alumnos) y un mensaje que no se puede leer fallarán igual
 * siempre. Spring entrega la excepción envuelta (ListenerExecutionFailedException), así que se busca en toda la
 * cadena de causas.
 */
static boolean sinRemedio(Throwable e) {
    for (Throwable causa = e; causa != null; causa = causa.getCause()) {
        if (causa instanceof NoEncontradoException || causa instanceof MessageConversionException) {
            return true;
        }
    }
    return false;
}
```

Un `RabbitListenerRetrySettingsCustomizer` es un `@Bean` que Spring Boot aplica a los reintentos de los `@RabbitListener`; aquí les pone un **predicado**: se reintenta todo lo que **no** sea sin remedio. Dos detalles:

- La excepción que llega **no** es la que lanzó tu método. Spring la envuelve en una `ListenerExecutionFailedException`; la tuya está adentro, como causa. Por eso se recorre la cadena.
- `MessageConversionException` es la de un mensaje que no se pudo convertir. Sin excluirla, un mensaje que no es JSON se reintentaba 3 veces, con sus 7 segundos de espera, para fallar igual.

## A dónde va lo que se rinde: el dead letter exchange

Cuando un consumidor **rechaza** un mensaje sin devolverlo a la cola, RabbitMQ lo tira… salvo que la cola tenga un **dead letter exchange** (DLX): entonces se lo manda a ese exchange, que lo lleva a su propia cola, donde espera a que una persona lo revise.

```java title="src/main/java/com/tunombre/escuela/mensajeria/MensajeriaConfig.java" en="escuela@l31" fragmento
Queue colaBoletas() {
    // Una cola quorum: guarda cada mensaje en disco y es el tipo recomendado para trabajo que no se debe perder
    // Lo que esta cola rechace sin volver a formar (un mensaje imposible o sin más intentos) se va a escuela.fallidos
    return QueueBuilder.durable(COLA_BOLETAS).quorum()
            .deadLetterExchange(EXCHANGE_FALLIDOS)
            .deadLetterRoutingKey(CLAVE_BOLETAS)
            .build();
}
```

```java title="src/main/java/com/tunombre/escuela/mensajeria/MensajeriaConfig.java" en="escuela@l31" fragmento
DirectExchange exchangeFallidos() {
    return new DirectExchange(EXCHANGE_FALLIDOS, true, false);
}

@Bean
Queue colaBoletasFallidas() {
    // Nadie la consume: los mensajes esperan ahí a que una persona los revise
    return QueueBuilder.durable(COLA_BOLETAS_FALLIDAS).quorum().build();
}

@Bean
Binding fallidasAlExchange(Queue colaBoletasFallidas, DirectExchange exchangeFallidos) {
```

`deadLetterExchange` y `deadLetterRoutingKey` son **argumentos** de la cola (`x-dead-letter-exchange`, `x-dead-letter-routing-key`). La cola de fallidos es una cola normal que nadie consume.

> [!error] No se cambian los argumentos de una cola que ya existe
> La cola `boletas.generar` ya existía (de la lección anterior) sin esos argumentos. Al arrancar con el código nuevo, RabbitMQ se niega y la aplicación lo repite en el log, sin consumidores:
>
> `PRECONDITION_FAILED - inequivalent arg 'x-dead-letter-exchange' for queue 'boletas.generar' in vhost '/': received the value 'escuela.fallidos' of type 'longstr' but current is none`
>
> Una cola se declara **igual** o no se declara. En desarrollo basta con borrarla (si está vacía) y dejar que la aplicación la cree de nuevo. En producción, borrar una cola con mensajes es perderlos. Por eso ahí el DLX se suele poner con una **política** del broker (`rabbitmqctl set_policy`), que se puede cambiar en caliente sin tocar la cola. Vale para muchos argumentos, pero no para el tipo de cola: una clásica no se convierte en quorum.

## Cuando ya no se va a intentar más

Falta una pieza: la publicación. Si el mensaje termina en la cola de fallidos, la publicación se quedaría en *Generando…* para siempre. Lo que se hace con un mensaje que se rinde lo decide un `MessageRecoverer`:

```java title="src/main/java/com/tunombre/escuela/mensajeria/AlAgotarLosIntentos.java" en="escuela@l31" fragmento
@Component
public class AlAgotarLosIntentos extends RejectAndDontRequeueRecoverer {

    private static final Logger log = LoggerFactory.getLogger(AlAgotarLosIntentos.class);

    private final PublicacionServicio publicaciones;
    private final JacksonJsonMessageConverter convertidor;

    public AlAgotarLosIntentos(PublicacionServicio publicaciones, JacksonJsonMessageConverter convertidor) {
        this.publicaciones = publicaciones;
        this.convertidor = convertidor;
    }
```

- Spring Boot lo usa **solo por existir** como `@Bean`. Se llama cuando se acaban los reintentos o el predicado dijo «no reintentar».
- Hereda de `RejectAndDontRequeueRecoverer`, el que Spring usa por omisión: su `recover` lanza una `AmqpRejectAndDontRequeueException`, que hace que el contenedor **rechace** el mensaje sin devolverlo a la cola. Y por el DLX, RabbitMQ lo lleva a `boletas.fallidas`. Antes de eso, `AlAgotarLosIntentos` marca la publicación.
- Para leer el mensaje se pasa el **tipo**. Sin él, el convertidor usaría la cabecera `__TypeId__` que Spring agrega al publicar (con el nombre completo de la clase), y Jackson lo rechazaría: `The class 'com.tunombre.escuela.mensajeria.GenerarBoletas' is not in the trusted packages: [java.util, java.lang]`. Es una protección: un mensaje no debe poder elegir qué clase se crea en tu programa. En el `@RabbitListener` no pasa, porque Spring usa el tipo del parámetro.

El motivo que verá la persona se arma así:

```java title="src/main/java/com/tunombre/escuela/mensajeria/AlAgotarLosIntentos.java" en="escuela@l31" fragmento
static String motivoDe(Throwable error) {
    Throwable lanzada = error instanceof ListenerExecutionFailedException && error.getCause() != null ? error.getCause() : error;
    Throwable original = NestedExceptionUtils.getMostSpecificCause(lanzada);
    return original == lanzada ? lanzada.getMessage()
            : lanzada.getMessage() + " (" + original.getClass().getSimpleName() + ")";
}
```

Y como `AlAgotarLosIntentos` necesita el `JacksonJsonMessageConverter`, el `@Bean` del convertidor ahora declara ese tipo, no la interfaz `MessageConverter`.

## El consumidor, sin atrapar y sin repetir

```java title="src/main/java/com/tunombre/escuela/mensajeria/GeneradorDeBoletas.java" en="escuela@l31" fragmento
@RabbitListener(queues = MensajeriaConfig.COLA_BOLETAS)
public void generar(GenerarBoletas trabajo) {
    Optional<Publicacion> pendiente = publicaciones.empezar(trabajo);
    if (pendiente.isEmpty()) {
        // Idempotente: el mismo mensaje puede llegar dos veces (el broker lo reentrega si no recibió la
        // confirmación). Si ya está lista o fallida, no se hace nada y el mensaje se confirma
        log.info("Mensaje repetido, se ignora: {}", trabajo);
        return;
    }
    Publicacion publicacion = pendiente.get();
    log.info("Generando las boletas de {} (periodo {})", publicacion.getNombreGrupo(), trabajo.periodo());
    byte[] pdf = boletas.deGrupo(trabajo.grado(), trabajo.grupo());
    String archivo = carpeta.guardar(trabajo.grado(), trabajo.grupo(), trabajo.periodo(), pdf);
    publicaciones.terminar(publicacion.getId(), archivo);
}
```

Ya no hay `try`/`catch`: el error sale, y los reintentos y el recuperador hacen el resto. Y apareció otra cosa: el consumidor es **idempotente**, es decir, recibir el mismo mensaje dos veces da el mismo resultado que recibirlo una. Importa porque RabbitMQ entrega **al menos una vez** (*at least once*): si el consumidor terminó el PDF pero se cayó antes de confirmar, el mensaje vuelve y se entrega otra vez. Aquí, `empezar` devuelve vacío si la publicación ya está lista o fallida:

```java title="src/main/java/com/tunombre/escuela/servicio/PublicacionServicio.java" en="escuela@l31" fragmento
/** La publicación pasa a GENERANDO. Vacío si ya no hay nada que hacer (lista o fallida: un mensaje repetido). */
public Optional<Publicacion> empezar(GenerarBoletas trabajo) {
    Publicacion publicacion = publicaciones.findByGradoAndGrupoAndPeriodo(trabajo.grado(), trabajo.grupo(), trabajo.periodo())
            .orElseThrow(() -> new NoEncontradoException("Nadie pidió las boletas de " + trabajo.grado() + "° "
                    + trabajo.grupo() + " del periodo " + trabajo.periodo()));
    if (publicacion.getEstado() == EstadoPublicacion.LISTA || publicacion.getEstado() == EstadoPublicacion.FALLIDA) {
        return Optional.empty();
    }
    publicacion.empezar();
    eventos.publishEvent(new PublicacionCambio(publicacion));
    return Optional.of(publicacion);
}
```

Generar el mismo PDF dos veces no haría daño (se sobrescribe de un golpe), pero el mismo razonamiento importa mucho más con trabajos que **no** se pueden repetir: mandar un correo, cobrar.

## Reintentar a mano

Una publicación fallida muestra el motivo y un botón:

```html title="src/main/resources/templates/publicaciones/filas.html" en="escuela@l31" fragmento
<th:block th:if="${p.estado.name() == 'FALLIDA'}">
    <span class="error" th:text="${p.error}">No tiene alumnos</span>
    <!-- El token CSRF lo pone la tabla (hx-headers:inherited): aquí no lo hay, por la misma razón que no hay @{…} -->
    <button type="button" class="secundario" th:hx-post="|/publicaciones/${p.id}/reintentar|">Reintentar</button>
</th:block>
```

`hx-post` necesita el token CSRF, pero estas filas también llegan por el flujo, pintadas sin petición web y sin token. Lo pone la tabla, que no se reemplaza nunca, como una cabecera que heredan todos sus hijos:

```html title="src/main/resources/templates/publicaciones/lista.html" en="escuela@l31" fragmento
<!-- La cabecera CSRF para los botones Reintentar de las filas, que llegan por el flujo y no la traen -->
<table th:hx-headers:inherited='|{"${_csrf.headerName}": "${_csrf.token}"}|'>
```

```java title="src/main/java/com/tunombre/escuela/servicio/PublicacionServicio.java" en="escuela@l31" fragmento
/** El botón Reintentar: solo una publicación fallida vuelve a la fila. */
public void reintentar(Long id) {
    Publicacion publicacion = obtener(id);
    if (publicacion.getEstado() != EstadoPublicacion.FALLIDA) {
        throw new IllegalStateException("Solo se reintenta una publicación fallida");
    }
    String usuario = SecurityContextHolder.getContext().getAuthentication().getName();
    publicacion.pedir(usuario, Instant.now(reloj));
    eventos.publishEvent(new PublicacionCambio(publicacion));
    eventos.publishEvent(new TrabajoPedido(new GenerarBoletas(publicacion.getGrado(), publicacion.getGrupo(), publicacion.getPeriodo())));
}
```

El controlador responde `204` (htmx no pinta nada; la tabla se actualiza por el flujo) y `409` si la publicación ya no estaba fallida: un doble clic o dos personas a la vez. El botón no repite el mensaje viejo de la cola de fallidos: pide el trabajo otra vez desde la base, que es la que sabe cómo están las cosas **ahora**.

## Pruébalo

Primero se borra la cola de la lección anterior, la que no tenía DLX (está vacía, no se pierde nada):

```consola
$ rabbitmqctl -q delete_queue boletas.generar
Queue was successfully deleted with 0 ready messages
```

Luego, con la aplicación corriendo, tres fallas a propósito. Las dos primeras se publican a mano: un mensaje que no es JSON y un trabajo que nadie pidió. Ninguno se reintenta: los dos terminan en la cola de fallidos, y se leen de ahí con las cabeceras que agregó RabbitMQ. La tercera es transitoria: se publica el periodo 1, se le quita a la carpeta de los PDF el permiso de escritura y se publica otra vez.

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ rabbitmqctl -q list_queues name arguments
name	arguments
boletas.generar	[{"x-dead-letter-exchange","escuela.fallidos"},{"x-dead-letter-routing-key","boletas.generar"},{"x-queue-type","quorum"}]
boletas.fallidas	[{"x-queue-type","quorum"}]
$ curl -s -u guest:guest -H "Content-Type: application/json" -d '{"routing_key": "boletas.generar", "payload": "esto no es JSON", "payload_encoding": "string", "properties": {"content_type": "application/json"}}' http://localhost:15672/api/exchanges/%2F/escuela/publish
{"routed":true}
$ curl -s -u guest:guest -H "Content-Type: application/json" -d '{"routing_key": "boletas.generar", "payload": "{\"grado\":6,\"grupo\":\"C\",\"periodo\":1}", "payload_encoding": "string", "properties": {"content_type": "application/json"}}' http://localhost:15672/api/exchanges/%2F/escuela/publish
{"routed":true}
$ sleep 6; rabbitmqctl -q list_queues name messages
name	messages
boletas.generar	0
boletas.fallidas	2
$ curl -s -u guest:guest -H "Content-Type: application/json" -d '{"count": 2, "ackmode": "ack_requeue_false", "encoding": "auto"}' http://localhost:15672/api/queues/%2F/boletas.fallidas/get | jq -c '.[] | {payload, razon: .properties.headers["x-first-death-reason"], de: .properties.headers["x-first-death-queue"]}'
{"payload":"esto no es JSON","razon":"rejected","de":"boletas.generar"}
{"payload":"{\"grado\":6,\"grupo\":\"C\",\"periodo\":1}","razon":"rejected","de":"boletas.generar"}
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" -d "_csrf=$(./csrf.sh)&periodo=1" http://localhost:8080/publicaciones; sleep 2
302
$ chmod a-w boletas/*/periodo-1
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" -d "_csrf=$(./csrf.sh)&periodo=1" http://localhost:8080/publicaciones; sleep 25
302
$ psql -h localhost -U curso -d escuela -c "select id, grado || grupo as grupo, estado, round(extract(epoch from terminada - solicitada)) as segundos, error from publicaciones order by id"
 id | grupo | estado  | segundos |                                     error
----+-------+---------+----------+-------------------------------------------------------------------------------
  1 | 1A    | FALLIDA |        7 | No se pudo guardar 2026-2027/periodo-1/boletas-1A.pdf (AccessDeniedException)
  2 | 1B    | FALLIDA |        7 | No se pudo guardar 2026-2027/periodo-1/boletas-1B.pdf (AccessDeniedException)
  3 | 2A    | FALLIDA |       14 | No se pudo guardar 2026-2027/periodo-1/boletas-2A.pdf (AccessDeniedException)
  4 | 2B    | FALLIDA |       14 | No se pudo guardar 2026-2027/periodo-1/boletas-2B.pdf (AccessDeniedException)
  5 | 3A    | FALLIDA |       21 | No se pudo guardar 2026-2027/periodo-1/boletas-3A.pdf (AccessDeniedException)
(5 filas)
$ chmod u+w boletas/*/periodo-1
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" -H "X-CSRF-TOKEN: $(./csrf.sh)" -X POST http://localhost:8080/publicaciones/1/reintentar; sleep 1
204
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" -H "X-CSRF-TOKEN: $(./csrf.sh)" -X POST http://localhost:8080/publicaciones/1/reintentar
409
$ psql -h localhost -U curso -d escuela -c "select id, grado || grupo as grupo, estado from publicaciones where id = 1"
 id | grupo | estado
----+-------+--------
  1 | 1A    | LISTA
(1 fila)
$ rabbitmqctl -q purge_queue boletas.fallidas; rm -r boletas
```

- La cola nueva trae sus argumentos, y existe la de fallidos.
- Los dos mensajes sin remedio llegaron a `boletas.fallidas` en cuanto se publicaron. RabbitMQ anotó por qué (`rejected`, rechazado) y de qué cola venían.
- Con la carpeta sin permiso de escritura, los cinco grupos fallaron con el mismo motivo, pero **no** al mismo tiempo: los dos primeros a los 7 segundos (1 + 2 + 4 de espera), los dos siguientes a los 14, porque esperaron a que los consumidores se liberaran, y el último al final. Es el costo de reintentar en memoria que se vio arriba.
- Con el permiso de vuelta, «Reintentar» devolvió `204` y la publicación quedó lista. El segundo intento dio `409`: ya no estaba fallida.

En el navegador se ve igual: las filas fallidas en rojo, con su motivo y el botón, y la fila que pasa a *Lista* sin recargar.

## Las pruebas

Sin broker, con el consumidor y el recuperador llamados directo:

```java title="src/test/java/com/tunombre/escuela/mensajeria/FallosTest.java" en="escuela@l31" fragmento
void soloSeReintentaLoQuePuedeArreglarseSolo() {
    Message mensaje = new Message(new byte[0]);
    // Así llegan: envueltas por Spring en una ListenerExecutionFailedException
    assertThat(MensajeriaConfig.sinRemedio(new ListenerExecutionFailedException("falló", new NoEncontradoException("no existe"), mensaje))).isTrue();
    assertThat(MensajeriaConfig.sinRemedio(new ListenerExecutionFailedException("falló", new MessageConversionException("no es JSON"), mensaje))).isTrue();
    assertThat(MensajeriaConfig.sinRemedio(new ListenerExecutionFailedException("falló", new UncheckedIOException("disco lleno", new java.io.IOException()), mensaje))).isFalse();
}
```

```java title="src/test/java/com/tunombre/escuela/mensajeria/FallosTest.java" en="escuela@l31" fragmento
void unMensajeRepetidoNoGeneraOtraVez() {
    servicio.publicar(2);
    generador.generar(new GenerarBoletas(1, "B", 2));
    Instant primera = publicaciones.findByGradoAndGrupoAndPeriodo(1, "B", 2).orElseThrow().getTerminada();

    // El broker lo entrega otra vez (no recibió la confirmación): se ignora
    generador.generar(new GenerarBoletas(1, "B", 2));

    assertThat(publicaciones.findByGradoAndGrupoAndPeriodo(1, "B", 2).orElseThrow().getTerminada()).isEqualTo(primera);
}
```

```java title="src/test/java/com/tunombre/escuela/mensajeria/FallosTest.java" en="escuela@l31" fragmento
void sinMasIntentosLaPublicacionQuedaFallidaYElMensajeSeRechaza() {
    Publicacion publicacion = publicaciones.findByGradoAndGrupoAndPeriodo(5, "B", 1).orElseGet(() -> new Publicacion(5, "B", 1));
    publicacion.pedir("direccion@escuela.local", Instant.now());
    publicacion.empezar();
    publicaciones.save(publicacion);
    Message mensaje = convertidor.toMessage(new GenerarBoletas(5, "B", 1), new MessageProperties());
    var error = new ListenerExecutionFailedException("Listener method threw exception",
            new UncheckedIOException("No se pudo guardar boletas-5B.pdf", new AccessDeniedException("/carpeta/boletas-5B.pdf")), mensaje);

    // Rechazar sin volver a formar es lanzar AmqpRejectAndDontRequeueException: RabbitMQ lo manda al dead letter exchange
    assertThatThrownBy(() -> alAgotarLosIntentos.recover(mensaje, error))
            .hasCauseInstanceOf(AmqpRejectAndDontRequeueException.class);
    assertThat(publicaciones.findByGradoAndGrupoAndPeriodo(5, "B", 1)).get()
            .extracting(Publicacion::getEstado, Publicacion::getError)
            .containsExactly(EstadoPublicacion.FALLIDA, "No se pudo guardar boletas-5B.pdf (AccessDeniedException)");
}
```

Y con el broker real, que la cola de fallidos reciba lo que debe, con la razón:

```java title="src/test/java/com/tunombre/escuela/mensajeria/FallosConRabbitTest.java" en="escuela@l31" fragmento
void unMensajeQueNoEsJsonTerminaEnLaColaDeFallidos() {
    MessageProperties propiedades = new MessageProperties();
    propiedades.setContentType("application/json");
    rabbit.send(MensajeriaConfig.EXCHANGE, MensajeriaConfig.CLAVE_BOLETAS,
            new Message("esto no es JSON".getBytes(StandardCharsets.UTF_8), propiedades));

    Message apartado = rabbit.receive(MensajeriaConfig.COLA_BOLETAS_FALLIDAS, 10_000);

    assertThat(apartado).isNotNull();
    assertThat(new String(apartado.getBody(), StandardCharsets.UTF_8)).isEqualTo("esto no es JSON");
    // RabbitMQ anota por qué y de dónde llegó
    assertThat(apartado.getMessageProperties().<String>getHeader("x-first-death-reason")).isEqualTo("rejected");
    assertThat(apartado.getMessageProperties().<String>getHeader("x-first-death-queue")).isEqualTo(MensajeriaConfig.COLA_BOLETAS);
}
```

```consola
$ ./gradlew test --tests '*mensajeria*' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
BoletasConRabbitTest > todasLasBoletasDelPeriodoQuedanListas() PASSED
FallosConRabbitTest > unTrabajoQueNadiePidioTerminaEnLaColaDeFallidos() PASSED
FallosConRabbitTest > unMensajeQueNoEsJsonTerminaEnLaColaDeFallidos() PASSED
FallosTest > reintentarVuelveALaFilaYMandaElTrabajo() PASSED
FallosTest > unaDocenteNoPuedeReintentar() PASSED
FallosTest > unMensajeRepetidoNoGeneraOtraVez() PASSED
FallosTest > sinMasIntentosLaPublicacionQuedaFallidaYElMensajeSeRechaza() PASSED
FallosTest > reintentarAlgoQueNoFalloEsUnConflicto() PASSED
FallosTest > soloSeReintentaLoQuePuedeArreglarseSolo() PASSED
FallosTest > unGrupoSinAlumnosEsUnErrorSinRemedio() PASSED
MensajeriaTest > elMensajeViajaComoJson() PASSED
MensajeriaTest > unMensajePublicadoEnElExchangeLlegaASuColaYSeLeeComoElMismoObjeto() PASSED
MensajeriaTest > conUnaClaveQueNingunBindingConoceElMensajeSePierde() PASSED
PublicacionTest > publicarAnotaUnTrabajoPorGrupoYLoMandaALaCola() PASSED
PublicacionTest > unaDocenteNoPuedePublicar() PASSED
PublicacionTest > siLaTransaccionSeDeshaceNoSeMandaNada() PASSED
PublicacionTest > alConectarseLlegaLaTablaComoEstaAhora() PASSED
PublicacionTest > elConsumidorGeneraElPdfYDejaLaPublicacionLista() PASSED
BUILD SUCCESSFUL in 17s
```

> [!resumen] En resumen
>
> Los errores **transitorios** se reintentan con espera creciente (`spring.rabbitmq.listener.simple.retry.*`); los que **no tienen remedio** se excluyen con un predicado (`RabbitListenerRetrySettingsCustomizer`), buscando en la cadena de causas. Cuando ya no se intenta más, un `MessageRecoverer` marca la publicación como fallida y rechaza el mensaje; el **dead letter exchange** de la cola lo lleva a una cola de fallidos, con cabeceras que dicen por qué. El consumidor es **idempotente**, porque RabbitMQ entrega al menos una vez. Y los argumentos de una cola que ya existe no se cambian: se borra (en desarrollo) o se usa una política (en producción).

> [!ejercicio] Retos
>
> 1. Cambia los reintentos a 5, empezando en 500 ms y multiplicando por 3, con un máximo de 5 segundos. ¿Cuánto tarda ahora en fallar un grupo con la carpeta sin permiso?
> 2. Quita `MessageConversionException` del predicado y publica a mano un mensaje que no sea JSON. Cuenta en el log cuántas veces se intenta.
> 3. Pon el DLX con una política en vez de argumentos: borra los dos `deadLetter…` del código y la cola, y ejecuta `rabbitmqctl set_policy fallidos "^boletas\.generar$" '{"dead-letter-exchange":"escuela.fallidos","dead-letter-routing-key":"boletas.generar"}' --apply-to queues`. Comprueba que un mensaje sin remedio sigue llegando a `boletas.fallidas`.
> 4. Agrega a la página un contador de los mensajes que esperan en `boletas.fallidas`. Pista: `AmqpAdmin.getQueueInfo("boletas.fallidas").getMessageCount()`.

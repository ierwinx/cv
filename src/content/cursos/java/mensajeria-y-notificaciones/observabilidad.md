---
titulo: "Observabilidad: métricas, trazas y registros"
resumen: "Saber qué pasa dentro de la escuela sin adivinar: métricas de Micrometer en el formato de Prometheus (contadores, timers, gauges), trazas de OpenTelemetry que siguen una publicación de la petición al consumidor, cruzando el buzón y la cola, y registros en JSON con el `traceId` en cada línea."
minutos: 50
orden: 8
---

La escuela ya hace trabajo que nadie ve: un consumidor genera boletas en otro hilo, un publicador vacía el buzón cada segundo, los avisos salen hacia servicios de push. Cuando algo va lento o falla, ¿cómo lo sabes? Hasta ahora, leyendo el log a ojo y adivinando qué línea va con cuál. **Observabilidad** es poder contestar preguntas sobre el sistema desde afuera, sin agregar código cada vez que surge una duda. Se apoya en tres señales:

| Señal | Contesta | Ejemplo en la escuela |
| --- | --- | --- |
| **Métricas** | ¿Cuánto? ¿Qué tan seguido? ¿Va subiendo? | Boletas generadas por minuto, mensajes esperando en la cola |
| **Trazas** | ¿Por dónde pasó **esta** petición y cuánto tardó cada parte? | La publicación del periodo 1: petición → buzón → cola → consumidor |
| **Registros** (logs) | ¿Qué pasó exactamente, con qué datos? | «Generando las boletas de 1° A» |

Las tres se conectan por un dato: el **id de la traza** (`traceId`), que aparece en cada registro escrito durante esa traza.

## Las dependencias

```kotlin title="build.gradle.kts" en="escuela@l36" fragmento
// Observabilidad: trazas con OpenTelemetry (Micrometer Tracing) y métricas en el formato de Prometheus
implementation("org.springframework.boot:spring-boot-starter-opentelemetry")
runtimeOnly("io.micrometer:micrometer-registry-prometheus")
```

- **Micrometer** (ya venía con el actuator) es la fachada de métricas de Spring, como SLF4J lo es de los registros: el código mide sin saber a dónde van los datos.
- **`spring-boot-starter-opentelemetry`** trae Micrometer Tracing con el puente a **OpenTelemetry**, el estándar abierto de trazas, y su exportador OTLP.
- **`micrometer-registry-prometheus`** publica las métricas en `/actuator/prometheus`, en el formato de texto que lee **Prometheus**, la base de datos de métricas más usada.

```properties title="src/main/resources/application.properties" en="escuela@l36" fragmento
# Observabilidad. Métricas: /actuator/prometheus (solo la dirección, como el resto del actuator); a todas se les pone la
# etiqueta application, para distinguirlas si varias aplicaciones comparten el mismo Prometheus
management.metrics.tags.application=${spring.application.name}
# Histograma del tiempo de generar boletas: Prometheus calcula con él el percentil 95 de todas las instancias juntas
management.metrics.distribution.percentiles-histogram.escuela.boletas.generar=true
# Las métricas se leen con Prometheus, no se empujan por OTLP (el starter de OpenTelemetry lo activa por omisión)
management.otlp.metrics.export.enabled=false
# Trazas: cuántas peticiones se rastrean (1.0 = todas; por omisión 0.1, una de cada diez). En producción, con mucho
# tráfico, se baja con MANAGEMENT_TRACING_SAMPLING_PROBABILITY
management.tracing.sampling.probability=1.0
# Los spans se mandan por OTLP solo si hay a dónde: MANAGEMENT_OPENTELEMETRY_TRACING_EXPORT_OTLP_ENDPOINT, por ejemplo
# http://localhost:4318/v1/traces (sin ella, no se exporta nada)
# Que RabbitMQ continúe la traza: el que publica la copia en las cabeceras del mensaje, el consumidor la retoma
spring.rabbitmq.template.observation-enabled=true
spring.rabbitmq.listener.simple.observation-enabled=true
# Escribir cada span en el log (TrazasEnElLog): solo en desarrollo
escuela.trazas.en-el-log=false
```

> [!aviso] Muestrear todas las trazas cuesta
> `management.tracing.sampling.probability=1.0` rastrea todas las peticiones. Spring Boot trae `0.1` por omisión: con mucho tráfico, guardar cada traza llena el servidor de trazas sin decir nada nuevo. En desarrollo conviene verlas todas; en producción se baja con una variable de entorno.

## Métricas: contar, medir y vigilar

Micrometer tiene tres tipos de medidor que cubren casi todo:

| Tipo | Para | Ejemplo |
| --- | --- | --- |
| `Counter` | Algo que **pasa**: solo sube | Avisos enviados |
| `Timer` | Algo que **tarda**: cuántas veces, tiempo total y máximo | Generar las boletas de un grupo |
| `Gauge` | Un **estado** que sube y baja: se consulta al leerlo | Mensajes esperando en la cola |

Spring Boot ya mide muchas cosas solo: peticiones HTTP (`http.server.requests`), el pool de conexiones, la JVM (memoria, hilos, recolector de basura), las cachés. Con `observation-enabled`, también lo que entra y sale de RabbitMQ. Lo que solo la escuela sabe, lo mide la escuela.

### Un Timer que también es un span

```java title="src/main/java/com/tunombre/escuela/mensajeria/GeneradorDeBoletas.java" en="escuela@l36" fragmento
Publicacion publicacion = pendiente.get();
// Una observación mide el trabajo (un Timer: cuántas, cuánto tardaron, cuántas fallaron) y a la vez es un span
// de la traza. Las etiquetas «low cardinality» van en la métrica: pocos valores posibles (6 grados). Las «high
// cardinality» solo en la traza: una métrica por cada grupo y periodo multiplicaría las series sin límite
String archivo = Observation.createNotStarted("escuela.boletas.generar", observaciones)
        .contextualName("generar boletas")
        .lowCardinalityKeyValue("grado", String.valueOf(trabajo.grado()))
        .highCardinalityKeyValue("grupo", publicacion.getNombreGrupo())
        .highCardinalityKeyValue("periodo", String.valueOf(trabajo.periodo()))
        .observe(() -> {
            log.info("Generando las boletas de {} (periodo {})", publicacion.getNombreGrupo(), trabajo.periodo());
            byte[] pdf = boletas.deGrupo(trabajo.grado(), trabajo.grupo());
            return carpeta.guardar(trabajo.grado(), trabajo.grupo(), trabajo.periodo(), pdf);
        });
// Fuera de la observación: al terminar se mandan los avisos (después del commit, en este mismo hilo), y un
// servicio de push lento haría parecer lenta la generación. Siguen en la traza, dentro del span del consumidor
publicaciones.terminar(publicacion.getId(), archivo);
```

Una **observación** (`Observation`) es la forma moderna de instrumentar en Spring: se escribe una vez y Micrometer la convierte en un `Timer` **y** en un span de la traza. La diferencia entre las dos clases de etiquetas es importante:

- **Baja cardinalidad** (`grado`: 6 valores posibles) va en la métrica. Cada combinación de etiquetas es una serie aparte en Prometheus.
- **Alta cardinalidad** (`grupo`, `periodo`, un id, un correo) solo va en la traza. Si estuvieran en la métrica, cada valor nuevo crearía otra serie, y con ids o correos serían miles: es la forma más común de tumbar un Prometheus.

### Un contador con etiquetas

```java title="src/main/java/com/tunombre/escuela/avisos/AvisoServicio.java" en="escuela@l36" fragmento
private void contar(String canal, String resultado, int cuantos) {
    metricas.counter("escuela.avisos", "canal", canal, "resultado", resultado).increment(cuantos);
}
```

`AvisoServicio` lo llama con el resultado de cada envío por Web Push (`aceptado`, `vencida`, `rechazado`, `circuito_abierto`, `no_disponible`, `error`) en un `finally`, para que ningún camino se quede sin contar.

### Gauges: el estado del buzón y de la cola

```java title="src/main/java/com/tunombre/escuela/observabilidad/MetricasEscuela.java" en="escuela@l36"
package com.tunombre.escuela.observabilidad;

import com.tunombre.escuela.mensajeria.MensajeriaConfig;
import com.tunombre.escuela.mensajeria.RelojDelBuzon;
import com.tunombre.escuela.repositorio.MensajeSalienteRepositorio;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.binder.MeterBinder;
import io.micrometer.observation.ObservationPredicate;
import org.springframework.amqp.core.AmqpAdmin;
import org.springframework.amqp.core.QueueInformation;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.support.ScheduledTaskObservationContext;

/**
 * Las métricas que miden un ESTADO (cuántos esperan ahora), no eventos: un Gauge no se incrementa, se consulta cada
 * vez que alguien lee las métricas. Un MeterBinder las registra cuando el registro de métricas ya existe.
 */
@Configuration
public class MetricasEscuela {

    /** Cuántos mensajes esperan en el buzón de salida. Si crece y no baja, el broker no está recibiendo. */
    @Bean
    MeterBinder metricaDelBuzon(MensajeSalienteRepositorio mensajes) {
        return registro -> Gauge.builder("escuela.buzon.pendientes", mensajes, MensajeSalienteRepositorio::countByEnviadoIsNull)
                .description("Mensajes del buzón de salida que RabbitMQ todavía no confirma")
                .register(registro);
    }

    /** Cuántos trabajos de boletas esperan en la cola. Si crece, los consumidores no se dan abasto. */
    @Bean
    MeterBinder metricaDeLaCola(AmqpAdmin rabbit) {
        return registro -> Gauge.builder("escuela.cola.mensajes", rabbit, MetricasEscuela::enLaCola)
                .tag("cola", MensajeriaConfig.COLA_BOLETAS)
                .description("Mensajes esperando en la cola de boletas")
                .register(registro);
    }

    /**
     * Spring observa cada @Scheduled: con el reloj del buzón, una traza nueva cada segundo, aunque no haya nada que
     * publicar. Se descarta esa observación (ni métrica ni span); los envíos de verdad siguen con su span «buzon
     * publicar», dentro de la traza de la petición que los anotó.
     */
    @Bean
    ObservationPredicate sinElRelojDelBuzon() {
        return (nombre, contexto) -> !(contexto instanceof ScheduledTaskObservationContext tarea
                && tarea.getTargetClass() == RelojDelBuzon.class);
    }

    /** NaN (sin dato) si el broker no contesta: mejor un hueco en la gráfica que un 0 que parece «todo bien». */
    private static double enLaCola(AmqpAdmin rabbit) {
        try {
            QueueInformation cola = rabbit.getQueueInfo(MensajeriaConfig.COLA_BOLETAS);
            return cola == null ? Double.NaN : cola.getMessageCount();
        } catch (RuntimeException e) {
            return Double.NaN;
        }
    }
}
```

- Un **`MeterBinder`** registra medidores cuando el registro de métricas ya está listo; Spring Boot llama a todos los que encuentre.
- `escuela.buzon.pendientes` es la alarma natural del patrón outbox de la lección anterior: si crece y no baja, el broker no está recibiendo.
- El gauge de la cola devuelve `NaN` (sin dato) si RabbitMQ no contesta: un `0` diría «la cola está vacía», que es mentira.
- El `ObservationPredicate` descarta la observación del reloj del buzón, que si no crearía una traza vacía cada segundo.

## Trazas: seguir una publicación de punta a punta

Una **traza** es el recorrido completo de una operación; cada paso es un **span**, con su inicio, su duración y su **padre**. Spring crea los spans de las peticiones HTTP, de Spring Security, de las tareas programadas y, con `observation-enabled`, de RabbitMQ: quien publica copia la traza en la cabecera **`traceparent`** del mensaje (estándar W3C) y el consumidor la continúa.

Pero en la escuela, entre la petición y RabbitMQ hay una **tabla**: el buzón de salida. La petición solo anota el mensaje; un segundo después, el reloj del buzón lo publica en otro hilo, que no sabe nada de la petición. Sin hacer nada, la traza se corta ahí. La solución es la misma que usa RabbitMQ: guardar la cabecera junto con el mensaje.

```sql title="src/main/resources/db/migration/V10__traza_de_mensajes_salientes.sql" en="escuela@l36"
-- La traza de la petición que anotó el mensaje (cabecera W3C traceparent: 00-<traza>-<span>-<banderas>, 55 caracteres).
-- El publicador corre después y en otro hilo: con esto, el consumidor continúa la MISMA traza que la petición
ALTER TABLE mensajes_salientes ADD COLUMN traza VARCHAR(100);
```

```java title="src/main/java/com/tunombre/escuela/observabilidad/Trazas.java" en="escuela@l36"
package com.tunombre.escuela.observabilidad;

import io.micrometer.tracing.Span;
import io.micrometer.tracing.TraceContext;
import io.micrometer.tracing.Tracer;
import io.micrometer.tracing.propagation.Propagator;
import java.util.HashMap;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Guardar la traza actual como texto y retomarla después, en otro hilo o en otro momento. Es lo que hacen solos
 * RabbitTemplate y @RabbitListener con las cabeceras del mensaje; el buzón de salida lo necesita a mano porque entre
 * la petición y el envío el mensaje pasa por una tabla.
 */
@Component
public class Trazas {

    /** La cabecera del estándar W3C Trace Context: 00-<id de la traza>-<id del span>-<banderas>. */
    private static final String CABECERA = "traceparent";

    private final Tracer tracer;
    private final Propagator propagador;

    public Trazas(Tracer tracer, Propagator propagador) {
        this.tracer = tracer;
        this.propagador = propagador;
    }

    /** La traza en curso como cabecera traceparent, o null si no hay ninguna (una tarea programada sin traza, por ejemplo). */
    public String actual() {
        TraceContext contexto = tracer.currentTraceContext().context();
        if (contexto == null) {
            return null;
        }
        Map<String, String> cabeceras = new HashMap<>();
        propagador.inject(contexto, cabeceras, Map::put);
        return cabeceras.get(CABECERA);
    }

    /** Corre la tarea en un span nuevo, hijo de la traza guardada (o en una traza nueva si no se guardó ninguna). */
    public void continuar(String traceparent, String nombre, Runnable tarea) {
        Map<String, String> cabeceras = traceparent == null ? Map.of() : Map.of(CABECERA, traceparent);
        Span span = propagador.extract(cabeceras, Map::get).name(nombre).start();
        try (Tracer.SpanInScope enCurso = tracer.withSpan(span)) {
            tarea.run();
        } catch (RuntimeException e) {
            span.error(e);
            throw e;
        } finally {
            span.end();
        }
    }
}
```

- `Propagator` es lo que convierte un contexto de traza en cabeceras y de vuelta. Aquí se usa con un `Map` en lugar de un mensaje.
- `Tracer.SpanInScope` hace que el span sea el actual en este hilo hasta que se cierra el `try`: todo lo que se cree adentro (el span de RabbitMQ, los registros) queda como su hijo.

El buzón guarda la traza al anotar, y el publicador la retoma al enviar:

```java title="src/main/java/com/tunombre/escuela/mensajeria/BuzonDeSalida.java" en="escuela@l36" fragmento
// Junto con el mensaje se guarda la traza de la petición que lo provoca: el publicador la retoma al enviarlo
mensajes.save(new MensajeSaliente(exchange, clave, json.writeValueAsString(mensaje), Instant.now(reloj),
        trazas.actual()));
```

```java title="src/main/java/com/tunombre/escuela/mensajeria/PublicadorDelBuzon.java" en="escuela@l36" fragmento
// Dentro de la traza de la petición que anotó el mensaje: RabbitTemplate la copia en las cabeceras del mensaje
// (traceparent) y el consumidor la continúa. Sin esto, cada vuelta del reloj empezaría una traza nueva
trazas.continuar(pendiente.getTraza(), "buzon publicar", () -> rabbit.invoke(operaciones -> {
    operaciones.send(pendiente.getExchange(), pendiente.getClave(), mensaje);
    operaciones.waitForConfirmsOrDie(5_000);
    return null;
}));
```

### Ver las trazas sin servidor de trazas

En producción, los spans se mandan por **OTLP** (el protocolo de OpenTelemetry) a un servidor que los guarda y los dibuja: Jaeger, Grafana Tempo, Zipkin o un servicio en la nube. Basta con la variable de entorno `MANAGEMENT_OPENTELEMETRY_TRACING_EXPORT_OTLP_ENDPOINT`. Para verlos en desarrollo sin instalar nada, un `SpanReporter` los escribe en el log:

```java title="src/main/java/com/tunombre/escuela/observabilidad/TrazasEnElLog.java" en="escuela@l36"
package com.tunombre.escuela.observabilidad;

import io.micrometer.tracing.exporter.FinishedSpan;
import io.micrometer.tracing.exporter.SpanReporter;
import java.time.Duration;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.stereotype.Component;

/**
 * Escribe en el log cada span que termina. En producción los spans se mandan a un servidor de trazas (Jaeger, Tempo,
 * un collector de OpenTelemetry…) con OTLP; para ver una traza en desarrollo sin instalar nada, basta con esto.
 * Solo con escuela.trazas.en-el-log=true (el perfil dev).
 */
@Component
@ConditionalOnBooleanProperty("escuela.trazas.en-el-log")
public class TrazasEnElLog implements SpanReporter {

    private static final Logger log = LoggerFactory.getLogger(TrazasEnElLog.class);

    @Override
    public void report(FinishedSpan span) {
        long ms = Duration.between(span.getStartTimestamp(), span.getEndTimestamp()).toMillis();
        log.info("traza {} span {} padre={} {} «{}» {} ms{}", span.getTraceId(), span.getSpanId(),
                span.getParentId() == null ? "ninguno" : span.getParentId(),
                span.getKind() == null ? "INTERNAL" : span.getKind(), span.getName(), ms,
                span.getError() == null ? "" : " ERROR " + span.getError().getMessage());
    }

    @Override
    public void close() {
    }
}
```

```properties title="src/main/resources/application-dev.properties" en="escuela@l36"
# Perfil "dev": se activa con --spring.profiles.active=dev
logging.level.com.tunombre.escuela=DEBUG

# En desarrollo, el primer administrador tiene una contraseña conocida
escuela.admin.contrasena=admin123

# En desarrollo, además de las migraciones, carga los datos de ejemplo
spring.flyway.locations=classpath:db/migration,classpath:db/datos

# Sin servidor de correo de prueba, la salud saldría DOWN: en desarrollo no se revisa
management.health.mail.enabled=false

# Ver las trazas en el log, sin servidor de trazas; y mandar los spans cada segundo (por omisión, cada 5)
escuela.trazas.en-el-log=true
management.opentelemetry.tracing.export.schedule-delay=1s
```

## Registros estructurados

Un registro de texto es cómodo para leer en la terminal e incómodo para buscar: «todas las líneas de la traza X» o «los errores del consumidor de las 10:00» exigen expresiones regulares frágiles. Spring Boot escribe los registros en **JSON** con una propiedad, en tres formatos conocidos: `ecs` (Elastic), `gelf` (Graylog) y `logstash`. Lo práctico es dejar la consola en texto, para las personas, y el archivo en JSON, para las herramientas:

```properties
logging.file.name=escuela.log
logging.structured.format.file=ecs
```

Cada línea lleva el `traceId` y el `spanId` en curso (Micrometer Tracing los pone en el MDC, y Spring Boot copia el MDC al JSON).

## Pruébalo

La aplicación en modo `dev`, con el archivo de registros en JSON. Se publican las boletas del periodo 1 y se sigue la traza con `jq`:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} en %{time_total} s\n" -d "_csrf=$(./csrf.sh)&periodo=1" http://localhost:8080/publicaciones; sleep 4
302 en 0.064596 s
$ TRAZA=$(jq -r 'select(.message | contains("pidió las boletas")) | .traceId' build/escuela.log); echo $TRAZA
0f45867166d81129887cb1ea03b01f0d
$ jq -r --arg t "$TRAZA" 'select(.traceId == $t) | "\(.process.thread.name)  \(.message)"' build/escuela.log
tomcat-handler-7  direccion@escuela.local pidió las boletas del periodo 1: 5 grupos al buzón
rabbit-simple-0  Generando las boletas de 1° A (periodo 1)
rabbit-simple-1  Generando las boletas de 1° B (periodo 1)
rabbit-simple-0  Generando las boletas de 2° B (periodo 1)
rabbit-simple-1  Generando las boletas de 2° A (periodo 1)
rabbit-simple-0  Generando las boletas de 3° A (periodo 1)
$ jq -r --arg t "$TRAZA" 'select(.message | startswith("traza " + $t)) | .message | sub("^traza [0-9a-f]+ "; "")' build/escuela.log | grep -vE "security|secured|authorize"
span 3e67614db3dff2c6 padre=0000000000000000 SERVER «http post /publicaciones» 63 ms
span 706de0b2a905321b padre=5bd5c69832237a2f PRODUCER «escuela/boletas.generar send» 4 ms
span 5bd5c69832237a2f padre=e9cca45bb75c717b INTERNAL «buzon publicar» 14 ms
span a62d0429b9579c99 padre=751a1be5ebc571bb PRODUCER «escuela/boletas.generar send» 0 ms
span 751a1be5ebc571bb padre=e9cca45bb75c717b INTERNAL «buzon publicar» 1 ms
span cf156b9a344c4a62 padre=0d6ecddaaab9071c PRODUCER «escuela/boletas.generar send» 0 ms
span 0d6ecddaaab9071c padre=e9cca45bb75c717b INTERNAL «buzon publicar» 1 ms
span 1636fd25550862a7 padre=5ca2b898e0ee2faa PRODUCER «escuela/boletas.generar send» 0 ms
span 5ca2b898e0ee2faa padre=e9cca45bb75c717b INTERNAL «buzon publicar» 1 ms
span d4ffeed7f29272a8 padre=7627c9a862aba5c8 PRODUCER «escuela/boletas.generar send» 0 ms
span 7627c9a862aba5c8 padre=e9cca45bb75c717b INTERNAL «buzon publicar» 1 ms
span 8e592c38b1111bb7 padre=82073d7098a140d1 INTERNAL «generar boletas» 101 ms
span 4bc3d46c5f5af30e padre=3bd883b2cc4f64ac INTERNAL «generar boletas» 104 ms
span 82073d7098a140d1 padre=a62d0429b9579c99 CONSUMER «boletas.generar receive» 159 ms
span 3bd883b2cc4f64ac padre=706de0b2a905321b CONSUMER «boletas.generar receive» 161 ms
span c13cfc74f60ee34d padre=3c9f33ff7ccb0065 INTERNAL «generar boletas» 7 ms
span ee9cb4cbfa194182 padre=5d875f8aa06f20d0 INTERNAL «generar boletas» 8 ms
span 3c9f33ff7ccb0065 padre=1636fd25550862a7 CONSUMER «boletas.generar receive» 20 ms
span 5d875f8aa06f20d0 padre=cf156b9a344c4a62 CONSUMER «boletas.generar receive» 25 ms
span 31feb0e5ea5b2a3c padre=dd125ab6fff78f38 INTERNAL «generar boletas» 6 ms
span dd125ab6fff78f38 padre=d4ffeed7f29272a8 CONSUMER «boletas.generar receive» 19 ms
$ jq -c 'select(.message | contains("Generando"))' build/escuela.log | head -1 | jq .
{
  "@timestamp": "2026-12-14T16:55:49.555180Z",
  "log": {
    "level": "INFO",
    "logger": "com.tunombre.escuela.mensajeria.GeneradorDeBoletas"
  },
  "process": {
    "pid": 9682,
    "thread": {
      "name": "rabbit-simple-0"
    }
  },
  "service": {
    "name": "escuela"
  },
  "message": "Generando las boletas de 1° A (periodo 1)",
  "traceId": "0f45867166d81129887cb1ea03b01f0d",
  "spanId": "4bc3d46c5f5af30e",
  "ecs": {
    "version": "8.11"
  }
}
$ curl -s -b galletas.txt http://localhost:8080/actuator/prometheus | grep -E '^escuela_|^spring_rabbit_listener' | grep -v _bucket
escuela_boletas_generar_seconds_count{application="escuela",error="none",grado="1"} 2
escuela_boletas_generar_seconds_sum{application="escuela",error="none",grado="1"} 0.205822959
escuela_boletas_generar_seconds_count{application="escuela",error="none",grado="2"} 2
escuela_boletas_generar_seconds_sum{application="escuela",error="none",grado="2"} 0.015623333
escuela_boletas_generar_seconds_count{application="escuela",error="none",grado="3"} 1
escuela_boletas_generar_seconds_sum{application="escuela",error="none",grado="3"} 0.006796625
escuela_boletas_generar_seconds_max{application="escuela",error="none",grado="1"} 0.104816834
escuela_boletas_generar_seconds_max{application="escuela",error="none",grado="2"} 0.008065083
escuela_boletas_generar_seconds_max{application="escuela",error="none",grado="3"} 0.006796625
escuela_buzon_pendientes{application="escuela"} 0.0
escuela_cola_mensajes{application="escuela",cola="boletas.generar"} 0.0
spring_rabbit_listener_seconds_count{application="escuela",error="none",messaging_destination_name="boletas.generar",spring_rabbit_listener_id="boletas"} 5
spring_rabbit_listener_seconds_sum{application="escuela",error="none",messaging_destination_name="boletas.generar",spring_rabbit_listener_id="boletas"} 0.387655667
spring_rabbit_listener_seconds_max{application="escuela",error="none",messaging_destination_name="boletas.generar",spring_rabbit_listener_id="boletas"} 0.16194025
$ curl -s -b galletas.txt http://localhost:8080/actuator/prometheus | grep 'escuela_boletas_generar_seconds_bucket{application="escuela",error="none",grado="1"' | head -6
escuela_boletas_generar_seconds_bucket{application="escuela",error="none",grado="1",le="0.001"} 0
escuela_boletas_generar_seconds_bucket{application="escuela",error="none",grado="1",le="0.001048576"} 0
escuela_boletas_generar_seconds_bucket{application="escuela",error="none",grado="1",le="0.001398101"} 0
escuela_boletas_generar_seconds_bucket{application="escuela",error="none",grado="1",le="0.001747626"} 0
escuela_boletas_generar_seconds_bucket{application="escuela",error="none",grado="1",le="0.002097151"} 0
escuela_boletas_generar_seconds_bucket{application="escuela",error="none",grado="1",le="0.002446676"} 0
$ rm -r boletas build/escuela.log
```

Qué se ve:

- **Un solo id de traza** desde la petición (`tomcat-handler`, el hilo de Tomcat) hasta los dos consumidores (`rabbit-simple-0` y `-1`), aunque el mensaje pasó por una tabla de PostgreSQL y por RabbitMQ.
- **Los spans de esa traza**, en el orden en que terminaron, sin los de Spring Security (son muchos). Se reconstruye el árbol siguiendo los padres: la petición `http post /publicaciones` no tiene padre (`0000…`); los cinco `buzon publicar`, uno por grupo, cuelgan de un span de Spring Security que se ocultó (la petición ya había pasado por sus filtros); dentro de cada uno, el `send` de RabbitMQ; el `receive` del consumidor es hijo del `send`, y dentro de él está `generar boletas`. Los tiempos dicen dónde se fue el tiempo: la petición tardó unos milisegundos y cada grupo, decenas.
- **El registro en JSON**: el mismo mensaje de siempre, más `traceId`, `spanId`, el hilo y el servicio, listo para buscarse por campo.
- **Las métricas**: el `Timer` de las boletas por grado (`_count` cuántas, `_sum` el tiempo total, `_max` la más lenta), el contador del consumidor de RabbitMQ que Spring midió solo, el buzón y la cola en `0`. El contador de avisos no aparece: sin navegadores suscritos no se mandó ninguno, y un contador no existe hasta que se usa por primera vez.
- **Los *buckets* del histograma**: cuántas generaciones tardaron hasta 1 ms, hasta 1.1 ms… Con ellos, Prometheus calcula percentiles de **todas** las instancias juntas; un percentil calculado en cada instancia no se puede promediar.

### Cómo se usaría con Prometheus y Grafana

En este curso no se instalaron Prometheus, Grafana ni un servidor de trazas (sin Docker, y Homebrew no trae Jaeger), así que lo siguiente **no se probó aquí**; es cómo se conectan las piezas. Prometheus lee `/actuator/prometheus` cada 15 segundos. Como el actuator pide la sesión de la dirección, en producción se suele abrir en otro puerto solo visible dentro de la red (`management.server.port=9090`) o se le da a Prometheus un usuario propio. Con los datos guardados, se pregunta en **PromQL**:

```texto
# Boletas generadas por minuto, de todas las instancias
sum(rate(escuela_boletas_generar_seconds_count[5m])) * 60

# El 95 % de las generaciones tarda menos que esto
histogram_quantile(0.95, sum by (le) (rate(escuela_boletas_generar_seconds_bucket[5m])))

# Alerta: el buzón lleva 5 minutos sin vaciarse
escuela_buzon_pendientes > 0   (con «for: 5m» en la regla de alerta)
```

## Las pruebas

En las pruebas, Spring Boot no exporta spans; `@AutoConfigureTracing` los enciende, y un `SpanReporter` de prueba los guarda en una lista. La prueba hace de petición con un span propio, publica, y comprueba que los spans del consumidor son de **esa** traza:

```java title="src/test/java/com/tunombre/escuela/observabilidad/ObservabilidadTest.java" en="escuela@l36" fragmento
/** Con RabbitMQ de verdad: la traza de quien pide las boletas llega, a través del buzón y de la cola, al consumidor. */
@SpringBootTest
@ActiveProfiles("test")
// En las pruebas, Spring Boot no exporta spans: así se encienden (y llegan al SpanReporter de abajo)
@AutoConfigureTracing
@EnabledIf("com.tunombre.escuela.mensajeria.MensajeriaTest#rabbitDisponible")
// El consumidor se enciende a mano dentro de la prueba: al terminar, el contexto se cierra con él
@DirtiesContext
class ObservabilidadTest {

    /** Guarda cada span que termina, en lugar de mandarlo a un servidor de trazas. */
    @TestConfiguration
    static class SpansDePrueba {
        static final List<FinishedSpan> terminados = new CopyOnWriteArrayList<>();

        @Bean
        SpanReporter guardarSpans() {
            return terminados::add;
        }
    }
```

```java title="src/test/java/com/tunombre/escuela/observabilidad/ObservabilidadTest.java" en="escuela@l36" fragmento
void laTrazaDeLaPeticionLlegaHastaQuienGeneraLasBoletas() throws InterruptedException {
    // Primero se limpia y DESPUÉS se enciende el consumidor: si arrancara con el contexto, atendería los mensajes
    // que otras pruebas dejaron en la cola, y esos podrían terminar las publicaciones que esta prueba espera
    admin.purgeQueue(MensajeriaConfig.COLA_BOLETAS, false);
    buzon.deleteAll();
    // Sin navegadores suscritos (otras pruebas dejan algunos que apuntan a servicios que ya no existen): los
    // avisos de «boletas listas» terminarían en reintentos y la prueba esperaría a que se agoten
    suscripciones.deleteAll();
    consumidores.getListenerContainer("boletas").start();
    double antes = generadas();
    Instant inicio = Instant.now();

    // Como si fuera la petición HTTP: un span en curso mientras se publica
    Span peticion = tracer.nextSpan().name("peticion de prueba").start();
    int grupos;
    try (Tracer.SpanInScope enCurso = tracer.withSpan(peticion)) {
        grupos = servicio.publicar(2);
    } finally {
        peticion.end();
    }
    String traza = peticion.context().traceId();

    // El buzón guardó la traza junto con cada mensaje (cabecera traceparent: 00-<traza>-<span>-01)
    assertThat(buzon.findAll()).hasSize(grupos)
            .allSatisfy(m -> assertThat(m.getTraza()).startsWith("00-" + traza + "-"));

    // Lo que hace el reloj del buzón cada segundo (aquí apagado: escuela.buzon.automatico=false en las pruebas)
    publicador.publicarPendientes();

    // Se espera a que los consumidores terminen y a que sus spans se exporten (o 15 segundos)
    Instant limite = Instant.now().plus(Duration.ofSeconds(15));
    while (Instant.now().isBefore(limite) && generar(traza).size() < grupos) {
        Thread.sleep(200);
    }
    List<Publicacion> delPeriodo = publicaciones.findAll().stream()
            .filter(p -> p.getPeriodo() == 2 && !p.getSolicitada().isBefore(inicio)).toList();
    assertThat(delPeriodo).hasSize(grupos).allSatisfy(p -> assertThat(p.getEstado()).isEqualTo(EstadoPublicacion.LISTA));

    // Un span «generar boletas» por grupo, todos en la traza de la petición, cada uno hijo de un «receive»
    assertThat(generar(traza)).hasSize(grupos);
    assertThat(SpansDePrueba.terminados).filteredOn(s -> s.getTraceId().equals(traza))
            .extracting(FinishedSpan::getName)
            .contains("buzon publicar", "escuela/boletas.generar send", "boletas.generar receive");
    // Y la misma observación contó cada grupo en la métrica
    assertThat(generadas() - antes).isEqualTo(grupos);
}
```

```consola
$ ./gradlew test --tests '*ObservabilidadTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
ObservabilidadTest > laTrazaDeLaPeticionLlegaHastaQuienGeneraLasBoletas() PASSED
BUILD SUCCESSFUL in 12s
```

> [!consejo] Lo que la prueba encontró
> La primera versión medía, dentro de la misma observación, la generación **y** el cambio a «Lista». Al terminar, ese cambio manda los avisos en el mismo hilo, y unas suscripciones que otra prueba dejó, apuntando a un servicio que ya no existía, alargaban el span hasta que se agotaban los reintentos. Con ella se veían dos problemas: la métrica de boletas habría medido también el tiempo de los servicios de push, y la prueba fallaba solo a veces. La observación ahora termina al guardar el PDF, y la prueba empieza sin suscripciones.

> [!resumen] En resumen
>
> Las **métricas** dicen cuánto y qué tan seguido (`Counter`, `Timer`, `Gauge`, con etiquetas de **baja cardinalidad**); las **trazas** siguen una operación por todos sus pasos (spans con padre), y los **registros** cuentan el detalle, unidos por el `traceId`. Una `Observation` de Micrometer es a la vez métrica y span. Spring Boot mide solo lo HTTP, la JVM, la base y, con `observation-enabled`, RabbitMQ, que lleva la traza en la cabecera `traceparent`; donde hay un salto que nadie instrumenta (el buzón de salida), la cabecera se guarda y se retoma a mano. `/actuator/prometheus` publica las métricas, OTLP manda los spans y `logging.structured.format.file` escribe el log en JSON.

> [!ejercicio] Retos
>
> 1. Agrega un filtro que devuelva el id de la traza en una cabecera `X-Trace-Id` de cada respuesta. Si alguien reporta un error, con ese id encuentras su petición en el log.
> 2. Mide con un `Timer` cuánto tarda en salir cada mensaje del buzón: desde `creado` hasta que RabbitMQ lo confirma. ¿Qué etiqueta le pondrías y cuál no?
> 3. Cambia la observación de `GeneradorDeBoletas` por `@Observed(name = "escuela.boletas.generar")`. ¿Qué necesitas agregar para que funcione (pista: `management.observations.annotations.enabled` y AspectJ)? ¿Qué pierdes frente a la versión con código?
> 4. Agrega al contador de avisos de FCM las mismas etiquetas de resultado que tiene Web Push (`aceptado`, `vencida`, `rechazado`), usando la respuesta de `sendEach`.

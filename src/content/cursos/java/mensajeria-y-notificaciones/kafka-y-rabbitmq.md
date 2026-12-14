---
titulo: "Kafka y RabbitMQ: colas de trabajo y registros de eventos"
resumen: "Lo que hace distinto a Kafka: no es una cola que se vacía, sino un registro de eventos que se guarda y que cada grupo lee a su ritmo. La bitácora de la escuela como tema de Kafka (instalado con Homebrew, sin ZooKeeper), particiones y claves, dos grupos de consumidores (alertas de seguridad y un resumen que se reconstruye releyendo el tema), volver a leer desde el principio, mensajes veneno, qué pasa si Kafka no está, y cuándo conviene cada uno."
minutos: 50
orden: 9
---

En este módulo, RabbitMQ repartió **trabajo**: cada mensaje («genera las boletas de 3° B») lo atiende **un** consumidor, y en cuanto lo confirma, desaparece de la cola. Es lo correcto para un trabajo: hacerlo dos veces sería un error, y una vez hecho no hay nada más que guardar.

Hay otro tipo de mensaje: el que avisa que **algo pasó**. «Alguien falló al iniciar sesión», «se capturó una calificación». Eso no es un trabajo para uno, es un hecho que pueden querer conocer muchos: hoy, un detector de ataques; mañana, un tablero de actividad; el mes que viene, un programa que todavía no existe y que querrá leer **también lo que ya pasó**. Para eso está **Apache Kafka**: no una cola, sino un **registro de eventos** donde los mensajes se guardan por días o meses, y cada lector lleva su propia cuenta de hasta dónde leyó.

En esta lección, la [bitácora](/cursos/java/proyecto-escuela/bitacora.html) de la escuela, la que ya se ve [en vivo](/cursos/java/escuela-a-fondo/tiempo-real-con-sse.html), se vuelve un tema de Kafka con dos lectores.

## Las piezas de Kafka

| Pieza | Qué es | En RabbitMQ se parece a |
| --- | --- | --- |
| **Tema** (*topic*) | Un registro con nombre (`escuela.bitacora`) al que solo se agregan mensajes al final | Un exchange con sus colas |
| **Partición** | Cada tema se divide en partes; cada una es una lista ordenada. Se leen en paralelo | Varias colas |
| ***Offset*** | La posición de un mensaje dentro de su partición: 0, 1, 2… | No existe: un mensaje leído se borra |
| **Clave** | Va con cada mensaje. Misma clave, misma partición, y por lo tanto **mismo orden** | La *routing key*, más o menos |
| **Grupo de consumidores** | Los lectores que se reparten un tema. Kafka guarda, por grupo, el último *offset* leído de cada partición | Los consumidores de una misma cola |
| **Retención** | Cuánto tiempo guarda el tema sus mensajes, se hayan leído o no | No existe |

La regla que lo cambia todo: **leer no borra**. Dos grupos distintos reciben **todos** los mensajes, cada uno a su ritmo; dentro de un grupo, cada partición la lee **un solo** consumidor (por eso las particiones son el límite del paralelismo: con 3 particiones, a lo más 3 consumidores de un grupo trabajan a la vez).

## Instalar Kafka

Kafka está en Homebrew. Desde la versión 4, ya no necesita ZooKeeper (otro servidor que antes coordinaba a los *brokers*): usa su propio protocolo de consenso, **KRaft**.

> [!aviso] Antes de instalar
> Kafka es una aplicación de Java que, por omisión, reserva 1 GB de memoria. Cierra lo que no uses, y al arrancarlo dale menos memoria, como abajo.

```consola
$ brew install kafka
$ KAFKA_HEAP_OPTS="-Xmx512m -Xms512m" /opt/homebrew/opt/kafka/bin/kafka-server-start /opt/homebrew/etc/kafka/server.properties
```

Ese comando deja a Kafka corriendo en esa terminal (se detiene con Ctrl+C); `brew services start kafka` lo deja corriendo en segundo plano, con la memoria de siempre. La configuración que trae Homebrew ya es la de un solo *broker* que también es su propio controlador KRaft, escuchando en `localhost:9092`, con los datos en `/opt/homebrew/var/lib/kraft-combined-logs`. La versión que se usó aquí:

```consola
$ /opt/homebrew/opt/kafka/bin/kafka-topics --version 2>/dev/null
4.4.0
```

## Spring Boot y Kafka

```kotlin title="build.gradle.kts" en="escuela@l37" fragmento
// Kafka: la bitácora como un registro de eventos que varios lectores leen a su ritmo
implementation("org.springframework.boot:spring-boot-starter-kafka")
```

El *starter* trae **Spring for Apache Kafka** (`spring-kafka`) y el cliente oficial de Kafka. En las pruebas se agrega también `spring-boot-starter-kafka-test`.

```properties title="src/main/resources/application.properties" en="escuela@l37" fragmento
# Kafka: cada registro de la bitácora también va al tema escuela.bitacora, donde lo leen las alertas de seguridad y
# el resumen de actividad. La clave es texto; el valor, el registro en JSON (Jackson 3)
spring.kafka.bootstrap-servers=localhost:9092
spring.kafka.producer.value-serializer=org.springframework.kafka.support.serializer.JacksonJsonSerializer
# Sin encabezado con el nombre de la clase de Java: el JSON lo puede leer un programa en cualquier lenguaje
spring.kafka.producer.properties.spring.json.add.type.headers=false
# Si Kafka no está, mandar no espera el minuto que trae por omisión: la petición del usuario no debe colgarse
spring.kafka.producer.properties.max.block.ms=2000
# ErrorHandlingDeserializer envuelve al de JSON: un mensaje que no se puede leer (un veneno) no detiene al consumidor
spring.kafka.consumer.value-deserializer=org.springframework.kafka.support.serializer.ErrorHandlingDeserializer
spring.kafka.consumer.properties.spring.deserializer.value.delegate.class=org.springframework.kafka.support.serializer.JacksonJsonDeserializer
spring.kafka.consumer.properties.spring.json.value.default.type=com.tunombre.escuela.eventos.EventoDeBitacora
# Un grupo nuevo empieza a leer desde lo más viejo que guarda el tema (por omisión, solo lo que llegue después)
spring.kafka.consumer.auto-offset-reset=earliest
# Si Kafka no está, crear el tema al arrancar no debe tardar 30 s, ni cerrar el cliente que lo intentó otros 10
spring.kafka.admin.operation-timeout=5s
spring.kafka.admin.close-timeout=1s
escuela.bitacora.tema=escuela.bitacora
```

- Kafka no sabe nada de JSON: guarda bytes. El **serializador** convierte el objeto en bytes al mandar y el **deserializador** los vuelve objeto al leer. Con Spring Kafka 4, los de JSON con Jackson 3 son `JacksonJsonSerializer` y `JacksonJsonDeserializer` (los de nombre `JsonSerializer` son de Jackson 2 y están deprecados).
- Por omisión, el serializador agrega un encabezado con el nombre de la clase de Java. Sin él (`add.type.headers=false`), el mensaje es JSON y nada más; el consumidor dice qué clase esperar con `value.default.type`.
- **`auto-offset-reset=earliest`**: un grupo que nunca ha leído el tema empieza por lo más viejo. Con `latest` (lo que trae Kafka) solo vería lo que llegue después de conectarse.
- `ErrorHandlingDeserializer` y los tiempos límite se explican más abajo, con lo que pasa cuando algo sale mal.

## El evento y el tema

```java title="src/main/java/com/tunombre/escuela/eventos/EventoDeBitacora.java" en="escuela@l37"
package com.tunombre.escuela.eventos;

import com.tunombre.escuela.bitacora.Accion;
import com.tunombre.escuela.modelo.RegistroBitacora;
import java.time.Instant;

/**
 * Lo que viaja por Kafka: un registro de la bitácora ya guardado. Es un record y no la entidad: el tema lo leen
 * otros programas, y lo que se publica es un contrato que no debe cambiar cada vez que cambia la tabla.
 */
public record EventoDeBitacora(Long id, Instant fecha, String usuario, Accion accion, String detalle, String ip) {

    public static EventoDeBitacora de(RegistroBitacora registro) {
        return new EventoDeBitacora(registro.getId(), registro.getFecha(), registro.getUsuario(),
                registro.getAccion(), registro.getDetalle(), registro.getIp());
    }

    /**
     * La clave del mensaje. Kafka manda los mensajes con la misma clave a la misma partición, y dentro de una
     * partición el orden se respeta: todo lo que hizo una persona se lee en el orden en que pasó.
     */
    public String clave() {
        return usuario == null ? "anonimo" : usuario;
    }
}
```

Lo que se publica es un **record**, no la entidad de JPA. Un tema de Kafka lo pueden leer otros programas, de otros equipos o en otros lenguajes: el formato del mensaje es un **contrato**, y no debe cambiar cada vez que alguien agrega una columna a la tabla.

La **clave** es el correo de quien hizo la acción. Kafka manda todos los mensajes de una clave a la misma partición, y una partición se lee en orden: todo lo que hizo una persona llega en el orden en que pasó. Lo que no tiene usuario (los inicios de sesión fallidos) lleva la clave `anonimo`, así que también llega en orden. Entre claves distintas no hay orden garantizado, y no hace falta.

```java title="src/main/java/com/tunombre/escuela/eventos/KafkaConfig.java" en="escuela@l37"
package com.tunombre.escuela.eventos;

import java.time.Duration;
import org.apache.kafka.clients.admin.NewTopic;
import org.apache.kafka.common.config.TopicConfig;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.config.TopicBuilder;

/** El tema de la bitácora. Al arrancar, KafkaAdmin lo crea si no existe (con un NewTopic, como un exchange de RabbitMQ). */
@Configuration
public class KafkaConfig {

    @Bean
    NewTopic temaDeBitacora(@Value("${escuela.bitacora.tema}") String tema) {
        return TopicBuilder.name(tema)
                // Tres partes que se pueden leer en paralelo (hasta tres consumidores por grupo)
                .partitions(3)
                // Copias en otros brokers: aquí hay uno solo. En producción, 3
                .replicas(1)
                // Kafka no borra un mensaje al leerlo: lo guarda el tiempo que diga el tema. Aquí, 30 días
                .config(TopicConfig.RETENTION_MS_CONFIG, String.valueOf(Duration.ofDays(30).toMillis()))
                .build();
    }
}
```

Como los exchanges y las colas de RabbitMQ, el tema se declara en código: al arrancar, `KafkaAdmin` (que Spring Boot crea solo) lo crea si no existe. Las 3 particiones permiten hasta 3 lectores en paralelo por grupo; la retención de 30 días dice cuánto se guarda. Una partición no se puede quitar después, así que se eligen pensando en el futuro.

## Publicar

```java title="src/main/java/com/tunombre/escuela/eventos/PublicadorDeBitacora.java" en="escuela@l37"
package com.tunombre.escuela.eventos;

import com.tunombre.escuela.bitacora.RegistroGuardado;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBooleanProperty;
import org.springframework.kafka.KafkaException;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Manda cada registro de la bitácora al tema de Kafka, después de que quedó guardado en PostgreSQL. No usa el buzón
 * de salida: la tabla bitacora es la fuente de verdad, y si Kafka no está, el registro no se pierde, solo no llega
 * a quienes leen el tema (se podría volver a mandar desde la tabla).
 */
@Component
@ConditionalOnBooleanProperty(name = "escuela.bitacora.kafka", matchIfMissing = true)
public class PublicadorDeBitacora {

    private static final Logger log = LoggerFactory.getLogger(PublicadorDeBitacora.class);

    private final KafkaTemplate<String, EventoDeBitacora> kafka;
    private final String tema;

    public PublicadorDeBitacora(KafkaTemplate<String, EventoDeBitacora> kafka,
                                @Value("${escuela.bitacora.tema}") String tema) {
        this.kafka = kafka;
        this.tema = tema;
    }

    @TransactionalEventListener
    public void alGuardar(RegistroGuardado guardado) {
        EventoDeBitacora evento = EventoDeBitacora.de(guardado.registro());
        try {
            // send no espera a que Kafka guarde el mensaje: devuelve un CompletableFuture que se completa cuando el
            // broker lo confirma (o lo rechaza)
            kafka.send(tema, evento.clave(), evento).whenComplete((resultado, error) -> {
                if (error != null) {
                    log.warn("La bitácora {} no llegó a Kafka: {}", evento.id(), error.getMessage());
                } else {
                    log.debug("Bitácora {} en la partición {}, offset {}", evento.id(),
                            resultado.getRecordMetadata().partition(), resultado.getRecordMetadata().offset());
                }
            });
        } catch (KafkaException e) {
            // Sin conexión, send falla aquí mismo, después de esperar max.block.ms a saber dónde está el tema
            log.warn("La bitácora {} no llegó a Kafka: {}", evento.id(), e.getMessage());
        }
    }
}
```

- Escucha `RegistroGuardado`, el mismo evento que usa la bitácora en vivo, y solo **después del commit**: lo que se deshizo no se publica.
- **`send` no espera** a que Kafka guarde el mensaje: devuelve un `CompletableFuture`. El productor junta mensajes y los manda en lotes; quien publica sigue con lo suyo.
- **No usa el buzón de salida** (*outbox*) de la lección 4, a propósito: aquí, la tabla `bitacora` ya es la fuente de verdad y Kafka es una copia para otros lectores. Si Kafka no está, el registro sigue en la base y no se pierde nada importante. Si lo que se publica fuera lo **único** que queda de un hecho, haría falta el buzón, como con las boletas.

## Dos lectores, dos grupos

```java title="src/main/java/com/tunombre/escuela/eventos/AlertasDeSeguridad.java" en="escuela@l37"
package com.tunombre.escuela.eventos;

import com.tunombre.escuela.bitacora.Accion;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * Un lector del tema: avisa si desde una misma IP fallan 5 inicios de sesión en menos de 10 minutos (alguien
 * probando contraseñas). Tiene su propio grupo de consumidores, así que lee TODOS los mensajes, aunque el resumen
 * de actividad también los lea: en Kafka, cada grupo lleva su propia cuenta de hasta dónde leyó.
 */
@Component
public class AlertasDeSeguridad {

    static final int INTENTOS = 5;
    static final Duration VENTANA = Duration.ofMinutes(10);

    private static final Logger log = LoggerFactory.getLogger(AlertasDeSeguridad.class);

    private final Map<String, Deque<Instant>> fallidosPorIp = new HashMap<>();
    private final List<String> alertas = new CopyOnWriteArrayList<>();

    @KafkaListener(topics = "${escuela.bitacora.tema}", groupId = "escuela-alertas")
    public void recibir(EventoDeBitacora evento) {
        revisar(evento);
    }

    /**
     * Cuenta con la hora del EVENTO, no con la de ahora: si el grupo vuelve a leer el tema desde el principio,
     * las mismas alertas salen igual. Los inicios fallidos no tienen usuario, así que todos llevan la clave
     * «anonimo», caen en la misma partición y llegan en orden.
     */
    synchronized void revisar(EventoDeBitacora evento) {
        if (evento.accion() != Accion.INICIO_FALLIDO) {
            return;
        }
        String ip = evento.ip() == null ? "desconocida" : evento.ip();
        Deque<Instant> intentos = fallidosPorIp.computeIfAbsent(ip, clave -> new ArrayDeque<>());
        intentos.addLast(evento.fecha());
        // Fuera de la ventana: lo de hace más de 10 minutos ya no cuenta
        while (intentos.getFirst().isBefore(evento.fecha().minus(VENTANA))) {
            intentos.removeFirst();
        }
        // Justo al llegar a 5: una alerta por racha, no una por cada intento de más
        if (intentos.size() == INTENTOS) {
            String alerta = "%d inicios fallidos desde %s en menos de %d minutos (el último: %s)".formatted(
                    INTENTOS, ip, VENTANA.toMinutes(), evento.fecha().truncatedTo(ChronoUnit.SECONDS));
            alertas.add(alerta);
            log.warn("ALERTA: {}", alerta);
        }
    }

    public List<String> alertas() {
        return List.copyOf(alertas);
    }
}
```

`@KafkaListener` es el `@RabbitListener` de Kafka: Spring crea un consumidor, lo une al grupo `escuela-alertas` y llama al método con cada mensaje, ya convertido en `EventoDeBitacora`. Al terminar cada lote, Spring le confirma a Kafka el *offset* que el grupo ya procesó (el *commit* de offsets), y Kafka lo guarda en un tema interno, `__consumer_offsets`.

La ventana de 10 minutos se mide con la **hora del evento**, no con la de ahora. Así, si el grupo vuelve a leer el tema mañana, las alertas salen igual que hoy: el resultado depende de los datos, no de cuándo se leen.

```java title="src/main/java/com/tunombre/escuela/eventos/ResumenDeActividad.java" en="escuela@l37"
package com.tunombre.escuela.eventos;

import com.tunombre.escuela.bitacora.Accion;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.LongAdder;
import java.util.stream.Collectors;
import org.apache.kafka.common.TopicPartition;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.listener.ConsumerSeekAware;
import org.springframework.stereotype.Component;

/**
 * Otro lector del tema: cuántas veces pasó cada acción. Guarda la cuenta solo en memoria y, al arrancar, la
 * reconstruye RELEYENDO el tema desde el principio. Es lo que Kafka permite y una cola no: los mensajes leídos
 * siguen ahí, y cualquiera puede volver a leerlos.
 */
@Component
public class ResumenDeActividad implements ConsumerSeekAware {

    private static final Logger log = LoggerFactory.getLogger(ResumenDeActividad.class);

    private final Map<Accion, LongAdder> porAccion = new ConcurrentHashMap<>();

    /**
     * Kafka le asigna las particiones a este consumidor: en lugar de seguir donde se quedó el grupo, vuelve al
     * principio de cada una. Con una sola instancia de la aplicación le tocan todas, así que empezar la cuenta de
     * cero es correcto (con varias, cada una contaría solo sus particiones).
     */
    @Override
    public void onPartitionsAssigned(Map<TopicPartition, Long> asignadas, ConsumerSeekCallback callback) {
        porAccion.clear();
        callback.seekToBeginning(asignadas.keySet());
        log.info("Releyendo la bitácora desde el principio ({} particiones)", asignadas.size());
    }

    @KafkaListener(topics = "${escuela.bitacora.tema}", groupId = "escuela-resumen")
    public void recibir(EventoDeBitacora evento) {
        porAccion.computeIfAbsent(evento.accion(), accion -> new LongAdder()).increment();
    }

    /** La cuenta, en el orden del enum. */
    public Map<Accion, Long> porAccion() {
        return porAccion.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .collect(Collectors.toMap(Map.Entry::getKey, e -> e.getValue().sum(), (a, b) -> a,
                        LinkedHashMap::new));
    }
}
```

El segundo lector, en **otro grupo** (`escuela-resumen`), recibe los mismos mensajes que el primero. Guarda su cuenta solo en memoria, y no le importa perderla: con **`ConsumerSeekAware`**, cada vez que Kafka le asigna sus particiones (al arrancar), regresa al *offset* más viejo con `seekToBeginning` y vuelve a contar todo. Su estado se **reconstruye** releyendo el tema. Esto, con una cola, es imposible: los mensajes leídos ya no existen.

Lo que calcularon los dos, en una ruta solo para la dirección:

```java title="src/main/java/com/tunombre/escuela/controlador/BitacoraControlador.java" en="escuela@l37" fragmento
/** Lo que calcularon los dos lectores del tema de Kafka, en JSON. */
@GetMapping("/resumen")
@ResponseBody
public Map<String, Object> resumen() {
    return Map.of("porAccion", resumen.porAccion(), "alertas", alertas.alertas());
}
```

## Pruébalo

Con Kafka y RabbitMQ en marcha, la aplicación en modo `dev`. Cinco contraseñas equivocadas, un inicio de sesión bueno, y lo que vieron los dos lectores:

```consola
$ for i in 1 2 3 4 5; do ./entrar.sh direccion@escuela.local equivocada; done
302 http://localhost:8080/login?error
302 http://localhost:8080/login?error
302 http://localhost:8080/login?error
302 http://localhost:8080/login?error
302 http://localhost:8080/login?error
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ sleep 2; curl -s -b galletas.txt http://localhost:8080/bitacora/resumen | jq .
{
  "porAccion": {
    "INICIO_SESION": 1,
    "INICIO_FALLIDO": 5
  },
  "alertas": [
    "5 inicios fallidos desde 0:0:0:0:0:0:0:1 en menos de 10 minutos (el último: 2026-12-14T18:19:38Z)"
  ]
}
$ K=/opt/homebrew/opt/kafka/bin
$ $K/kafka-topics --bootstrap-server localhost:9092 --describe --topic escuela.bitacora 2>/dev/null | cut -f2-4
TopicId: mLQE2ZybQFqEE3leXCk7nQ	PartitionCount: 3	ReplicationFactor: 1
Topic: escuela.bitacora	Partition: 0	Leader: 1
Topic: escuela.bitacora	Partition: 1	Leader: 1
Topic: escuela.bitacora	Partition: 2	Leader: 1
$ $K/kafka-console-consumer --bootstrap-server localhost:9092 --topic escuela.bitacora --from-beginning --formatter-property print.partition=true --formatter-property print.offset=true --formatter-property print.key=true --timeout-ms 10000 2>/dev/null | cut -c1-150
Partition:0	Offset:0	direccion@escuela.local	{"id":6,"fecha":"2026-12-14T18:19:39.026093Z","usuario":"direccion@escuela.local","accion":"INICIO_SESION
Partition:1	Offset:0	anonimo	{"id":1,"fecha":"2026-12-14T18:19:38.308628Z","usuario":null,"accion":"INICIO_FALLIDO","detalle":"Con el correo direccion
Partition:1	Offset:1	anonimo	{"id":2,"fecha":"2026-12-14T18:19:38.493533Z","usuario":null,"accion":"INICIO_FALLIDO","detalle":"Con el correo direccion
Partition:1	Offset:2	anonimo	{"id":3,"fecha":"2026-12-14T18:19:38.623871Z","usuario":null,"accion":"INICIO_FALLIDO","detalle":"Con el correo direccion
Partition:1	Offset:3	anonimo	{"id":4,"fecha":"2026-12-14T18:19:38.754758Z","usuario":null,"accion":"INICIO_FALLIDO","detalle":"Con el correo direccion
Partition:1	Offset:4	anonimo	{"id":5,"fecha":"2026-12-14T18:19:38.885013Z","usuario":null,"accion":"INICIO_FALLIDO","detalle":"Con el correo direccion
$ $K/kafka-consumer-groups --bootstrap-server localhost:9092 --describe --group escuela-alertas 2>/dev/null | awk 'NF {print $3, $4, $5, $6}' | column -t
PARTITION  CURRENT-OFFSET  LOG-END-OFFSET  LAG
0          1               1               0
1          5               5               0
2          -               0               -
```

- **La alerta** salió al quinto intento. La IP es `0:0:0:0:0:0:0:1`, que es `localhost` en IPv6 (así se conecta `curl`).
- **El tema** tiene 3 particiones en el *broker* 1 (el único).
- **El consumidor de consola** de Kafka lee el tema como un grupo más (con un nombre al azar), desde el principio: ahí están los seis mensajes en JSON, cada uno con su partición, su *offset* y su clave. Los de `anonimo` están juntos y en orden en una partición; el de `direccion@escuela.local`, en otra. Leerlos no le quitó nada a nadie.
- **El grupo `escuela-alertas`** va al día: en cada partición, el *offset* que ya procesó (`CURRENT-OFFSET`) es igual al final de la partición (`LOG-END-OFFSET`), así que el retraso (`LAG`) es 0. Ese número es la métrica más vigilada de Kafka: un `LAG` que crece es un lector que no se da abasto. La partición 2 está vacía (nadie usó una clave que caiga ahí), y el grupo nunca ha guardado una posición en ella: de ahí el `-`.

### Reiniciar la aplicación

¿Qué queda después de reiniciar? Otra vez la aplicación (la base y el tema quedan como estaban) y un inicio de sesión:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ sleep 2; curl -s -b galletas.txt http://localhost:8080/bitacora/resumen | jq .
{
  "porAccion": {
    "INICIO_SESION": 2,
    "INICIO_FALLIDO": 5
  },
  "alertas": []
}
```

Los dos lectores perdieron su memoria al reiniciar, y cada uno lo resolvió distinto:

- **El resumen** releyó el tema desde el principio: tiene los 5 fallidos y los **dos** inicios de sesión, el de antes y el nuevo.
- **Las alertas** siguieron donde su grupo se había quedado: solo leyeron el inicio de sesión nuevo, y su lista está vacía.

### Volver a leer desde el principio

Para que las alertas también vuelvan a revisar todo, se mueve el *offset* del grupo. Es una operación del grupo, no de la aplicación: con la aplicación **detenida**, porque un grupo con consumidores activos no se puede mover. Primero se revisa que el grupo esté vacío (`Empty`, sin miembros: al detenerse, la aplicación avisó que sus consumidores se iban), luego se prueba con `--dry-run` y al final se ejecuta:

```consola
$ K=/opt/homebrew/opt/kafka/bin
$ $K/kafka-consumer-groups --bootstrap-server localhost:9092 --describe --group escuela-alertas --state 2>/dev/null | awk 'NF {print $1, $5, $6}' | column -t
GROUP            STATE  #MEMBERS
escuela-alertas  Empty  0
$ $K/kafka-consumer-groups --bootstrap-server localhost:9092 --group escuela-alertas --topic escuela.bitacora --reset-offsets --to-earliest --dry-run 2>/dev/null | awk 'NF {print $3, $4, $5}' | column -t
PARTITION  NEW-OFFSET
0          0
2          0
1          0
$ $K/kafka-consumer-groups --bootstrap-server localhost:9092 --group escuela-alertas --topic escuela.bitacora --reset-offsets --to-earliest --execute 2>/dev/null | awk 'NF {print $3, $4, $5}' | column -t
PARTITION  NEW-OFFSET
0          0
2          0
1          0
```

`--to-earliest` lleva cada partición a su principio; también existen `--to-offset 3`, `--to-datetime 2026-12-14T09:00:00.000` y `--shift-by -10`, entre otras. Al volver a arrancar, el grupo relee todo y la alerta vuelve a salir, idéntica, porque se calcula con la hora de cada evento:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ sleep 2; curl -s -b galletas.txt http://localhost:8080/bitacora/resumen | jq .alertas
[
  "5 inicios fallidos desde 0:0:0:0:0:0:0:1 en menos de 10 minutos (el último: 2026-12-14T18:19:38Z)"
]
```

Así se arregla un lector con un error: se corrige el código, se mueve el *offset* de su grupo hacia atrás y se le deja volver a procesar lo que procesó mal. Los demás grupos ni se enteran.

## Cuando algo sale mal

**Un mensaje que no se puede leer.** Si alguien escribe en el tema algo que no es JSON, el deserializador falla. Sin cuidado, el consumidor intentaría leer ese mensaje para siempre: el veneno de la lección 3, versión Kafka. `ErrorHandlingDeserializer` envuelve al de JSON y, si falla, le pasa el error al manejador de errores de Spring, que lo registra y **sigue con el siguiente mensaje** (un error de formato no se arregla reintentando). Para guardar esos mensajes aparte, como la cola de fallidos de RabbitMQ, Spring Kafka trae `DeadLetterPublishingRecoverer`, que los manda a otro tema.

**Si Kafka no está.** Se probó apagándolo, con todo lo demás igual:

- La aplicación arranca, unos 5 segundos más lenta (el `operation-timeout` de `KafkaAdmin` intentando crear el tema), y los consumidores reintentan conectarse cada segundo, con un aviso en el registro cada vez.
- Iniciar sesión funciona, pero tarda unos 2 segundos más: lo que espera `send` antes de rendirse (`max.block.ms`). Por omisión espera **un minuto**, y esa espera ocurre en el hilo de la petición, después del commit: el usuario vería la pantalla colgada.
- Esa espera fallida no llega al `CompletableFuture`: sin saber dónde está el tema, `send` lanza la excepción ahí mismo (`KafkaException: Send failed`). Por eso el publicador tiene un `try`; sin él, la excepción la atrapaba Spring al terminar la transacción y la mostraba como un `ERROR` largo. La primera versión no lo tenía, y así se encontró.

## Cuándo usar cada uno

| | RabbitMQ | Kafka |
| --- | --- | --- |
| Modelo | Cola de mensajes: se entrega y se borra | Registro de eventos: se guarda y cada grupo lo lee |
| Lo natural | **Trabajos**: «haz esto» (generar boletas, mandar un correo) | **Hechos**: «pasó esto» (bitácora, cambios, clics, lecturas de sensores) |
| Varios lectores | Una cola por lector, declarada antes de publicar | Un grupo más, cuando sea, incluso para leer lo que ya pasó |
| Reintentos y fallidos | De serie: reintentos, *dead letter exchange*, TTL | Los pone el cliente (Spring Kafka: `DefaultErrorHandler`, un tema de fallidos) |
| Ruteo | Muy flexible: exchanges directos, por tema, *headers* | Por tema y clave, nada más |
| Orden | Por cola | Por partición (por clave) |
| Volumen | Miles de mensajes por segundo | Millones por segundo, en varios *brokers* |
| Operación | Ligero, sencillo de administrar | Más pesado; pide pensar en particiones y retención |

Para la escuela, RabbitMQ sigue siendo lo correcto para las boletas y los avisos: son trabajos. Kafka tiene sentido para la bitácora si muchos programas la van a querer leer; con un solo lector, una tabla y una consulta alcanzan. Muchas empresas usan los dos, cada uno para lo suyo.

## Las pruebas

La regla de las alertas se prueba sin Kafka, dándole los eventos con la hora que se quiera:

```java title="src/test/java/com/tunombre/escuela/eventos/AlertasDeSeguridadTest.java" en="escuela@l37" fragmento
@Test
void cincoFallidosEnMenosDeDiezMinutosDanUnaSolaAlerta() {
    for (int minuto = 0; minuto < 6; minuto++) {
        alertas.revisar(fallido("10.0.0.7", minuto));
    }
    // Seis intentos: la alerta sale al quinto y el sexto no la repite
    assertThat(alertas.alertas()).containsExactly(
            "5 inicios fallidos desde 10.0.0.7 en menos de 10 minutos (el último: 2026-12-14T15:04:00Z)");
}
```

Y todo junto, con Kafka de verdad (se omite si no está corriendo, como las de RabbitMQ). En el perfil de pruebas Kafka está apagado: ni se publica, ni arrancan los consumidores, ni se crea el tema; esta prueba lo enciende, con un **tema propio de nombre al azar**, para que la aplicación de desarrollo, si está encendida, no se lleve sus mensajes:

```properties title="src/test/resources/application-test.properties" en="escuela@l37" fragmento
# Tampoco Kafka: la bitácora no se manda al tema, los consumidores no arrancan y no se crea el tema.
# KafkaTest lo enciende todo (y se omite si Kafka no está corriendo)
escuela.bitacora.kafka=false
spring.kafka.listener.auto-startup=false
spring.kafka.admin.auto-create=false
```

```java title="src/test/java/com/tunombre/escuela/eventos/KafkaTest.java" en="escuela@l37" fragmento
@SpringBootTest(properties = {
        "escuela.bitacora.kafka=true",
        "spring.kafka.listener.auto-startup=true",
        "spring.kafka.admin.auto-create=true"})
@ActiveProfiles("test")
@EnabledIf("kafkaDisponible")
@DirtiesContext
class KafkaTest {
```

```java title="src/test/java/com/tunombre/escuela/eventos/KafkaTest.java" en="escuela@l37" fragmento
/**
 * Primero se detienen los consumidores: mientras sigan suscritos, piden el tema y Kafka lo vuelve a crear solo
 * (auto.create.topics.enable viene encendido). @DirtiesContext: este contexto ya no se reusa con ellos detenidos.
 */
@AfterAll
static void borrarElTema() {
    if (admin != null) {
        consumidores.stop();
        admin.deleteTopics(TEMA);
    }
}
```

```java title="src/test/java/com/tunombre/escuela/eventos/KafkaTest.java" en="escuela@l37" fragmento
@Test
void losDosGruposLeenCadaRegistroYSaleLaAlerta() {
    for (int i = 0; i < 5; i++) {
        bitacora.registrar(null, Accion.INICIO_FALLIDO, "Con el correo nadie@escuela.local");
    }
    // Lo mismo, leído por dos grupos distintos: cada uno recibe los cinco. La IP es la de la petición simulada
    // que Spring pone en cada prueba (127.0.0.1)
    await().atMost(Duration.ofSeconds(20)).untilAsserted(() -> {
        assertThat(alertas.alertas()).singleElement().asString().startsWith("5 inicios fallidos desde 127.0.0.1");
        assertThat(resumen.porAccion()).containsEntry(Accion.INICIO_FALLIDO, 5L);
    });
}
```

```java title="src/test/java/com/tunombre/escuela/eventos/KafkaTest.java" en="escuela@l37" fragmento
@Test
void unMensajeQueNoEsJsonNoDetieneAlConsumidor() {
    long antes = resumen.porAccion().getOrDefault(Accion.CAPTURA, 0L);
    // Un mensaje veneno, escrito por un programa que no manda JSON
    var fabrica = new DefaultKafkaProducerFactory<String, String>(Map.of(
            ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, "localhost:9092",
            ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
            ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class));
    try {
        new KafkaTemplate<>(fabrica).send(TEMA, "anonimo", "esto no es JSON").join();
    } finally {
        fabrica.destroy();
    }
    // Y después, uno bueno en la misma partición (misma clave): si el veneno hubiera atorado al consumidor, no llegaría
    bitacora.registrar(null, Accion.CAPTURA, "Una captura después del veneno");
    await().atMost(Duration.ofSeconds(20)).untilAsserted(() ->
            assertThat(resumen.porAccion()).containsEntry(Accion.CAPTURA, antes + 1));
}
```

```consola
$ ./gradlew test --tests '*AlertasDeSeguridadTest' --tests '*KafkaTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
AlertasDeSeguridadTest > cadaIpLlevaSuPropiaCuenta() PASSED
AlertasDeSeguridadTest > siEstanMasSeparadosNoHayAlerta() PASSED
AlertasDeSeguridadTest > loQueNoEsUnInicioFallidoNoCuenta() PASSED
AlertasDeSeguridadTest > cincoFallidosEnMenosDeDiezMinutosDanUnaSolaAlerta() PASSED
KafkaTest > losDosGruposLeenCadaRegistroYSaleLaAlerta() PASSED
KafkaTest > unMensajeQueNoEsJsonNoDetieneAlConsumidor() PASSED
BUILD SUCCESSFUL in 16s
```

> [!consejo] Lo que encontraron las pruebas
> - La IP de la alerta no era `desconocida`, como esperaba la primera versión de la prueba: Spring pone en cada prueba una petición simulada, y su IP es `127.0.0.1`.
> - El tema de prueba no se borraba al terminar: los consumidores seguían suscritos, lo pedían, y Kafka lo volvía a crear solo (su `auto.create.topics.enable` viene encendido). Ahora se detienen antes de borrarlo.

> [!nota] Al terminar
> Si ya no vas a usar Kafka, detenlo (Ctrl+C, o `brew services stop kafka`), desinstálalo con `brew uninstall kafka` y borra sus datos: `rm -r /opt/homebrew/var/lib/kraft-combined-logs`. Sin Kafka, la escuela sigue funcionando: la bitácora se guarda en la base, como siempre.

> [!resumen] En resumen
>
> Kafka es un **registro de eventos**: los mensajes se agregan al final de un **tema**, dividido en **particiones**, y se guardan el tiempo que diga la **retención**, se lean o no. Cada **grupo de consumidores** lleva su propio ***offset*** por partición: dos grupos reciben todo, y dentro de un grupo cada partición la lee uno solo. La **clave** decide la partición, y con ella el orden. Con Spring Kafka se publica con `KafkaTemplate.send` (que no espera) y se lee con `@KafkaListener`; `ConsumerSeekAware` permite volver al principio para **reconstruir** un estado, y `kafka-consumer-groups --reset-offsets` mueve un grupo para que vuelva a procesar. `ErrorHandlingDeserializer` evita que un mensaje ilegible detenga al consumidor. RabbitMQ es para **trabajos** que hace uno solo; Kafka, para **hechos** que leen muchos, incluso después.

> [!ejercicio] Retos
>
> 1. Agrega un tercer grupo, `escuela-capturas`, que cuente cuántas calificaciones capturó cada docente. ¿Necesitas cambiar algo en el publicador?
> 2. Cambia la concurrencia del grupo de alertas a 3 (`@KafkaListener(concurrency = "3")`) y mira con `kafka-consumer-groups --describe` qué consumidor recibió cada partición. ¿Por qué con 4 uno se quedaría sin trabajo? ¿Y por qué `revisar` es `synchronized`?
> 3. Manda los mensajes que no se pueden leer a un tema `escuela.bitacora.fallidos` con `DeadLetterPublishingRecoverer` y un `DefaultErrorHandler` propio, y compruébalo con la prueba del veneno.
> 4. Escribe un programa aparte, sin Spring (solo `kafka-clients`), que lea `escuela.bitacora` desde el principio e imprima los inicios de sesión. ¿Qué *offset* usa la primera vez, y cuál la segunda?

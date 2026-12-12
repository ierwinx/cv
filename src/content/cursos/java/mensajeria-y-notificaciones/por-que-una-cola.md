---
titulo: "Por qué una cola"
resumen: "Lo que pasa cuando un trabajo largo se hace mientras el navegador espera, y cómo lo resuelve un broker de mensajes: productor, exchange, binding, cola, consumidor y confirmación. Instalar RabbitMQ, conectarlo a Spring Boot, declarar el exchange y una cola quorum desde el código, mensajes en JSON, y probarlo contra el broker de verdad."
minutos: 40
orden: 1
---

Al terminar cada periodo, la dirección imprime las boletas de **toda** la escuela: 6 grados por 3 grupos, 18 PDF con los alumnos de cada grupo. Con lo que ya tienes, sería un botón que llama a `BoletaServicio.deGrupo` 18 veces y responde al final. Piensa qué pasa con eso:

- **La persona espera.** Si cada grupo tarda un par de segundos, son casi un minuto con la página «cargando». Y si cierra la pestaña, ¿se generaron o no?
- **Un error tira todo.** Si el grupo 14 falla, los 13 anteriores se pierden con la respuesta de error.
- **El servidor se ocupa.** Si diez personas hacen lo mismo a la vez, son diez peticiones largas compitiendo con las de quienes solo quieren capturar una calificación.

La salida es separar **pedir** de **hacer**. El botón solo **anota** el trabajo («generar las boletas de 1° A, periodo 2») y responde de inmediato. Otro proceso toma los trabajos anotados, uno por uno, y los hace. Donde se anotan es una **cola de mensajes**.

| | Síncrono (en la petición) | Asíncrono (con una cola) |
| --- | --- | --- |
| La respuesta llega | Cuando termina todo | De inmediato: «ya está en la fila» |
| Si algo falla | Falla la petición entera | Falla un trabajo; se reintenta o se aparta |
| Si llegan muchos | Compiten por el servidor | Esperan su turno en la cola |
| Para saber cómo va | La página «cargando» | Hay que consultarlo o avisarlo (lo harás en la lección siguiente) |

## Las piezas de un broker

Un **broker** de mensajes es un programa aparte que recibe mensajes, los guarda y los entrega. El que usarás es **RabbitMQ**, uno de los más usados y con muy buen soporte en Spring. Sus piezas:

- **Productor**: quien publica un mensaje. Aquí, la aplicación cuando la dirección pide las boletas.
- **Exchange** (intercambio): donde llega cada mensaje. **No guarda nada**: decide a qué colas mandarlo, según la **clave** (*routing key*) con que se publicó.
- **Binding** (enlace): la regla que une un exchange con una cola: «lo que llegue con la clave `boletas.generar`, a la cola `boletas.generar`».
- **Cola**: donde los mensajes **esperan**, en orden, hasta que alguien los atienda. Esta sí los guarda, incluso en disco.
- **Consumidor**: quien toma mensajes de la cola y hace el trabajo. Aquí, también la aplicación, en otro hilo (o en otra computadora: es lo mismo para el broker).
- **Confirmación** (*ack*): el consumidor avisa «este ya lo terminé» y solo entonces el broker borra el mensaje. Si el consumidor se cae a la mitad, el mensaje **no se pierde**: vuelve a la cola para otro.

El productor **no sabe** qué colas hay ni quién consume: solo publica en un exchange con una clave. Por eso se puede agregar otro consumidor, u otra cola para el mismo mensaje, sin tocar al productor. Hay varios tipos de exchange:

| Tipo | Reparte a | Ejemplo |
| --- | --- | --- |
| `direct` | Las colas cuyo binding tiene **exactamente** esa clave | `boletas.generar` → la cola de boletas |
| `topic` | Las colas cuyo patrón coincide (`boletas.*`, `#.fallido`) | Varias colas, cada una con lo que le interesa |
| `fanout` | **Todas** sus colas, sin mirar la clave | Avisar lo mismo a todos |

La escuela usa uno `direct`, que es el más simple.

> [!aviso] Lo que una cola complica
> Una cola no es gratis. Es **otro servicio** que instalar, vigilar y respaldar. El resultado llega **después**, así que hay que avisar cuando esté listo. Un mensaje se puede entregar **dos veces** (si el consumidor terminó pero se cayó antes de confirmar), y el código tiene que aguantarlo. Y guardar en la base **y** publicar el mensaje no es una sola operación: una de las dos puede fallar. Cada una de esas cosas tiene su lección en este módulo.

## Instalar RabbitMQ

Con Homebrew, como PostgreSQL:

```consola
$ brew install rabbitmq
$ brew services start rabbitmq
```

Trae un **panel de administración** en `http://localhost:15672` (usuario `guest`, contraseña `guest`; ese usuario solo funciona desde la misma computadora). Ahí ves exchanges, colas y mensajes, y la misma información la da su comando `rabbitmqctl`. La aplicación se conecta por otro puerto, el **5672**, con el protocolo **AMQP**. Para apagarlo cuando no lo uses: `brew services stop rabbitmq`.

> [!nota] En Linux y Windows
> RabbitMQ publica paquetes para las distribuciones de Linux (`apt`, `dnf`) y un instalador para Windows; necesita Erlang, que los paquetes instalan solos. El resto de la lección es igual.

## Conectarlo a Spring Boot

```kotlin title="build.gradle.kts" en="escuela@l29" fragmento
// Mensajería con RabbitMQ (AMQP): trabajos en segundo plano
implementation("org.springframework.boot:spring-boot-starter-rabbitmq")
```

Es **Spring AMQP**: `RabbitTemplate` para publicar, `@RabbitListener` para consumir, y la declaración de exchanges y colas desde el código. Ojo con el nombre: en Spring Boot 4 también existe `spring-boot-starter-amqp`, pero ese trae un cliente **genérico** del protocolo AMQP 1.0, sin exchanges ni bindings. Para RabbitMQ, el de RabbitMQ.

```properties title="src/main/resources/application.properties" en="escuela@l29" fragmento
# RabbitMQ: el broker de mensajes (brew services start rabbitmq). Estos son los valores de una instalación local;
# en producción: SPRING_RABBITMQ_HOST, SPRING_RABBITMQ_USERNAME y SPRING_RABBITMQ_PASSWORD
spring.rabbitmq.host=localhost
spring.rabbitmq.port=5672
spring.rabbitmq.username=guest
spring.rabbitmq.password=${ESCUELA_RABBITMQ_CONTRASENA:guest}
```

Son los valores de una instalación local (los mismos que Spring usaría si no escribieras nada), escritos para que se vea qué cambia en producción. La contraseña, como la de la base, sale de una variable de entorno.

## Declarar el exchange y la cola desde el código

```java title="src/main/java/com/tunombre/escuela/mensajeria/MensajeriaConfig.java" en="escuela@l29"
package com.tunombre.escuela.mensajeria;

import org.springframework.amqp.core.Binding;
import org.springframework.amqp.core.BindingBuilder;
import org.springframework.amqp.core.DirectExchange;
import org.springframework.amqp.core.Queue;
import org.springframework.amqp.core.QueueBuilder;
import org.springframework.amqp.support.converter.JacksonJsonMessageConverter;
import org.springframework.amqp.support.converter.MessageConverter;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Lo que la escuela necesita en RabbitMQ. Spring lo declara solo al conectarse (RabbitAdmin): si ya existe igual,
 * no hace nada; así el broker no se configura a mano.
 */
@Configuration
public class MensajeriaConfig {

    /** A dónde se publican los mensajes de la escuela. Un exchange no guarda nada: reparte. */
    public static final String EXCHANGE = "escuela";
    /** Dónde esperan los trabajos de generar boletas hasta que alguien los atienda. */
    public static final String COLA_BOLETAS = "boletas.generar";
    /** La etiqueta con que se publica un trabajo de boletas: el binding la usa para llevarlo a su cola. */
    public static final String CLAVE_BOLETAS = "boletas.generar";

    @Bean
    DirectExchange exchangeEscuela() {
        // durable: sobrevive a un reinicio del broker; sin borrado automático aunque nadie lo use
        return new DirectExchange(EXCHANGE, true, false);
    }

    @Bean
    Queue colaBoletas() {
        // Una cola quorum: guarda cada mensaje en disco y es el tipo recomendado para trabajo que no se debe perder
        return QueueBuilder.durable(COLA_BOLETAS).quorum().build();
    }

    @Bean
    Binding boletasAlExchange(Queue colaBoletas, DirectExchange exchangeEscuela) {
        // «Lo que llegue al exchange con la clave boletas.generar, ponlo en la cola boletas.generar»
        return BindingBuilder.bind(colaBoletas).to(exchangeEscuela).with(CLAVE_BOLETAS);
    }

    /** Los mensajes viajan como JSON (con Jackson), no con la serialización de Java: los lee cualquier lenguaje. */
    @Bean
    MessageConverter convertidorJson() {
        return new JacksonJsonMessageConverter();
    }
}
```

- **Los `@Bean` de tipo `DirectExchange`, `Queue` y `Binding`** no crean nada al arrancar: Spring Boot los reúne y, la **primera vez que se conecta** al broker, los declara. Si ya existen iguales, no pasa nada. Así, un RabbitMQ recién instalado queda listo con solo arrancar la aplicación, y la configuración del broker vive en git con el resto del código.
- **Durable** quiere decir que el exchange y la cola sobreviven a un reinicio del broker.
- **`quorum()`**: RabbitMQ tiene dos tipos de cola para el trabajo de todos los días. Las **clásicas** son las de siempre; las **quorum** escriben cada mensaje en disco antes de confirmarlo y, con varios servidores, los replican entre ellos. Para trabajo que no se debe perder, como estas boletas, la recomendada es la quorum. Además trae un límite de entregas que usarás en la lección de fallos.
- **El nombre de la clave y el de la cola coinciden** (`boletas.generar`) por comodidad; no tienen por qué.
- **`JacksonJsonMessageConverter`**: así viaja un objeto. Sin él, Spring usaría la serialización de Java: un formato binario que solo entiende Java, que se rompe al cambiar la clase y que ha sido la puerta de muchos ataques. En JSON, el mensaje lo puede leer cualquier programa (y tú, en el panel). Spring Boot usa este `@Bean` tanto para publicar como para consumir.

Y el mensaje que viajará:

```java title="src/main/java/com/tunombre/escuela/mensajeria/GenerarBoletas.java" en="escuela@l29"
package com.tunombre.escuela.mensajeria;

/**
 * El mensaje que pide generar las boletas de un grupo. Lleva lo mínimo para encontrar el trabajo en la base,
 * no los datos: cuando se atienda, se leen frescos.
 */
public record GenerarBoletas(int grado, String grupo, int periodo) {
}
```

Un `record` con lo **mínimo** para identificar el trabajo, no los datos. Las calificaciones se leen de la base **cuando se atienda**: si la docente corrige una nota entre que se pidió y se generó, la boleta sale con la nota buena. Un mensaje con los datos copiados llevaría una foto vieja.

## Pruébalo

Antes de arrancar la aplicación, el broker no tiene ninguna cola:

```consola
$ rabbitmqctl -q list_queues name type messages
```

Arranca la aplicación. En cuanto algo usa la conexión (aquí, la consulta de salud de Actuator), Spring declara todo:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt http://localhost:8080/actuator/health | jq '.components.rabbit'
{
  "details": {
    "version": "4.4.1"
  },
  "status": "UP"
}
$ rabbitmqctl -q list_queues name type messages
name	type	messages
boletas.generar	quorum	0
$ rabbitmqctl -q list_bindings source_name routing_key destination_name | grep escuela
escuela	boletas.generar	boletas.generar
$ curl -s -u guest:guest -H "Content-Type: application/json" -d '{"routing_key": "boletas.generar", "payload": "{\"grado\":1,\"grupo\":\"A\",\"periodo\":2}", "payload_encoding": "string", "properties": {"content_type": "application/json"}}' http://localhost:15672/api/exchanges/%2F/escuela/publish
{"routed":true}
$ sleep 5; rabbitmqctl -q list_queues name messages
name	messages
boletas.generar	1
$ curl -s -u guest:guest -H "Content-Type: application/json" -d '{"count": 1, "ackmode": "ack_requeue_false", "encoding": "auto"}' http://localhost:15672/api/queues/%2F/boletas.generar/get | jq -r '.[0].payload'
{"grado":1,"grupo":"A","periodo":2}
$ sleep 5; rabbitmqctl -q list_queues name messages
name	messages
boletas.generar	0
```

- Actuator ya trae un indicador de salud de RabbitMQ (`UP`, con la versión del broker): si el broker se cae, `/actuator/health` lo dice.
- La cola existe, es de tipo `quorum` y está vacía; el binding une el exchange `escuela` con ella por la clave `boletas.generar`.
- Luego se publica un mensaje **a mano**, con la API del panel (es lo que hace el botón «Publish message» del exchange). El exchange lo pasó a la cola: `messages` sube a 1. Nadie lo consume todavía, así que **espera ahí**, aunque reinicies la aplicación.
- El `sleep 5` no es adorno: el broker actualiza sus cifras cada 5 segundos, y consultadas justo después de publicar, todavía dicen 0. El mensaje ya estaba en la cola; la cuenta tarda un momento.
- Por último se lee y se confirma (`ack_requeue_false`: «ya lo atendí, bórralo»), y la cola vuelve a 0.

## Las pruebas, contra el broker de verdad

En las pruebas de siempre no hace falta RabbitMQ: nada de lo anterior se conecta hasta que se usa. Para que tampoco estorben los consumidores (de la lección siguiente) ni el indicador de salud, el perfil de pruebas los apaga:

```properties title="src/test/resources/application-test.properties" en="escuela@l29" fragmento
# Las pruebas no necesitan RabbitMQ: los consumidores no arrancan solos y su salud no cuenta.
# Las pruebas que sí usan el broker real (MensajeriaTest) se omiten si no está corriendo
spring.rabbitmq.listener.simple.auto-startup=false
management.health.rabbit.enabled=false
```

Y una prueba aparte usa el broker real. Si no está corriendo, se **omite** (no falla), como la evaluación con el modelo real del módulo anterior:

```java title="src/test/java/com/tunombre/escuela/mensajeria/MensajeriaTest.java" en="escuela@l29" fragmento
@SpringBootTest
@ActiveProfiles("test")
@EnabledIf("rabbitDisponible")
class MensajeriaTest {

    @Autowired
    private RabbitTemplate rabbit;

    @Autowired
    private AmqpAdmin admin;

    static boolean rabbitDisponible() {
        try (Socket socket = new Socket()) {
            socket.connect(new InetSocketAddress("localhost", 5672), 500);
            return true;
        } catch (Exception e) {
            return false;
        }
    }
```

```java title="src/test/java/com/tunombre/escuela/mensajeria/MensajeriaTest.java" en="escuela@l29" fragmento
void unMensajePublicadoEnElExchangeLlegaASuColaYSeLeeComoElMismoObjeto() {
    rabbit.convertAndSend(MensajeriaConfig.EXCHANGE, MensajeriaConfig.CLAVE_BOLETAS, new GenerarBoletas(1, "A", 2));

    GenerarBoletas recibido = rabbit.receiveAndConvert(MensajeriaConfig.COLA_BOLETAS, 5_000,
            new ParameterizedTypeReference<GenerarBoletas>() { });

    assertThat(recibido).isEqualTo(new GenerarBoletas(1, "A", 2));
}
```

```java title="src/test/java/com/tunombre/escuela/mensajeria/MensajeriaTest.java" en="escuela@l29" fragmento
void conUnaClaveQueNingunBindingConoceElMensajeSePierde() {
    rabbit.convertAndSend(MensajeriaConfig.EXCHANGE, "clave.desconocida", new GenerarBoletas(1, "A", 1));

    // El exchange no encontró a quién entregarlo y lo descartó: la cola sigue vacía
    assertThat(rabbit.receive(MensajeriaConfig.COLA_BOLETAS, 1_000)).isNull();
}
```

La última prueba enseña algo que sorprende: si el exchange no encuentra ninguna cola para la clave, **el mensaje se descarta** sin error. Un error de dedo en la clave pierde mensajes en silencio; por eso la clave vive en una constante.

```consola
$ ./gradlew test --tests '*MensajeriaTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
MensajeriaTest > elMensajeViajaComoJson() PASSED
MensajeriaTest > unMensajePublicadoEnElExchangeLlegaASuColaYSeLeeComoElMismoObjeto() PASSED
MensajeriaTest > conUnaClaveQueNingunBindingConoceElMensajeSePierde() PASSED
BUILD SUCCESSFUL in 15s
```

> [!resumen] En resumen
>
> Una cola separa **pedir** un trabajo de **hacerlo**: la petición responde de inmediato y el trabajo se atiende después, uno por uno, sin perderse si algo falla. En RabbitMQ, el productor publica en un **exchange** con una **clave**; los **bindings** llevan el mensaje a sus **colas**, donde espera hasta que un **consumidor** lo procesa y lo **confirma**. Con Spring Boot basta el starter de RabbitMQ, unos `@Bean` que declaran el exchange, la cola (quorum, durable) y el binding, y un convertidor JSON.

> [!ejercicio] Retos
>
> 1. Abre el panel en `http://localhost:15672`, busca el exchange `escuela` y publica un mensaje desde ahí. Míralo en la cola y léelo con «Get messages».
> 2. Detén RabbitMQ (`brew services stop rabbitmq`) con la aplicación corriendo y consulta `/actuator/health`. ¿Qué dice? Vuelve a arrancarlo: ¿se recupera sola la aplicación?
> 3. Cambia el exchange a `topic` y el binding a `boletas.*`. Publica con la clave `boletas.generar` y con `boletas.otra`: ¿a dónde llega cada una?
> 4. Publica un mensaje, reinicia RabbitMQ y mira la cola. ¿Sigue ahí? Haz lo mismo con una cola clásica no durable.

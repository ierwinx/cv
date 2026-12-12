---
titulo: "Resiliencia: cuando el otro servicio falla"
resumen: "Un servicio de push lento puede tener detenido el aviso 17 segundos. Tiempos límite, reintentos con espera creciente y azar (`@Retryable` de Spring 7), y un circuit breaker de Resilience4j por servicio para dejar de insistirle a uno caído; qué errores se reintentan y cuáles no, y cómo se ve todo en el actuator."
minutos: 45
orden: 7
---

La escuela ya depende de servicios que no son suyos: el servicio de push de cada navegador, Firebase, RabbitMQ, el modelo de IA. Tarde o temprano alguno va a estar **lento** o **caído**, y la pregunta no es si pasará, sino qué le pasa a la escuela cuando pase. Hasta ahora, la respuesta para los avisos era mala: `AvisosDeBoletas` corre en el hilo del consumidor de RabbitMQ, y un servicio de push que tarda en contestar **detiene la generación de boletas** mientras espera.

Esta lección protege el envío de Web Push con tres herramientas, cada una para un problema:

| Problema | Herramienta | De dónde |
| --- | --- | --- |
| Esperar para siempre a quien no va a contestar | **Tiempo límite** | `HttpClient` del JDK |
| Un fallo de un instante (un `503`, una red que parpadea) | **Reintento** con espera creciente y azar | `@Retryable` de Spring Framework 7 |
| Un servicio caído al que se le sigue insistiendo | **Circuit breaker** | Resilience4j |

## Qué se reintenta y qué no

Lo primero no es código, es una decisión: **qué fallos son pasajeros**. Reintentar un error definitivo solo gasta tiempo y le pega más fuerte a un servicio que ya contestó «no».

| Respuesta del servicio de push | ¿Pasajero? | Qué se hace |
| --- | --- | --- |
| `201` | — | Entregado |
| `404`, `410` | No: la suscripción ya no existe | Se borra |
| `400`, `403`, otros `4xx` | No: el mensaje o la firma no le gustan | Se anota en el log |
| `429`, `500`, `502`, `503`, `504` | Sí: está saturado o con problemas | Se reintenta |
| Sin conexión, tiempo agotado | Sí | Se reintenta |

El código lo dice con una excepción propia, que solo se lanza para los pasajeros:

```java title="src/main/java/com/tunombre/escuela/avisos/PushNoDisponibleException.java" en="escuela@l35"
package com.tunombre.escuela.avisos;

/**
 * El servicio de push no pudo atender ahora: tardó demasiado, no contestó o respondió 429 o 5xx. Es un fallo
 * pasajero, el único que vale la pena reintentar y el único que cuenta para el circuit breaker. Un 404 o un 400 no lo
 * son: el servicio funciona y la respuesta no va a cambiar.
 */
public class PushNoDisponibleException extends RuntimeException {

    public PushNoDisponibleException(String mensaje) {
        super(mensaje);
    }

    public PushNoDisponibleException(String mensaje, Throwable causa) {
        super(mensaje, causa);
    }
}
```

```java title="src/main/java/com/tunombre/escuela/avisos/EnvioWebPush.java" en="escuela@l35" fragmento
int codigo;
try {
    codigo = http.send(peticion, HttpResponse.BodyHandlers.discarding()).statusCode();
} catch (IOException e) {
    // Sin conexión, conexión rechazada o se acabó el tiempo (HttpTimeoutException también es IOException)
    throw new PushNoDisponibleException(destino.getHost() + " no contestó: " + e, e);
}
return switch (codigo) {
    case 200, 201, 202 -> Resultado.ACEPTADO;
    case 404, 410 -> Resultado.VENCIDA;
    case 429, 500, 502, 503, 504 -> throw new PushNoDisponibleException(destino.getHost() + " respondió " + codigo);
    default -> Resultado.RECHAZADO;
};
```

Los tiempos límite bajaron: 3 segundos para conectar y 5 para la respuesta completa (antes 5 y 10). Un servicio de push sano contesta en milisegundos; si en 5 segundos no contestó, esperar más no ayuda a nadie.

## Reintentos con @Retryable

Spring Framework 7 trae `@Retryable` y `@ConcurrencyLimit` en el propio `spring-context` (antes hacía falta el proyecto aparte Spring Retry). Se activan con una anotación:

```java title="src/main/java/com/tunombre/escuela/config/ConfiguracionGeneral.java" en="escuela@l35" fragmento
// Activa @Retryable y @ConcurrencyLimit de Spring (sin esto, las anotaciones no hacen nada)
@EnableResilientMethods
```

```java title="src/main/java/com/tunombre/escuela/avisos/EnvioProtegido.java" en="escuela@l35"
package com.tunombre.escuela.avisos;

import io.github.resilience4j.circuitbreaker.CircuitBreaker;
import io.github.resilience4j.circuitbreaker.CircuitBreakerRegistry;
import java.net.URI;
import org.springframework.resilience.annotation.Retryable;
import org.springframework.stereotype.Component;

/**
 * El envío de Web Push con dos protecciones: reintentos (de Spring) para los fallos pasajeros y un circuit breaker
 * (de Resilience4j) por servicio de push, para dejar de insistirle a uno que está caído.
 */
@Component
public class EnvioProtegido {

    private final EnvioWebPush envio;
    private final CircuitBreakerRegistry circuitos;

    public EnvioProtegido(EnvioWebPush envio, CircuitBreakerRegistry circuitos) {
        this.envio = envio;
        this.circuitos = circuitos;
    }

    /**
     * Hasta 3 intentos (1 + 2 reintentos), esperando 500 ms y luego 1 s, más o menos 100 ms al azar (jitter: si mil
     * servidores reintentan, que no lo hagan todos en el mismo milisegundo). Solo se reintenta PushNoDisponibleException:
     * ni un 404 ni un circuito abierto (CallNotPermittedException) mejoran por insistir.
     */
    @Retryable(includes = PushNoDisponibleException.class, maxRetries = 2,
            delayString = "${escuela.push.reintento.espera:500ms}", multiplier = 2, jitterString = "${escuela.push.reintento.azar:100ms}")
    public EnvioWebPush.Resultado enviar(String endpoint, String p256dh, String auth, byte[] mensaje) throws Exception {
        CircuitBreaker circuito = circuitos.circuitBreaker(nombreDelCircuito(endpoint));
        // Con el circuito abierto, executeCallable ni siquiera llama: lanza CallNotPermittedException al instante
        return circuito.executeCallable(() -> envio.enviar(endpoint, p256dh, auth, mensaje));
    }

    /** Un circuito por servicio de push: que Mozilla esté caído no debe frenar los avisos que van por Google. */
    public static String nombreDelCircuito(String endpoint) {
        return "push-" + URI.create(endpoint).getHost();
    }
}
```

- `maxRetries = 2`: **reintentos**, no intentos. Son 3 llamadas como máximo.
- `delay` y `multiplier`: espera 500 ms y luego 1 s. Darle al otro servicio un respiro creciente se llama *backoff* exponencial.
- `jitter`: ±100 ms al azar. Si el servicio se cae y mil servidores reintentan exactamente a los 500 ms, al volver recibe mil peticiones en el mismo instante y se cae otra vez.
- `includes`: solo `PushNoDisponibleException`. Todo lo demás pasa sin reintento.
- `delayString` acepta `${…}`: las pruebas usan 10 ms y corren rápido.

Como con `@Transactional`, `@Retryable` funciona a través del proxy de Spring: por eso vive en un bean aparte (`EnvioProtegido`) y `AvisoServicio` lo llama desde fuera.

> [!aviso] No reintentes encima de quien ya reintenta
> El SDK de Firebase Admin ya reintenta solo: hasta 4 veces cuando FCM responde `503` (está en `ApiClientUtils.DEFAULT_RETRY_CONFIG` del SDK). Si a `CanalFcm` se le pusiera `@Retryable` con 3 intentos, un FCM caído recibiría hasta 15 peticiones por mensaje. Antes de agregar reintentos, revisa si la capa de abajo ya los tiene. Por eso esta lección protege Web Push, que es código propio, y no FCM.

## El problema que los reintentos no resuelven

Reintentar ayuda con fallos de un instante. Con un servicio **caído de verdad**, empeora las cosas: cada aviso hace 3 intentos, cada uno espera hasta 5 segundos, y el servicio, que ya no puede, recibe el triple de peticiones. Lo que se necesita es **dejar de llamarle** un rato.

Eso hace un **circuit breaker** (el nombre viene del interruptor de la luz):

```texto
               falla la mitad de las últimas llamadas
   CERRADO  ───────────────────────────────────────────▶  ABIERTO
 (todo pasa)                                         (nada pasa: falla al instante)
      ▲                                                     │
      │ las llamadas de prueba salen bien                   │ pasan 30 s
      │                                                     ▼
      └──────────────────────────────────────────────  MEDIO ABIERTO
                   si fallan, vuelve a ABIERTO         (deja pasar 2 de prueba)
```

Spring no trae circuit breaker; Resilience4j sí, con un starter para Spring Boot 4:

```kotlin title="build.gradle.kts" en="escuela@l35" fragmento
// Resilience4j: el circuit breaker (Spring trae reintentos y límite de concurrencia, pero no esto)
implementation("io.github.resilience4j:resilience4j-spring-boot4:2.4.0")
```

```properties title="src/main/resources/application.properties" en="escuela@l35" fragmento
# Circuit breakers de Resilience4j (uno por servicio de push, con esta configuración):
# de las últimas 10 llamadas, si fallan la mitad (y hubo al menos 5), el circuito se abre 30 s
resilience4j.circuitbreaker.configs.default.sliding-window-type=COUNT_BASED
resilience4j.circuitbreaker.configs.default.sliding-window-size=10
resilience4j.circuitbreaker.configs.default.minimum-number-of-calls=5
resilience4j.circuitbreaker.configs.default.failure-rate-threshold=50
resilience4j.circuitbreaker.configs.default.wait-duration-in-open-state=30s
# Pasado ese tiempo deja pasar 2 llamadas de prueba (medio abierto): si salen bien, se cierra
resilience4j.circuitbreaker.configs.default.permitted-number-of-calls-in-half-open-state=2
# Solo los fallos del servicio cuentan; un 404 o un 400 no dicen que esté caído
resilience4j.circuitbreaker.configs.default.record-exceptions=com.tunombre.escuela.avisos.PushNoDisponibleException
resilience4j.circuitbreaker.configs.default.register-health-indicator=true
# Un servicio de push caído no es que la escuela esté caída: se informa en /actuator/health, pero sin volverlo DOWN
resilience4j.circuitbreaker.configs.default.allow-health-indicator-to-fail=false
management.health.circuitbreakers.enabled=true
```

`EnvioProtegido` pide al registro un circuito **por servicio de push** (`push-fcm.googleapis.com`, `push-updates.push.services.mozilla.com`…), creado al vuelo con la configuración `default`. Que el de Mozilla esté caído no debe frenar los avisos que van por Google. Y el orden importa: el reintento está **por fuera** del circuito. Cada intento cuenta para el circuito, y si el circuito se abre en medio, `CallNotPermittedException` no está en `includes` y el reintento se detiene ahí.

En `AvisoServicio`, cada caso tiene su respuesta:

```java title="src/main/java/com/tunombre/escuela/avisos/AvisoServicio.java" en="escuela@l35" fragmento
    switch (protegido.enviar(suscripcion.getEndpoint(), suscripcion.getP256dh(), suscripcion.getAuth(), mensaje)) {
        case ACEPTADO -> aceptados++;
        case VENCIDA -> {
            log.info("Suscripción vencida, se borra: {}", suscripcion.getId());
            suscripciones.delete(suscripcion);
        }
        case RECHAZADO -> log.warn("El servicio de push rechazó el aviso para la suscripción {}", suscripcion.getId());
    }
} catch (CallNotPermittedException e) {
    // El circuito de ese servicio está abierto: ni se intenta. El aviso se pierde, la boleta no
    log.warn("Se omite el aviso a la suscripción {}: {}", suscripcion.getId(), e.getMessage());
} catch (PushNoDisponibleException e) {
    log.warn("No se pudo mandar el aviso a la suscripción {} ni reintentando: {}", suscripcion.getId(), e.getMessage());
} catch (InterruptedException e) {
    Thread.currentThread().interrupt();
    return aceptados;
} catch (Exception e) {
    log.warn("No se pudo mandar el aviso a la suscripción {}: {}", suscripcion.getId(), e.toString());
}
```

Con el circuito abierto, el aviso **se pierde**: es el precio de no detener a la escuela. Para la boleta da igual, ya está lista; quien quiera garantizar el aviso puede guardarlo en el buzón de salida, como los mensajes de RabbitMQ.

## Pruébalo

`herramientas/ServicioPushDePrueba.java` es un servicio de push de mentira, en el puerto 9000, al que se le cambia el humor: `bien` (contesta `201`), `caido` (`503`) o `lento` (tarda 8 s). La aplicación arranca permitiendo `http://localhost` como servicio de push y con el circuito abierto solo 5 segundos, para no esperar 30:

```consola
$ java herramientas/ServicioPushDePrueba.java 9000 > build/push.log 2>&1 &
$ sleep 3; ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ openssl ecparam -name prime256v1 -genkey -noout -out build/navegador.pem; P256DH=$(openssl ec -in build/navegador.pem -pubout -outform DER 2>/dev/null | tail -c 65 | base64 | tr '+/' '-_' | tr -d '='); AUTH=$(openssl rand 16 | base64 | tr '+/' '-_' | tr -d '=')
$ curl -s -b galletas.txt -w "suscripción: %{http_code}\n" -H 'Content-Type: application/json' -H "X-CSRF-TOKEN: $(./csrf.sh)" -d "{\"endpoint\":\"http://localhost:9000/push/lucia\",\"keys\":{\"p256dh\":\"$P256DH\",\"auth\":\"$AUTH\"}}" http://localhost:8080/avisos/suscripciones
suscripción: 204
$ aviso() { curl -s -b galletas.txt -o /dev/null -w "aviso: %{time_total} s\n" -d "_csrf=$(./csrf.sh)" http://localhost:8080/avisos/prueba; }
$ aviso
aviso: 0.176642 s
$ curl -s "http://localhost:9000/modo?valor=lento"; aviso
modo: lento
aviso: 16.836060 s
$ curl -s "http://localhost:9000/modo?valor=caido"; aviso; aviso; aviso
modo: caido
aviso: 0.545166 s
aviso: 0.009012 s
aviso: 0.005480 s
$ ./entrar.sh direccion@escuela.local admin123 > /dev/null
$ curl -s -b galletas.txt http://localhost:8080/actuator/circuitbreakers | jq '.circuitBreakers["push-localhost"] | {state, failureRate, bufferedCalls, failedCalls, notPermittedCalls}'
{
  "state": "OPEN",
  "failureRate": "80.0%",
  "bufferedCalls": 5,
  "failedCalls": 4,
  "notPermittedCalls": 3
}
$ curl -s -b galletas.txt http://localhost:8080/actuator/health | jq -c '{status, circuitBreakers: .components.circuitBreakers.status}'
{"status":"UP","circuitBreakers":"UNKNOWN"}
$ curl -s "http://localhost:9000/modo?valor=bien"; sleep 5
modo: bien
$ ./entrar.sh lucia.mendez@escuela.local docente123 > /dev/null; aviso; aviso
aviso: 0.013800 s
aviso: 0.009895 s
$ ./entrar.sh direccion@escuela.local admin123 > /dev/null; curl -s -b galletas.txt http://localhost:8080/actuator/circuitbreakers | jq -c '.circuitBreakers["push-localhost"] | {state, failureRate}'
{"state":"CLOSED","failureRate":"-1.0%"}
$ cat build/push.log
Servicio de push de prueba en http://localhost:9000
16:11:38.803  llega un aviso (bien): contesta 201
16:11:38.912  llega un aviso (lento): contesta 201 dentro de 8 s
16:11:44.490  llega un aviso (lento): contesta 201 dentro de 8 s
16:11:50.721  llega un aviso (lento): contesta 201 dentro de 8 s
16:11:55.984  llega un aviso (caido): contesta 503
16:12:02.083  llega un aviso (bien): contesta 201
16:12:02.126  llega un aviso (bien): contesta 201
$ pkill -f ServicioPushDePrueba; rm build/navegador.pem build/push.log
```

- **Bien**: el aviso tarda una fracción de segundo.
- **Lento**: **más de 16 segundos** para un solo aviso. Tres intentos, cada uno cortado a los 5 s, más las esperas. Sin circuit breaker, así sería cada aviso, y el consumidor de boletas estaría ese tiempo detenido.
- **Caído**: los fallos del modo lento ya contaban. Con el primer `503`, el circuito tuvo sus 5 llamadas mínimas, más de la mitad fallidas, y **se abrió**; el reintento de ese mismo aviso ya no pasó. Los siguientes avisos tardan **milisegundos**: ni se intentan (`notPermittedCalls`).
- La salud de la aplicación sigue `UP`. El componente `circuitBreakers` dice `UNKNOWN` y adentro cada circuito su estado: un servicio de push caído no es que la escuela esté caída. Con el valor por omisión (`allow-health-indicator-to-fail=true`), un circuito abierto pondría toda la aplicación en `DOWN`, y un orquestador como Kubernetes podría reiniciarla sin motivo.
- **De vuelta a bien**, pasados los 5 s, las dos llamadas de prueba salieron bien y el circuito se **cerró**. Al cerrarse empieza a contar de cero: `-1.0%` quiere decir «todavía no hay llamadas suficientes para calcular».
- En el registro del servicio de prueba se ve cada petición que de verdad llegó: las que el circuito bloqueó nunca salieron de la escuela.

> [!nota] @ConcurrencyLimit, el otro protector de Spring
> `@ConcurrencyLimit(4)` en un método permite como máximo 4 ejecuciones a la vez; las demás esperan (o, con `policy = REJECT`, fallan con `InvocationRejectedException`). Sirve para que un servicio lento no acapare todos los hilos de la aplicación: se le llama *bulkhead*, por los compartimentos de un barco que impiden que una fuga lo hunda entero. Aquí no hizo falta: el circuito ya corta a un servicio lento después de unas pocas llamadas. No se usó ni se probó en este curso.

## Las pruebas

Sin esperar segundos reales: un servicio de mentira dentro de la prueba, al que se le dicen las respuestas en orden, y esperas de 10 ms.

```java title="src/test/java/com/tunombre/escuela/avisos/ResilienciaTest.java" en="escuela@l35" fragmento
void unFalloPasajeroSeReintentaYElAvisoLlega() throws Exception {
    suscribir("lucia");
    respuestas.add(503);
    respuestas.add(503);
    despues = 201;

    assertThat(avisos.enviar(List.of(LUCIA), AVISO)).isEqualTo(1);
    // Dos 503 y al tercer intento, 201
    assertThat(peticiones).hasValue(3);
}
```

```java title="src/test/java/com/tunombre/escuela/avisos/ResilienciaTest.java" en="escuela@l35" fragmento
void conElServicioCaidoElCircuitoSeAbreYLuegoSeCierraSolo() throws Exception {
    suscribir("lucia");

    avisos.enviar(List.of(LUCIA), AVISO);   // 3 intentos, 3 fallos
    avisos.enviar(List.of(LUCIA), AVISO);   // el 4.º fallo abre el circuito: el reintento ya no pasa
    assertThat(peticiones).hasValue(4);
    assertThat(circuito.getState()).isEqualTo(CircuitBreaker.State.OPEN);

    // Abierto: ni se intenta, y no se espera nada
    long inicio = System.nanoTime();
    assertThat(avisos.enviar(List.of(LUCIA), AVISO)).isZero();
    assertThat((System.nanoTime() - inicio) / 1_000_000).isLessThan(200);
    assertThat(peticiones).hasValue(4);

    // Pasado el tiempo de espera, una llamada de prueba (medio abierto); sale bien y el circuito se cierra
    Thread.sleep(600);
    despues = 201;
    assertThat(avisos.enviar(List.of(LUCIA), AVISO)).isEqualTo(1);
    assertThat(circuito.getState()).isEqualTo(CircuitBreaker.State.CLOSED);
}
```

```java title="src/test/java/com/tunombre/escuela/avisos/ResilienciaTest.java" en="escuela@l35" fragmento
void unaRespuestaDefinitivaNiSeReintentaNiAbreElCircuito() throws Exception {
    for (int i = 0; i < 6; i++) {
        suscribir("navegador-" + i);
    }
    despues = 400;

    assertThat(avisos.enviar(List.of(LUCIA), AVISO)).isZero();

    // Una petición por suscripción, sin reintentos, y el servicio sigue «sano»
    assertThat(peticiones).hasValue(6);
    assertThat(circuito.getState()).isEqualTo(CircuitBreaker.State.CLOSED);
    assertThat(circuito.getMetrics().getNumberOfFailedCalls()).isZero();
}
```

```consola
$ ./gradlew test --tests '*ResilienciaTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
ResilienciaTest > unaRespuestaDefinitivaNiSeReintentaNiAbreElCircuito() PASSED
ResilienciaTest > unFalloPasajeroSeReintentaYElAvisoLlega() PASSED
ResilienciaTest > sinRespuestaBuenaSeRindeAlTercerIntento() PASSED
ResilienciaTest > conElServicioCaidoElCircuitoSeAbreYLuegoSeCierraSolo() PASSED
BUILD SUCCESSFUL in 11s
```

> [!resumen] En resumen
>
> Ante otro servicio, primero se decide **qué fallos son pasajeros** (`429`, `5xx`, sin respuesta) y solo esos se reintentan. Un **tiempo límite** evita esperar para siempre. `@Retryable` de Spring 7 reintenta con espera creciente y **azar**, y se activa con `@EnableResilientMethods`. Un **circuit breaker** de Resilience4j por servicio deja de llamar al que está caído y prueba de nuevo después de un rato; el reintento va por fuera del circuito. No se reintenta encima de una biblioteca que ya reintenta (como el SDK de Firebase), y la salud de la aplicación informa los circuitos sin volverse `DOWN` por un servicio ajeno.

> [!ejercicio] Retos
>
> 1. Un servicio de push puede contestar `429` con la cabecera `Retry-After: 30`. Haz que `EnvioWebPush` la lea y que ese aviso no se reintente antes de tiempo (pista: un `MethodRetryPredicate` o lanzar otra excepción).
> 2. Resilience4j también cuenta las llamadas **lentas** (`slow-call-duration-threshold`, `slow-call-rate-threshold`). Configúralo para que el circuito se abra si la mitad de las llamadas tardan más de 2 segundos, aunque terminen bien. ¿Cuándo preferirías esto a un tiempo límite más corto?
> 3. Muestra en la página de avisos de la dirección el estado de cada circuito (inyecta `CircuitBreakerRegistry` y recorre `getAllCircuitBreakers()`).
> 4. Con el circuito abierto, el aviso se pierde. Guárdalo para mandarlo cuando el circuito se cierre. ¿Dónde lo guardarías y qué pasa si la aplicación se reinicia mientras tanto?

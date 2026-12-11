---
titulo: "Vigilar la aplicación: Actuator y registros"
resumen: "Sabe si la agenda está sana y qué está haciendo: Spring Boot Actuator con `/actuator/health` (y un indicador propio), `/info`, métricas de Micrometer (y métricas propias), cambiar el nivel de los registros sin reiniciar, y registros en un archivo que rota, en formato JSON."
minutos: 30
orden: 23
---

Tu aplicación ya funciona en tu computadora. Pero cuando corra en un servidor, sin que tú la estés mirando, vas a necesitar respuestas a preguntas como estas:

- ¿Está viva? ¿Puede hablar con la base de datos?
- ¿Qué versión está corriendo?
- ¿Cuántas peticiones atiende y cuánto tarda cada una?
- ¿Qué pasó a las 3:17 de la mañana, cuando alguien dijo que "no cargaba"?

Las tres primeras las responde **Spring Boot Actuator**; la última, los **registros** (*logs*). Esta lección los prepara para producción.

## Agregar Actuator

Actuator es un *starter* más:

```kotlin title="build.gradle.kts" en="agenda@l23" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-actuator")
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
```

Y, para que sepa qué versión está corriendo, que Gradle escriba los datos de la compilación:

```kotlin title="build.gradle.kts" en="agenda@l23" fragmento
// Genera META-INF/build-info.properties: nombre, versión y fecha de compilación (los muestra /actuator/info)
springBoot {
	buildInfo()
}
```

`buildInfo()` genera, al compilar, un archivo `META-INF/build-info.properties` con el nombre, el grupo, la versión y la fecha de compilación del proyecto. Actuator lo encuentra solo.

## Los puntos de control

Actuator agrega rutas bajo `/actuator`, llamadas **puntos de control** (*endpoints*). Trae muchos, pero por seguridad solo publica `health`; los demás se eligen en `application.properties`:

```properties title="src/main/resources/application.properties" en="agenda@l23" fragmento
# Actuator: qué puntos de control se publican en /actuator (por omisión, solo health)
management.endpoints.web.exposure.include=health,info,metrics,loggers
# Los detalles de la salud (base de datos, disco, fotos…), solo para administradores
management.endpoint.health.show-details=when-authorized
management.endpoint.health.roles=ADMIN
# /actuator/info muestra también la versión de Java y el sistema operativo
management.info.java.enabled=true
management.info.os.enabled=true
```

| Punto | Qué responde |
| --- | --- |
| `/actuator/health` | Si la aplicación está sana (`UP`) o no (`DOWN`), y por qué |
| `/actuator/info` | Versión, fecha de compilación, Java y sistema operativo |
| `/actuator/metrics` | Mediciones: memoria, hilos, peticiones HTTP, conexiones a la base… |
| `/actuator/loggers` | El nivel de cada registro, y cambiarlo sin reiniciar |

Hay más (`env`, `beans`, `mappings`, `threaddump`, `heapdump`…), muy útiles para investigar, pero muestran detalles internos: publícalos solo si sabes quién puede verlos.

> [!aviso] Actuator muestra lo que un atacante quiere saber
>
> Las variables de entorno, las rutas de la aplicación o un volcado de la memoria son un regalo para quien busca cómo atacarte. Publica solo lo que necesites y protégelo con la seguridad, como se hace a continuación.

## Protegerlos

`SeguridadConfig` ya exige iniciar sesión para todo. Para Actuator, lo razonable es: la salud y la información, para cualquiera (las consultan programas que vigilan el servidor); lo demás, solo para administradores:

```java title="src/main/java/com/tunombre/agenda/config/SeguridadConfig.java" en="agenda@l23" fragmento
.authorizeHttpRequests(reglas -> reglas
    .requestMatchers("/css/**", "/error", "/login").permitAll()
    // Actuator: la salud y la información, para todos; lo demás, solo administradores
    .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
    .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN")
    .requestMatchers("/contactos/nuevo", "/contactos/*/editar", "/grupos/**").hasRole("ADMIN")
    .requestMatchers(HttpMethod.POST, "/contactos/**").hasRole("ADMIN")
    .anyRequest().authenticated())
```

- **`EndpointRequest`** reconoce las rutas de Actuator sin escribirlas a mano: si un día cambias `/actuator` por otra ruta (`management.endpoints.web.base-path`), las reglas siguen funcionando.
- `EndpointRequest.to(...)` es para puntos concretos; `toAnyEndpoint()`, para todos los demás. Como en cualquier lista de reglas, gana la primera que coincide.

Y como algunos puntos reciben `POST` desde programas, no desde formularios, se les quita la protección CSRF:

```java title="src/main/java/com/tunombre/agenda/config/SeguridadConfig.java" en="agenda@l23" fragmento
.httpBasic(withDefaults())
// Los puntos de Actuator los usan programas, no formularios: sin token CSRF
.csrf(csrf -> csrf.ignoringRequestMatchers(EndpointRequest.toAnyEndpoint()));
```

## La salud: `/actuator/health`

Spring Boot revisa por su cuenta todo lo que usa la aplicación: la base de datos, el espacio en disco, el servidor de correo, los certificados SSL. Cada revisión es un **indicador de salud**, y el estado general es `UP` solo si todos lo están.

Los detalles los ve solo un administrador (`show-details=when-authorized` y `roles=ADMIN`); los demás ven el estado y nada más.

### Un indicador propio

La agenda guarda las fotos de los contactos en una carpeta. Si no existe o no se puede escribir en ella, subir una foto fallará, y es mejor enterarse antes. Un indicador de salud es un bean que implementa `HealthIndicator`:

```java title="src/main/java/com/tunombre/agenda/monitoreo/FotosSalud.java" en="agenda@l23"
package com.tunombre.agenda.monitoreo;

import com.tunombre.agenda.config.AgendaPropiedades;
import java.nio.file.Files;
import java.nio.file.Path;
import org.springframework.boot.health.contributor.Health;
import org.springframework.boot.health.contributor.HealthIndicator;
import org.springframework.stereotype.Component;

/** Revisa que se puedan guardar fotos. Aparece en /actuator/health como "fotos". */
@Component("fotos")
public class FotosSalud implements HealthIndicator {

    private final Path carpeta;

    public FotosSalud(AgendaPropiedades propiedades) {
        this.carpeta = propiedades.fotos();
    }

    @Override
    public Health health() {
        if (Files.isDirectory(carpeta) && Files.isWritable(carpeta)) {
            return Health.up()
                    .withDetail("carpeta", carpeta.toString())
                    .withDetail("libreMB", carpeta.toFile().getUsableSpace() / 1_048_576)
                    .build();
        }
        return Health.down().withDetail("carpeta", carpeta + " no existe o no se puede escribir").build();
    }
}
```

- **`health()`** responde con `Health.up()` o `Health.down()`, más los detalles que quieras (`withDetail`).
- El **nombre del bean**, `"fotos"`, es el nombre con el que aparece en la respuesta.
- Un indicador **solo revisa**: no crea la carpeta ni arregla nada. Para eso está la persona que lo lea.

Y como en desarrollo no siempre tienes corriendo el servidor de correo de prueba, el perfil `dev` apaga ese indicador, para que no deje la salud en `DOWN` por algo que no importa:

```properties title="src/main/resources/application-dev.properties" en="agenda@l23" fragmento
# Sin servidor de correo de prueba, la salud de la agenda saldría DOWN: en desarrollo no se revisa
management.health.mail.enabled=false
```

### Probarlo

Arranca la agenda con `./gradlew bootRun --args='--spring.profiles.active=dev'` y, desde otra terminal:

```consola
$ rm -rf datos/fotos
$ curl -s http://localhost:8080/actuator/health; echo
{"groups":["liveness","readiness"],"status":"DOWN"}
$ curl -s -u admin@agenda.local:admin123 http://localhost:8080/actuator/health/fotos; echo
{"details":{"carpeta":"datos/fotos no existe o no se puede escribir"},"status":"DOWN"}
$ mkdir -p datos/fotos
$ curl -s -u admin@agenda.local:admin123 http://localhost:8080/actuator/health | jq '{status, componentes: (.components | map_values(.status))}'
{
  "status": "UP",
  "componentes": {
    "db": "UP",
    "diskSpace": "UP",
    "fotos": "UP",
    "livenessState": "UP",
    "ping": "UP",
    "readinessState": "UP",
    "ssl": "UP"
  }
}
```

- Sin iniciar sesión solo se ve el estado: `DOWN`, porque falta la carpeta de fotos.
- `/actuator/health/fotos` muestra un solo indicador, con su detalle.
- Tras crear la carpeta, todo está `UP`. El administrador recibe todos los detalles; **`jq`** (un programa para leer JSON en la terminal) aquí deja solo el estado de cada indicador.

### `liveness` y `readiness`

En la primera respuesta aparecen dos **grupos**: `liveness` y `readiness`. Son las dos preguntas que hacen los sistemas que administran aplicaciones en servidores (como Kubernetes):

- **`/actuator/health/liveness`**: ¿el programa sigue vivo? Si no, hay que reiniciarlo.
- **`/actuator/health/readiness`**: ¿puede atender peticiones ya? Mientras arranca, o si se está apagando, no; el sistema deja de mandarle tráfico sin reiniciarlo.

No los necesitas configurar: Spring Boot los mantiene al día solo.

## La información: `/actuator/info`

```consola
$ curl -s http://localhost:8080/actuator/info | jq .
{
  "build": {
    "artifact": "agenda",
    "name": "agenda",
    "time": "2026-12-11T16:33:45.628Z",
    "version": "0.0.1-SNAPSHOT",
    "group": "com.tunombre"
  },
  "java": {
    "jvm": {
      "name": "Java HotSpot(TM) 64-Bit Server VM",
      "vendor": "Oracle Corporation",
      "version": "27.0.1.1+4-22"
    },
    "runtime": {
      "name": "Java(TM) SE Runtime Environment",
      "version": "27.0.1.1+4-22"
    },
    "vendor": {
      "name": "Oracle Corporation"
    },
    "version": "27.0.1.1"
  },
  "os": {
    "arch": "aarch64",
    "name": "Mac OS X",
    "version": "27.2.1"
  }
}
```

`build` sale del archivo que genera `buildInfo()`; `java` y `os`, de las dos propiedades `management.info.*`. Cuando tengas varias copias de la aplicación en varios servidores, esto te dice al instante cuál versión corre en cada uno.

## Las métricas: `/actuator/metrics`

Actuator trae **Micrometer**, la biblioteca de métricas de Spring. Sin escribir nada, ya mide decenas de cosas:

```consola
$ curl -s -o /dev/null http://localhost:8080/login
$ curl -s -u admin@agenda.local:admin123 http://localhost:8080/actuator/metrics | jq '.names[]' | grep -E 'http.server|jvm.memory.used|jvm.threads.live|hikaricp.connections.active'
"hikaricp.connections.active"
"http.server.requests"
"jvm.memory.used"
"jvm.memory.used_after_last_gc"
"jvm.threads.live"
$ curl -s -u admin@agenda.local:admin123 "http://localhost:8080/actuator/metrics/http.server.requests?tag=uri:/login" | jq
{
  "availableTags": [
    {
      "tag": "exception",
      "values": [
        "none"
      ]
    },
    {
      "tag": "method",
      "values": [
        "GET"
      ]
    },
    {
      "tag": "error",
      "values": [
        "none"
      ]
    },
    {
      "tag": "outcome",
      "values": [
        "SUCCESS"
      ]
    },
    {
      "tag": "status",
      "values": [
        "200"
      ]
    }
  ],
  "baseUnit": "seconds",
  "measurements": [
    {
      "statistic": "COUNT",
      "value": 1.0
    },
    {
      "statistic": "TOTAL_TIME",
      "value": 0.141994125
    },
    {
      "statistic": "MAX",
      "value": 0.141994125
    }
  ],
  "name": "http.server.requests"
}
$ curl -s -o /dev/null -w "%{http_code}\n" -u lectora@agenda.local:lectora123 http://localhost:8080/actuator/metrics
403
```

- La lista completa da los **nombres** de las métricas; cada nombre es una ruta con sus valores.
- `http.server.requests` mide cada petición: cuántas (`COUNT`), cuánto tardaron en total (`TOTAL_TIME`, en segundos) y la más lenta (`MAX`). Con `?tag=` se filtra, por ruta, método, código de respuesta…
- La lectora no es administradora: `403`.

### Métricas propias

Las métricas más útiles suelen ser las de tu negocio: cuántos contactos hay, cuántos correos salieron. Micrometer tiene varios tipos de **medidores** (*meters*); los dos más comunes son:

- **Contador** (`Counter`): un número que solo sube. "Correos enviados".
- **Medidor de valor** (`Gauge`): un valor que se lee en el momento. "Contactos guardados".

Un medidor de valor se registra una vez y Micrometer lo consulta cada vez que alguien pide la métrica:

```java title="src/main/java/com/tunombre/agenda/monitoreo/MetricasAgenda.java" en="agenda@l23"
package com.tunombre.agenda.monitoreo;

import com.tunombre.agenda.repositorio.ContactoRepositorio;
import io.micrometer.core.instrument.Gauge;
import io.micrometer.core.instrument.MeterRegistry;
import org.springframework.stereotype.Component;

/** Métricas propias de la agenda, además de las que Spring Boot ya mide solo. */
@Component
public class MetricasAgenda {

    public MetricasAgenda(MeterRegistry registro, ContactoRepositorio contactos) {
        // Un "medidor": cada vez que alguien consulta la métrica, cuenta los contactos en ese momento
        Gauge.builder("agenda.contactos", contactos, ContactoRepositorio::count)
                .description("Contactos guardados en la agenda")
                .register(registro);
    }
}
```

`MeterRegistry` es el **registro de métricas**, el bean donde viven todas. `Gauge.builder` recibe el nombre, el objeto a consultar y la función que lo consulta.

Un contador se pide al registro donde ocurre lo que se cuenta. En `CorreoServicio`, cada vez que un correo sale bien o falla:

```java title="src/main/java/com/tunombre/agenda/servicio/CorreoServicio.java" en="agenda@l23" fragmento
    cartero.send(mensaje);
    metricas.counter("agenda.correos", "resultado", "enviado").increment();
} catch (MailException e) {
    metricas.counter("agenda.correos", "resultado", "fallido").increment();
```

`metricas.counter(nombre, etiqueta, valor)` devuelve el contador con ese nombre y esa **etiqueta** (*tag*), y lo crea la primera vez. Con la etiqueta `resultado`, una sola métrica cuenta los enviados y los fallidos por separado, como `http.server.requests` lo hace con `uri`. (`MeterRegistry` llega por el constructor, como cualquier dependencia.)

```consola
$ curl -s -u admin@agenda.local:admin123 http://localhost:8080/actuator/metrics/agenda.contactos; echo
{"availableTags":[],"description":"Contactos guardados en la agenda","measurements":[{"statistic":"VALUE","value":12.0}],"name":"agenda.contactos"}
```

> [!nota] ¿Y quién lee las métricas?
>
> Consultarlas a mano sirve para aprender. En producción, un sistema de monitoreo (Prometheus es el más usado) las pide cada pocos segundos, las guarda y dibuja gráficas con alertas ("avísame si las peticiones tardan más de un segundo"). Para él existe el registro `micrometer-registry-prometheus`, que agrega el punto `/actuator/prometheus` en el formato que entiende. Tu código no cambia.

## Los registros

Desde el módulo de archivos usas **SLF4J** (`log.info(...)`) y la consola. En un servidor, la consola no la ve nadie: los registros tienen que ir a un archivo, y ese archivo no puede crecer para siempre.

```properties title="src/main/resources/application.properties" en="agenda@l23" fragmento
# Los registros, además de en la consola, en un archivo que se rota al llegar a 10 MB (se guardan 14)
logging.file.name=registros/agenda.log
logging.logback.rollingpolicy.max-file-size=10MB
logging.logback.rollingpolicy.max-history=14
# En el archivo, cada registro es una línea de JSON (formato ECS): fácil de buscar con otras herramientas
logging.structured.format.file=ecs
```

- **`logging.file.name`**: además de la consola, escribe en ese archivo (la carpeta se crea sola; agrégala a `.gitignore`).
- **`rollingpolicy`**: cuando el archivo llega a 10 MB, se renombra (`agenda.log.2026-12-11.0.gz`, comprimido) y se empieza otro; se conservan los de los últimos 14 días. Es la **rotación** de registros.
- **`logging.structured.format.file=ecs`**: en el archivo, cada registro es una línea de **JSON** en formato ECS (el de Elastic). Para una persona, la consola se lee mejor; para un programa que busca, filtra y cuenta registros, el JSON es mucho mejor. También existen `logstash` y `gelf`, para otras herramientas.

```consola
$ curl -s -o /dev/null -u admin@agenda.local:admin123 http://localhost:8080/contactos
$ grep '"logger":"org.hibernate.SQL"' registros/agenda.log | tail -1 | jq .
{
  "@timestamp": "2026-12-11T16:34:11.568403Z",
  "log": {
    "level": "DEBUG",
    "logger": "org.hibernate.SQL"
  },
  "process": {
    "pid": 8371,
    "thread": {
      "name": "tomcat-handler-1"
    }
  },
  "service": {
    "name": "agenda"
  },
  "message": "select count(c1_0.id) from contactos c1_0",
  "ecs": {
    "version": "8.11"
  }
}
```

Cada registro trae la fecha en UTC, el nivel, quién lo escribió, el hilo, el nombre de la aplicación (de `spring.application.name`) y el mensaje. Con eso, responder "¿qué pasó a las 3:17?" es una búsqueda.

### Cambiar el nivel sin reiniciar

En producción los registros de depuración (`DEBUG`) están apagados, porque son muchísimos. Pero cuando algo falla, son justo los que quieres ver. Con `/actuator/loggers` cambias el nivel **mientras la aplicación corre**:

```consola
$ curl -s -u admin@agenda.local:admin123 http://localhost:8080/actuator/loggers/org.hibernate.SQL; echo
{"configuredLevel":"DEBUG","effectiveLevel":"DEBUG"}
$ curl -s -o /dev/null -w "%{http_code}\n" -u admin@agenda.local:admin123 -H "Content-Type: application/json" -d '{"configuredLevel":"INFO"}' http://localhost:8080/actuator/loggers/org.hibernate.SQL
204
$ curl -s -u admin@agenda.local:admin123 http://localhost:8080/actuator/loggers/org.hibernate.SQL; echo
{"configuredLevel":"INFO","effectiveLevel":"INFO"}
```

- Un `GET` dice el nivel configurado y el efectivo (el que hereda de su paquete si no tiene uno propio).
- Un `POST` con `{"configuredLevel": "..."}` lo cambia: `204 No Content` significa "hecho, no hay nada que responder". Con `null` vuelve al de la configuración.
- El cambio dura hasta que la aplicación se reinicia. Para que sea permanente, va en `application.properties`.

Con el perfil `dev`, el SQL de Hibernate se registra en `DEBUG`; después del `POST`, deja de aparecer, sin reiniciar nada.

> [!resumen] En resumen
>
> **Spring Boot Actuator** (`spring-boot-starter-actuator`) publica puntos de control en `/actuator`; se eligen con `management.endpoints.web.exposure.include` y se protegen con `EndpointRequest` en la seguridad. `health` reúne los **indicadores de salud** (base de datos, disco, correo, y los tuyos con `HealthIndicator`), con grupos `liveness` y `readiness`; `info` muestra la versión (`springBoot { buildInfo() }`), Java y el sistema; `metrics` expone las mediciones de **Micrometer**, y las propias se crean con `MeterRegistry` (`counter`, `Gauge.builder`). Los registros van a un archivo con `logging.file.name`, rotan con `logging.logback.rollingpolicy.*`, salen en JSON con `logging.structured.format.file=ecs`, y su nivel se cambia en caliente con `POST /actuator/loggers/{nombre}`.

> [!ejercicio] Practica
>
> 1. Agrega un `Gauge` `agenda.grupos` con el número de grupos.
> 2. Escribe un indicador de salud `directorio` que haga una petición al directorio remoto (`DirectorioRemoto`) y responda `DOWN` si falla. Piensa: ¿conviene que la agenda se marque como no disponible porque un servicio ajeno no responde? (Pista: busca `management.endpoint.health.group` para dejarlo fuera de `readiness`.)
> 3. Cambia `logging.structured.format.file` por `logging.structured.format.console=ecs` y mira cómo se ve la consola. ¿Cuándo preferirías una u otra?
> 4. Sube el nivel de `com.tunombre.agenda` a `TRACE` con `/actuator/loggers`, usa la agenda y vuelve a ponerlo en `null`.

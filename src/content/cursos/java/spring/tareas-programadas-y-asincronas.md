---
titulo: "Tareas programadas y en segundo plano"
resumen: "Ejecuta código a una hora fija con `@Scheduled` (expresiones cron, `fixedRate`, `fixedDelay`) y sin hacer esperar a nadie con `@Async`. La agenda felicitará sola a los cumpleañeros cada mañana y mandará los correos del botón en otro hilo."
minutos: 22
orden: 20
---

Hasta ahora, todo el código de la agenda se ejecuta porque **alguien hizo una petición**. Pero hay trabajo que no espera a nadie: mandar recordatorios cada mañana, limpiar archivos viejos cada noche, revisar algo cada cinco minutos. Y hay trabajo que alguien pide pero que no necesita esperar, como mandar un correo. Spring tiene una anotación para cada caso:

- **`@Scheduled`**: este método se ejecuta **solo**, según un horario.
- **`@Async`**: este método se ejecuta **en otro hilo**; quien lo llama sigue sin esperar el resultado.

## Encenderlas

Las dos se activan con una anotación en una clase de configuración:

```java title="src/main/java/com/tunombre/agenda/config/TareasConfig.java" en="agenda@l20"
package com.tunombre.agenda.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableAsync;
import org.springframework.scheduling.annotation.EnableScheduling;

/** Enciende @Scheduled (tareas con horario) y @Async (métodos en segundo plano). */
@Configuration
@EnableScheduling
@EnableAsync
public class TareasConfig {
}
```

Sin `@EnableScheduling`, los `@Scheduled` no hacen nada (y no hay ningún aviso: simplemente nunca se ejecutan). Lo mismo pasa con `@EnableAsync` y `@Async`.

## @Scheduled: felicitaciones cada mañana

```java title="src/main/java/com/tunombre/agenda/tareas/FelicitacionesDiarias.java" en="agenda@l20"
package com.tunombre.agenda.tareas;

import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.servicio.ContactoServicio;
import com.tunombre.agenda.servicio.CorreoServicio;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.MailException;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Cada mañana, felicita por correo a los cumpleañeros del día. */
@Component
public class FelicitacionesDiarias {

    private static final Logger log = LoggerFactory.getLogger(FelicitacionesDiarias.class);

    private final ContactoServicio contactos;
    private final CorreoServicio correos;

    public FelicitacionesDiarias(ContactoServicio contactos, CorreoServicio correos) {
        this.contactos = contactos;
        this.correos = correos;
    }

    @Scheduled(cron = "${agenda.felicitaciones.cron}")
    public void felicitarALosCumpleaneros() {
        List<Contacto> cumpleaneros = contactos.cumpleanerosDeHoy().stream()
                .filter(contacto -> contacto.getCorreo() != null)
                .toList();
        log.info("Cumpleañeros de hoy con correo: {}", cumpleaneros.size());
        for (Contacto contacto : cumpleaneros) {
            try {
                correos.felicitar(contacto);
            } catch (MailException e) {
                // CorreoServicio ya lo registró; que una falla no impida felicitar a los demás
            }
        }
    }
}
```

Es un `@Component` como cualquier otro, en un paquete nuevo, `tareas`. El método:

- **No recibe parámetros ni devuelve nada**: nadie lo llama, así que no hay a quién pasarle datos ni a quién devolverlos.
- Pide los cumpleañeros del día a `ContactoServicio`, que ganó una consulta nueva:

```java title="src/main/java/com/tunombre/agenda/repositorio/ContactoRepositorio.java" en="agenda@l20" fragmento
List<Contacto> cumpleanerosDelMes(int mes);

@Query("""
        SELECT c FROM Contacto c
        WHERE EXTRACT(MONTH FROM c.cumpleanos) = :mes AND EXTRACT(DAY FROM c.cumpleanos) = :dia
        ORDER BY c.nombre
        """)
List<Contacto> cumpleanerosDelDia(int mes, int dia);
```

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l20" fragmento
public List<Contacto> cumpleanerosDeHoy() {
    LocalDate hoy = LocalDate.now(reloj);
    return repositorio.cumpleanerosDelDia(hoy.getMonthValue(), hoy.getDayOfMonth());
}
```

- Atrapa la `MailException` de cada correo: si uno falla, los demás se mandan igual. Y si el método entero lanza una excepción, Spring la registra y lo vuelve a ejecutar en su siguiente turno: una tarea que falla no detiene las demás.

### El horario: una expresión cron

El horario está en una propiedad, para cambiarlo sin tocar el código:

```properties title="src/main/resources/application.properties" en="agenda@l20" fragmento
# Cuándo se felicita a los cumpleañeros: segundo minuto hora día mes día-de-la-semana (a las 8:00 cada día)
agenda.felicitaciones.cron=0 0 8 * * *
```

Una expresión **cron** de Spring tiene **seis** campos (los cron de Linux tienen cinco: no llevan segundos):

```texto
┌──────── segundo (0-59)
│ ┌────── minuto (0-59)
│ │ ┌──── hora (0-23)
│ │ │ ┌── día del mes (1-31)
│ │ │ │ ┌ mes (1-12 o JAN-DEC)
│ │ │ │ │ ┌ día de la semana (0-7 o MON-SUN; 0 y 7 son domingo)
0 0 8 * * *
```

`*` significa "cualquiera". Algunos ejemplos:

| Expresión | Cuándo |
| --- | --- |
| `0 0 8 * * *` | Todos los días a las 8:00 |
| `0 30 7 * * MON-FRI` | De lunes a viernes a las 7:30 |
| `0 0 */2 * * *` | Cada dos horas, en punto |
| `*/5 * * * * *` | Cada 5 segundos |
| `0 0 0 1 * *` | El día 1 de cada mes, a medianoche |

La hora es la de la **zona horaria del servidor**. Si tu servidor está en otro país (o en UTC, como casi todos los de la nube), indica la tuya: `@Scheduled(cron = "…", zone = "America/Mexico_City")`.

### Otras formas: cada cierto tiempo

Si no importa la hora exacta, sino la frecuencia:

```java
@Scheduled(fixedRate = 5, timeUnit = TimeUnit.MINUTES)    // cada 5 minutos, contados desde que empezó la anterior
@Scheduled(fixedDelay = 5, timeUnit = TimeUnit.MINUTES)   // 5 minutos después de que terminó la anterior
@Scheduled(fixedDelay = 5, initialDelay = 1, timeUnit = TimeUnit.MINUTES)   // la primera, 1 minuto después de arrancar
```

La diferencia importa si la tarea tarda: con `fixedDelay`, nunca se enciman dos ejecuciones.

### Probarlo sin esperar a mañana

Para no esperar a las 8:00, arranca la agenda con otro horario, desde una variable de entorno (recuerda: `AGENDA_FELICITACIONES_CRON` equivale a `agenda.felicitaciones.cron`), con un servidor de correo de prueba corriendo (Mailpit o el de Python de la lección anterior):

```consola
$ AGENDA_FELICITACIONES_CRON='*/5 * * * * *' ./gradlew bootRun --args='--spring.profiles.active=dev'
```

Y en otra terminal, haz que tres contactos cumplan años hoy:

```consola
$ psql -U curso -d agenda -c "UPDATE contactos SET cumpleanos = make_date(1990, extract(month FROM current_date)::int, extract(day FROM current_date)::int) WHERE nombre IN ('Ana Pérez', 'Fernando Castro', 'Luis Gómez')"
UPDATE 3
$ sleep 11
```

En el registro de la agenda, cada 5 segundos:

```consola
$ ./gradlew bootRun
…
2026-12-10T16:13:05.020-06:00  INFO 30156 --- [agenda] [   scheduling-2] c.t.agenda.tareas.FelicitacionesDiarias  : Cumpleañeros de hoy con correo: 1
2026-12-10T16:13:05.140-06:00  INFO 30156 --- [agenda] [   scheduling-2] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a jorge@ejemplo.com
2026-12-10T16:13:10.013-06:00  INFO 30156 --- [agenda] [   scheduling-3] c.t.agenda.tareas.FelicitacionesDiarias  : Cumpleañeros de hoy con correo: 3
2026-12-10T16:13:10.028-06:00  INFO 30156 --- [agenda] [   scheduling-3] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a ana@ejemplo.com
2026-12-10T16:13:10.040-06:00  INFO 30156 --- [agenda] [   scheduling-3] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a jorge@ejemplo.com
2026-12-10T16:13:10.052-06:00  INFO 30156 --- [agenda] [   scheduling-3] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a luis@ejemplo.com
2026-12-10T16:13:15.011-06:00  INFO 30156 --- [agenda] [   scheduling-4] c.t.agenda.tareas.FelicitacionesDiarias  : Cumpleañeros de hoy con correo: 3
2026-12-10T16:13:15.031-06:00  INFO 30156 --- [agenda] [   scheduling-4] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a ana@ejemplo.com
2026-12-10T16:13:15.043-06:00  INFO 30156 --- [agenda] [   scheduling-4] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a jorge@ejemplo.com
2026-12-10T16:13:15.054-06:00  INFO 30156 --- [agenda] [   scheduling-4] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a luis@ejemplo.com
```

La primera vuelta fue antes del `UPDATE`, y ya había un cumpleañero: Jorge. En los datos de ejemplo, su cumpleaños es el 10 de diciembre, el día en que se generó esta salida (a ti, según el día, te saldrá él, otro o nadie). Desde la segunda vuelta son tres: Ana, Jorge y Luis. Fernando no recibe nada porque no tiene correo. Fíjate en el nombre del hilo, entre corchetes: **`scheduling-2`**, **`scheduling-3`**… Las tareas no corren en los hilos de Tomcat, sino en los del **programador de tareas** (*task scheduler*) de Spring.

> [!aviso] Con varias copias de la aplicación
>
> Si algún día ejecutas **dos copias** de la agenda (para repartir las visitas), las dos felicitarán: cada una tiene su propio programador. La solución habitual es la biblioteca **ShedLock**, que usa una tabla de la base de datos como candado para que solo una copia ejecute cada tarea.

## @Async: que el botón no espere

Mandar un correo puede tardar segundos, y mientras, la persona que hizo clic en "Enviar felicitación" ve el navegador cargando. Con `@Async`, el envío pasa a otro hilo:

```java title="src/main/java/com/tunombre/agenda/servicio/CorreoServicio.java" en="agenda@l20" fragmento
/** Como felicitar, pero en otro hilo: quien lo llama no espera a que el correo salga. */
@Async
public void felicitarEnSegundoPlano(Contacto contacto) {
    try {
        felicitar(contacto);
    } catch (MailException e) {
        // enviar() ya lo registró, y no hay a quién avisarle
    }
}
```

Y el controlador ahora solo revisa que haya correo, lanza el envío y responde:

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l20" fragmento
@PostMapping("/{id}/felicitar")
public String felicitar(@PathVariable Long id, RedirectAttributes redireccion) {
    Contacto contacto = contactos.obtener(id);
    if (contacto.getCorreo() == null) {
        redireccion.addFlashAttribute("aviso", contacto.getNombre() + " no tiene correo");
    } else {
        correos.felicitarEnSegundoPlano(contacto);
        redireccion.addFlashAttribute("aviso", "Enviando la felicitación a " + contacto.getCorreo());
    }
    return "redirect:/contactos/" + id;
}
```

Cómo funciona: `CorreoServicio` llega al controlador envuelto en un **proxy** (el mismo mecanismo de `@Transactional`). Cuando el controlador llama a `felicitarEnSegundoPlano`, el proxy no ejecuta el método: le entrega el trabajo a un **ejecutor de tareas** (*task executor*) y regresa de inmediato.

```consola
$ curl -s -u admin@agenda.local:admin123 -c galletas.txt http://localhost:8080/contactos/1 | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4 > token.txt
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -c galletas.txt -o /dev/null -w "%{http_code} en %{time_total} s\n" -d "_csrf=$(cat token.txt)" http://localhost:8080/contactos/1/felicitar
302 en 0.099547 s
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt http://localhost:8080/contactos/1 | grep 'class="aviso"'
    <p class="aviso">Enviando la felicitación a ana@ejemplo.com</p>
```

```consola
$ ./gradlew bootRun
…
2026-12-10T16:13:22.172-06:00  INFO 30196 --- [agenda] [         task-1] c.t.agenda.servicio.CorreoServicio       : Felicitación enviada a ana@ejemplo.com
```

El correo se mandó en el hilo **`task-1`**, no en el de la petición. Como la agenda usa hilos virtuales (`spring.threads.virtual.enabled=true`), cada tarea asíncrona obtiene un hilo virtual nuevo: no hay que configurar cuántos.

Las reglas de `@Async` (las mismas que las de `@Transactional`, por el proxy):

- **Solo funciona llamado desde otro bean.** Si `CorreoServicio` llamara a su propio `felicitarEnSegundoPlano`, no pasaría por el proxy y se ejecutaría en el mismo hilo, sin aviso.
- El método debe ser **público**.
- Devuelve **`void`** o un **`CompletableFuture<T>`** (si quien lo llama necesita el resultado después).
- Las excepciones de un método `void` no le llegan a nadie: Spring solo las registra. Por eso `felicitarEnSegundoPlano` decide qué hacer con ellas.
- El precio: ya no puedes decirle a la persona si el correo salió. El aviso cambió de "Se envió" a "Enviando". Es un cambio de diseño, no solo técnico.

> [!nota] Una entidad en otro hilo
>
> `felicitarEnSegundoPlano` recibe un `Contacto` que se leyó en otra transacción, ya cerrada. Leer su nombre y su correo funciona, porque ya están cargados; pero tocar `getGrupo()` (que es `LAZY`) lanzaría la `LazyInitializationException` que conociste en la lección de relaciones. Si una tarea asíncrona necesita más datos, pásale el **id** y que los lea ella, en su propia transacción.

> [!resumen] En resumen
>
> `@EnableScheduling` y `@EnableAsync` (en una clase `@Configuration`) encienden las dos anotaciones. `@Scheduled(cron = "seg min hora día mes día-semana")` ejecuta un método `void` sin parámetros según un horario (en la zona del servidor, o la de `zone`), y `fixedRate`/`fixedDelay` lo hacen cada cierto tiempo; corren en los hilos `scheduling-N`. `@Async` ejecuta un método público en otro hilo (`task-N`) cuando se llama desde otro bean; devuelve `void` o `CompletableFuture`, y sus excepciones solo se registran.

> [!ejercicio] Practica
>
> 1. Agrega una tarea que cada noche a las 3:00 borre de `datos/fotos` los archivos que ya no pertenecen a ningún contacto.
> 2. Cambia la felicitación diaria para que se ejecute a las 9:00, pero solo de lunes a viernes.
> 3. Escribe una tarea con `fixedRate` de 10 segundos que tarde 15 (usa `Thread.sleep`). ¿Cada cuánto aparece en el registro? Cámbiala a `fixedDelay` y compara.
> 4. Haz que `felicitarEnSegundoPlano` devuelva `CompletableFuture<Boolean>` (`true` si salió) y, en una prueba con `jshell` o un `main`, espera su resultado con `join()`.

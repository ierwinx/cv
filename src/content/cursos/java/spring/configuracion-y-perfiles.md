---
titulo: "Configuración y perfiles"
resumen: "Ajusta Spring con `application.properties`: hilos virtuales, idioma y sesión. Crea tus propias propiedades con un *record* `@ConfigurationProperties` validado, separa ambientes con perfiles (`application-dev.properties`) y cambia cualquier valor con variables de entorno sin recompilar."
minutos: 18
orden: 8
---

Casi todo en Spring Boot se ajusta con **propiedades**: el puerto, la base de datos, el idioma, el nivel de los registros. Y tu aplicación también puede tener las suyas. La regla de oro es la misma del módulo de archivos: lo que cambia entre ambientes (tu computadora, el servidor de pruebas, producción) va en la configuración, no en el código.

## `application.properties`

```properties title="src/main/resources/application.properties" en="agenda@l08"
spring.application.name=agenda

# La sesión viaja solo en una cookie, nunca pegada a la URL (;jsessionid=…)
server.servlet.session.tracking-modes=cookie

# Un hilo virtual por petición
spring.threads.virtual.enabled=true

# Fechas y mensajes siempre en español de México, sin importar el navegador
spring.web.locale=es_MX
spring.web.locale-resolver=fixed

# Propiedades propias de la aplicación (las lee AgendaPropiedades)
agenda.nombre=Mi agenda
agenda.contactos-por-pagina=10
```

- **`spring.threads.virtual.enabled=true`** hace que Tomcat atienda cada petición en un **hilo virtual**, como hiciste con `HttpServer`. Con Java 21 o más nuevo, actívalo siempre.
- **`spring.web.locale`** y **`spring.web.locale-resolver=fixed`** fijan el idioma de toda la aplicación (fechas de `#temporals`, mensajes de validación) en español de México, sin importar lo que pida el navegador. Si quisieras respetar el idioma de cada visitante, quitarías estas dos líneas.
- Las que empiezan con **`agenda.`** son **propias**: Spring no las conoce, las va a leer tu código.

La lista completa de propiedades de Spring Boot está en su documentación ("Common Application Properties"), y tu editor las autocompleta.

## Tus propias propiedades

Para leer las propiedades `agenda.*`, declara un *record* con un componente por propiedad:

```java title="src/main/java/com/tunombre/agenda/config/AgendaPropiedades.java" en="agenda@l08"
package com.tunombre.agenda.config;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Las propiedades que empiezan con "agenda." en application.properties. */
@ConfigurationProperties("agenda")
@Validated
public record AgendaPropiedades(
        @NotBlank String nombre,
        @Min(1) @Max(100) int contactosPorPagina) {}
```

- **`@ConfigurationProperties("agenda")`** dice que sus componentes salen de las propiedades que empiezan con `agenda.`. El nombre se adapta solo: `agenda.contactos-por-pagina` (el estilo de las propiedades, con guiones) llena `contactosPorPagina`.
- **`@Validated`** con anotaciones de validación revisa los valores **al arrancar**. Si alguien configura algo inválido, la aplicación no arranca, en lugar de fallar más tarde.
- Spring convierte los tipos: `int`, `boolean`, `Duration` (`30s`, `5m`), `DataSize` (`10MB`), listas, `Path`…

Para que Spring encuentre estos *records*, agrega **`@ConfigurationPropertiesScan`** a la clase principal:

```java title="src/main/java/com/tunombre/agenda/AgendaApplication.java" en="agenda@l08"
package com.tunombre.agenda;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class AgendaApplication {

	public static void main(String[] args) {
		SpringApplication.run(AgendaApplication.class, args);
	}

}
```

Ahora `AgendaPropiedades` es un bean más, y se pide en el constructor como cualquier otro:

```java title="src/main/java/com/tunombre/agenda/controlador/InicioControlador.java" en="agenda@l08"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.config.AgendaPropiedades;
import com.tunombre.agenda.servicio.ContactoServicio;
import java.time.Clock;
import java.time.LocalDate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class InicioControlador {

    private static final Logger log = LoggerFactory.getLogger(InicioControlador.class);

    private final ContactoServicio contactos;
    private final Clock reloj;
    private final AgendaPropiedades propiedades;

    public InicioControlador(ContactoServicio contactos, Clock reloj, AgendaPropiedades propiedades) {
        this.contactos = contactos;
        this.reloj = reloj;
        this.propiedades = propiedades;
    }

    @GetMapping("/")
    public String inicio(Model modelo) {
        int total = contactos.total();
        log.debug("Página de inicio con {} contactos", total);
        modelo.addAttribute("titulo", propiedades.nombre());
        modelo.addAttribute("hoy", LocalDate.now(reloj));
        modelo.addAttribute("total", total);
        return "inicio";
    }
}
```

El controlador también estrenó un **registro** (*logger*) con SLF4J, la fachada de registros que usa Spring. `log.debug(…)` escribe un mensaje de nivel `DEBUG`; el `{}` se reemplaza por el valor, y solo se arma el texto si ese nivel está activo. Por defecto, Spring muestra de `INFO` para arriba, así que este mensaje no aparece… hasta que actives el perfil de desarrollo.

> [!nota] `@Value`
>
> Para una sola propiedad suelta existe `@Value("${agenda.nombre}") String nombre` en un parámetro del constructor. Funciona, pero en cuanto tienes dos o tres propiedades relacionadas, un *record* con `@ConfigurationProperties` es más claro, se valida y se autocompleta.

## Perfiles

Un **perfil** es un nombre (`dev`, `prod`, `test`…) que activa configuración extra. Las propiedades del perfil `dev` van en `application-dev.properties`, junto a la principal:

```properties title="src/main/resources/application-dev.properties" en="agenda@l08"
# Perfil "dev": se activa con --spring.profiles.active=dev o SPRING_PROFILES_ACTIVE=dev
agenda.nombre=Mi agenda (desarrollo)
logging.level.com.tunombre.agenda=DEBUG
```

Las propiedades del perfil **se suman** a las de `application.properties` y, si se repiten, **ganan**. Sin perfil:

```consola
$ curl -s http://localhost:8080/ | grep "<h1>"
    <h1>Mi agenda</h1>
```

```consola
$ ./gradlew bootRun
…
2026-12-10T12:32:41.553-06:00  INFO 19851 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : No active profile set, falling back to 1 default profile: "default"
```

Con el perfil `dev`, pasando un argumento a la aplicación:

```consola
$ curl -s http://localhost:8080/ | grep "<h1>"
    <h1>Mi agenda (desarrollo)</h1>
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T12:32:44.201-06:00  INFO 19880 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : The following 1 profile is active: "dev"
2026-12-10T12:32:44.938-06:00 DEBUG 19880 --- [agenda] [omcat-handler-1] c.t.a.controlador.InicioControlador      : Página de inicio con 3 contactos
```

El nombre cambió y apareció el mensaje `DEBUG`, porque el perfil subió el nivel de registro de tu paquete. Lo típico:

- **`dev`**: registros detallados, la base de datos de tu computadora, correos a un servidor de prueba.
- **`prod`**: la base de datos real (con la contraseña desde una variable de entorno), registros a archivo, caché de plantillas.

También se puede activar con la variable de entorno `SPRING_PROFILES_ACTIVE=dev`, que es como se hace en un servidor.

## Variables de entorno

**Cualquier** propiedad se puede cambiar con una variable de entorno, sin tocar los archivos: se escribe en mayúsculas, con `_` en lugar de puntos y sin guiones. `agenda.nombre` es `AGENDA_NOMBRE`; `spring.datasource.password` es `SPRING_DATASOURCE_PASSWORD`; `agenda.contactos-por-pagina` es `AGENDA_CONTACTOSPORPAGINA`.

```consola
$ AGENDA_NOMBRE="Agenda de la oficina" ./gradlew bootRun
```

```consola
$ curl -s http://localhost:8080/ | grep "<h1>"
    <h1>Agenda de la oficina</h1>
```

Y si el valor no pasa la validación, la aplicación no arranca y dice exactamente qué, cuánto y de dónde vino:

```consola
$ AGENDA_CONTACTOSPORPAGINA=500 ./gradlew bootRun
…
***************************
APPLICATION FAILED TO START
***************************

Description:

Binding to target com.tunombre.agenda.config.AgendaPropiedades failed:

    Property: agenda.contactosPorPagina
    Value: "500"
    Origin: System Environment Property "AGENDA_CONTACTOSPORPAGINA"
    Reason: debe ser menor que o igual a 100
```

(En Windows, en PowerShell, la variable se define antes con `$env:AGENDA_NOMBRE = "Agenda de la oficina"`.)

### Quién gana

Cuando una propiedad está en varios lugares, gana la de más arriba en esta lista (es un resumen; la lista completa es más larga):

1. Argumentos de la línea de comandos (`--agenda.nombre=…`)
2. Variables de entorno (`AGENDA_NOMBRE`)
3. `application-{perfil}.properties`
4. `application.properties`

Así, el archivo trae valores razonables para desarrollar, y cada servidor ajusta lo suyo con variables de entorno. Las **contraseñas** nunca van en los archivos que subes a git: van en variables de entorno.

> [!consejo] ¿`.properties` o `.yml`?
>
> Spring también acepta `application.yml`, con la misma información en formato YAML (anidado con sangrías). Son equivalentes; el curso usa `.properties` porque es más difícil equivocarse con los espacios. Si un tutorial usa YAML, `agenda:` + `  nombre: Mi agenda` es `agenda.nombre=Mi agenda`.

> [!resumen] En resumen
>
> `application.properties` configura Spring (hilos virtuales, idioma, sesión…) y tus propias propiedades. Un *record* con `@ConfigurationProperties("prefijo")` y `@Validated` las lee y valida al arrancar (con `@ConfigurationPropertiesScan` en la clase principal). Los perfiles agregan `application-{perfil}.properties`, activados con `--spring.profiles.active` o `SPRING_PROFILES_ACTIVE`. Las variables de entorno (`AGENDA_NOMBRE`) y los argumentos ganan sobre los archivos: así se configura cada servidor sin recompilar.

> [!ejercicio] Practica
>
> 1. Agrega la propiedad `agenda.bienvenida` (un texto) y muéstrala en la página de inicio.
> 2. Crea un perfil `prod` que cambie el nombre y baje el registro de tu paquete a `WARN`. Arranca con los dos perfiles a la vez: `--spring.profiles.active=dev,prod`. ¿Cuál gana?
> 3. Cambia el puerto a 9000 con una variable de entorno, sin tocar ningún archivo.
> 4. Quita `spring.web.locale-resolver=fixed` y pide la página de inicio con `curl -H "Accept-Language: en" …`. ¿En qué idioma sale la fecha?

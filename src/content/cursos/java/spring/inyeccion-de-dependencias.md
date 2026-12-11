---
titulo: "Servicios e inyección de dependencias"
resumen: "Mueve los datos a un `@Service` y recíbelo en los controladores por el constructor. Qué es un bean, cómo los encuentra Spring (`@Component`, `@Service`, `@Controller`…), cómo declarar los tuyos con `@Configuration` y `@Bean`, y un `@RestController` que devuelve JSON."
minutos: 20
orden: 6
---

Ahora quieres dos cosas más: que la página de inicio diga cuántos contactos hay, y una API que devuelva los contactos en JSON. Las dos necesitan los mismos contactos que tiene `ContactoControlador`… en una lista privada. ¿Los copias en tres lugares? No: los mueves a una clase que todos compartan. Esa clase es un **servicio**, y la forma en que llega a cada controlador es la **inyección de dependencias**.

## El servicio

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l06"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.modelo.Contacto;
import java.time.LocalDate;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicLong;
import org.springframework.stereotype.Service;

/** Los contactos, por ahora en memoria. En la lección de JPA, este servicio usará la base de datos. */
@Service
public class ContactoServicio {

    private final Map<Long, Contacto> contactos = new ConcurrentHashMap<>();
    private final AtomicLong siguienteId = new AtomicLong(1);

    public ContactoServicio() {
        agregar("Ana Pérez", "222 123 4567", "ana@ejemplo.com", LocalDate.of(1990, 3, 14));
        agregar("Luis Gómez", "222 765 4321", "luis@ejemplo.com", null);
        agregar("Sofía Ruiz", "55 1234 5678", "sofia@ejemplo.com", LocalDate.of(1985, 12, 24));
    }

    public List<Contacto> listar() {
        return contactos.values().stream()
                .sorted(Comparator.comparing(Contacto::nombre))
                .toList();
    }

    public List<Contacto> buscar(String texto) {
        return listar().stream()
                .filter(c -> c.nombre().toLowerCase().contains(texto.toLowerCase()))
                .toList();
    }

    public Optional<Contacto> porId(Long id) {
        return Optional.ofNullable(contactos.get(id));
    }

    public Contacto agregar(String nombre, String telefono, String correo, LocalDate cumpleanos) {
        long id = siguienteId.getAndIncrement();
        Contacto contacto = new Contacto(id, nombre, telefono, correo, cumpleanos);
        contactos.put(id, contacto);
        return contacto;
    }

    public int total() {
        return contactos.size();
    }
}
```

- **`@Service`** le dice a Spring: "crea un objeto de esta clase y adminístralo". Ese objeto es un **bean**.
- Guarda los contactos en un `ConcurrentHashMap` y genera los `id` con un `AtomicLong`. ¿Por qué no un `HashMap` y un `long`? Porque Tomcat atiende varias peticiones **a la vez**, en hilos distintos, y todas usan **el mismo** servicio. Es exactamente el problema de los datos compartidos del módulo de concurrencia.
- No sabe nada de HTTP: ni rutas, ni `Model`, ni vistas. Solo datos y reglas.

## Pedir el servicio: por el constructor

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l06"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.servicio.ContactoServicio;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.server.ResponseStatusException;

@Controller
@RequestMapping("/contactos")
public class ContactoControlador {

    private final ContactoServicio contactos;

    public ContactoControlador(ContactoServicio contactos) {
        this.contactos = contactos;
    }

    @GetMapping
    public String lista(@RequestParam(required = false) String buscar, Model modelo) {
        modelo.addAttribute("contactos", buscar == null ? contactos.listar() : contactos.buscar(buscar));
        modelo.addAttribute("buscar", buscar);
        return "contactos/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model modelo) {
        Contacto contacto = contactos.porId(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe el contacto " + id));
        modelo.addAttribute("contacto", contacto);
        return "contactos/detalle";
    }
}
```

El controlador ya no crea ni tiene los contactos: los **pide** en su constructor. Al arrancar, Spring ve que para crear `ContactoControlador` necesita un `ContactoServicio`, busca el bean de ese tipo y se lo pasa. Tú nunca escribes `new ContactoServicio()`.

Spring crea **un solo** objeto de cada bean (se dice que son ***singletons***) y se lo da a todos los que lo pidan. Por eso los tres controladores comparten los mismos contactos.

> [!consejo] Siempre por el constructor
>
> En código viejo verás `@Autowired private ContactoServicio contactos;` sobre un campo. Funciona, pero tiene desventajas: el campo no puede ser `final`, la clase no se puede crear en una prueba sin Spring y las dependencias quedan escondidas. Con el constructor, todo es explícito y los campos son `final`. Si la clase tiene un solo constructor, ni siquiera hace falta `@Autowired`.

## Un `@RestController`

La API de contactos, en un controlador aparte:

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoApiControlador.java" en="agenda@l06"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.servicio.ContactoServicio;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/contactos")
public class ContactoApiControlador {

    private final ContactoServicio contactos;

    public ContactoApiControlador(ContactoServicio contactos) {
        this.contactos = contactos;
    }

    @GetMapping
    public List<Contacto> lista() {
        return contactos.listar();
    }

    @GetMapping("/{id}")
    public ResponseEntity<Contacto> detalle(@PathVariable Long id) {
        return ResponseEntity.of(contactos.porId(id));
    }
}
```

- **`@RestController`** es `@Controller` + `@ResponseBody`: lo que devuelven sus métodos **no** es el nombre de una vista, sino **los datos de la respuesta**, convertidos a JSON con Jackson. Sin `ObjectMapper`, sin `Content-Type`, sin `sendResponseHeaders`.
- **`ResponseEntity`** representa la respuesta completa: estado, encabezados y cuerpo. `ResponseEntity.of(optional)` responde 200 con el contacto si el `Optional` tiene algo, y 404 si está vacío.

Las APIs con Spring las verás a fondo en su propio módulo. Por ahora, fíjate en lo poco que hace falta.

## Tus propios beans: `@Configuration` y `@Bean`

`@Service` funciona para **tus** clases. ¿Y si quieres que Spring administre un objeto de una clase que no es tuya, como `java.time.Clock`? No puedes ponerle una anotación. Para eso se escribe un método que lo crea, en una clase de configuración:

```java title="src/main/java/com/tunombre/agenda/config/ConfiguracionGeneral.java" en="agenda@l06"
package com.tunombre.agenda.config;

import java.time.Clock;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class ConfiguracionGeneral {

    /** El reloj de la aplicación. En las pruebas se puede cambiar por uno fijo. */
    @Bean
    public Clock reloj() {
        return Clock.systemDefaultZone();
    }
}
```

- **`@Configuration`** marca una clase que declara beans.
- Cada método con **`@Bean`** crea uno. Spring lo llama una vez al arrancar y guarda lo que devuelve.

Ahora `InicioControlador` pide el reloj y el servicio:

```java title="src/main/java/com/tunombre/agenda/controlador/InicioControlador.java" en="agenda@l06"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.servicio.ContactoServicio;
import java.time.Clock;
import java.time.LocalDate;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class InicioControlador {

    private final ContactoServicio contactos;
    private final Clock reloj;

    public InicioControlador(ContactoServicio contactos, Clock reloj) {
        this.contactos = contactos;
        this.reloj = reloj;
    }

    @GetMapping("/")
    public String inicio(Model modelo) {
        modelo.addAttribute("titulo", "Mi agenda");
        modelo.addAttribute("hoy", LocalDate.now(reloj));
        modelo.addAttribute("total", contactos.total());
        return "inicio";
    }
}
```

¿Por qué un `Clock` en lugar de `LocalDate.now()`? Porque en una prueba podrás darle un reloj **fijo** ("hoy es 14 de marzo") y comprobar, por ejemplo, que la página felicita a Ana. Es la gran ventaja de recibir las dependencias: quien te las da puede cambiarlas.

La plantilla de inicio muestra el total:

```html title="src/main/resources/templates/inicio.html" en="agenda@l06" fragmento
<p>Tienes <a th:href="@{/contactos}" th:text="|${total} contactos|">0 contactos</a> en tu agenda.</p>
```

## Probarlo

```consola
$ curl -s http://localhost:8080/ | grep Tienes
    <p>Tienes <a href="/contactos">3 contactos</a> en tu agenda.</p>
$ curl -i http://localhost:8080/api/contactos
HTTP/1.1 200
Content-Type: application/json
Content-Length: 328
Date: Thu, 10 Dec 2026 18:28:01 GMT

[{"id":1,"nombre":"Ana Pérez","telefono":"222 123 4567","correo":"ana@ejemplo.com","cumpleanos":"1990-03-14"},{"id":2,"nombre":"Luis Gómez","telefono":"222 765 4321","correo":"luis@ejemplo.com","cumpleanos":null},{"id":3,"nombre":"Sofía Ruiz","telefono":"55 1234 5678","correo":"sofia@ejemplo.com","cumpleanos":"1985-12-24"}]
$ curl -s http://localhost:8080/api/contactos/2
{"id":2,"nombre":"Luis Gómez","telefono":"222 765 4321","correo":"luis@ejemplo.com","cumpleanos":null}
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/contactos/99
404
```

Las páginas y la API muestran los mismos contactos, porque usan el mismo bean.

## Cómo encuentra Spring tus beans

Al arrancar, `@ComponentScan` (dentro de `@SpringBootApplication`) recorre el paquete principal y sus subpaquetes buscando clases con alguna de estas anotaciones:

| Anotación | Para |
| --- | --- |
| `@Component` | Cualquier bean (las demás son casos particulares de esta) |
| `@Service` | Servicios: reglas del negocio |
| `@Repository` | Repositorios hechos a mano (traduce sus excepciones a las de Spring) |
| `@Controller`, `@RestController` | Controladores web |
| `@Configuration` | Clases que declaran beans con `@Bean` |

Todas hacen lo mismo para Spring (crear un bean); el nombre distinto dice **qué papel** tiene la clase, para quien lee el código.

Si un constructor pide algo que no es un bean, la aplicación **no arranca**. Por ejemplo, si le quitas `@Service` a `ContactoServicio`:

```consola
$ ./gradlew bootRun
…
***************************
APPLICATION FAILED TO START
***************************

Description:

Parameter 0 of constructor in com.tunombre.agenda.controlador.ContactoApiControlador required a bean of type 'com.tunombre.agenda.servicio.ContactoServicio' that could not be found.


Action:

Consider defining a bean of type 'com.tunombre.agenda.servicio.ContactoServicio' in your configuration.
```

Es uno de los errores más comunes, y el mensaje dice exactamente qué falta y quién lo pidió. Es mejor que falle al arrancar que a la mitad de una petición.

> [!resumen] En resumen
>
> Un bean es un objeto que Spring crea y administra (uno solo por tipo, compartido). Tus clases se vuelven beans con `@Service`, `@Component`, `@Controller`…; los objetos de otras clases, con métodos `@Bean` en una clase `@Configuration`. Cada clase **pide** sus dependencias en el constructor y Spring se las da: inyección de dependencias. Los servicios guardan los datos y las reglas, sin saber de HTTP; como los comparten varios hilos, deben ser seguros. `@RestController` devuelve datos en JSON en lugar de vistas.

> [!ejercicio] Practica
>
> 1. Agrega a `ContactoServicio` un método `cumpleanosDeHoy()` y muestra en `inicio.html` a quién felicitar hoy (usa el `Clock`).
> 2. Agrega `GET /api/contactos?buscar=ana` a la API, reutilizando `buscar` del servicio.
> 3. Pon un `System.out.println("Creando ContactoServicio")` en el constructor del servicio y arranca. ¿Cuántas veces aparece, si lo usan tres controladores?
> 4. Agrega un segundo método `@Bean` que devuelva otro `Clock` y arranca. Lee el error: ¿qué te pide Spring? (Pista: busca `@Primary`.)

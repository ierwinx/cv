---
titulo: "Consumir servicios web con Spring"
resumen: "Llama a otras APIs desde Spring: `RestClient` con su interfaz fluida (`get().uri().retrieve().body()`), y los clientes declarativos: una interfaz con `@HttpExchange` y `@GetExchange` que Spring implementa, registrada con `@ImportHttpServices` y configurada con `spring.http.serviceclient.*`. La agenda importará contactos de un directorio remoto."
minutos: 25
orden: 19
---

En el módulo de bases de datos y web sin frameworks consumiste servicios web con Java solito: `HttpClient` para la petición y Jackson para convertir el JSON. Funciona, pero cada llamada lleva su URL armada a mano, su verificación del código de estado y su conversión. Spring te da dos herramientas para hacerlo con menos código:

1. **`RestClient`**: un cliente HTTP con una interfaz **fluida** (encadenas métodos), que convierte el JSON solo.
2. Los **clientes declarativos**: describes la API remota como una **interfaz** de Java, con anotaciones, y Spring escribe la implementación.

En esta lección la agenda tendrá un botón **"Importar del directorio remoto"**, que trae personas de JSONPlaceholder (la API de prueba que ya conoces) y las agrega como contactos.

> [!aviso] Necesitas internet
>
> Los ejemplos llaman a `https://jsonplaceholder.typicode.com`, un servicio público de prueba.

## La dependencia

```kotlin title="build.gradle.kts" en="agenda@l19" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-mail")
	implementation("org.springframework.boot:spring-boot-starter-restclient")
	implementation("org.springframework.boot:spring-boot-starter-security")
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.thymeleaf.extras:thymeleaf-extras-springsecurity6")
	implementation("com.github.librepdf:openpdf:4.0.0")
	runtimeOnly("org.flywaydb:flyway-database-postgresql")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-mail-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

**`spring-boot-starter-restclient`** trae la configuración automática de `RestClient` y de los clientes declarativos. (Las clases en sí son de `spring-web`, que ya tenías por el starter web.)

## RestClient: la interfaz fluida

Así se lee una persona de la API, convertida directamente en un `record`:

```java
RestClient cliente = RestClient.create("https://jsonplaceholder.typicode.com");

PersonaRemota persona = cliente.get()
        .uri("/users/{id}", 1)
        .retrieve()
        .body(PersonaRemota.class);
```

- **`get()`** (o `post()`, `put()`, `delete()`…): el método HTTP.
- **`uri("/users/{id}", 1)`**: la ruta, con variables que se rellenan en orden y se codifican bien (espacios, acentos…). Se suma a la URL base.
- **`retrieve()`**: hace la petición. Si la respuesta es un error (4xx o 5xx), lanza una excepción: `HttpClientErrorException` o `HttpServerErrorException`.
- **`body(Tipo.class)`**: convierte el cuerpo con Jackson, igual que `@RequestBody` en tus controladores, pero al revés.

Para una **lista**, Java no deja escribir `List<PersonaRemota>.class` (los genéricos se borran al compilar). Se usa un `ParameterizedTypeReference`, una clase anónima que "guarda" el tipo completo:

```java
List<PersonaRemota> personas = cliente.get()
        .uri("/users")
        .retrieve()
        .body(new ParameterizedTypeReference<List<PersonaRemota>>() {});
```

Y si no quieres una excepción para ciertos códigos, **`onStatus`** decide qué hacer con ellos; **`toEntity`** devuelve el `ResponseEntity` completo, con código y encabezados:

```java
var respuesta = cliente.get()
        .uri("/users/{id}", 999)
        .retrieve()
        .onStatus(HttpStatusCode::is4xxClientError, (peticion, resp) -> {
            System.out.println("El servidor respondió " + resp.getStatusCode());
        })
        .toEntity(String.class);
System.out.println(respuesta.getStatusCode());
```

Con esos tres fragmentos en un `main`, la salida es:

```salida
PersonaRemota[id=1, name=Leanne Graham, phone=1-770-736-8031 x56442, email=Sincere@april.biz]
10 personas
El servidor respondió 404 NOT_FOUND
404 NOT_FOUND
```

Para enviar datos: `cliente.post().uri("/posts").contentType(MediaType.APPLICATION_JSON).body(objeto).retrieve().body(Respuesta.class)`. El objeto se convierte en JSON solo.

> [!consejo] Dentro de una aplicación de Spring
>
> `RestClient.create(…)` sirve para probar. En una aplicación, pide en el constructor un **`RestClient.Builder`**: Spring Boot te da uno ya configurado (con los mismos convertidores de JSON de la aplicación, y las métricas y tiempos de espera de las propiedades `spring.http.clients.*`). Lo terminas con `builder.baseUrl("…").build()`.

## Clientes declarativos: una interfaz

Si una API tiene varios puntos que usas en varios lugares, repetir `get().uri(…).retrieve()…` se vuelve ruido. La alternativa es **describir la API**:

```java title="src/main/java/com/tunombre/agenda/cliente/DirectorioRemoto.java" en="agenda@l19"
package com.tunombre.agenda.cliente;

import java.util.List;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.service.annotation.GetExchange;
import org.springframework.web.service.annotation.HttpExchange;

/** El directorio remoto, descrito como una interfaz: Spring escribe el cliente HTTP. */
@HttpExchange("/users")
public interface DirectorioRemoto {

    @GetExchange
    List<PersonaRemota> personas();

    @GetExchange("/{id}")
    PersonaRemota persona(@PathVariable long id);
}
```

Se parece mucho a un controlador, pero visto desde el otro lado:

- **`@HttpExchange("/users")`** en la interfaz: la ruta común.
- **`@GetExchange`**, `@PostExchange`, `@PutExchange`, `@DeleteExchange`… en cada método: el método HTTP y el resto de la ruta.
- **`@PathVariable`**, `@RequestParam`, `@RequestBody` y `@RequestHeader` funcionan como en los controladores, pero ahora **arman** la petición.
- El tipo que devuelve el método es el tipo al que se convierte la respuesta. También puede ser `ResponseEntity<…>`, o `void`.

Y la forma de los datos, un `record` con los nombres del JSON (los campos que no declares se ignoran):

```java title="src/main/java/com/tunombre/agenda/cliente/PersonaRemota.java" en="agenda@l19"
package com.tunombre.agenda.cliente;

/** Una persona como la devuelve el directorio remoto (JSONPlaceholder, /users). */
public record PersonaRemota(long id, String name, String phone, String email) {}
```

No escribes ninguna clase que implemente `DirectorioRemoto`: la crea Spring. Solo hay que decirle cuáles interfaces son clientes:

```java title="src/main/java/com/tunombre/agenda/config/ClientesHttpConfig.java" en="agenda@l19"
package com.tunombre.agenda.config;

import com.tunombre.agenda.cliente.DirectorioRemoto;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.service.registry.ImportHttpServices;

/** Crea un bean para cada interfaz de cliente HTTP, en el grupo "directorio" (spring.http.serviceclient.directorio.*). */
@Configuration
@ImportHttpServices(group = "directorio", types = DirectorioRemoto.class)
public class ClientesHttpConfig {
}
```

**`@ImportHttpServices`** registra un bean por cada interfaz en `types` (o por cada interfaz con `@HttpExchange` de un paquete, con `basePackages`). Las interfaces se juntan en **grupos**: todos los de un grupo hablan con el mismo servidor y comparten la configuración, que va en propiedades:

```properties title="src/main/resources/application.properties" en="agenda@l19" fragmento
# El directorio remoto (grupo "directorio" de @ImportHttpServices)
spring.http.serviceclient.directorio.base-url=https://jsonplaceholder.typicode.com
spring.http.serviceclient.directorio.connect-timeout=3s
spring.http.serviceclient.directorio.read-timeout=5s
```

- **`base-url`**: el servidor del grupo `directorio`. En otro ambiente, se cambia con una variable de entorno, sin tocar código.
- **`connect-timeout`** y **`read-timeout`**: cuánto esperar a que el servidor acepte la conexión y a que responda. **Ponlos siempre**: sin ellos, si el otro servidor se cuelga, tu petición (y el hilo que la atiende) se queda esperando para siempre.

Por dentro, el cliente declarativo usa un `RestClient`, así que los errores son las mismas excepciones: todas heredan de **`RestClientException`**.

## Usarlo: la importación

```java title="src/main/java/com/tunombre/agenda/servicio/ImportacionServicio.java" en="agenda@l19"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.cliente.DirectorioRemoto;
import com.tunombre.agenda.cliente.PersonaRemota;
import com.tunombre.agenda.formulario.ContactoFormulario;
import java.util.List;
import org.springframework.stereotype.Service;

/** Trae personas del directorio remoto y las agrega a la agenda. */
@Service
public class ImportacionServicio {

    private final DirectorioRemoto directorio;
    private final ContactoServicio contactos;

    public ImportacionServicio(DirectorioRemoto directorio, ContactoServicio contactos) {
        this.directorio = directorio;
        this.contactos = contactos;
    }

    /** Devuelve cuántos contactos nuevos se agregaron. */
    public int importar() {
        // Primero la red, fuera de cualquier transacción: no tiene caso tener una conexión
        // a la base de datos ocupada mientras esperamos a otro servidor
        List<ContactoFormulario> nuevos = directorio.personas().stream()
                .map(ImportacionServicio::comoFormulario)
                .toList();
        // Después, todo junto en una transacción (en otro bean, para que pase por su proxy)
        return contactos.agregarSiNoExisten(nuevos);
    }

    private static ContactoFormulario comoFormulario(PersonaRemota persona) {
        // "1-770-736-8031 x56442" → "1-770-736-8031": la extensión no cabe en la agenda
        String telefono = persona.phone().split(" x")[0];
        return new ContactoFormulario(persona.name(), telefono, persona.email().toLowerCase(), null, null);
    }
}
```

`DirectorioRemoto` se inyecta como cualquier bean. El servicio convierte cada `PersonaRemota` en un `ContactoFormulario` (el mismo `record` del formulario), quitando la extensión del teléfono, y se los pasa a un método nuevo de `ContactoServicio`:

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l19" fragmento
/** Agrega los que no tengan un teléfono ya registrado; devuelve cuántos agregó. */
@Transactional
public int agregarSiNoExisten(List<ContactoFormulario> nuevos) {
    int agregados = 0;
    for (ContactoFormulario datos : nuevos) {
        if (!repositorio.existsByTelefono(datos.telefono())) {
            agregar(datos);
            agregados++;
        }
    }
    return agregados;
}
```

Dos decisiones importantes:

- **La llamada a la red va fuera de la transacción.** Una transacción tiene apartada una conexión a la base de datos mientras dura; si dentro esperas 5 segundos a otro servidor, esa conexión no la puede usar nadie más. Por eso se trae todo primero y luego se guarda.
- **Importar dos veces no duplica:** solo se agregan los teléfonos que no existen. Una operación así, que da el mismo resultado si se repite, se llama **idempotente**, y es muy deseable cuando hablas con otros sistemas (si algo falla a la mitad, se puede reintentar sin miedo).

El controlador atiende el botón y convierte una falla de red en un aviso:

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l19" fragmento
@PostMapping("/importar")
public String importar(RedirectAttributes redireccion) {
    try {
        int agregados = importacion.importar();
        redireccion.addFlashAttribute("aviso", "Se importaron %d contactos".formatted(agregados));
    } catch (RestClientException e) {
        redireccion.addFlashAttribute("aviso", "No se pudo consultar el directorio remoto");
    }
    return "redirect:/contactos";
}
```

```html title="src/main/resources/templates/contactos/lista.html" en="agenda@l19" fragmento
<form method="post" th:action="@{/contactos/importar}" sec:authorize="hasRole('ADMIN')">
    <button>Importar del directorio remoto</button>
</form>
```

## Probarlo

```consola
$ curl -s -u admin@agenda.local:admin123 -c galletas.txt http://localhost:8080/contactos | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4 > token.txt
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -c galletas.txt -o /dev/null -w "%{http_code}\n" -d "_csrf=$(cat token.txt)" http://localhost:8080/contactos/importar
302
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -c galletas.txt http://localhost:8080/contactos | grep 'class="aviso"'
    <p class="aviso">Se importaron 10 contactos</p>
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -c galletas.txt -o /dev/null -d "_csrf=$(cat token.txt)" http://localhost:8080/contactos/importar; curl -s -u admin@agenda.local:admin123 -b galletas.txt http://localhost:8080/contactos | grep 'class="aviso"'
    <p class="aviso">Se importaron 0 contactos</p>
$ psql -U curso -d agenda -c "SELECT nombre, telefono, correo FROM contactos ORDER BY id DESC LIMIT 3"
          nombre          |   telefono    |         correo
--------------------------+---------------+-------------------------
 Clementina DuBuque       | 024-648-3804  | rey.padberg@karina.biz
 Glenna Reichert          | (775)976-6794 | chaim_mcdermott@dana.io
 Nicholas Runolfsdottir V | 586.493.6943  | sherwood@rosamond.me
(3 filas)
```

La primera vez se importan 10; la segunda, 0. ¿Y si el directorio no responde? Para simularlo, arranca la agenda apuntando la URL base a un puerto donde no hay nada (un argumento `--propiedad=valor` gana a `application.properties`):

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev --spring.http.serviceclient.directorio.base-url=http://localhost:9'
```

```consola
$ curl -s -u admin@agenda.local:admin123 -c galletas.txt http://localhost:8080/contactos | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4 > token.txt
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -c galletas.txt -o /dev/null -d "_csrf=$(cat token.txt)" http://localhost:8080/contactos/importar; curl -s -u admin@agenda.local:admin123 -b galletas.txt http://localhost:8080/contactos | grep 'class="aviso"'
    <p class="aviso">No se pudo consultar el directorio remoto</p>
```

## ¿Cuál uso?

| Necesitas… | Usa |
| --- | --- |
| Una o dos llamadas sueltas | `RestClient` |
| Una API con varios puntos, usada en varios lugares | Un cliente declarativo (`@HttpExchange`) |
| Un programa de Java sin Spring | `HttpClient` de Java + Jackson |

También existe **`WebClient`**, el cliente **reactivo** (de Spring WebFlux): lo verás en tutoriales, pero para una aplicación como esta, con hilos virtuales, `RestClient` es más sencillo y igual de eficiente. Y **`RestTemplate`**, el cliente antiguo, ya no se recomienda para código nuevo.

> [!resumen] En resumen
>
> `spring-boot-starter-restclient` trae `RestClient`: `get().uri("/ruta/{id}", id).retrieve().body(Tipo.class)`, con `ParameterizedTypeReference` para listas, `onStatus` para decidir qué hacer con ciertos códigos y `toEntity` para la respuesta completa; los errores son `RestClientException`. Un cliente declarativo es una interfaz con `@HttpExchange` y `@GetExchange`/`@PostExchange`…, registrada con `@ImportHttpServices(group = …, types = …)` y configurada con `spring.http.serviceclient.<grupo>.base-url`, `connect-timeout` y `read-timeout`. Las llamadas a la red van fuera de las transacciones, y conviene que las importaciones sean idempotentes.

> [!ejercicio] Practica
>
> 1. Agrega a `DirectorioRemoto` un método para `GET /users/{id}/todos` (las tareas de una persona) y muéstralas en una página.
> 2. Haz que la importación también tome la ciudad (`address.city` en el JSON): necesitarás un `record` anidado.
> 3. Con `RestClient`, manda un `POST` a `/posts` de JSONPlaceholder con un título y un cuerpo, e imprime el `id` que te devuelve.
> 4. Pon `read-timeout=1ms` y prueba la importación. ¿Qué aviso ves? ¿Qué excepción hay en el registro?

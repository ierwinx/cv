---
titulo: "Consumir la API"
resumen: "Del otro lado: un programa de Spring que usa la API con un cliente declarativo (`@HttpExchange`), pide su token, recorre todas las páginas y lee los errores como Problem Details. Y CORS, para que una página web de otro origen pueda llamarla desde el navegador."
minutos: 25
orden: 10
---

Una API se hace para que otros la usen. En esta lección te pasas al otro lado: un programa aparte, `escuela-cliente`, que entra a la API y escribe un reporte de las calificaciones reprobatorias. Y luego, lo que hace falta para que la use una página web.

## El proyecto del cliente

Un proyecto de Spring Boot sin servidor web, solo con el cliente HTTP (repasa [Consumir servicios web con Spring](/cursos/java/spring/consumir-servicios-con-spring.html)):

```consola
$ curl https://start.spring.io/starter.zip \
    -d type=gradle-project-kotlin -d language=java -d bootVersion=4.2.0 -d javaVersion=27 \
    -d groupId=com.tunombre -d artifactId=escuela-cliente -d name=escuela-cliente \
    -d description="Cliente de la API del control escolar" -d packageName=com.tunombre.escuelacliente \
    -d dependencies=spring-restclient \
    -o escuela-cliente.zip
$ unzip escuela-cliente.zip -d escuela-cliente
```

```kotlin title="build.gradle.kts" en="escuela-cliente@l10" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-restclient")
	testImplementation("org.springframework.boot:spring-boot-starter-restclient-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

## La API, como una interfaz

Con un **cliente declarativo**, la API se describe como una interfaz de Java, y Spring escribe la implementación:

```java title="src/main/java/com/tunombre/escuelacliente/EscuelaApi.java" en="escuela-cliente@l10"
package com.tunombre.escuelacliente;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.service.annotation.GetExchange;
import org.springframework.web.service.annotation.HttpExchange;
import org.springframework.web.service.annotation.PostExchange;

/** La API del control escolar, vista desde aquí. Spring escribe la implementación. */
@HttpExchange("/api")
public interface EscuelaApi {

    record Credenciales(String correo, String contrasena) {}

    record Token(String token, String tipo, long expiraEnSegundos) {}

    /** Solo los campos que este programa usa: los demás del JSON se ignoran. */
    record Alumno(long id, String matricula, String nombre, String apellidos, int grado, String grupo) {}

    record Pagina<T>(List<T> content, Info page) {
        record Info(int size, int number, long totalElements, int totalPages) {}
    }

    record Calificacion(String materia, int periodo, BigDecimal calificacion) {}

    @PostExchange("/token")
    Token token(@RequestBody Credenciales credenciales);

    @GetExchange("/alumnos")
    Pagina<Alumno> alumnos(@RequestHeader("Authorization") String autorizacion,
                           @RequestParam int pagina, @RequestParam int tamano);

    @GetExchange("/alumnos/{id}/calificaciones")
    List<Calificacion> calificaciones(@RequestHeader("Authorization") String autorizacion, @PathVariable long id);
}
```

- Los *records* describen el JSON **que este programa usa**. `Alumno` no tiene `fechaNacimiento`: Jackson ignora los campos que no conoce, así que si la API agrega campos, el cliente sigue funcionando. Es la otra mitad del contrato: un cliente tolerante no se rompe con cambios que no le afectan.
- `Pagina<T>` tiene la forma de `PagedModel`: `content` y `page`.
- **`@RequestHeader("Authorization")`** manda el token en cada llamada. **`@RequestParam`** y **`@PathVariable`** arman la URL, como en un controlador.

Se registra con `@ImportHttpServices`, en un grupo cuya dirección va en las propiedades:

```java title="src/main/java/com/tunombre/escuelacliente/ClienteConfig.java" en="escuela-cliente@l10"
package com.tunombre.escuelacliente;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.service.registry.ImportHttpServices;

/** EscuelaApi en el grupo "escuela": su servidor va en spring.http.serviceclient.escuela.base-url. */
@Configuration
@ImportHttpServices(group = "escuela", types = EscuelaApi.class)
public class ClienteConfig {
}
```

```properties title="src/main/resources/application.properties" en="escuela-cliente@l10"
spring.application.name=escuela-cliente

# Un programa de terminal: sin el logotipo de Spring y solo con los avisos importantes
spring.main.banner-mode=off
logging.level.root=warn

# La API del control escolar (grupo "escuela" de @ImportHttpServices)
spring.http.serviceclient.escuela.base-url=http://localhost:8080
spring.http.serviceclient.escuela.connect-timeout=3s
spring.http.serviceclient.escuela.read-timeout=10s

# Con qué usuario entrar (en la línea de comandos: --escuela.correo=… --escuela.contrasena=…)
escuela.correo=
escuela.contrasena=
```

Como no hay servidor web (no está el *starter* `webmvc`), la aplicación hace su trabajo y termina. Es un programa de terminal hecho con Spring: sin logotipo y solo con los avisos importantes en el registro.

## El reporte

```java title="src/main/java/com/tunombre/escuelacliente/ReporteDeReprobadas.java" en="escuela-cliente@l10"
package com.tunombre.escuelacliente;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.ResourceAccessException;

/** Entra a la API, recorre todas las páginas de alumnos y escribe sus calificaciones reprobatorias. */
@Component
public class ReporteDeReprobadas implements ApplicationRunner {

    private static final BigDecimal MINIMA_APROBATORIA = new BigDecimal("6.0");

    private final EscuelaApi api;
    private final String correo;
    private final String contrasena;

    public ReporteDeReprobadas(EscuelaApi api, @Value("${escuela.correo}") String correo,
                               @Value("${escuela.contrasena}") String contrasena) {
        this.api = api;
        this.correo = correo;
        this.contrasena = contrasena;
    }

    @Override
    public void run(ApplicationArguments argumentos) {
        try {
            String autorizacion = "Bearer " + api.token(new EscuelaApi.Credenciales(correo, contrasena)).token();
            int pagina = 0;
            EscuelaApi.Pagina<EscuelaApi.Alumno> alumnos;
            do {
                alumnos = api.alumnos(autorizacion, pagina, 20);
                for (EscuelaApi.Alumno alumno : alumnos.content()) {
                    List<EscuelaApi.Calificacion> reprobadas = api.calificaciones(autorizacion, alumno.id()).stream()
                            .filter(c -> c.calificacion().compareTo(MINIMA_APROBATORIA) < 0)
                            .toList();
                    for (EscuelaApi.Calificacion c : reprobadas) {
                        IO.println("%s %-25s %d° %s  %-12s periodo %d: %s".formatted(alumno.matricula(),
                                alumno.nombre() + " " + alumno.apellidos(), alumno.grado(), alumno.grupo(),
                                c.materia(), c.periodo(), c.calificacion()));
                    }
                }
                pagina++;
            } while (pagina < alumnos.page().totalPages());
            IO.println("Revisados: " + alumnos.page().totalElements() + " alumnos");
        } catch (HttpClientErrorException e) {
            // La API responde los errores como Problem Details: se leen como cualquier otro JSON
            ProblemDetail problema = e.getResponseBodyAs(ProblemDetail.class);
            IO.println("La API respondió " + e.getStatusCode().value() + ": "
                    + (problema == null ? e.getStatusText() : problema.getDetail()));
        } catch (ResourceAccessException e) {
            IO.println("No se pudo conectar con la API: " + e.getMessage());
        }
    }
}
```

- Un **`ApplicationRunner`** corre al arrancar, cuando ya existen todos los *beans*.
- Primero el token, y luego **todas las páginas**, de 20 en 20, hasta `totalPages`. Un cliente que solo lee la primera página dejaría fuera alumnos en cuanto la escuela creciera.
- Por cada alumno, sus calificaciones, y se escriben las menores de 6.0, comparadas con `compareTo` porque son `BigDecimal`.
- **Los errores.** Una respuesta `4xx` llega como **`HttpClientErrorException`**, y como la API responde con Problem Details, el cuerpo se lee con **`getResponseBodyAs(ProblemDetail.class)`**: el cliente le puede mostrar a su usuario el `detail` que escribió la API. Si la API ni siquiera responde, es una **`ResourceAccessException`**.

Este diseño hace una petición por alumno: con 12 está bien, con 3,000 serían 3,000 peticiones. Si un cliente lo necesita a menudo, la API debería ofrecer una ruta para eso (por ejemplo, `GET /api/calificaciones?menorA=6`). Diseñar una API también es escuchar lo que sus clientes necesitan.

## Probarlo

Con la API corriendo en el puerto 8080, el cliente se ejecuta desde su carpeta con distintos usuarios:

```consola
$ cd ../escuela-cliente
$ ./gradlew -q bootRun --args='--escuela.correo=lucia.mendez@escuela.local --escuela.contrasena=docente123'
A-003 Camila Torres Vega        1° A  MATEMATICAS  periodo 1: 5.0
Revisados: 7 alumnos
$ ./gradlew -q bootRun --args='--escuela.correo=direccion@escuela.local --escuela.contrasena=admin123'
A-003 Camila Torres Vega        1° A  MATEMATICAS  periodo 1: 5.0
Revisados: 12 alumnos
$ ./gradlew -q bootRun --args='--escuela.correo=lucia.mendez@escuela.local --escuela.contrasena=otra'
La API respondió 401: Correo o contraseña incorrectos
```

Lucía solo revisa a los 7 alumnos de sus grupos; la dirección, a los 12. Con la contraseña equivocada, el cliente muestra el `detail` de la API. Y si apagas la API:

```consola
$ ./gradlew -q bootRun --args='--escuela.correo=lucia.mendez@escuela.local --escuela.contrasena=docente123'
No se pudo conectar con la API: I/O error on POST request for "http://localhost:8080/api/token": Connection refused (connect failed)
```

## Desde el navegador: CORS

El cliente de Java puede llamar a cualquier servidor. Una página web **no**: por seguridad, el navegador solo deja que el JavaScript de una página lea respuestas de su **mismo origen** (el mismo esquema, dominio y puerto). Si la página está en `http://localhost:5173` (donde corren muchos *frameworks* de JavaScript en desarrollo) y llama a `http://localhost:8080/api/alumnos`, son orígenes distintos.

```javascript
// En una página servida desde http://localhost:5173
const respuesta = await fetch("http://localhost:8080/api/alumnos", {
  headers: { Authorization: `Bearer ${token}` },
});
```

Sin más, el navegador bloquea la respuesta. Para permitirlo, la API debe decir qué orígenes acepta, con los encabezados de **CORS** (*Cross-Origin Resource Sharing*). Antes de una petición con el encabezado `Authorization`, el navegador manda una **petición previa** (*preflight*): un `OPTIONS` que pregunta "¿puedo mandarte un `GET` con `Authorization` desde este origen?". Si la API responde que sí, manda la de verdad.

En `SeguridadConfig`:

```java title="src/main/java/com/tunombre/escuelaapi/config/SeguridadConfig.java" en="escuela-api@l10" fragmento
/**
 * CORS: el navegador solo deja que una página de otro origen (otro dominio o puerto) lea las respuestas
 * de la API si la API lo permite. Los orígenes van en escuela.cors.origenes, separados por comas.
 */
@Bean
public CorsConfigurationSource corsConfigurationSource(@Value("${escuela.cors.origenes:}") List<String> origenes) {
    CorsConfiguration reglas = new CorsConfiguration();
    reglas.setAllowedOrigins(origenes);
    reglas.setAllowedMethods(List.of("GET", "POST", "PUT", "DELETE"));
    reglas.setAllowedHeaders(List.of("Authorization", "Content-Type"));
    reglas.setExposedHeaders(List.of("Location"));
    reglas.setMaxAge(Duration.ofHours(1));
    UrlBasedCorsConfigurationSource fuente = new UrlBasedCorsConfigurationSource();
    fuente.registerCorsConfiguration("/api/**", reglas);
    return fuente;
}
```

- **Los orígenes permitidos**, uno por uno, de una propiedad. Nunca `*` en una API con tokens: cualquier página del mundo podría usarla con el token de quien la visite.
- **Los métodos y encabezados** que se pueden usar, y **`setExposedHeaders`**: por omisión el JavaScript solo puede leer unos pocos encabezados de la respuesta; `Location` hay que permitirlo.
- **`setMaxAge`**: el navegador recuerda la respuesta de la petición previa una hora, en lugar de preguntar antes de cada petición.
- Solo para **`/api/**`**.
- **El nombre del método importa**: `.cors(Customizer.withDefaults())` busca un *bean* llamado exactamente `corsConfigurationSource`.

Se activa con `.cors(…)` en la cadena de seguridad. Así, Spring Security atiende CORS **antes** de revisar el token, y es importante: la petición previa no lleva `Authorization`, y si la seguridad la rechazara con un `401`, el navegador nunca mandaría la de verdad.

```java title="src/main/java/com/tunombre/escuelaapi/config/SeguridadConfig.java" en="escuela-api@l10" fragmento
// Las páginas de otros orígenes que pueden llamar a la API desde el navegador (bean de abajo)
.cors(Customizer.withDefaults())
```

En desarrollo se permite la página de prueba:

```properties title="src/main/resources/application-dev.properties" en="escuela-api@l10" fragmento
# En desarrollo, una página web de prueba en el puerto 5173 puede llamar a la API
escuela.cors.origenes=http://localhost:5173
```

En producción, `escuela.cors.origenes=https://app.escuela.edu.mx` (o la variable de entorno `ESCUELA_CORS_ORIGENES`). Sin la propiedad, ningún origen está permitido.

La petición previa se puede imitar con `curl`, mandando los encabezados que mandaría el navegador:

```consola
$ curl -s -i -X OPTIONS -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: GET" -H "Access-Control-Request-Headers: authorization" http://localhost:8080/api/alumnos | grep -iE "^HTTP|^access-control"
HTTP/1.1 200
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET,POST,PUT,DELETE
Access-Control-Allow-Headers: authorization
Access-Control-Expose-Headers: Location
Access-Control-Max-Age: 3600
$ curl -s -o /dev/null -w "%{http_code}\n" -X OPTIONS -H "Origin: https://otro-sitio.example" -H "Access-Control-Request-Method: GET" http://localhost:8080/api/alumnos
403
```

Desde `localhost:5173`, la API dice que sí y con qué condiciones. Desde cualquier otro origen, `403`.

> [!nota] CORS no protege a la API
>
> CORS lo hace cumplir **el navegador**, para proteger a sus usuarios de páginas maliciosas. `curl`, el cliente de Java o cualquier programa lo ignoran por completo. Lo que protege a la API son los tokens y los permisos.

## La versión 1.0.0

La API está completa. En `build.gradle.kts` queda la versión `1.0.0` y, como en la agenda, se apaga el `.jar` "simple" para que `./gradlew build` deje solo el ejecutable (repasa [Empaquetar y ejecutar](/cursos/java/spring/empaquetar-y-ejecutar.html)):

```kotlin title="build.gradle.kts" en="escuela-api@l10" fragmento
// Solo el .jar ejecutable
tasks.jar {
	enabled = false
}
```

En el servidor se ejecuta como cualquier aplicación de Spring Boot, con sus secretos en variables de entorno: `ESCUELA_BD_CONTRASENA`, `ESCUELA_JWT_SECRETO`, `ESCUELA_ADMIN_CONTRASENA` (solo la primera vez) y `ESCUELA_CORS_ORIGENES`.

> [!resumen] En resumen
>
> Un cliente declarativo describe la API como una interfaz con **`@HttpExchange`**, `@GetExchange` y `@PostExchange`; sus *records* solo tienen los campos que usa, y Jackson ignora los demás. Un buen cliente recorre **todas las páginas** y lee los errores como Problem Details con **`getResponseBodyAs(ProblemDetail.class)`**. Para que una página de otro origen use la API, la API declara con **CORS** qué orígenes, métodos y encabezados acepta (un *bean* `corsConfigurationSource` y `.cors(…)` en la seguridad); el navegador lo pregunta con una petición previa `OPTIONS`. CORS protege a los usuarios del navegador, no a la API.

> [!ejercicio] Practica
>
> 1. Agrega al cliente una opción `--escuela.grado=1` que solo revise los alumnos de ese grado, usando el filtro de la API.
> 2. Escribe una página HTML con el `fetch` de arriba (primero un `fetch` a `/api/token`), sírvela con `python3 -m http.server 5173` y ábrela en el navegador. Luego sírvela en el puerto 5174 y mira el error en la consola del navegador.
> 3. El cliente pide un token cada vez que corre. Si fuera un programa que corre todo el día, ¿qué tendría que hacer cuando el token venza? (Pista: un `HttpClientErrorException.Unauthorized` es la señal.)

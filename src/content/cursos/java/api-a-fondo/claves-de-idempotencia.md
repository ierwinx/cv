---
titulo: "Reintentar sin duplicar: claves de idempotencia"
resumen: "La red se corta y el cliente no sabe si su `POST` llegó: si lo repite, ¿dos alumnos? Qué es una operación idempotente, el encabezado `Idempotency-Key`, un filtro que guarda la respuesta y la repite (`Idempotent-Replayed`), `409` si la primera sigue en curso y `422` si la clave se usa con otra petición. Con `OncePerRequestFilter`, `ContentCachingResponseWrapper`, `JdbcClient` y `ON CONFLICT DO NOTHING`."
minutos: 40
orden: 6
---

La app de la escuela manda `POST /api/alumnos` para dar de alta a Leo. La petición sale, el servidor lo da de alta… y la respuesta nunca llega, porque el celular perdió la señal en ese instante. La app no sabe qué pasó. ¿Lo intenta otra vez?

- Si **no** lo intenta y el alta no había llegado, Leo no existe.
- Si lo intenta y el alta **sí** había llegado, recibe `409` ("ya existe la matrícula") y no sabe si es Leo u otro alumno con la misma matrícula.

Y con otros recursos es peor: dos pagos iguales, dos pedidos, dos mensajes. El problema es que `POST` no es **idempotente**.

## Idempotente

Una operación es **idempotente** si hacerla dos veces deja lo mismo que hacerla una:

| Método | ¿Idempotente? | Por qué |
| --- | --- | --- |
| `GET` | Sí | Solo lee |
| `PUT` | Sí | "Que el alumno 3 quede así": dos veces, igual |
| `PATCH` (Merge Patch) | Sí | "Que el grupo sea C": dos veces, igual |
| `DELETE` | Sí | Después de la primera, ya no está (la segunda da `404`, pero el estado es el mismo) |
| `POST` | **No** | "Crea uno": dos veces, dos |

Con los idempotentes, el cliente puede repetir sin miedo. Para `POST`, la costumbre (que Stripe, PayPal y muchas otras APIs usan, y que la IETF está convirtiendo en estándar) es una **clave de idempotencia**: el cliente inventa una clave al azar para **esa** operación y la manda en un encabezado:

```texto
POST /api/alumnos
Idempotency-Key: 7f3c9e2a-…
```

Si la repite **con la misma clave**, el servidor no vuelve a hacer nada: responde lo mismo que la primera vez.

## Las reglas

| Llega una clave… | Respuesta |
| --- | --- |
| Nueva | Se procesa normal, y la respuesta se guarda |
| Que ya terminó, con la misma petición | La respuesta guardada, con `Idempotent-Replayed: true` |
| Que ya terminó, con **otra** petición | `422 Unprocessable Content`: es un error del cliente |
| Cuya primera petición sigue en curso | `409 Conflict`: que espere y vuelva a intentar |

- Cada **usuario** tiene sus claves: la clave de Lucía y la de la dirección pueden coincidir sin problema.
- "La misma petición" se compara con una **huella** (SHA-256) de la dirección y el cuerpo.
- Si la primera petición falla con un error del **servidor** (`5xx`), no se guarda: reintentar es justo lo que se espera.
- Las claves se recuerdan **24 horas**; después, la misma clave vale como nueva.

¿Dónde va esto? No en `AlumnoApi`: sirve igual para dar de alta a un alumno o para poner una calificación. Es un **filtro**, que corre antes que cualquier controlador.

## La tabla

```sql title="src/main/resources/db/migration/V4__idempotencia.sql" en="escuela-api@l16"
-- Las respuestas a los POST que llegaron con Idempotency-Key, para repetirlas si el cliente reintenta
CREATE TABLE peticiones_idempotentes (
    usuario   VARCHAR(120) NOT NULL,
    clave     VARCHAR(100) NOT NULL,
    huella    CHAR(64)     NOT NULL,   -- SHA-256 de la dirección y el cuerpo de la petición
    estado    INTEGER,                 -- NULL mientras la primera petición sigue en curso
    ubicacion VARCHAR(300),            -- el encabezado Location de la respuesta, si lo tuvo
    tipo      VARCHAR(100),            -- su Content-Type
    cuerpo    BYTEA,
    creada    TIMESTAMP WITH TIME ZONE NOT NULL,
    PRIMARY KEY (usuario, clave)
);
```

La **llave primaria** `(usuario, clave)` es la que evita el problema difícil: si dos peticiones con la misma clave llegan **a la vez**, solo una puede insertar su fila.

## Guardar y buscar

Para esta tabla no hace falta una entidad de JPA: son cuatro consultas. **`JdbcClient`** (de Spring, con `spring-boot-starter-data-jpa` ya está disponible) es la forma corta de escribir SQL a mano:

```java title="src/main/java/com/tunombre/escuelaapi/idempotencia/PeticionesIdempotentes.java" en="escuela-api@l16"
package com.tunombre.escuelaapi.idempotencia;

import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.concurrent.TimeUnit;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;

/** La tabla peticiones_idempotentes, con SQL directo: no hace falta una entidad para esto. */
@Repository
public class PeticionesIdempotentes {

    /** Cuánto tiempo se recuerda una clave. Después, la misma clave vale como nueva. */
    public static final Duration VIGENCIA = Duration.ofHours(24);

    /** Lo que se guardó de una petición: la respuesta, si ya terminó (estado null si sigue en curso). */
    public record Guardada(String huella, Integer estado, String ubicacion, String tipo, byte[] cuerpo) {}

    private final JdbcClient bd;
    private final Clock reloj;

    public PeticionesIdempotentes(JdbcClient bd, Clock reloj) {
        this.bd = bd;
        this.reloj = reloj;
    }

    /**
     * Aparta la clave. true si es nueva: esta petición la procesa. false si ya existía. La llave primaria
     * hace el trabajo difícil: si dos peticiones llegan a la vez, solo una logra insertar.
     */
    public boolean apartar(String usuario, String clave, String huella) {
        OffsetDateTime ahora = OffsetDateTime.now(reloj);
        bd.sql("DELETE FROM peticiones_idempotentes WHERE usuario = ? AND clave = ? AND creada < ?")
                .params(usuario, clave, ahora.minus(VIGENCIA)).update();
        return bd.sql("""
                INSERT INTO peticiones_idempotentes (usuario, clave, huella, creada) VALUES (?, ?, ?, ?)
                ON CONFLICT (usuario, clave) DO NOTHING""")
                .params(usuario, clave, huella, ahora).update() == 1;
    }

    public Guardada buscar(String usuario, String clave) {
        List<Guardada> encontradas = bd.sql("""
                SELECT huella, estado, ubicacion, tipo, cuerpo FROM peticiones_idempotentes
                WHERE usuario = ? AND clave = ?""")
                .params(usuario, clave)
                .query(Guardada.class)
                .list();
        return encontradas.isEmpty() ? null : encontradas.getFirst();
    }

    public void terminar(String usuario, String clave, int estado, String ubicacion, String tipo, byte[] cuerpo) {
        bd.sql("""
                UPDATE peticiones_idempotentes SET estado = ?, ubicacion = ?, tipo = ?, cuerpo = ?
                WHERE usuario = ? AND clave = ?""")
                .params(estado, ubicacion, tipo, cuerpo, usuario, clave).update();
    }

    /** La petición falló por un error del servidor: se suelta la clave para que el cliente pueda reintentar. */
    public void soltar(String usuario, String clave) {
        bd.sql("DELETE FROM peticiones_idempotentes WHERE usuario = ? AND clave = ?").params(usuario, clave).update();
    }

    /** Cada hora, las claves vencidas se borran, para que la tabla no crezca sin fin. */
    @Scheduled(fixedRate = 1, timeUnit = TimeUnit.HOURS)
    public void borrarVencidas() {
        bd.sql("DELETE FROM peticiones_idempotentes WHERE creada < ?")
                .param(OffsetDateTime.now(reloj).minus(VIGENCIA)).update();
    }
}
```

- **`bd.sql("…").params(…).update()`** ejecuta un `INSERT`, `UPDATE` o `DELETE` y devuelve cuántas filas cambió.
- **`.query(Guardada.class).list()`** convierte cada fila en un *record*, por los nombres de las columnas.
- **`apartar`** primero borra la clave si ya venció, y luego intenta insertarla. **`ON CONFLICT DO NOTHING`** (de PostgreSQL) hace que, si ya existe, no pase nada en lugar de fallar: `update()` devuelve `1` si la insertó (la clave es nueva) y `0` si ya estaba. Revisar y luego insertar, en dos pasos, dejaría un hueco en el que dos peticiones simultáneas verían "no existe".
- **`@Scheduled`** ([Tareas programadas y asíncronas](/cursos/java/spring/tareas-programadas-y-asincronas.html)) borra cada hora las vencidas. Hace falta `@EnableScheduling`, que va en `ConfiguracionGeneral`:

```java title="src/main/java/com/tunombre/escuelaapi/config/ConfiguracionGeneral.java" en="escuela-api@l16" fragmento
/** @EnableScheduling activa los métodos @Scheduled (borrar las claves de idempotencia vencidas). */
@Configuration
@EnableScheduling
public class ConfiguracionGeneral {
```

## Leer el cuerpo dos veces

El filtro necesita el cuerpo **antes** de que llegue al controlador, para calcular la huella. Pero el cuerpo de una petición es un flujo: se lee una vez, y después ya no hay nada. Si el filtro lo lee, el controlador recibe un cuerpo vacío. La solución es leerlo completo y pasarle al resto una petición **envuelta**, que lo entrega otra vez:

```java title="src/main/java/com/tunombre/escuelaapi/idempotencia/PeticionConCuerpo.java" en="escuela-api@l16"
package com.tunombre.escuelaapi.idempotencia;

import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;

/**
 * El cuerpo de una petición solo se puede leer una vez. El filtro lo lee para calcular la huella y la
 * pasa envuelta en esta clase, que lo entrega otra vez, ya leído, a quien lo pida después (Spring MVC).
 */
class PeticionConCuerpo extends HttpServletRequestWrapper {

    private final byte[] cuerpo;

    PeticionConCuerpo(HttpServletRequest peticion, byte[] cuerpo) {
        super(peticion);
        this.cuerpo = cuerpo;
    }

    @Override
    public ServletInputStream getInputStream() {
        ByteArrayInputStream bytes = new ByteArrayInputStream(cuerpo);
        return new ServletInputStream() {
            @Override
            public int read() {
                return bytes.read();
            }

            @Override
            public int read(byte[] destino, int desde, int cuantos) {
                return bytes.read(destino, desde, cuantos);
            }

            @Override
            public boolean isFinished() {
                return bytes.available() == 0;
            }

            @Override
            public boolean isReady() {
                return true;
            }

            @Override
            public void setReadListener(ReadListener escucha) {
                throw new UnsupportedOperationException();
            }
        };
    }

    @Override
    public BufferedReader getReader() {
        return new BufferedReader(new InputStreamReader(getInputStream(), StandardCharsets.UTF_8));
    }
}
```

`HttpServletRequestWrapper` reenvía todo a la petición original, salvo lo que se cambie; aquí, `getInputStream` y `getReader`, que leen del arreglo de bytes.

## El filtro

```java title="src/main/java/com/tunombre/escuelaapi/idempotencia/FiltroDeIdempotencia.java" en="escuela-api@l16"
package com.tunombre.escuelaapi.idempotencia;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AnonymousAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;
import org.springframework.web.util.ContentCachingResponseWrapper;

/**
 * Claves de idempotencia: un POST con el encabezado Idempotency-Key se procesa una sola vez. Si el cliente
 * lo repite (porque se cortó la red y no supo si llegó), recibe la misma respuesta que la primera vez,
 * sin dar de alta otra vez al alumno.
 *
 * Corre después de Spring Security (un filtro @Component va al final de la cadena), así que ya se sabe
 * quién es el usuario: cada quien tiene sus propias claves.
 */
@Component
public class FiltroDeIdempotencia extends OncePerRequestFilter {

    public static final String ENCABEZADO = "Idempotency-Key";

    private final PeticionesIdempotentes peticiones;
    private final HandlerExceptionResolver errores;

    public FiltroDeIdempotencia(PeticionesIdempotentes peticiones,
                                @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errores) {
        this.peticiones = peticiones;
        this.errores = errores;
    }

    /** Solo los POST con JSON que traen la clave. PUT, PATCH y DELETE ya son idempotentes. */
    @Override
    protected boolean shouldNotFilter(HttpServletRequest peticion) {
        return !"POST".equals(peticion.getMethod())
                || peticion.getHeader(ENCABEZADO) == null
                || peticion.getContentType() == null
                || !MediaType.APPLICATION_JSON.isCompatibleWith(MediaType.parseMediaType(peticion.getContentType()));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest peticion, HttpServletResponse respuesta, FilterChain cadena)
            throws ServletException, IOException {
        Authentication usuario = SecurityContextHolder.getContext().getAuthentication();
        if (usuario == null || usuario instanceof AnonymousAuthenticationToken) {
            cadena.doFilter(peticion, respuesta);   // sin usuario (pedir un token) no hay claves
            return;
        }
        String clave = peticion.getHeader(ENCABEZADO);
        if (clave.isBlank() || clave.length() > 100) {
            responderError(peticion, respuesta, new IdempotenciaException(HttpStatus.BAD_REQUEST,
                    "La clave debe tener de 1 a 100 caracteres"));
            return;
        }
        byte[] cuerpo = peticion.getInputStream().readAllBytes();
        String huella = huella(peticion.getRequestURI(), cuerpo);
        String correo = usuario.getName();

        if (!peticiones.apartar(correo, clave, huella)) {
            repetir(peticion, respuesta, peticiones.buscar(correo, clave), huella);
            return;
        }
        // La primera vez: se procesa normal, pero la respuesta se queda en memoria para guardarla
        ContentCachingResponseWrapper copia = new ContentCachingResponseWrapper(respuesta);
        try {
            cadena.doFilter(new PeticionConCuerpo(peticion, cuerpo), copia);
        } catch (IOException | ServletException | RuntimeException e) {
            peticiones.soltar(correo, clave);
            throw e;
        }
        if (copia.getStatus() >= 500) {
            peticiones.soltar(correo, clave);
        } else {
            peticiones.terminar(correo, clave, copia.getStatus(), copia.getHeader(HttpHeaders.LOCATION),
                    copia.getContentType(), copia.getContentAsByteArray());
        }
        copia.copyBodyToResponse();
    }

    /** La clave ya existía: en curso, de otra petición, o terminada (se repite la respuesta). */
    private void repetir(HttpServletRequest peticion, HttpServletResponse respuesta,
                         PeticionesIdempotentes.Guardada guardada, String huella) throws IOException {
        if (guardada == null) {   // se soltó justo ahora: que el cliente vuelva a intentar
            responderError(peticion, respuesta, new IdempotenciaException(HttpStatus.CONFLICT,
                    "Otra petición con esta clave acaba de fallar; vuelve a intentarlo"));
        } else if (!guardada.huella().equals(huella)) {
            responderError(peticion, respuesta, new IdempotenciaException(HttpStatus.UNPROCESSABLE_CONTENT,
                    "Esta clave ya se usó con otra petición"));
        } else if (guardada.estado() == null) {
            responderError(peticion, respuesta, new IdempotenciaException(HttpStatus.CONFLICT,
                    "La primera petición con esta clave sigue en curso"));
        } else {
            respuesta.setStatus(guardada.estado());
            if (guardada.ubicacion() != null) {
                respuesta.setHeader(HttpHeaders.LOCATION, guardada.ubicacion());
            }
            if (guardada.tipo() != null) {
                respuesta.setContentType(guardada.tipo());
            }
            // Para que el cliente sepa que es una repetición y no un alta nueva
            respuesta.setHeader("Idempotent-Replayed", "true");
            respuesta.getOutputStream().write(guardada.cuerpo());
        }
    }

    /** Los errores de un filtro no llegan a ManejoDeErrores solos: este resolvedor los manda ahí. */
    private void responderError(HttpServletRequest peticion, HttpServletResponse respuesta, Exception error) {
        errores.resolveException(peticion, respuesta, null, error);
    }

    /** SHA-256 de la dirección y el cuerpo: la misma clave con otra petición es un error del cliente. */
    public static String huella(String direccion, byte[] cuerpo) {
        try {
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            sha.update(direccion.getBytes(StandardCharsets.UTF_8));
            sha.update((byte) '\n');
            sha.update(cuerpo);
            return HexFormat.of().formatHex(sha.digest());
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
```

Por partes:

- **`OncePerRequestFilter`**: la clase base de Spring para un filtro que corre una vez por petición. **`shouldNotFilter`** decide a cuáles no aplica: todo lo que no sea un `POST` con JSON y con la clave. (Una importación con `multipart/form-data` queda fuera: sus partes las lee el servidor por su cuenta, y envolver el cuerpo no serviría.)
- **Después de Spring Security.** Un filtro que es `@Component` se agrega al final de la cadena, así que `SecurityContextHolder` ya sabe quién es el usuario. Sin usuario no hay claves.
- **`ContentCachingResponseWrapper`** es la respuesta envuelta, al revés que la petición: lo que escribe el controlador se queda en memoria, para guardarlo. Al final, **`copyBodyToResponse()`** lo manda de verdad al cliente; sin esa línea, el cliente recibiría un cuerpo vacío.
- **Si algo falla** (una excepción o un `5xx`), la clave se **suelta**, para que el cliente pueda reintentar.
- **Repetir** es escribir lo guardado: el estado, `Location`, el tipo y el cuerpo, más `Idempotent-Replayed: true`, para que el cliente sepa que no fue un alta nueva.
- **Los errores del filtro.** Un filtro corre **fuera** de Spring MVC, así que sus excepciones no llegan a `ManejoDeErrores`. El *bean* **`handlerExceptionResolver`** es el que usa Spring MVC para eso: llamarlo con la excepción produce exactamente el mismo Problem Details que si viniera de un controlador.

```java title="src/main/java/com/tunombre/escuelaapi/idempotencia/IdempotenciaException.java" en="escuela-api@l16" fragmento
/** Una clave de idempotencia que no se puede usar así: en curso (409) o con otra petición (422). */
public class IdempotenciaException extends ErrorResponseException {

    public IdempotenciaException(HttpStatus estado, String detalle) {
        super(estado, problema(estado, detalle), null);
    }

    private static ProblemDetail problema(HttpStatus estado, String detalle) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(estado, detalle);
        problema.setTitle("Clave de idempotencia");
        return problema;
    }
}
```

> [!aviso] La respuesta guardada y la base no van juntas
>
> El alta del alumno se guarda en la transacción del servicio, que termina **antes** de que el filtro guarde la respuesta. Si el servidor se apagara justo entre las dos, el alumno existiría y la clave seguiría "en curso" hasta que venza. Es un caso rarísimo, y lo peor que pasa es un `409` mientras tanto. Para que no pueda pasar, el registro de la clave tendría que ir **dentro** de la misma transacción del alta, lo que ya no cabe en un filtro genérico.

## Probarlo

```consola
$ TOKEN=$(curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | jq -r .token)
$ LEO='{"matricula": "A-050", "nombre": "Leo", "apellidos": "Paz Rey", "fechaNacimiento": "2019-03-03", "grado": 2, "grupo": "A"}'
$ alta() { curl -s -i -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -H "Idempotency-Key: $1" -d "$2" http://localhost:8080/api/alumnos | tr -d '\r' | grep -iE "^(HTTP|location|idempotent|\{)"; }
$ alta alta-de-leo "$LEO"
HTTP/1.1 201
Location: http://localhost:8080/api/alumnos/13
{"id":13,"matricula":"A-050","nombre":"Leo","apellidos":"Paz Rey","fechaNacimiento":"2019-03-03","grado":2,"grupo":"A","foto":null}
$ alta alta-de-leo "$LEO"
HTTP/1.1 201
Location: http://localhost:8080/api/alumnos/13
Idempotent-Replayed: true
{"id":13,"matricula":"A-050","nombre":"Leo","apellidos":"Paz Rey","fechaNacimiento":"2019-03-03","grado":2,"grupo":"A","foto":null}
$ alta alta-de-leo "${LEO/Leo/Lalo}"
HTTP/1.1 422
{"detail":"Esta clave ya se usó con otra petición","status":422,"title":"Clave de idempotencia"}
$ curl -s -w " %{http_code}\n" -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d "$LEO" http://localhost:8080/api/alumnos
{"detail":"Ya existe un alumno con la matrícula A-050","status":409,"title":"Conflicto"} 409
$ alta alta-mal-escrita '{"matricula": "x"}' | head -1
HTTP/1.1 400
$ alta alta-mal-escrita '{"matricula": "x"}' | head -2
HTTP/1.1 400
Idempotent-Replayed: true
$ psql -h localhost -U curso -d escuela_api -c "SELECT usuario, clave, estado, length(cuerpo) AS bytes FROM peticiones_idempotentes"
         usuario         |      clave       | estado | bytes
-------------------------+------------------+--------+-------
 direccion@escuela.local | alta-de-leo      |    201 |   131
 direccion@escuela.local | alta-mal-escrita |    400 |   299
(2 filas)
```

- La primera vez, `201` y Leo se da de alta.
- La segunda, con la misma clave y el mismo cuerpo: **el mismo** `201`, con el mismo `Location` y el mismo alumno (`id` 13), y `Idempotent-Replayed: true`. No hay un alumno 14.
- La misma clave con otro cuerpo (`${LEO/Leo/Lalo}` cambia el nombre): `422`.
- **Sin** clave, el `POST` se procesa normal: `409`, porque la matrícula ya existe. Ese es justo el problema que la clave evita.
- Un `400` también se guarda y se repite igual: la petición estaba mal, y repetirla no la arregla.
- En la tabla, una fila por clave, con su estado y el tamaño de la respuesta guardada.

## Las pruebas

```java title="src/test/java/com/tunombre/escuelaapi/api/IdempotenciaApiTests.java" en="escuela-api@l16" fragmento
    private MockMvcTester.MockMvcRequestBuilder alta(String clave, String cuerpo) {
        return mvc.post().uri("/api/alumnos").with(DIRECCION).contentType(MediaType.APPLICATION_JSON)
                .header(FiltroDeIdempotencia.ENCABEZADO, clave).content(cuerpo);
    }

    @Test
    void repetirLaPeticionNoDaDeAltaDosVeces() {
        long antes = alumnos.count();
        assertThat(alta("alta-leo", LEO)).hasStatus(HttpStatus.CREATED).doesNotContainHeader("Idempotent-Replayed");
        assertThat(alta("alta-leo", LEO))
                .hasStatus(HttpStatus.CREATED)
                .hasHeader("Idempotent-Replayed", "true")
                .bodyJson().extractingPath("$.matricula").isEqualTo("A-050");
        assertThat(alumnos.count()).isEqualTo(antes + 1);
    }

    @Test
    void laMismaClaveConOtraPeticionEs422() {
        assertThat(alta("alta-leo", LEO)).hasStatus(HttpStatus.CREATED);
        assertThat(alta("alta-leo", LEO.replace("Leo", "Lalo"))).hasStatus(HttpStatus.UNPROCESSABLE_CONTENT);
    }

    @Test
    void siLaPrimeraSigueEnCursoEs409() {
        // Como si otra petición con la misma clave estuviera a la mitad
        peticiones.apartar(DIRECCION_CORREO, "alta-leo",
                FiltroDeIdempotencia.huella("/api/alumnos", LEO.getBytes(StandardCharsets.UTF_8)));
        assertThat(alta("alta-leo", LEO))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson().extractingPath("$.detail").isEqualTo("La primera petición con esta clave sigue en curso");
    }
}
```

- **Los filtros también corren en `MockMvcTester`**: `@AutoConfigureMockMvc` agrega todos los filtros de la aplicación, el de idempotencia incluido.
- Las pruebas llevan `@Transactional`, y el filtro usa la misma conexión que el resto de la petición (todo corre en el mismo hilo), así que sus filas también se deshacen al terminar.
- Para "la primera sigue en curso", la prueba aparta la clave a mano, como si otra petición estuviera a la mitad. Por eso `huella` es `public`.

> [!resumen] En resumen
>
> `GET`, `PUT`, `PATCH` y `DELETE` son **idempotentes**: repetirlos deja lo mismo. `POST` no. Con **`Idempotency-Key`**, el cliente marca una operación, y si la repite, el servidor **devuelve la misma respuesta** sin volver a hacerla (`Idempotent-Replayed: true`); la misma clave con otra petición es `422`, y una que sigue en curso, `409`. Va en un **`OncePerRequestFilter`** después de Spring Security, que lee el cuerpo una vez (y lo entrega otra vez envuelto), guarda la respuesta con **`ContentCachingResponseWrapper`** y la registra con **`JdbcClient`**. La llave primaria y **`ON CONFLICT DO NOTHING`** resuelven las peticiones simultáneas. Los errores de un filtro se convierten en Problem Details con el *bean* **`handlerExceptionResolver`**.

> [!ejercicio] Practica
>
> 1. Haz que el filtro también acepte `PUT` con clave. ¿Cambia algo para el cliente? ¿Vale la pena?
> 2. Hoy las claves se guardan aunque la respuesta sea `401` o `403`. ¿Debería? Piensa qué pasa si a un docente le dan permisos después y repite su petición con la misma clave.
> 3. Escribe una prueba que demuestre que la clave de la dirección y la de Lucía no chocan aunque sean iguales.

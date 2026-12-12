---
titulo: "Tokens de renovación y límite de intentos"
resumen: "Un token de acceso que dura 15 minutos y uno de renovación que dura 30 días: rotación (cada uno sirve una vez), detectar el robo cuando alguien reusa uno y revocar a toda su familia, cerrar sesión, guardar solo la huella. Y una cubeta de fichas por IP para que nadie pruebe mil contraseñas por minuto: `429 Too Many Requests` con `Retry-After`. Con una trampa de `@Transactional` y `noRollbackFor`."
minutos: 40
orden: 7
---

En [Seguridad con tokens JWT](/cursos/java/apis-rest/seguridad-con-tokens.html) quedó un dilema: un JWT no se puede revocar, y sirve hasta que vence. Si dura mucho, un token robado sirve mucho; si dura poco, el usuario tiene que escribir su contraseña a cada rato. La salida es usar **dos** tokens:

| Token | Dura | Para qué | Se revisa |
| --- | --- | --- | --- |
| **De acceso** (el JWT de siempre) | 15 minutos | Cada petición a la API | Solo la firma: rápido, sin la base |
| **De renovación** | 30 días | Pedir un token de acceso nuevo | En la base: se puede revocar |

Cuando el de acceso vence, el cliente manda el de renovación a `POST /api/token/renovar` y recibe uno de acceso nuevo, sin pedir la contraseña. Un token de acceso robado sirve, a lo más, 15 minutos. Y el de renovación se puede revocar, porque la API lo busca en su base cada vez.

## Rotación y robo

Una regla más lo vuelve mucho más seguro: **cada token de renovación sirve una sola vez**. Al renovar, la respuesta trae uno de acceso **y otro de renovación**; el anterior ya no sirve. Eso se llama **rotación**.

¿Y si alguien copia un token de renovación? Lo va a usar él, o el usuario legítimo, y el otro llegará después con uno **ya usado**. Eso no debería pasar nunca, así que la API lo toma como señal de robo y **revoca a toda la familia**: todos los tokens que salieron del mismo inicio de sesión. Los dos tendrán que volver a iniciar sesión, y solo uno sabe la contraseña.

```texto
iniciar sesión → R1
renovar R1     → R2   (R1 queda usado)
renovar R1     → 401  ¡R1 ya se había usado! Fuera R1, R2 y todos los de esa familia
renovar R2     → 401
```

## La tabla

```sql title="src/main/resources/db/migration/V5__tokens_de_renovacion.sql" en="escuela-api@l17"
-- Los tokens de renovación: con uno se pide un token de acceso nuevo sin volver a escribir la contraseña
CREATE TABLE tokens_de_renovacion (
    huella     CHAR(64)    PRIMARY KEY,   -- SHA-256 del token: el token mismo no se guarda
    usuario_id BIGINT      NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    familia    UUID        NOT NULL,      -- todos los que salieron del mismo inicio de sesión
    expira     TIMESTAMP WITH TIME ZONE NOT NULL,
    usado      BOOLEAN     NOT NULL DEFAULT FALSE
);

CREATE INDEX tokens_de_renovacion_familia ON tokens_de_renovacion (familia);
```

En la base va la **huella** del token, nunca el token: si alguien copia la tabla, no puede usar nada. Es lo mismo que con las contraseñas, pero aquí basta SHA-256 (sin la lentitud de BCrypt), porque el token son 32 bytes al azar: no hay diccionario de "tokens comunes" que probar.

## Los tokens de renovación

```java title="src/main/java/com/tunombre/escuelaapi/seguridad/TokensDeRenovacion.java" en="escuela-api@l17"
package com.tunombre.escuelaapi.seguridad;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Los tokens de renovación. No son JWT: son 32 bytes al azar, y en la base solo se guarda su huella
 * (si alguien copia la tabla, no puede usarlos). Cada uno sirve UNA vez: al renovar se entrega otro
 * de la misma familia (rotación). Si llega uno ya usado, alguien lo copió: se revoca toda la familia.
 */
@Repository
public class TokensDeRenovacion {

    public static final Duration VIGENCIA = Duration.ofDays(30);

    private static final SecureRandom AZAR = new SecureRandom();

    /** De quién era el token que se usó, y el nuevo que lo reemplaza. */
    public record Renovado(long usuarioId, String nuevo) {}

    private record Guardado(long usuarioId, UUID familia, OffsetDateTime expira, boolean usado) {}

    private final JdbcClient bd;
    private final Clock reloj;

    public TokensDeRenovacion(JdbcClient bd, Clock reloj) {
        this.bd = bd;
        this.reloj = reloj;
    }

    /** Un inicio de sesión: una familia nueva. */
    public String crear(long usuarioId) {
        return crear(usuarioId, UUID.randomUUID());
    }

    private String crear(long usuarioId, UUID familia) {
        byte[] bytes = new byte[32];
        AZAR.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        bd.sql("INSERT INTO tokens_de_renovacion (huella, usuario_id, familia, expira) VALUES (?, ?, ?, ?)")
                .params(huella(token), usuarioId, familia, OffsetDateTime.now(reloj).plus(VIGENCIA))
                .update();
        return token;
    }

    /**
     * Usa el token (ya no servirá otra vez) y entrega otro de la misma familia. noRollbackFor: la excepción
     * no deshace lo que se hizo antes de lanzarla. Sin eso, revocar la familia se desharía junto con el 401.
     */
    @Transactional(noRollbackFor = TokenDeRenovacionInvalidoException.class)
    public Renovado renovar(String token) {
        // FOR UPDATE: si llegan dos renovaciones con el mismo token a la vez, la segunda espera a la primera
        List<Guardado> encontrados = bd.sql("""
                SELECT usuario_id, familia, expira, usado FROM tokens_de_renovacion WHERE huella = ? FOR UPDATE""")
                .param(huella(token))
                .query(Guardado.class)
                .list();
        if (encontrados.isEmpty()) {
            throw new TokenDeRenovacionInvalidoException();
        }
        Guardado guardado = encontrados.getFirst();
        if (guardado.usado()) {
            // Ya se había usado: lo tiene alguien más. Fuera toda la familia, también el token bueno
            revocarFamilia(guardado.familia());
            throw new TokenDeRenovacionInvalidoException();
        }
        if (guardado.expira().isBefore(OffsetDateTime.now(reloj))) {
            throw new TokenDeRenovacionInvalidoException();
        }
        bd.sql("UPDATE tokens_de_renovacion SET usado = TRUE WHERE huella = ?").param(huella(token)).update();
        return new Renovado(guardado.usuarioId(), crear(guardado.usuarioId(), guardado.familia()));
    }

    /** Cerrar sesión: el token y todos los de su familia dejan de servir. */
    @Transactional
    public void revocar(String token) {
        bd.sql("SELECT familia FROM tokens_de_renovacion WHERE huella = ?")
                .param(huella(token))
                .query(UUID.class)
                .optional()
                .ifPresent(this::revocarFamilia);
    }

    private void revocarFamilia(UUID familia) {
        bd.sql("DELETE FROM tokens_de_renovacion WHERE familia = ?").param(familia).update();
    }

    /** Una vez al día, los vencidos se borran. */
    @Scheduled(cron = "0 30 3 * * *")
    public void borrarVencidos() {
        bd.sql("DELETE FROM tokens_de_renovacion WHERE expira < ?").param(OffsetDateTime.now(reloj)).update();
    }

    private static String huella(String token) {
        try {
            byte[] sha = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(sha);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
```

- **No son JWT**: un token de renovación no tiene que decir nada, solo ser imposible de adivinar. **`SecureRandom`** da bytes al azar de calidad criptográfica (el `Random` común es predecible), y `Base64.getUrlEncoder()` los vuelve un texto que se puede mandar en JSON.
- **`FOR UPDATE`** bloquea la fila hasta que termine la transacción: si el mismo token llega dos veces a la vez, la segunda espera a la primera, y ya lo verá usado.
- **`revocar`** (cerrar sesión) borra a toda la familia. Si el token no existe, no hace nada: cerrar una sesión que ya estaba cerrada no es un error.

> [!error] La revocación que se deshacía
>
> La primera versión de `renovar` llevaba un `@Transactional` simple, y al probarla, el token R2 **seguía sirviendo** después del robo. ¿Por qué? `revocarFamilia` borraba los tokens… y en seguida se lanzaba `TokenDeRenovacionInvalidoException`. Una excepción de tiempo de ejecución que sale de un método `@Transactional` **deshace la transacción**: el `DELETE` también. **`noRollbackFor`** dice qué excepciones **no** deshacen. Tiene que ir también en `TokenServicio.renovar`, porque la transacción es la suya (la de `TokensDeRenovacion` se une a ella), y es la de afuera la que decide.

```java title="src/main/java/com/tunombre/escuelaapi/seguridad/TokenDeRenovacionInvalidoException.java" en="escuela-api@l17"
package com.tunombre.escuelaapi.seguridad;

import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.ErrorResponseException;

/** Un token de renovación que no existe, venció, se revocó o ya se había usado: 401. */
public class TokenDeRenovacionInvalidoException extends ErrorResponseException {

    public TokenDeRenovacionInvalidoException() {
        super(HttpStatus.UNAUTHORIZED, problema(), null);
    }

    private static ProblemDetail problema() {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED,
                "El token de renovación no sirve: inicia sesión otra vez");
        problema.setTitle("No autorizado");
        return problema;
    }
}
```

Siempre el mismo mensaje, sea cual sea la causa: a quien tiene un token robado no hay que decirle si ya fue detectado.

## Emitir los dos

```java title="src/main/java/com/tunombre/escuelaapi/seguridad/TokenServicio.java" en="escuela-api@l17"
package com.tunombre.escuelaapi.seguridad;

import com.tunombre.escuelaapi.modelo.Usuario;
import com.tunombre.escuelaapi.repositorio.UsuarioRepositorio;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Los tokens de la API: uno de acceso (un JWT que vale 15 minutos) y uno de renovación (vale 30 días)
 * para pedir otro de acceso sin volver a mandar la contraseña.
 */
@Service
public class TokenServicio {

    public static final Duration VIGENCIA = Duration.ofMinutes(15);

    /** Lo que recibe el cliente al iniciar sesión o al renovar. */
    public record Tokens(String acceso, String renovacion) {}

    private final AuthenticationManager autenticacion;
    private final JwtEncoder codificador;
    private final UsuarioRepositorio usuarios;
    private final TokensDeRenovacion renovaciones;
    private final Clock reloj;

    public TokenServicio(AuthenticationManager autenticacion, JwtEncoder codificador, UsuarioRepositorio usuarios,
                         TokensDeRenovacion renovaciones, Clock reloj) {
        this.autenticacion = autenticacion;
        this.codificador = codificador;
        this.usuarios = usuarios;
        this.renovaciones = renovaciones;
        this.reloj = reloj;
    }

    /** Si el correo o la contraseña no coinciden, lanza BadCredentialsException (401). */
    @Transactional
    public Tokens emitir(String correo, String contrasena) {
        autenticacion.authenticate(UsernamePasswordAuthenticationToken.unauthenticated(correo, contrasena));
        Usuario usuario = usuarios.findByCorreo(correo).orElseThrow();
        return new Tokens(acceso(usuario), renovaciones.crear(usuario.getId()));
    }

    /**
     * Un token de renovación por uno de acceso nuevo (y otro de renovación). El rol se vuelve a leer de la
     * base: si a alguien le quitaron permisos, el token nuevo ya no los trae.
     */
    @Transactional(noRollbackFor = TokenDeRenovacionInvalidoException.class)
    public Tokens renovar(String renovacion) {
        TokensDeRenovacion.Renovado renovado = renovaciones.renovar(renovacion);
        Usuario usuario = usuarios.findById(renovado.usuarioId()).orElseThrow(TokenDeRenovacionInvalidoException::new);
        return new Tokens(acceso(usuario), renovado.nuevo());
    }

    public void revocar(String renovacion) {
        renovaciones.revocar(renovacion);
    }

    private String acceso(Usuario usuario) {
        Instant ahora = Instant.now(reloj);
        JwtClaimsSet datos = JwtClaimsSet.builder()
                .issuer("escuela-api")
                .subject(usuario.getCorreo())
                .issuedAt(ahora)
                .expiresAt(ahora.plus(VIGENCIA))
                .claim("rol", usuario.getRol().name())
                .build();
        JwsHeader encabezado = JwsHeader.with(MacAlgorithm.HS256).build();
        return codificador.encode(JwtEncoderParameters.from(encabezado, datos)).getTokenValue();
    }
}
```

- El token de acceso ahora dura **15 minutos**.
- Al renovar, el usuario y su rol se **vuelven a leer de la base**. Si a un docente le quitaron un permiso, su próximo token de acceso ya no lo trae: el cambio tarda, a lo más, 15 minutos en notarse.

Y las tres rutas:

```java title="src/main/java/com/tunombre/escuelaapi/api/TokenApi.java" en="escuela-api@l17" fragmento
@Tag(name = "Acceso", description = "Obtener, renovar y revocar los tokens para usar la API")
@RestController
@SecurityRequirements  // ninguna de estas operaciones pide token de acceso
public class TokenApi {

    public record TokenPeticion(@Schema(example = "direccion@escuela.local") @NotBlank String correo,
                                @Schema(example = "admin123") @NotBlank String contrasena) {}

    public record RenovacionPeticion(@NotBlank String renovacion) {}

    public record TokenRespuesta(String token, String tipo, long expiraEnSegundos,
                                 String renovacion, long renovacionExpiraEnSegundos) {

        static TokenRespuesta de(TokenServicio.Tokens tokens) {
            return new TokenRespuesta(tokens.acceso(), "Bearer", TokenServicio.VIGENCIA.toSeconds(),
                    tokens.renovacion(), TokensDeRenovacion.VIGENCIA.toSeconds());
        }
    }

    private final TokenServicio tokens;

    public TokenApi(TokenServicio tokens) {
        this.tokens = tokens;
    }

    @Operation(summary = "Iniciar sesión", description = """
            El token se manda en cada petición: Authorization: Bearer <token>. Vale 15 minutos; \
            con "renovacion" se pide otro en /api/token/renovar sin volver a mandar la contraseña.""")
    @PostMapping("/api/token")
    public TokenRespuesta token(@Valid @RequestBody TokenPeticion peticion) {
        return TokenRespuesta.de(tokens.emitir(peticion.correo(), peticion.contrasena()));
    }

    @Operation(summary = "Renovar el token", description = """
            Cada token de renovación sirve una sola vez: la respuesta trae uno nuevo. \
            Si se usa uno que ya se había usado, se cierran todas las sesiones que salieron de él.""")
    @ApiResponse(responseCode = "401", description = "El token de renovación no sirve: hay que iniciar sesión")
    @PostMapping("/api/token/renovar")
    public TokenRespuesta renovar(@Valid @RequestBody RenovacionPeticion peticion) {
        return TokenRespuesta.de(tokens.renovar(peticion.renovacion()));
    }

    @Operation(summary = "Cerrar sesión", description = "El token de renovación deja de servir. "
            + "El de acceso sigue valiendo hasta que venza: por eso dura poco.")
    @ApiResponse(responseCode = "204", description = "Listo (también si el token ya no existía)")
    @PostMapping("/api/token/revocar")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revocar(@Valid @RequestBody RenovacionPeticion peticion) {
        tokens.revocar(peticion.renovacion());
    }
}
```

La respuesta sigue teniendo `token`, `tipo` y `expiraEnSegundos` como antes, más dos campos: el cliente del módulo anterior sigue funcionando sin cambios (y sin renovar: pide un token nuevo cada vez que corre). En `SeguridadConfig`, las tres son públicas: quien renueva todavía no tiene un token de acceso válido.

```java title="src/main/java/com/tunombre/escuelaapi/config/SeguridadConfig.java" en="escuela-api@l17" fragmento
.requestMatchers("/api/token", "/api/token/renovar", "/api/token/revocar", "/actuator/health").permitAll()
```

## Probarlo

```consola
$ RESPUESTA=$(curl -s -H "Content-Type: application/json" -d '{"correo": "lucia.mendez@escuela.local", "contrasena": "docente123"}' http://localhost:8080/api/token)
$ echo "$RESPUESTA" | jq -c '{tipo, expiraEnSegundos, renovacionExpiraEnSegundos, renovacion: (.renovacion | length)}'
{"tipo":"Bearer","expiraEnSegundos":900,"renovacionExpiraEnSegundos":2592000,"renovacion":43}
$ R1=$(echo "$RESPUESTA" | jq -r .renovacion)
$ NUEVA=$(curl -s -H "Content-Type: application/json" -d "{\"renovacion\": \"$R1\"}" http://localhost:8080/api/token/renovar)
$ R2=$(echo "$NUEVA" | jq -r .renovacion)
$ [ "$R1" != "$R2" ] && echo "R2 es otro"
R2 es otro
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $(echo "$NUEVA" | jq -r .token)" http://localhost:8080/api/alumnos
200
$ curl -s -w " %{http_code}\n" -H "Content-Type: application/json" -d "{\"renovacion\": \"$R1\"}" http://localhost:8080/api/token/renovar
{"detail":"El token de renovación no sirve: inicia sesión otra vez","status":401,"title":"No autorizado"} 401
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" -d "{\"renovacion\": \"$R2\"}" http://localhost:8080/api/token/renovar
401
```

- La respuesta trae el de acceso (900 segundos) y el de renovación (2 592 000 segundos, 30 días; 43 caracteres).
- Con R1 sale R2, otro distinto, y el token de acceso nuevo funciona.
- R1 otra vez: `401`. Y R2, que estaba bien, **también**: la familia entera se revocó.

Cerrar sesión:

```consola
$ R=$(curl -s -H "Content-Type: application/json" -d '{"correo": "lucia.mendez@escuela.local", "contrasena": "docente123"}' http://localhost:8080/api/token | jq -r .renovacion)
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" -d "{\"renovacion\": \"$R\"}" http://localhost:8080/api/token/revocar
204
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Content-Type: application/json" -d "{\"renovacion\": \"$R\"}" http://localhost:8080/api/token/renovar
401
$ psql -h localhost -U curso -d escuela_api -c "SELECT count(*) FROM tokens_de_renovacion"
 count
-------
     0
(1 fila)
```

`204`, y el token ya no sirve: en la tabla no queda ninguno.

> [!consejo] Dónde guarda el cliente sus tokens
>
> Un programa de escritorio o una app de celular, en el almacén seguro del sistema (el llavero de macOS e iOS, el Keystore de Android). Una página web no tiene dónde guardar un token de renovación a salvo del JavaScript de la página: lo común es que el servidor lo mande en una **cookie** `HttpOnly; Secure; SameSite=Strict`, que el JavaScript no puede leer. Pero con cookies vuelve la protección CSRF; por eso muchas páginas web prefieren las sesiones de siempre.

## Un límite de intentos

`POST /api/token` responde en una fracción de segundo. Un programa puede probar miles de contraseñas por minuto para el correo de la dirección. Hace falta un **límite**: unos cuantos intentos por minuto desde la misma dirección IP.

La forma clásica es la **cubeta de fichas** (*token bucket*): cada IP tiene una cubeta con 5 fichas; cada intento gasta una; se recargan solas, una cada 12 segundos (60 / 5), hasta llenarse. Sin fichas, **`429 Too Many Requests`**, con el encabezado **`Retry-After`**: cuántos segundos esperar. Permite ráfagas cortas (cinco intentos seguidos está bien: alguien se equivocó al escribir) y frena a quien insiste.

```java title="src/main/java/com/tunombre/escuelaapi/seguridad/LimiteDeIntentos.java" en="escuela-api@l17"
package com.tunombre.escuelaapi.seguridad;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

/**
 * Un límite de intentos para iniciar sesión y renovar tokens, por dirección IP: sin él, alguien podría
 * probar miles de contraseñas por minuto. Es una "cubeta de fichas": cada IP tiene N fichas, cada intento
 * gasta una y se recargan solas, una cada (60 / N) segundos. Sin fichas, 429.
 *
 * Las cubetas viven en la memoria de este servidor: con varios servidores, cada uno llevaría su cuenta
 * (para eso se guardan en algo compartido, como Redis).
 */
@Component
public class LimiteDeIntentos extends OncePerRequestFilter {

    private record Cubeta(double fichas, Instant revisada, boolean permitida) {}

    private final int porMinuto;
    private final Duration recarga;
    private final Map<String, Cubeta> cubetas = new ConcurrentHashMap<>();
    private final Clock reloj;
    private final HandlerExceptionResolver errores;

    public LimiteDeIntentos(@Value("${escuela.intentos.por-minuto}") int porMinuto, Clock reloj,
                            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver errores) {
        this.porMinuto = porMinuto;
        this.recarga = Duration.ofMinutes(1).dividedBy(porMinuto);
        this.reloj = reloj;
        this.errores = errores;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest peticion) {
        return !"POST".equals(peticion.getMethod())
                || !(peticion.getRequestURI().equals("/api/token") || peticion.getRequestURI().equals("/api/token/renovar"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest peticion, HttpServletResponse respuesta, FilterChain cadena)
            throws ServletException, IOException {
        Instant ahora = reloj.instant();
        // compute() cambia la cubeta de una IP sin que otra petición de la misma IP se meta a la mitad
        Cubeta cubeta = cubetas.compute(peticion.getRemoteAddr(), (ip, anterior) -> {
            double fichas = anterior == null ? porMinuto : recargar(anterior, ahora);
            return fichas >= 1 ? new Cubeta(fichas - 1, ahora, true) : new Cubeta(fichas, ahora, false);
        });
        if (cubeta.permitida()) {
            cadena.doFilter(peticion, respuesta);
        } else {
            // Cuánto falta para la siguiente ficha, redondeado hacia arriba
            long faltan = (long) Math.ceil((1 - cubeta.fichas()) * recarga.toMillis() / 1000.0);
            errores.resolveException(peticion, respuesta, null, new DemasiadosIntentosException(Math.max(faltan, 1)));
        }
    }

    /**
     * Las fichas que tiene ahora: las de antes más las que se recargaron, sin pasar del máximo. Si el reloj
     * del servidor se atrasó (un ajuste de hora), no se recargan, pero tampoco se quitan.
     */
    private double recargar(Cubeta cubeta, Instant ahora) {
        long pasaron = Math.max(0, Duration.between(cubeta.revisada(), ahora).toMillis());
        double nuevas = (double) pasaron / recarga.toMillis();
        return Math.min(porMinuto, cubeta.fichas() + nuevas);
    }

    /** Las cubetas llenas ya no hacen falta: se olvidan, para que el mapa no crezca sin fin. */
    @Scheduled(fixedRate = 10, timeUnit = TimeUnit.MINUTES)
    public void olvidarLasLlenas() {
        Instant ahora = reloj.instant();
        cubetas.entrySet().removeIf(e -> recargar(e.getValue(), ahora) >= porMinuto);
    }
}
```

- **`ConcurrentHashMap.compute`** cambia la cubeta de una IP de forma atómica: dos peticiones de la misma IP a la vez no pueden gastar la misma ficha.
- **Las fichas se recargan al consultarlas**, según el tiempo que pasó desde la última vez: no hace falta ningún hilo que las llene.
- **`Math.max(0, …)`**: si el reloj se atrasa (un ajuste de hora del servidor, o el reloj falso de una prueba), no se quitan fichas. Una prueba que atrasa el reloj dos horas fue la que encontró ese caso.
- **`olvidarLasLlenas`**: una cubeta llena es igual a no tener cubeta, así que se borra; si no, el mapa guardaría todas las IP que alguna vez entraron.

```java title="src/main/java/com/tunombre/escuelaapi/seguridad/DemasiadosIntentosException.java" en="escuela-api@l17" fragmento
public class DemasiadosIntentosException extends ErrorResponseException {

    public DemasiadosIntentosException(long segundos) {
        super(HttpStatus.TOO_MANY_REQUESTS, problema(segundos), null);
        getHeaders().set(HttpHeaders.RETRY_AFTER, String.valueOf(segundos));
    }

    private static ProblemDetail problema(long segundos) {
        ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS,
                "Demasiados intentos: vuelve a intentarlo en " + segundos + (segundos == 1 ? " segundo" : " segundos"));
        problema.setTitle("Demasiadas peticiones");
        return problema;
    }
}
```

`getHeaders()` de una `ErrorResponseException` son los encabezados de la respuesta: `ResponseEntityExceptionHandler` los copia junto con el Problem Details.

El límite, en `application.properties`; en las pruebas es mucho mayor, porque piden tokens sin parar:

```properties title="src/main/resources/application.properties" en="escuela-api@l17" fragmento
# Intentos de iniciar sesión (o de renovar el token) por minuto, desde la misma IP
escuela.intentos.por-minuto=5
```

> [!aviso] La IP detrás de un proxy
>
> En producción, casi siempre hay algo delante de la aplicación (un balanceador, Nginx, Cloudflare), y `getRemoteAddr()` es **su** IP para todas las peticiones: un solo atacante bloquearía a todo el mundo. El proxy manda la IP real en `X-Forwarded-For`; con `server.request.header.forwarded.strategy=web-server`, Spring la usa como `getRemoteAddr()`. Solo actívalo si de verdad hay un proxy: si no, cualquiera puede inventarse ese encabezado.

```consola
$ for i in 1 2 3 4 5 6 7; do curl -s -o /dev/null -w "%{http_code} " -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "adivinando'$i'"}' http://localhost:8080/api/token; done; echo
401 401 401 401 401 429 429
$ curl -s -i -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | tr -d '\r' | grep -iE "^(HTTP|retry-after|\{)"
HTTP/1.1 429
Retry-After: 12
{"detail":"Demasiados intentos: vuelve a intentarlo en 12 segundos","status":429,"title":"Demasiadas peticiones"}
```

Cinco intentos equivocados (`401`), y del sexto en adelante, `429`, también con la contraseña correcta: quien la sabe, espera 12 segundos. Las cubetas viven en la **memoria** de este servidor: con varias copias de la API, cada una llevaría su cuenta, y el límite se guardaría en algo compartido (Redis es lo usual, y bibliotecas como Bucket4j ya traen la cubeta hecha).

## Las pruebas

```java title="src/test/java/com/tunombre/escuelaapi/api/TokenApiTests.java" en="escuela-api@l17" fragmento
    void conElTokenDeRenovacionSeObtieneOtroDeAcceso() throws Exception {
        String renovacion = renovacionDe("lucia.mendez@escuela.local", "docente123");
        String acceso = campo(renovar(renovacion), "$.token");

        assertThat(mvc.get().uri("/api/alumnos").header("Authorization", "Bearer " + acceso)).hasStatusOk();
    }

    @Test
    void reusarUnTokenDeRenovacionCierraTodaLaSesion() throws Exception {
        String primero = renovacionDe("lucia.mendez@escuela.local", "docente123");
        String segundo = campo(renovar(primero), "$.renovacion");

        // Alguien usa otra vez el primero: lo copió. Ya no sirve ninguno de los dos
        assertThat(renovar(primero)).hasStatus(HttpStatus.UNAUTHORIZED);
        assertThat(renovar(segundo)).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void unTokenRevocadoNoSirve() throws Exception {
        String renovacion = renovacionDe("lucia.mendez@escuela.local", "docente123");
        assertThat(mvc.post().uri("/api/token/revocar").contentType(MediaType.APPLICATION_JSON)
                .content("{\"renovacion\": \"%s\"}".formatted(renovacion)))
                .hasStatus(HttpStatus.NO_CONTENT);

        assertThat(renovar(renovacion)).hasStatus(HttpStatus.UNAUTHORIZED);
    }
}
```

```java title="src/test/java/com/tunombre/escuelaapi/api/LimiteDeIntentosTests.java" en="escuela-api@l17" fragmento
/** Con un límite de 3 por minuto (en las demás pruebas es de 1000). */
@SpringBootTest(properties = "escuela.intentos.por-minuto=3")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LimiteDeIntentosTests {

    @Autowired
    private MockMvcTester mvc;

    private MockMvcTester.MockMvcRequestBuilder intentoDesde(String ip) {
        return mvc.post().uri("/api/token").contentType(MediaType.APPLICATION_JSON)
                .content("{\"correo\": \"lucia.mendez@escuela.local\", \"contrasena\": \"otra\"}")
                .with(peticion -> {
                    peticion.setRemoteAddr(ip);
                    return peticion;
                });
    }

    @Test
    void alCuartoIntentoEnUnMinutoEs429() {
        for (int i = 0; i < 3; i++) {
            assertThat(intentoDesde("10.0.0.1")).hasStatus(HttpStatus.UNAUTHORIZED);
        }
        assertThat(intentoDesde("10.0.0.1"))
                .hasStatus(HttpStatus.TOO_MANY_REQUESTS)
                .hasHeader("Retry-After", "20");   // 60 / 3: una ficha cada 20 segundos
    }

    @Test
    void cadaIpLlevaSuCuenta() {
        for (int i = 0; i < 3; i++) {
            intentoDesde("10.0.0.2").exchange();
        }
        assertThat(intentoDesde("10.0.0.3")).hasStatus(HttpStatus.UNAUTHORIZED);
    }
}
```

- **`@SpringBootTest(properties = …)`** cambia una propiedad solo para esa clase de pruebas. Spring arma para ella su propio contexto (las demás siguen con el límite de 1000).
- **`.with(peticion -> …)`** cambia la petición de prueba antes de mandarla: aquí, la IP de donde viene. Cada prueba usa otras IP, para que la cuenta de una no afecte a la otra.

> [!resumen] En resumen
>
> Un **token de acceso** corto (15 minutos, JWT, sin consultar la base) y uno de **renovación** largo (30 días, al azar con `SecureRandom`, guardado como **huella**). Cada token de renovación sirve **una vez** (**rotación**); si llega uno ya usado, alguien lo copió y se revoca a toda su **familia**. `POST /api/token/revocar` cierra la sesión. Cuidado: una excepción deshace la transacción, también lo que ya se había borrado; **`noRollbackFor`** lo evita. Un **límite de intentos** por IP con una **cubeta de fichas** frena a quien prueba contraseñas: **`429`** con **`Retry-After`**.

> [!ejercicio] Practica
>
> 1. Agrega `POST /api/token/revocar-todo`, que cierre **todas** las sesiones del usuario (con su token de acceso), para el botón "Cerrar sesión en todos los dispositivos".
> 2. Hoy el límite es por IP. Agrega otro por **correo**: 10 intentos fallidos por hora para el mismo correo, venga de donde venga. ¿Qué problema tiene bloquear por correo? (Pista: alguien que quiera molestar a la dirección.)
> 3. Haz que el cliente de `escuela-cliente` guarde el token de renovación en un archivo y lo use la próxima vez, en lugar de pedir la contraseña. ¿Qué permisos debería tener ese archivo?

---
titulo: "Seguridad con tokens JWT"
resumen: "Una API sin sesión ni cookies: el cliente cambia su correo y contraseña por un token JWT firmado, y lo manda en cada petición en `Authorization: Bearer`. Spring Security como servidor de recursos OAuth2, firmas HMAC con `NimbusJwtEncoder`, el rol dentro del token, reglas por método de HTTP y el permiso por grupo con `@PreAuthorize`, también en Swagger UI."
minutos: 35
orden: 8
---

Ahora mismo, cualquiera que llegue a la API puede borrar alumnos. Hay que saber **quién** hace cada petición y qué puede hacer, con las mismas reglas del control escolar: la dirección puede todo; un docente, solo ver a los alumnos de sus grupos y ponerles calificaciones.

## ¿Por qué no una sesión?

En el control escolar, el navegador mandaba correo y contraseña una vez, el servidor guardaba una **sesión** y el navegador la recordaba con una cookie. Para una API eso no va bien:

- Los clientes no siempre son navegadores: una app de celular o un programa no manejan cookies con naturalidad.
- El servidor tiene que **guardar** las sesiones. Si hay varias copias del servidor, todas tienen que compartirlas.
- Las cookies se mandan solas, y por eso hace falta la protección CSRF.

La alternativa es un **token**: el cliente manda su correo y contraseña **una vez**, recibe un texto firmado que dice quién es, y lo manda en **cada petición**, en un encabezado:

```texto
Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJpc3MiOi…
```

El servidor no guarda nada: le basta con revisar la firma.

## Qué es un JWT

Un **JWT** (*JSON Web Token*, se pronuncia "yot") son tres partes en Base64 separadas por puntos:

| Parte | Qué lleva |
| --- | --- |
| Encabezado | Cómo está firmado: `{"alg": "HS256"}` |
| Contenido (*claims*) | Los datos: quién es (`sub`), quién lo emitió (`iss`), cuándo (`iat`), cuándo vence (`exp`) y lo que quieras agregar (`rol`) |
| Firma | El encabezado y el contenido, firmados con una llave secreta |

Lo importante:

- **El contenido no está cifrado**, solo codificado: cualquiera que tenga el token puede leerlo. Nunca pongas ahí nada secreto.
- **Nadie puede cambiarlo** sin la llave: si alguien cambia `"rol": "DOCENTE"` por `"ADMIN"`, la firma ya no coincide y el servidor lo rechaza.
- **Vence**, y hasta que vence, **sirve**. El servidor no guarda los tokens, así que no puede "cerrar la sesión" de uno robado. Por eso duran poco: aquí, una hora.

> [!nota] Una llave o dos
>
> Aquí, la misma API emite y revisa los tokens, con una llave secreta compartida (HMAC, `HS256`). Cuando son varios servicios, lo común es un **servidor de autorización** aparte (Keycloak, Auth0, Spring Authorization Server…) que firma con una llave **privada** (`RS256`), y cada API revisa la firma con la llave **pública**, que se puede repartir sin riesgo. En Spring, la API solo cambiaría la configuración del decodificador: `spring.security.oauth2.resourceserver.jwt.issuer-uri=https://…`.

## Las dependencias

```kotlin title="build.gradle.kts" en="escuela-api@l08" fragmento
implementation("org.springframework.boot:spring-boot-starter-security")
implementation("org.springframework.boot:spring-boot-starter-security-oauth2-resource-server")
```

Y en las pruebas, `spring-boot-starter-security-test`. El nombre "servidor de recursos OAuth2" (*resource server*) es el término del estándar para "una API que recibe tokens y los revisa".

## Los usuarios

La migración `V2` agrega los usuarios y los grupos de cada docente, igual que en el control escolar:

```sql title="src/main/resources/db/migration/V2__usuarios.sql" en="escuela-api@l08"
-- Quién puede usar la API: la dirección y los docentes, con los grupos de cada docente
CREATE TABLE usuarios (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    correo     VARCHAR(120) NOT NULL UNIQUE,
    nombre     VARCHAR(120) NOT NULL,
    contrasena VARCHAR(100) NOT NULL,
    rol        VARCHAR(10)  NOT NULL CHECK (rol IN ('ADMIN', 'DOCENTE'))
);

CREATE TABLE asignaciones (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    docente_id BIGINT     NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    grado      INTEGER    NOT NULL CHECK (grado BETWEEN 1 AND 6),
    grupo      VARCHAR(1) NOT NULL CHECK (grupo IN ('A', 'B', 'C')),
    UNIQUE (docente_id, grado, grupo)
);
```

Los datos de ejemplo agregan a los dos docentes de siempre, con la contraseña `docente123`:

```sql title="src/main/resources/db/datos/R__datos_de_ejemplo.sql" en="escuela-api@l08" fragmento
-- Datos de ejemplo para desarrollo (solo con el perfil dev). La contraseña de los docentes es docente123.
INSERT INTO usuarios (correo, nombre, contrasena, rol) VALUES
    ('lucia.mendez@escuela.local', 'Lucía Méndez',
     '{bcrypt}$2a$10$GiMhw4MlFxkSt7CAZ.He8uLoppoOEvDUgfvxNJTawh3zsbLXdakIa', 'DOCENTE'),
    ('jorge.ramirez@escuela.local', 'Jorge Ramírez',
     '{bcrypt}$2a$10$GiMhw4MlFxkSt7CAZ.He8uLoppoOEvDUgfvxNJTawh3zsbLXdakIa', 'DOCENTE')
ON CONFLICT (correo) DO NOTHING;

-- Lucía tiene 1° A y 1° B; Jorge, 2° A
INSERT INTO asignaciones (docente_id, grado, grupo)
SELECT u.id, a.grado, a.grupo
FROM (VALUES ('lucia.mendez@escuela.local', 1, 'A'),
             ('lucia.mendez@escuela.local', 1, 'B'),
             ('jorge.ramirez@escuela.local', 2, 'A')) AS a (correo, grado, grupo)
JOIN usuarios u ON u.correo = a.correo
ON CONFLICT DO NOTHING;
```

Del control escolar, copia también (cambiando el paquete) las entidades `Usuario`, `Rol` y `Asignacion`, y `UsuarioDetallesServicio`, que busca a un usuario por su correo para Spring Security (repasa [Usuarios e inicio de sesión](/cursos/java/proyecto-escuela/usuarios-e-inicio-de-sesion.html)). `CrearAdministrador` crea a la dirección al arrancar si no hay ningún administrador, con la contraseña de `escuela.admin.contrasena`. Los repositorios:

```java title="src/main/java/com/tunombre/escuelaapi/repositorio/UsuarioRepositorio.java" en="escuela-api@l08" fragmento
public interface UsuarioRepositorio extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByCorreo(String correo);

    long countByRol(Rol rol);
}
```

```java title="src/main/java/com/tunombre/escuelaapi/repositorio/AsignacionRepositorio.java" en="escuela-api@l08" fragmento
public interface AsignacionRepositorio extends JpaRepository<Asignacion, Long> {

    boolean existsByDocenteCorreoAndGradoAndGrupo(String correo, int grado, String grupo);
}
```

## La configuración de seguridad

```java title="src/main/java/com/tunombre/escuelaapi/config/SeguridadConfig.java" en="escuela-api@l08"
package com.tunombre.escuelaapi.config;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import java.nio.charset.StandardCharsets;
import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
public class SeguridadConfig {

    @Bean
    public SecurityFilterChain seguridad(HttpSecurity http) {
        http
            .authorizeHttpRequests(reglas -> reglas
                .requestMatchers("/api/token", "/actuator/health").permitAll()
                .requestMatchers("/v3/api-docs/**", "/swagger-ui/**", "/swagger-ui.html").permitAll()
                // Dar de alta, cambiar o dar de baja alumnos: solo la dirección
                .requestMatchers(HttpMethod.POST, "/api/alumnos").hasRole("ADMIN")
                .requestMatchers(HttpMethod.PUT, "/api/alumnos/*").hasRole("ADMIN")
                .requestMatchers(HttpMethod.DELETE, "/api/alumnos/*").hasRole("ADMIN")
                // Lo demás, con un token válido (y los permisos por grupo de @PreAuthorize)
                .anyRequest().authenticated())
            // Cada petición trae su token: no hay sesión ni cookies, así que tampoco hace falta CSRF
            .sessionManagement(sesion -> sesion.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .csrf(csrf -> csrf.disable())
            // Lee "Authorization: Bearer <token>", revisa la firma y el vencimiento, y saca el usuario y su rol
            .oauth2ResourceServer(servidor -> servidor.jwt(jwt -> jwt.jwtAuthenticationConverter(rolDelToken())));
        return http.build();
    }

    /** El rol viaja en el dato "rol" del token (ADMIN, DOCENTE); Spring Security lo quiere como ROLE_ADMIN. */
    private static JwtAuthenticationConverter rolDelToken() {
        JwtGrantedAuthoritiesConverter roles = new JwtGrantedAuthoritiesConverter();
        roles.setAuthoritiesClaimName("rol");
        roles.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter convertidor = new JwtAuthenticationConverter();
        convertidor.setJwtGrantedAuthoritiesConverter(roles);
        return convertidor;
    }

    /** La llave con la que se firman y se revisan los tokens (HMAC con SHA-256: la misma para las dos cosas). */
    @Bean
    public SecretKey llaveDeTokens(@Value("${escuela.jwt.secreto}") String secreto) {
        byte[] bytes = secreto.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            throw new IllegalStateException("escuela.jwt.secreto debe tener al menos 32 bytes");
        }
        return new SecretKeySpec(bytes, "HmacSHA256");
    }

    @Bean
    public JwtEncoder codificadorDeTokens(SecretKey llave) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(llave));
    }

    @Bean
    public JwtDecoder decodificadorDeTokens(SecretKey llave) {
        return NimbusJwtDecoder.withSecretKey(llave).macAlgorithm(MacAlgorithm.HS256).build();
    }

    /** Revisa correo y contraseña contra la tabla usuarios; lo usa TokenServicio. */
    @Bean
    public AuthenticationManager autenticacion(UserDetailsService usuarios, PasswordEncoder codificador) {
        DaoAuthenticationProvider proveedor = new DaoAuthenticationProvider(usuarios);
        proveedor.setPasswordEncoder(codificador);
        return new ProviderManager(proveedor);
    }

    @Bean
    public PasswordEncoder codificadorDeContrasenas() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}
```

Por partes:

- **Las reglas**: pedir un token, la salud y la documentación son públicas. Dar de alta, cambiar o borrar alumnos, solo la dirección, y aquí sí importa el **método**: `GET /api/alumnos` lo puede usar un docente, `POST /api/alumnos` no. Todo lo demás pide un token válido.
- **`STATELESS`**: Spring Security no crea sesiones ni las busca. Cada petición se juzga solo por su token.
- **`csrf.disable()`**: el ataque CSRF aprovecha que el navegador manda las **cookies** solo. Aquí no hay cookies: el token lo pone el cliente a mano en cada petición, y una página ajena no puede hacerlo por él. Desactivar CSRF en una aplicación **con** sesión sería un error grave; en una API sin estado, es lo correcto.
- **`oauth2ResourceServer(… jwt(…))`**: lee el encabezado `Authorization: Bearer`, revisa la firma, el vencimiento y la fecha de emisión, y si todo está bien, el usuario de la petición es el `sub` del token. Si no, responde `401` sin llegar al controlador.
- **`rolDelToken()`**: por omisión, Spring busca los permisos en un dato `scope` del token. El rol viaja en `rol`, y Spring Security lo quiere con el prefijo `ROLE_` para que funcionen `hasRole("ADMIN")` y `@PreAuthorize`.
- **La llave**: `HmacSHA256` exige al menos 32 bytes; si la llave es más corta, la aplicación no arranca (mejor que firmar con una llave débil). Con ella se arman el **codificador** (firma tokens) y el **decodificador** (revisa la firma de los que llegan).
- **`AuthenticationManager`**: revisa un correo y una contraseña contra la tabla `usuarios`, como lo hacía el formulario de inicio de sesión. Aquí lo usará `TokenServicio`.

La llave y la contraseña inicial vienen de variables de entorno:

```properties title="src/main/resources/application.properties" en="escuela-api@l08" fragmento
# La llave que firma los tokens: al menos 32 caracteres al azar, de una variable de entorno.
# Quien la conozca puede fabricar tokens de cualquier usuario
escuela.jwt.secreto=${ESCUELA_JWT_SECRETO}

# El primer administrador, si todavía no hay ninguno (la contraseña, de una variable de entorno)
escuela.admin.correo=direccion@escuela.local
escuela.admin.contrasena=${ESCUELA_ADMIN_CONTRASENA:}
```

`${ESCUELA_JWT_SECRETO}` no tiene valor por omisión: sin la variable, la aplicación no arranca. En el perfil `dev` hay valores conocidos:

```properties title="src/main/resources/application-dev.properties" en="escuela-api@l08" fragmento
# En desarrollo, una llave y una contraseña conocidas (nunca en producción)
escuela.jwt.secreto=llave-de-desarrollo-de-32-bytes-o-mas
escuela.admin.contrasena=admin123
```

> [!aviso] La llave es la puerta
>
> Con la llave, cualquiera puede fabricar un token de la dirección que la API aceptará. Nunca la escribas en el código ni en un `.properties` de producción. Genera una al azar, por ejemplo con `openssl rand -base64 48`, y guárdala donde guardas las contraseñas del servidor. Si se filtra, cámbiala: todos los tokens emitidos dejan de servir.

## Emitir tokens

```java title="src/main/java/com/tunombre/escuelaapi/seguridad/TokenServicio.java" en="escuela-api@l08"
package com.tunombre.escuelaapi.seguridad;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

/** Cambia un correo y una contraseña por un token firmado, que vale una hora. */
@Service
public class TokenServicio {

    public static final Duration VIGENCIA = Duration.ofHours(1);

    private final AuthenticationManager autenticacion;
    private final JwtEncoder codificador;
    private final Clock reloj;

    public TokenServicio(AuthenticationManager autenticacion, JwtEncoder codificador, Clock reloj) {
        this.autenticacion = autenticacion;
        this.codificador = codificador;
        this.reloj = reloj;
    }

    /** Si el correo o la contraseña no coinciden, lanza BadCredentialsException (401). */
    public String emitir(String correo, String contrasena) {
        Authentication usuario = autenticacion.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(correo, contrasena));
        String rol = usuario.getAuthorities().stream()
                .map(GrantedAuthority::getAuthority)
                .filter(a -> a.startsWith("ROLE_"))
                .map(a -> a.substring("ROLE_".length()))
                .findFirst().orElseThrow();
        Instant ahora = Instant.now(reloj);
        JwtClaimsSet datos = JwtClaimsSet.builder()
                .issuer("escuela-api")
                .subject(usuario.getName())
                .issuedAt(ahora)
                .expiresAt(ahora.plus(VIGENCIA))
                .claim("rol", rol)
                .build();
        JwsHeader encabezado = JwsHeader.with(MacAlgorithm.HS256).build();
        return codificador.encode(JwtEncoderParameters.from(encabezado, datos)).getTokenValue();
    }
}
```

- **`authenticate`** revisa correo y contraseña. Si no coinciden, lanza `BadCredentialsException`, sin decir cuál de los dos estaba mal (decir "ese correo no existe" le enseña a un atacante qué correos sí existen).
- El rol se saca de los permisos del usuario (`ROLE_ADMIN` → `ADMIN`).
- **`JwtClaimsSet`** arma el contenido: quién emite (`iss`), quién es (`sub`, su correo), cuándo se emitió y cuándo vence, y el rol.
- La hora viene del **`Clock`** de la aplicación (un *bean* en `ConfiguracionGeneral`), para que las pruebas puedan fabricar tokens vencidos.

Y la ruta para pedirlo:

```java title="src/main/java/com/tunombre/escuelaapi/api/TokenApi.java" en="escuela-api@l08"
package com.tunombre.escuelaapi.api;

import com.tunombre.escuelaapi.seguridad.TokenServicio;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.security.SecurityRequirements;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Acceso", description = "Obtener un token para usar la API")
@RestController
public class TokenApi {

    public record TokenPeticion(@Schema(example = "direccion@escuela.local") @NotBlank String correo,
                                @Schema(example = "admin123") @NotBlank String contrasena) {}

    public record TokenRespuesta(String token, String tipo, long expiraEnSegundos) {}

    private final TokenServicio tokens;

    public TokenApi(TokenServicio tokens) {
        this.tokens = tokens;
    }

    @Operation(summary = "Obtener un token", description = "Se manda en cada petición: Authorization: Bearer <token>. Vale una hora.")
    @SecurityRequirements  // esta operación no pide token
    @PostMapping("/api/token")
    public TokenRespuesta token(@Valid @RequestBody TokenPeticion peticion) {
        String token = tokens.emitir(peticion.correo(), peticion.contrasena());
        return new TokenRespuesta(token, "Bearer", TokenServicio.VIGENCIA.toSeconds());
    }
}
```

Los *records* de la petición y la respuesta van dentro de la clase porque nadie más los usa. `@SecurityRequirements` vacío le dice a la documentación que esta ruta no pide token (abajo verás por qué hace falta).

Un correo o una contraseña equivocados deben responder `401` con un Problem Details, como todo lo demás. En `ManejoDeErrores`:

```java title="src/main/java/com/tunombre/escuelaapi/api/ManejoDeErrores.java" en="escuela-api@l08" fragmento
/** /api/token con un correo o una contraseña que no coinciden (sin decir cuál de los dos). */
@ExceptionHandler
public ProblemDetail credencialesIncorrectas(BadCredentialsException ex) {
    ProblemDetail problema = ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED,
            "Correo o contraseña incorrectos");
    problema.setTitle("No autorizado");
    return problema;
}
```

## Un docente solo ve sus grupos

Las reglas de `SeguridadConfig` dicen **qué rol** puede usar cada ruta. La regla de los grupos depende de los **datos**: Lucía puede ver al alumno 1 (1° A) y no al 8 (2° A). Como en el control escolar, se resuelve en dos lugares.

En la **lista**, filtrando: un docente solo encuentra a los alumnos de sus grupos. Una *Specification* más, con una subconsulta `EXISTS` sobre las asignaciones:

```java title="src/main/java/com/tunombre/escuelaapi/repositorio/AlumnoEspecificaciones.java" en="escuela-api@l08" fragmento
/** Solo los alumnos de los grupos asignados al docente con ese correo. */
public static Specification<Alumno> deLosGruposDe(String correoDocente) {
    return (alumno, consulta, cb) -> {
        // EXISTS (SELECT 1 FROM asignaciones s WHERE s.docente.correo = ? AND s.grado = alumno.grado AND …)
        Subquery<Integer> asignado = consulta.subquery(Integer.class);
        Root<Asignacion> s = asignado.from(Asignacion.class);
        asignado.select(cb.literal(1)).where(
                cb.equal(s.get("docente").get("correo"), correoDocente),
                cb.equal(s.get("grado"), alumno.get("grado")),
                cb.equal(s.get("grupo"), alumno.get("grupo")));
        return cb.exists(asignado);
    };
}
```

```java title="src/main/java/com/tunombre/escuelaapi/servicio/AlumnoServicio.java" en="escuela-api@l08" fragmento
/**
 * Una página de alumnos que cumplen los filtros, en el orden que pida el Pageable.
 * Si correoDocente no es null, solo de los grupos de ese docente.
 */
public Page<Alumno> buscar(FiltroAlumnos filtro, String correoDocente, Pageable pagina) {
    Specification<Alumno> consulta = Specification.unrestricted();
    if (correoDocente != null) {
        consulta = consulta.and(deLosGruposDe(correoDocente));
    }
```

En **un alumno** y sus calificaciones, con `@PreAuthorize` y un *bean* que decide:

```java title="src/main/java/com/tunombre/escuelaapi/seguridad/Permisos.java" en="escuela-api@l08"
package com.tunombre.escuelaapi.seguridad;

import com.tunombre.escuelaapi.repositorio.AlumnoRepositorio;
import com.tunombre.escuelaapi.repositorio.AsignacionRepositorio;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/** "Un docente solo ve a los alumnos de sus grupos", para @PreAuthorize("@permisos…"). */
@Component("permisos")
public class Permisos {

    private final AsignacionRepositorio asignaciones;
    private final AlumnoRepositorio alumnos;

    public Permisos(AsignacionRepositorio asignaciones, AlumnoRepositorio alumnos) {
        this.asignaciones = asignaciones;
        this.alumnos = alumnos;
    }

    /** La dirección ve a todos; un docente, a los de sus grupos. Si el alumno no existe, sí: que responda 404. */
    public boolean puedeVerAlumno(Long id) {
        Authentication usuario = SecurityContextHolder.getContext().getAuthentication();
        return esAdmin(usuario) || alumnos.findById(id)
                .map(a -> asignaciones.existsByDocenteCorreoAndGradoAndGrupo(usuario.getName(), a.getGrado(), a.getGrupo()))
                .orElse(true);
    }

    public static boolean esAdmin(Authentication usuario) {
        return usuario.getAuthorities().stream().anyMatch(permiso -> permiso.getAuthority().equals("ROLE_ADMIN"));
    }

    /** El correo del docente para filtrar sus alumnos, o null si es la dirección (ve a todos). */
    public static String docenteOTodos(Authentication usuario) {
        return esAdmin(usuario) ? null : usuario.getName();
    }
}
```

`usuario.getName()` es el `sub` del token: el correo. Si el alumno no existe, `puedeVerAlumno` deja pasar, para que el controlador responda `404` y no un `403` que no aclara nada.

```java title="src/main/java/com/tunombre/escuelaapi/api/AlumnoApi.java" en="escuela-api@l08" fragmento
/**
 * Una página de alumnos: ?texto=…&grado=…&grupo=… para filtrar, ?pagina=0&tamano=10 para paginar y
 * ?orden=apellidos,desc para ordenar. Sin orden, por apellidos y nombre.
 */
@Operation(summary = "Buscar alumnos", description = "Filtra por texto (nombre, apellidos o matrícula), grado y grupo. "
        + "Páginas de 10 (a lo más 50), por apellidos y nombre si no se pide otro orden.")
@GetMapping
public PagedModel<AlumnoRespuesta> lista(@ParameterObject FiltroAlumnos filtro,
                                         @ParameterObject @PageableDefault(size = 10, sort = {"apellidos", "nombre"})
                                         Pageable pagina, Authentication usuario) {
    // Un docente solo encuentra a los alumnos de sus grupos
    return new PagedModel<>(alumnos.buscar(filtro, Permisos.docenteOTodos(usuario), pagina).map(AlumnoRespuesta::de));
}

/** Si no existe, el servicio lanza NoEncontradoException: 404 con un Problem Details. */
@Operation(summary = "Un alumno")
@ApiResponse(responseCode = "200", description = "El alumno")
@ApiResponse(responseCode = "404", description = "No existe", content = @Content(schema = @Schema(implementation = ProblemDetail.class)))
@GetMapping("/{id}")
@PreAuthorize("@permisos.puedeVerAlumno(#id)")
public AlumnoRespuesta uno(@PathVariable Long id) {
```

Un parámetro **`Authentication`** en un método del controlador recibe al usuario de la petición. Y en `CalificacionApi`, la regla va en la **clase**, para todos sus métodos:

```java title="src/main/java/com/tunombre/escuelaapi/api/CalificacionApi.java" en="escuela-api@l08" fragmento
@RestController
@RequestMapping("/api/alumnos/{alumnoId}/calificaciones")
@PreAuthorize("@permisos.puedeVerAlumno(#alumnoId)")
```

## El token en Swagger UI

Para que Swagger UI pueda mandar el token, la documentación declara el esquema de seguridad:

```java title="src/main/java/com/tunombre/escuelaapi/config/DocumentacionConfig.java" en="escuela-api@l08" fragmento
.license(new License().name("Solo para uso interno de la escuela")))
// El botón "Authorize" de Swagger UI: se pega el token y va en cada petición
.components(new Components().addSecuritySchemes("token", new SecurityScheme()
        .type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")))
.addSecurityItem(new SecurityRequirement().addList("token"));
```

Con eso aparece un botón **Authorize** arriba a la derecha: pegas el token y Swagger UI lo manda en cada petición. `addSecurityItem` dice que **todas** las rutas piden token; por eso `TokenApi` lo quita con `@SecurityRequirements`.

## Probarlo

```consola
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/alumnos
401
$ curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "otra"}' http://localhost:8080/api/token | jq -c
{"detail":"Correo o contraseña incorrectos","status":401,"title":"No autorizado"}
$ TOKEN=$(curl -s -H "Content-Type: application/json" -d '{"correo": "direccion@escuela.local", "contrasena": "admin123"}' http://localhost:8080/api/token | jq -r .token)
$ echo "$TOKEN" | jq -R 'split(".")[1] | @base64d | fromjson' -c
{"iss":"escuela-api","sub":"direccion@escuela.local","exp":1797014044,"iat":1797010444,"rol":"ADMIN"}
$ curl -s -H "Authorization: Bearer $TOKEN" "http://localhost:8080/api/alumnos?tamano=2" | jq -c .page
{"size":2,"number":0,"totalElements":12,"totalPages":6}
$ LUCIA=$(curl -s -H "Content-Type: application/json" -d '{"correo": "lucia.mendez@escuela.local", "contrasena": "docente123"}' http://localhost:8080/api/token | jq -r .token)
$ curl -s -H "Authorization: Bearer $LUCIA" "http://localhost:8080/api/alumnos?tamano=50" | jq -c '.page.totalElements, ([.content[] | "\(.grado)° \(.grupo)"] | unique)'
7
["1° A","1° B"]
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $LUCIA" http://localhost:8080/api/alumnos/8
403
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer $LUCIA" http://localhost:8080/api/alumnos/8/calificaciones
403
$ curl -s -w "\n%{http_code}\n" -X PUT -H "Authorization: Bearer $LUCIA" -H "Content-Type: application/json" -d '{"calificacion": 9}' http://localhost:8080/api/alumnos/1/calificaciones/HISTORIA/1
{"materia":"HISTORIA","periodo":1,"calificacion":9.0}
201
$ curl -s -o /dev/null -w "%{http_code}\n" -X DELETE -H "Authorization: Bearer $LUCIA" http://localhost:8080/api/alumnos/1
403
$ curl -s -o /dev/null -w "%{http_code}\n" -H "Authorization: Bearer ${LUCIA}x" http://localhost:8080/api/alumnos
401
```

- Sin token, `401`. Con una contraseña equivocada, `401` con su Problem Details.
- `TOKEN=$(…)` guarda el token en una variable de la terminal, para usarlo en las peticiones siguientes.
- El contenido del token se lee sin ninguna llave: `jq` lo decodifica de Base64. `exp` e `iat` son segundos desde el 1 de enero de 1970; `exp` es una hora después.
- La dirección ve a los 12 alumnos. Lucía, a los 7 de sus grupos (1° A y 1° B).
- El alumno 8 es de 2° A: a Lucía se le niega (`403`), a él y a sus calificaciones.
- Lucía sí puede poner una calificación a un alumno de su grupo (`201`), pero no dar de baja a nadie (`403`).
- Un token con un carácter de más ya no tiene una firma válida: `401`.

En el navegador, abre http://localhost:8080/swagger-ui.html, pide un token en *Acceso → POST /api/token* (el ejemplo ya trae a la dirección), copia el `token` de la respuesta, pégalo en **Authorize** y prueba las demás rutas.

> [!resumen] En resumen
>
> Una API no usa sesiones: el cliente cambia su correo y contraseña por un **JWT** en `POST /api/token` y lo manda en cada petición en **`Authorization: Bearer`**. Un JWT es un contenido **legible por cualquiera** pero **firmado**: nadie lo cambia sin la llave, y vence. Con **`oauth2ResourceServer().jwt()`**, Spring Security revisa firma y vencimiento; la sesión es **`STATELESS`** y CSRF se desactiva porque no hay cookies. Los tokens se firman con **`NimbusJwtEncoder`** y una llave HMAC de al menos 32 bytes, que viene de una variable de entorno. Las reglas por rol y método van en `SeguridadConfig`; las que dependen de los datos, en un filtro de la lista y en **`@PreAuthorize`**.

> [!ejercicio] Practica
>
> 1. Cambia la vigencia a un minuto, pide un token, espera y vuelve a usarlo. ¿Qué dice el encabezado `WWW-Authenticate` de la respuesta (`curl -i`)?
> 2. Fabrica un token "de la dirección" cambiando `DOCENTE` por `ADMIN` en el contenido del token de Lucía (decodifica, cambia, vuelve a codificar en Base64 URL sin `=`). ¿Qué responde la API?
> 3. Hoy los `401` y `403` de Spring Security llegan sin cuerpo. Haz que respondan con un Problem Details: configura `exceptionHandling(e -> e.authenticationEntryPoint(…).accessDeniedHandler(…))` en `SeguridadConfig`.

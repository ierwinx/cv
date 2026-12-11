---
titulo: "Probar la API"
resumen: "Pruebas de la API completa con `@SpringBootTest` y `MockMvcTester`: el JSON de las respuestas con `bodyJson()` y rutas JSONPath, tokens de prueba con `jwt()` sin pasar por el inicio de sesión, el camino real de `/api/token` con un reloj falso para fabricar tokens vencidos, y una firma alterada."
minutos: 25
orden: 9
---

Una API es un **contrato**: los clientes dependen de que cada ruta responda lo mismo, con los mismos códigos y la misma forma de JSON. Un cambio que parece inocente (renombrar un campo del *record*, mover una regla de seguridad) puede romper a todos, y a diferencia de una página, nadie lo verá roto en la pantalla. Las pruebas son la red que lo atrapa.

Aquí probarás la API **de punta a punta**: la petición pasa por la seguridad, el controlador, el servicio y la base de datos de pruebas, como en producción, pero sin abrir un puerto. Repasa [Pruebas en Spring](/cursos/java/spring/pruebas.html) si algo de esto te suena nuevo.

## La base de pruebas

La base `escuela_api_test` que creaste en la lección 2, con los datos de ejemplo, una llave y un administrador propios:

```properties title="src/test/resources/application-test.properties" en="escuela-api@l09"
# Perfil test: su propia base de datos, con los datos de ejemplo
spring.datasource.url=jdbc:postgresql://localhost:5432/escuela_api_test
spring.flyway.locations=classpath:db/migration,classpath:db/datos

# Una llave y un administrador solo para las pruebas
escuela.jwt.secreto=llave-de-pruebas-de-32-bytes-o-mas
escuela.admin.contrasena=admin-de-prueba
```

Y en `build.gradle.kts`, que Gradle muestre cada prueba y, si una falla, qué se esperaba y qué llegó:

```kotlin title="build.gradle.kts" en="escuela-api@l09" fragmento
tasks.withType<Test> {
	useJUnitPlatform()
	// Muestra cada prueba en la terminal, y si una falla, qué se esperaba y qué llegó
	testLogging {
		events("passed", "skipped", "failed")
		exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
	}
}
```

## Tokens de prueba: `jwt()`

Para probar las reglas de la API, cada petición necesita un token. Pedir uno de verdad en cada prueba haría todo más lento y mezclaría dos cosas. **`jwt()`**, de `spring-security-test`, agrega a la petición un token **ya validado**: el filtro de seguridad no revisa firma ni vencimiento, y el usuario de la petición es el que digas.

```java title="src/test/java/com/tunombre/escuelaapi/api/AlumnoApiTests.java" en="escuela-api@l09" fragmento
/** Un token de la dirección, sin pasar por /api/token: jwt() arma uno ya validado. */
private static final RequestPostProcessor DIRECCION = jwt()
        .jwt(token -> token.subject("direccion@escuela.local"))
        .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));

/** Lucía tiene 1° A y 1° B en los datos de ejemplo. */
private static final RequestPostProcessor LUCIA = jwt()
        .jwt(token -> token.subject("lucia.mendez@escuela.local"))
        .authorities(new SimpleGrantedAuthority("ROLE_DOCENTE"));
```

- **`.jwt(token -> token.subject(…))`** define el contenido: aquí, el correo.
- **`.authorities(…)`** da los permisos directamente, ya con el prefijo `ROLE_`. (El convertidor de `SeguridadConfig`, que saca el rol del dato `rol`, no se usa con `jwt()`.)
- Un `RequestPostProcessor` se agrega a cualquier petición con `.with(DIRECCION)`.

## La API completa

```java title="src/test/java/com/tunombre/escuelaapi/api/AlumnoApiTests.java" en="escuela-api@l09"
package com.tunombre.escuelaapi.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;

import com.tunombre.escuelaapi.repositorio.AlumnoRepositorio;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;

/** La API completa, con su seguridad y su base de pruebas. Cada prueba se deshace al terminar. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AlumnoApiTests {

    /** Un token de la dirección, sin pasar por /api/token: jwt() arma uno ya validado. */
    private static final RequestPostProcessor DIRECCION = jwt()
            .jwt(token -> token.subject("direccion@escuela.local"))
            .authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));

    /** Lucía tiene 1° A y 1° B en los datos de ejemplo. */
    private static final RequestPostProcessor LUCIA = jwt()
            .jwt(token -> token.subject("lucia.mendez@escuela.local"))
            .authorities(new SimpleGrantedAuthority("ROLE_DOCENTE"));

    private static final String PABLO = """
            {"matricula": "A-013", "nombre": "Pablo", "apellidos": "Ortiz Vega",
             "fechaNacimiento": "2019-05-02", "grado": 2, "grupo": "B"}""";

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private AlumnoRepositorio alumnos;

    private Long idDe(String matricula) {
        return alumnos.findAll().stream().filter(a -> a.getMatricula().equals(matricula)).findFirst().orElseThrow().getId();
    }

    @Test
    void sinTokenNoHayAlumnos() {
        assertThat(mvc.get().uri("/api/alumnos")).hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void laDireccionVeATodos() {
        assertThat(mvc.get().uri("/api/alumnos").with(DIRECCION))
                .hasStatusOk()
                .bodyJson().extractingPath("$.page.totalElements").isEqualTo(12);
    }

    @Test
    void unDocenteSoloVeSusGrupos() {
        assertThat(mvc.get().uri("/api/alumnos?tamano=50").with(LUCIA))
                .hasStatusOk()
                .bodyJson().extractingPath("$.content[*].grado").asArray().hasSize(7).containsOnly(1);
        assertThat(mvc.get().uri("/api/alumnos/{id}", idDe("A-008")).with(LUCIA)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.get().uri("/api/alumnos/{id}/calificaciones", idDe("A-008")).with(LUCIA))
                .hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    void unAltaDevuelve201ConLaDireccionDelAlumno() {
        var respuesta = mvc.post().uri("/api/alumnos").with(DIRECCION)
                .contentType(MediaType.APPLICATION_JSON).content(PABLO).exchange();

        assertThat(respuesta).hasStatus(HttpStatus.CREATED);
        assertThat(respuesta).headers().hasValue("Location", "http://localhost/api/alumnos/" + idDe("A-013"));
        assertThat(respuesta).bodyJson().extractingPath("$.nombre").isEqualTo("Pablo");
    }

    @Test
    void unAltaInvalidaExplicaCadaCampo() {
        assertThat(mvc.post().uri("/api/alumnos").with(DIRECCION)
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"matricula": "13", "grado": 7}"""))
                .hasStatus(HttpStatus.BAD_REQUEST)
                .hasContentType(MediaType.APPLICATION_PROBLEM_JSON)
                .bodyJson()
                .hasPathSatisfying("$.errores.matricula", m -> m.assertThat().isEqualTo("debe tener la forma A-000"))
                .hasPathSatisfying("$.errores.grado", g -> g.assertThat().isEqualTo("debe ser menor que o igual a 6"));
    }

    @Test
    void unaMatriculaRepetidaEsUnConflicto() {
        mvc.post().uri("/api/alumnos").with(DIRECCION).contentType(MediaType.APPLICATION_JSON).content(PABLO).exchange();

        assertThat(mvc.post().uri("/api/alumnos").with(DIRECCION).contentType(MediaType.APPLICATION_JSON).content(PABLO))
                .hasStatus(HttpStatus.CONFLICT)
                .bodyJson().extractingPath("$.detail").isEqualTo("Ya existe un alumno con la matrícula A-013");
    }

    @Test
    void unDocenteNoDaDeAltaNiDeBaja() {
        assertThat(mvc.post().uri("/api/alumnos").with(LUCIA).contentType(MediaType.APPLICATION_JSON).content(PABLO))
                .hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.delete().uri("/api/alumnos/{id}", idDe("A-001")).with(LUCIA)).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(alumnos.existsByMatricula("A-001")).isTrue();
    }

    @Test
    void ponerUnaCalificacionDosVecesLaCreaYLuegoLaCambia() {
        String uri = "/api/alumnos/" + idDe("A-001") + "/calificaciones/HISTORIA/1";

        assertThat(mvc.put().uri(uri).with(LUCIA).contentType(MediaType.APPLICATION_JSON).content("{\"calificacion\": 8}"))
                .hasStatus(HttpStatus.CREATED);
        assertThat(mvc.put().uri(uri).with(LUCIA).contentType(MediaType.APPLICATION_JSON).content("{\"calificacion\": 9.5}"))
                .hasStatus(HttpStatus.OK)
                .bodyJson().extractingPath("$.calificacion").isEqualTo(9.5);
    }
}
```

- **`@SpringBootTest`** con **`@AutoConfigureMockMvc`** levanta la aplicación completa y prepara el `MockMvcTester`. **`@Transactional`** deshace cada prueba al terminar: el alta de Pablo no queda en la base para la siguiente.
- **`bodyJson()`** lee el cuerpo como JSON. **`extractingPath("$.page.totalElements")`** saca un valor con una ruta **JSONPath**: `$` es la raíz, `.page.totalElements` baja por los campos, `[*]` toma todos los elementos de un arreglo.
- **`hasPathSatisfying(ruta, verificación)`** revisa un valor sin sacarlo: aquí, el mensaje de cada campo inválido.
- **`hasContentType(MediaType.APPLICATION_PROBLEM_JSON)`** asegura que los errores sigan siendo Problem Details.
- **`exchange()`** manda la petición y guarda la respuesta, para revisar varias cosas de ella (el código, el encabezado `Location` y el cuerpo).
- Los ids no se escriben fijos: `idDe("A-008")` busca al alumno por su matrícula. Si las pruebas dependieran de que Pablo tenga el id 13, fallarían en cuanto alguien agregara un alumno a los datos de ejemplo.
- **`unDocenteNoDaDeAltaNiDeBaja`** revisa también la base: que la respuesta sea `403` no basta si el alumno se borró de todos modos.

## El camino real de los tokens

`jwt()` no prueba lo que pasa con un token de verdad: que `/api/token` lo emita, que la firma se revise y que un token vencido se rechace. Eso merece sus propias pruebas, sin atajos:

```java title="src/test/java/com/tunombre/escuelaapi/api/TokenApiTests.java" en="escuela-api@l09"
package com.tunombre.escuelaapi.api;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.jayway.jsonpath.JsonPath;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** El camino completo: pedir un token con correo y contraseña, y usarlo. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class TokenApiTests {

    @Autowired
    private MockMvcTester mvc;

    /** El reloj con el que se emiten los tokens. El que los revisa usa la hora real. */
    @MockitoBean
    private Clock reloj;

    @BeforeEach
    void horaActual() {
        when(reloj.instant()).thenReturn(Instant.now());
        when(reloj.getZone()).thenReturn(ZoneId.of("America/Mexico_City"));
    }

    private String tokenDe(String correo, String contrasena) throws Exception {
        var respuesta = mvc.post().uri("/api/token").contentType(MediaType.APPLICATION_JSON)
                .content("{\"correo\": \"%s\", \"contrasena\": \"%s\"}".formatted(correo, contrasena)).exchange();
        assertThat(respuesta).hasStatusOk();
        return JsonPath.read(respuesta.getResponse().getContentAsString(), "$.token");
    }

    @Test
    void conElTokenDeUnDocenteVeSusAlumnos() throws Exception {
        String token = tokenDe("lucia.mendez@escuela.local", "docente123");

        assertThat(mvc.get().uri("/api/alumnos").header("Authorization", "Bearer " + token))
                .hasStatusOk()
                .bodyJson().extractingPath("$.page.totalElements").isEqualTo(7);
    }

    @Test
    void unaContrasenaEquivocadaNoDaToken() {
        assertThat(mvc.post().uri("/api/token").contentType(MediaType.APPLICATION_JSON)
                .content("{\"correo\": \"lucia.mendez@escuela.local\", \"contrasena\": \"otra\"}"))
                .hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void unTokenVencidoNoSirve() throws Exception {
        // Emitido hace dos horas: venció hace una
        when(reloj.instant()).thenReturn(Instant.now().minusSeconds(2 * 60 * 60));
        String token = tokenDe("lucia.mendez@escuela.local", "docente123");

        assertThat(mvc.get().uri("/api/alumnos").header("Authorization", "Bearer " + token))
                .hasStatus(HttpStatus.UNAUTHORIZED);
    }

    @Test
    void unTokenAlteradoNoSirve() throws Exception {
        String token = tokenDe("lucia.mendez@escuela.local", "docente123");
        // Cambiar el último carácter rompe la firma
        String alterado = token.substring(0, token.length() - 1) + (token.endsWith("A") ? "B" : "A");

        assertThat(mvc.get().uri("/api/alumnos").header("Authorization", "Bearer " + alterado))
                .hasStatus(HttpStatus.UNAUTHORIZED);
    }
}
```

- **`tokenDe`** hace lo que haría un cliente: manda correo y contraseña, y saca el token del JSON con **`JsonPath.read`** (la biblioteca que usa `extractingPath`).
- **Un reloj falso.** `@MockitoBean` reemplaza el *bean* `Clock` de la aplicación. Normalmente da la hora actual; en `unTokenVencidoNoSirve` da la de hace dos horas, así que el token se emite **ya vencido**. Quien revisa los tokens usa la hora real, y lo rechaza. Así se prueba el vencimiento sin esperar una hora.
- **Una firma alterada**: cambiar un solo carácter del token basta para que la firma no coincida.

## Correrlas

```consola
$ ./gradlew test --rerun 2>&1 | grep -E "PASSED|FAILED|BUILD"
AlumnoApiTests > unaMatriculaRepetidaEsUnConflicto() PASSED
AlumnoApiTests > ponerUnaCalificacionDosVecesLaCreaYLuegoLaCambia() PASSED
AlumnoApiTests > unDocenteNoDaDeAltaNiDeBaja() PASSED
AlumnoApiTests > unAltaDevuelve201ConLaDireccionDelAlumno() PASSED
AlumnoApiTests > unDocenteSoloVeSusGrupos() PASSED
AlumnoApiTests > sinTokenNoHayAlumnos() PASSED
AlumnoApiTests > unAltaInvalidaExplicaCadaCampo() PASSED
AlumnoApiTests > laDireccionVeATodos() PASSED
TokenApiTests > unaContrasenaEquivocadaNoDaToken() PASSED
TokenApiTests > unTokenAlteradoNoSirve() PASSED
TokenApiTests > conElTokenDeUnDocenteVeSusAlumnos() PASSED
TokenApiTests > unTokenVencidoNoSirve() PASSED
BUILD SUCCESSFUL in 6s
```

Doce pruebas en unos segundos. El orden puede cambiar de una vez a otra: JUnit no garantiza en qué orden corren, y por eso ninguna debe depender de otra.

> [!consejo] Qué probar en una API
>
> No hace falta una prueba por cada combinación posible. Prueba **el contrato** (los códigos y los campos que usan los clientes), **las reglas de seguridad** (cada rol, en cada ruta que lo distingue, y que un `403` de verdad no haga nada) y **los casos que ya fallaron alguna vez**. Cuando encuentres un error, escribe primero la prueba que lo muestra, y luego corrígelo.

> [!resumen] En resumen
>
> `@SpringBootTest` con `@AutoConfigureMockMvc` y `@Transactional` prueba la API completa contra la base de pruebas, deshaciendo cada prueba. **`jwt()`** agrega un token ya validado con el usuario y los permisos que digas. **`bodyJson()`** con rutas **JSONPath** (`extractingPath`, `hasPathSatisfying`) revisa el JSON. El camino real de los tokens se prueba aparte: pedir uno en `/api/token`, usarlo, y con un **`Clock`** falso (`@MockitoBean`), fabricar uno vencido.

> [!ejercicio] Practica
>
> 1. Agrega una prueba que verifique que Jorge (2° A) no puede poner calificaciones al alumno `A-001`, y que la calificación no quedó guardada.
> 2. Agrega una prueba de `?orden=contrasena` que revise el código, el tipo de contenido y el `detail`.
> 3. Rompe algo a propósito (cambia el nombre de `fechaNacimiento` en `AlumnoRespuesta` a `nacimiento`) y mira qué prueba falla. ¿Alguna? Si ninguna lo detecta, escribe la que lo haría.

---
titulo: "Pruebas y producción"
resumen: "Cierra el control escolar: pruebas que protegen las reglas importantes (permisos por grupo, validación de calificaciones, `id` cambiados a mano, enlaces de un solo uso) con `@SpringBootTest`, `MockMvcTester`, `@WithUserDetails` y `@MockitoBean`; un perfil `https` para probar con cifrado, un perfil `prod` para el servidor, y el `.jar` de la versión 1.0.0."
minutos: 35
orden: 11
---

El sistema está completo. Antes de entregarlo falta asegurarse de que sigue funcionando **mañana**, cuando alguien cambie algo, y prepararlo para vivir en un servidor. Es lo que viste con la agenda en [Pruebas](/cursos/java/spring/pruebas.html), [HTTPS](/cursos/java/spring/https-con-spring.html) y [Empaquetar y ejecutar](/cursos/java/spring/empaquetar-y-ejecutar.html), aplicado a la escuela.

## Qué probar

No hace falta probar cada *getter*. Las pruebas que más valen son las de las reglas que, si se rompen, causan un problema serio **sin que nadie lo note**:

| Regla | Si se rompe… |
| --- | --- |
| Un docente solo ve sus grupos (lista, página, captura, boleta) | Datos privados de niños a la vista de quien no debe |
| La dirección es la única que entra a docentes, bitácora y altas | Cualquier docente puede dar de alta o de baja |
| Las calificaciones van del 5.0 al 10.0 | Boletas con un 11 |
| No se califica a un alumno ajeno cambiando el `id` | Calificaciones falsas |
| El promedio redondea bien | Un alumno reprueba por una décima mal calculada |
| Un enlace de recuperación sirve una vez y vence | Contraseñas cambiadas por quien encontró un correo viejo |

## La base de pruebas

Las pruebas usan su propia base, `escuela_test` (la creaste en la lección 2), con los mismos datos de ejemplo que en desarrollo. Se activa con el perfil `test`:

```properties title="src/test/resources/application-test.properties" en="escuela@l11"
# Perfil test: las pruebas usan su propia base de datos, nunca la de desarrollo
spring.datasource.url=jdbc:postgresql://localhost:5432/escuela_test

# Con los mismos datos de ejemplo que en desarrollo (Lucía tiene 1° A y 1° B; Jorge, 2° A)
spring.flyway.locations=classpath:db/migration,classpath:db/datos

# El administrador que crea CrearAdministrador en la base de pruebas
escuela.admin.contrasena=admin-de-prueba

# Sin servidor de correo en las pruebas
management.health.mail.enabled=false
```

Las propiedades de `src/test/resources` solo existen al correr las pruebas: no viajan en el `.jar`.

## Las reglas, con la aplicación completa

```java title="src/test/java/com/tunombre/escuela/EscuelaApplicationTests.java" en="escuela@l11"
package com.tunombre.escuela;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.modelo.Materia;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.repositorio.CalificacionRepositorio;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithUserDetails;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.annotation.Transactional;

/**
 * Las reglas más importantes del control escolar, con la aplicación completa y los datos de ejemplo.
 * Cada prueba se deshace al terminar (@Transactional).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class EscuelaApplicationTests {

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private AlumnoRepositorio alumnos;

    @Autowired
    private CalificacionRepositorio calificaciones;

    @Test
    @WithUserDetails("lucia.mendez@escuela.local")
    void unDocenteSoloVeLosAlumnosDeSusGrupos() {
        assertThat(mvc.get().uri("/alumnos"))
                .hasStatusOk()
                .model().extractingByKey("pagina")
                .satisfies(pagina -> assertThat(((Page<?>) pagina).getContent())
                        .hasSize(7)
                        .allSatisfy(a -> assertThat(((Alumno) a).getGrado()).isEqualTo(1)));
    }

    @Test
    @WithUserDetails("lucia.mendez@escuela.local")
    void unDocenteNoEntraAUnGrupoAjeno() {
        Alumno deOtroGrupo = alumnos.findAll().stream().filter(a -> a.getGrado() == 2).findFirst().orElseThrow();

        assertThat(mvc.get().uri("/calificaciones/2/A")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.get().uri("/alumnos/{id}", deOtroGrupo.getId())).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.get().uri("/alumnos/{id}/boleta.pdf", deOtroGrupo.getId())).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    @WithUserDetails("lucia.mendez@escuela.local")
    void unDocenteNoEntraALasPaginasDeLaDireccion() {
        assertThat(mvc.get().uri("/docentes")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.get().uri("/bitacora")).hasStatus(HttpStatus.FORBIDDEN);
        assertThat(mvc.get().uri("/alumnos/nuevo")).hasStatus(HttpStatus.FORBIDDEN);
    }

    @Test
    @WithUserDetails("lucia.mendez@escuela.local")
    void unaCalificacionFueraDeRangoNoSeGuarda() {
        Alumno ana = alumnos.findAll().stream().filter(a -> a.getMatricula().equals("A-001")).findFirst().orElseThrow();
        long antes = calificaciones.count();

        assertThat(mvc.post().uri("/calificaciones/1/A").with(csrf())
                .param("materia", Materia.HISTORIA.name()).param("periodo", "1")
                .param("renglones[0].alumnoId", ana.getId().toString())
                .param("renglones[0].calificacion", "11"))
                .hasStatusOk()
                .model().hasErrors();

        assertThat(calificaciones.count()).isEqualTo(antes);
    }

    @Test
    @WithUserDetails("lucia.mendez@escuela.local")
    void unaCapturaValidaSeGuarda() {
        Alumno ana = alumnos.findAll().stream().filter(a -> a.getMatricula().equals("A-001")).findFirst().orElseThrow();

        assertThat(mvc.post().uri("/calificaciones/1/A").with(csrf())
                .param("materia", Materia.HISTORIA.name()).param("periodo", "1")
                .param("renglones[0].alumnoId", ana.getId().toString())
                .param("renglones[0].calificacion", "9.5"))
                .hasStatus(HttpStatus.FOUND)
                .hasRedirectedUrl("/calificaciones/1/A?materia=HISTORIA&periodo=1");

        assertThat(calificaciones.findByAlumno(ana))
                .anySatisfy(c -> {
                    assertThat(c.getMateria()).isEqualTo(Materia.HISTORIA);
                    assertThat(c.getCalificacion()).isEqualByComparingTo("9.5");
                });
    }

    @Test
    @WithUserDetails("lucia.mendez@escuela.local")
    void noSePuedeCalificarAUnAlumnoDeOtroGrupoCambiandoElId() {
        Alumno deOtroGrupo = alumnos.findAll().stream().filter(a -> a.getGrado() == 2).findFirst().orElseThrow();

        assertThat(mvc.post().uri("/calificaciones/1/A").with(csrf())
                .param("materia", Materia.HISTORIA.name()).param("periodo", "1")
                .param("renglones[0].alumnoId", deOtroGrupo.getId().toString())
                .param("renglones[0].calificacion", "10"))
                .hasStatus(HttpStatus.BAD_REQUEST);
    }

    @Test
    @WithUserDetails("lucia.mendez@escuela.local")
    void laBoletaEsUnPdf() {
        Alumno ana = alumnos.findAll().stream().filter(a -> a.getMatricula().equals("A-001")).findFirst().orElseThrow();

        assertThat(mvc.get().uri("/alumnos/{id}/boleta.pdf", ana.getId()))
                .hasStatusOk()
                .hasContentType(MediaType.APPLICATION_PDF)
                .body().asString().startsWith("%PDF-");
    }
}
```

- **`@SpringBootTest` + `@AutoConfigureMockMvc`** arrancan la aplicación completa, con su seguridad y su base, y **`MockMvcTester`** hace peticiones sin abrir un puerto.
- **`@WithUserDetails("lucia.mendez@escuela.local")`** ejecuta la prueba como si Lucía hubiera iniciado sesión: carga al usuario con **tu** `UsuarioDetallesServicio`, así que tiene su rol real y sus grupos reales. (`@WithMockUser` inventa un usuario que no existe en la base; aquí no serviría, porque los permisos se consultan en la tabla de asignaciones.)
- **`@Transactional`** en la clase deshace lo que haga cada prueba al terminar: la captura de `unaCapturaValidaSeGuarda` no afecta a las demás.
- **`.with(csrf())`** agrega un token CSRF válido a los POST; sin él, Spring Security respondería 403 y la prueba no probaría lo que dice.
- **`.model().extractingByKey("pagina")`** revisa lo que el controlador puso en el modelo, sin leer el HTML: Lucía ve 7 alumnos y todos son de primero.
- Cada prueba se llama como la regla que protege. Cuando una falle dentro de un año, su nombre dirá qué se rompió.

## Una prueba unitaria

El promedio es un cálculo puro: no necesita Spring ni base de datos. Una prueba unitaria corre en milisegundos:

```java title="src/test/java/com/tunombre/escuela/servicio/CalificacionServicioTest.java" en="escuela@l11"
package com.tunombre.escuela.servicio;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.Arrays;
import org.junit.jupiter.api.Test;

/** Una prueba unitaria: sin Spring ni base de datos, solo el cálculo. */
class CalificacionServicioTest {

    @Test
    void elPromedioIgnoraLosPeriodosSinCalificarYRedondeaAUnDecimal() {
        // (8.5 + 9.0) / 2 = 8.75, que se redondea "hacia arriba desde la mitad" a 8.8
        assertThat(CalificacionServicio.promedio(Arrays.asList(new BigDecimal("8.5"), null, new BigDecimal("9.0"))))
                .isEqualByComparingTo("8.8");
    }

    @Test
    void sinCalificacionesNoHayPromedio() {
        assertThat(CalificacionServicio.promedio(Arrays.asList(null, null, null))).isNull();
    }
}
```

`promedio` no es `private`, sino *de paquete* (sin modificador): la prueba está en el mismo paquete, `servicio`, y la puede llamar. Es una forma común de hacer probable un método sin hacerlo público.

## Imitar el correo y el reloj

¿Cómo se prueba que un enlace **vence a los 30 minutos** sin esperar 30 minutos? ¿Y que se manda un correo, sin un servidor de correo? Con **`@MockitoBean`**: reemplaza un *bean* de la aplicación por un imitador de Mockito, que responde lo que tú le digas y recuerda cómo lo llamaron.

```java title="src/test/java/com/tunombre/escuela/servicio/RecuperacionServicioTest.java" en="escuela@l11"
package com.tunombre.escuela.servicio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;

/** El servicio de verdad con su base de datos; el correo y el reloj, imitados. */
@SpringBootTest
@ActiveProfiles("test")
@Transactional
class RecuperacionServicioTest {

    private static final Instant AHORA = Instant.parse("2026-12-11T16:00:00Z");

    @Autowired
    private RecuperacionServicio recuperacion;

    @MockitoBean
    private CorreoServicio correos;

    @MockitoBean
    private Clock reloj;

    @BeforeEach
    void relojFijo() {
        when(reloj.instant()).thenReturn(AHORA);
        when(reloj.getZone()).thenReturn(ZoneId.of("America/Mexico_City"));
    }

    /** Pide un enlace y devuelve el token que se mandó por correo. */
    private String pedirEnlace() {
        recuperacion.solicitar("lucia.mendez@escuela.local");
        ArgumentCaptor<String> texto = ArgumentCaptor.forClass(String.class);
        verify(correos).enviar(eq("lucia.mendez@escuela.local"), anyString(), texto.capture(), eq("recuperacion"), anyMap());
        return texto.getValue().replaceAll("(?s).*/recuperar/(\\S+).*", "$1");
    }

    @Test
    void unEnlaceSirveUnaSolaVez() {
        String token = pedirEnlace();

        assertThat(recuperacion.cambiar(token, "contrasena-nueva")).isTrue();
        assertThat(recuperacion.cambiar(token, "otra-mas")).isFalse();
    }

    @Test
    void unEnlaceVencidoNoSirve() {
        String token = pedirEnlace();

        when(reloj.instant()).thenReturn(AHORA.plusSeconds(31 * 60));

        assertThat(recuperacion.vigente(token)).isEmpty();
        assertThat(recuperacion.cambiar(token, "contrasena-nueva")).isFalse();
    }

    @Test
    void aUnCorreoQueNoExisteNoSeLeMandaNada() {
        recuperacion.solicitar("nadie@escuela.local");

        verify(correos, never()).enviar(any(), any(), any(), any(), any());
    }
}
```

- **El reloj imitado** dice que son las 16:00. Para que el enlace venza, basta con cambiar su respuesta a 31 minutos después: `when(reloj.instant()).thenReturn(AHORA.plusSeconds(31 * 60))`. Por eso, desde la lección 2, el código pide la hora a un `Clock` inyectado y nunca a `Instant.now()` a secas.
- **El correo imitado** no manda nada. **`ArgumentCaptor`** atrapa el texto que se le pasó a `enviar`, y de ahí se saca el token, igual que lo haría una persona con su correo.
- **`verify(correos, never())`** comprueba que con un correo inexistente no se intentó mandar nada.

> [!nota] Una prueba que encontró un error de verdad
>
> La primera vez que corrió `unEnlaceSirveUnaSolaVez`, falló: el segundo `cambiar` con el mismo token devolvía `true`. Todo pasaba en la misma transacción de la prueba, y el `UPDATE` masivo de `usarTodosLosDe` había marcado el token como usado **en la base**, pero JPA seguía teniendo en memoria el objeto viejo, con `usado = false`. En la aplicación real cada petición es otra transacción y no se notaba, pero el código dependía de una casualidad. La corrección fue `@Modifying(flushAutomatically = true, clearAutomatically = true)`, que ya viste en la lección 10. Para eso sirven las pruebas.

## Correrlas

Para ver cada prueba en la terminal, y el detalle cuando una falla, se configura la tarea `test`:

```kotlin title="build.gradle.kts" en="escuela@l11" fragmento
tasks.withType<Test> {
	useJUnitPlatform()
	// Muestra cada prueba en la terminal, y si una falla, qué se esperaba y qué llegó
	testLogging {
		events("passed", "skipped", "failed")
		exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
	}
}
```

```consola
$ ./gradlew test --rerun 2>&1 | grep -E "PASSED|FAILED|BUILD"
EscuelaApplicationTests > noSePuedeCalificarAUnAlumnoDeOtroGrupoCambiandoElId() PASSED
EscuelaApplicationTests > unaCapturaValidaSeGuarda() PASSED
EscuelaApplicationTests > unDocenteSoloVeLosAlumnosDeSusGrupos() PASSED
EscuelaApplicationTests > laBoletaEsUnPdf() PASSED
EscuelaApplicationTests > unDocenteNoEntraAUnGrupoAjeno() PASSED
EscuelaApplicationTests > unDocenteNoEntraALasPaginasDeLaDireccion() PASSED
EscuelaApplicationTests > unaCalificacionFueraDeRangoNoSeGuarda() PASSED
CalificacionServicioTest > sinCalificacionesNoHayPromedio() PASSED
CalificacionServicioTest > elPromedioIgnoraLosPeriodosSinCalificarYRedondeaAUnDecimal() PASSED
RecuperacionServicioTest > unEnlaceVencidoNoSirve() PASSED
RecuperacionServicioTest > aUnCorreoQueNoExisteNoSeLeMandaNada() PASSED
RecuperacionServicioTest > unEnlaceSirveUnaSolaVez() PASSED
BUILD SUCCESSFUL in 6s
```

`--rerun` las vuelve a correr aunque nada haya cambiado (si no, Gradle diría que ya están al día). Cuando una falla, Gradle muestra qué se esperaba y qué llegó, como la del recuadro de arriba:

```texto
RecuperacionServicioTest > unEnlaceSirveUnaSolaVez() FAILED
    Expecting value to be false but was true
```

## HTTPS

Para probar con cifrado en tu máquina, un perfil `https` igual al de la agenda. Primero, el certificado de desarrollo, en la carpeta `certificados/` (que está en `.gitignore`):

```consola
$ mkdir -p certificados
$ keytool -genkeypair -alias escuela -keyalg EC -groupname secp256r1 -validity 365 -dname "CN=localhost" -ext "SAN=dns:localhost,ip:127.0.0.1" -storetype PKCS12 -keystore certificados/escuela.p12 -storepass cambiame
```

```properties title="src/main/resources/application-https.properties" en="escuela@l11"
# Perfil https: el control escolar atiende en https://localhost:8443
server.port=8443

# El certificado y su llave privada están en el paquete SSL "escuela"
server.ssl.bundle=escuela
spring.ssl.bundle.jks.escuela.keystore.location=file:certificados/escuela.p12
spring.ssl.bundle.jks.escuela.keystore.password=${ESCUELA_CERTIFICADO_CONTRASENA}
spring.ssl.bundle.jks.escuela.keystore.type=PKCS12
spring.ssl.bundle.jks.escuela.key.alias=escuela

# En este puerto se atiende HTTP solo para mandar a HTTPS (lo usa RedireccionAHttps)
escuela.puerto-http=8080

# HTTP/2 y la cookie de sesión solo por HTTPS
server.http2.enabled=true
server.servlet.session.cookie.secure=true

# Los enlaces de los correos, también con https
escuela.url=https://localhost:8443
```

Fíjate en la última línea: con HTTPS, los enlaces de los correos de recuperación también deben llevar `https://`.

La redirección de HTTP a HTTPS es la misma clase de la agenda, con la propiedad `escuela.puerto-http`:

```java title="src/main/java/com/tunombre/escuela/config/RedireccionAHttps.java" en="escuela@l11"
package com.tunombre.escuela.config;

import org.apache.catalina.connector.Connector;
import org.apache.tomcat.util.descriptor.web.SecurityCollection;
import org.apache.tomcat.util.descriptor.web.SecurityConstraint;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

/**
 * Con el perfil https, Tomcat también escucha en el puerto HTTP, pero solo para
 * redirigir cada petición a la misma dirección en HTTPS.
 */
@Component
@Profile("https")
public class RedireccionAHttps implements WebServerFactoryCustomizer<TomcatServletWebServerFactory> {

    private final int puertoHttp;
    private final int puertoHttps;

    public RedireccionAHttps(@Value("${escuela.puerto-http}") int puertoHttp,
                             @Value("${server.port}") int puertoHttps) {
        this.puertoHttp = puertoHttp;
        this.puertoHttps = puertoHttps;
    }

    @Override
    public void customize(TomcatServletWebServerFactory fabrica) {
        Connector http = new Connector(TomcatServletWebServerFactory.DEFAULT_PROTOCOL);
        http.setPort(puertoHttp);
        http.setRedirectPort(puertoHttps);
        fabrica.addAdditionalConnectors(http);

        // "CONFIDENTIAL" = todas las rutas exigen una conexión cifrada; si llega sin cifrar,
        // Tomcat la redirige al redirectPort
        fabrica.addContextCustomizers(contexto -> {
            SecurityCollection todas = new SecurityCollection();
            todas.addPattern("/*");
            SecurityConstraint soloCifrado = new SecurityConstraint();
            soloCifrado.setUserConstraint("CONFIDENTIAL");
            soloCifrado.addCollection(todas);
            contexto.addConstraint(soloCifrado);
        });
    }
}
```

Los perfiles se combinan: `dev,https` es "desarrollo, con cifrado":

```consola
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" http://localhost:8080/login
302 https://localhost:8443/login
$ curl -sk -o /dev/null -w "%{http_code} HTTP/%{http_version}\n" https://localhost:8443/login
200 HTTP/2
$ curl -sk https://localhost:8443/actuator/info | jq -c .build
{"artifact":"escuela","name":"escuela","time":"2026-12-11T17:09:07.593Z","version":"1.0.0","group":"com.tunombre"}
```

`-k` le dice a `curl` que acepte el certificado aunque no lo haya firmado una autoridad: es el que acabas de crear. `/actuator/info` muestra la versión del proyecto gracias a `buildInfo()`, que verás abajo.

## Producción

En un servidor, la aplicación normalmente no atiende HTTPS ella misma: lo hace un **proxy inverso** (nginx, Caddy) que tiene el certificado y le pasa las peticiones. El perfil `prod` está pensado para eso:

```properties title="src/main/resources/application-prod.properties" en="escuela@l11"
# Perfil "prod": en un servidor, detrás de un proxy inverso que atiende HTTPS (nginx, Caddy…)

# Confía en los encabezados X-Forwarded-* del proxy: la IP real de cada persona (para la bitácora) y el https://
server.request.header.forwarded.strategy=web-server

# La cookie de sesión solo viaja por HTTPS
server.servlet.session.cookie.secure=true

# Al apagarse, espera hasta 20 s a que terminen las peticiones en curso
spring.lifecycle.timeout-per-shutdown-phase=20s

# Los enlaces de los correos llevan la dirección pública (obligatoria en producción)
escuela.url=${ESCUELA_URL}

# Los registros, en un archivo que rota, en JSON
logging.file.name=${ESCUELA_REGISTROS:registros}/escuela.log
logging.structured.format.file=ecs
```

- **`server.request.header.forwarded.strategy=web-server`**: confía en los encabezados `X-Forwarded-For` y `X-Forwarded-Proto` del proxy. Sin esto, la bitácora registraría la IP del proxy en lugar de la de cada persona.
- **`escuela.url=${ESCUELA_URL}`**, sin valor por omisión: si falta la variable, la aplicación **no arranca**. Es mejor que arrancar y mandar correos con enlaces a `localhost`.
- Los registros, en JSON y en un archivo que rota, como en [Actuator y registros](/cursos/java/spring/actuator-y-registros.html).

La versión del proyecto pasa a `1.0.0`, y como en la agenda, solo se genera el `.jar` ejecutable:

```kotlin title="build.gradle.kts" en="escuela@l11" fragmento
group = "com.tunombre"
version = "1.0.0"
description = "Control escolar"
```

```kotlin title="build.gradle.kts" en="escuela@l11" fragmento
// Nombre y versión para /actuator/info
springBoot {
	buildInfo()
}
```

```kotlin title="build.gradle.kts" en="escuela@l11" fragmento
// Solo el .jar ejecutable
tasks.jar {
	enabled = false
}
```

`./gradlew build` corre las pruebas y, si pasan, arma el `.jar`. Si una prueba falla, no hay `.jar`: nada se entrega roto.

```consola
$ ./gradlew build 2>&1 | grep -E "FAILED|BUILD"
BUILD SUCCESSFUL in 6s
$ du -h build/libs/*.jar
 63M	build/libs/escuela-1.0.0.jar
```

En el servidor, el `.jar` se ejecuta con el perfil `prod` y sus secretos en variables de entorno:

```consola
$ export SPRING_PROFILES_ACTIVE=prod
$ export ESCUELA_URL=https://escuela.ejemplo.mx
$ export ESCUELA_BD_CONTRASENA='…'
$ export ESCUELA_ADMIN_CONTRASENA='…'
$ export SPRING_MAIL_HOST=smtp.ejemplo.mx SPRING_MAIL_PORT=587 SPRING_MAIL_USERNAME='…' SPRING_MAIL_PASSWORD='…'
$ java -jar escuela-1.0.0.jar
```

Para dejarlo como un servicio que arranca con la máquina, se reinicia si falla y se apaga con calma, usa la unidad de systemd y el archivo de variables de [Empaquetar y ejecutar](/cursos/java/spring/empaquetar-y-ejecutar.html), cambiando `agenda` por `escuela`. Y el caché AOT de esa lección también funciona aquí: el arranque baja a menos de la mitad.

> [!consejo] Lista para el día de la entrega
>
> - La base de producción tiene su propio usuario y una contraseña larga, que solo está en el servidor.
> - `ESCUELA_ADMIN_CONTRASENA` se borra del servidor después del primer inicio, y la dirección cambia su contraseña.
> - El proxy redirige HTTP a HTTPS y tiene un certificado de verdad (Caddy lo saca solo de Let's Encrypt).
> - Hay un respaldo diario de la base (`pg_dump`) que se guarda **fuera** del servidor, y alguna vez se probó restaurarlo.
> - Alguien revisa `/actuator/health` (un servicio de monitoreo que avise si sale `DOWN`).

## Lo que construiste

Un sistema web completo, de los que usan las escuelas de verdad:

- **Datos**: seis tablas con sus reglas también en la base, migraciones con Flyway y entidades validadas al arrancar.
- **Seguridad**: inicio de sesión, dos roles, permisos que dependen de los datos, CSRF, contraseñas con BCrypt y recuperación con tokens de un solo uso.
- **Funciones**: búsquedas con filtros y páginas, formularios con listas, una bitácora con eventos, boletas en PDF y correos.
- **Operación**: pruebas de las reglas importantes, HTTPS, un perfil de producción y un `.jar` versionado.

En el módulo siguiente, la misma escuela se vuelve una **API REST**: los mismos datos y reglas, pero para que los usen una app de celular u otro sistema, en lugar de un navegador.

> [!resumen] En resumen
>
> Las pruebas que más valen protegen las reglas cuya falla nadie notaría: permisos, rangos, `id` manipulados, enlaces que vencen. `@SpringBootTest` con `MockMvcTester` y `@WithUserDetails` prueba la aplicación completa como un usuario real; `@Transactional` deshace cada prueba. Las pruebas unitarias sirven para los cálculos puros. `@MockitoBean` reemplaza el reloj y el correo por imitadores, y `ArgumentCaptor` atrapa lo que se les pasó. El perfil `https` prueba con cifrado en desarrollo; el perfil `prod` confía en el proxy, exige la URL pública y registra en JSON. `./gradlew build` solo arma el `.jar` si las pruebas pasan.

> [!ejercicio] Practica
>
> 1. Escribe una prueba que compruebe que un docente **no** puede dar de baja a un alumno (POST a `/alumnos/{id}/eliminar` → 403) y que el alumno sigue en la base.
> 2. Escribe una prueba de la bitácora: después de dar de alta a un alumno como la dirección, debe existir un registro `ALTA_ALUMNO` con su matrícula. (Pista: con `@Transactional` en la prueba, el `@TransactionalEventListener` nunca corre, porque la transacción nunca se confirma. Busca qué hace `TestTransaction.flagForCommit()` y `TestTransaction.end()`.)
> 3. Arranca el `.jar` con el perfil `prod` sin definir `ESCUELA_URL` y lee el error. Luego defínela y comprueba que arranca.

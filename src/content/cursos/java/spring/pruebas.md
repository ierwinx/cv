---
titulo: "Pruebas en Spring"
resumen: "Prueba la agenda por capas: pruebas unitarias con Mockito, `@DataJpaTest` contra un PostgreSQL de pruebas, `@WebMvcTest` con `MockMvcTester` y `@MockitoBean` para controladores y seguridad, y `@SpringBootTest` para la aplicación completa. Con AssertJ para escribir las verificaciones."
minutos: 35
orden: 22
---

En la lección [Pruebas automáticas con JUnit](/cursos/java/proyectos/pruebas-con-junit.html) probaste clases sueltas. Una aplicación de Spring tiene más piezas: controladores, plantillas, seguridad, consultas a la base de datos. ¿Cómo se prueba todo eso sin abrir el navegador y hacer clic cada vez que cambias algo?

Probando **por capas**. Cada tipo de prueba carga solo lo necesario, y así es rápida y su falla apunta a un lugar concreto:

| Prueba | Qué carga | Para qué |
| --- | --- | --- |
| **Unitaria** (sin Spring) | Una clase y sus imitaciones | La lógica de un servicio |
| **`@DataJpaTest`** | Entidades, repositorios, Flyway y la base de datos | Consultas y restricciones |
| **`@WebMvcTest`** | Un controlador, sus plantillas, la seguridad | Rutas, validación, permisos, vistas |
| **`@SpringBootTest`** | Toda la aplicación | Que las piezas funcionen juntas |

Lo ideal es tener muchas de las primeras y pocas de la última, que es la más lenta.

## Lo que ya tienes

Spring Initializr ya agregó los *starters* de prueba, uno por cada *starter* de la aplicación:

```kotlin title="build.gradle.kts" en="agenda@l22" fragmento
testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
testImplementation("org.springframework.boot:spring-boot-starter-mail-test")
testImplementation("org.springframework.boot:spring-boot-starter-security-test")
testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
testRuntimeOnly("org.junit.platform:junit-platform-launcher")
```

Juntos traen **JUnit 5**, **AssertJ** (verificaciones), **Mockito** (imitaciones), las herramientas de prueba de Spring y de Spring Security. Las pruebas van en `src/test/java`, en el mismo paquete que la clase que prueban.

Y en Gradle, dos ajustes para ver más en la terminal:

```kotlin title="build.gradle.kts" en="agenda@l22" fragmento
tasks.withType<Test> {
	useJUnitPlatform()
	// Muestra cada prueba en la terminal, no solo las que fallan
	testLogging {
		events("passed", "skipped", "failed")
		// Y, si una falla, qué se esperaba y qué llegó
		exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL
	}
}
```

## AssertJ: verificaciones que se leen solas

En la lección de JUnit usaste `assertEquals(esperado, real)`. Spring y la mayoría de los proyectos usan **AssertJ**, que se lee de izquierda a derecha y tiene verificaciones para todo:

```java
assertThat(total).isEqualTo(3);
assertThat(nombre).startsWith("Ana").contains("Pérez");
assertThat(lista).hasSize(2).containsExactly("Ana", "Luis");
assertThat(contactos).extracting(Contacto::getNombre).contains("Ana Pérez");
assertThatThrownBy(() -> servicio.obtener(99L)).isInstanceOf(NoEncontradoException.class);
```

Todo empieza con `assertThat(…)` (de `org.assertj.core.api.Assertions`), y el editor te sugiere lo que sigue según el tipo.

## 1. Pruebas unitarias con Mockito

`ImportacionServicio` depende de `DirectorioRemoto` (la red) y de `ContactoServicio` (la base de datos). Para probar **su** lógica (quitar la extensión del teléfono, pasar el correo a minúsculas) no necesitas ninguna de las dos: las reemplazas por **imitaciones** (*mocks*).

```java title="src/test/java/com/tunombre/agenda/servicio/ImportacionServicioTest.java" en="agenda@l22"
package com.tunombre.agenda.servicio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.tunombre.agenda.cliente.DirectorioRemoto;
import com.tunombre.agenda.cliente.PersonaRemota;
import com.tunombre.agenda.formulario.ContactoFormulario;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

/** Una prueba unitaria: sin Spring, sin base de datos, sin red. Solo la clase y dos imitaciones. */
class ImportacionServicioTest {

    private final DirectorioRemoto directorio = mock(DirectorioRemoto.class);
    private final ContactoServicio contactos = mock(ContactoServicio.class);
    private final ImportacionServicio importacion = new ImportacionServicio(directorio, contactos);

    @Test
    void quitaLaExtensionDelTelefonoYPasaElCorreoAMinusculas() {
        when(directorio.personas()).thenReturn(List.of(
                new PersonaRemota(1, "Leanne Graham", "1-770-736-8031 x56442", "Sincere@april.biz")));
        when(contactos.agregarSiNoExisten(anyList())).thenReturn(1);

        int agregados = importacion.importar();

        assertThat(agregados).isEqualTo(1);
        ArgumentCaptor<List<ContactoFormulario>> enviados = ArgumentCaptor.captor();
        verify(contactos).agregarSiNoExisten(enviados.capture());
        assertThat(enviados.getValue()).containsExactly(
                new ContactoFormulario("Leanne Graham", "1-770-736-8031", "sincere@april.biz", null, null));
    }

    @Test
    void unDirectorioVacioNoAgregaNada() {
        when(directorio.personas()).thenReturn(List.of());

        assertThat(importacion.importar()).isZero();
    }
}
```

- **`mock(Clase.class)`** crea un objeto que parece de esa clase pero no hace nada: sus métodos devuelven `null`, `0` o colecciones vacías.
- **`when(…).thenReturn(…)`** le enseña qué responder: "cuando te pidan `personas()`, devuelve esta lista".
- **`verify(objeto).metodo(…)`** comprueba que se llamó, y con qué.
- **`ArgumentCaptor`** atrapa el argumento con el que se llamó, para revisarlo después.

Fíjate en que el servicio se crea con **`new`**: por eso la inyección por constructor es tan útil. No hay Spring, ni base de datos, ni red. Estas pruebas tardan milisegundos.

Las pruebas siguen el patrón **preparar, ejecutar, verificar** (*arrange, act, assert*), separado con líneas en blanco, y su nombre dice **qué** comprueban, como una frase.

## 2. La base de datos: @DataJpaTest

Las consultas se prueban contra una base de datos **real**. ¿Por qué no con imitaciones? Porque lo que quieres saber es si el SQL es correcto, y eso solo lo sabe PostgreSQL.

Las pruebas usan su **propia** base de datos, para nunca tocar la de desarrollo. Créala una vez (con un usuario que pueda crear bases, como el tuyo):

```consola
$ psql -d postgres -c "CREATE DATABASE agenda_test OWNER curso"
CREATE DATABASE
```

y apúntale con un perfil `test`, en **`src/test/resources`** (los archivos de ahí solo existen al correr las pruebas):

```properties title="src/test/resources/application-test.properties" en="agenda@l22"
# Perfil test: las pruebas usan su propia base de datos, nunca la de desarrollo
spring.datasource.url=jdbc:postgresql://localhost:5432/agenda_test

# El administrador que crea CrearAdministrador en la base de pruebas
agenda.admin.contrasena=admin-de-prueba

# Las fotos de las pruebas, dentro de build/ (se borran con ./gradlew clean)
agenda.fotos=build/fotos-de-prueba
```

```java title="src/test/java/com/tunombre/agenda/repositorio/ContactoRepositorioTest.java" en="agenda@l22"
package com.tunombre.agenda.repositorio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.modelo.Grupo;
import com.tunombre.agenda.modelo.GrupoConTotal;
import java.time.LocalDate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.data.jpa.test.autoconfigure.DataJpaTest;
import org.springframework.boot.jdbc.test.autoconfigure.AutoConfigureTestDatabase;
import org.springframework.boot.jpa.test.autoconfigure.TestEntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;

/** Solo la capa de datos (entidades, repositorios, Flyway) contra el PostgreSQL de pruebas. */
@DataJpaTest
@AutoConfigureTestDatabase(replace = AutoConfigureTestDatabase.Replace.NONE)
@ActiveProfiles("test")
class ContactoRepositorioTest {

    @Autowired
    private ContactoRepositorio repositorio;

    @Autowired
    private GrupoRepositorio grupos;

    @Autowired
    private TestEntityManager bd;

    @Test
    void buscaPorNombreSinImportarMayusculas() {
        bd.persist(new Contacto("Ana Pérez", "111 111 1111", null, null, null));
        bd.persist(new Contacto("Mariana Ruiz", "222 222 2222", null, null, null));
        bd.persist(new Contacto("Luis Gómez", "333 333 3333", null, null, null));

        var pagina = repositorio.findByNombreContainingIgnoreCase("ANA", PageRequest.of(0, 10));

        assertThat(pagina.getContent()).extracting(Contacto::getNombre)
                .containsExactlyInAnyOrder("Ana Pérez", "Mariana Ruiz");
    }

    @Test
    void encuentraLosCumpleanerosDeUnDia() {
        bd.persist(new Contacto("Ana Pérez", "111 111 1111", null, LocalDate.of(1990, 3, 14), null));
        bd.persist(new Contacto("Luis Gómez", "222 222 2222", null, LocalDate.of(1985, 3, 15), null));

        assertThat(repositorio.cumpleanerosDelDia(3, 14)).extracting(Contacto::getNombre).containsExactly("Ana Pérez");
    }

    @Test
    void cuentaLosContactosDeCadaGrupo() {
        Grupo familia = grupos.findAllByOrderByNombre().stream()
                .filter(grupo -> grupo.getNombre().equals("Familia")).findFirst().orElseThrow();
        bd.persist(new Contacto("Ana Pérez", "111 111 1111", null, null, familia));
        bd.persist(new Contacto("Luis Gómez", "222 222 2222", null, null, familia));

        assertThat(grupos.conTotales()).contains(new GrupoConTotal(familia.getId(), "Familia", 2));
    }

    @Test
    void noAceptaDosContactosConElMismoTelefono() {
        repositorio.saveAndFlush(new Contacto("Ana Pérez", "111 111 1111", null, null, null));

        assertThatThrownBy(() -> repositorio.saveAndFlush(new Contacto("Otra Ana", "111 111 1111", null, null, null)))
                .isInstanceOf(DataIntegrityViolationException.class);
    }
}
```

- **`@DataJpaTest`** carga solo la capa de datos: entidades, repositorios, `DataSource` y Flyway (que crea las tablas en `agenda_test` con las migraciones de siempre; sin los datos de ejemplo, que son del perfil `dev`). Ni controladores ni servicios.
- Por omisión, `@DataJpaTest` cambia tu base por una en memoria (H2). **`@AutoConfigureTestDatabase(replace = NONE)`** le dice que no: usa la que configuraste. Probar contra el mismo motor que producción evita sorpresas (la consulta nativa con `split_part`, por ejemplo, no existe en H2).
- **`@ActiveProfiles("test")`** activa el perfil `test`.
- Cada prueba corre en una **transacción que se deshace al terminar**: los datos de una prueba no afectan a la siguiente, y la base queda limpia.
- **`TestEntityManager`** guarda datos de preparación (`persist`) sin pasar por el repositorio que estás probando.
- `saveAndFlush` obliga a mandar el `INSERT` en ese momento; con `save`, Hibernate podría esperar al final de la transacción, y la violación de la restricción única no saltaría dentro de la prueba.

> [!consejo] Testcontainers
>
> En equipos grandes se usa **Testcontainers**: cada vez que corren las pruebas, arranca un PostgreSQL desechable en Docker y lo tira al final. Nadie tiene que crear `agenda_test` a mano. Lo verás cuando lleguemos a Docker.

## 3. La capa web: @WebMvcTest

```java title="src/test/java/com/tunombre/agenda/controlador/ContactoControladorTest.java" en="agenda@l22"
package com.tunombre.agenda.controlador;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import com.tunombre.agenda.config.SeguridadConfig;
import com.tunombre.agenda.formulario.ContactoFormulario;
import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.servicio.ContactoServicio;
import com.tunombre.agenda.servicio.CorreoServicio;
import com.tunombre.agenda.servicio.FotoServicio;
import com.tunombre.agenda.servicio.ImportacionServicio;
import com.tunombre.agenda.servicio.NoEncontradoException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.test.web.servlet.assertj.MockMvcTester;

/** Solo la capa web: el controlador, sus plantillas y la seguridad. Los servicios son imitaciones. */
@WebMvcTest(ContactoControlador.class)
@Import(SeguridadConfig.class)
class ContactoControladorTest {

    @Autowired
    private MockMvcTester mvc;

    @MockitoBean
    private ContactoServicio contactos;

    @MockitoBean
    private FotoServicio fotos;

    @MockitoBean
    private CorreoServicio correos;

    @MockitoBean
    private ImportacionServicio importacion;

    private static Contacto ana() {
        Contacto ana = new Contacto("Ana Pérez", "222 123 4567", "ana@ejemplo.com", null, null);
        ReflectionTestUtils.setField(ana, "id", 1L);   // el id normalmente lo pone la base de datos
        return ana;
    }

    @Test
    void sinSesionMandaAlLogin() {
        assertThat(mvc.get().uri("/contactos/1").accept(MediaType.TEXT_HTML))
                .hasStatus(HttpStatus.FOUND)
                .hasRedirectedUrl("/login");
    }

    @Test
    @WithMockUser
    void muestraElDetalleSinLosBotonesDeAdministrador() {
        when(contactos.obtener(1L)).thenReturn(ana());

        assertThat(mvc.get().uri("/contactos/1"))
                .hasStatusOk()
                .hasViewName("contactos/detalle")
                .bodyText().contains("Ana Pérez", "222 123 4567").doesNotContain("Eliminar");
    }

    @Test
    @WithMockUser
    void unContactoQueNoExisteDa404() {
        when(contactos.obtener(99L)).thenThrow(new NoEncontradoException("No existe el contacto 99"));

        assertThat(mvc.get().uri("/contactos/99"))
                .hasStatus(HttpStatus.NOT_FOUND)
                .hasViewName("error/404");
    }

    @Test
    @WithMockUser
    void unUsuarioNormalNoPuedeCrearContactos() {
        assertThat(mvc.post().uri("/contactos").with(csrf())
                .param("nombre", "Ana Pérez").param("telefono", "222 123 4567"))
                .hasStatus(HttpStatus.FORBIDDEN);

        verifyNoInteractions(contactos);
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void unFormularioInvalidoSeVuelveAMostrarConSusErrores() {
        assertThat(mvc.post().uri("/contactos").with(csrf())
                .param("nombre", "").param("telefono", "abc"))
                .hasStatusOk()
                .hasViewName("contactos/formulario")
                .model().extractingBindingResult("formulario").hasFieldErrors("nombre", "telefono");

        verify(contactos, never()).agregar(any());
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void unContactoValidoSeGuardaYRedirigeASuDetalle() {
        when(contactos.agregar(any())).thenReturn(ana());

        assertThat(mvc.post().uri("/contactos").with(csrf())
                .param("nombre", "Ana Pérez").param("telefono", "222 123 4567"))
                .hasStatus(HttpStatus.FOUND)
                .hasRedirectedUrl("/contactos/1")
                .flash().containsEntry("aviso", "Se agregó a Ana Pérez");

        verify(contactos).agregar(new ContactoFormulario("Ana Pérez", "222 123 4567", null, null, null));
    }

    @Test
    @WithMockUser(roles = "ADMIN")
    void sinElTokenCsrfNoSeAceptaElFormulario() {
        assertThat(mvc.post().uri("/contactos").param("nombre", "Ana Pérez").param("telefono", "222 123 4567"))
                .hasStatus(HttpStatus.FORBIDDEN);
    }
}
```

- **`@WebMvcTest(ContactoControlador.class)`** carga solo ese controlador, el `@ControllerAdvice` de errores, Thymeleaf y la configuración web. No hay servicios ni base de datos.
- **`@Import(SeguridadConfig.class)`**: la configuración de seguridad es un `@Configuration` con `@Bean`, que esta prueba no carga sola. Sin esta línea, se usaría la seguridad por omisión de Spring Boot, no la tuya.
- **`@MockitoBean`** pone una imitación de Mockito **como bean** en el contexto de Spring: el controlador la recibe en su constructor como si fuera la real. Cada dependencia del controlador necesita uno.
- **`MockMvcTester`** hace peticiones al controlador **sin servidor**: no se abre ningún puerto, la petición pasa directo por Spring MVC (filtros de seguridad incluidos). Y verifica la respuesta con el estilo de AssertJ: `hasStatusOk()`, `hasViewName(…)`, `hasRedirectedUrl(…)`, `bodyText()`, `model()`, `flash()`…
- **`@WithMockUser`** hace la petición como un usuario con sesión iniciada (por omisión, `user` con rol `USER`); `roles = "ADMIN"`, como administrador. Sin la anotación, no hay sesión.
- **`with(csrf())`** agrega un token CSRF válido. La última prueba comprueba que, sin él, el formulario se rechaza.
- `ReflectionTestUtils.setField` pone el `id`, que en la aplicación pone la base de datos y la entidad no tiene cómo recibir.

Con estas pruebas quedan cubiertas las reglas de la lección de seguridad (quién puede crear), las de validación (qué se rechaza) y las de errores (el 404), en milisegundos cada una.

## 4. Todo junto: @SpringBootTest

Al final, una prueba con **toda** la aplicación: base de datos real, seguridad real, usuarios reales.

```java title="src/test/java/com/tunombre/agenda/AgendaApplicationTests.java" en="agenda@l22"
package com.tunombre.agenda;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestBuilders.formLogin;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;

import com.tunombre.agenda.repositorio.ContactoRepositorio;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.security.test.context.support.WithMockUser;
import org.springframework.security.test.context.support.WithUserDetails;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.assertj.MockMvcTester;
import org.springframework.transaction.annotation.Transactional;

/** La aplicación completa, con su base de datos de pruebas. Cada prueba se deshace al terminar. */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Transactional
class AgendaApplicationTests {

    @Autowired
    private MockMvcTester mvc;

    @Autowired
    private ContactoRepositorio contactos;

    @Test
    void elAdministradorIniciaSesionConSuContrasena() {
        assertThat(mvc.perform(formLogin("/login")
                .userParameter("correo").passwordParam("contrasena")
                .user("admin@agenda.local").password("admin-de-prueba")))
                .hasStatus(HttpStatus.FOUND)
                .hasRedirectedUrl("/");
    }

    @Test
    void unaContrasenaEquivocadaRegresaAlLogin() {
        assertThat(mvc.perform(formLogin("/login")
                .userParameter("correo").passwordParam("contrasena")
                .user("admin@agenda.local").password("no-es-esta")))
                .hasRedirectedUrl("/login?error");
    }

    @Test
    @WithUserDetails("admin@agenda.local")
    void crearUnContactoLoGuardaEnLaBaseDeDatos() {
        long antes = contactos.count();

        assertThat(mvc.post().uri("/contactos").with(csrf())
                .param("nombre", "Prueba Integración").param("telefono", "999 000 1111"))
                .hasStatus(HttpStatus.FOUND);

        assertThat(contactos.count()).isEqualTo(antes + 1);
        assertThat(contactos.existsByTelefono("999 000 1111")).isTrue();
    }

    @Test
    @WithMockUser
    void elDirectorioEnPdfEsUnPdf() {
        assertThat(mvc.get().uri("/contactos/pdf"))
                .hasStatusOk()
                .hasContentType(MediaType.APPLICATION_PDF)
                .body().asString().startsWith("%PDF-");
    }
}
```

- **`@SpringBootTest`** arranca la aplicación completa (sin servidor web: con MockMvc no hace falta). `CrearAdministrador` crea el administrador en `agenda_test` con la contraseña del perfil `test`.
- **`@AutoConfigureMockMvc`** prepara el `MockMvcTester`.
- **`@Transactional`** en la clase: cada prueba se deshace al terminar, igual que en `@DataJpaTest`. Funciona porque, con MockMvc, la petición se atiende en el **mismo hilo** que la prueba, y los servicios se unen a su transacción.
- **`formLogin("/login")`** simula el formulario de inicio de sesión, con los nombres de campo de la agenda (`correo` y `contrasena`).
- **`@WithUserDetails("admin@agenda.local")`** inicia sesión con un usuario **real**, cargado por tu `UsuarioDetallesServicio`.

Este archivo ya existía desde la primera lección (`contextLoads`, que solo comprobaba que la aplicación arranca); ahora tiene pruebas de verdad.

## Correrlas

```consola
$ ./gradlew test --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
ImportacionServicioTest > quitaLaExtensionDelTelefonoYPasaElCorreoAMinusculas() PASSED
ImportacionServicioTest > unDirectorioVacioNoAgregaNada() PASSED
AgendaApplicationTests > elAdministradorIniciaSesionConSuContrasena() PASSED
AgendaApplicationTests > elDirectorioEnPdfEsUnPdf() PASSED
AgendaApplicationTests > crearUnContactoLoGuardaEnLaBaseDeDatos() PASSED
AgendaApplicationTests > unaContrasenaEquivocadaRegresaAlLogin() PASSED
ContactoControladorTest > muestraElDetalleSinLosBotonesDeAdministrador() PASSED
ContactoControladorTest > unContactoValidoSeGuardaYRedirigeASuDetalle() PASSED
ContactoControladorTest > unFormularioInvalidoSeVuelveAMostrarConSusErrores() PASSED
ContactoControladorTest > unContactoQueNoExisteDa404() PASSED
ContactoControladorTest > unUsuarioNormalNoPuedeCrearContactos() PASSED
ContactoControladorTest > sinElTokenCsrfNoSeAceptaElFormulario() PASSED
ContactoControladorTest > sinSesionMandaAlLogin() PASSED
ContactoRepositorioTest > cuentaLosContactosDeCadaGrupo() PASSED
ContactoRepositorioTest > noAceptaDosContactosConElMismoTelefono() PASSED
ContactoRepositorioTest > buscaPorNombreSinImportarMayusculas() PASSED
ContactoRepositorioTest > encuentraLosCumpleanerosDeUnDia() PASSED
BUILD SUCCESSFUL in 8s
```

(El `grep` deja solo los resultados; `--rerun-tasks` obliga a correrlas aunque nada haya cambiado, porque Gradle se salta las pruebas si el código es el mismo de la última vez.)

Diecisiete pruebas en unos segundos. Para correr solo algunas: `./gradlew test --tests ContactoControladorTest` o `--tests '*Repositorio*'`. Y el reporte completo, con los tiempos y la salida de cada prueba, queda en `build/reports/tests/test/index.html`.

Verás también unas líneas `WARNING: Final field securityContextRepository … has been mutated reflectively`. Las provoca Spring Security Test, que cambia por dentro un campo `final` de Spring Security; las versiones recientes de Java advierten de eso porque en el futuro no se permitirá. No es de tu código, y desaparecerá cuando Spring lo cambie.

### Cuando una prueba falla

Quita el `.toLowerCase()` de `ImportacionServicio` y corre sus pruebas:

```consola
$ ./gradlew test --tests ImportacionServicioTest
…
ImportacionServicioTest > quitaLaExtensionDelTelefonoYPasaElCorreoAMinusculas() FAILED
    org.opentest4j.AssertionFailedError: 
    Expecting actual:
      [ContactoFormulario[nombre=Leanne Graham, telefono=1-770-736-8031, correo=Sincere@april.biz, cumpleanos=null, grupoId=null]]
    to contain exactly (and in same order):
      [ContactoFormulario[nombre=Leanne Graham, telefono=1-770-736-8031, correo=sincere@april.biz, cumpleanos=null, grupoId=null]]
    but some elements were not found:
      [ContactoFormulario[nombre=Leanne Graham, telefono=1-770-736-8031, correo=sincere@april.biz, cumpleanos=null, grupoId=null]]
    and others were not expected:
      [ContactoFormulario[nombre=Leanne Graham, telefono=1-770-736-8031, correo=Sincere@april.biz, cumpleanos=null, grupoId=null]]
        at app//com.tunombre.agenda.servicio.ImportacionServicioTest.quitaLaExtensionDelTelefonoYPasaElCorreoAMinusculas(ImportacionServicioTest.java:34)

ImportacionServicioTest > unDirectorioVacioNoAgregaNada() PASSED

2 tests completed, 1 failed

FAILURE: Build failed with an exception.
```

AssertJ te dice qué esperaba, qué llegó y en qué línea (gracias a `exceptionFormat = FULL`; sin él, Gradle solo diría `AssertionFailedError`). La diferencia está en `correo=Sincere@…`. Vuelve a poner el `.toLowerCase()`.

Y como `./gradlew build` corre las pruebas antes de empaquetar, **una prueba que falla impide generar el `.jar`**. Es justo lo que quieres: nada roto llega a producción.

> [!resumen] En resumen
>
> Se prueba por capas: unitarias con Mockito (`mock`, `when…thenReturn`, `verify`, `ArgumentCaptor`) para la lógica; `@DataJpaTest` con `@AutoConfigureTestDatabase(replace = NONE)` y un perfil `test` (en `src/test/resources`) para las consultas, contra un PostgreSQL de pruebas; `@WebMvcTest(Controlador.class)` con `@Import` de la seguridad, `@MockitoBean` para los servicios, `MockMvcTester`, `@WithMockUser` y `csrf()` para la capa web; y `@SpringBootTest` con `@AutoConfigureMockMvc` y `@Transactional` para todo junto. Las verificaciones se escriben con `assertThat` de AssertJ. `./gradlew test` las corre, y `build` no empaqueta si alguna falla.

> [!ejercicio] Practica
>
> 1. Escribe una prueba unitaria para `ContactoServicio.csv()` que compruebe que un nombre con coma queda entre comillas. (Necesitarás imitar `ContactoRepositorio`.)
> 2. Agrega a `ContactoRepositorioTest` una prueba para `contarDominiosDeCorreo()`.
> 3. Escribe un `GrupoControladorTest` que compruebe que un usuario normal recibe 403 en `/grupos` y un administrador ve la lista.
> 4. En `AgendaApplicationTests`, prueba que un usuario con rol `USUARIO` (`@WithMockUser(roles = "USUARIO")`) puede ver la lista de contactos, pero recibe 403 en el formulario de nuevo contacto.

---
titulo: "Seguridad: usuarios, roles y CSRF"
resumen: "Protege la agenda con Spring Security: usuarios en PostgreSQL con contraseñas en BCrypt, un `UserDetailsService`, reglas por ruta y por rol en un `SecurityFilterChain`, una página de inicio de sesión propia, la protección CSRF de los formularios y lo que cada rol ve con `sec:authorize`."
minutos: 35
orden: 15
---

Hasta ahora, cualquiera que llegue a la agenda puede ver, cambiar y borrar todo. En esta lección habrá **usuarios**: para entrar hay que iniciar sesión, y solo los **administradores** pueden agregar, editar, borrar y fusionar grupos. Los usuarios normales solo consultan.

La seguridad es el tema donde **no** conviene inventar: las contraseñas, las sesiones y los ataques conocidos ya los resolvió **Spring Security**, el proyecto de seguridad de Spring. Tu trabajo es configurarlo.

## Las dependencias

```kotlin title="build.gradle.kts" en="agenda@l15" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-security")
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.thymeleaf.extras:thymeleaf-extras-springsecurity6")
	runtimeOnly("org.flywaydb:flyway-database-postgresql")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

- **`spring-boot-starter-security`**: Spring Security. Solo con agregarlo, **toda** la aplicación queda protegida: Spring Boot crea un usuario `user` con una contraseña aleatoria que imprime al arrancar. Sirve para comprobar que funciona; lo reemplazarás enseguida por tus usuarios.
- **`thymeleaf-extras-springsecurity6`**: atributos `sec:` para Thymeleaf (mostrar cosas según quién entró). El `6` es la versión de la integración, no de Spring Security; funciona con la actual.

## Los usuarios

Una migración para la tabla:

```sql title="src/main/resources/db/migration/V4__usuarios.sql" en="agenda@l15"
CREATE TABLE usuarios (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    correo     VARCHAR(120) NOT NULL UNIQUE,
    nombre     VARCHAR(80)  NOT NULL,
    contrasena VARCHAR(100) NOT NULL,  -- nunca la contraseña: su hash, con el algoritmo al principio ({bcrypt}…)
    rol        VARCHAR(20)  NOT NULL CHECK (rol IN ('USUARIO', 'ADMIN'))
);
```

La regla de oro: **una contraseña nunca se guarda**. Se guarda su ***hash***: el resultado de pasarla por una función que no se puede invertir. Al iniciar sesión, se calcula el hash de lo que escribió la persona y se compara con el guardado. Si alguien roba la base de datos, no tiene las contraseñas.

Y no cualquier función: **BCrypt** es lenta a propósito (cada intento tarda unas décimas de segundo) y agrega una "sal" aleatoria, para que adivinar contraseñas por fuerza bruta sea impráctico y dos contraseñas iguales den hashes distintos. Nunca uses MD5 o SHA-256 directamente para esto.

La entidad y su repositorio:

```java title="src/main/java/com/tunombre/agenda/modelo/Usuario.java" en="agenda@l15"
package com.tunombre.agenda.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "usuarios")
public class Usuario {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String correo;
    private String nombre;

    /** El hash de la contraseña, nunca la contraseña. */
    private String contrasena;

    @Enumerated(EnumType.STRING)
    private Rol rol;

    protected Usuario() {}

    public Usuario(String correo, String nombre, String contrasena, Rol rol) {
        this.correo = correo;
        this.nombre = nombre;
        this.contrasena = contrasena;
        this.rol = rol;
    }

    public Long getId() {
        return id;
    }

    public String getCorreo() {
        return correo;
    }

    public String getNombre() {
        return nombre;
    }

    public String getContrasena() {
        return contrasena;
    }

    public Rol getRol() {
        return rol;
    }
}
```

```java title="src/main/java/com/tunombre/agenda/modelo/Rol.java" en="agenda@l15"
package com.tunombre.agenda.modelo;

public enum Rol {
    USUARIO,
    ADMIN
}
```

**`@Enumerated(EnumType.STRING)`** guarda el `enum` como texto (`'ADMIN'`). Sin él, JPA guardaría su posición (0, 1), y agregar un rol en medio cambiaría el significado de los datos guardados.

```java title="src/main/java/com/tunombre/agenda/repositorio/UsuarioRepositorio.java" en="agenda@l15"
package com.tunombre.agenda.repositorio;

import com.tunombre.agenda.modelo.Usuario;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface UsuarioRepositorio extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByCorreo(String correo);
}
```

## Cómo encuentra Spring Security a los usuarios

Spring Security no sabe de tu tabla. Le explicas cómo buscar un usuario implementando **`UserDetailsService`**:

```java title="src/main/java/com/tunombre/agenda/seguridad/UsuarioDetallesServicio.java" en="agenda@l15"
package com.tunombre.agenda.seguridad;

import com.tunombre.agenda.repositorio.UsuarioRepositorio;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

/** Le dice a Spring Security cómo encontrar a un usuario por su correo. */
@Service
public class UsuarioDetallesServicio implements UserDetailsService {

    private final UsuarioRepositorio usuarios;

    public UsuarioDetallesServicio(UsuarioRepositorio usuarios) {
        this.usuarios = usuarios;
    }

    @Override
    public UserDetails loadUserByUsername(String correo) {
        return usuarios.findByCorreo(correo)
                .map(usuario -> User.withUsername(usuario.getCorreo())
                        .password(usuario.getContrasena())
                        .roles(usuario.getRol().name())
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException("No existe el usuario " + correo));
    }
}
```

Recibe lo que la persona escribió como "usuario" (aquí, el correo) y devuelve un **`UserDetails`**: el nombre, el hash de la contraseña y sus permisos. `User.withUsername(…)` lo arma; `.roles("ADMIN")` le da el permiso `ROLE_ADMIN`. Si no existe, lanza `UsernameNotFoundException`. Spring Security hace el resto: compara la contraseña con el hash, crea la sesión, la protege.

Al ser un bean que implementa `UserDetailsService`, Spring Security lo usa solo (y el usuario `user` de la contraseña aleatoria desaparece).

## Las reglas: `SecurityFilterChain`

```java title="src/main/java/com/tunombre/agenda/config/SeguridadConfig.java" en="agenda@l15"
package com.tunombre.agenda.config;

import static org.springframework.security.config.Customizer.withDefaults;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
public class SeguridadConfig {

    @Bean
    public SecurityFilterChain seguridad(HttpSecurity http) {
        http
            .authorizeHttpRequests(reglas -> reglas
                .requestMatchers("/css/**", "/error", "/login").permitAll()
                .requestMatchers("/contactos/nuevo", "/contactos/*/editar", "/grupos/**").hasRole("ADMIN")
                .requestMatchers(HttpMethod.POST, "/contactos/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .formLogin(login -> login
                .loginPage("/login")
                .usernameParameter("correo")
                .passwordParameter("contrasena"))
            .logout(salida -> salida.logoutSuccessUrl("/login?salida"))
            .httpBasic(withDefaults());
        return http.build();
    }

    /** Codifica con BCrypt y guarda el nombre del algoritmo al principio: {bcrypt}$2a$10$… */
    @Bean
    public PasswordEncoder codificadorDeContrasenas() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}
```

Spring Security funciona como una cadena de **filtros** que revisan cada petición **antes** de que llegue a tus controladores. El bean `SecurityFilterChain` la configura:

- **`authorizeHttpRequests`**: las reglas, **en orden**; gana la primera que coincide.
  - El CSS, la página de error y la de inicio de sesión son públicas (`permitAll`): si no, ¡nadie podría ver la página para entrar!
  - Los formularios de contactos y todo `/grupos` piden el rol `ADMIN`.
  - Cualquier `POST` a `/contactos/**` (crear, guardar, eliminar), también.
  - Todo lo demás, solo estar dentro (`authenticated`).
- **`formLogin`**: inicio de sesión con un formulario. Le dices que la página es tuya (`/login`) y cómo se llaman sus campos.
- **`logout`**: `POST /logout` cierra la sesión; después, a `/login?salida`.
- **`httpBasic`**: también acepta usuario y contraseña en cada petición, con el encabezado `Authorization`. Es lo que usan los programas (y `curl -u`).

El **`PasswordEncoder`** decide cómo se calculan y comparan los hashes. `createDelegatingPasswordEncoder()` usa BCrypt y escribe el algoritmo al principio del hash, `{bcrypt}…`: si algún día cambias de algoritmo, los hashes viejos se siguen reconociendo.

> [!nota] Proteger en el servicio
>
> Las reglas por ruta cubren la aplicación web. Si además quieres que un método del servicio solo lo pueda llamar un administrador venga de donde venga, Spring Security tiene `@EnableMethodSecurity` y `@PreAuthorize("hasRole('ADMIN')")` sobre el método. Lo usarás en el módulo de APIs.

## El primer administrador

¿Quién crea al primer administrador, si para crear usuarios hay que ser administrador? Un **`ApplicationRunner`**: un bean cuyo método `run` Spring ejecuta una vez, justo después de arrancar.

```java title="src/main/java/com/tunombre/agenda/seguridad/CrearAdministrador.java" en="agenda@l15"
package com.tunombre.agenda.seguridad;

import com.tunombre.agenda.config.AgendaPropiedades;
import com.tunombre.agenda.modelo.Rol;
import com.tunombre.agenda.modelo.Usuario;
import com.tunombre.agenda.repositorio.UsuarioRepositorio;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Al arrancar, si no hay ningún administrador, crea el de agenda.admin.*. */
@Component
public class CrearAdministrador implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CrearAdministrador.class);

    private final UsuarioRepositorio usuarios;
    private final PasswordEncoder codificador;
    private final AgendaPropiedades.Admin admin;

    public CrearAdministrador(UsuarioRepositorio usuarios, PasswordEncoder codificador,
                              AgendaPropiedades propiedades) {
        this.usuarios = usuarios;
        this.codificador = codificador;
        this.admin = propiedades.admin();
    }

    @Override
    public void run(ApplicationArguments argumentos) {
        if (usuarios.findByCorreo(admin.correo()).isPresent()) {
            return;
        }
        if (admin.contrasena() == null || admin.contrasena().isBlank()) {
            log.warn("No existe el administrador {}: define AGENDA_ADMIN_CONTRASENA para crearlo", admin.correo());
            return;
        }
        usuarios.save(new Usuario(admin.correo(), "Administrador", codificador.encode(admin.contrasena()), Rol.ADMIN));
        log.info("Se creó el administrador {}", admin.correo());
    }
}
```

Toma el correo y la contraseña de las propiedades. La contraseña **no** está en `application.properties`: viene de una variable de entorno, y solo el perfil `dev` trae una de juguete:

```properties title="src/main/resources/application.properties" en="agenda@l15" fragmento
# El primer administrador, si todavía no hay usuarios (la contraseña, de una variable de entorno)
agenda.admin.correo=admin@agenda.local
agenda.admin.contrasena=${AGENDA_ADMIN_CONTRASENA:}
```

```properties title="src/main/resources/application-dev.properties" en="agenda@l15"
# Perfil "dev": se activa con --spring.profiles.active=dev o SPRING_PROFILES_ACTIVE=dev
agenda.nombre=Mi agenda (desarrollo)
agenda.admin.contrasena=admin123
logging.level.com.tunombre.agenda=DEBUG

# Muestra el SQL que genera Hibernate
logging.level.org.hibernate.SQL=DEBUG

# En desarrollo, además de las migraciones, carga los contactos de ejemplo
spring.flyway.locations=classpath:db/migration,classpath:db/datos
```

`AgendaPropiedades` ganó un *record* anidado para `agenda.admin.*` (con `@Valid`, para que se validen también sus campos):

```java title="src/main/java/com/tunombre/agenda/config/AgendaPropiedades.java" en="agenda@l15"
package com.tunombre.agenda.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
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
        @Min(1) @Max(100) int contactosPorPagina,
        @Valid Admin admin) {

    /** agenda.admin.correo y agenda.admin.contrasena */
    public record Admin(@NotBlank @Email String correo, String contrasena) {}
}
```

Y para probar el rol de solo lectura, los datos de ejemplo incluyen una usuaria. Su contraseña es `lectora123`, pero lo que se guarda es su hash, que se generó con el mismo `PasswordEncoder` de la aplicación:

```sql title="src/main/resources/db/datos/R__usuarios_de_ejemplo.sql" en="agenda@l15"
-- Una usuaria de prueba con rol USUARIO (solo puede ver). Su contraseña es lectora123;
-- aquí va su hash, generado con el PasswordEncoder de la aplicación.
INSERT INTO usuarios (correo, nombre, contrasena, rol) VALUES
    ('lectora@agenda.local', 'Lectora de prueba',
     '{bcrypt}$2a$10$wzxpqRVp15zEU7NCI3nvk.JQEyu333Gpih2B2FjgPhdSXrPLyl06W', 'USUARIO')
ON CONFLICT (correo) DO NOTHING;
```

## La página de inicio de sesión

```java title="src/main/java/com/tunombre/agenda/controlador/LoginControlador.java" en="agenda@l15"
package com.tunombre.agenda.controlador;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class LoginControlador {

    @GetMapping("/login")
    public String login() {
        return "login";
    }
}
```

El controlador solo muestra la vista: **no** hay un `@PostMapping("/login")`. El `POST` lo atiende un filtro de Spring Security, antes de llegar a ningún controlador.

```html title="src/main/resources/templates/login.html" en="agenda@l15"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Entrar')}"></head>
<body>
    <h1>Entrar a la agenda</h1>

    <p th:if="${param.error}" class="error">Correo o contraseña incorrectos.</p>
    <p th:if="${param.salida}" class="aviso">Cerraste tu sesión.</p>

    <form method="post" th:action="@{/login}">
        <label>Correo
            <input type="email" name="correo" required autofocus autocomplete="username">
        </label>
        <label>Contraseña
            <input type="password" name="contrasena" required autocomplete="current-password">
        </label>
        <button>Entrar</button>
    </form>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

- `${param.error}` lee el parámetro `?error` de la URL: Spring Security redirige ahí si la contraseña no coincide. A propósito, el mensaje no dice **cuál** de los dos datos estaba mal (no hay que ayudar a quien adivina correos).
- `autocomplete="username"` y `"current-password"` le dicen al navegador y a los gestores de contraseñas qué es cada campo.

## CSRF: el token escondido

Mira lo que generó Thymeleaf en el formulario:

```consola
$ curl -s http://localhost:8080/login | sed -n '/<form/,/<\/form>/p'
    <form method="post" action="/login"><input type="hidden" name="_csrf" value="VofZza0HAEOqL7SxrglGYTlMbsAX3DGMu8-7nvu8j_oRd02uZbHs_880NXqHTIbUmiRyVAx5Q_kn6gKhi6ve_ZiE6px3FimZ"/>
        <label>Correo
            <input type="email" name="correo" required autofocus autocomplete="username">
        </label>
        <label>Contraseña
            <input type="password" name="contrasena" required autocomplete="current-password">
        </label>
        <button>Entrar</button>
    </form>
```

(Al arrancar con la base de datos nueva, el registro avisa que se creó el administrador; las siguientes veces ya existe y no dice nada:)

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T15:59:05.955-06:00  INFO 27481 --- [agenda] [           main] c.t.agenda.seguridad.CrearAdministrador  : Se creó el administrador admin@agenda.local
```

Hay un campo oculto, **`_csrf`**, que tú no escribiste. Es la defensa contra **CSRF** (*Cross-Site Request Forgery*): sin ella, una página maliciosa en otro sitio podría tener un formulario invisible que haga `POST` a `tuagenda.com/contactos/1/eliminar`; tu navegador mandaría tu *cookie* de sesión junto con la petición y el contacto se borraría. Con CSRF, cada `POST` debe traer un token secreto que solo está en las páginas de **tu** aplicación, y que la otra página no puede leer.

- Spring Security lo exige en todo `POST`, `PUT`, `PATCH` y `DELETE`.
- Thymeleaf lo agrega solo en cada `<form>` con `th:action`. Por eso todos tus formularios lo usan. (Un `<form action="…">` escrito a mano no lo lleva, y fallará con 403.)

## Lo que ve cada rol

Con el dialecto `sec:` (declarado en `<html>` con `xmlns:sec`), las plantillas muestran u ocultan partes:

```html title="src/main/resources/templates/fragmentos.html" en="agenda@l15" fragmento
<nav th:fragment="menu" class="menu">
    <a th:href="@{/}">Inicio</a>
    <a th:href="@{/contactos}">Contactos</a>
    <a th:href="@{/grupos}" sec:authorize="hasRole('ADMIN')">Grupos</a>
    <form method="post" th:action="@{/logout}" sec:authorize="isAuthenticated()" class="salir">
        <span sec:authentication="name">correo@ejemplo.com</span>
        <button>Salir</button>
    </form>
</nav>
```

- **`sec:authorize="hasRole('ADMIN')"`**: la etiqueta aparece solo para administradores. También existen `isAuthenticated()`, `isAnonymous()` y `hasAnyRole('A', 'B')`.
- **`sec:authentication="name"`**: el nombre del usuario, aquí su correo.
- "Salir" es un formulario `POST` (con su token CSRF), no un enlace: cerrar la sesión de alguien también es un cambio que no debe poder provocar otra página.

Lo mismo en la lista ("+ Agregar contacto") y en el detalle (editar y eliminar):

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l15" fragmento
<div sec:authorize="hasRole('ADMIN')">
    <p>
        <a th:href="@{/contactos/{id}/editar(id=${contacto.id})}">Editar</a>
    </p>
    <form method="post" th:action="@{/contactos/{id}/eliminar(id=${contacto.id})}"
          onsubmit="return confirm('¿Eliminar este contacto?')">
        <button class="peligro">Eliminar</button>
    </form>
</div>
```

**Ocultar el botón no es la seguridad**: alguien puede escribir la URL a mano. La seguridad está en las reglas del `SecurityFilterChain`; el `sec:authorize` solo evita mostrar botones que no van a funcionar. Para ese caso hay una página propia, `templates/error/403.html`:

```html title="src/main/resources/templates/error/403.html" en="agenda@l15"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Sin permiso')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1>No tienes permiso</h1>
    <p>Esta parte de la agenda es solo para administradores.</p>
    <p><a th:href="@{/}">Volver al inicio</a></p>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

## Probarlo

En el navegador: entra a `http://localhost:8080`, te manda a `/login`; entra como `lectora@agenda.local` / `lectora123` y busca el botón "Agregar contacto" (no está); escribe `/contactos/nuevo` a mano (403). Sal y entra como `admin@agenda.local` / `admin123`.

Con `curl`, el inicio de sesión es más laborioso, porque hay que hacer lo mismo que el navegador: pedir la página, sacar el token y mandarlo con la *cookie* de esa sesión. Lo hace la tercera línea (en una sola, para que la variable `T` llegue al segundo `curl`):

```consola
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -H "Accept: text/html" http://localhost:8080/contactos
302 http://localhost:8080/login
$ curl -s -o /dev/null -w "%{http_code}\n" -d "correo=lectora@agenda.local&contrasena=lectora123" http://localhost:8080/login
403
$ T=$(curl -s -c galletas.txt http://localhost:8080/login | grep -o 'name="_csrf" value="[^"]*"' | cut -d'"' -f4); curl -s -b galletas.txt -c galletas.txt -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "_csrf=$T&correo=lectora@agenda.local&contrasena=lectora123" http://localhost:8080/login
302 http://localhost:8080/
$ curl -s -b galletas.txt http://localhost:8080/contactos | grep -E 'Agregar|<span>|Salir|Grupos'
            <span>lectora@agenda.local</span>
            <button>Salir</button>
        <span>Página 1 de 2</span>
$ curl -s -b galletas.txt -H "Accept: text/html" http://localhost:8080/contactos/nuevo | sed -n '/<h1>/,/<\/p>/p'
    <h1>No tienes permiso</h1>
    <p>Esta parte de la agenda es solo para administradores.</p>
```

1. Sin sesión, un navegador es redirigido a la página de inicio de sesión.
2. Un `POST` a `/login` sin el token: 403. Así se ve un ataque CSRF bloqueado.
3. Con el token: redirección al inicio, sesión iniciada.
4. La lectora ve su correo y "Salir", pero no "Agregar contacto" ni "Grupos".
5. Y si escribe la dirección del formulario a mano, recibe la página 403.

Para los programas, `httpBasic` es más directo: usuario y contraseña en cada petición, sin sesión ni formulario:

```consola
$ curl -s -u admin@agenda.local:admin123 http://localhost:8080/api/contactos/1
{"nombre":"Ana Pérez","telefono":"222 123 4567","correo":"ana@ejemplo.com","cumpleanos":"1990-03-14","grupo":{"nombre":"Familia","id":1},"id":1}
$ curl -s -o /dev/null -w "%{http_code}\n" -u admin@agenda.local:otra http://localhost:8080/api/contactos/1
401
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/api/contactos/1
401
$ curl -s -o /dev/null -w "%{http_code}\n" -u admin@agenda.local:admin123 -d "" http://localhost:8080/contactos/1/eliminar
403
$ psql -h localhost -U curso -d agenda -c "SELECT correo, rol, contrasena FROM usuarios"
        correo        |   rol   |                              contrasena
----------------------+---------+----------------------------------------------------------------------
 lectora@agenda.local | USUARIO | {bcrypt}$2a$10$wzxpqRVp15zEU7NCI3nvk.JQEyu333Gpih2B2FjgPhdSXrPLyl06W
 admin@agenda.local   | ADMIN   | {bcrypt}$2a$10$up9Gzo7SMMNcSQxJ47z56OiFw.Ry05p38oYQrMkiZbuoSYWUcllCO
(2 filas)
```

- Contraseña mala o sin credenciales: **401** (*Unauthorized*, "no sé quién eres"). Sin permiso suficiente: **403** (*Forbidden*, "sé quién eres, y no puedes").
- Incluso el administrador recibe 403 al hacer `POST` sin token: CSRF aplica a todos. (Para una API que no usa *cookies*, CSRF no tiene sentido y se desactiva; lo verás en el módulo de APIs.)
- En la tabla, los dos hashes empiezan con `{bcrypt}$2a$10$`: el algoritmo, la versión de BCrypt y su costo (2¹⁰ rondas). El resto es la sal y el hash.

> [!aviso] HTTPS
>
> Con inicio de sesión, la contraseña y la *cookie* de sesión viajan en cada petición. Sin HTTPS, cualquiera en la misma red puede leerlas. En producción, la aplicación **debe** ir por HTTPS; lo configurarás en la lección de HTTPS con Spring.

> [!resumen] En resumen
>
> `spring-boot-starter-security` protege todo. Los usuarios van en una tabla con el **hash** de la contraseña (BCrypt, con `createDelegatingPasswordEncoder()`), nunca la contraseña. Un `UserDetailsService` le dice a Spring Security cómo buscarlos. Un bean `SecurityFilterChain` define las reglas por ruta y rol (`permitAll`, `authenticated`, `hasRole`), el `formLogin` con página propia, el `logout` y `httpBasic`. Cada formulario lleva un token CSRF que Thymeleaf agrega solo con `th:action`. `sec:authorize` y `sec:authentication` adaptan las plantillas a quien entró, pero la seguridad real está en las reglas. El primer administrador lo crea un `ApplicationRunner`, con la contraseña desde una variable de entorno.

> [!ejercicio] Practica
>
> 1. Muestra en el menú el **nombre** del usuario en lugar de su correo. (Pista: guárdalo en el `UserDetails` o búscalo con el correo de `sec:authentication="name"`.)
> 2. Haz una página `/usuarios` (solo para administradores) para dar de alta usuarios: correo, nombre, contraseña y rol. Guarda la contraseña con `codificador.encode(…)`.
> 3. Agrega `.rememberMe(withDefaults())` a la configuración y una casilla `<input type="checkbox" name="remember-me">` al inicio de sesión. Cierra el navegador y vuelve a abrirlo: ¿sigues dentro?
> 4. Arranca **sin** el perfil `dev` en una base de datos nueva. ¿Qué dice el registro? Arranca otra vez con `AGENDA_ADMIN_CONTRASENA=algo-largo-y-secreto`.

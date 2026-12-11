---
titulo: "Usuarios e inicio de sesión"
resumen: "Conecta Spring Security con la tabla `usuarios` mediante un `UserDetailsService`, crea el primer administrador al arrancar con un `ApplicationRunner`, protege las rutas con dos roles, personaliza la página de inicio de sesión y prueba todo desde la terminal con dos scripts pequeños."
minutos: 20
orden: 4
---

Los usuarios ya están en la base de datos. Ahora Spring Security tiene que saber leerlos, y alguien tiene que poder entrar la primera vez. Todo lo de esta lección lo viste con la agenda en [Seguridad](/cursos/java/spring/seguridad.html); aquí lo aplicamos con una novedad: el primer administrador se crea solo.

## Cómo encuentra Spring Security a un usuario

Cuando alguien escribe su correo y su contraseña, Spring Security le pide a un **`UserDetailsService`** los datos de ese usuario y compara la contraseña con el *hash* guardado. Tú solo escribes cómo buscarlo:

```java title="src/main/java/com/tunombre/escuela/seguridad/UsuarioDetallesServicio.java" en="escuela@l04"
package com.tunombre.escuela.seguridad;

import com.tunombre.escuela.repositorio.UsuarioRepositorio;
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
        return usuarios.findByCorreo(correo.strip().toLowerCase())
                .map(usuario -> User.withUsername(usuario.getCorreo())
                        .password(usuario.getContrasena())
                        .roles(usuario.getRol().name())
                        .build())
                .orElseThrow(() -> new UsernameNotFoundException("No existe el usuario " + correo));
    }
}
```

- El correo se limpia (`strip().toLowerCase()`) porque así se guardan: `Lucia.Mendez@escuela.local ` y `lucia.mendez@escuela.local` son la misma persona.
- `roles("ADMIN")` le da al usuario la autoridad `ROLE_ADMIN`, que es lo que revisan `hasRole("ADMIN")` y `sec:authorize`.
- Si el correo no existe, la excepción hace que el inicio de sesión falle **con el mismo mensaje** que una contraseña equivocada: así nadie puede averiguar qué correos están registrados.

`findByCorreo` y `countByRol` ya estaban en `UsuarioRepositorio` desde la lección anterior.

## Las reglas

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l04"
package com.tunombre.escuela.config;

import org.springframework.boot.actuate.info.InfoEndpoint;
import org.springframework.boot.health.actuate.endpoint.HealthEndpoint;
import org.springframework.boot.security.autoconfigure.actuate.web.servlet.EndpointRequest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;

@Configuration
@EnableMethodSecurity
public class SeguridadConfig {

    @Bean
    public SecurityFilterChain seguridad(HttpSecurity http) {
        http
            .authorizeHttpRequests(reglas -> reglas
                .requestMatchers("/css/**", "/error", "/login").permitAll()
                .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
                .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN")
                .anyRequest().authenticated())
            .formLogin(login -> login
                .loginPage("/login")
                .usernameParameter("correo")
                .passwordParameter("contrasena"))
            .logout(salida -> salida.logoutSuccessUrl("/login?salida"));
        return http.build();
    }

    /** Codifica con BCrypt y guarda el nombre del algoritmo al principio: {bcrypt}$2a$10$… */
    @Bean
    public PasswordEncoder codificadorDeContrasenas() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }
}
```

Por ahora las reglas son sencillas: el CSS, la página de error y la de inicio de sesión son públicas; de Actuator, la salud y la información; el resto de Actuator es de la dirección; y todo lo demás pide haber iniciado sesión. En las lecciones siguientes se agregarán las rutas que solo puede usar la dirección.

`@EnableMethodSecurity` todavía no hace nada visible: permite poner reglas en los métodos con `@PreAuthorize`, que usarás en la lección 6 para la regla más importante, "un docente solo ve sus grupos".

`PasswordEncoderFactories.createDelegatingPasswordEncoder()` codifica con BCrypt y guarda el algoritmo al principio (`{bcrypt}$2a$10$…`). Si algún día cambia el algoritmo recomendado, las contraseñas viejas siguen funcionando y las nuevas usan el nuevo.

## El primer administrador

Hay un problema de huevo y gallina: para dar de alta usuarios hay que ser administrador, pero al instalar el sistema no hay ninguno. La solución es crearlo **al arrancar**, si no existe.

Primero, sus datos en las propiedades. `EscuelaPropiedades` crece con un *record* anidado:

```java title="src/main/java/com/tunombre/escuela/config/EscuelaPropiedades.java" en="escuela@l04"
package com.tunombre.escuela.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/** Las propiedades escuela.* de application.properties. */
@Validated
@ConfigurationProperties("escuela")
public record EscuelaPropiedades(
        @NotBlank String nombre,
        @NotBlank String ciclo,
        @Valid @NotNull Admin admin) {

    /** El primer administrador, que se crea al arrancar si no hay ninguno. */
    public record Admin(@NotBlank @Email String correo, String contrasena) {}
}
```

`@Valid` hace que también se validen los campos del *record* anidado: si `escuela.admin.correo` no es un correo, la aplicación no arranca.

```properties title="src/main/resources/application.properties" en="escuela@l04" fragmento
# El primer administrador, si todavía no hay ninguno (la contraseña, de una variable de entorno)
escuela.admin.correo=direccion@escuela.local
escuela.admin.contrasena=${ESCUELA_ADMIN_CONTRASENA:}
```

`${ESCUELA_ADMIN_CONTRASENA:}` toma la contraseña de una variable de entorno, y si no existe, la deja vacía (lo que va después de los dos puntos es el valor por omisión). En desarrollo se fija en `application-dev.properties`:

```properties title="src/main/resources/application-dev.properties" en="escuela@l04" fragmento
# En desarrollo, el primer administrador tiene una contraseña conocida
escuela.admin.contrasena=admin123
```

Y quien lo crea es un **`ApplicationRunner`**, un componente cuyo método `run` se ejecuta una vez, cuando la aplicación terminó de arrancar:

```java title="src/main/java/com/tunombre/escuela/seguridad/CrearAdministrador.java" en="escuela@l04"
package com.tunombre.escuela.seguridad;

import com.tunombre.escuela.config.EscuelaPropiedades;
import com.tunombre.escuela.modelo.Rol;
import com.tunombre.escuela.modelo.Usuario;
import com.tunombre.escuela.repositorio.UsuarioRepositorio;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

/** Al arrancar, si todavía no hay ningún administrador, crea el primero con los datos de escuela.admin.*. */
@Component
public class CrearAdministrador implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(CrearAdministrador.class);

    private final UsuarioRepositorio usuarios;
    private final PasswordEncoder codificador;
    private final EscuelaPropiedades.Admin admin;

    public CrearAdministrador(UsuarioRepositorio usuarios, PasswordEncoder codificador, EscuelaPropiedades propiedades) {
        this.usuarios = usuarios;
        this.codificador = codificador;
        this.admin = propiedades.admin();
    }

    @Override
    public void run(ApplicationArguments argumentos) {
        if (usuarios.countByRol(Rol.ADMIN) > 0) {
            return;
        }
        if (admin.contrasena() == null || admin.contrasena().isBlank()) {
            log.warn("No hay administrador y falta escuela.admin.contrasena (ESCUELA_ADMIN_CONTRASENA): nadie podrá administrar");
            return;
        }
        usuarios.save(new Usuario(admin.correo(), "Dirección", codificador.encode(admin.contrasena()), Rol.ADMIN));
        log.info("Se creó el administrador {}", admin.correo());
    }
}
```

- Si ya hay un administrador, no hace nada: puedes reiniciar mil veces sin crear duplicados.
- Si falta la contraseña, **no inventa una**: avisa en el registro y sigue. Una contraseña por omisión escrita en el código es de los errores de seguridad más comunes (y más explotados) que existen.
- La contraseña se guarda codificada, nunca tal cual.

> [!consejo] Cambia la contraseña del primer administrador
>
> En producción, después de entrar por primera vez, conviene que la dirección cambie su contraseña (con "¿Olvidaste tu contraseña?", que harás en la lección 10) y que se borre la variable `ESCUELA_ADMIN_CONTRASENA` del servidor.

## La página de inicio de sesión

```java title="src/main/java/com/tunombre/escuela/controlador/LoginControlador.java" en="escuela@l04"
package com.tunombre.escuela.controlador;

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

```html title="src/main/resources/templates/login.html" en="escuela@l04"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Iniciar sesión')}"></head>
<body>
    <header class="encabezado">
        <span class="marca" th:text="${escuela.nombre}">Escuela</span>
    </header>

    <main>
        <h1>Iniciar sesión</h1>

        <p th:if="${param.error}" class="alerta">Correo o contraseña incorrectos.</p>
        <p th:if="${param.salida}" class="aviso">Cerraste tu sesión.</p>

        <form method="post" th:action="@{/login}" class="campos">
            <label for="correo">Correo</label>
            <input id="correo" name="correo" type="email" autocomplete="username" required autofocus>

            <label for="contrasena">Contraseña</label>
            <input id="contrasena" name="contrasena" type="password" autocomplete="current-password" required>

            <button>Entrar</button>
        </form>
    </main>
</body>
</html>
```

Esta página no usa el fragmento `menu` porque no tiene menú: quien está aquí todavía no inició sesión. Los parámetros `?error` y `?salida` los agrega Spring Security al redirigir.

El encabezado de las demás páginas muestra ahora quién inició sesión y el botón para salir:

```html title="src/main/resources/templates/fragmentos.html" en="escuela@l04" fragmento
<header th:fragment="menu" class="encabezado">
    <a th:href="@{/}" class="marca" th:text="${escuela.nombre}">Escuela</a>
    <nav class="menu">
        <a th:href="@{/}">Inicio</a>
    </nav>
    <form method="post" th:action="@{/logout}" sec:authorize="isAuthenticated()" class="salir">
        <span sec:authentication="name">correo@escuela.local</span>
        <button class="secundario">Salir</button>
    </form>
</header>
```

Salir es un **formulario POST**, no un enlace: así lleva su token CSRF y ninguna otra página puede cerrarte la sesión con un enlace escondido.

## Probar desde la terminal

Para probar con `curl` las páginas que piden sesión, hay que iniciarla: pedir `/login`, sacar el token CSRF del formulario y mandarlo con el correo y la contraseña, guardando la *cookie* de sesión. Como lo harás muchas veces, mejor en un script en la raíz del proyecto:

```sh title="entrar.sh" en="escuela@l04"
#!/bin/sh
# Inicia sesión desde la terminal y guarda la cookie de sesión en galletas.txt.
# Uso: ./entrar.sh correo contraseña
# Imprime el código y a dónde redirige: "302 http://localhost:8080/" si entró.
rm -f galletas.txt
TOKEN=$(curl -s -c galletas.txt http://localhost:8080/login | grep -o 'name="_csrf" value="[^"]*"' | cut -d'"' -f4)
curl -s -b galletas.txt -c galletas.txt -o /dev/null -w "%{http_code} %{redirect_url}\n" \
     -d "_csrf=$TOKEN&correo=$1&contrasena=$2" http://localhost:8080/login
```

Y otro que imprime el token CSRF de la sesión, para mandar formularios:

```sh title="csrf.sh" en="escuela@l04"
#!/bin/sh
# Imprime el token CSRF de la sesión guardada en galletas.txt, para mandar formularios con curl:
#   curl -b galletas.txt -d "_csrf=$(./csrf.sh)&campo=valor" http://localhost:8080/ruta
curl -s -b galletas.txt -c galletas.txt http://localhost:8080/ | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4
```

Dales permiso de ejecución (`chmod +x entrar.sh csrf.sh`) y agrega `galletas.txt` a `.gitignore`: tiene tu sesión.

```consola
$ ./entrar.sh direccion@escuela.local equivocada
302 http://localhost:8080/login?error
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt http://localhost:8080/ | grep -A2 'class="salir"'
        <form method="post" action="/logout" class="salir"><input type="hidden" name="_csrf" value="MdYP21e0tFhFx7wqjAYhqd2l6agzYVd6MMG1Fn2EJc5P4f74ArNuvjbW1mFoo9kT6SsVyu3GxMpWWGNXAfPXLx-9RPcth5vM"/>
            <span>direccion@escuela.local</span>
            <button class="secundario">Salir</button>
$ curl -s http://localhost:8080/actuator/health
{"groups":["liveness","readiness"],"status":"UP"}
$ curl -s -b galletas.txt http://localhost:8080/actuator/health | jq -c '.components | map_values(.status)'
{"db":"UP","diskSpace":"UP","livenessState":"UP","ping":"UP","readinessState":"UP","ssl":"UP"}
$ psql -h localhost -U curso -d escuela -c "SELECT correo, rol, left(contrasena, 20) AS contrasena FROM usuarios"
           correo            |   rol   |      contrasena
-----------------------------+---------+----------------------
 lucia.mendez@escuela.local  | DOCENTE | {bcrypt}$2a$10$GiMhw
 jorge.ramirez@escuela.local | DOCENTE | {bcrypt}$2a$10$GiMhw
 direccion@escuela.local     | ADMIN   | {bcrypt}$2a$10$AX0sL
(3 filas)
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-11T10:59:40.412-06:00  INFO 13100 --- [escuela] [           main] c.tunombre.escuela.EscuelaApplication    : Started EscuelaApplication in 2.478 seconds (process running for 2.685)
2026-12-11T10:59:40.760-06:00  INFO 13100 --- [escuela] [           main] c.t.e.seguridad.CrearAdministrador       : Se creó el administrador direccion@escuela.local
```

- Con la contraseña equivocada, Spring Security regresa a `/login?error`; con la buena, a `/`.
- Sin sesión, la salud solo dice `UP`; con la sesión de la dirección, el detalle de cada parte (aquí, con `jq`, solo el estado de cada una).
- Los docentes de los datos de ejemplo ya pueden entrar también (`lucia.mendez@escuela.local`, contraseña `docente123`).

> [!resumen] En resumen
>
> Un `UserDetailsService` le dice a Spring Security cómo buscar a un usuario por su correo; un correo inexistente falla igual que una contraseña equivocada. Las rutas se protegen en el `SecurityFilterChain`, y `@EnableMethodSecurity` prepara las reglas por método. El primer administrador lo crea un `ApplicationRunner` al arrancar, solo si no hay ninguno, con una contraseña que llega de una variable de entorno (nunca escrita en el código). Salir es un POST con su token CSRF. Para probar con `curl`, dos scripts inician la sesión y sacan el token.

> [!ejercicio] Practica
>
> 1. Arranca **sin** el perfil `dev` y sin la variable `ESCUELA_ADMIN_CONTRASENA` en una base vacía, y lee el aviso del registro. Luego arranca con `ESCUELA_ADMIN_CONTRASENA=algo-seguro ./gradlew bootRun`.
> 2. Entra como `lucia.mendez@escuela.local` y abre `/actuator/health` con su sesión. ¿Qué ves y por qué?
> 3. Agrega a `login.html` un mensaje para `?expirada` y configura `sessionManagement(s -> s.invalidSessionUrl("/login?expirada"))`. ¿Cuándo aparece?

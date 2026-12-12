---
titulo: "Iniciar sesión con Google"
resumen: "OpenID Connect con Spring Security: qué prueba Google y qué no, el flujo de código con PKCE, un perfil que activa el botón, un `OAuth2UserService` que solo deja entrar a quien la escuela ya dio de alta (y con correo verificado), roles propios, la ruta de error y la bitácora, cómo se obtienen las credenciales y qué parte de todo esto no se puede probar sin ellas."
minutos: 45
orden: 8
---

«Entrar con Google» tiene dos virtudes para una escuela: nadie memoriza otra contraseña y, si las cuentas son de un dominio de Google Workspace, **dar de baja la cuenta de Google** también da de baja el acceso. Pero tiene una trampa de diseño que conviene entender antes de escribir una línea:

> **Google dice quién eres. No dice qué puedes hacer en la escuela.**

Eso se llama **autenticación** (¿quién es?) frente a **autorización** (¿qué le toca?). Tener una cuenta de Google no debe dar acceso al control escolar: lo da estar **dado de alta aquí**. Es la regla que guía toda la lección.

## Cómo funciona (OpenID Connect)

OAuth 2 sirve para que una aplicación obtenga **permiso**; **OpenID Connect** (OIDC) le agrega una capa para obtener **identidad**. El flujo que usa Spring Security se llama *authorization code* y tiene cuatro pasos:

1. La persona pulsa «Entrar con Google». La aplicación la **redirige a Google** con lo que necesita: quién es la aplicación (`client_id`), qué pide (`scope=openid email`), a dónde volver (`redirect_uri`) y tres valores aleatorios de seguridad.
2. Google le muestra **su** pantalla: la persona inicia sesión **con Google, no con la escuela**. La escuela nunca ve su contraseña de Google.
3. Google la regresa a la aplicación con un **código** de un solo uso.
4. El **servidor** de la escuela cambia ese código (con su `client_secret`) por un **ID token**: un JWT firmado por Google que dice «esta persona tiene el correo X, y yo lo verifiqué».

Los tres valores aleatorios del paso 1 son defensas que Spring Security pone solas:

| Valor | De qué defiende |
| --- | --- |
| `state` | Que alguien te haga volver con **su** código (falsificar la petición): si el `state` que regresa no es el que la sesión guardó al salir, se rechaza |
| `nonce` | Que se reutilice un ID token viejo |
| `code_challenge` (**PKCE**) | Que alguien que robe el código lo pueda cambiar por un token |

## La dependencia

```kotlin title="build.gradle.kts" en="escuela@l19" fragmento
implementation("org.springframework.security:spring-security-webauthn")
implementation("org.springframework.boot:spring-boot-starter-security-oauth2-client")
```

## Un perfil que lo activa

Las credenciales (`client-id` y `client-secret`) son **de cada instalación** y el secreto jamás va al repositorio. Además, Spring Boot **falla al arrancar** si ve un registro de cliente con el `client-id` vacío. Por eso «Entrar con Google» vive en su **propio perfil**:

```properties title="src/main/resources/application-google.properties" en="escuela@l19"
# Perfil "google": agrega «Entrar con Google». Se activa junto al perfil normal:
#   --spring.profiles.active=prod,google   (y las dos variables de abajo)
# Sin este perfil no hay botón ni rutas de Google: la escuela funciona solo con contraseña y passkeys.
spring.security.oauth2.client.registration.google.client-id=${GOOGLE_CLIENT_ID}
spring.security.oauth2.client.registration.google.client-secret=${GOOGLE_CLIENT_SECRET}
# openid = identidad (el ID token); email = su correo. Nada de contactos ni de Drive
spring.security.oauth2.client.registration.google.scope=openid,email
```

- Sin el perfil `google` **no existe** ningún proveedor: ni botón, ni rutas, ni configuración. La escuela funciona solo con contraseña y passkeys, como hasta ahora.
- Con `--spring.profiles.active=prod,google` y las dos variables de entorno, aparece todo.
- `scope=openid,email` pide **solo** lo necesario: la identidad y el correo. Nada de contactos, calendario ni Drive. Pedir menos permisos es mejor para la privacidad y para la pantalla de consentimiento.

La configuración de Spring Security solo se agrega cuando hay un proveedor:

@@trozo java escuela@l19 src/main/java/com/tunombre/escuela/config/SeguridadConfig.java «// «Entrar con Google» existe solo si» «^        }»@@

`ObjectProvider<ClientRegistrationRepository>` es la forma de preguntar «¿existe este bean?» sin que falle si no está. Y `getIfAvailable()` devuelve `null` sin el perfil.

## Quién entra: `UsuarioDeGoogle`

Aquí está la regla de la lección. Cuando Google regresa a la persona, Spring Security le pide a un `OAuth2UserService` que **convierta el ID token en un usuario del sistema**. El de la escuela:

```java title="src/main/java/com/tunombre/escuela/seguridad/UsuarioDeGoogle.java" en="escuela@l19"
package com.tunombre.escuela.seguridad;

import com.tunombre.escuela.modelo.Usuario;
import com.tunombre.escuela.repositorio.UsuarioRepositorio;
import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.oidc.userinfo.OidcUserRequest;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserService;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.oidc.OidcIdToken;
import org.springframework.security.oauth2.core.oidc.user.DefaultOidcUser;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.stereotype.Component;

/**
 * Convierte "Google dice que esta persona es X" en "X es alguien de la escuela".
 * Google solo AUTENTICA (prueba quién es); lo que puede hacer lo sigue decidiendo la escuela:
 * si el correo no está dado de alta en nuestra base, no entra, aunque Google lo conozca.
 */
@Component
public class UsuarioDeGoogle implements OAuth2UserService<OidcUserRequest, OidcUser> {

    private final UsuarioRepositorio usuarios;

    public UsuarioDeGoogle(UsuarioRepositorio usuarios) {
        this.usuarios = usuarios;
    }

    @Override
    public OidcUser loadUser(OidcUserRequest peticion) {
        OidcIdToken token = peticion.getIdToken();

        // Un correo que Google no verificó no prueba nada: cualquiera podría escribir el de otra persona
        if (!Boolean.TRUE.equals(token.getEmailVerified()) || token.getEmail() == null) {
            throw rechazo("correo_sin_verificar", "Google no verificó el correo");
        }
        String correo = token.getEmail().strip().toLowerCase();

        Usuario usuario = usuarios.findByCorreo(correo)
                .orElseThrow(() -> rechazo("usuario_no_registrado", "Con el correo " + correo));

        // Los mismos roles que con contraseña: el resto del sistema (permisos, menús) no se entera de cómo se entró
        return new PersonaDeGoogle(List.of(new SimpleGrantedAuthority("ROLE_" + usuario.getRol().name())), token, usuario.getCorreo());
    }

    /**
     * El nombre de quien entró (getName) es SU CORREO TAL COMO ESTÁ EN NUESTRA BASE, no como lo escribió Google
     * (Lucia.Mendez@… y lucia.mendez@… son la misma persona): los permisos y la bitácora buscan por ese nombre.
     */
    private static final class PersonaDeGoogle extends DefaultOidcUser {

        private final String correo;

        PersonaDeGoogle(Collection<? extends GrantedAuthority> roles, OidcIdToken token, String correo) {
            super(roles, token, "email");
            this.correo = correo;
        }

        @Override
        public String getName() {
            return correo;
        }
    }

    private static OAuth2AuthenticationException rechazo(String codigo, String descripcion) {
        return new OAuth2AuthenticationException(new OAuth2Error(codigo, descripcion, null));
    }
}
```

Tres decisiones, cada una evita un problema real:

1. **`email_verified` debe ser verdadero.** Un correo que el proveedor no verificó no prueba nada: con otros proveedores, cualquiera puede registrarse con el correo de otra persona. Con Google casi siempre es verdadero, pero la comprobación es **tuya**: no se confía en lo que no se revisó.
2. **Tiene que existir en `usuarios`.** Si Google conoce el correo pero la escuela no, no entra. **No se crea la cuenta automáticamente**: de lo contrario, cualquiera con una cuenta de Google tendría acceso a una escuela que no es suya.
3. **Los roles salen de la base**, no de Google: `ROLE_DOCENTE` o `ROLE_ADMIN`, los mismos que con contraseña. `@PreAuthorize`, `Permisos` y los menús ni se enteran de **cómo** se entró.

Y un detalle que descubrió una prueba, no el razonamiento: el **nombre** de quien entró (`getName()`) es su correo **tal como está en nuestra base**, no como lo escribió Google. Si Google entrega `Lucia.Mendez@escuela.local` y la base tiene `lucia.mendez@escuela.local`, los permisos (que buscan al docente por ese nombre) no encontrarían nada y Lucía vería un sistema vacío, sin ningún error. Por eso `PersonaDeGoogle` sobrescribe `getName()`.

## La pantalla de acceso y los errores

El botón solo aparece si el perfil está activo:

```java title="src/main/java/com/tunombre/escuela/controlador/LoginControlador.java" en="escuela@l19"
package com.tunombre.escuela.controlador;

import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class LoginControlador {

    private final ObjectProvider<ClientRegistrationRepository> proveedores;

    public LoginControlador(ObjectProvider<ClientRegistrationRepository> proveedores) {
        this.proveedores = proveedores;
    }

    @GetMapping("/login")
    public String login(Model modelo) {
        // Solo existe con el perfil "google": sin él, la pantalla no ofrece un botón que no funcionaría
        modelo.addAttribute("googleActivo", proveedores.getIfAvailable() != null);
        return "login";
    }
}
```

```html title="src/main/resources/templates/login.html" en="escuela@l19" fragmento
<!-- Solo con el perfil "google": la identidad la prueba Google, pero el correo tiene que estar dado de alta aquí -->
<p th:if="${googleActivo}"><a th:href="@{/oauth2/authorization/google}" class="boton secundario">Entrar con Google</a></p>
```

Si la persona vuelve de Google **sin** acceso (el correo no está dado de alta, no está verificado, o el `state` no coincide), el `failureHandler` de la configuración hace dos cosas: la regresa a `/login?google`, donde la pantalla le explica «Esa cuenta de Google no tiene acceso a la escuela; pide a la dirección que te dé de alta», y **anota el intento en la bitácora** (acción «Intento de inicio fallido», con el motivo y el correo). Los inicios que sí funcionan los anota el mismo evento de autenticación exitosa de siempre, pero eso solo se comprueba con un inicio real (ver el aviso más abajo): revísalo en `/bitacora/en-vivo` la primera vez que conectes Google de verdad.

## Cómo se obtienen las credenciales

Esto se hace **una vez**, en la consola de Google Cloud, con la cuenta de quien administra la escuela. Los nombres exactos de los menús cambian con el tiempo, pero los conceptos son estos:

1. Crear un **proyecto** de Google Cloud (el contenedor de todo lo demás).
2. Configurar la **pantalla de consentimiento de OAuth**: el nombre de la aplicación, un correo de contacto, y el tipo de usuarios (**interno** si todas las cuentas son de tu Workspace; **externo** si no, con las limitaciones de una app sin verificar).
3. Crear un **ID de cliente de OAuth** de tipo «Aplicación web».
4. En **URI de redireccionamiento autorizados**, escribir **exactamente** `https://escuela.ejemplo.mx/login/oauth2/code/google` (y, para desarrollar, `http://localhost:8080/login/oauth2/code/google`). Google rechaza cualquier otra dirección: es otra defensa contra el robo del código.
5. Copiar el **ID de cliente** y el **secreto** a las variables de entorno `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` del servidor.

> [!aviso] Detrás de un proxy, el `redirect_uri` tiene que decir `https`
> Spring arma el `redirect_uri` con la dirección de la petición que recibe. Detrás de un proxy inverso que atiende el HTTPS, la aplicación ve `http://…` y mandaría a Google una dirección que no coincide con la registrada. Es lo que arregla `server.request.header.forwarded.strategy=web-server` del perfil `prod` (lección de despliegue): confía en `X-Forwarded-Proto` del proxy. Verifica el `redirect_uri` que sale en producción antes de culpar a Google.

## Pruébalo

Con credenciales **de mentira**: no llegan a Google (nadie las verifica hasta que la persona regresa del paso 2); sirven para ver la parte de **nuestro** servidor, que es toda la que se puede comprobar sin una cuenta real.

```consola
$ curl -s http://localhost:8080/login | grep -c "Entrar con Google"
1
$ curl -s -o /dev/null -D - http://localhost:8080/oauth2/authorization/google | grep -i "^location" | tr '&' '\n'
Location: https://accounts.google.com/o/oauth2/v2/auth?response_type=code
client_id=cliente-de-prueba.apps.googleusercontent.com
scope=openid%20email
state=pGDM65wVGTJgbUJMvu13Eme9qBbWzJiaHbOcC_JhB70%3D
redirect_uri=http://localhost:8080/login/oauth2/code/google
nonce=xvfPbWBDcOeqw91emE_8zqh_5-fWNVL12Ik7t4uCrhs
code_challenge=Ck6WZPUc9OERQqTGGpikHzlWx3MtIhImC55hFkaqbJE
code_challenge_method=S256
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" "http://localhost:8080/login/oauth2/code/google?code=falso&state=falso"
302 http://localhost:8080/login?google
```

El botón apunta a `/oauth2/authorization/google`, y esa ruta responde con una **redirección a Google** que lleva todo lo del paso 1: el `client_id`, el `scope`, el `redirect_uri`, el `state`, el `nonce` y el `code_challenge` de PKCE (con el método `S256`). El **secreto no aparece**: solo viaja del servidor a Google, nunca por el navegador. Y un regreso inventado (con un `state` que la sesión no guardó) es rechazado y mandado a `/login?google`.

Para ver al **mismo servidor sin el perfil**, la misma página no ofrece el botón:

```consola
$ curl -s http://localhost:8080/login | grep -c "Entrar con Google"
0
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/oauth2/authorization/google
302
```

(`0` coincidencias, y la ruta de Google ni existe: te manda al inicio de sesión.)

> [!aviso] Lo que esta lección NO pudo probar
> El tramo **real** (pasar por la pantalla de Google con una cuenta, volver con un código, cambiarlo por el ID token con un secreto válido) requiere credenciales de un proyecto de Google Cloud que son tuyas, y una cuenta de Google. No se hizo aquí. Lo que sí está probado es la parte que depende de **nuestro** código: quién entra y quién no (con un ID token armado a mano), la redirección a Google con sus tres defensas, el rechazo de un regreso falso y su anotación en la bitácora. Si algo falla cuando lo conectes de verdad, lo más probable es el `redirect_uri` (que no coincida **letra por letra** con el registrado en Google) o que el correo con el que entras no esté dado de alta.

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/EntrarConGoogleTest.java" en="escuela@l19" fragmento
/** Lo que Google entregaría: un ID token con el correo y si lo verificó. */
private OidcUserRequest peticion(String correo, boolean verificado) {
    ClientRegistration registro = ClientRegistration.withRegistrationId("google")
            .clientId("cliente").authorizationGrantType(AuthorizationGrantType.AUTHORIZATION_CODE)
            .redirectUri("http://localhost:8080/login/oauth2/code/google")
            .authorizationUri("https://accounts.google.com/o/oauth2/v2/auth")
            .tokenUri("https://oauth2.googleapis.com/token").build();
    Instant ahora = Instant.now();
    OidcIdToken idToken = new OidcIdToken("token", ahora, ahora.plusSeconds(300),
            Map.of("sub", "1234567890", "email", correo, "email_verified", verificado));
    OAuth2AccessToken acceso = new OAuth2AccessToken(OAuth2AccessToken.TokenType.BEARER, "acceso", ahora, ahora.plusSeconds(300));
    return new OidcUserRequest(registro, acceso, idToken);
}
```

```java title="src/test/java/com/tunombre/escuela/EntrarConGoogleTest.java" en="escuela@l19" fragmento
void unaCuentaDeGoogleQueLaEscuelaNoConoceNoEntra() {
    assertThatThrownBy(() -> usuarioDeGoogle.loadUser(peticion("desconocida@gmail.com", true)))
            .isInstanceOfSatisfying(OAuth2AuthenticationException.class,
                    e -> assertThat(e.getError().getErrorCode()).isEqualTo("usuario_no_registrado"));
}
```

```java title="src/test/java/com/tunombre/escuela/EntrarConGoogleTest.java" en="escuela@l19" fragmento
void unRegresoDeGoogleQueNoEmpezoAquiSeRechazaYSeAnotaEnLaBitacora() {
    long antes = bitacora.buscar(null, Accion.INICIO_FALLIDO, 0).getTotalElements();

    // Sin el state que guardó la sesión al salir, es una petición falsificada o vieja
    assertThat(mvc.get().uri("/login/oauth2/code/google?code=falso&state=falso"))
            .hasStatus(HttpStatus.FOUND).hasRedirectedUrl("/login?google");

    var registros = bitacora.buscar(null, Accion.INICIO_FALLIDO, 0);
    assertThat(registros.getTotalElements()).isEqualTo(antes + 1);
    assertThat(registros.getContent().get(0).getDetalle()).startsWith("Con Google (authorization_request_not_found)");
}
```

```consola
$ ./gradlew test --tests '*EntrarConGoogleTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
EntrarConGoogleTest > unaCuentaDeGoogleQueLaEscuelaNoConoceNoEntra() PASSED
EntrarConGoogleTest > laDireccionEntraComoAdmin() PASSED
EntrarConGoogleTest > unaDocenteDadaDeAltaEntraConSuRolYSuCorreoComoNombre() PASSED
EntrarConGoogleTest > unRegresoDeGoogleQueNoEmpezoAquiSeRechazaYSeAnotaEnLaBitacora() PASSED
EntrarConGoogleTest > laPantallaDeAccesoOfreceGoogleYElBotonMandaAGoogleConLoNecesario() PASSED
EntrarConGoogleTest > unCorreoSinVerificarNoPruebaNada() PASSED
BUILD SUCCESSFUL in 5s
```

El truco de la primera: un `OidcIdToken` se **construye con las manos** (el `sub`, el `email`, el `email_verified`) y se le pasa al servicio como si Google lo hubiera entregado. Así se prueba la **regla** sin depender de nadie.

## Lo que hay que decidir

- **¿Un dominio de Workspace?** Si todas las cuentas de la escuela son `@escuela.ejemplo.mx`, además de exigir el alta, puedes revisar el *claim* `hd` del ID token (el dominio de Workspace) para no aceptar correos de Gmail personales aunque alguien los diera de alta por error.
- **Una persona, varias formas de entrar.** Contraseña, passkey y Google conviven: la misma persona (el mismo correo) puede usar cualquiera. Pero si **desactivas** una cuenta, tienes que cerrarle **todas** las puertas.
- **La sesión es de la escuela.** Cuando la persona cierra sesión aquí, no cierra su sesión de Google. Y si la dan de baja en Google, **la sesión que ya tiene abierta aquí sigue viva** hasta que expire: el ID token se comprueba al entrar, no en cada petición.

> [!resumen] En resumen
>
> Con OpenID Connect, Google **autentica** (prueba quién es) y la escuela **autoriza** (decide qué puede hacer): `UsuarioDeGoogle` exige el correo verificado, lo busca en la base y le da los roles de la base; sin alta, no entra, y el intento queda en la bitácora. Spring Security pone `state`, `nonce` y PKCE solos. Un perfil (`google`) activa todo y evita credenciales en el repositorio. Lo que no se probó es el tramo con una cuenta real de Google, porque requiere tus credenciales.

> [!ejercicio] Retos
>
> 1. Haz que, si el correo del ID token trae un `hd` distinto de `escuela.ejemplo.mx`, se rechace con un motivo propio (agrégalo como una escuela.google.dominio opcional en `EscuelaPropiedades`).
> 2. Agrega la columna «último acceso» a `usuarios` y actualízala cuando alguien entre con Google.
> 3. Escribe la prueba de que un correo con **mayúsculas** en la base de datos no rompe el acceso (hoy los correos se guardan en minúsculas: ¿dónde lo garantiza el sistema?).
> 4. ¿Qué pasaría si `UsuarioDeGoogle` **crease** la cuenta de una docente nueva automáticamente? Escribe los dos peores casos.
> 5. Investiga cómo obtener un **ID token de prueba** sin Google (un servidor OIDC de desarrollo en tu máquina) y haz una prueba de punta a punta.

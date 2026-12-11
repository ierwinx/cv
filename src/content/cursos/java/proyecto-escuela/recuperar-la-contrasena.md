---
titulo: "Recuperar la contraseña"
resumen: "\"¿Olvidaste tu contraseña?\" bien hecho: un token al azar con `SecureRandom`, guardado como *hash* SHA-256, que vence a los 30 minutos y sirve una sola vez; un correo con versión de texto y HTML hecha con Thymeleaf; la misma respuesta exista o no el correo; y una validación que compara dos campos con `@AssertTrue`."
minutos: 35
orden: 10
---

Un docente olvidó su contraseña. Sin esta lección, tiene que pedirle a la dirección que le ponga una nueva, y la dirección tiene que inventarla y decírsela (por WhatsApp, probablemente). Con esta lección, el docente pide un enlace, le llega por correo, y elige una contraseña que nadie más conoce.

Parece sencillo, pero es una de las partes más atacadas de cualquier sistema: si el enlace se puede adivinar, cualquiera puede cambiar la contraseña de cualquiera. Por eso vale la pena hacerlo con cuidado.

## El diseño

| Regla | Por qué |
| --- | --- |
| El enlace lleva un **token de 256 bits al azar** | Imposible de adivinar, aunque se intente millones de veces |
| Se guarda el **hash** del token, no el token | Quien lea la base (un respaldo robado, un empleado curioso) no puede usar los enlaces |
| **Vence a los 30 minutos** | Un correo viejo olvidado en una bandeja no sirve |
| **Sirve una sola vez**, y al usarlo se invalidan los demás del usuario | Un enlace que alguien vio después no sirve |
| La página responde **lo mismo** exista o no el correo | Nadie puede averiguar qué correos están registrados |
| Todo queda en la **bitácora** | Si alguien pide enlaces para muchos correos, se nota |

## Los tokens en la base

Una migración nueva. Las migraciones ya aplicadas **nunca se modifican**: el esquema crece con `V2`, `V3`… (repasa [Migraciones con Flyway](/cursos/java/spring/migraciones-con-flyway.html)).

```sql title="src/main/resources/db/migration/V2__tokens_de_recuperacion.sql" en="escuela@l10"
-- Los enlaces de "olvidé mi contraseña". Se guarda el hash del token, nunca el token:
-- quien lea esta tabla no puede usar los enlaces
CREATE TABLE tokens_recuperacion (
    id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    usuario_id BIGINT      NOT NULL REFERENCES usuarios (id) ON DELETE CASCADE,
    hash       VARCHAR(64) NOT NULL UNIQUE,
    expira     TIMESTAMPTZ NOT NULL,
    usado      BOOLEAN     NOT NULL DEFAULT FALSE
);
```

El *hash* SHA-256 son 32 bytes, que en hexadecimal ocupan 64 caracteres: `VARCHAR(64)`. Es `UNIQUE` porque se busca por él.

```java title="src/main/java/com/tunombre/escuela/modelo/TokenRecuperacion.java" en="escuela@l10"
package com.tunombre.escuela.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;

/** Un enlace para elegir una contraseña nueva. Sirve una sola vez y hasta su fecha de vencimiento. */
@Entity
@Table(name = "tokens_recuperacion")
public class TokenRecuperacion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "usuario_id")
    private Usuario usuario;

    /** SHA-256 del token, en hexadecimal. */
    private String hash;

    private Instant expira;
    private boolean usado;

    protected TokenRecuperacion() {}

    public TokenRecuperacion(Usuario usuario, String hash, Instant expira) {
        this.usuario = usuario;
        this.hash = hash;
        this.expira = expira;
    }

    public boolean vigente(Instant ahora) {
        return !usado && ahora.isBefore(expira);
    }

    public void usar() {
        this.usado = true;
    }

    public Usuario getUsuario() {
        return usuario;
    }
}
```

`vigente` reúne las dos condiciones: no se ha usado y no ha vencido. Recibe el instante actual como parámetro en lugar de llamar a `Instant.now()`: así la entidad no depende del reloj, y en las pruebas se puede comprobar con cualquier hora.

```java title="src/main/java/com/tunombre/escuela/repositorio/TokenRecuperacionRepositorio.java" en="escuela@l10"
package com.tunombre.escuela.repositorio;

import com.tunombre.escuela.modelo.TokenRecuperacion;
import com.tunombre.escuela.modelo.Usuario;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface TokenRecuperacionRepositorio extends JpaRepository<TokenRecuperacion, Long> {

    Optional<TokenRecuperacion> findByHash(String hash);

    /**
     * Al cambiar la contraseña, ningún otro enlace pendiente de ese usuario debe seguir sirviendo.
     * Un UPDATE así va directo a la base, sin pasar por las entidades ya cargadas: flushAutomatically
     * guarda antes los cambios pendientes, y clearAutomatically descarta las entidades viejas después.
     */
    @Modifying(flushAutomatically = true, clearAutomatically = true)
    @Query("update TokenRecuperacion t set t.usado = true where t.usuario = :usuario and t.usado = false")
    int usarTodosLosDe(Usuario usuario);
}
```

`usarTodosLosDe` es un **`UPDATE` masivo** escrito en JPQL: marca todos los tokens pendientes del usuario en una sola sentencia. Las consultas que modifican llevan `@Modifying`.

> [!aviso] Un `UPDATE` masivo no ve las entidades cargadas
>
> Un `@Modifying` va directo a la base de datos, sin pasar por las entidades que JPA ya tiene en memoria. Si en la misma transacción cargaste un token, después del `UPDATE` ese objeto **sigue diciendo** `usado = false`, y si lo vuelves a pedir, JPA te da el mismo objeto viejo. **`flushAutomatically = true`** guarda antes los cambios pendientes, y **`clearAutomatically = true`** descarta las entidades cargadas después, así la siguiente consulta lee la base. Sin `clearAutomatically`, un enlace usado parecería seguir vigente dentro de la misma transacción; la prueba que lo demuestra la escribirás en la lección 11.

## Mandar correos

```java title="src/main/java/com/tunombre/escuela/servicio/CorreoServicio.java" en="escuela@l10"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.config.EscuelaPropiedades;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.util.Locale;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

/** Manda correos con una versión de texto y otra HTML, hecha con una plantilla de templates/correos. */
@Service
public class CorreoServicio {

    private static final Logger log = LoggerFactory.getLogger(CorreoServicio.class);

    private final JavaMailSender cartero;
    private final TemplateEngine plantillas;
    private final EscuelaPropiedades escuela;

    public CorreoServicio(JavaMailSender cartero, TemplateEngine plantillas, EscuelaPropiedades escuela) {
        this.cartero = cartero;
        this.plantillas = plantillas;
        this.escuela = escuela;
    }

    public void enviar(String para, String asunto, String texto, String plantilla, Map<String, Object> variables) {
        Context datos = new Context(Locale.of("es", "MX"), variables);
        datos.setVariable("escuela", escuela);
        MimeMessage mensaje = cartero.createMimeMessage();
        try {
            MimeMessageHelper ayudante = new MimeMessageHelper(mensaje, true, "UTF-8");
            ayudante.setFrom(escuela.remitente());
            ayudante.setTo(para);
            ayudante.setSubject(asunto);
            ayudante.setText(texto, plantillas.process("correos/" + plantilla, datos));
        } catch (MessagingException e) {
            throw new MailSendException("No se pudo armar el correo para " + para, e);
        }
        try {
            cartero.send(mensaje);
            log.info("Correo «{}» enviado a {}", asunto, para);
        } catch (MailException e) {
            log.warn("No se pudo enviar el correo a {}: {}", para, e.getMessage());
            throw e;
        }
    }
}
```

Es lo que viste en [Enviar correos](/cursos/java/spring/enviar-correos.html), con dos diferencias:

- El HTML sale de una **plantilla de Thymeleaf**: el mismo `TemplateEngine` que arma las páginas procesa `templates/correos/recuperacion.html` con las variables que se le pasen. Así el correo se diseña como una página, con `th:text` y `th:href`.
- Cada correo lleva **dos versiones**: `setText(texto, html)`. Los programas de correo que no muestran HTML (o las personas que lo desactivan) ven el texto.

```html title="src/main/resources/templates/correos/recuperacion.html" en="escuela@l10"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<body style="font-family: sans-serif; color: #1f2933; max-width: 32rem;">
    <h2 style="color: #1d4e89;" th:text="${escuela.nombre}">Escuela</h2>
    <p>Hola, <span th:text="${usuario.nombre}">Lucía</span>:</p>
    <p>Alguien (esperamos que tú) pidió cambiar tu contraseña del control escolar.
       Para elegir una nueva, usa este botón en los próximos <span th:text="${minutos}">30</span> minutos:</p>
    <p>
        <a th:href="${enlace}"
           style="display: inline-block; padding: 10px 18px; background: #1d4e89; color: white; text-decoration: none; border-radius: 4px;">
            Elegir contraseña nueva</a>
    </p>
    <p style="color: #6b7785; font-size: 13px;">Si no fuiste tú, ignora este correo: tu contraseña no cambia.</p>
</body>
</html>
```

Los estilos van **en cada etiqueta** (`style="…"`), no en un archivo CSS: muchos programas de correo ignoran las hojas de estilo y las etiquetas `<style>`.

La configuración del correo y la dirección del sistema (para armar los enlaces) van en `application.properties`:

```properties title="src/main/resources/application.properties" en="escuela@l10" fragmento
# La dirección pública del sistema, para los enlaces de los correos (en producción: ESCUELA_URL)
escuela.url=http://localhost:8080
# Quién firma los correos
escuela.remitente=Control escolar <no-responder@escuela.local>

# El servidor de correo (SMTP). En desarrollo, uno de prueba en el puerto 1025;
# en producción: SPRING_MAIL_HOST, SPRING_MAIL_PORT, SPRING_MAIL_USERNAME y SPRING_MAIL_PASSWORD
spring.mail.host=localhost
spring.mail.port=1025
```

`EscuelaPropiedades` suma `url` y `remitente`, los dos con `@NotBlank`.

## El servicio

```java title="src/main/java/com/tunombre/escuela/servicio/RecuperacionServicio.java" en="escuela@l10"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.bitacora.Accion;
import com.tunombre.escuela.bitacora.BitacoraServicio;
import com.tunombre.escuela.config.EscuelaPropiedades;
import com.tunombre.escuela.modelo.TokenRecuperacion;
import com.tunombre.escuela.modelo.Usuario;
import com.tunombre.escuela.repositorio.TokenRecuperacionRepositorio;
import com.tunombre.escuela.repositorio.UsuarioRepositorio;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Map;
import java.util.Optional;
import org.springframework.mail.MailException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** "Olvidé mi contraseña": enlaces de un solo uso que vencen, enviados por correo. */
@Service
@Transactional(readOnly = true)
public class RecuperacionServicio {

    private static final Duration VIGENCIA = Duration.ofMinutes(30);

    /** SecureRandom, no Random: sus números no se pueden adivinar. */
    private final SecureRandom azar = new SecureRandom();

    private final UsuarioRepositorio usuarios;
    private final TokenRecuperacionRepositorio tokens;
    private final PasswordEncoder codificador;
    private final CorreoServicio correos;
    private final BitacoraServicio bitacora;
    private final EscuelaPropiedades escuela;
    private final Clock reloj;

    public RecuperacionServicio(UsuarioRepositorio usuarios, TokenRecuperacionRepositorio tokens,
                                PasswordEncoder codificador, CorreoServicio correos, BitacoraServicio bitacora,
                                EscuelaPropiedades escuela, Clock reloj) {
        this.usuarios = usuarios;
        this.tokens = tokens;
        this.codificador = codificador;
        this.correos = correos;
        this.bitacora = bitacora;
        this.escuela = escuela;
        this.reloj = reloj;
    }

    /**
     * Si el correo es de un usuario, le manda un enlace. Si no, no hace nada: la página responde lo mismo
     * en los dos casos, para no revelar qué correos están registrados.
     */
    @Transactional
    public void solicitar(String correo) {
        Optional<Usuario> encontrado = usuarios.findByCorreo(correo.strip().toLowerCase());
        if (encontrado.isEmpty()) {
            bitacora.registrar(null, Accion.RECUPERACION_SOLICITADA, "Correo no registrado: " + correo);
            return;
        }
        Usuario usuario = encontrado.get();
        String token = nuevoToken();
        tokens.save(new TokenRecuperacion(usuario, hash(token), Instant.now(reloj).plus(VIGENCIA)));

        String enlace = escuela.url() + "/recuperar/" + token;
        String texto = """
                Hola, %s:

                Alguien (esperamos que tú) pidió cambiar tu contraseña del control escolar.
                Para elegir una nueva, abre este enlace en los próximos %d minutos:

                %s

                Si no fuiste tú, ignora este correo: tu contraseña no cambia.
                """.formatted(usuario.getNombre(), VIGENCIA.toMinutes(), enlace);
        try {
            correos.enviar(usuario.getCorreo(), "Cambia tu contraseña", texto, "recuperacion",
                    Map.of("usuario", usuario, "enlace", enlace, "minutos", VIGENCIA.toMinutes()));
        } catch (MailException e) {
            // CorreoServicio ya lo registró; a quien lo pidió le respondemos igual
        }
        bitacora.registrar(usuario.getCorreo(), Accion.RECUPERACION_SOLICITADA, "Se envió un enlace por correo");
    }

    /** El token del enlace, si existe y todavía sirve. */
    public Optional<TokenRecuperacion> vigente(String token) {
        return tokens.findByHash(hash(token)).filter(t -> t.vigente(Instant.now(reloj)));
    }

    /** Cambia la contraseña y deja inservibles todos los enlaces pendientes del usuario. */
    @Transactional
    public boolean cambiar(String token, String contrasenaNueva) {
        Optional<TokenRecuperacion> encontrado = vigente(token);
        if (encontrado.isEmpty()) {
            return false;
        }
        Usuario usuario = encontrado.get().getUsuario();
        usuario.setContrasena(codificador.encode(contrasenaNueva));
        tokens.usarTodosLosDe(usuario);
        bitacora.registrar(usuario.getCorreo(), Accion.CONTRASENA_CAMBIADA, "Con un enlace de recuperación");
        return true;
    }

    /** 32 bytes al azar (256 bits) en Base64 para URL: 43 caracteres que no hay que escapar en un enlace. */
    private String nuevoToken() {
        byte[] bytes = new byte[32];
        azar.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    static String hash(String token) {
        try {
            byte[] resumen = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(resumen);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("Java siempre trae SHA-256", e);
        }
    }
}
```

**El token.** `SecureRandom` genera números que no se pueden predecir (los de `Random` sí: con unos cuantos valores se calculan los siguientes). 32 bytes son 256 bits: hay más tokens posibles que átomos en la Tierra. Se escriben en **Base64 para URL** (`getUrlEncoder()`), que usa `-` y `_` en lugar de `+` y `/`, así que caben en un enlace sin escapar nada; sin relleno (`withoutPadding()`) quedan 43 caracteres.

**El hash.** `MessageDigest.getInstance("SHA-256")` calcula el resumen, y `HexFormat` lo escribe en hexadecimal. Para las contraseñas se usa BCrypt, que es **lento a propósito**; aquí basta SHA-256, que es rápido, porque el token ya es imposible de adivinar: no hay un diccionario de tokens que probar.

**Lo mismo exista o no.** Si el correo no existe, `solicitar` anota el intento y termina, sin error. Si el correo no se pudo enviar (el servidor de correo está caído), también sigue: la persona ve el mismo mensaje y el error queda en el registro. Si la página dijera "ese correo no existe", cualquiera podría probar una lista de correos y saber quién trabaja en la escuela.

**Cambiar.** `cambiar` busca el token vigente, codifica la contraseña nueva con el mismo `PasswordEncoder` del inicio de sesión, invalida **todos** los tokens pendientes del usuario y lo anota en la bitácora. Las dos acciones nuevas se agregan al `enum`:

```java title="src/main/java/com/tunombre/escuela/bitacora/Accion.java" en="escuela@l10" fragmento
CAPTURA("Captura de calificaciones"),
RECUPERACION_SOLICITADA("Pidió recuperar su contraseña"),
CONTRASENA_CAMBIADA("Cambió su contraseña");
```

## Dos campos que deben coincidir

La contraseña nueva se escribe dos veces. `@NotBlank` o `@Size` revisan **un** campo; para comparar dos, el *record* tiene un método booleano con **`@AssertTrue`**:

```java title="src/main/java/com/tunombre/escuela/formulario/NuevaContrasenaFormulario.java" en="escuela@l10"
package com.tunombre.escuela.formulario;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.Objects;

public record NuevaContrasenaFormulario(
        @NotBlank @Size(min = 8, max = 72, message = "debe tener entre 8 y 72 caracteres") String contrasena,
        String confirmacion) {

    /** Una validación que involucra dos campos: un método booleano con @AssertTrue. */
    @AssertTrue(message = "las dos contraseñas no coinciden")
    public boolean isConfirmada() {
        return Objects.equals(contrasena, confirmacion);
    }
}
```

Bean Validation trata `isConfirmada()` como una propiedad más, `confirmada`, y la valida como cualquier otra. El error queda en el campo `confirmada`, y la plantilla lo muestra con `th:errors="*{confirmada}"`. El máximo de 72 caracteres es el límite de BCrypt: lo que pase de ahí se ignora.

## El controlador y las páginas

```java title="src/main/java/com/tunombre/escuela/controlador/RecuperacionControlador.java" en="escuela@l10"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.formulario.NuevaContrasenaFormulario;
import com.tunombre.escuela.servicio.RecuperacionServicio;
import jakarta.validation.Valid;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

/** Abierto a todos (SeguridadConfig): quien olvidó su contraseña no puede iniciar sesión. */
@Controller
@RequestMapping("/recuperar")
public class RecuperacionControlador {

    private final RecuperacionServicio recuperacion;

    public RecuperacionControlador(RecuperacionServicio recuperacion) {
        this.recuperacion = recuperacion;
    }

    @GetMapping
    public String pedirCorreo() {
        return "recuperar/correo";
    }

    @PostMapping
    public String enviarEnlace(@RequestParam String correo, Model modelo) {
        recuperacion.solicitar(correo);
        modelo.addAttribute("enviado", true);
        return "recuperar/correo";
    }

    @GetMapping("/{token}")
    public String nuevaContrasena(@PathVariable String token, Model modelo) {
        if (recuperacion.vigente(token).isEmpty()) {
            return "recuperar/vencido";
        }
        modelo.addAttribute("formulario", new NuevaContrasenaFormulario(null, null));
        return "recuperar/nueva";
    }

    @PostMapping("/{token}")
    public String cambiar(@PathVariable String token,
                          @Valid @ModelAttribute("formulario") NuevaContrasenaFormulario formulario,
                          BindingResult errores) {
        if (errores.hasErrors()) {
            return "recuperar/nueva";
        }
        if (!recuperacion.cambiar(token, formulario.contrasena())) {
            return "recuperar/vencido";
        }
        return "redirect:/login?cambiada";
    }
}
```

Estas páginas son **públicas**: quien olvidó su contraseña no puede iniciar sesión. Se agregan a las rutas abiertas:

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l10" fragmento
.requestMatchers("/css/**", "/error", "/login", "/recuperar/**").permitAll()
```

La página para pedir el enlace muestra el formulario o, después de enviarlo, el mensaje (que no dice si el correo existe):

```html title="src/main/resources/templates/recuperar/correo.html" en="escuela@l10"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Recuperar contraseña')}"></head>
<body>
    <header class="encabezado"><span class="marca" th:text="${escuela.nombre}">Escuela</span></header>

    <main>
        <h1>Recuperar contraseña</h1>

        <p th:if="${enviado}" class="aviso">
            Si ese correo está registrado, en unos momentos recibirás un enlace para elegir una contraseña nueva.
            Revisa también tu carpeta de correo no deseado.
        </p>

        <form method="post" th:action="@{/recuperar}" class="campos" th:unless="${enviado}">
            <p>Escribe tu correo y te enviaremos un enlace para elegir una contraseña nueva.</p>
            <label for="correo">Correo</label>
            <input id="correo" name="correo" type="email" autocomplete="username" required autofocus>
            <button>Enviar enlace</button>
        </form>

        <p><a th:href="@{/login}">← Volver a iniciar sesión</a></p>
    </main>
</body>
</html>
```

La de la contraseña nueva. El token va en la URL del formulario, para que el POST llegue a `/recuperar/{token}`. El controlador no puso `token` en el modelo: Spring MVC agrega solo las variables de la ruta, así que la plantilla las puede usar:

```html title="src/main/resources/templates/recuperar/nueva.html" en="escuela@l10"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Nueva contraseña')}"></head>
<body>
    <header class="encabezado"><span class="marca" th:text="${escuela.nombre}">Escuela</span></header>

    <main>
        <h1>Elige una contraseña nueva</h1>

        <form method="post" th:action="@{/recuperar/{token}(token=${token})}" th:object="${formulario}" class="campos">
            <p class="error" th:errors="*{confirmada}">Las contraseñas no coinciden</p>

            <label for="contrasena">Contraseña nueva</label>
            <input type="password" th:field="*{contrasena}" autocomplete="new-password" th:errorclass="invalido">
            <span class="error" th:errors="*{contrasena}">Error</span>

            <label for="confirmacion">Repítela</label>
            <input type="password" th:field="*{confirmacion}" autocomplete="new-password">

            <button>Guardar contraseña</button>
        </form>
    </main>
</body>
</html>
```

`recuperar/vencido.html` explica que el enlace ya no sirve y ofrece pedir otro. Y la página de inicio de sesión gana un enlace y un aviso:

```html title="src/main/resources/templates/login.html" en="escuela@l10" fragmento
<p th:if="${param.salida}" class="aviso">Cerraste tu sesión.</p>
<p th:if="${param.cambiada}" class="aviso">Tu contraseña cambió. Ya puedes entrar con ella.</p>

<form method="post" th:action="@{/login}" class="campos">
    <label for="correo">Correo</label>
    <input id="correo" name="correo" type="email" autocomplete="username" required autofocus>

    <label for="contrasena">Contraseña</label>
    <input id="contrasena" name="contrasena" type="password" autocomplete="current-password" required>

    <button>Entrar</button>
</form>

<p><a th:href="@{/recuperar}">¿Olvidaste tu contraseña?</a></p>
```

## Probarlo

Para recibir los correos en desarrollo hace falta un servidor de correo de prueba en el puerto 1025, como en [Enviar correos](/cursos/java/spring/enviar-correos.html): Mailpit (`mailpit`, y los correos se ven en `http://localhost:8025`) o, con el Python de macOS, `/usr/bin/python3 -m smtpd -n -c DebuggingServer 127.0.0.1:1025`.

```consola
$ curl -s -c galletas.txt http://localhost:8080/recuperar | grep -o 'name="_csrf" value="[^"]*"' | cut -d'"' -f4 > token.txt
$ curl -s -b galletas.txt -d "_csrf=$(cat token.txt)&correo=lucia.mendez@escuela.local" http://localhost:8080/recuperar | grep -A1 'class="aviso"'
        <p class="aviso">
            Si ese correo está registrado, en unos momentos recibirás un enlace para elegir una contraseña nueva.
$ curl -s -b galletas.txt -d "_csrf=$(cat token.txt)&correo=nadie@escuela.local" http://localhost:8080/recuperar | grep -A1 'class="aviso"'
        <p class="aviso">
            Si ese correo está registrado, en unos momentos recibirás un enlace para elegir una contraseña nueva.
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/recuperar/inventado
200
$ curl -s http://localhost:8080/recuperar/inventado | grep "<h1>"
        <h1>Este enlace ya no sirve</h1>
$ psql -h localhost -U curso -d escuela -c "SELECT usuario_id, hash, usado FROM tokens_recuperacion"
 usuario_id |                               hash                               | usado
------------+------------------------------------------------------------------+-------
          1 | 4190c70158ff7f047259e99ebe0df3451be358103e693c6ec8385a441e43ee41 | f
(1 fila)
$ psql -h localhost -U curso -d escuela -c "SELECT usuario, accion, detalle FROM bitacora ORDER BY id"
          usuario           |         accion          |                  detalle
----------------------------+-------------------------+-------------------------------------------
 lucia.mendez@escuela.local | RECUPERACION_SOLICITADA | Se envió un enlace por correo
                            | RECUPERACION_SOLICITADA | Correo no registrado: nadie@escuela.local
(2 filas)
$ rm token.txt
```

Las dos respuestas son idénticas, y un token inventado lleva a la página de "ya no sirve" (con un 200: no es un error del sistema). En la base solo está el *hash*; el token solo existe en el correo. Este es el que llegó (la parte de texto):

```texto
From: Control escolar <no-responder@escuela.local>
To: lucia.mendez@escuela.local
Subject: Cambia tu contraseña

Hola, Lucía Méndez:

Alguien (esperamos que tú) pidió cambiar tu contraseña del control escolar.
Para elegir una nueva, abre este enlace en los próximos 30 minutos:

http://localhost:8080/recuperar/zEJkzYOwkzTAzqpmGQkiRQbIavmNZx0GLz23ja7yb6c

Si no fuiste tú, ignora este correo: tu contraseña no cambia.
```

Con ese enlace en una variable, el cambio completo (el token CSRF se saca de la página del enlace, que también da la *cookie* de sesión):

```consola
$ ENLACE=http://localhost:8080/recuperar/zEJkzYOwkzTAzqpmGQkiRQbIavmNZx0GLz23ja7yb6c
$ curl -s "$ENLACE" | grep "<h1>"
        <h1>Elige una contraseña nueva</h1>
$ TOKEN=$(curl -s -c galletas.txt "$ENLACE" | grep -o 'name="_csrf" value="[^"]*"' | cut -d'"' -f4)
$ curl -s -b galletas.txt -d "_csrf=$TOKEN&contrasena=nueva&confirmacion=otra" "$ENLACE" | grep 'class="error"'
            <p class="error">las dos contraseñas no coinciden</p>
            <span class="error">debe tener entre 8 y 72 caracteres</span>
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "_csrf=$TOKEN&contrasena=lucia-2027&confirmacion=lucia-2027" "$ENLACE"
302 http://localhost:8080/login?cambiada
$ curl -s "$ENLACE" | grep "<h1>"
        <h1>Este enlace ya no sirve</h1>
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/login?error
$ ./entrar.sh lucia.mendez@escuela.local lucia-2027
302 http://localhost:8080/
```

El enlace funcionó una vez y después ya no; la contraseña vieja dejó de servir y la nueva funciona.

> [!consejo] Limita cuántos enlaces se pueden pedir
>
> Así como está, alguien podría pedir mil enlaces por minuto para el correo de la directora y llenarle la bandeja. En un sistema en internet, se limita cuántas solicitudes acepta cada IP y cada correo (por ejemplo, tres por hora). Se puede hacer contando en la bitácora los `RECUPERACION_SOLICITADA` recientes, o en el proxy que está delante de la aplicación (nginx tiene `limit_req`).

> [!resumen] En resumen
>
> Un enlace de recuperación lleva un token de 32 bytes de `SecureRandom`, en Base64 para URL; en la base se guarda solo su *hash* SHA-256, con su vencimiento y si ya se usó. La respuesta es la misma exista o no el correo. El correo tiene versión de texto y HTML, y el HTML sale de una plantilla de Thymeleaf con estilos en línea. Al cambiar la contraseña se invalidan todos los tokens del usuario con un `UPDATE` masivo (`@Modifying` con `flushAutomatically` y `clearAutomatically`). Para validar que dos campos coincidan, un método booleano con `@AssertTrue`.

> [!ejercicio] Practica
>
> 1. Agrega una página "Cambiar mi contraseña" para quien ya inició sesión, que pida la contraseña actual y la nueva dos veces.
> 2. Implementa el límite del consejo: si un correo ya pidió tres enlaces en la última hora, no se manda otro (pero la página responde igual).
> 3. Agrega una tarea programada (`@Scheduled`, de [Tareas programadas](/cursos/java/spring/tareas-programadas-y-asincronas.html)) que borre cada noche los tokens vencidos o usados.

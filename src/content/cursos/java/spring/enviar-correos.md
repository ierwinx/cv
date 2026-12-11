---
titulo: "Enviar correos"
resumen: "Manda correos desde Spring con `JavaMailSender`: la configuración SMTP en propiedades, un mensaje con versión en texto y en HTML con `MimeMessageHelper`, el HTML generado con una plantilla de Thymeleaf, un servidor de correo de prueba para desarrollar y qué hacer cuando el envío falla."
minutos: 22
orden: 18
---

Recuperar una contraseña, confirmar un registro, avisar de una calificación, felicitar a alguien: casi todas las aplicaciones mandan correos. En esta lección la agenda tendrá un botón para **enviar una felicitación de cumpleaños** por correo; en la lección de tareas programadas, se mandarán solas cada mañana.

## Cómo viaja un correo

Tu aplicación no entrega correos directamente en el buzón de nadie: se los pasa a un **servidor SMTP** (*Simple Mail Transfer Protocol*), que se encarga de llevarlos. En producción será el de tu proveedor: Gmail o Google Workspace, Microsoft 365, o un servicio de envío como Amazon SES, Mailgun, Postmark o SendGrid (estos últimos son los que se usan para correos de aplicaciones, porque cuidan que no terminen en *spam*).

En **desarrollo** no quieres mandar correos de verdad a tus contactos cada vez que pruebas. Se usa un **servidor SMTP de prueba**: recibe todo, no entrega nada y te deja ver lo que llegó.

### Mailpit

La herramienta recomendada es **Mailpit**: un servidor SMTP de prueba con una página web para ver los correos como en un cliente de correo. En macOS:

```consola
$ brew install mailpit
$ mailpit
```

En Windows y Linux, se descarga el ejecutable de su página (mailpit.axllent.org) o se usa su imagen de Docker. Recibe correos en el puerto **1025** y los muestra en `http://localhost:8025`.

> [!nota] Sin instalar nada
>
> Si tienes Python 3.11 o anterior (el de macOS lo es: `/usr/bin/python3`), trae un servidor de depuración que imprime cada correo en la terminal: `/usr/bin/python3 -m smtpd -n -c DebuggingServer 127.0.0.1:1025`. Es lo que se usó para mostrar el mensaje completo más abajo. (Ese módulo ya no existe desde Python 3.12.)

## La dependencia y la configuración

```kotlin title="build.gradle.kts" en="agenda@l18" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-data-jpa")
	implementation("org.springframework.boot:spring-boot-starter-flyway")
	implementation("org.springframework.boot:spring-boot-starter-mail")
	implementation("org.springframework.boot:spring-boot-starter-security")
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	implementation("org.thymeleaf.extras:thymeleaf-extras-springsecurity6")
	implementation("com.github.librepdf:openpdf:4.0.0")
	runtimeOnly("org.flywaydb:flyway-database-postgresql")
	runtimeOnly("org.postgresql:postgresql")
	testImplementation("org.springframework.boot:spring-boot-starter-data-jpa-test")
	testImplementation("org.springframework.boot:spring-boot-starter-flyway-test")
	testImplementation("org.springframework.boot:spring-boot-starter-mail-test")
	testImplementation("org.springframework.boot:spring-boot-starter-security-test")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

**`spring-boot-starter-mail`** trae Jakarta Mail (la API estándar de correo en Java, cuya implementación se llama Angus Mail) y la integración de Spring. Con las propiedades `spring.mail.*`, Spring Boot crea un bean **`JavaMailSender`** listo para usar:

```properties title="src/main/resources/application.properties" en="agenda@l18" fragmento
# El servidor de correo (SMTP). En desarrollo, uno de prueba en el puerto 1025;
# en producción: SPRING_MAIL_HOST, SPRING_MAIL_PORT, SPRING_MAIL_USERNAME y SPRING_MAIL_PASSWORD
spring.mail.host=localhost
spring.mail.port=1025
```

En producción se cambian con variables de entorno. Con Gmail, por ejemplo, serían `SPRING_MAIL_HOST=smtp.gmail.com`, `SPRING_MAIL_PORT=587`, el usuario, una **contraseña de aplicación** (no la de tu cuenta) y la propiedad `spring.mail.properties.mail.smtp.starttls.enable=true`, que cifra la conexión.

Y una propiedad propia para el remitente:

```properties title="src/main/resources/application.properties" en="agenda@l18" fragmento
# Quién firma los correos que manda la agenda
agenda.remitente=Mi agenda <agenda@agenda.local>
```

(con su componente `@NotBlank String remitente` en `AgendaPropiedades`). La forma `Nombre <correo>` hace que el destinatario vea "Mi agenda" en lugar de la dirección.

## El servicio de correo

```java title="src/main/java/com/tunombre/agenda/servicio/CorreoServicio.java" en="agenda@l18"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.config.AgendaPropiedades;
import com.tunombre.agenda.modelo.Contacto;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.thymeleaf.TemplateEngine;
import org.thymeleaf.context.Context;

/** Manda correos con plantillas de Thymeleaf (templates/correos). */
@Service
public class CorreoServicio {

    private static final Logger log = LoggerFactory.getLogger(CorreoServicio.class);

    private final JavaMailSender cartero;
    private final TemplateEngine plantillas;
    private final AgendaPropiedades propiedades;

    public CorreoServicio(JavaMailSender cartero, TemplateEngine plantillas, AgendaPropiedades propiedades) {
        this.cartero = cartero;
        this.plantillas = plantillas;
        this.propiedades = propiedades;
    }

    public void felicitar(Contacto contacto) {
        if (contacto.getCorreo() == null || contacto.getCorreo().isBlank()) {
            throw new IllegalArgumentException(contacto.getNombre() + " no tiene correo");
        }
        Context datos = new Context(Locale.of("es", "MX"));
        datos.setVariable("contacto", contacto);
        datos.setVariable("agenda", propiedades.nombre());

        String texto = """
                ¡Feliz cumpleaños, %s!

                Que tengas un día excelente y un gran año.

                Un abrazo,
                %s
                """.formatted(contacto.getNombre(), propiedades.nombre());

        enviar(contacto.getCorreo(),
                "¡Feliz cumpleaños, " + contacto.getNombre() + "!",
                texto,
                plantillas.process("correos/felicitacion", datos));
        log.info("Felicitación enviada a {}", contacto.getCorreo());
    }

    private void enviar(String para, String asunto, String texto, String html) {
        MimeMessage mensaje = cartero.createMimeMessage();
        try {
            // true: el mensaje tiene varias partes (texto y HTML)
            MimeMessageHelper ayudante = new MimeMessageHelper(mensaje, true, "UTF-8");
            ayudante.setFrom(propiedades.remitente());
            ayudante.setTo(para);
            ayudante.setSubject(asunto);
            ayudante.setText(texto, html);
        } catch (MessagingException e) {
            throw new MailSendException("No se pudo armar el correo para " + para, e);
        }
        try {
            cartero.send(mensaje);
        } catch (MailException e) {
            log.warn("No se pudo enviar el correo a {}: {}", para, e.getMessage());
            throw e;
        }
    }
}
```

### Texto y HTML

Un correo bien hecho lleva **dos versiones** del mismo contenido: una en **texto plano** y otra en **HTML**. El programa de correo muestra la que pueda (el HTML casi siempre); los que no muestran HTML, los lectores de pantalla y los filtros de *spam* agradecen el texto.

- **`MimeMessage`** es un correo de Jakarta Mail. `cartero.createMimeMessage()` crea uno vacío.
- **`MimeMessageHelper`** lo llena sin pelearte con el formato MIME. Con `true` en el constructor, el mensaje admite varias partes; con `"UTF-8"`, los acentos y la ñ viajan bien.
- **`setText(texto, html)`** pone las dos versiones a la vez.
- `MessagingException` es comprobada; se convierte en `MailSendException`, la excepción de Spring para correos, que no lo es.

### El HTML, con Thymeleaf

El HTML se genera con una plantilla de Thymeleaf, igual que una página, pero en vez de mandarlo al navegador, se guarda en un `String`. El bean **`TemplateEngine`** (el mismo que usa Spring MVC) lo hace con `process(nombre, datos)`; los datos van en un **`Context`**, que hace el papel del `Model`:

```html title="src/main/resources/templates/correos/felicitacion.html" en="agenda@l18"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<body style="font-family: Arial, sans-serif; color: #243b53;">
    <h1 style="color: #2f6f3e;">¡Feliz cumpleaños, <span th:text="${contacto.nombre}">Ana</span>!</h1>
    <p>Que tengas un día excelente y un gran año.</p>
    <p>Un abrazo,<br><span th:text="${agenda}">Mi agenda</span></p>
</body>
</html>
```

Los estilos van **en cada etiqueta** (`style="…"`), no en un archivo CSS: la mayoría de los programas de correo ignoran las hojas de estilo externas e incluso las etiquetas `<style>`. Diseñar correos HTML es casi un oficio aparte; manténlos sencillos.

El texto plano es un bloque de texto de Java con `formatted`. (Thymeleaf también tiene un modo de texto, pero necesita configurar otro *template resolver*; para un par de líneas, no vale la pena.)

### Cuando falla

Si el servidor SMTP no responde, `send` lanza una `MailException`. El servicio la registra con nivel `WARN` y la vuelve a lanzar, para que quien lo llamó decida qué hacer.

## El botón

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l18" fragmento
@PostMapping("/{id}/felicitar")
public String felicitar(@PathVariable Long id, RedirectAttributes redireccion) {
    Contacto contacto = contactos.obtener(id);
    try {
        correos.felicitar(contacto);
        redireccion.addFlashAttribute("aviso", "Se envió la felicitación a " + contacto.getCorreo());
    } catch (IllegalArgumentException e) {
        redireccion.addFlashAttribute("aviso", e.getMessage());
    } catch (MailException e) {
        redireccion.addFlashAttribute("aviso", "No se pudo enviar el correo; intenta más tarde");
    }
    return "redirect:/contactos/" + id;
}
```

El controlador convierte cada resultado en un aviso: enviado, el contacto no tiene correo, o el servidor falló. Una falla al enviar un correo no debe ser una página de error 500: la persona solo necesita saber que no salió.

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l18" fragmento
<form method="post" th:if="${contacto.correo != null}"
      th:action="@{/contactos/{id}/felicitar(id=${contacto.id})}">
    <button>Enviar felicitación por correo</button>
</form>
```

Está dentro del bloque de administradores, y solo aparece si el contacto tiene correo.

## Probarlo

Arranca Mailpit (o el servidor de Python) y la agenda, entra como administrador, abre a Ana y haz clic en "Enviar felicitación por correo". En `http://localhost:8025` aparece el correo, con su versión HTML y su versión de texto.

Con `curl`:

```consola
$ curl -s -u admin@agenda.local:admin123 -c galletas.txt http://localhost:8080/contactos/1 | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4 > token.txt
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -c galletas.txt -o /dev/null -w "%{http_code}\n" -d "_csrf=$(cat token.txt)" http://localhost:8080/contactos/1/felicitar
302
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt http://localhost:8080/contactos/1 | grep 'class="aviso"'
    <p class="aviso">Se envió la felicitación a ana@ejemplo.com</p>
```

Y esto es lo que recibió el servidor SMTP (el servidor de Python lo imprime línea por línea; aquí sin las marcas `b'…'` y abreviado):

```texto
---------- MESSAGE FOLLOWS ----------
Date: Thu, 10 Dec 2026 16:06:18 -0600 (CST)
From: Mi agenda <agenda@agenda.local>
To: ana@ejemplo.com
Subject: =?UTF-8?Q?=C2=A1Feliz_cumplea=C3=B1os,_Ana_P=C3=A9rez!?=
MIME-Version: 1.0
Content-Type: multipart/mixed;
	boundary="----=_Part_0_474385134.1796940378477"
…
Content-Type: text/plain; charset=UTF-8
Content-Transfer-Encoding: quoted-printable

=C2=A1Feliz cumplea=C3=B1os, Ana P=C3=A9rez!

Que tengas un d=C3=ADa excelente y un gran a=C3=B1o.

Un abrazo,
Mi agenda (desarrollo)

------=_Part_2_1484228449.1796940378479
Content-Type: text/html;charset=UTF-8
Content-Transfer-Encoding: quoted-printable

<!DOCTYPE html>
<html lang=3D"es">
<body style=3D"font-family: Arial, sans-serif; color: #243b53;">
    <h1 style=3D"color: #2f6f3e;">=C2=A1Feliz cumplea=C3=B1os, <span>Ana P=
=C3=A9rez</span>!</h1>
…
------------ END MESSAGE ------------
```

Así viaja un correo por dentro: encabezados, y luego **partes** separadas por una "frontera" (`boundary`). Los acentos van codificados (`=C3=B1` es la ñ en UTF-8, en la codificación *quoted-printable*), y el asunto, en una forma especial para encabezados (`=?UTF-8?Q?…?=`). De todo eso se encargó `MimeMessageHelper`.

Y si el servidor de correo **no** está corriendo:

```consola
$ curl -s -u admin@agenda.local:admin123 -c galletas.txt http://localhost:8080/contactos/1 | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4 > token.txt
$ curl -s -u admin@agenda.local:admin123 -b galletas.txt -c galletas.txt -o /dev/null -d "_csrf=$(cat token.txt)" http://localhost:8080/contactos/1/felicitar; curl -s -u admin@agenda.local:admin123 -b galletas.txt http://localhost:8080/contactos/1 | grep 'class="aviso"'
    <p class="aviso">No se pudo enviar el correo; intenta más tarde</p>
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T16:07:25.527-06:00  WARN 29104 --- [agenda] [omcat-handler-3] c.t.agenda.servicio.CorreoServicio       : No se pudo enviar el correo a ana@ejemplo.com: Mail server connection failed. Failed messages: org.eclipse.angus.mail.util.MailConnectException: Couldn't connect to host, port: localhost, 1025; timeout -1;
```

La persona ve un aviso amable, y tú, en el registro, la causa exacta.

> [!consejo] Enviar no debería hacer esperar
>
> Mandar un correo tarda (a veces segundos), y mientras tanto la persona espera a que cargue la página. En la lección de tareas programadas y asíncronas verás cómo enviarlo "en segundo plano" con `@Async`.

> [!resumen] En resumen
>
> `spring-boot-starter-mail` y las propiedades `spring.mail.host`/`port` (más usuario, contraseña y STARTTLS en producción, por variables de entorno) crean un `JavaMailSender`. Un `MimeMessage` armado con `MimeMessageHelper(mensaje, true, "UTF-8")` lleva remitente, destinatario, asunto y dos versiones con `setText(texto, html)`. El HTML se genera con una plantilla de Thymeleaf y `TemplateEngine.process`, con estilos en línea. En desarrollo se usa un servidor SMTP de prueba, como Mailpit. Las fallas (`MailException`) se registran y se convierten en un aviso.

> [!ejercicio] Practica
>
> 1. Agrega al correo de felicitación la foto del contacto, si tiene. Busca `MimeMessageHelper.addInline` y usa `<img src="cid:foto">` en la plantilla.
> 2. Manda al administrador un correo cada vez que se elimina un contacto, con su nombre y teléfono.
> 3. Agrega a la página de inicio un botón "Felicitar a todos los cumpleañeros de hoy". ¿Qué pasa si uno de los correos falla? ¿Se deben mandar los demás?
> 4. Si tienes una cuenta de Gmail, crea una contraseña de aplicación y manda una felicitación real a tu propio correo, configurando todo con variables de entorno.

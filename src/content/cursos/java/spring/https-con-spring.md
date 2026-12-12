---
titulo: "Un servidor HTTPS"
resumen: "Pon la agenda en HTTPS: qué son TLS y los certificados, cómo crear uno para desarrollo con `keytool`, cómo dárselo a Spring Boot con un paquete SSL (`spring.ssl.bundle`), redirigir HTTP a HTTPS, HTTP/2, y cómo se hace en producción con Let's Encrypt o un proxy inverso."
minutos: 25
orden: 21
---

Hasta ahora la agenda habla **HTTP**: todo viaja como texto. Cualquiera en la misma red (el wifi de una cafetería, por ejemplo) podría leer las contraseñas del inicio de sesión, las cookies de sesión y los datos de los contactos. **HTTPS** es HTTP dentro de una conexión **cifrada**, y hoy es obligatorio para cualquier sitio: los navegadores marcan como "No seguro" lo que no lo usa.

## Cómo funciona, en corto

HTTPS usa **TLS** (*Transport Layer Security*; su nombre viejo es SSL, y por eso todavía se ve "SSL" en todos lados). TLS hace dos cosas:

1. **Cifra** la conexión, para que nadie en medio pueda leerla ni cambiarla.
2. **Demuestra quién es el servidor**, para que nadie se haga pasar por él. Para eso, el servidor presenta un **certificado**.

Un certificado es un documento con:

- El **nombre** del sitio (`ierwinx.com`, `localhost`…).
- Una **llave pública**. Su pareja, la **llave privada**, solo la tiene el servidor, y con ella demuestra que el certificado es suyo.
- La **firma** de una **autoridad certificadora** (*CA*), como Let's Encrypt, que avala que el certificado sí pertenece a quien dice. Los navegadores y sistemas operativos traen una lista de autoridades en las que confían.

Un certificado **autofirmado** se firma a sí mismo: cifra igual de bien, pero nadie lo avala, así que los navegadores desconfían de él. Sirve para desarrollar, nunca para producción.

## 1. Crear un certificado para desarrollo

Java trae **`keytool`**, que crea llaves y certificados, y los guarda en un **almacén de llaves** (*keystore*). El formato estándar es **PKCS12** (archivos `.p12`). En la carpeta del proyecto:

```consola
$ mkdir certificados
$ keytool -genkeypair -alias agenda -keyalg EC -groupname secp256r1 -validity 365 -dname "CN=localhost" -ext "SAN=dns:localhost,ip:127.0.0.1" -storetype PKCS12 -keystore certificados/agenda.p12 -storepass cambiame
Generating 256-bit EC (secp256r1) key pair and self-signed certificate (SHA384withECDSA) with a validity of 365 days
	for: CN=localhost
```

| Opción | Qué significa |
| --- | --- |
| `-genkeypair` | Crea un par de llaves (pública y privada) y un certificado autofirmado |
| `-alias agenda` | El nombre de esta entrada dentro del almacén |
| `-keyalg EC -groupname secp256r1` | Llaves de curva elíptica, las recomendadas hoy (`-keyalg RSA -keysize 2048` también sirve) |
| `-validity 365` | Válido por un año |
| `-dname "CN=localhost"` | El nombre del certificado |
| `-ext "SAN=dns:localhost,ip:127.0.0.1"` | Los nombres para los que vale: los navegadores solo revisan este campo |
| `-keystore`, `-storepass` | El archivo y su contraseña |

> [!error] Nunca a git
>
> Una llave privada es como la contraseña del servidor. La carpeta `certificados/` va en `.gitignore`, igual que `datos/`.

## 2. Dárselo a Spring Boot: un paquete SSL

Spring Boot junta los certificados y llaves en **paquetes SSL** (*SSL bundles*): les das un nombre y los usas donde haga falta (en el servidor, en un `RestClient`, en la conexión a la base de datos…). La configuración va en un **perfil nuevo**, `https`, para que el modo normal siga igual:

```properties title="src/main/resources/application-https.properties" en="agenda@l21"
# Perfil https: la agenda atiende en https://localhost:8443
server.port=8443

# El certificado y su llave privada están en el paquete SSL "agenda"
server.ssl.bundle=agenda
spring.ssl.bundle.jks.agenda.keystore.location=file:certificados/agenda.p12
spring.ssl.bundle.jks.agenda.keystore.password=${AGENDA_CERTIFICADO_CONTRASENA}
spring.ssl.bundle.jks.agenda.keystore.type=PKCS12
spring.ssl.bundle.jks.agenda.key.alias=agenda

# En este puerto se atiende HTTP solo para mandar a HTTPS (lo usa RedireccionAHttps)
agenda.puerto-http=8080

# HTTP/2: varias peticiones a la vez por una sola conexión (los navegadores solo lo usan con HTTPS)
server.http2.enabled=true
```

- **`spring.ssl.bundle.jks.agenda.*`** define el paquete `agenda` a partir de un almacén de llaves (`jks` es el nombre histórico; también acepta PKCS12, con `type`). `file:` indica que es un archivo del disco, relativo a la carpeta desde donde arrancas.
- La contraseña viene de una **variable de entorno**, sin valor por omisión: si falta, la aplicación no arranca, en vez de arrancar con una contraseña conocida.
- **`server.ssl.bundle=agenda`**: el servidor usa ese paquete. Con eso, Tomcat atiende HTTPS en lugar de HTTP.
- **`server.port=8443`**: el puerto de HTTPS es el 443, pero los menores a 1024 requieren permisos de administrador; en desarrollo se usa el 8443.

Si tu certificado viene en archivos **PEM** (`.crt` y `.key`, el formato de Let's Encrypt y de `mkcert`), el paquete se define con `spring.ssl.bundle.pem.agenda.keystore.certificate=file:…crt` y `spring.ssl.bundle.pem.agenda.keystore.private-key=file:…key`. El resto es igual.

## 3. Redirigir HTTP a HTTPS

Si alguien escribe `http://localhost:8080`, lo correcto es mandarlo a la versión segura. Tomcat puede escuchar en **dos puertos**; esta clase agrega el de HTTP, solo para redirigir:

```java title="src/main/java/com/tunombre/agenda/config/RedireccionAHttps.java" en="agenda@l21"
package com.tunombre.agenda.config;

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

    public RedireccionAHttps(@Value("${agenda.puerto-http}") int puertoHttp,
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

- **`@Profile("https")`**: este bean solo existe con el perfil `https`. Sin él, la agenda sigue en HTTP en el 8080, como siempre.
- **`WebServerFactoryCustomizer`** es la forma de ajustar el servidor web que Spring Boot crea. Recibe la **fábrica** del servidor antes de que arranque.
- Un **`Connector`** es un puerto de Tomcat. El nuevo escucha en el 8080, y su `redirectPort` dice a dónde mandar lo que necesite cifrado.
- La **restricción de seguridad** `CONFIDENTIAL` sobre `/*` le dice a Tomcat que todas las rutas exigen conexión cifrada. Lo que llegue por el 8080 se redirige al 8443, con la misma ruta y los mismos parámetros.
- `@Value("${…}")` lee una sola propiedad, sin un `record` de propiedades: útil cuando es algo tan puntual.

## Probarlo

```consola
$ AGENDA_CERTIFICADO_CONTRASENA=cambiame ./gradlew bootRun --args='--spring.profiles.active=dev,https'
```

Se pueden activar **varios perfiles** separados por comas. En otra terminal:

```consola
$ curl -sS -o /dev/null https://localhost:8443/login
curl: (60) SSL certificate problem: self signed certificate
More details here: https://curl.se/docs/sslcerts.html

curl failed to verify the legitimacy of the server and therefore could not
establish a secure connection to it. To learn more about this situation and
how to fix it, please visit the web page mentioned above.
$ curl -sk -D - -o /dev/null https://localhost:8443/login
HTTP/2 200
cache-control: private
set-cookie: JSESSIONID=6BCF53BB865D5A30F83961F445428F62; Path=/; Secure; HttpOnly
x-content-type-options: nosniff
x-xss-protection: 0
strict-transport-security: max-age=31536000 ; includeSubDomains
x-frame-options: DENY
content-type: text/html;charset=UTF-8
content-language: es-MX
date: Thu, 10 Dec 2026 22:15:18 GMT
$ keytool -exportcert -rfc -alias agenda -keystore certificados/agenda.p12 -storepass cambiame -file certificados/agenda.crt
$ curl -s --cacert certificados/agenda.crt -o /dev/null -w "%{http_code}\n" https://localhost:8443/login
200
$ curl -sk --http2 -o /dev/null -w "HTTP/%{http_version}\n" https://localhost:8443/login
HTTP/2
$ curl -s -D - -o /dev/null http://localhost:8080/contactos?pagina=2
HTTP/1.1 302
Cache-Control: private
Location: https://localhost:8443/contactos?pagina=2
Content-Length: 0
Date: Thu, 10 Dec 2026 22:15:18 GMT
$ openssl s_client -connect localhost:8443 -servername localhost </dev/null 2>/dev/null | grep -E "^(Protocol|Cipher|subject|issuer)"
subject=CN=localhost
issuer=CN=localhost
Protocol: TLSv1.3
```

Y en el registro, Tomcat escucha en los dos puertos:

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev,https'
…
2026-12-10T16:15:17.904-06:00  INFO 30507 --- [agenda] [           main] o.s.boot.tomcat.TomcatWebServer          : Tomcat started on ports 8443 (https), 8080 (http) with context path '/'
```

Paso a paso:

1. Sin más, `curl` **rechaza** la conexión: el certificado es autofirmado y no confía en él. Es lo mismo que hará tu navegador.
2. Con **`-k`** (`--insecure`), `curl` acepta cualquier certificado. La primera línea dice `HTTP/2`: como el servidor lo ofrece, `curl` lo eligió solo (en HTTP/2, los encabezados van en minúsculas). Fíjate en dos encabezados nuevos que Spring Security pone **solo** en HTTPS:
   - **`Strict-Transport-Security`** (HSTS): "durante un año, conéctate a este sitio solo por HTTPS". El navegador lo recuerda y ya no intenta HTTP.
   - La cookie de sesión ahora lleva **`Secure`**: el navegador nunca la mandará por una conexión sin cifrar. Tomcat la marca sola, porque la petición llegó cifrada.
3. Mejor que `-k`: exportar el certificado con `keytool -exportcert` y decirle a `curl` que confíe en él con `--cacert`. Ahora sí verifica, y responde 200.
4. Eso es **HTTP/2**, que activa `server.http2.enabled=true`: varias peticiones a la vez por una sola conexión, y encabezados comprimidos. `%{http_version}` lo confirma.
5. Por el 8080 llega un **302** a la misma dirección en `https://…:8443`, con todo y `?pagina=2`.
6. `openssl s_client` muestra los detalles de la conexión: el certificado (emitido por y para `localhost`, porque es autofirmado) y el protocolo, **TLS 1.3**, el más reciente.

### En el navegador

Abre `https://localhost:8443`. Verás una advertencia ("La conexión no es privada" o similar), por el certificado autofirmado. En Chrome, "Configuración avanzada" → "Acceder a localhost (sitio no seguro)"; en Firefox, "Avanzado" → "Aceptar el riesgo y continuar". Después, la agenda funciona igual, con el candado tachado.

> [!consejo] Un certificado de desarrollo sin advertencias
>
> La herramienta **`mkcert`** (`brew install mkcert` en macOS) crea una autoridad certificadora **local**, la instala en tu sistema y en tus navegadores, y firma certificados con ella: `mkcert -install` una vez, y luego `mkcert localhost 127.0.0.1`. Te da los archivos PEM; úsalos con `spring.ssl.bundle.pem.*`. Así, `https://localhost:8443` se ve con el candado, sin advertencias. Solo en tu computadora.

## En producción

Ahí necesitas un certificado de una autoridad real, para tu dominio. Hay dos formas comunes:

1. **Proxy inverso** (lo más común). Un servidor como **Caddy** o **nginx** atiende HTTPS en el puerto 443, con el certificado (Caddy lo saca y lo renueva solo, con **Let's Encrypt**, gratis), y le pasa las peticiones a la agenda por HTTP en el 8080, dentro del mismo servidor. La agenda no necesita el perfil `https`, pero sí una propiedad: `server.request.header.forwarded.strategy=web-server`, para que lea los encabezados `X-Forwarded-*` del proxy y sepa que la petición original era HTTPS (si no, generaría enlaces `http://`). Los servicios de la nube (balanceadores, Cloud Run, etc.) funcionan igual.
2. **Spring Boot atiende HTTPS directamente**, como en esta lección, con el certificado de Let's Encrypt en PEM (obtenido con una herramienta como `certbot`). Como esos certificados duran 90 días, agrega `spring.ssl.bundle.pem.agenda.reload-on-update=true`: Spring Boot vigila los archivos y cambia el certificado sin reiniciar.

> [!resumen] En resumen
>
> HTTPS es HTTP sobre TLS: cifra la conexión y, con un certificado firmado por una autoridad, demuestra quién es el servidor. Para desarrollo, `keytool -genkeypair … -storetype PKCS12` crea un certificado autofirmado (con `SAN=dns:localhost`). Spring Boot lo carga como paquete SSL (`spring.ssl.bundle.jks.<nombre>.keystore.*`, o `.pem.*` para archivos PEM) y lo usa con `server.ssl.bundle`; la contraseña, de una variable de entorno. Un `WebServerFactoryCustomizer` con `@Profile` agrega un conector HTTP que redirige a HTTPS. Con HTTPS, Spring Security agrega HSTS, y la cookie de sesión se marca `Secure`. En producción: Let's Encrypt, casi siempre detrás de un proxy inverso con `server.request.header.forwarded.strategy=web-server`.

> [!ejercicio] Practica
>
> 1. Arranca con el perfil `https` pero sin la variable `AGENDA_CERTIFICADO_CONTRASENA`. ¿Qué error da? ¿Y con una contraseña equivocada?
> 2. Crea un certificado RSA de 2048 bits en lugar de EC y úsalo. ¿Cambia algo en la salida de `openssl s_client`?
> 3. Si tienes Homebrew, instala `mkcert`, crea un certificado PEM para `localhost` y configura el paquete con `spring.ssl.bundle.pem.*`. Comprueba que el navegador ya no se queja.
> 4. Cambia `agenda.puerto-http` a 8081 con un argumento de línea de comandos y comprueba que la redirección sigue funcionando.

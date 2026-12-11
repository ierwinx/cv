---
titulo: "HTTPS: un servidor seguro"
resumen: "Qué protege HTTPS y cómo funcionan los certificados. Crea un certificado con `keytool`, sirve por HTTPS con `HttpsServer` y un `SSLContext`, haz que `curl` y el `HttpClient` de Java confíen en él, y conoce cómo se hace en producción."
minutos: 25
orden: 8
---

Todo lo que viajó por HTTP en este módulo iba **en texto plano**: cualquiera en la misma red wifi, o en cualquier punto del camino entre el cliente y el servidor, podría leer las calificaciones, las contraseñas o las *cookies* de sesión, e incluso cambiarlas. **HTTPS** es HTTP dentro de un canal cifrado con **TLS** (*Transport Layer Security*). Hoy es obligatorio: los navegadores marcan como "No seguro" las páginas sin él, y muchas funciones (como la cámara o las contraseñas guardadas) solo trabajan con HTTPS.

## Qué protege

TLS da tres garantías:

1. **Confidencialidad**: lo que viaja va cifrado; quien lo intercepte ve basura.
2. **Integridad**: si alguien cambia un byte en el camino, se detecta y la conexión se corta.
3. **Autenticidad**: el cliente comprueba que habla con el servidor de verdad (`escuela.ejemplo.com`) y no con un impostor.

Las dos primeras son matemáticas. La tercera depende de los **certificados**.

## Certificados y autoridades

Un servidor HTTPS tiene un **par de llaves**: una **privada**, que nunca sale del servidor, y una **pública**, que se reparte. El **certificado** es la llave pública más los datos de a quién pertenece (por ejemplo, `CN=escuela.ejemplo.com`), **firmado** por una **autoridad certificadora** (CA, *Certificate Authority*) como Let's Encrypt.

Tu sistema operativo, tu navegador y el JDK traen una lista de autoridades en las que confían. Al conectarse, el cliente revisa que el certificado del servidor:

- esté firmado por una de esas autoridades,
- no haya vencido,
- sea para el nombre al que te estás conectando.

Si algo falla, el cliente **se niega** a continuar. Un certificado **autofirmado** (firmado por sí mismo, sin autoridad) cifra igual de bien, pero nadie confía en él de entrada: sirve para desarrollo, no para un sitio público.

## Crear un certificado con `keytool`

El JDK trae **`keytool`**, que crea llaves y certificados y los guarda en un **almacén de llaves** (*keystore*). El formato estándar es **PKCS12** (archivos `.p12`). En la carpeta raíz del proyecto `web`:

```consola
$ rm -f escuela.p12 escuela.crt confianza.p12
$ keytool -genkeypair -alias escuela -keyalg RSA -keysize 2048 -validity 365 -dname "CN=localhost" -ext "SAN=dns:localhost,ip:127.0.0.1" -storetype PKCS12 -keystore escuela.p12 -storepass cambiame
Generating 2048-bit RSA key pair and self-signed certificate (SHA384withRSA) with a validity of 365 days
	for: CN=localhost
```

Cada opción:

- `-genkeypair`: genera un par de llaves y un certificado autofirmado.
- `-alias escuela`: el nombre de esta entrada dentro del almacén (uno puede guardar varias).
- `-keyalg RSA -keysize 2048`: el tipo y tamaño de las llaves.
- `-validity 365`: vence en un año.
- `-dname "CN=localhost"`: a nombre de quién está.
- `-ext "SAN=dns:localhost,ip:127.0.0.1"`: los **nombres alternativos** (*Subject Alternative Name*) para los que vale el certificado. Los navegadores revisan **este** campo y ya no el `CN`: sin él, Chrome rechaza el certificado aunque confíes en él (`NET::ERR_CERT_COMMON_NAME_INVALID`). Algunas herramientas todavía aceptan el `CN`, pero no cuentes con ello: pon siempre el `SAN`.
- `-storepass cambiame`: la contraseña del almacén. Es un ejemplo: en un servidor real, usa una de verdad y no la escribas en la línea de comandos (si la omites, `keytool` la pregunta).

Para ver qué hay dentro:

```consola
$ keytool -list -keystore escuela.p12 -storepass cambiame
Keystore type: PKCS12
Keystore provider: SUN

Your keystore contains 1 entry

escuela, 10 dic 2026, PrivateKeyEntry,
Certificate fingerprint (SHA-256): 10:0A:00:4D:F0:63:24:41:F5:10:0A:77:91:43:B5:40:B2:BB:DB:9B:B5:18:5D:E8:94:89:21:EE:62:6C:E6:EA
```

> [!error] La llave privada no va a git
>
> `escuela.p12` contiene la **llave privada**: quien la tenga puede hacerse pasar por tu servidor. Agrega `*.p12` a tu `.gitignore` y pasa la contraseña por una variable de entorno, nunca en el código.

## El servidor HTTPS

`HttpsServer` es un `HttpServer` que, además, necesita un **`SSLContext`**: el objeto que sabe hacer TLS con tu certificado.

```java title="app/src/main/java/com/tunombre/escuela/servidor/ServidorHttps.java" en="m7/web"
package com.tunombre.escuela.servidor;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpsConfigurator;
import com.sun.net.httpserver.HttpsExchange;
import com.sun.net.httpserver.HttpsServer;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.concurrent.Executors;
import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;

public class ServidorHttps {
    public static void main(String[] args) throws IOException, GeneralSecurityException {
        String archivo = variable("ESCUELA_CERTIFICADO", "escuela.p12");
        char[] clave = variable("ESCUELA_CERTIFICADO_CLAVE", "cambiame").toCharArray();

        HttpsServer servidor = HttpsServer.create(new InetSocketAddress("localhost", 8443), 0);
        servidor.setHttpsConfigurator(new HttpsConfigurator(contextoSsl(Path.of(archivo), clave)));
        servidor.createContext("/", ServidorHttps::inicio);
        servidor.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        servidor.start();
        System.out.println("Servidor seguro en https://localhost:8443");
    }

    static SSLContext contextoSsl(Path archivo, char[] clave) throws IOException, GeneralSecurityException {
        KeyStore almacen = KeyStore.getInstance("PKCS12");
        try (InputStream entrada = Files.newInputStream(archivo)) {
            almacen.load(entrada, clave);
        }
        KeyManagerFactory llaves = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
        llaves.init(almacen, clave);

        SSLContext contexto = SSLContext.getInstance("TLS");
        contexto.init(llaves.getKeyManagers(), null, null);
        return contexto;
    }

    static void inicio(HttpExchange intercambio) throws IOException {
        String protocolo = ((HttpsExchange) intercambio).getSSLSession().getProtocol();
        Http.responder(intercambio, 200, "text/plain", "Conexión cifrada ✅ con " + protocolo + "\n");
    }

    private static String variable(String nombre, String porDefecto) {
        String valor = System.getenv(nombre);
        return valor == null || valor.isBlank() ? porDefecto : valor;
    }
}
```

`contextoSsl` sigue tres pasos que verás igual en cualquier programa de Java con TLS:

1. **`KeyStore`**: carga el archivo `.p12` con su contraseña.
2. **`KeyManagerFactory`**: prepara las llaves del almacén para usarlas en TLS.
3. **`SSLContext.getInstance("TLS")`** e `init(llaves, null, null)`: el contexto, con tus llaves. Los dos `null` son "quién me da confianza" (no hace falta en el servidor) y la fuente de números aleatorios (la de por defecto).

`HttpsConfigurator` le pasa el contexto al servidor. Lo demás (contextos, manejadores, `Http.responder`) es idéntico a lo que ya conoces. El manejador incluso puede preguntar qué versión de TLS se negoció, a través de `HttpsExchange`.

El archivo y la contraseña se leen de variables de entorno, con valores de desarrollo por defecto. Como el servidor busca `escuela.p12` en la carpeta actual, por eso configuraste `workingDir = rootDir` en el `build.gradle.kts`. Arráncalo:

```consola
$ ./gradlew run -q -Pclase=servidor.ServidorHttps
Servidor seguro en https://localhost:8443
```

(8443 es el puerto que se suele usar para HTTPS en desarrollo, como 8080 para HTTP.)

## Probarlo

```consola
$ curl https://localhost:8443/
curl: (60) SSL certificate problem: self signed certificate
More details here: https://curl.se/docs/sslcerts.html

curl failed to verify the legitimacy of the server and therefore could not
establish a secure connection to it. To learn more about this situation and
how to fix it, please visit the web page mentioned above.
```

`curl` hace bien su trabajo: el certificado es autofirmado y no confía en él. La opción `-k` (`--insecure`) le dice que **no** revise el certificado:

```consola
$ curl -k https://localhost:8443/
Conexión cifrada ✅ con TLSv1.3
$ curl http://localhost:8443/
curl: (1) Received HTTP/0.9 when not allowed
```

Con `-k` funciona y la conexión va cifrada con TLS 1.3, pero sin la garantía de autenticidad: úsalo solo para una prueba rápida. Y hablarle HTTP simple a un puerto HTTPS no funciona: el servidor espera el saludo de TLS y lo que recibe no tiene sentido para ninguno de los dos.

En el **navegador**, `https://localhost:8443/` muestra una advertencia ("Tu conexión no es privada"). En desarrollo puedes continuar desde las opciones avanzadas de esa misma pantalla; un usuario real nunca debería ver ese aviso.

### Confiar en tu certificado

Lo correcto es decirle al cliente que confíe en **ese** certificado. Exporta la parte pública (sin la llave privada) a un archivo `.crt`:

```consola
$ keytool -exportcert -rfc -alias escuela -keystore escuela.p12 -storepass cambiame -file escuela.crt
Certificate stored in file <escuela.crt>
$ head -2 escuela.crt
-----BEGIN CERTIFICATE-----
MIIC6DCCAdCgAwIBAgIJANMawZ6IO3U8MA0GCSqGSIb3DQEBDAUAMBQxEjAQBgNV
```

Y pásaselo a `curl` como autoridad de confianza:

```consola
$ curl --cacert escuela.crt https://localhost:8443/
Conexión cifrada ✅ con TLSv1.3
$ curl -v --cacert escuela.crt https://localhost:8443/ 2>&1 | grep -E "SSL connection|subject:|issuer:|expire date"
* SSL connection using TLSv1.3 / AEAD-AES256-GCM-SHA384 / [blank] / UNDEF
*  subject: CN=localhost
*  expire date: Dec 10 18:17:08 2027 GMT
*  issuer: CN=localhost
```

Ahora sí verifica todo. Con `-v` ves la versión de TLS, el cifrado, a nombre de quién está el certificado (`subject`), quién lo firmó (`issuer`: él mismo, porque es autofirmado) y cuándo vence.

## Un cliente de Java que confía

El `HttpClient` de Java tampoco confía en un certificado autofirmado. Para que lo haga, se crea un **almacén de confianza** (*truststore*) con el certificado público:

```consola
$ keytool -importcert -alias escuela -file escuela.crt -keystore confianza.p12 -storetype PKCS12 -storepass cambiame -noprompt
Certificate was added to keystore
```

Y se le da al cliente un `SSLContext` que confía en ese almacén:

```java title="app/src/main/java/com/tunombre/escuela/cliente/ClienteHttps.java" en="m7/web"
package com.tunombre.escuela.cliente;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLHandshakeException;
import javax.net.ssl.TrustManagerFactory;

public class ClienteHttps {
    public static void main(String[] args) throws IOException, InterruptedException, GeneralSecurityException {
        HttpRequest peticion = HttpRequest.newBuilder(URI.create("https://localhost:8443/")).build();

        HttpClient normal = HttpClient.newHttpClient();
        try {
            normal.send(peticion, HttpResponse.BodyHandlers.ofString());
        } catch (SSLHandshakeException e) {
            System.out.println("Sin confiar en el certificado: " + e.getMessage().lines().findFirst().orElse(""));
        }

        HttpClient confiado = HttpClient.newBuilder()
                .sslContext(confiarEn(Path.of("confianza.p12"), "cambiame".toCharArray()))
                .build();
        System.out.print("Confiando en él: " + confiado.send(peticion, HttpResponse.BodyHandlers.ofString()).body());
    }

    /** Un contexto SSL que confía en los certificados del almacén indicado (y solo en ellos). */
    static SSLContext confiarEn(Path archivo, char[] clave) throws IOException, GeneralSecurityException {
        KeyStore almacen = KeyStore.getInstance("PKCS12");
        try (InputStream entrada = Files.newInputStream(archivo)) {
            almacen.load(entrada, clave);
        }
        TrustManagerFactory confianza = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        confianza.init(almacen);

        SSLContext contexto = SSLContext.getInstance("TLS");
        contexto.init(null, confianza.getTrustManagers(), null);
        return contexto;
    }
}
```

Con el servidor corriendo:

```consola
$ ./gradlew run -q -Pclase=cliente.ClienteHttps
Sin confiar en el certificado: (certificate_unknown) PKIX path building failed: sun.security.provider.certpath.SunCertPathBuilderException: unable to find valid certification path to requested target
Confiando en él: Conexión cifrada ✅ con TLSv1.3
```

- El cliente normal falla con el famoso **`PKIX path building failed`**: Java no encontró una cadena de firmas que llegue a una autoridad de confianza. Lo verás cada vez que un servidor tenga un certificado autofirmado o mal instalado.
- `confiarEn` es el espejo de `contextoSsl` del servidor: un `KeyStore` con el certificado, una **`TrustManagerFactory`** (en lugar de `KeyManagerFactory`) y un `SSLContext` inicializado con los administradores de **confianza**.
- `HttpClient.newBuilder().sslContext(…)` usa ese contexto. **Solo** confía en tu certificado: ya no podría conectarse a JSONPlaceholder, cuyo certificado firma otra autoridad.

> [!aviso] Nunca desactives la verificación
>
> En internet abundan recetas para "arreglar" el error PKIX con un `TrustManager` que acepta **cualquier** certificado. Eso deja tu programa abierto a que cualquiera se haga pasar por el servidor: es como cerrar la puerta y dejar la llave pegada. Si el certificado no es de confianza, agrega **ese** certificado a un almacén de confianza, como aquí.

## En producción

En un servidor real no usarás un certificado autofirmado:

- **Let's Encrypt** da certificados gratuitos y reconocidos por todos los navegadores. Duran 90 días y se renuevan solos con una herramienta como `certbot`. Los entrega en archivos **PEM** (`fullchain.pem` y `privkey.pem`).
- Lo más común es que tu programa de Java **no** maneje HTTPS directamente: delante va un **proxy inverso** (*reverse proxy*) como **Caddy** o **nginx**, o el balanceador de carga de la nube. El proxy atiende HTTPS en el puerto 443, con el certificado, y reenvía las peticiones a tu aplicación por HTTP simple en `localhost:8080`, dentro de la misma máquina o red privada. Caddy incluso obtiene y renueva el certificado de Let's Encrypt él solo.
- Cuando la aplicación sí maneja HTTPS (por ejemplo, en una red interna), Spring Boot lo configura con unas líneas en `application.properties`, leyendo un `.p12` o directamente los archivos PEM. Lo harás en el módulo de Spring.
- Las peticiones por HTTP se **redirigen** a HTTPS (`301` a la misma URL con `https://`), y se envía el encabezado `Strict-Transport-Security`, que le dice al navegador que use siempre HTTPS con ese sitio.

> [!consejo] Certificados de confianza en tu computadora
>
> Para desarrollar sin advertencias en el navegador existe **mkcert**: crea una autoridad local, la instala en tu sistema y emite certificados para `localhost` en los que tu navegador sí confía. Solo en tu máquina, nunca en un servidor.

> [!resumen] En resumen
>
> HTTPS es HTTP sobre TLS: cifra, detecta cambios y prueba la identidad del servidor con un certificado firmado por una autoridad. `keytool -genkeypair` crea un almacén `.p12` con llave y certificado autofirmado (con `SAN` para `localhost`). `HttpsServer` necesita un `SSLContext` hecho con `KeyStore` y `KeyManagerFactory`. Para que un cliente confíe en un certificado propio, se exporta (`-exportcert`) y se usa con `curl --cacert` o en un almacén de confianza con `TrustManagerFactory`. En producción: Let's Encrypt, normalmente detrás de un proxy inverso.

> [!ejercicio] Practica
>
> 1. Sirve la `ApiAlumnos` por HTTPS: cambia `HttpServer` por `HttpsServer` y usa `contextoSsl` de `ServidorHttps`. Pruébala con `curl --cacert`.
> 2. Haz que `ClienteEscuela` use `https://localhost:8443/api` con un `HttpClient` que confíe en `confianza.p12` (agrega a `ClienteJson` un constructor que reciba el `SSLContext`).
> 3. Levanta, junto al servidor HTTPS, un `HttpServer` en el puerto 8080 que responda a todo con `301` y `Location: https://localhost:8443` más la misma ruta. Pruébalo con `curl -i` y con `curl -L --cacert escuela.crt`.
> 4. Genera un certificado sin la opción `-ext SAN=…` y úsalo en el servidor. Pruébalo con `curl --cacert`, con `ClienteHttps` (tras crear de nuevo `confianza.p12`) y en Chrome. ¿Quién lo acepta y quién no?

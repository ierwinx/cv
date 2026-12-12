---
titulo: "Avisos en el navegador con Web Push"
resumen: "Notificaciones que llegan aunque la escuela esté cerrada, con el estándar Web Push y solo el JDK: claves VAPID, el cifrado del RFC 8291 (ECDH, HKDF, AES-GCM) probado contra el ejemplo del propio RFC, un service worker, la lista de servicios permitidos contra SSRF y el aviso de «boletas listas»."
minutos: 50
orden: 5
---

La tabla en vivo de las boletas funciona mientras la página está abierta. Pero quien pidió las boletas no va a quedarse mirando la pantalla: lo útil es que le **llegue un aviso** al terminar, aunque haya cerrado la pestaña. Eso es **Web Push**, un estándar que Chrome, Edge, Firefox y Safari implementan igual, y que se puede programar del lado del servidor **solo con el JDK**.

## Cómo funciona

Hay tres participantes, y el del medio no es tuyo:

```texto
  Servidor de la escuela                 Servicio de push del navegador            Navegador
  (claves VAPID)                         (Google, Mozilla, Apple, Microsoft)       (service worker)
        │                                                                                │
        │  ◀────── 3. endpoint + claves de la suscripción ───────────────────────────────┤ 1. permiso
        │                                                                                │ 2. subscribe()
        ├── 4. POST cifrado y firmado ──▶ endpoint ──── 5. lo entrega cuando puede ─────▶│ 6. lo descifra y
        │                                                                                │    muestra el aviso
```

1. La persona da clic en «Activar avisos» y el navegador le pide **permiso**.
2. El navegador registra un **service worker** (un script que corre aparte de las páginas, aun con todas cerradas) y pide a **su** servicio de push una suscripción, con la clave pública del servidor (`applicationServerKey`).
3. El servicio de push le da un **endpoint**, una URL secreta de ese navegador, y el navegador crea dos claves: `p256dh` (pública) y `auth` (un secreto de 16 bytes). La página se lo manda todo al servidor, que lo guarda.
4. Para avisar, el servidor **cifra** el mensaje con las claves del navegador, **firma** la petición con su clave VAPID y hace un `POST` al endpoint.
5. El servicio de push guarda el mensaje hasta que el dispositivo se conecte y se lo entrega. **No puede leerlo**: va cifrado para ese navegador.
6. El navegador lo descifra y despierta al service worker, que muestra la notificación.

Son cuatro estándares: la *Push API* del W3C (lo del navegador), el RFC 8030 (el `POST` al servicio), el RFC 8291 (el cifrado) y el RFC 8292 (VAPID, la firma). Existen bibliotecas que lo hacen; aquí se escribe con el JDK porque son unas 150 líneas y cada una enseña algo: `KeyPairGenerator`, `KeyAgreement`, `Mac`, `Cipher`, `Signature` y `HttpClient`.

## Las claves VAPID

El servidor necesita un par de claves de curva elíptica P-256. La **pública** va en la página (el navegador la usa al suscribirse); la **privada** firma cada envío y **nunca** sale del servidor. Si alguien la obtiene, puede mandar avisos a todos tus suscriptores como si fuera la escuela.

`ClavesVapid` tiene un `main` que se ejecuta como un archivo suelto, sin compilar el proyecto:

```java title="src/main/java/com/tunombre/escuela/avisos/ClavesVapid.java" en="escuela@l33" fragmento
public static void main(String[] args) throws IOException, GeneralSecurityException {
    Path archivo = Path.of(args.length > 0 ? args[0] : "vapid.properties");
    if (Files.exists(archivo)) {
        // Cambiar las claves invalida todas las suscripciones de los navegadores: no se sobrescriben por accidente
        System.err.println(archivo + " ya existe: no se sobrescribe");
        System.exit(1);
    }
    KeyPair par = nuevoPar();
    Files.writeString(archivo, "# Claves VAPID de Web Push. NO lo subas a git (está en .gitignore)\n"
            + "escuela.push.publica=" + publica((ECPublicKey) par.getPublic()) + "\n"
            + "escuela.push.privada=" + privada((ECPrivateKey) par.getPrivate()) + "\n");
    // Que solo tu usuario lo pueda leer (rw-------), como una llave SSH
    Files.setPosixFilePermissions(archivo, PosixFilePermissions.fromString("rw-------"));
    System.out.println("Claves guardadas en " + archivo + ". La pública (esta sí se comparte):");
    System.out.println(publica((ECPublicKey) par.getPublic()));
}
```

```consola
$ java src/main/java/com/tunombre/escuela/avisos/ClavesVapid.java
Claves guardadas en vapid.properties. La pública (esta sí se comparte):
BNF82c7kHUROlJXUUJWr1Q5w1RCdh6qwUUIPagzHS134lYPFxG1HhB7JSwfr9fcviZnEV-japZW2yzXxHTvYaIQ
$ stat -f '%Sp %N' vapid.properties
-rw------- vapid.properties
$ git check-ignore -v vapid.properties
.gitignore:51:vapid.properties	vapid.properties
$ java src/main/java/com/tunombre/escuela/avisos/ClavesVapid.java 2>&1; echo "código de salida: $?"
vapid.properties ya existe: no se sobrescribe
código de salida: 1
```

`vapid.properties` está en `.gitignore` y solo tu usuario puede leerlo. No se sobrescribe porque cambiar las claves **invalida todas las suscripciones**: los navegadores se suscribieron con la clave pública vieja y el servicio de push rechaza lo que se firme con otra.

La aplicación lo lee con `spring.config.import`, y `optional:` hace que arranque igual si no existe (sin avisos):

```properties title="src/main/resources/application.properties" en="escuela@l33" fragmento
# Web Push. Las claves VAPID NO van aquí: se crean con
#   java src/main/java/com/tunombre/escuela/avisos/ClavesVapid.java
# en vapid.properties (fuera de git), o llegan como ESCUELA_PUSH_PUBLICA y ESCUELA_PUSH_PRIVADA en producción
spring.config.import=optional:file:./vapid.properties
escuela.push.contacto=mailto:direccion@escuela.local
# Los servicios de push de los navegadores: Chrome y Edge (Google), Firefox (Mozilla), Safari (Apple) y Windows
escuela.push.servicios=https://fcm.googleapis.com,https://updates.push.services.mozilla.com,https://web.push.apple.com,https://.notify.windows.com
```

```java title="src/main/java/com/tunombre/escuela/avisos/PushPropiedades.java" en="escuela@l33" fragmento
/**
 * Las propiedades escuela.push.*. Las claves salen de vapid.properties (fuera de git) o de variables de entorno; si
 * faltan, la aplicación funciona igual, sin avisos.
 *
 * @param servicios a qué servicios de push se les puede mandar: el navegador dice a qué dirección, y sin esta lista
 *                  cualquiera podría hacer que el servidor envíe peticiones a donde quiera (SSRF)
 */
@ConfigurationProperties("escuela.push")
public record PushPropiedades(String publica, String privada, String contacto, List<String> servicios) {

    public boolean configurado() {
        return publica != null && !publica.isBlank() && privada != null && !privada.isBlank();
    }

    /** «https://fcm.googleapis.com» permite ese origen exacto; «https://.notify.windows.com», cualquier subdominio. */
    public boolean permitido(URI endpoint) {
        if (endpoint.getScheme() == null || endpoint.getHost() == null || endpoint.getUserInfo() != null) {
            return false;
        }
        // Se compara el esquema y el host (no el puerto)
        String servidor = endpoint.getHost();
        for (String permitido : servicios == null ? List.<String>of() : servicios) {
            int inicio = permitido.indexOf("://") + 3;
            if (!permitido.substring(0, inicio).equals(endpoint.getScheme() + "://")) {
                continue;
            }
            String esperado = permitido.substring(inicio);
            if (esperado.startsWith(".") ? servidor.endsWith(esperado) : servidor.equals(esperado)) {
                return true;
            }
        }
        return false;
    }
}
```

> [!aviso] La clave privada no va en el código ni en git
> En producción, las claves llegan como variables de entorno: `ESCUELA_PUSH_PUBLICA` y `ESCUELA_PUSH_PRIVADA` (Spring convierte `escuela.push.privada` a ese nombre). Ni las pruebas tienen una clave escrita: `AvisosTest` crea un par nuevo en cada corrida con `@DynamicPropertySource`. Una clave privada en un repositorio, aunque sea «de pruebas», termina copiada donde no debe.

## Cifrar el mensaje (RFC 8291)

Solo el navegador que se suscribió debe poder leer el aviso. El cifrado combina tres piezas: un acuerdo de claves (ECDH), una función que deriva claves (HKDF) y un cifrado autenticado (AES-128-GCM):

```java title="src/main/java/com/tunombre/escuela/avisos/CifradoWebPush.java" en="escuela@l33" fragmento
/** Con el par y el salt dados: así lo prueba el ejemplo del RFC, que da los dos. */
static byte[] cifrar(byte[] mensaje, ECPublicKey navegador, byte[] secretoAuth, KeyPair delServidor, byte[] salt)
        throws GeneralSecurityException {
    if (mensaje.length > MAXIMO) {
        throw new IllegalArgumentException("Un mensaje Web Push no puede pasar de " + MAXIMO + " bytes");
    }
    byte[] publicaNavegador = ClavesVapid.sinComprimir(navegador);
    byte[] publicaServidor = ClavesVapid.sinComprimir((ECPublicKey) delServidor.getPublic());

    // 1. Un secreto que solo conocen el servidor y el navegador (Diffie-Hellman con curvas elípticas)
    KeyAgreement acuerdo = KeyAgreement.getInstance("ECDH");
    acuerdo.init(delServidor.getPrivate());
    acuerdo.doPhase(navegador, true);
    byte[] secretoEcdh = acuerdo.generateSecret();

    // 2. Se mezcla con el secreto de autenticación de la suscripción (HKDF): sin él, no sirve de nada
    byte[] info = unir("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), publicaNavegador, publicaServidor);
    byte[] ikm = hkdf(secretoAuth, secretoEcdh, info, 32);

    // 3. De ahí, con el salt, la clave de AES-128 y el nonce de este mensaje
    byte[] clave = hkdf(salt, ikm, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
    byte[] nonce = hkdf(salt, ikm, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);

    // 4. El mensaje, con 0x02 al final («último registro, sin relleno»), cifrado con AES-128-GCM
    Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
    aes.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(clave, "AES"), new GCMParameterSpec(128, nonce));
    byte[] cifrado = aes.doFinal(unir(mensaje, new byte[] {2}));

    // 5. Cabecera: salt (16) + tamaño de registro (4) + largo de la clave (1) + clave pública del servidor (65)
    ByteBuffer cabecera = ByteBuffer.allocate(16 + 4 + 1 + 65)
            .put(salt).putInt(TAMANO_REGISTRO).put((byte) 65).put(publicaServidor);
    return unir(cabecera.array(), cifrado);
}
```

1. **ECDH**: con la clave privada del servidor y la pública del navegador sale un secreto; el navegador obtiene **el mismo** con su privada y la pública del servidor. Nadie más puede calcularlo.
2. **HKDF** mezcla ese secreto con `auth`, el secreto de la suscripción. Las cadenas como `"WebPush: info\0"` las fija el RFC: con cualquier otra, el navegador no podría descifrar.
3. Del resultado y de un **salt** al azar salen la clave de AES y el *nonce*.
4. AES-GCM cifra y además **autentica**: si alguien cambia un solo byte en el camino, el navegador lo rechaza.
5. La cabecera lleva lo que el navegador necesita para repetir el cálculo: el salt y la clave pública del servidor.

El par de claves del paso 1 **no** es el VAPID: es nuevo para cada mensaje, igual que el salt. Por eso dos avisos idénticos salen distintos, y quien vea el tráfico no sabe si dicen lo mismo.

Con criptografía, «parece que funciona» no basta: un error en un byte da un mensaje que nadie puede abrir, sin ninguna pista. El RFC trae un ejemplo completo (claves, salt y resultado), y la prueba lo reproduce **byte por byte**:

```java title="src/test/java/com/tunombre/escuela/avisos/CifradoWebPushTest.java" en="escuela@l33" fragmento
void daExactamenteElResultadoDelRfc() throws GeneralSecurityException {
    KeyPair servidor = new KeyPair(ClavesVapid.leerPublica(SERVIDOR_PUBLICA), ClavesVapid.leerPrivada(SERVIDOR_PRIVADA));

    byte[] cifrado = CifradoWebPush.cifrar(MENSAJE.getBytes(StandardCharsets.US_ASCII),
            ClavesVapid.leerPublica(NAVEGADOR_PUBLICA), D64.decode(SECRETO_AUTH), servidor, D64.decode(SALT));

    // 144 bytes: 86 de cabecera y 58 de texto cifrado. El ejemplo del RFC dice Content-Length: 145, pero su propio
    // contenido mide 144
    assertThat(cifrado).hasSize(144).isEqualTo(D64.decode(RESULTADO));
}
```

> [!nota] Revisar que la clave esté en la curva
> `KeyFactory` acepta cualquier par de números como punto de la curva, sin revisar que lo sea. Un punto fuera de la curva es la base de los ataques de «curva inválida», que van adivinando una clave privada con las respuestas del servidor. Por eso `ClavesVapid.leerPublica` comprueba la ecuación de la curva (y² = x³ + ax + b) antes de aceptar la clave de un navegador. La prueba `unaClaveQueNoEsDeLaCurvaSeRechaza` falló hasta que se agregó esa revisión.

## Firmar con VAPID (RFC 8292)

El servicio de push solo acepta mensajes del servidor cuya clave pública usó el navegador al suscribirse. El servidor lo demuestra con un JWT firmado:

```java title="src/main/java/com/tunombre/escuela/avisos/FirmaVapid.java" en="escuela@l33" fragmento
/** El valor de la cabecera Authorization para mandar a ese endpoint. */
public String cabecera(URI endpoint, Instant ahora) throws GeneralSecurityException {
    Map<String, Object> datos = new LinkedHashMap<>();
    // aud: el origen del servicio de push (https://fcm.googleapis.com), no la URL completa
    datos.put("aud", endpoint.getScheme() + "://" + endpoint.getAuthority());
    // exp: hasta 24 horas; menos es mejor, por si alguien lo copia
    datos.put("exp", ahora.plus(Duration.ofHours(12)).getEpochSecond());
    // sub: cómo contactar al dueño del servidor si sus mensajes dan problemas
    datos.put("sub", contacto);
    String sinFirma = B64.encodeToString("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8))
            + "." + B64.encodeToString(json.writeValueAsBytes(datos));
    // «inP1363Format»: la firma como r y s pegados (64 bytes), que es lo que pide JWT; la normal viene en DER
    Signature firma = Signature.getInstance("SHA256withECDSAinP1363Format");
    firma.initSign(privada);
    firma.update(sinFirma.getBytes(StandardCharsets.US_ASCII));
    return "vapid t=" + sinFirma + "." + B64.encodeToString(firma.sign()) + ", k=" + publica;
}
```

Es el mismo JWT del módulo de la API, con otra firma: ES256 (ECDSA con P-256 y SHA-256) en lugar de HMAC. `SHA256withECDSAinP1363Format` es el nombre del JDK para la firma como la pide JWT: los números `r` y `s` pegados, 64 bytes. Con `SHA256withECDSA` a secas sale en formato DER, y el servicio de push la rechaza.

## Enviar

```java title="src/main/java/com/tunombre/escuela/avisos/EnvioWebPush.java" en="escuela@l33" fragmento
public Resultado enviar(String endpoint, String p256dh, String auth, byte[] mensaje)
        throws GeneralSecurityException, IOException, InterruptedException {
    if (firma == null) {
        throw new IllegalStateException("Faltan las claves VAPID (escuela.push.publica y escuela.push.privada)");
    }
    URI destino = URI.create(endpoint);
    byte[] cifrado = CifradoWebPush.cifrar(mensaje, ClavesVapid.leerPublica(p256dh), Base64.getUrlDecoder().decode(auth));
    HttpRequest peticion = HttpRequest.newBuilder(destino)
            .timeout(Duration.ofSeconds(10))
            // Cuánto tiempo guarda el servicio el mensaje si el dispositivo está apagado: un día
            .header("TTL", "86400")
            .header("Urgency", "normal")
            .header("Content-Encoding", "aes128gcm")
            .header("Content-Type", "application/octet-stream")
            .header("Authorization", firma.cabecera(destino, Instant.now(reloj)))
            .POST(HttpRequest.BodyPublishers.ofByteArray(cifrado))
            .build();
    int codigo = http.send(peticion, HttpResponse.BodyHandlers.discarding()).statusCode();
    return switch (codigo) {
        case 200, 201, 202 -> Resultado.ACEPTADO;
        case 404, 410 -> Resultado.VENCIDA;
        default -> Resultado.RECHAZADO;
    };
}
```

- `TTL`: cuántos segundos guarda el servicio el mensaje si el dispositivo está apagado. Un aviso de boletas sigue siendo útil al día siguiente; uno de «la clase empieza en 5 minutos», no.
- `Urgency`: `normal`; con `high`, un teléfono en ahorro de batería se despierta para entregarlo.
- La respuesta `404` o `410` significa que esa suscripción **ya no existe**: la persona quitó el permiso, borró los datos del navegador o desinstaló la aplicación. Hay que borrarla, o se acumulan para siempre.

`AvisoServicio` manda a todos los navegadores de una lista de personas, y un fallo en uno no detiene a los demás:

```java title="src/main/java/com/tunombre/escuela/avisos/AvisoServicio.java" en="escuela@l33" fragmento
@Transactional(propagation = Propagation.REQUIRES_NEW)
public int enviar(Collection<String> correos, Aviso aviso) {
    if (!envio.configurado() || correos.isEmpty()) {
        return 0;
    }
    byte[] mensaje = json.writeValueAsBytes(aviso);
    int aceptados = 0;
    for (SuscripcionPush suscripcion : suscripciones.findByUsuarioCorreoIn(correos)) {
        try {
            switch (envio.enviar(suscripcion.getEndpoint(), suscripcion.getP256dh(), suscripcion.getAuth(), mensaje)) {
                case ACEPTADO -> aceptados++;
                case VENCIDA -> {
                    log.info("Suscripción vencida, se borra: {}", suscripcion.getId());
                    suscripciones.delete(suscripcion);
                }
                case RECHAZADO -> log.warn("El servicio de push rechazó el aviso para la suscripción {}", suscripcion.getId());
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return aceptados;
        } catch (Exception e) {
            log.warn("No se pudo mandar el aviso a la suscripción {}: {}", suscripcion.getId(), e.toString());
        }
    }
    return aceptados;
}
```

## La suscripción viene del navegador: no te fíes

El endpoint lo manda el navegador, es decir, **cualquier persona con sesión**. Sin revisarlo, alguien podría registrar `http://169.254.169.254/…` (la dirección de los metadatos en muchas nubes) o la de un servicio interno, y el servidor de la escuela le haría peticiones con cada aviso. Ese ataque se llama **SSRF** (*server-side request forgery*). La defensa es una lista de servicios permitidos, que son pocos y conocidos:

```java title="src/main/java/com/tunombre/escuela/avisos/AvisoServicio.java" en="escuela@l33" fragmento
/** Guarda (o renueva) la suscripción de un navegador, después de revisar todo lo que mandó. */
@Transactional
public void suscribir(String correo, String endpoint, String p256dh, String auth) {
    if (!propiedades.permitido(URI.create(endpoint))) {
        throw new SuscripcionInvalidaException("Ese servicio de push no está permitido");
    }
    try {
        ClavesVapid.leerPublica(p256dh);
        if (Base64.getUrlDecoder().decode(auth).length != 16) {
            throw new SuscripcionInvalidaException("El secreto de autenticación debe medir 16 bytes");
        }
    } catch (GeneralSecurityException | IllegalArgumentException e) {
        throw new SuscripcionInvalidaException("Claves de la suscripción inválidas");
    }
    Usuario usuario = usuarios.findByCorreo(correo).orElseThrow(() -> new NoEncontradoException("No existe " + correo));
    Instant ahora = Instant.now(reloj);
    suscripciones.findByEndpoint(endpoint).ifPresentOrElse(
            existente -> existente.renovar(usuario, p256dh, auth, ahora),
            () -> suscripciones.save(new SuscripcionPush(usuario, endpoint, p256dh, auth, ahora)));
}
```

`permitido` (en `PushPropiedades`) compara el esquema y el host completos, no un prefijo: `https://fcm.googleapis.com.atacante.com` no pasa. El controlador recibe exactamente el JSON de `PushSubscription.toJSON()`, y solo deja borrar las suscripciones propias:

```java title="src/main/java/com/tunombre/escuela/avisos/AvisosControlador.java" en="escuela@l33" fragmento
@PostMapping("/suscripciones")
public ResponseEntity<Void> suscribir(@Valid @RequestBody Suscripcion suscripcion, Principal quien) {
    avisos.suscribir(quien.getName(), suscripcion.endpoint(), suscripcion.keys().p256dh(), suscripcion.keys().auth());
    return ResponseEntity.noContent().build();
}

/** Solo las propias: el endpoint de otra persona no se puede borrar aunque se conozca. */
@DeleteMapping("/suscripciones")
public ResponseEntity<Void> quitar(@Valid @RequestBody SinSuscripcion suscripcion, Principal quien) {
    return avisos.quitar(quien.getName(), suscripcion.endpoint())
            ? ResponseEntity.noContent().build()
            : ResponseEntity.notFound().build();
}
```

## El navegador

La página pone en atributos la clave pública y el token CSRF (las peticiones son `fetch` con JSON, no formularios):

```html title="src/main/resources/templates/avisos/pagina.html" en="escuela@l33" fragmento
<section id="avisos" th:data-clave-publica="${clavePublica}"
         th:data-csrf-cabecera="${_csrf.headerName}" th:data-csrf-token="${_csrf.token}">
    <p id="avisos-estado" role="status">Revisando este navegador…</p>
    <button type="button" id="avisos-activar" hidden>Activar avisos en este dispositivo</button>
    <button type="button" id="avisos-desactivar" class="secundario" hidden>Quitar los avisos de este dispositivo</button>
</section>
```

```javascript title="src/main/resources/static/js/avisos.js" en="escuela@l33" fragmento
activar.addEventListener('click', async () => {
    activar.disabled = true;
    try {
        // 1. El permiso: solo se puede pedir después de un clic de la persona
        if (await Notification.requestPermission() !== 'granted') {
            mostrar('Sin tu permiso no se pueden mostrar avisos.', false);
            return;
        }
        // 2. El service worker, que recibe los avisos aunque la página esté cerrada
        const registro = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        // 3. La suscripción: el navegador pide a su servicio de push una dirección para este sitio
        const suscripcion = await registro.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: bytes(raiz.dataset.clavePublica)
        });
        // 4. Se la da al servidor de la escuela, que la guarda
        const respuesta = await fetch('/avisos/suscripciones', {
            method: 'POST', headers: cabeceras, body: JSON.stringify(suscripcion)
        });
        if (!respuesta.ok) {
            await suscripcion.unsubscribe();
            throw new Error(await respuesta.text());
        }
        location.reload();
    } catch (error) {
        mostrar('No se pudieron activar los avisos: ' + error.message, false);
    } finally {
        activar.disabled = false;
    }
});
```

- El permiso **solo se puede pedir después de un clic**: los navegadores ignoran (o bloquean para siempre) un `requestPermission()` al cargar la página.
- `userVisibleOnly: true` es la promesa de que cada mensaje mostrará una notificación. Chrome no acepta otra cosa: impide que un sitio despierte al teléfono en secreto.
- `applicationServerKey` quiere bytes, y la clave viene en base64url: `bytes()` la convierte.

El service worker vive en la raíz, `/sw.js`, porque solo controla las rutas que están debajo de él:

```javascript title="src/main/resources/static/sw.js" en="escuela@l33"
// El service worker de la escuela: el navegador lo ejecuta aparte de las páginas, aun con todas cerradas.
// Vive en la raíz (/sw.js) para que su alcance sea todo el sitio. Solo hace dos cosas: mostrar los avisos que llegan
// y abrir la página del aviso cuando se le da clic.

self.addEventListener('push', evento => {
    // El navegador ya descifró el mensaje: aquí llega el JSON de Aviso (titulo, cuerpo, url)
    const aviso = evento.data ? evento.data.json() : { titulo: 'Escuela', cuerpo: '', url: '/' };
    // waitUntil: el navegador no apaga el service worker hasta que la notificación se muestre
    evento.waitUntil(self.registration.showNotification(aviso.titulo, {
        body: aviso.cuerpo,
        data: { url: aviso.url },
        lang: 'es'
    }));
});

self.addEventListener('notificationclick', evento => {
    evento.notification.close();
    const url = new URL(evento.notification.data.url || '/', self.location.origin);
    // Solo direcciones de la propia escuela, aunque el aviso dijera otra cosa
    if (url.origin !== self.location.origin) {
        return;
    }
    evento.waitUntil(clients.openWindow(url.href));
});
```

`/sw.js` es público en `SeguridadConfig`. El navegador vuelve a pedirlo de vez en cuando para ver si cambió, y un service worker no acepta redirecciones. Si la sesión venció y Spring Security contestara con una redirección a `/login`, la actualización fallaría.

> [!error] Los dos botones se veían a la vez
> La primera versión de la página mostraba «Activar» y «Quitar» juntos, aunque uno tenía `hidden`. La causa: `button { display: inline-block }` en la hoja de estilos le gana al atributo `hidden`, que para el navegador es solo un `display: none` de baja prioridad. Se arregló con una regla general: `[hidden] { display: none !important; }`.

## Avisar cuando las boletas están listas

```java title="src/main/java/com/tunombre/escuela/avisos/AvisosDeBoletas.java" en="escuela@l33" fragmento
/** Después del commit: nunca se avisa de algo que luego se deshizo. Corre en el hilo del consumidor de la cola. */
@TransactionalEventListener
public void alCambiar(PublicacionCambio cambio) {
    Publicacion p = cambio.publicacion();
    if (p.getEstado() != EstadoPublicacion.LISTA) {
        return;
    }
    String texto = "Las boletas de " + p.getNombreGrupo() + " del periodo " + p.getPeriodo() + " ya están listas.";
    // Cada quien con el enlace a lo que puede ver: la dirección a las publicaciones, las docentes a su grupo
    avisos.enviar(List.of(p.getSolicitadaPor()), new Aviso("Boletas listas", texto, "/publicaciones"));
    List<String> docentes = asignaciones.correosDeDocentes(p.getGrado(), p.getGrupo()).stream()
            .filter(correo -> !correo.equals(p.getSolicitadaPor()))
            .toList();
    avisos.enviar(docentes, new Aviso("Boletas listas", texto, "/calificaciones/" + p.getGrado() + "/" + p.getGrupo()));
}
```

Corre en el hilo del consumidor de RabbitMQ, después de que la boleta quedó guardada. Si el aviso falla, la boleta ya está lista y nada se deshace.

> [!error] El borrado que no se guardaba
> La primera versión de `AvisoServicio.enviar` tenía `@Transactional` a secas. La prueba de las boletas, con una suscripción vencida, falló: el log decía `Suscripción vencida, se borra: 7` pero la fila seguía ahí. Después del commit, Spring todavía tiene enlazada la transacción que acaba de terminar, y un `@Transactional` normal (`REQUIRED`) **se une a ella**: el `delete` se ejecuta dentro de una transacción que ya no va a confirmarse. No hay ningún error, solo no pasa nada. La solución es la misma que en la bitácora: `Propagation.REQUIRES_NEW`, una transacción propia.

## Pruébalo

Con la sesión de Lucía, se ve la clave pública en la página y lo que el servidor acepta o rechaza. La clave del «navegador» se crea con `openssl`:

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt http://localhost:8080/avisos | grep -o 'data-clave-publica="[^"]*"'
data-clave-publica="BNF82c7kHUROlJXUUJWr1Q5w1RCdh6qwUUIPagzHS134lYPFxG1HhB7JSwfr9fcviZnEV-japZW2yzXxHTvYaIQ"
$ openssl ecparam -name prime256v1 -genkey -noout -out build/navegador.pem; P256DH=$(openssl ec -in build/navegador.pem -pubout -outform DER 2>/dev/null | tail -c 65 | base64 | tr '+/' '-_' | tr -d '='); AUTH=$(openssl rand 16 | base64 | tr '+/' '-_' | tr -d '=')
$ suscribir() { curl -s -b galletas.txt -w " → %{http_code}\n" -H 'Content-Type: application/json' -H "X-CSRF-TOKEN: $(./csrf.sh)" -X "$1" -d "$2" http://localhost:8080/avisos/suscripciones; }
$ suscribir POST "{\"endpoint\":\"http://169.254.169.254/latest/meta-data\",\"keys\":{\"p256dh\":\"$P256DH\",\"auth\":\"$AUTH\"}}"
Ese servicio de push no está permitido → 400
$ suscribir POST "{\"endpoint\":\"https://fcm.googleapis.com/fcm/send/ejemplo\",\"keys\":{\"p256dh\":\"BAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAE\",\"auth\":\"$AUTH\"}}"
Claves de la suscripción inválidas → 400
$ suscribir POST "{\"endpoint\":\"https://fcm.googleapis.com/fcm/send/ejemplo\",\"keys\":{\"p256dh\":\"$P256DH\",\"auth\":\"$AUTH\"}}"
 → 204
$ psql -h localhost -U curso -d escuela -c "select u.correo, s.endpoint, length(s.p256dh) as p256dh, length(s.auth) as auth from suscripciones_push s join usuarios u on u.id = s.usuario_id"
           correo           |                  endpoint                   | p256dh | auth
----------------------------+---------------------------------------------+--------+------
 lucia.mendez@escuela.local | https://fcm.googleapis.com/fcm/send/ejemplo |     87 |   22
(1 fila)
$ suscribir DELETE '{"endpoint":"https://fcm.googleapis.com/fcm/send/ejemplo"}'
 → 204
$ suscribir DELETE '{"endpoint":"https://fcm.googleapis.com/fcm/send/ejemplo"}'
 → 404
$ rm build/navegador.pem
```

- La clave de la página es la que se acaba de crear: `spring.config.import` leyó `vapid.properties`.
- La dirección de metadatos y la clave fuera de la curva se rechazan con `400`, sin guardar nada.
- La suscripción válida queda a nombre de quien hizo la petición. Borrarla da `204`; la segunda vez, `404`.

No se mandó ningún aviso: ese endpoint de FCM es inventado. Para ver uno de verdad, en **Chrome, Edge o Firefox** abre `http://localhost:8080/avisos` (con la aplicación corriendo), da clic en «Activar avisos en este dispositivo», acepta el permiso y luego «Mandarme un aviso de prueba». Con la pestaña cerrada, publica unas boletas desde la cuenta de la dirección: a Lucía le llega «Boletas listas». `localhost` cuenta como sitio seguro; en un servidor de verdad, Web Push exige HTTPS.

> [!nota] Safari en iPhone y iPad
> En iOS y iPadOS, Web Push solo funciona si el sitio se agregó a la pantalla de inicio (como aplicación web), y eso exige un manifiesto web y HTTPS. Aquí no se probó.

## Las pruebas

¿Cómo se prueba de punta a punta sin internet y sin navegador? Con un **servicio de push de mentira**: un `HttpServer` del JDK en `localhost` que guarda lo que recibe, y un «navegador» con su propio par de claves que descifra igual que Chrome. Es el RFC 8291 al revés:

```java title="src/test/java/com/tunombre/escuela/avisos/ServicioPushFalso.java" en="escuela@l33" fragmento
/** Lo que hace el navegador al recibir un mensaje: el RFC 8291 al revés. */
String descifrar(byte[] cuerpo) throws GeneralSecurityException {
    ByteBuffer lector = ByteBuffer.wrap(cuerpo);
    byte[] salt = new byte[16];
    lector.get(salt);
    lector.getInt();
    byte[] publicaServidor = new byte[lector.get()];
    lector.get(publicaServidor);
    byte[] cifrado = new byte[lector.remaining()];
    lector.get(cifrado);

    KeyAgreement acuerdo = KeyAgreement.getInstance("ECDH");
    acuerdo.init(navegador.getPrivate());
    acuerdo.doPhase(ClavesVapid.leerPublica(publicaServidor), true);
    byte[] info = unir("WebPush: info\0".getBytes(StandardCharsets.US_ASCII), ClavesVapid.sinComprimir((ECPublicKey) navegador.getPublic()), publicaServidor);
    byte[] ikm = hkdf(secretoAuth, acuerdo.generateSecret(), info, 32);
    byte[] clave = hkdf(salt, ikm, "Content-Encoding: aes128gcm\0".getBytes(StandardCharsets.US_ASCII), 16);
    byte[] nonce = hkdf(salt, ikm, "Content-Encoding: nonce\0".getBytes(StandardCharsets.US_ASCII), 12);
    Cipher aes = Cipher.getInstance("AES/GCM/NoPadding");
    aes.init(Cipher.DECRYPT_MODE, new SecretKeySpec(clave, "AES"), new GCMParameterSpec(128, nonce));
    byte[] claro = aes.doFinal(cifrado);
    // Sin el delimitador 0x02 del final
    return new String(claro, 0, claro.length - 1, StandardCharsets.UTF_8);
}
```

```java title="src/test/java/com/tunombre/escuela/avisos/AvisosTest.java" en="escuela@l33" fragmento
void suscribirseYRecibirUnAvisoDePrueba() throws Exception {
    assertThat(mvc.post().uri("/avisos/suscripciones").with(csrf())
            .contentType(MediaType.APPLICATION_JSON).content(push.suscripcion("lucia"))).hasStatus(HttpStatus.NO_CONTENT);

    assertThat(mvc.post().uri("/avisos/prueba").with(csrf())).hasStatus(HttpStatus.FOUND)
            .flash().containsEntry("aviso", "Se mandó el aviso a 1 dispositivo.");

    assertThat(push.recibidos).hasSize(1);
    var recibido = push.recibidos.getFirst();
    assertThat(recibido.cabecera("Content-Encoding")).isEqualTo("aes128gcm");
    assertThat(recibido.cabecera("TTL")).isEqualTo("86400");
    // VAPID: firmado con la clave del servidor, para el origen del servicio de push
    assertThat(ServicioPushFalso.firmaValida(recibido.cabecera("Authorization"))).isTrue();
    assertThat(ServicioPushFalso.datosDelJwt(recibido.cabecera("Authorization")))
            .contains("\"aud\":\"" + push.endpoint("").replace("/push/", "") + "\"", "\"sub\":\"mailto:direccion@escuela.local\"");
    // Y el «navegador» lo descifra
    assertThat(push.descifrar(recibido.cuerpo())).isEqualTo(
            "{\"titulo\":\"Aviso de prueba\",\"cuerpo\":\"Si ves esto, los avisos de la escuela funcionan en este dispositivo.\",\"url\":\"/avisos\"}");
}
```

```java title="src/test/java/com/tunombre/escuela/avisos/AvisosTest.java" en="escuela@l33" fragmento
void cuandoLasBoletasQuedanListasSeAvisaALasDocentesDelGrupo() throws Exception {
    // Lucía, la docente de 1° A, tiene los avisos activados en dos navegadores; uno ya no existe
    avisos.suscribir("lucia.mendez@escuela.local", push.endpoint("lucia"), push.p256dh(), push.auth());
    avisos.suscribir("lucia.mendez@escuela.local", push.endpoint("vencida"), push.p256dh(), push.auth());

    publicaciones.publicar(2);
    generador.generar(new GenerarBoletas(1, "A", 2));

    // El aviso corre después del commit de la boleta: aun así, la suscripción vencida se borra de verdad
    assertThat(suscripciones.findAll()).extracting(s -> s.getEndpoint()).containsExactly(push.endpoint("lucia"));
    var recibido = push.recibidos.stream().filter(r -> r.ruta().endsWith("/lucia")).findFirst().orElseThrow();
    assertThat(push.descifrar(recibido.cuerpo())).isEqualTo(
            "{\"titulo\":\"Boletas listas\",\"cuerpo\":\"Las boletas de 1° A del periodo 2 ya están listas.\",\"url\":\"/calificaciones/1/A\"}");
}
```

En el perfil de pruebas, la lista de servicios permitidos incluye `http://localhost`; en el normal, no.

```consola
$ ./gradlew test --tests '*CifradoWebPushTest' --tests '*AvisosTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
AvisosTest > cuandoLasBoletasQuedanListasSeAvisaALasDocentesDelGrupo() PASSED
AvisosTest > unaClaveQueNoEsDeLaCurvaSeRechaza() PASSED
AvisosTest > unaSuscripcionVencidaSeBorra() PASSED
AvisosTest > nadieQuitaLaSuscripcionDeOtraPersona() PASSED
AvisosTest > suscribirseYRecibirUnAvisoDePrueba() PASSED
AvisosTest > soloSeAceptanLosServiciosDePushConocidos() PASSED
CifradoWebPushTest > cadaMensajeSaleDistintoAunqueDigaLoMismo() PASSED
CifradoWebPushTest > unaClaveQueNoEsDeLaCurvaSeRechaza() PASSED
CifradoWebPushTest > daExactamenteElResultadoDelRfc() PASSED
BUILD SUCCESSFUL in 9s
```

> [!resumen] En resumen
>
> Web Push son cuatro estándares: el navegador se suscribe con la clave pública **VAPID** del servidor y recibe un **endpoint** de su servicio de push y dos claves. El servidor **cifra** cada aviso para ese navegador (ECDH + HKDF + AES-128-GCM, RFC 8291), lo **firma** con un JWT ES256 (RFC 8292) y hace un `POST`. Un `404`/`410` significa que la suscripción murió y se borra. La clave privada vive fuera de git; el endpoint viene del usuario, así que se limita a una **lista de servicios** (contra SSRF), y la clave del navegador se revisa contra la curva. El cifrado se prueba contra el ejemplo del RFC, y el resto con un servicio de push de mentira.

> [!ejercicio] Retos
>
> 1. Agrega al aviso un ícono (`icon` en `showNotification`) y una `tag` por grupo, para que dos avisos del mismo grupo se reemplacen en lugar de amontonarse.
> 2. Muestra en la página de avisos la lista de tus dispositivos (fecha de suscripción y servicio: Google, Mozilla, Apple…), con un botón para quitar cada uno.
> 3. Los avisos se mandan uno por uno y esperan cada respuesta. Usa `HttpClient.sendAsync` para mandarlos a la vez. ¿Qué cambia en el manejo de las suscripciones vencidas?
> 4. Haz que `AvisosDeBoletas` no mande nada en el hilo del consumidor: que anote el aviso en el buzón de salida de la lección anterior y que otro consumidor lo envíe. ¿Qué ganas si el servicio de push tarda 10 segundos en contestar?

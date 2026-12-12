---
titulo: "Avisos con Firebase Cloud Messaging"
resumen: "El mismo aviso, ahora por Firebase Cloud Messaging: el SDK de Firebase Admin en el servidor y el SDK web en la página, con el Firebase Installation ID (FID) que reemplaza a los tokens deprecados, temas por grupo, credenciales fuera de git, el rol de IAM que piden los temas y pruebas con un Firebase de mentira."
minutos: 45
orden: 6
---

Web Push ya funciona, ¿para qué otro camino? Porque la escuela no se va a quedar en el navegador. Si mañana hay una aplicación de Android o de iPhone, cada una tiene su propio servicio de push (FCM en Android, APNs de Apple en iOS), con su protocolo y sus credenciales. **Firebase Cloud Messaging** (FCM) los junta: una sola API en el servidor manda a Android, a iOS y a la web. Además trae **temas**: el servidor manda «a todos los de 1° A» sin saber quiénes son ni cuántos.

En el navegador, FCM no inventa nada: por debajo **es Web Push**, el de la lección anterior. El SDK web de Firebase se suscribe con `pushManager` y FCM cifra y entrega igual. Lo que cambia es el servidor: en lugar de cifrar y firmar, se llama a FCM con una cuenta de servicio.

## FCM en 2026: del token al FID

Durante años, cada navegador o teléfono se identificaba en FCM con un **token de registro**. Ya no: en las versiones actuales de los SDK, los métodos de tokens están **deprecados** y el identificador es el **Firebase Installation ID** (FID). Se revisó contra el JAR de `firebase-admin` 9.12.0 y contra los tipos del SDK web 13.5.0:

| Antes (deprecado) | Ahora |
| --- | --- |
| `Message.Builder.setToken`, `MulticastMessage.Builder.addToken` | `setFid`, `addFid` |
| `sendMulticast`, `sendAll` | `sendEach`, `sendEachForMulticast` |
| `subscribeToTopicLegacy` (API de Instance ID) | `subscribeToTopic` (API nueva de FCM) |
| Web: `getToken`, `deleteToken` | `register` + `onRegistered`, `unregister` + `onUnregistered` |

Muchos tutoriales y respuestas en internet siguen usando `getToken`. Funciona hoy, pero va de salida.

## Preparar Firebase

En la consola de Firebase, dentro de tu proyecto (⚙️ → Configuración del proyecto):

1. **General → Tus apps → Agregar app → Web** (`</>`): al registrarla aparece un bloque `firebaseConfig`. Se usan cuatro valores: `apiKey`, `projectId`, `messagingSenderId` y `appId`. **No son secretos**: terminan en la página, a la vista de cualquiera.
2. **Cloud Messaging → Configuración web → Certificados de push web → Generar par de claves**: la clave larga que empieza con `B` es la clave VAPID **pública** de FCM. La privada la guarda Google.
3. **Cuentas de servicio → Generar nueva clave privada**: descarga un JSON con la clave de una cuenta de servicio. **Este sí es secreto**, y muy poderoso: con él se administra todo el proyecto de Firebase (usuarios, bases de datos, mensajes). Va fuera del proyecto, solo legible por tu usuario:

```consola
$ mkdir -p ~/.config/escuela
$ mv ~/Downloads/<tu-proyecto>-firebase-adminsdk-<…>.json ~/.config/escuela/firebase-cuenta.json
$ chmod 600 ~/.config/escuela/firebase-cuenta.json
```

> [!aviso] Si el JSON se filtra, revócalo
> Si el archivo terminó donde no debía (un repositorio, un chat, un correo), no basta con borrarlo de ahí: cualquiera que lo haya copiado puede usarlo. En Google Cloud, **IAM y administración → Cuentas de servicio → (la cuenta) → Claves**, se borra esa clave y deja de servir. Antes, genera la nueva y cámbiala en todo lo que usaba la vieja, para que nada se quede sin acceso. La consola de Firebase solo crea claves; borrarlas se hace en Google Cloud.

Todo va en `firebase.properties`, en la carpeta del proyecto e ignorado por git (aquí con valores de ejemplo):

```properties title="firebase.properties"
escuela.fcm.credenciales=/Users/tu-usuario/.config/escuela/firebase-cuenta.json
escuela.fcm.web.api-key=AIzaSyEjemploNoEsUnaClaveReal000000000
escuela.fcm.web.project-id=escuela-ejemplo
escuela.fcm.web.messaging-sender-id=123456789012
escuela.fcm.web.app-id=1:123456789012:web:0a1b2c3d4e5f60718293a4
escuela.fcm.web.vapid-key=BEjemploDeClavePublicaDeWebPushDeFirebase…
```

```consola
$ git check-ignore -v firebase.properties vapid.properties
.gitignore:54:firebase.properties	firebase.properties
.gitignore:51:vapid.properties	vapid.properties
```

Y `application.properties` importa los dos archivos locales, **excepto en las pruebas**:

```properties title="src/main/resources/application.properties" en="escuela@l34" fragmento
# Las claves locales (vapid.properties y firebase.properties, fuera de git) en todos los perfiles menos en el de
# pruebas: las pruebas crean sus propias claves o usan un Firebase de mentira, y nunca hablan con el proyecto real.
# Es un segundo documento (#---) que solo se activa fuera del perfil test; junto al separador no puede haber comentarios

#---
spring.config.activate.on-profile=!test
spring.config.import=optional:file:./vapid.properties,optional:file:./firebase.properties
```

`#---` parte el archivo en dos documentos, y el segundo solo se activa fuera del perfil `test`. Sin eso, en cuanto existió `firebase.properties`, las pruebas habrían arrancado conectadas al proyecto real de Firebase.

> [!error] Un comentario junto a `#---` rompió todo
> La primera versión tenía el comentario justo debajo de `#---`. Resultado: 133 de 142 pruebas fallaron con `Field error in object 'escuela' on field 'url': rejected value [null]`, aunque `escuela.url` seguía en el archivo. Spring Boot no acepta comentarios inmediatamente antes ni después del separador. Con el comentario arriba de una línea en blanco, todo volvió a pasar.

## El servidor: el SDK de Firebase Admin

```kotlin title="build.gradle.kts" en="escuela@l34" fragmento
// Firebase Cloud Messaging. Sin Firestore ni Storage: aquí solo se usa la mensajería
implementation("com.google.firebase:firebase-admin:9.12.0") {
	exclude(group = "com.google.cloud", module = "google-cloud-firestore")
	exclude(group = "com.google.cloud", module = "google-cloud-storage")
}
```

El SDK arrastra los clientes de Firestore y de Cloud Storage, con gRPC y decenas de JAR. Aquí solo se usa la mensajería, así que se excluyen.

```java title="src/main/java/com/tunombre/escuela/avisos/FirebaseConfig.java" en="escuela@l34"
package com.tunombre.escuela.avisos;

import com.google.auth.oauth2.ServiceAccountCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import com.google.firebase.messaging.FirebaseMessaging;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** Firebase, solo si hay credenciales: sin ellas la aplicación arranca igual y avisa solo por Web Push. */
@Configuration
@ConditionalOnProperty(prefix = "escuela.fcm", name = "credenciales")
public class FirebaseConfig {

    /** destroyMethod: al cerrar la aplicación se libera la app de Firebase (sus hilos y conexiones). */
    @Bean(destroyMethod = "delete")
    FirebaseApp firebaseApp(FcmPropiedades propiedades) throws IOException {
        // ServiceAccountCredentials y no GoogleCredentials: solo acepta una cuenta de servicio, nunca otro tipo de
        // credencial que alguien haya puesto en ese archivo
        try (InputStream json = Files.newInputStream(propiedades.credenciales())) {
            ServiceAccountCredentials cuenta = ServiceAccountCredentials.fromStream(json);
            FirebaseOptions opciones = FirebaseOptions.builder()
                    .setCredentials(cuenta)
                    .setProjectId(cuenta.getProjectId())
                    .build();
            return FirebaseApp.initializeApp(opciones, "escuela");
        }
    }

    @Bean
    FirebaseMessaging firebaseMessaging(FirebaseApp app) {
        return FirebaseMessaging.getInstance(app);
    }
}
```

`@ConditionalOnProperty`: sin `escuela.fcm.credenciales`, no hay Firebase y la escuela sigue avisando por Web Push directo. `ServiceAccountCredentials` en lugar de `GoogleCredentials` es a propósito: solo acepta una cuenta de servicio, nunca otro tipo de credencial que alguien haya dejado en ese archivo.

### Registrar un dispositivo y sus temas

```java title="src/main/java/com/tunombre/escuela/avisos/CanalFcm.java" en="escuela@l34" fragmento
/** Guarda el dispositivo y lo suscribe a los temas de los grupos de esa persona (si es docente). */
@Transactional
public void registrar(String correo, String fid) throws FirebaseMessagingException {
    Usuario usuario = usuarios.findByCorreo(correo).orElseThrow(() -> new NoEncontradoException("No existe " + correo));
    Instant ahora = Instant.now(reloj);
    dispositivos.findByFid(fid).ifPresentOrElse(
            existente -> existente.renovar(usuario, ahora),
            () -> dispositivos.save(new DispositivoFcm(usuario, fid, ahora)));
    for (String tema : temasDe(usuario)) {
        // No lanza excepción si falla: lo dice en la respuesta, una entrada por cada FID
        TopicManagementResponse respuesta = fcm.getObject().subscribeToTopic(List.of(fid), tema);
        if (respuesta.getFailureCount() > 0) {
            log.warn("No se pudo suscribir al tema {}: {}", tema, respuesta.getErrors().getFirst().getReason());
        } else {
            log.info("Dispositivo suscrito al tema {}", tema);
        }
    }
}
```

Un tema por grupo: `grupo-1A`, `grupo-1B`… Cuando una docente activa los avisos, su dispositivo se suscribe a los temas de sus grupos.

> [!error] subscribeToTopic no avisa cuando falla
> La primera versión llamaba a `subscribeToTopic` y seguía, confiando en que un error lanzaría una excepción. No la lanza: devuelve un `TopicManagementResponse` con cuántos se suscribieron y cuántos no, y por qué. Al probarlo con un proyecto real, todo «funcionaba» y los avisos a temas no llegaban a nadie. Revisar `getFailureCount()` sacó a la luz el verdadero error (el del siguiente aviso).

> [!error] permission-denied: el rol de IAM que faltaba
> La suscripción a temas falló con `permission-denied`. Con el registro HTTP del SDK encendido, la respuesta completa de FCM decía `Permission 'cloudmessaging.topicSubscriptions.create' denied` (`IAM_PERMISSION_DENIED`). La API nueva de temas pide un permiso que la cuenta de servicio de Firebase **no trae** de fábrica. En Google Cloud, **IAM y administración → IAM**, en la fila de la cuenta `firebase-adminsdk-…`, se le agregó el rol **«Administrador de la API de Firebase Cloud Messaging»** (`roles/firebasecloudmessaging.admin`). Cuidado con el casi homónimo **«Administrador de Firebase Cloud Messaging»** (sin «API»): ese no incluye el permiso. Un minuto después, la suscripción funcionó.

### Enviar

```java title="src/main/java/com/tunombre/escuela/avisos/CanalFcm.java" en="escuela@l34" fragmento
public int enviar(Collection<String> correos, Aviso aviso) {
    FirebaseMessaging cliente = fcm.getIfAvailable();
    if (cliente == null || correos.isEmpty()) {
        return 0;
    }
    List<String> fids = dispositivos.findByUsuarioCorreoIn(correos).stream().map(DispositivoFcm::getFid).toList();
    int aceptados = 0;
    List<String> vencidos = new ArrayList<>();
    for (int inicio = 0; inicio < fids.size(); inicio += POR_LOTE) {
        List<String> lote = fids.subList(inicio, Math.min(inicio + POR_LOTE, fids.size()));
        try {
            BatchResponse respuesta = cliente.sendEach(lote.stream().map(fid -> mensaje(aviso).setFid(fid).build()).toList());
            aceptados += respuesta.getSuccessCount();
            // Las respuestas vienen en el mismo orden que los mensajes
            for (int i = 0; i < lote.size(); i++) {
                SendResponse una = respuesta.getResponses().get(i);
                if (!una.isSuccessful() && una.getException().getMessagingErrorCode() == MessagingErrorCode.UNREGISTERED) {
                    vencidos.add(lote.get(i));
                } else if (!una.isSuccessful()) {
                    log.warn("FCM rechazó un aviso: {}", una.getException().getMessage());
                }
            }
        } catch (FirebaseMessagingException e) {
            // Falló toda la llamada (credenciales, red): ningún mensaje de este lote salió
            log.warn("No se pudo hablar con FCM: {}", e.getMessage());
        }
    }
    if (!vencidos.isEmpty()) {
        log.info("{} dispositivos ya no están registrados en FCM, se borran", vencidos.size());
        dispositivos.deleteByFidIn(vencidos);
    }
    return aceptados;
}
```

- `sendEach` manda hasta 500 mensajes en una llamada y contesta **uno por uno**, en el mismo orden. `sendEachForMulticast` hace lo mismo con un solo mensaje para varios FID; aquí se arma la lista a mano porque así cada mensaje se puede revisar en las pruebas.
- `UNREGISTERED` es el `410` de Web Push: ese dispositivo ya no existe y se borra.
- Una `FirebaseMessagingException` del `sendEach` entero (credenciales, red) significa que no salió **ninguno** de ese lote.

```java title="src/main/java/com/tunombre/escuela/avisos/CanalFcm.java" en="escuela@l34" fragmento
/** A todos los suscritos al tema del grupo. El servidor no necesita saber quiénes son ni cuántos. */
public String avisarAlGrupo(int grado, String grupo, Aviso aviso) throws FirebaseMessagingException {
    return fcm.getObject().send(mensaje(aviso).setTopic(tema(grado, grupo)).build());
}

/**
 * Solo datos, sin «notification»: así el service worker de la escuela (el mismo de Web Push) decide cómo mostrarlo.
 * Con «notification», el SDK de Firebase en el navegador lo mostraría por su cuenta.
 */
static Message.Builder mensaje(Aviso aviso) {
    return Message.builder().setWebpushConfig(WebpushConfig.builder()
            .putHeader("TTL", "86400")
            .putHeader("Urgency", "normal")
            .putData("titulo", aviso.titulo())
            .putData("cuerpo", aviso.cuerpo())
            .putData("url", aviso.url())
            .build());
}
```

El mensaje lleva **solo datos**, sin `notification`. Con `notification`, el SDK de Firebase en el navegador mostraría el aviso por su cuenta; sin ella, lo muestra el service worker de la escuela, igual que con Web Push.

`AvisoServicio.enviar` ahora manda por los dos caminos: los navegadores suscritos con Web Push directo y los registrados en FCM. `AvisosDeBoletas` no cambió.

## La página: el SDK web de Firebase

La página carga el SDK como módulo de JavaScript desde el CDN de Google, sin npm ni empaquetador:

```javascript title="src/main/resources/static/js/avisos-fcm.js" en="escuela@l34" fragmento
const app = initializeApp({
    apiKey: d.firebaseApiKey, projectId: d.firebaseProjectId, messagingSenderId: d.firebaseSenderId, appId: d.firebaseAppId
});
const messaging = getMessaging(app);

// FCM entrega el FID por aquí, no como resultado de register(): al registrarse, y si alguna vez cambia
onRegistered(messaging, async fid => {
    const respuesta = await avisarAlServidor('POST', fid);
    if (respuesta.ok) {
        localStorage.setItem(GUARDADO, fid);
        location.reload();
    } else {
        mostrar('El servidor no aceptó el registro: ' + await respuesta.text(), false);
    }
});
// Y por aquí avisa que este navegador dejó de estar registrado: el servidor lo olvida
onUnregistered(messaging, async fid => {
    await avisarAlServidor('DELETE', fid);
    localStorage.removeItem(GUARDADO);
    location.reload();
});
```

```javascript title="src/main/resources/static/js/avisos-fcm.js" en="escuela@l34" fragmento
activar.addEventListener('click', async () => {
    activar.disabled = true;
    try {
        if (await Notification.requestPermission() !== 'granted') {
            mostrar('Sin tu permiso no se pueden mostrar avisos.', false);
            return;
        }
        // El mismo service worker de Web Push: un sitio tiene uno solo por alcance
        const registro = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        await register(messaging, { vapidKey: d.firebaseVapidKey, serviceWorkerRegistration: registro });
        estado.textContent = 'Registrando en Firebase…';
    } catch (error) {
        mostrar('No se pudieron activar los avisos: ' + error.message, false);
    } finally {
        activar.disabled = false;
    }
});
```

- `register` **no devuelve** el FID: llega por `onRegistered`, que también avisa si algún día cambia. Por eso el envío al servidor vive ahí.
- `onUnregistered` avisa cuando el navegador deja de estar registrado (con `unregister` o porque FCM lo dio de baja): el servidor lo olvida.
- `serviceWorkerRegistration`: el SDK usaría su propio `firebase-messaging-sw.js`, pero un sitio tiene **un solo** service worker por alcance. Se le pasa el de la escuela, que ahora entiende los dos formatos:

```javascript title="src/main/resources/static/sw.js" en="escuela@l34" fragmento
self.addEventListener('push', evento => {
    // El navegador ya descifró el mensaje. Por Web Push directo llega el JSON de Aviso (titulo, cuerpo, url); por
    // Firebase llega envuelto: { data: { titulo, cuerpo, url }, from, fcmMessageId, … }
    const carga = evento.data ? evento.data.json() : {};
    const aviso = { titulo: 'Escuela', cuerpo: '', url: '/', ...(carga.data ?? carga) };
    // waitUntil: el navegador no apaga el service worker hasta que la notificación se muestre
    evento.waitUntil(self.registration.showNotification(aviso.titulo, {
        body: aviso.cuerpo,
        data: { url: aviso.url },
        lang: 'es'
    }));
});
```

La página decide sola qué camino usar: Firebase si está configurado, si no Web Push directo, si no ninguno. Y la dirección ve un formulario más, «Avisar a un grupo», que manda al tema.

## Pruébalo con tu proyecto

Con `firebase.properties` listo, arranca la aplicación y, en **Chrome**, entra como `lucia.mendez@escuela.local` (contraseña `docente123`), abre **Avisos** y activa los avisos. Luego:

1. «Mandarme un aviso de prueba»: llega por FID.
2. Desde la cuenta de la dirección, «Avisar a un grupo» → 1° A: llega por el tema `grupo-1A`, porque Lucía tiene ese grupo.

Al escribir esta lección se probó así, con un proyecto real: el aviso directo llegó a la primera; el del tema, después de agregar el rol de IAM. En la tabla `dispositivos_fcm` quedó el FID (22 caracteres) y en el log, `Dispositivo suscrito al tema grupo-1A` y `grupo-1B`. Aquí no se muestra esa salida porque llevaría el identificador del proyecto.

> [!nota] Ver lo que el SDK manda y recibe
> `--logging.level.com.google.api.client.http=DEBUG` hace que el SDK escriba cada petición y respuesta HTTP en el log. La cabecera `Authorization` aparece como `<Not Logged>`, pero las URL llevan el FID: úsalo para depurar, no lo dejes encendido.

## Las pruebas

Sin internet ni proyecto: `FirebaseMessaging` es un `@MockitoBean`. Lo que se revisa es el **JSON que viajaría a FCM**, serializado con la misma biblioteca que usa el SDK (los getters de `Message` no son públicos):

```java title="src/test/java/com/tunombre/escuela/avisos/FcmTest.java" en="escuela@l34" fragmento
void alRegistrarseUnaDocenteQuedaSuscritaALosTemasDeSusGrupos() throws Exception {
    assertThat(mvc.post().uri("/avisos/fcm").with(csrf()).contentType(MediaType.APPLICATION_JSON)
            .content("{\"fid\":\"fid-de-lucia\"}")).hasStatus(HttpStatus.NO_CONTENT);

    assertThat(dispositivos.findByFid("fid-de-lucia")).isPresent();
    // Lucía tiene 1° A y 1° B
    verify(fcm).subscribeToTopic(List.of("fid-de-lucia"), "grupo-1A");
    verify(fcm).subscribeToTopic(List.of("fid-de-lucia"), "grupo-1B");
}
```

```java title="src/test/java/com/tunombre/escuela/avisos/FcmTest.java" en="escuela@l34" fragmento
void unDispositivoQueFcmYaNoReconoceSeBorra() throws Exception {
    canal.registrar("lucia.mendez@escuela.local", "fid-vigente");
    canal.registrar("lucia.mendez@escuela.local", "fid-viejo");
    // FCM acepta el primero y dice UNREGISTERED del segundo
    FirebaseMessagingException noRegistrado = mock(FirebaseMessagingException.class);
    when(noRegistrado.getMessagingErrorCode()).thenReturn(MessagingErrorCode.UNREGISTERED);
    SendResponse bien = mock(SendResponse.class);
    when(bien.isSuccessful()).thenReturn(true);
    SendResponse mal = mock(SendResponse.class);
    when(mal.getException()).thenReturn(noRegistrado);
    BatchResponse respuesta = mock(BatchResponse.class);
    when(respuesta.getSuccessCount()).thenReturn(1);
    when(respuesta.getResponses()).thenReturn(List.of(bien, mal));
    @SuppressWarnings("unchecked")
    ArgumentCaptor<List<Message>> enviados = ArgumentCaptor.forClass(List.class);
    when(fcm.sendEach(enviados.capture())).thenReturn(respuesta);

    int aceptados = canal.enviar(List.of("lucia.mendez@escuela.local"), new Aviso("Hola", "Prueba", "/avisos"));

    assertThat(aceptados).isEqualTo(1);
    assertThat(dispositivos.findAll()).extracting(d -> d.getFid()).containsExactly("fid-vigente");
    // Solo datos (sin «notification»): los muestra el service worker de la escuela. El orden de las claves no es fijo
    assertThat(json(enviados.getValue().getFirst()))
            .startsWith("{\"fid\":\"fid-vigente\",\"webpush\":{")
            .contains("\"titulo\":\"Hola\"", "\"cuerpo\":\"Prueba\"", "\"url\":\"/avisos\"", "\"TTL\":\"86400\"", "\"Urgency\":\"normal\"")
            .doesNotContain("notification");
}
```

> [!nota] Cada contexto de pruebas abre su pool de conexiones
> Con `FcmTest` y `AvisosTest`, cinco pruebas que nada tenían que ver fallaron con `remaining connection slots are reserved for roles with the SUPERUSER attribute`. Cada combinación distinta de `@MockitoBean` o `@DynamicPropertySource` es otro contexto de Spring, la caché de pruebas los guarda abiertos, y cada uno tenía 10 conexiones: se acabaron las 100 de PostgreSQL. En el perfil de pruebas, `spring.datasource.hikari.maximum-pool-size=3` lo resolvió.

```consola
$ ./gradlew test --tests '*FcmTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
FcmTest > unaDocenteNoPuedeAvisarAUnGrupo() PASSED
FcmTest > alRegistrarseUnaDocenteQuedaSuscritaALosTemasDeSusGrupos() PASSED
FcmTest > alQuitarElDispositivoSeDesuscribeDeLosTemas() PASSED
FcmTest > unDispositivoQueFcmYaNoReconoceSeBorra() PASSED
FcmTest > laDireccionAvisaATodoUnGrupoPorSuTema() PASSED
BUILD SUCCESSFUL in 13s
```

> [!resumen] En resumen
>
> FCM es una sola API para mandar a Android, iOS y la web; en el navegador, por debajo, es Web Push. El servidor usa el SDK de Firebase Admin con una **cuenta de servicio** (secreta, fuera de git, y se revoca si se filtra); la página, el SDK web con `register` y `onRegistered`. El dispositivo se identifica por su **FID**: los tokens están deprecados. Los **temas** permiten avisar a un grupo sin saber quiénes lo forman, pero piden el rol **«Administrador de la API de Firebase Cloud Messaging»** y `subscribeToTopic` no lanza excepción al fallar. Las pruebas usan un Firebase de mentira y nunca leen las credenciales reales.

> [!ejercicio] Retos
>
> 1. Cuando a una docente le asignan o le quitan un grupo, sus dispositivos siguen en los temas viejos. Haz que `DocenteServicio` los suscriba y desuscriba al cambiar las asignaciones.
> 2. Agrega un tema `escuela` al que se suscriben todos, y que la dirección pueda avisar a toda la escuela.
> 3. Manda el aviso de boletas a las docentes por el tema del grupo en lugar de por sus correos. ¿Qué ganas? ¿Qué pierdes (pista: ¿sabes a cuántos les llegó)?
> 4. Si una persona activa los avisos con FCM y luego se configura la escuela sin Firebase, sus avisos dejan de llegar. ¿Cómo lo resolverías sin que tenga que volver a activarlos?

---
titulo: "Entrar con una passkey"
resumen: "Iniciar sesión sin contraseña con WebAuthn: qué es una passkey y por qué no se puede phishing, el módulo `spring-security-webauthn`, `http.webAuthn(...)` con `rpId` y orígenes, las tablas en PostgreSQL con Flyway y los repositorios JDBC, el botón en la pantalla de acceso con el JavaScript que ya trae Spring Security, y lo que sí y lo que no se puede probar sin un autenticador real."
minutos: 45
orden: 7
---

Las contraseñas son el eslabón débil de casi todo sistema: se reutilizan, se olvidan (la escuela ya tiene [su pantalla de recuperación](/cursos/java/proyecto-escuela/recuperar-contrasena.html)), se adivinan y se **roban con una página falsa**. Una **passkey** reemplaza la contraseña por un par de llaves criptográficas: la privada **nunca sale** del dispositivo de la persona (se desbloquea con su huella, su rostro o su PIN) y el servidor solo guarda la pública. No hay nada que reutilizar, adivinar ni teclear en un sitio falso.

## Cómo funciona (WebAuthn)

**WebAuthn** es el estándar del navegador. Dos ceremonias:

| | Registro (una vez) | Inicio de sesión (cada vez) |
| --- | --- | --- |
| 1 | El servidor manda un **reto** (*challenge*) aleatorio y su identidad | El servidor manda un **reto** nuevo |
| 2 | El dispositivo crea un **par de llaves** para ESTE sitio | El dispositivo **firma** el reto con la llave privada |
| 3 | Manda la **llave pública** y un identificador | El servidor comprueba la firma con la pública guardada |
| 4 | El servidor la guarda, junto a la persona | Si es válida, la persona entró |

Dos detalles de diseño que lo hacen seguro:

- **La passkey está atada al dominio.** El navegador solo la usa en el sitio donde se creó (`rpId`, de *relying party*, «la parte que confía»). Una página `escue1a.com` que imita a la tuya **no puede** pedirla: el navegador ni la ofrece. Es la diferencia con una contraseña.
- **El reto es de un solo uso.** Una firma capturada no sirve después.

## El módulo de Spring Security

Spring Security 7 trae WebAuthn en su propio módulo. Agrégalo a `build.gradle.kts`:

```kotlin title="build.gradle.kts" en="escuela@l18" fragmento
implementation("org.springframework.boot:spring-boot-starter-security")
implementation("org.springframework.security:spring-security-webauthn")
```

No hace falta nada más: la versión la pone el BOM de Spring Boot, y la criptografía (verificar la firma, leer las llaves) viene dentro.

## Dónde se guardan: las dos tablas

Cada persona necesita dos cosas:

- Un **registro de persona** con un `id` aleatorio **propio de WebAuthn** (el autenticador lo guarda; no debe ser el correo ni un dato que cambie).
- Sus **passkeys**: una persona puede tener varias (la laptop, el teléfono, una llave de seguridad).

Spring Security trae el esquema SQL para las dos (en el jar, `user-entities-schema.sql` y `user-credentials-schema-postgres.sql`). Como el esquema de la escuela lo manda Flyway, es **una migración más**:

```sql title="src/main/resources/db/migration/V4__passkeys.sql" en="escuela@l18"
-- Passkeys (WebAuthn). Es el esquema que trae Spring Security (user-entities-schema.sql y
-- user-credentials-schema-postgres.sql): lo escribe el repositorio JDBC, no una entidad JPA.

-- Quién es la persona para el autenticador: un id aleatorio que no es su correo
create table user_entities
(
    id           varchar(1000) not null,
    name         varchar(100)  not null,
    display_name varchar(200),
    primary key (id)
);

-- Una persona puede registrar varias passkeys (la laptop, el teléfono, una llave de seguridad)
create table user_credentials
(
    credential_id                varchar(1000) not null,
    user_entity_user_id          varchar(1000) not null,
    public_key                   bytea         not null,
    signature_count              bigint,
    uv_initialized               boolean,
    backup_eligible              boolean       not null,
    authenticator_transports     varchar(1000),
    public_key_credential_type   varchar(100),
    backup_state                 boolean       not null,
    attestation_object           bytea,
    attestation_client_data_json bytea,
    created                      timestamp,
    last_used                    timestamp,
    label                        varchar(1000) not null,
    primary key (credential_id)
);

-- Un solo registro de persona por correo, y las passkeys de una persona se borran con ella
create unique index user_entities_name_idx on user_entities (name);
alter table user_credentials
    add constraint user_credentials_persona_fk foreign key (user_entity_user_id) references user_entities (id) on delete cascade;
create index user_credentials_persona_idx on user_credentials (user_entity_user_id);
```

Las dos últimas instrucciones son **nuestras**, no de Spring: un registro de persona por correo (`unique`) y una llave foránea con `on delete cascade`, para que al borrar a la persona se borren sus passkeys. Una passkey huérfana (de una persona que ya no existe) es un riesgo, y la base de datos lo impide sola.

> [!nota] ¿Por qué no entidades JPA?
> Estas tablas las escribe y lee código de Spring Security con `JdbcTemplate`; no hay una clase tuya que las represente. Como `ddl-auto=validate` solo revisa las entidades, no se queja de tablas que no conoce.

## La configuración

Spring Security necesita dos repositorios. Por omisión usa unos **en memoria** (se pierden al reiniciar: sirven para una prueba rápida). Los reemplazas por los de JDBC con dos beans:

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l18" fragmento
    /** Las personas (un id propio, distinto del correo) para el autenticador. En PostgreSQL, no en memoria. */
    @Bean
    public PublicKeyCredentialUserEntityRepository personasDePasskeys(JdbcOperations jdbc) {
        return new JdbcPublicKeyCredentialUserEntityRepository(jdbc);
    }

    /** Las passkeys registradas: su llave pública, cuántas veces se usó, su nombre… */
    @Bean
    public UserCredentialRepository passkeys(JdbcOperations jdbc) {
        return new JdbcUserCredentialRepository(jdbc);
    }
}
```

Y se activa en la cadena de filtros, con tres datos:

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l18" fragmento
public SecurityFilterChain seguridad(HttpSecurity http, EscuelaPropiedades escuela) {
    // Una passkey queda atada al dominio (rpId) y al origen exacto (esquema + dominio + puerto) donde se creó:
    // ambos salen de escuela.url, la dirección pública del sistema
    URI direccion = URI.create(escuela.url());
    String origen = direccion.getScheme() + "://" + direccion.getAuthority();
    http
        .authorizeHttpRequests(reglas -> reglas
            .requestMatchers("/css/**", "/js/**", "/webjars/**", "/error", "/login", "/recuperar/**").permitAll()
            .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
            .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN")
            // Lo que solo hace la dirección; ver alumnos lo deciden los controladores (Permisos)
            .requestMatchers("/docentes/**", "/bitacora/**", "/alumnos/nuevo", "/alumnos/*/editar", "/alumnos/importar/**").hasRole("ADMIN")
            .requestMatchers(HttpMethod.POST, "/alumnos/**").hasRole("ADMIN")
            .anyRequest().authenticated())
        .formLogin(login -> login
            .loginPage("/login")
            .usernameParameter("correo")
            .passwordParameter("contrasena"))
        .webAuthn(passkeys -> passkeys
            .rpName(escuela.nombre())
            .rpId(direccion.getHost())
            .allowedOrigins(origen))
        .logout(salida -> salida.logoutSuccessUrl("/login?salida"));
    return http.build();
```

- **`rpName`**: el nombre que muestra el navegador al pedir la huella («Escuela Primaria Benito Juárez»).
- **`rpId`**: **el dominio** (`localhost` en desarrollo, `escuela.ejemplo.mx` en producción), sin puerto ni esquema.
- **`allowedOrigins`**: el origen **exacto** (esquema + dominio + puerto) desde el que se aceptan las ceremonias.

Los dos últimos salen de `escuela.url`, la dirección pública del sistema que ya existe para los enlaces de los correos. Así no hay otra variable que mantener y no se pueden contradecir.

> [!aviso] Si cambias de dominio, las passkeys no se van contigo
> Una passkey creada para `localhost` **no funciona** en `escuela.ejemplo.mx`, y al revés. Decide el dominio definitivo **antes** de pedirle a la gente que las cree. Y con `https` y un puerto distinto (el perfil `https` atiende en 8443), `escuela.url` debe llevar ese puerto, o el origen no coincidirá.

Con solo eso, Spring Security agrega **sin que escribas un controlador**:

| Ruta | Para qué |
| --- | --- |
| `POST /webauthn/authenticate/options` | Entregar el reto para iniciar sesión (**pública**) |
| `POST /login/webauthn` | Verificar la firma y abrir la sesión (**pública**) |
| `POST /webauthn/register/options` | Entregar el reto para crear una passkey (**exige sesión**) |
| `POST /webauthn/register` | Guardar la passkey nueva (**exige sesión**) |
| `DELETE /webauthn/register/{id}` | Borrar una passkey (**solo la dueña**) |
| `GET /webauthn/register` | Una página para ver, crear y borrar las propias |
| `GET /login/webauthn.js` | El JavaScript del navegador (**público**) |

Quien inicia sesión con una passkey se identifica con su **nombre de persona** (el correo), y Spring Security busca ese correo en **tu** `UserDetailsService` (`UsuarioDetallesServicio`). Por eso los roles, los permisos y la bitácora **funcionan igual** que con contraseña: la docente que entra con su huella sigue siendo la docente de 1° A.

## La pantalla de acceso

```html title="src/main/resources/templates/login.html" en="escuela@l18" fragmento
    <!-- Sin contraseña: el navegador pide la huella, el rostro o el PIN con que se creó la passkey -->
    <p><button type="button" id="passkey" class="secundario" hidden
               th:data-cabecera="${_csrf.headerName}" th:data-token="${_csrf.token}"
               th:data-raiz="@{/}">Entrar con una passkey</button></p>
</main>

<script th:src="@{/login/webauthn.js}"></script>
<script th:src="@{/js/passkey.js}"></script>
```

El botón empieza oculto: si el navegador no sabe de passkeys, ni aparece. El token CSRF y la raíz de la aplicación viajan como atributos `data-*` (el patrón que ya usan las demás páginas) y el script solo los lee:

```javascript title="src/main/resources/static/js/passkey.js" en="escuela@l18"
// Activa el botón «Entrar con una passkey» con el código que trae Spring Security (/login/webauthn.js)
const boton = document.getElementById('passkey');
// Si el navegador no sabe de passkeys, el botón ni aparece
if (boton && window.PublicKeyCredential) {
    boton.hidden = false;
    // El token CSRF viaja en una cabecera, como en cualquier otra petición que cambia algo
    setupLogin({ [boton.dataset.cabecera]: boton.dataset.token }, boton.dataset.raiz.replace(/\/$/, ''), boton);
}
```

`setupLogin` viene del JavaScript de Spring Security: al pulsar el botón pide el reto, llama a `navigator.credentials.get(…)` (aquí el navegador muestra su ventana de huella o PIN), manda la firma a `/login/webauthn` y, si todo sale bien, **redirige a la página de inicio**. Si algo falla (se cancela, no hay passkey para este sitio), vuelve a `/login?error`.

Un detalle que se aprende en el navegador: el script propio vive en `/js/passkey.js`, y las rutas públicas de `SeguridadConfig` solo incluían `/css/**` y `/webjars/**`. La pantalla de acceso pedía el script **sin sesión**, recibía una redirección a sí misma y el navegador respondía «Refused to execute script … MIME type text/html». La solución, y su prueba:

@@trozo java escuela@l18 src/main/java/com/tunombre/escuela/config/SeguridadConfig.java «.requestMatchers("/css/**»@@

El menú de cada persona con sesión lleva un enlace «Mis passkeys» a `/webauthn/register`, la página que genera Spring Security: ahí cada quien crea una passkey con su dispositivo (le pone nombre: «MacBook de Lucía») y puede borrar las que ya no use.

## Pruébalo

Lo que se puede comprobar desde la terminal:

```consola
$ TOKEN=$(curl -s -c galletas.txt http://localhost:8080/login | grep -o 'name="_csrf" value="[^"]*"' | cut -d'"' -f4)
$ curl -s -b galletas.txt -X POST -H "X-CSRF-TOKEN: $TOKEN" http://localhost:8080/webauthn/authenticate/options
{"allowCredentials":[],"challenge":"1DRzGEDuDejY-2HBfsygwmuEbE-38BMCJhSBHBWZdlc","extensions":{},"rpId":"localhost","timeout":300000,"userVerification":"preferred"}
$ curl -s -b galletas.txt -X POST -H "X-CSRF-TOKEN: $TOKEN" -H "Content-Type: application/json" -o /dev/null -w "crear una passkey sin sesión: %{http_code}\n" http://localhost:8080/webauthn/register/options
crear una passkey sin sesión: 400
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/ | grep -o 'name="_csrf" content="[^"]*"\|name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4); curl -s -b galletas.txt -c galletas.txt -X POST -H "X-CSRF-TOKEN: $TOKEN" -H "Content-Type: application/json" http://localhost:8080/webauthn/register/options -o opciones.json -w "con sesión: %{http_code}\n"
con sesión: 200
$ python3 -c "import json; o=json.load(open('opciones.json')); print(o['rp'], o['user']['name'], o['pubKeyCredParams'][0], len(o['challenge']) > 20)"
{'id': 'localhost', 'name': 'Escuela Primaria Benito Juárez'} lucia.mendez@escuela.local {'alg': -8, 'type': 'public-key'} True
$ psql -h localhost -U curso -d escuela -c "select count(*) as personas from user_entities" -c "select count(*) as passkeys from user_credentials"
 personas
----------
        1
(1 fila)

 passkeys
----------
        0
(1 fila)
$ rm opciones.json
```

La primera petición, **sin sesión**, ya entrega un reto (`challenge`) con el `rpId` correcto: es lo primero que hace el botón. Pedir las opciones para **crear** una passkey sin haber entrado es rechazado (`400`). Con la sesión de Lucía, el servidor entrega las opciones de creación: su nombre (`lucia.mendez@escuela.local`), el nombre de la escuela y los algoritmos que acepta. Fíjate en la base: la tabla `user_entities` ya tiene **una persona** (Spring la creó al preparar el registro de Lucía, con su `id` aleatorio) y `user_credentials` sigue en **cero**: todavía no se ha guardado ninguna passkey.

## Lo que esta lección NO puede mostrarte aquí

> [!aviso] Probado hasta el límite de lo automático
> La ceremonia completa (**crear** una passkey y **entrar** con ella) requiere un autenticador real: Touch ID, Windows Hello, un teléfono o una llave de seguridad. Un script de terminal no lo tiene. Lo que se comprobó es todo lo que rodea a la ceremonia: la configuración, las rutas públicas y protegidas, que la pantalla de acceso cargue sus scripts y el botón, que el servidor entregue retos y opciones correctos, y que las tablas y los repositorios funcionen contra PostgreSQL. Para completar la prueba, haz tú la parte del dispositivo: entra con tu contraseña, ve a «Mis passkeys», crea una, sal, y en la pantalla de acceso pulsa «Entrar con una passkey».

En Chrome hay una forma de ensayar sin un autenticador físico: en las herramientas para desarrolladores, el panel **WebAuthn** crea un **autenticador virtual** que se comporta como Touch ID. Sirve para probar flujos completos sin tocar un dispositivo real.

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/PasskeysTest.java" en="escuela@l18" fragmento
void cualquieraPuedePedirElRetoParaEntrarPeroNadieRegistraSinSesion() {
    // El reto (challenge) se pide sin sesión: es el primer paso de entrar con la passkey
    assertThat(mvc.post().uri("/webauthn/authenticate/options").with(csrf()))
            .hasStatusOk().bodyText().contains("\"challenge\"", "\"rpId\":\"localhost\"");
    // Registrar una passkey nueva exige haber entrado
    assertThat(mvc.post().uri("/webauthn/register/options").with(csrf()).contentType(MediaType.APPLICATION_JSON))
            .hasStatus4xxClientError().bodyText().doesNotContain("challenge");
    assertThat(mvc.get().uri("/webauthn/register")).hasStatus(HttpStatus.FOUND);
}
```

```java title="src/test/java/com/tunombre/escuela/PasskeysTest.java" en="escuela@l18" fragmento
void laPersonaQuedaEnPostgreSqlYSusPasskeysSeBorranConElla() {
    var persona = ImmutablePublicKeyCredentialUserEntity.builder()
            .name("prueba.passkeys@escuela.local").displayName("Prueba")
            .id(Bytes.random()).build();
    personas.save(persona);

    assertThat(personas.findByUsername("prueba.passkeys@escuela.local").getId()).isEqualTo(persona.getId());
    assertThat(passkeys.findByUserId(persona.getId())).isEmpty();
    assertThat(jdbc.queryForObject("select count(*) from user_entities where name = ?", Integer.class,
            "prueba.passkeys@escuela.local")).isEqualTo(1);

    personas.delete(persona.getId());
    assertThat(personas.findByUsername("prueba.passkeys@escuela.local")).isNull();
}
```

```consola
$ ./gradlew test --tests '*PasskeysTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
PasskeysTest > cualquieraPuedePedirElRetoParaEntrarPeroNadieRegistraSinSesion() PASSED
PasskeysTest > laPaginaDeRegistroListaLasPasskeysDeQuienEntro() PASSED
PasskeysTest > laPantallaDeAccesoOfreceEntrarConPasskey() PASSED
PasskeysTest > laPersonaQuedaEnPostgreSqlYSusPasskeysSeBorranConElla() PASSED
PasskeysTest > unaPersonaConSesionRecibeLasOpcionesParaCrearSuPasskey() PASSED
BUILD SUCCESSFUL in 5s
```

## Lo que hay que decidir antes de producción

- **Que siga habiendo contraseña.** Una passkey vive en un dispositivo (o en la nube de su fabricante). Si la persona pierde el dispositivo y no tiene otra, necesita **un camino de recuperación**: aquí, la contraseña y la recuperación por correo que ya existen. No desactives el acceso por contraseña hasta tener resuelto cómo se recupera una cuenta.
- **El orden de las dos ceremonias.** Hoy, la persona entra con su contraseña **una vez**, crea su passkey en «Mis passkeys» y a partir de ahí puede usar cualquiera de las dos.
- **Bitácora.** La bitácora de la escuela anota los inicios de sesión con el evento de éxito de autenticación de Spring Security. Esta lección **no comprobó** que una entrada con passkey lo publique igual que una con contraseña (hace falta un autenticador para llegar ahí): después de tu primera prueba con una passkey real, revisa `/bitacora/en-vivo`, y si no aparece, escucha también el evento que publique el flujo de WebAuthn.
- **Lo que vale la pena añadir después:** exigir passkey (o un segundo factor) **solo a la dirección**, que es la cuenta que más daño hace si cae. Spring Security 7 tiene piezas para pedir varios factores de autenticación a quien tenga ciertos permisos.

> [!resumen] En resumen
>
> Una passkey es un par de llaves por sitio: la privada nunca sale del dispositivo y el servidor solo guarda la pública; por eso no hay contraseña que robar ni sitio falso que la reciba. En Spring Security 7: el módulo `spring-security-webauthn`, `http.webAuthn(…)` con `rpName`, `rpId` y `allowedOrigins` (aquí derivados de `escuela.url`), las tablas con una migración de Flyway y los repositorios JDBC como beans. Spring entrega las rutas y el JavaScript; tú pones el botón y recuerdas que `/js/**` tiene que ser público. Los roles y la bitácora siguen funcionando porque la persona se busca con tu `UserDetailsService`.

> [!ejercicio] Retos
>
> 1. Muestra en «Mis passkeys» un enlace de regreso al inicio y estilízala con los colores de la escuela (se puede reemplazar la página con `disableDefaultRegistrationPage(true)`).
> 2. Haz que la **dirección** vea una advertencia en el inicio si todavía no tiene ninguna passkey registrada (consulta `UserCredentialRepository.findByUserId`).
> 3. Prueba con un autenticador virtual en Chrome: crea una passkey, mira cómo aparece una fila en `user_credentials` y borra a la persona con `PublicKeyCredentialUserEntityRepository.delete`: ¿qué pasa con su passkey?
> 4. ¿Qué pasa si la escuela cambia de `localhost:8080` a su dominio real? Escribe el plan para que nadie se quede sin acceso.
> 5. Investiga `autocomplete="username webauthn"`: ¿cómo se hace para que el navegador **ofrezca la passkey en el propio campo del correo**, sin botón?

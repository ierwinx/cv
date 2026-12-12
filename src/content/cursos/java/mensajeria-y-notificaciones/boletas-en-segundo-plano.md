---
titulo: "Boletas en segundo plano"
resumen: "Una pantalla para que la dirección publique las boletas de todos los grupos: la petición solo anota un trabajo por grupo y responde en milisegundos; un `@RabbitListener` genera cada PDF y lo guarda en disco. Publicar después del commit con `@TransactionalEventListener`, consumidores en paralelo con `prefetch`, el avance en vivo con SSE y cómo probarlo con y sin el broker."
minutos: 55
orden: 2
---

En la lección anterior quedó lista la cola `boletas.generar`, pero nadie publica ni consume. Ahora se usa: la dirección tendrá una pantalla, **Boletas**, con un botón para publicar las de un periodo. El botón anota un trabajo por grupo y responde de inmediato; dos consumidores toman los trabajos de la cola y generan los PDF; y la tabla de la pantalla muestra el avance **en vivo**, grupo por grupo: *En la fila*, *Generando…*, *Lista* (con su enlace al PDF) o *Falló*.

```texto
 navegador ──POST /publicaciones──▶ PublicacionServicio ──(commit)──▶ exchange «escuela»
     ▲                                  │ guarda PENDIENTE                │ boletas.generar
     │                                  ▼                                 ▼
     │                           tabla publicaciones ◀── estados ── GeneradorDeBoletas ×2
     │                                  │                                 │
     └──────── SSE: la tabla ◀──────────┘                         boletas/…/boletas-1A.pdf
```

## Dónde se anota cada trabajo

La cola guarda los trabajos **pendientes**, pero no sirve para saber cómo van: un mensaje desaparece en cuanto se atiende. El estado de cada publicación se guarda en la base:

```sql title="src/main/resources/db/migration/V6__publicaciones.sql" en="escuela@l30"
-- La publicación de las boletas de un grupo en un periodo: un trabajo que se hace en segundo plano.
-- Una sola por grupo y periodo: publicar otra vez el mismo periodo la vuelve a generar
CREATE TABLE publicaciones (
    id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    grado          INTEGER      NOT NULL CHECK (grado BETWEEN 1 AND 6),
    grupo          VARCHAR(1)   NOT NULL CHECK (grupo IN ('A', 'B', 'C')),
    periodo        INTEGER      NOT NULL CHECK (periodo BETWEEN 1 AND 3),
    estado         VARCHAR(10)  NOT NULL CHECK (estado IN ('PENDIENTE', 'GENERANDO', 'LISTA', 'FALLIDA')),
    -- Dónde quedó el PDF (relativo a escuela.boletas), cuando ya está
    archivo        VARCHAR(200),
    -- Por qué falló, para mostrarlo en la pantalla
    error          VARCHAR(300),
    solicitada_por VARCHAR(120) NOT NULL,
    solicitada     TIMESTAMPTZ  NOT NULL,
    terminada      TIMESTAMPTZ,
    UNIQUE (grado, grupo, periodo)
);
```

La restricción `UNIQUE (grado, grupo, periodo)` hace que publicar dos veces el mismo periodo **reutilice** la fila en lugar de duplicarla. La entidad `Publicacion` tiene un método por cada cambio de estado, para que nadie ponga `LISTA` sin el archivo:

```java title="src/main/java/com/tunombre/escuela/modelo/Publicacion.java" en="escuela@l30" fragmento
/** Se pide (o se vuelve a pedir): a la fila, sin archivo ni error de la vez anterior. */
public void pedir(String usuario, Instant ahora) {
    estado = EstadoPublicacion.PENDIENTE;
    solicitadaPor = usuario;
    solicitada = ahora;
    archivo = null;
    error = null;
    terminada = null;
}
```

```java title="src/main/java/com/tunombre/escuela/modelo/Publicacion.java" en="escuela@l30" fragmento
public void terminar(String archivo, Instant ahora) {
    estado = EstadoPublicacion.LISTA;
    this.archivo = archivo;
    terminada = ahora;
}
```

`empezar()` pasa a `GENERANDO` y `fallar(error, ahora)` guarda el motivo. El `enum` `EstadoPublicacion` trae el texto que ve la persona («En la fila», «Generando…»), como `Accion` en la bitácora.

## El productor: anotar y responder

```java title="src/main/java/com/tunombre/escuela/servicio/PublicacionServicio.java" en="escuela@l30" fragmento
/** Pide las boletas del periodo para cada grupo con alumnos. Responde en milisegundos: no genera nada. */
public int publicar(int periodo) {
    String usuario = SecurityContextHolder.getContext().getAuthentication().getName();
    var grupos = alumnos.contarPorGrupo();
    for (var grupo : grupos) {
        Publicacion publicacion = publicaciones.findByGradoAndGrupoAndPeriodo(grupo.getGrado(), grupo.getGrupo(), periodo)
                .orElseGet(() -> new Publicacion(grupo.getGrado(), grupo.getGrupo(), periodo));
        publicacion.pedir(usuario, Instant.now(reloj));
        publicaciones.save(publicacion);
        eventos.publishEvent(new PublicacionCambio(publicacion));
        // A la cola, pero hasta que esta transacción se confirme (EnvioALaCola)
        eventos.publishEvent(new TrabajoPedido(new GenerarBoletas(grupo.getGrado(), grupo.getGrupo(), periodo)));
    }
    bitacora.registrar(Accion.PUBLICACION, "Periodo " + periodo + ": " + grupos.size() + " grupos");
    return grupos.size();
}
```

Por cada grupo con alumnos (la consulta `contarPorGrupo` del módulo de rendimiento), deja la publicación en `PENDIENTE` y pide mandar a la cola un `GenerarBoletas`. Pero fíjate que **no** llama a `RabbitTemplate`: publica un evento de Spring, `TrabajoPedido`. Quien de verdad lo manda es esto:

```java title="src/main/java/com/tunombre/escuela/mensajeria/EnvioALaCola.java" en="escuela@l30" fragmento
/**
 * Publica en RabbitMQ los trabajos pedidos, pero solo DESPUÉS del commit. Si se publicaran dentro de la transacción,
 * el consumidor podría tomarlos antes de que la publicación exista en la base (todavía no se confirma) o, si la
 * transacción se deshace, generar boletas que nadie pidió.
 */
@Component
public class EnvioALaCola {

    private final RabbitTemplate rabbit;

    public EnvioALaCola(RabbitTemplate rabbit) {
        this.rabbit = rabbit;
    }

    @TransactionalEventListener
    public void alConfirmarse(TrabajoPedido pedido) {
        rabbit.convertAndSend(MensajeriaConfig.EXCHANGE, MensajeriaConfig.CLAVE_BOLETAS, pedido.trabajo());
    }
}
```

`@TransactionalEventListener` (lo usaste en la bitácora en vivo) espera a que la transacción de `publicar` se **confirme**. ¿Por qué no publicar en la cola ahí mismo? Porque el broker no participa en la transacción de la base, y salen dos errores:

| Si se manda dentro de la transacción… | Qué pasa |
| --- | --- |
| El consumidor es más rápido que el commit | Toma el mensaje, busca la publicación y **no existe todavía** (no está confirmada) |
| La transacción se deshace después | La base no tiene la publicación, pero el mensaje ya salió: se generan boletas que **nadie pidió** |

Mandarlo después del commit cierra los dos. Queda un tercer hueco, al revés: la base confirma y, justo entonces, el broker no contesta o la aplicación se apaga. La publicación queda `PENDIENTE` para siempre y el mensaje nunca existió. Es un hueco pequeño, pero real; lo cierra el patrón *outbox*, en la lección de no perder mensajes.

El controlador solo llama al servicio y redirige (`POST /publicaciones` → `302` a `/publicaciones`, con un aviso). Solo la dirección entra a `/publicaciones/**`: está en la lista de `SeguridadConfig`, y en el menú como **Boletas**.

## El consumidor

```java title="src/main/java/com/tunombre/escuela/mensajeria/GeneradorDeBoletas.java" en="escuela@l30" fragmento
/**
 * Spring lo llama en un hilo del contenedor de RabbitMQ con cada mensaje de la cola, ya convertido de JSON.
 * Si termina sin excepción, Spring confirma el mensaje (ack) y el broker lo borra.
 */
@RabbitListener(queues = MensajeriaConfig.COLA_BOLETAS)
public void generar(GenerarBoletas trabajo) {
    Publicacion publicacion = publicaciones.empezar(trabajo);
    log.info("Generando las boletas de {} (periodo {})", publicacion.getNombreGrupo(), trabajo.periodo());
    try {
        byte[] pdf = boletas.deGrupo(trabajo.grado(), trabajo.grupo());
        String archivo = carpeta.guardar(trabajo.grado(), trabajo.grupo(), trabajo.periodo(), pdf);
        publicaciones.terminar(publicacion.getId(), archivo);
    } catch (RuntimeException e) {
        // Por ahora, un fallo se anota y el mensaje se da por atendido. La lección siguiente decide cuándo reintentar
        log.warn("No se pudieron generar las boletas de {}: {}", publicacion.getNombreGrupo(), e.toString());
        publicaciones.fallar(publicacion.getId(), e.getMessage());
    }
}
```

- **`@RabbitListener(queues = …)`**: Spring crea un *contenedor* que se queda escuchando esa cola y llama al método con cada mensaje, ya convertido de JSON a `GenerarBoletas` (el mismo convertidor de la lección anterior). El tipo del parámetro le dice a qué convertir.
- **La confirmación es automática**: si el método **termina**, Spring confirma el mensaje y el broker lo borra. Si lanza una excepción, por omisión el mensaje **vuelve a la cola** para intentarlo otra vez… inmediatamente, y para siempre si el error no se arregla solo. Por eso, en esta lección, cualquier error se atrapa, se anota como `FALLIDA` y el mensaje se da por atendido. La lección siguiente decide qué errores merecen otro intento.
- **Cada cambio de estado se guarda en su propia transacción** (`empezar`, `terminar` y `fallar` son métodos `@Transactional` del servicio): así *Generando…* se ve en cuanto empieza, no hasta el final.
- **Quién lo ejecuta**: un hilo del contenedor (`rabbit-simple-0`, `rabbit-simple-1`), **sin** petición web ni usuario con sesión. Los permisos se revisaron al **publicar** (solo la dirección puede); el consumidor confía en lo que hay en la cola, que solo la aplicación escribe. Si otros sistemas pudieran publicar en ella, el consumidor tendría que validar el mensaje como valida un formulario.

Cuántos consumidores y cuántos mensajes toma cada uno se configura:

```properties title="src/main/resources/application.properties" en="escuela@l30" fragmento
# Quién atiende la cola: dos consumidores a la vez, y cada uno toma un solo mensaje hasta terminarlo (prefetch)
spring.rabbitmq.listener.simple.concurrency=2
spring.rabbitmq.listener.simple.prefetch=1
```

- **`concurrency=2`**: dos hilos atienden la cola a la vez; con 18 grupos, la mitad del tiempo.
- **`prefetch=1`**: cada consumidor pide **un** mensaje y no le dan otro hasta confirmarlo. El valor por omisión es 250: un consumidor podría acaparar la cola entera mientras el otro no hace nada, y si se cae, todos esos mensajes vuelven de golpe. Para trabajos largos, 1.

## El PDF, en disco

`BoletaServicio.deGrupo` ya existía (la descarga de las boletas de un grupo, en el módulo de archivos). Lo nuevo es guardarlo:

```java title="src/main/java/com/tunombre/escuela/archivos/CarpetaDeBoletas.java" en="escuela@l30" fragmento
public String guardar(int grado, String grupo, int periodo, byte[] pdf) {
    String nombre = ciclo + "/periodo-" + periodo + "/boletas-" + grado + grupo + ".pdf";
    Path destino = carpeta.resolve(nombre);
    try {
        Files.createDirectories(destino.getParent());
        // Primero a un archivo temporal y luego se mueve de un golpe: quien lo descargue nunca ve un PDF a medias
        Path temporal = Files.createTempFile(destino.getParent(), "boletas-", ".tmp");
        Files.write(temporal, pdf);
        Files.move(temporal, destino, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    } catch (IOException e) {
        throw new UncheckedIOException("No se pudo guardar " + nombre, e);
    }
    return nombre;
}
```

Primero a un archivo temporal **en la misma carpeta**, y luego `ATOMIC_MOVE`: el sistema operativo cambia el nombre de un golpe. Quien descargue el PDF mientras se genera de nuevo obtiene el viejo completo o el nuevo completo, nunca la mitad. La carpeta sale de `escuela.boletas` (`boletas` en desarrollo, otra en las pruebas) y va en `.gitignore`, como `fotos/`. Al leer se revisa que la ruta no se salga de la carpeta, aunque venga de la base: si algún día alguien logra escribir `../../` en esa columna, no sirve de nada.

## El avance en vivo

La primera idea, como en la bitácora en vivo, sería mandar por SSE solo la **fila** que cambió, con `hx-swap-oob` para que htmx la coloque por su `id`. Al probarlo salen dos problemas:

- **Lo que pasa mientras carga la página se pierde.** Al publicar, el navegador recibe la redirección, pide la página (todas en *En la fila*) y **después** abre la conexión SSE. Generar un grupo tarda milisegundos, así que para entonces varios ya están listos y sus mensajes salieron **antes** de que hubiera conexión: la página se queda mostrando *En la fila* para siempre.
- **Una fila que no está, no se reemplaza.** Si otra persona publica un periodo nuevo mientras miras, sus filas no existen en tu tabla y `hx-swap-oob` no tiene dónde ponerlas.

Con una tabla de 18 filas a lo más, lo simple es lo correcto: mandar **la tabla completa**, al conectarse y en cada cambio.

```java title="src/main/java/com/tunombre/escuela/mensajeria/PublicacionesEnVivo.java" en="escuela@l30" fragmento
public SseEmitter suscribir() throws IOException {
    SseEmitter emisor = new SseEmitter(Duration.ofMinutes(30).toMillis());
    emisor.onCompletion(() -> suscriptores.remove(emisor));
    emisor.onTimeout(() -> suscriptores.remove(emisor));
    emisor.onError(e -> suscriptores.remove(emisor));
    // Lo primero que recibe: cómo está todo AHORA (Spring guarda este envío hasta que la respuesta empieza)
    emisor.send(SseEmitter.event().data(tabla(), MediaType.TEXT_HTML));
    suscriptores.add(emisor);
    return emisor;
}
```

```java title="src/main/java/com/tunombre/escuela/mensajeria/PublicacionesEnVivo.java" en="escuela@l30" fragmento
/**
 * Después del commit de quien cambió el estado: la tabla se lee ya con el cambio, y nadie ve un «Lista» que luego
 * se deshizo. synchronized: con dos consumidores a la vez, sin él una tabla leída antes podría enviarse después
 * de otra más nueva y dejar en pantalla un estado viejo.
 */
@TransactionalEventListener
public synchronized void alCambiar(PublicacionCambio cambio) {
    enviar(SseEmitter.event().data(tabla(), MediaType.TEXT_HTML));
}
```

`synchronized` importa: con dos consumidores, dos cambios pueden llegar casi juntos. Sin él, el hilo A podría leer la tabla, el hilo B leer y enviar una más nueva, y A enviar después la suya, **vieja**: la pantalla terminaría mostrando *Generando…* de algo que ya está listo.

La plantilla de las filas se usa en los dos lados, la página y el flujo:

```html title="src/main/resources/templates/publicaciones/filas.html" en="escuela@l30" fragmento
<!-- Enlace armado a mano, no con @{…}: estas filas también se pintan fuera de una petición web -->
<a th:if="${p.estado.name() == 'LISTA'}" th:href="|/publicaciones/${p.id}/boletas.pdf|">PDF</a>
```

> [!aviso] `@{…}` fuera de una petición
> En la página, los enlaces se escriben con `@{/ruta}`, que agrega el *context path* de la aplicación. Pero estas filas también se pintan en el hilo de RabbitMQ, donde **no hay petición web**, y Thymeleaf falla: `Link base "/publicaciones/{id}/boletas.pdf" cannot be context relative (/...) unless the context used for executing the engine implements the org.thymeleaf.context.IWebContext interface`. El enlace se arma a mano. La aplicación corre en `/`, así que es el mismo; si algún día corriera en `/escuela`, habría que pasarle ese prefijo a la plantilla.

Y en la página, el cuerpo de la tabla es el que recibe los mensajes:

```html title="src/main/resources/templates/publicaciones/lista.html" en="escuela@l30" fragmento
<!-- En vivo: al conectarse y con cada cambio llegan TODAS las filas, que reemplazan las de la tabla -->
<tbody th:hx-sse:connect="@{/publicaciones/flujo}" hx-swap="innerHTML">
    <tr th:replace="~{publicaciones/filas :: filas}"></tr>
</tbody>
```

Cada mensaje sin nombre reemplaza el contenido del `<tbody>` (`hx-swap="innerHTML"`).

## Pruébalo

Con RabbitMQ corriendo, se abre el flujo en segundo plano (4 segundos), se publica el periodo 1 y se mira qué llegó:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -N -m 4 -b galletas.txt http://localhost:8080/publicaciones/flujo > flujo.txt & sleep 1; curl -s -b galletas.txt -o /dev/null -w "%{http_code} %{redirect_url} en %{time_total} s\n" -d "_csrf=$(./csrf.sh)&periodo=1" http://localhost:8080/publicaciones; wait
302 http://localhost:8080/publicaciones en 0.071741 s
$ awk -v RS= '{ e = ""; while (match($0, /estado-[a-z]+/)) { e = e " " substr($0, RSTART + 7, RLENGTH - 7); $0 = substr($0, RSTART + RLENGTH) } print NR ":" e }' flujo.txt
1:
2: pendiente pendiente pendiente pendiente pendiente
3: pendiente pendiente pendiente pendiente pendiente
4: pendiente pendiente pendiente pendiente pendiente
5: pendiente pendiente pendiente pendiente pendiente
6: pendiente pendiente pendiente pendiente pendiente
7: generando generando pendiente pendiente pendiente
8: generando generando pendiente pendiente pendiente
9: lista lista pendiente pendiente pendiente
10: lista lista pendiente pendiente pendiente
11: lista lista generando pendiente pendiente
12: lista lista generando generando pendiente
13: lista lista lista lista pendiente
14: lista lista lista lista pendiente
15: lista lista lista lista generando
16: lista lista lista lista lista
$ ls boletas/*/periodo-1
boletas-1A.pdf
boletas-1B.pdf
boletas-2A.pdf
boletas-2B.pdf
boletas-3A.pdf
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} %{content_type} %{size_download} bytes\n" http://localhost:8080/publicaciones/1/boletas.pdf
200 application/pdf 14487 bytes
$ rabbitmqctl -q list_queues name messages consumers
name	messages	consumers
boletas.generar	0	2
$ rm -r flujo.txt boletas
```

- El `POST` respondió en **milisegundos** con la redirección: no generó nada.
- El `awk` resume el flujo: un renglón por mensaje, con el estado de cada fila. El primero es la tabla vacía (al conectarse, antes de publicar). Luego los grupos van de *pendiente* a *generando* y a *lista*, de dos en dos: son los dos consumidores. El orden exacto cambia de una corrida a otra.
- Hay renglones **repetidos**. Cada cambio de estado manda la tabla: al publicar cambian cinco filas en una sola transacción, y salen cinco tablas iguales después del commit; y cuando los dos consumidores cambian casi a la vez, el segundo envío ya trae los dos cambios. Mandar de más es barato con 18 filas; si no lo fuera, se juntarían los cambios de unos milisegundos en un solo envío (el reto 3).
- Los PDF quedaron en `boletas/<ciclo>/periodo-1/` y se descargan como siempre.
- La cola quedó vacía y con **2 consumidores** conectados.

En el navegador: entra como la dirección a **Boletas** y publica un periodo. La tabla aparece y se actualiza sola. Para ver el efecto mejor, abre la página en dos ventanas y publica desde una.

## Las pruebas

La mayoría de las pruebas no necesitan el broker: `RabbitTemplate` se cambia por uno de mentira con `@MockitoBean` y el consumidor se llama **directo**, como un método más.

```java title="src/test/java/com/tunombre/escuela/mensajeria/PublicacionTest.java" en="escuela@l30" fragmento
void publicarAnotaUnTrabajoPorGrupoYLoMandaALaCola() {
    int grupos = alumnos.contarPorGrupo().size();

    assertThat(mvc.post().uri("/publicaciones").param("periodo", "1").with(csrf()))
            .hasStatus(HttpStatus.FOUND).hasRedirectedUrl("/publicaciones");

    // Un mensaje por grupo, con lo mínimo para identificar el trabajo
    verify(rabbit, times(grupos)).convertAndSend(anyString(), anyString(), any(GenerarBoletas.class));
    verify(rabbit).convertAndSend(MensajeriaConfig.EXCHANGE, MensajeriaConfig.CLAVE_BOLETAS, new GenerarBoletas(1, "A", 1));
    assertThat(publicaciones.findByGradoAndGrupoAndPeriodo(1, "A", 1)).get()
            .extracting(Publicacion::getEstado, Publicacion::getSolicitadaPor)
            .containsExactly(EstadoPublicacion.PENDIENTE, "direccion@escuela.local");
}
```

```java title="src/test/java/com/tunombre/escuela/mensajeria/PublicacionTest.java" en="escuela@l30" fragmento
void siLaTransaccionSeDeshaceNoSeMandaNada() {
    transaccion.executeWithoutResult(estado -> {
        servicio.publicar(3);
        estado.setRollbackOnly();
    });

    // Los mensajes esperaban el commit, que nunca llegó: ninguna boleta que nadie pidió
    verify(rabbit, never()).convertAndSend(anyString(), anyString(), any(Object.class));
}
```

La segunda comprueba lo que se ganó con `@TransactionalEventListener`: publicar dentro de una transacción que se deshace (`TransactionTemplate` + `setRollbackOnly()`) no manda ningún mensaje.

```java title="src/test/java/com/tunombre/escuela/mensajeria/PublicacionTest.java" en="escuela@l30" fragmento
void elConsumidorGeneraElPdfYDejaLaPublicacionLista() {
    servicio.publicar(2);

    generador.generar(new GenerarBoletas(1, "A", 2));

    Publicacion publicacion = publicaciones.findByGradoAndGrupoAndPeriodo(1, "A", 2).orElseThrow();
    assertThat(publicacion.getEstado()).isEqualTo(EstadoPublicacion.LISTA);
    assertThat(publicacion.getArchivo()).endsWith("/periodo-2/boletas-1A.pdf");
    assertThat(mvc.get().uri("/publicaciones/{id}/boletas.pdf", publicacion.getId()))
            .hasStatusOk().hasContentType("application/pdf")
            .body().satisfies(pdf -> assertThat(new String(pdf, 0, 5, StandardCharsets.US_ASCII)).isEqualTo("%PDF-"));
}
```

```java title="src/test/java/com/tunombre/escuela/mensajeria/PublicacionTest.java" en="escuela@l30" fragmento
void unGrupoSinAlumnosQuedaFallidoConElMotivo() {
    Publicacion vacia = publicaciones.findByGradoAndGrupoAndPeriodo(6, "C", 1).orElseGet(() -> new Publicacion(6, "C", 1));
    vacia.pedir("direccion@escuela.local", Instant.now());
    publicaciones.save(vacia);

    generador.generar(new GenerarBoletas(6, "C", 1));

    assertThat(publicaciones.findByGradoAndGrupoAndPeriodo(6, "C", 1)).get()
            .extracting(Publicacion::getEstado, Publicacion::getError)
            .containsExactly(EstadoPublicacion.FALLIDA, "El grupo 6° C no tiene alumnos");
}
```

Y una prueba de punta a punta, con el broker real, que se omite si no está:

```java title="src/test/java/com/tunombre/escuela/mensajeria/BoletasConRabbitTest.java" en="escuela@l30" fragmento
@SpringBootTest(properties = "spring.rabbitmq.listener.simple.auto-startup=true")
@ActiveProfiles("test")
@EnabledIf("com.tunombre.escuela.mensajeria.MensajeriaTest#rabbitDisponible")
// Al terminar, este contexto (el único con consumidores encendidos) se cierra. Si Spring lo guardara para reutilizarlo,
// sus consumidores seguirían atendiendo la cola y se llevarían los mensajes que otras pruebas esperan leer
@DirtiesContext
class BoletasConRabbitTest {

    @Autowired
    private PublicacionServicio servicio;

    @Autowired
    private PublicacionRepositorio publicaciones;

    @Autowired
    private AlumnoRepositorio alumnos;

    @Autowired
    private AmqpAdmin admin;

    @Test
    @WithUserDetails("direccion@escuela.local")
    void todasLasBoletasDelPeriodoQuedanListas() throws InterruptedException {
        admin.purgeQueue(MensajeriaConfig.COLA_BOLETAS, false);
        int grupos = servicio.publicar(3);

        // El servicio ya respondió; los PDF se hacen en otros hilos. Se consulta hasta que estén (o 15 segundos)
        Instant limite = Instant.now().plus(Duration.ofSeconds(15));
        List<Publicacion> del3;
        do {
            Thread.sleep(200);
            del3 = publicaciones.findAll().stream().filter(p -> p.getPeriodo() == 3).toList();
        } while (del3.stream().anyMatch(p -> p.getEstado() != EstadoPublicacion.LISTA) && Instant.now().isBefore(limite));

        assertThat(grupos).isEqualTo(alumnos.contarPorGrupo().size());
        assertThat(del3).hasSize(grupos).allSatisfy(p -> assertThat(p.getEstado()).isEqualTo(EstadoPublicacion.LISTA));
    }
}
```

- **`auto-startup=true`** enciende los consumidores solo en esta prueba (el perfil de pruebas los apaga).
- **La espera** consulta la base cada 200 ms hasta que todo esté `LISTA` o pasen 15 segundos. Un `Thread.sleep(5000)` fijo sería lento cuando todo va bien y fallaría cuando la máquina va lenta. La biblioteca Awaitility hace esto mismo con una sintaxis más cómoda, por si lo necesitas seguido.

> [!error] Los consumidores compiten
> Al escribir esta lección, la prueba de punta a punta y la de la lección anterior fallaron **con la aplicación de desarrollo corriendo** en otra terminal. Sus dos consumidores también escuchan `boletas.generar` y se llevaban los mensajes de las pruebas. RabbitMQ reparte cada mensaje a **un** consumidor de la cola, sea cual sea el programa. Por la misma razón, la prueba lleva `@DirtiesContext`: Spring guarda los contextos de las pruebas para reutilizarlos, y si guardara este, sus consumidores seguirían vivos durante el resto de las pruebas. Detén la aplicación antes de correr las pruebas, o usa un *virtual host* distinto para cada cosa (el reto 4).

```consola
$ ./gradlew test --tests '*mensajeria*' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
BoletasConRabbitTest > todasLasBoletasDelPeriodoQuedanListas() PASSED
MensajeriaTest > elMensajeViajaComoJson() PASSED
MensajeriaTest > unMensajePublicadoEnElExchangeLlegaASuColaYSeLeeComoElMismoObjeto() PASSED
MensajeriaTest > conUnaClaveQueNingunBindingConoceElMensajeSePierde() PASSED
PublicacionTest > publicarAnotaUnTrabajoPorGrupoYLoMandaALaCola() PASSED
PublicacionTest > unGrupoSinAlumnosQuedaFallidoConElMotivo() PASSED
PublicacionTest > unaDocenteNoPuedePublicar() PASSED
PublicacionTest > siLaTransaccionSeDeshaceNoSeMandaNada() PASSED
PublicacionTest > alConectarseLlegaLaTablaComoEstaAhora() PASSED
PublicacionTest > elConsumidorGeneraElPdfYDejaLaPublicacionLista() PASSED
BUILD SUCCESSFUL in 19s
```

> [!resumen] En resumen
>
> La petición **anota** el trabajo en la base y lo publica en la cola **después del commit** (`@TransactionalEventListener`), así el consumidor nunca busca algo que todavía no existe ni genera algo que se deshizo. Un `@RabbitListener` atiende la cola en sus propios hilos (`concurrency`, `prefetch`), sin petición web ni usuario, y guarda cada cambio de estado en su propia transacción. La pantalla muestra el avance con SSE, mandando la tabla entera al conectarse y en cada cambio. En las pruebas, el broker se cambia por un `@MockitoBean` y el consumidor se llama directo; la de punta a punta usa el broker real y no comparte la cola con nadie.

> [!ejercicio] Retos
>
> 1. Pon `concurrency=1` y luego `concurrency=4`, y mira el resumen del flujo: ¿cuántos grupos están *generando* a la vez?
> 2. Agrega a `GeneradorDeBoletas` un `Thread.sleep(3000)` y publica desde el navegador. Mientras genera, detén la aplicación con Ctrl+C y vuelve a arrancarla. ¿Qué pasó con los grupos que faltaban? ¿Y con el que se estaba generando? (Pista: el mensaje no se confirmó.)
> 3. Evita las tablas repetidas: en `PublicacionesEnVivo`, en lugar de enviar en cada cambio, marca que hay algo pendiente y envía con un `@Scheduled(fixedDelay = 200)` solo si lo hay. ¿Cuántos mensajes llegan ahora al publicar?
> 4. Crea un *virtual host* para las pruebas (`rabbitmqctl add_vhost escuela-pruebas` y `rabbitmqctl set_permissions -p escuela-pruebas guest ".*" ".*" ".*"`) y apúntalo en `application-test.properties` con `spring.rabbitmq.virtual-host`. Corre las pruebas con la aplicación de desarrollo encendida.

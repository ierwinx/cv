---
titulo: "No perder mensajes: el patrón outbox"
resumen: "El hueco que quedaba: guardar en la base y publicar en RabbitMQ no son una sola operación. El buzón de salida (*outbox*) guarda el mensaje en la misma transacción, y un publicador aparte lo manda con confirmación del broker (*publisher confirms*), con `FOR UPDATE SKIP LOCKED` para varias instancias. Qué garantiza (al menos una vez) y qué no."
minutos: 45
orden: 4
---

En la lección de boletas en segundo plano quedó anotado un hueco: la publicación se guarda en la base y, **después** del commit, se manda el mensaje. Si en ese momento RabbitMQ no contesta, el mensaje se pierde. ¿Qué tan grave es? Al escribir esta lección se probó con el código de la lección anterior: se detuvo RabbitMQ y se publicó el periodo 2.

- La petición tardó **8 segundos** (el cliente intentó conectarse varias veces) y respondió `302`, **como si todo hubiera salido bien**.
- Las cinco publicaciones se quedaron en *En la fila*, **para siempre**: sus mensajes nunca existieron, y al volver RabbitMQ nadie los mandó.
- El único rastro fue el log: `TransactionSynchronization.afterCompletion threw exception` seguido de `AmqpConnectException: java.net.ConnectException: Connection refused`. El error ocurrió después del commit, cuando ya no había nada que deshacer ni a quién avisarle.

El problema de fondo tiene nombre: **escritura doble** (*dual write*). Son dos sistemas, la base y el broker, y no hay una transacción que abarque los dos. Publicar **antes** del commit tampoco sirve (ya se vio: el consumidor busca algo que no existe, o se publica algo que luego se deshace).

## La idea: el mensaje también es un dato

Si no se puede escribir en los dos a la vez, se escribe en **uno**: la base. El mensaje se guarda en una tabla, el **buzón de salida** (*outbox*), en la **misma transacción** que la publicación. Así los dos se confirman o se deshacen juntos, sin excepción. Luego, otro proceso lee el buzón y publica en RabbitMQ lo que esté pendiente; si el broker no está, el mensaje **espera en la tabla** y se intenta en la siguiente vuelta.

```texto
 POST /publicaciones ──▶ PublicacionServicio ─┐  una sola transacción
                         publicaciones ◀──────┤
                         mensajes_salientes ◀─┘
                                 │
           cada segundo          ▼
                         PublicadorDelBuzon ──send + confirmación──▶ RabbitMQ ──▶ GeneradorDeBoletas
```

```sql title="src/main/resources/db/migration/V7__mensajes_salientes.sql" en="escuela@l32"
-- El buzón de salida (patrón outbox): los mensajes para RabbitMQ se guardan aquí, en la MISMA transacción que el
-- cambio que los provoca, y un proceso aparte los publica. Si la transacción se deshace, el mensaje tampoco existe;
-- si el broker no está, el mensaje espera aquí hasta que vuelva
CREATE TABLE mensajes_salientes (
    id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    exchange     VARCHAR(100) NOT NULL,
    clave        VARCHAR(100) NOT NULL,
    -- El mensaje, ya en JSON
    cuerpo       TEXT         NOT NULL,
    creado       TIMESTAMPTZ  NOT NULL,
    -- Cuando el broker confirmó que lo recibió; NULL = pendiente
    enviado      TIMESTAMPTZ,
    intentos     INTEGER      NOT NULL DEFAULT 0,
    ultimo_error VARCHAR(300)
);

-- El publicador busca los pendientes en orden: un índice solo con ellos (los enviados no le interesan)
CREATE INDEX mensajes_salientes_pendientes ON mensajes_salientes (id) WHERE enviado IS NULL;
```

El índice es **parcial** (`WHERE enviado IS NULL`): solo contiene los pendientes, que son los únicos que se buscan. Aunque la tabla acumule miles de mensajes enviados, el índice sigue siendo pequeño.

## Anotar en el buzón

```java title="src/main/java/com/tunombre/escuela/mensajeria/BuzonDeSalida.java" en="escuela@l32" fragmento
/**
 * MANDATORY: exige una transacción en curso, y falla si no la hay. El mensaje se guarda en la del cambio que lo
 * provoca, o no se guarda: los dos se confirman o se deshacen juntos. Esa es toda la idea del patrón.
 */
@Transactional(propagation = Propagation.MANDATORY)
public void anotar(String exchange, String clave, Object mensaje) {
    mensajes.save(new MensajeSaliente(exchange, clave, json.writeValueAsString(mensaje), Instant.now(reloj)));
}
```

`Propagation.MANDATORY` convierte la regla en algo que el código verifica: llamar a `anotar` sin una transacción en curso lanza `IllegalTransactionStateException`. Y el servicio, en lugar del evento de antes, anota directo:

```java title="src/main/java/com/tunombre/escuela/servicio/PublicacionServicio.java" en="escuela@l32" fragmento
// Al buzón de salida, en esta misma transacción: el PublicadorDelBuzon lo lleva a RabbitMQ
buzon.anotar(MensajeriaConfig.EXCHANGE, MensajeriaConfig.CLAVE_BOLETAS, new GenerarBoletas(grupo.getGrado(), grupo.getGrupo(), periodo));
```

`EnvioALaCola` y `TrabajoPedido` ya no hacen falta y se borraron. El botón Reintentar también anota en el buzón.

## Publicar lo pendiente

```java title="src/main/java/com/tunombre/escuela/mensajeria/PublicadorDelBuzon.java" en="escuela@l32" fragmento
/**
 * Una vuelta: hasta 50 pendientes, en orden. Si uno falla (el broker no está), se anota el error y se deja el
 * resto para la siguiente vuelta: seguramente fallarían igual. Devuelve cuántos se enviaron.
 */
@Transactional
public int publicarPendientes() {
    int enviados = 0;
    for (MensajeSaliente pendiente : mensajes.pendientes(POR_VUELTA)) {
        try {
            enviar(pendiente);
            pendiente.enviado(Instant.now(reloj));
            enviados++;
        } catch (AmqpException e) {
            pendiente.fallo(e.getMessage());
            log.warn("No se pudo publicar el mensaje {} (intento {}): {}", pendiente.getId(), pendiente.getIntentos(), e.getMessage());
            break;
        }
    }
    return enviados;
}

/**
 * Publica y ESPERA la confirmación del broker (publisher confirms): sin ella, convertAndSend regresa en cuanto los
 * bytes salen hacia la red, y un mensaje perdido en el camino se daría por enviado.
 */
private void enviar(MensajeSaliente pendiente) {
    Message mensaje = MessageBuilder.withBody(pendiente.getCuerpo().getBytes(StandardCharsets.UTF_8))
            .setContentType(MessageProperties.CONTENT_TYPE_JSON)
            // El id del buzón viaja como id del mensaje: sirve para rastrearlo y para descartar repetidos
            .setMessageId("buzon-" + pendiente.getId())
            .build();
    rabbit.invoke(operaciones -> {
        operaciones.send(pendiente.getExchange(), pendiente.getClave(), mensaje);
        operaciones.waitForConfirmsOrDie(5_000);
        return null;
    });
}
```

- **Confirmación del broker** (*publisher confirms*). `convertAndSend` regresa en cuanto los bytes salen hacia la red: si el broker se cae en ese instante, el mensaje se pierde y el código no se entera. Con `spring.rabbitmq.publisher-confirm-type=simple`, el canal queda en modo de confirmación: `invoke` reserva un canal para las dos operaciones, `send` publica y `waitForConfirmsOrDie(5_000)` espera hasta 5 segundos a que RabbitMQ diga «lo tengo» (en una cola quorum, ya escrito en disco). Si no lo dice, lanza una excepción y el mensaje sigue pendiente.
- **Si uno falla, se detiene la vuelta.** Casi siempre es porque el broker no está, y los demás fallarían igual. Además conserva el orden: ningún mensaje sale antes que uno anterior que sigue pendiente.
- **El id del buzón viaja como `messageId`.** Sirve para rastrear un mensaje de punta a punta y, si hiciera falta, para que el consumidor descarte repetidos por id.

```java title="src/main/java/com/tunombre/escuela/repositorio/MensajeSalienteRepositorio.java" en="escuela@l32" fragmento
/**
 * Los pendientes más viejos, BLOQUEADOS hasta el fin de la transacción. SKIP LOCKED: los que ya bloqueó otra
 * copia de la aplicación se saltan en vez de esperar; así dos instancias nunca publican el mismo mensaje.
 */
@Query(value = "select * from mensajes_salientes where enviado is null order by id limit :cuantos for update skip locked",
        nativeQuery = true)
List<MensajeSaliente> pendientes(int cuantos);
```

`FOR UPDATE` bloquea las filas leídas hasta el fin de la transacción, y `SKIP LOCKED` hace que otra transacción **se las salte** en lugar de esperar. Con dos copias de la aplicación, cada una toma pendientes distintos y ninguna publica dos veces el mismo. Es SQL nativo porque así se ve exactamente lo que hace; JPA puede pedir el mismo bloqueo, pero escondido en anotaciones.

Lo que corre solo vive aparte:

```java title="src/main/java/com/tunombre/escuela/mensajeria/RelojDelBuzon.java" en="escuela@l32" fragmento
@Component
@ConditionalOnProperty(name = "escuela.buzon.automatico", havingValue = "true", matchIfMissing = true)
public class RelojDelBuzon {

    private final PublicadorDelBuzon publicador;
    private final MensajeSalienteRepositorio mensajes;
    private final Clock reloj;

    public RelojDelBuzon(PublicadorDelBuzon publicador, MensajeSalienteRepositorio mensajes, Clock reloj) {
        this.publicador = publicador;
        this.mensajes = mensajes;
        this.reloj = reloj;
    }

    /** fixedDelay: espera 1 segundo DESPUÉS de terminar cada vuelta, así nunca hay dos vueltas a la vez. */
    @Scheduled(fixedDelay = 1_000)
    public void publicar() {
        publicador.publicarPendientes();
    }

    /** Los enviados ya no sirven más que para revisar qué pasó: se guardan una semana. Todos los días a las 3:00. */
    @Scheduled(cron = "0 0 3 * * *")
    @Transactional
    public void limpiar() {
        mensajes.borrarEnviadosAntesDe(Instant.now(reloj).minus(Duration.ofDays(7)));
    }
}
```

`@ConditionalOnProperty` permite apagarlo: en las pruebas, `escuela.buzon.automatico=false`, y cada prueba llama a `publicarPendientes()` cuando le conviene.

## Qué garantiza y qué no

| Garantía | ¿La da? |
| --- | --- |
| Si la publicación se guardó, su mensaje **se publica** tarde o temprano | Sí: está en la base, en la misma transacción |
| Si la transacción se deshizo, **no** se publica nada | Sí: el mensaje se deshizo con ella |
| Cada mensaje se publica **exactamente una vez** | **No**: si RabbitMQ confirma y la aplicación se cae antes de marcarlo como enviado, en la siguiente vuelta sale otra vez |
| Los mensajes salen en orden | Con una instancia, sí; con varias, cada una lleva su parte y el orden entre ellas no está garantizado |

Por eso el consumidor idempotente de la lección anterior no era un detalle: con *outbox*, la entrega es **al menos una vez**, y los repetidos se descartan del lado del consumidor. «Exactamente una vez» de punta a punta no existe en estos sistemas: se consigue con «al menos una vez» más un consumidor idempotente.

> [!nota] Spring Modulith
> El proyecto Spring Modulith trae un registro de eventos (*Event Publication Registry*) que hace algo parecido de forma automática: guarda en una tabla los eventos de la aplicación junto con la transacción y los vuelve a entregar si su procesamiento falló, y puede reenviarlos a un broker. Aquí se escribe a mano para que se vea cada pieza; no se probó en este curso.

## Pruébalo

Se publica con RabbitMQ funcionando, luego se detiene el broker y se publica otra vez:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} en %{time_total} s\n" -d "_csrf=$(./csrf.sh)&periodo=1" http://localhost:8080/publicaciones; sleep 3
302 en 0.381406 s
$ psql -h localhost -U curso -d escuela -c "select id, cuerpo, enviado is not null as enviado from mensajes_salientes order by id"
 id |               cuerpo                | enviado
----+-------------------------------------+---------
  1 | {"grado":1,"grupo":"A","periodo":1} | t
  2 | {"grado":1,"grupo":"B","periodo":1} | t
  3 | {"grado":2,"grupo":"A","periodo":1} | t
  4 | {"grado":2,"grupo":"B","periodo":1} | t
  5 | {"grado":3,"grupo":"A","periodo":1} | t
(5 filas)
$ brew services stop rabbitmq; sleep 3
Stopping `rabbitmq`... (might take a while)
==> Successfully stopped `rabbitmq` (label: sh.brew.rabbitmq)
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} en %{time_total} s\n" -d "_csrf=$(./csrf.sh)&periodo=2" http://localhost:8080/publicaciones; sleep 3
302 en 0.140389 s
$ curl -s -b galletas.txt http://localhost:8080/actuator/health | jq -c '{status, rabbit: .components.rabbit.status}'
{"status":"DOWN","rabbit":"DOWN"}
$ psql -h localhost -U curso -d escuela -c "select id, cuerpo, enviado is not null as enviado, intentos > 0 as intentado, ultimo_error from mensajes_salientes where id > 5 order by id"
 id |               cuerpo                | enviado | intentado |                          ultimo_error
----+-------------------------------------+---------+-----------+----------------------------------------------------------------
  6 | {"grado":1,"grupo":"A","periodo":2} | f       | t         | java.net.ConnectException: Connection refused (connect failed)
  7 | {"grado":1,"grupo":"B","periodo":2} | f       | f         |
  8 | {"grado":2,"grupo":"A","periodo":2} | f       | f         |
  9 | {"grado":2,"grupo":"B","periodo":2} | f       | f         |
 10 | {"grado":3,"grupo":"A","periodo":2} | f       | f         |
(5 filas)
$ brew services start rabbitmq; until [ "$(psql -tA -h localhost -U curso -d escuela -c 'select count(*) from mensajes_salientes where enviado is null')" = 0 ]; do sleep 1; done; sleep 8
==> Successfully started `rabbitmq` (label: sh.brew.rabbitmq)
$ psql -h localhost -U curso -d escuela -c "select count(*) filter (where enviado is null) as pendientes, count(*) as total from mensajes_salientes" -c "select grado || grupo as grupo, periodo, estado from publicaciones where periodo = 2 order by id"
 pendientes | total
------------+-------
          0 |    10
(1 fila)

 grupo | periodo | estado
-------+---------+--------
 1A    |       2 | LISTA
 1B    |       2 | LISTA
 2A    |       2 | LISTA
 2B    |       2 | LISTA
 3A    |       2 | LISTA
(5 filas)
$ rm -r boletas
```

- Con el broker funcionando, el buzón se vació en menos de un segundo: los cinco enviados.
- Con el broker detenido, la petición respondió **igual de rápido**: ya no habla con RabbitMQ. La salud de la aplicación dice `DOWN` por el broker. Los mensajes del periodo 2 esperan en la tabla. Solo el primero tiene error, porque cada vuelta se detiene al primer fallo; su número de intentos depende de cuántos segundos estuvo apagado.
- Al arrancar RabbitMQ, el publicador los mandó en la siguiente vuelta. Los consumidores se reconectaron solos (Spring reintenta la conexión cada 5 segundos) y las boletas del periodo 2 quedaron listas. **Nada se perdió.**

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/mensajeria/PublicacionTest.java" en="escuela@l32" fragmento
void siLaTransaccionSeDeshaceNoQuedaNingunMensaje() {
    long antes = buzon.count();

    transaccion.executeWithoutResult(estado -> {
        servicio.publicar(3);
        estado.setRollbackOnly();
    });

    // Los mensajes estaban en la misma transacción: se deshicieron con ella. Ninguna boleta que nadie pidió
    assertThat(buzon.count()).isEqualTo(antes);
}
```

Con el buzón, esta prueba ya no necesita un `RabbitTemplate` de mentira: el mensaje es una fila más, y se deshace con la transacción.

```java title="src/test/java/com/tunombre/escuela/mensajeria/BuzonTest.java" en="escuela@l32" fragmento
void elPublicadorEnviaEsperaLaConfirmacionYLoMarca() {
    // invoke() de mentira: ejecuta lo que le pasan con el mismo RabbitTemplate de mentira
    when(rabbit.invoke(any())).thenAnswer(llamada -> llamada.<RabbitOperations.OperationsCallback<?>>getArgument(0).doInRabbit(rabbit));
    Long id = anotar(new GenerarBoletas(2, "B", 1));

    assertThat(publicador.publicarPendientes()).isEqualTo(1);

    verify(rabbit).send(eq(MensajeriaConfig.EXCHANGE), eq(MensajeriaConfig.CLAVE_BOLETAS), argThat(mensaje ->
            new String(mensaje.getBody(), StandardCharsets.UTF_8).equals("{\"grado\":2,\"grupo\":\"B\",\"periodo\":1}")
                    && mensaje.getMessageProperties().getMessageId().equals("buzon-" + id)
                    && mensaje.getMessageProperties().getContentType().equals("application/json")));
    verify(rabbit).waitForConfirmsOrDie(5_000);
    assertThat(mensajes.findById(id)).get().satisfies(m -> {
        assertThat(m.getEnviado()).isNotNull();
        assertThat(m.getIntentos()).isEqualTo(1);
    });
    // Ya no está pendiente: la siguiente vuelta no lo manda otra vez
    assertThat(publicador.publicarPendientes()).isZero();
}
```

```java title="src/test/java/com/tunombre/escuela/mensajeria/BuzonTest.java" en="escuela@l32" fragmento
void siElBrokerNoEstaElMensajeEsperaConElError() {
    doThrow(new AmqpConnectException(new ConnectException("Connection refused"))).when(rabbit).invoke(any());
    Long id = anotar(new GenerarBoletas(2, "B", 2));
    anotar(new GenerarBoletas(3, "A", 2));

    assertThat(publicador.publicarPendientes()).isZero();

    MensajeSaliente primero = mensajes.findById(id).orElseThrow();
    assertThat(primero.getEnviado()).isNull();
    assertThat(primero.getIntentos()).isEqualTo(1);
    assertThat(primero.getUltimoError()).contains("Connection refused");
    // Con el primero fallando, el segundo ni se intentó: esperan juntos la siguiente vuelta
    assertThat(mensajes.countByEnviadoIsNull()).isEqualTo(2);
    assertThat(mensajes.findAll()).filteredOn(m -> !m.getId().equals(id)).allSatisfy(m -> assertThat(m.getIntentos()).isZero());
}
```

El `invoke` de mentira ejecuta la función que recibe con el mismo `RabbitTemplate` de mentira; así se puede verificar qué se mandó y que se esperó la confirmación. Y con el broker real, en `MensajeriaTest`:

```java title="src/test/java/com/tunombre/escuela/mensajeria/MensajeriaTest.java" en="escuela@l32" fragmento
void elBuzonPublicaConLaConfirmacionDelBroker() {
    buzon.deleteAll();
    transaccion.executeWithoutResult(estado ->
            buzonDeSalida.anotar(MensajeriaConfig.EXCHANGE, MensajeriaConfig.CLAVE_BOLETAS, new GenerarBoletas(2, "A", 3)));

    assertThat(publicador.publicarPendientes()).isEqualTo(1);

    // RabbitMQ confirmó; el mensaje está en la cola, con el id del buzón
    Message mensaje = rabbit.receive(MensajeriaConfig.COLA_BOLETAS, 5_000);
    assertThat(mensaje).isNotNull();
    assertThat(new String(mensaje.getBody(), StandardCharsets.UTF_8)).isEqualTo("{\"grado\":2,\"grupo\":\"A\",\"periodo\":3}");
    assertThat(mensaje.getMessageProperties().getMessageId()).startsWith("buzon-");
    assertThat(buzon.countByEnviadoIsNull()).isZero();
}
```

```consola
$ ./gradlew test --tests '*BuzonTest' --tests '*MensajeriaTest' --tests '*PublicacionTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
BuzonTest > siElBrokerNoEstaElMensajeEsperaConElError() PASSED
BuzonTest > sinTransaccionNoSePuedeAnotar() PASSED
BuzonTest > elPublicadorEnviaEsperaLaConfirmacionYLoMarca() PASSED
MensajeriaTest > elMensajeViajaComoJson() PASSED
MensajeriaTest > elBuzonPublicaConLaConfirmacionDelBroker() PASSED
MensajeriaTest > unMensajePublicadoEnElExchangeLlegaASuColaYSeLeeComoElMismoObjeto() PASSED
MensajeriaTest > conUnaClaveQueNingunBindingConoceElMensajeSePierde() PASSED
PublicacionTest > publicarAnotaUnTrabajoPorGrupoEnElBuzon() PASSED
PublicacionTest > siLaTransaccionSeDeshaceNoQuedaNingunMensaje() PASSED
PublicacionTest > unaDocenteNoPuedePublicar() PASSED
PublicacionTest > alConectarseLlegaLaTablaComoEstaAhora() PASSED
PublicacionTest > elConsumidorGeneraElPdfYDejaLaPublicacionLista() PASSED
BUILD SUCCESSFUL in 12s
```

> [!resumen] En resumen
>
> Guardar en la base y publicar en el broker son dos escrituras sin una transacción común: una puede fallar. El patrón **outbox** guarda el mensaje en una tabla dentro de la **misma transacción** que el cambio (`Propagation.MANDATORY` lo exige), y un publicador aparte lo manda con **confirmación del broker**, marcándolo como enviado solo cuando RabbitMQ lo confirma. `FOR UPDATE SKIP LOCKED` permite varias instancias sin repetir. La garantía es **al menos una vez**: el consumidor tiene que ser idempotente.

> [!ejercicio] Retos
>
> 1. Con RabbitMQ detenido, el publicador escribe una advertencia en el log cada segundo. Haz que espere más entre vueltas mientras falle (1, 2, 4… hasta 30 segundos) y que vuelva a 1 segundo en cuanto un envío funcione.
> 2. Muestra en la página de boletas cuántos mensajes esperan en el buzón, y un aviso si el más viejo lleva más de un minuto: algo anda mal con el broker.
> 3. Abre dos terminales con `psql` y, en cada una, `begin;` y la consulta de `pendientes` con `limit 2`. ¿Qué filas obtiene cada una? Quita `skip locked` y repite: ¿qué le pasa a la segunda?
> 4. Haz que el consumidor descarte los mensajes repetidos por su `messageId` (pista: `@Header(AmqpHeaders.MESSAGE_ID) String id` como segundo parámetro, y una tabla de ids ya procesados). ¿Qué ventaja tiene sobre revisar el estado de la publicación? ¿Qué desventaja?

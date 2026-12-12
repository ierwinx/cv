---
titulo: "Caché con Caffeine"
resumen: "Cuándo vale la pena guardar un resultado y cuándo no: `@Cacheable` y `@CacheEvict` sobre el resumen del inicio, Caffeine con tamaño máximo, caducidad y estadísticas, invalidar con los mismos eventos de la bitácora y solo después del commit, qué no se debe cachear nunca (datos por persona, entidades), los límites de una caché local con varias instancias y cómo ver aciertos y fallos en Actuator."
minutos: 45
orden: 10
---

Ya sabes tener **pocas** consultas ([la lección anterior](/cursos/java/escuela-a-fondo/n-mas-1-y-explain.html)) y que cada una sea **rápida**. La tercera forma de ir más rápido es la más tentadora y la más peligrosa: **no volver a hacer lo que ya hiciste**. Eso es una **caché**: guardar el resultado de algo caro para devolverlo la próxima vez sin calcularlo.

> En programación solo hay dos cosas difíciles: nombrar cosas e **invalidar cachés**.

La broma es seria. Guardar es fácil; lo difícil es que **lo guardado deje de ser cierto** y nadie se entere. Por eso esta lección se trata, sobre todo, de **cuándo** y **cómo se tira** lo que se guardó.

## ¿Qué cachear? Tres preguntas

| Pregunta | Un buen candidato… |
| --- | --- |
| ¿Se pide **mucho**? | …en cada visita a la pantalla de inicio |
| ¿Es **caro** de calcular? | …varias consultas, un PDF, un servicio externo |
| ¿Cambia **poco**, o no importa que esté un poco atrasado? | …un total de alumnos que cambia unas veces al día |

Si falla **cualquiera** de las tres, no la caches: pagarás la complicación sin ganar nada. Y **mide antes** (con lo de la lección anterior): muchas «lentitudes» eran un N+1 o un índice que faltaba, y la caché solo las escondía.

En la escuela, el candidato claro es **el resumen del inicio de la dirección**: tres `count(*)` (alumnos, docentes, calificaciones) cada vez que alguien abre la página de inicio, para números que cambian pocas veces al día.

## La dependencia y la configuración

```kotlin title="build.gradle.kts" en="escuela@l21" fragmento
implementation("org.springframework.boot:spring-boot-starter-data-jpa")
implementation("org.springframework.boot:spring-boot-starter-cache")
implementation("com.github.ben-manes.caffeine:caffeine")
```

**Caffeine** es la caché en memoria más usada de Java: rápida, con límite de tamaño, caducidad y estadísticas. Spring la maneja con una **abstracción**: tu código usa anotaciones (`@Cacheable`) y no sabe qué caché hay detrás; mañana puede ser Redis sin cambiar el servicio.

```properties title="src/main/resources/application.properties" en="escuela@l21" fragmento
# La caché (Caffeine, en la memoria de esta instancia): qué cachés existen, cuántas entradas caben, cuánto viven
# y si se llevan estadísticas (aciertos y fallos). expireAfterWrite es la red de seguridad: aunque se olvide invalidar, el dato caduca.
spring.cache.type=caffeine
spring.cache.cache-names=resumen
spring.cache.caffeine.spec=maximumSize=100,expireAfterWrite=5m,recordStats
# Actuator también publica las cachés y sus aciertos/fallos (solo la dirección): /actuator/caches y /actuator/metrics/cache.gets
management.endpoints.web.exposure.include=health,info,caches,metrics
```

Cuatro decisiones en una línea:

- **`maximumSize=100`**: una caché sin límite es una fuga de memoria con buenos modales. Al llegar al tope, Caffeine saca lo que menos se usa.
- **`expireAfterWrite=5m`**: **cada entrada caduca** a los 5 minutos. Es la red de seguridad: si algún día se te olvida invalidar en algún camino, el error dura **a lo más cinco minutos**, no para siempre.
- **`recordStats`**: lleva la cuenta de aciertos (*hits*) y fallos (*misses*). Una caché que no mides es una caché de la que no sabes si sirve.
- **`cache-names=resumen`**: las cachés que existen.

Y se activa en la configuración general:

@@trozo java escuela@l21 src/main/java/com/tunombre/escuela/config/ConfiguracionGeneral.java «@EnableCaching»@@

## `@Cacheable`

```java title="src/main/java/com/tunombre/escuela/servicio/ResumenServicio.java" en="escuela@l21"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.modelo.Rol;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.repositorio.CalificacionRepositorio;
import com.tunombre.escuela.repositorio.UsuarioRepositorio;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Los números de la pantalla de inicio de la dirección. Cambian poco y se piden en cada visita: buen candidato a caché. */
@Service
public class ResumenServicio {

    public static final String CACHE = "resumen";

    private final AlumnoRepositorio alumnos;
    private final UsuarioRepositorio usuarios;
    private final CalificacionRepositorio calificaciones;

    public ResumenServicio(AlumnoRepositorio alumnos, UsuarioRepositorio usuarios, CalificacionRepositorio calificaciones) {
        this.alumnos = alumnos;
        this.usuarios = usuarios;
        this.calificaciones = calificaciones;
    }

    /** Un valor inmutable (record): lo que se guarda en la caché lo comparten todos, nadie debe poder cambiarlo. */
    public record Resumen(long alumnos, long docentes, long calificaciones) {}

    /**
     * La primera vez va a la base (tres count); las siguientes devuelven lo guardado, sin tocarla.
     * El método no recibe argumentos, así que la caché guarda UN solo valor (con la llave por omisión).
     */
    @Cacheable(CACHE)
    @Transactional(readOnly = true)
    public Resumen deLaEscuela() {
        return new Resumen(alumnos.count(), usuarios.countByRol(Rol.DOCENTE), calificaciones.count());
    }

    /** Tira lo guardado: la próxima consulta lo calcula de nuevo. */
    @CacheEvict(value = CACHE, allEntries = true)
    public void olvidar() {
    }
}
```

- **`@Cacheable("resumen")`**: la primera vez, **ejecuta** el método y guarda lo que devuelve; las siguientes, devuelve lo guardado **sin ejecutarlo**. La **llave** de la entrada son los argumentos del método; este no tiene, así que hay **una sola entrada**.
- **El valor es un `record`**: lo que está en la caché lo comparten **todas** las peticiones a la vez. Si fuera un objeto que alguien puede modificar, un cambio en una petición se vería en todas. Los valores cacheados deben ser **inmutables**.
- **`@CacheEvict(allEntries = true)`**: tira todo lo de esa caché.

> [!aviso] Funciona por un *proxy*: llamar desde la misma clase no pasa por la caché
> Como `@Transactional`, `@Cacheable` lo pone un **proxy** que envuelve al servicio. Si un método de `ResumenServicio` llamara a `this.deLaEscuela()`, la llamada **no pasa por el proxy** y se ejecutaría siempre. Por eso quien invalida (`ResumenEscucha`) es **otra** clase.

## Invalidar: el momento importa

Cada vez que algo cambia (un alta, una baja, una captura), el resumen guardado deja de ser cierto. La aplicación **ya anuncia** cada cambio con un evento (`Cambio`, el de la bitácora, [el de la lección del tiempo real](/cursos/java/escuela-a-fondo/tiempo-real-con-sse.html)). La caché se engancha ahí:

```java title="src/main/java/com/tunombre/escuela/servicio/ResumenEscucha.java" en="escuela@l21"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.bitacora.Cambio;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Cuando algo cambia (un alta, una baja, una captura), el resumen guardado ya no es cierto: se tira.
 * Es un evento aparte de la bitácora: ella lo escucha para anotar, esta clase para invalidar, y ninguna sabe de la otra.
 */
@Component
public class ResumenEscucha {

    private final ResumenServicio resumen;

    public ResumenEscucha(ResumenServicio resumen) {
        this.resumen = resumen;
    }

    /**
     * Después del commit: si se tirara antes, otra petición podría volver a calcular el resumen viendo
     * todavía los datos viejos y guardarlo, y el error duraría hasta que expire.
     */
    @TransactionalEventListener
    public void alCambiar(Cambio cambio) {
        resumen.olvidar();
    }
}
```

Ni el servicio de alumnos ni el de calificaciones saben que existe una caché: **solo anuncian**. Una pieza nueva que reaccione a los cambios no los toca.

El detalle fino está en **cuándo**: `@TransactionalEventListener` espera al **commit**. Imagina que se tirara **antes**: otra petición podría llegar en medio, ver todavía los datos viejos (la transacción no ha confirmado), **calcular el resumen viejo y guardarlo**. Y ese error duraría hasta que caduque. Tirar la caché **después** del commit garantiza que quien la rellene después ve los datos nuevos. Y si la transacción se **deshace**, el evento ni se escucha y lo guardado se conserva (sigue siendo cierto).

La pantalla de inicio solo pide el resumen:

```java title="src/main/java/com/tunombre/escuela/controlador/InicioControlador.java" en="escuela@l21" fragmento
ResumenServicio.Resumen numeros = resumen.deLaEscuela();
modelo.addAttribute("totalAlumnos", numeros.alumnos());
modelo.addAttribute("totalDocentes", numeros.docentes());
modelo.addAttribute("totalCalificaciones", numeros.calificaciones());
```

## Lo que **no** se debe cachear

- **Lo que depende de quién pregunta.** Si cachearas «mis grupos» con la llave por omisión, la primera docente en pedirlos los guardaría y **todas las demás verían los grupos de ella**: una fuga de datos, sin ningún error. Lo que es de una persona lleva a la persona **en la llave** (`@Cacheable(value = "misGrupos", key = "#correo")`), y lo que decide permisos, en general, **no se cachea**: se calcula siempre.
- **Entidades de JPA.** Una entidad cargada puede tener asociaciones `LAZY` que ya no se pueden leer fuera de la sesión, y es mutable. Se cachean **datos** (records, listas inmutables).
- **Lo que debe estar al día siempre**: el saldo de una cuenta, la existencia de un producto que se está vendiendo. La caducidad de 5 minutos sería un error de negocio.
- **Resultados nulos o errores** sin pensarlo: `@Cacheable(unless = "#result == null")` evita guardar un «no existe» que luego sí existe.

## Los límites de una caché local

La caché de Caffeine vive **en la memoria de esa instancia** de la aplicación. Con **dos** copias corriendo, cada una tiene su propia caché: un cambio que ocurre en la copia A tira la caché de A, pero **B sigue mostrando lo viejo** hasta que caduque (5 minutos). Para números de un panel, aceptable; para algo más serio, la caché tiene que ser **compartida** (Redis) o hay que avisarle a todas las instancias que se tiren. Es lo mismo que pasaba con las pestañas del tiempo real: lo local solo ve lo local.

> [!nota] También hay caché en HTTP
> La [lección de fotos](/cursos/java/escuela-a-fondo/fotos-en-la-ficha-y-la-boleta.html) usaba `ETag` y `304 Not Modified`: la caché del **navegador**, que evita incluso la petición. Son dos capas distintas y se combinan: el navegador evita viajar; la caché del servidor evita calcular.

## Pruébalo

Tres visitas a la pantalla de inicio de la dirección, y lo que cuentan las estadísticas (Actuator las publica solo para la dirección). Luego se **tira la caché a mano** (Actuator también lo permite) y se vuelve a visitar:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ for i in 1 2 3; do curl -s -b galletas.txt -o /dev/null -w "%{http_code} " http://localhost:8080/; done; echo
200 200 200
$ curl -s -b galletas.txt http://localhost:8080/actuator/caches
{"cacheManagers":{"cacheManager":{"caches":{"resumen":{"target":"com.github.benmanes.caffeine.cache.BoundedLocalCache$BoundedLocalManualCache"}}}}}
$ for r in hit miss; do curl -s -b galletas.txt "http://localhost:8080/actuator/metrics/cache.gets?tag=name:resumen&tag=result:$r" | python3 -c "import json,sys; d=json.load(sys.stdin); print('$r', d['measurements'][0]['value'])"; done
hit 2.0
miss 1.0
$ TOKEN=$(curl -s -b galletas.txt http://localhost:8080/docentes | grep -o 'name="_csrf" value="[^"]*"' | head -1 | cut -d'"' -f4); curl -s -b galletas.txt -X DELETE -H "X-CSRF-TOKEN: $TOKEN" -o /dev/null -w "tirar la caché: %{http_code}\n" http://localhost:8080/actuator/caches/resumen
tirar la caché: 204
$ curl -s -b galletas.txt -o /dev/null http://localhost:8080/
$ for r in hit miss; do curl -s -b galletas.txt "http://localhost:8080/actuator/metrics/cache.gets?tag=name:resumen&tag=result:$r" | python3 -c "import json,sys; d=json.load(sys.stdin); print('$r', d['measurements'][0]['value'])"; done
hit 2.0
miss 2.0
```

Tres visitas: **un fallo** (la primera, que fue a la base) y **dos aciertos**. Después de tirar la caché, la siguiente visita vuelve a calcular: ahora hay **dos fallos**. Es lo mismo que pasa solo cuando alguien da de alta a un alumno, y para esa cuenta existe la prueba.

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/CacheTest.java" en="escuela@l21" fragmento
void laPrimeraVezVaALaBaseYLasSiguientesNo() {
    fabrica.unwrap(SessionFactory.class).getStatistics().clear();
    long aciertosAntes = estadisticas().hitCount();

    ResumenServicio.Resumen primero = resumen.deLaEscuela();
    long despuesDelPrimero = consultas();
    ResumenServicio.Resumen segundo = resumen.deLaEscuela();
    ResumenServicio.Resumen tercero = resumen.deLaEscuela();

    assertThat(despuesDelPrimero).isEqualTo(3);          // alumnos, docentes y calificaciones
    assertThat(consultas()).isEqualTo(3);                // la segunda y la tercera no tocaron la base
    assertThat(segundo).isSameAs(primero).isSameAs(tercero);
    assertThat(estadisticas().hitCount() - aciertosAntes).isEqualTo(2);
}
```

```java title="src/test/java/com/tunombre/escuela/CacheTest.java" en="escuela@l21" fragmento
void unCambioTiraLoGuardadoYElNumeroNuevoAparece() {
    long antes = resumen.deLaEscuela().alumnos();

    // Un alta y su evento, en la misma transacción (como lo hace AlumnoServicio): el evento se escucha al confirmarla
    Long id = transaccion.execute(estado -> {
        Alumno nuevo = alumnos.save(new Alumno("C-CAC", "Prueba", "De Caché", LocalDate.of(2018, 1, 1), 1, "C"));
        eventos.publishEvent(new Cambio(Accion.INICIO_SESION, "Prueba de la caché"));
        return nuevo.getId();
    });
    try {
        assertThat(resumen.deLaEscuela().alumnos()).isEqualTo(antes + 1);
    } finally {
        alumnos.deleteById(id);
        resumen.olvidar();
    }
}
```

```java title="src/test/java/com/tunombre/escuela/CacheTest.java" en="escuela@l21" fragmento
void siLaTransaccionSeDeshaceLoGuardadoSeConserva() {
    ResumenServicio.Resumen guardado = resumen.deLaEscuela();

    try {
        transaccion.executeWithoutResult(estado -> {
            eventos.publishEvent(new Cambio(Accion.INICIO_SESION, "Esto se deshace"));
            throw new IllegalStateException("falló");
        });
    } catch (IllegalStateException esperado) {
        // el commit nunca ocurrió: el evento no se escucha
    }

    assertThat(resumen.deLaEscuela()).isSameAs(guardado);
}
```

```consola
$ ./gradlew test --tests '*CacheTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
CacheTest > unCambioTiraLoGuardadoYElNumeroNuevoAparece() PASSED
CacheTest > laPrimeraVezVaALaBaseYLasSiguientesNo() PASSED
CacheTest > siLaTransaccionSeDeshaceLoGuardadoSeConserva() PASSED
BUILD SUCCESSFUL in 5s
```

La primera cuenta las consultas con las estadísticas de Hibernate (las de la lección anterior): tres la primera vez, **cero** después. La segunda es la que importa: da de alta un alumno de verdad y comprueba que el número **cambia** (una caché que no se invalida es peor que no tener caché). La tercera, que un cambio que no se confirmó no tira nada.

> [!resumen] En resumen
>
> Una caché cambia **velocidad por frescura**: se cachea lo que se pide mucho, cuesta y cambia poco. Con Spring, `@Cacheable` y `@CacheEvict` sobre un servicio, Caffeine por debajo con tamaño máximo, caducidad (la red de seguridad) y estadísticas. Se invalida con los eventos que la aplicación ya publica, **después del commit**. Se guardan valores inmutables, **nunca** datos que dependen de la persona sin ponerla en la llave, y una caché local no se entera de lo que cambia en otra instancia.

> [!ejercicio] Retos
>
> 1. Agrega la caché `gruposDeLaEscuela` a `GrupoServicio.resumen()` y haz que la tire el mismo `ResumenEscucha`. ¿Hace falta otra prueba o basta ampliar la existente?
> 2. Escribe una prueba de que la entrada **caduca**: construye el `CaffeineCacheManager` con un `Ticker` falso para avanzar el reloj 6 minutos sin esperar.
> 3. Con `@Cacheable(sync = true)`, ¿qué evita cuando cien personas piden a la vez algo que no está en la caché?
> 4. Cachea «las materias que imparte una docente» **correctamente** (con la docente en la llave) y escribe la prueba de que dos docentes no se mezclan.
> 5. Si la escuela tuviera dos instancias, ¿qué cambiarías para que un alta en una tire la caché de las dos? Compara Redis con un evento por la base de datos (`LISTEN/NOTIFY`).

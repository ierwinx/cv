---
titulo: "La bitácora: quién hizo qué y cuándo"
resumen: "Cada alta, cambio, baja, captura e inicio de sesión queda registrado con su fecha, usuario e IP. Los servicios publican eventos y un componente los escucha: `ApplicationEventPublisher`, `@TransactionalEventListener` para anotar solo lo que se guardó, los eventos de Spring Security, `REQUIRES_NEW` y por qué una llamada dentro de la misma clase ignora `@Transactional`."
minutos: 30
orden: 8
---

Cuando una calificación aparece cambiada, la primera pregunta es "¿quién fue?". La **bitácora** responde: cada acción importante queda registrada con su fecha, el usuario, lo que hizo y desde qué IP. Y nadie, ni la dirección, puede modificarla desde el sistema.

La forma más directa sería que cada servicio llamara a la bitácora: `bitacora.registrar(...)` al final de `agregar`, de `actualizar`, de `guardar`… Funciona, pero mezcla dos responsabilidades (dar de alta a un alumno y llevar registros) y obliga a cada servicio a conocer la bitácora. Spring tiene una herramienta mejor para esto: los **eventos**.

## Eventos: "pasó esto"

Un evento es un objeto que dice que algo pasó. Quien lo **publica** no sabe quién lo escucha (puede ser nadie, uno o diez componentes); quien lo **escucha** no sabe quién lo publicó. El evento de la escuela es un *record* sencillo:

```java title="src/main/java/com/tunombre/escuela/bitacora/Cambio.java" en="escuela@l08"
package com.tunombre.escuela.bitacora;

/**
 * Un evento de la aplicación: "pasó esto". Los servicios lo publican y no saben quién lo escucha;
 * la bitácora lo escucha y lo guarda.
 */
public record Cambio(Accion accion, String detalle) {
}
```

Las acciones posibles son un `enum`, con una descripción para la página:

```java title="src/main/java/com/tunombre/escuela/bitacora/Accion.java" en="escuela@l08"
package com.tunombre.escuela.bitacora;

/** Lo que queda en la bitácora. En la base se guarda el nombre de la constante. */
public enum Accion {
    INICIO_SESION("Inició sesión"),
    INICIO_FALLIDO("Intento de inicio fallido"),
    ALTA_ALUMNO("Alta de alumno"),
    CAMBIO_ALUMNO("Cambio de alumno"),
    BAJA_ALUMNO("Baja de alumno"),
    ALTA_DOCENTE("Alta de docente"),
    ASIGNACION("Grupo asignado"),
    QUITA_ASIGNACION("Grupo quitado"),
    CAPTURA("Captura de calificaciones");

    private final String descripcion;

    Accion(String descripcion) {
        this.descripcion = descripcion;
    }

    public String getDescripcion() {
        return descripcion;
    }
}
```

La entidad `RegistroBitacora` cambia su campo `accion` de `String` a `Accion`, con `@Enumerated(EnumType.STRING)`: en la base se sigue guardando el texto (`ALTA_ALUMNO`), así que el esquema no cambia.

Para publicar, los servicios reciben un **`ApplicationEventPublisher`** (Spring lo inyecta, como cualquier otro *bean*) y llaman a `publishEvent`:

```java title="src/main/java/com/tunombre/escuela/servicio/AlumnoServicio.java" en="escuela@l08" fragmento
@Transactional
public Alumno agregar(AlumnoFormulario datos) {
    if (repositorio.existsByMatricula(datos.matricula())) {
        throw new MatriculaRepetidaException(datos.matricula());
    }
    Alumno alumno = repositorio.save(new Alumno(datos.matricula(), datos.nombre().strip(),
            datos.apellidos().strip(), datos.fechaNacimiento(), datos.grado(), datos.grupo()));
    eventos.publishEvent(new Cambio(Accion.ALTA_ALUMNO, descripcion(alumno)));
    return alumno;
}
```

`descripcion(alumno)` es un método privado del servicio que arma el texto `A-001 Ana López García (1° A)`.

Al cambiar a un alumno, la descripción de **antes** se guarda antes de modificarlo, así la bitácora dice qué cambió: `A-013 Pablo Ortiz Vega (2° B) → A-013 Pablo Ortiz Vega (3° B)`. `DocenteServicio` y `CalificacionServicio` publican sus eventos de la misma forma.

## Escuchar: solo lo que se guardó

```java title="src/main/java/com/tunombre/escuela/bitacora/BitacoraEscucha.java" en="escuela@l08"
package com.tunombre.escuela.bitacora;

import org.springframework.context.event.EventListener;
import org.springframework.security.authentication.event.AbstractAuthenticationFailureEvent;
import org.springframework.security.authentication.event.AuthenticationSuccessEvent;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

/** Escucha lo que pasa en la aplicación y lo anota en la bitácora. */
@Component
public class BitacoraEscucha {

    private final BitacoraServicio bitacora;

    public BitacoraEscucha(BitacoraServicio bitacora) {
        this.bitacora = bitacora;
    }

    /**
     * Un cambio se anota solo si su transacción se confirmó (AFTER_COMMIT, el valor por omisión):
     * si el alta de un alumno falla y se deshace, en la bitácora no aparece.
     */
    @TransactionalEventListener
    public void alCambiar(Cambio cambio) {
        bitacora.registrar(cambio.accion(), cambio.detalle());
    }

    /** Spring Security publica estos eventos cada vez que alguien intenta iniciar sesión. */
    @EventListener
    public void alIniciarSesion(AuthenticationSuccessEvent evento) {
        bitacora.registrar(evento.getAuthentication().getName(), Accion.INICIO_SESION, "Entró al sistema");
    }

    @EventListener
    public void alFallarElInicio(AbstractAuthenticationFailureEvent evento) {
        // Sin usuario: nadie inició sesión. El correo que se intentó va en el detalle
        bitacora.registrar(null, Accion.INICIO_FALLIDO, "Con el correo " + evento.getAuthentication().getName());
    }
}
```

Hay dos formas de escuchar:

- **`@EventListener`**: el método se ejecuta en cuanto se publica el evento, en el mismo hilo.
- **`@TransactionalEventListener`**: el método espera a que **termine la transacción** de quien publicó, y por omisión solo corre si se confirmó (`AFTER_COMMIT`). Si el alta del alumno falla después de publicar el evento (la matrícula choca con la restricción `UNIQUE` en el último momento, por ejemplo), la transacción se deshace y el registro **no** aparece en la bitácora. Es exactamente lo que queremos: la bitácora dice lo que pasó, no lo que se intentó.

Los cambios de la aplicación usan el segundo. Los inicios de sesión usan el primero, porque no hay transacción: son eventos que **publica Spring Security** cada vez que alguien intenta entrar, `AuthenticationSuccessEvent` si lo logró y una subclase de `AbstractAuthenticationFailureEvent` si no. No hay que tocar la configuración de seguridad para escucharlos.

> [!nota] Un intento fallido no tiene usuario
>
> En un inicio fallido, el "usuario" de la bitácora queda vacío: nadie inició sesión. El correo que se intentó va en el detalle. Si muchos intentos fallidos llegan de la misma IP, alguien está probando contraseñas.

## Guardar el registro

```java title="src/main/java/com/tunombre/escuela/bitacora/BitacoraServicio.java" en="escuela@l08"
package com.tunombre.escuela.bitacora;

import com.tunombre.escuela.modelo.RegistroBitacora;
import com.tunombre.escuela.repositorio.BitacoraRepositorio;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Clock;
import java.time.Instant;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

@Service
@Transactional(readOnly = true)
public class BitacoraServicio {

    private static final int POR_PAGINA = 20;

    private final BitacoraRepositorio repositorio;
    private final Clock reloj;

    public BitacoraServicio(BitacoraRepositorio repositorio, Clock reloj) {
        this.repositorio = repositorio;
        this.reloj = reloj;
    }

    /** Guarda un registro a nombre del usuario que inició sesión, con la IP de la petición en curso. */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrar(Accion accion, String detalle) {
        Authentication autenticacion = SecurityContextHolder.getContext().getAuthentication();
        registrar(autenticacion == null ? null : autenticacion.getName(), accion, detalle);
    }

    /**
     * REQUIRES_NEW: en su propia transacción, de escritura (la clase dice readOnly). Así el registro se guarda
     * aunque quien lo pide no tenga transacción (un inicio de sesión) o la suya ya haya terminado (un evento
     * después del commit). Las dos versiones llevan la anotación: cuando una llama a la otra dentro de la
     * misma clase, la llamada no pasa por el proxy de Spring y la anotación de la segunda se ignora.
     */
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void registrar(String usuario, Accion accion, String detalle) {
        repositorio.save(new RegistroBitacora(Instant.now(reloj), usuario, accion, recortar(detalle), ipActual()));
    }

    /** Lo más nuevo primero, filtrado por usuario (parte del correo) y acción, si llegan. */
    public Page<RegistroBitacora> buscar(String usuario, Accion accion, int pagina) {
        Specification<RegistroBitacora> consulta = Specification.unrestricted();
        if (usuario != null && !usuario.isBlank()) {
            String patron = "%" + usuario.strip().toLowerCase() + "%";
            consulta = consulta.and((r, q, cb) -> cb.like(cb.lower(r.get("usuario")), patron));
        }
        if (accion != null) {
            consulta = consulta.and((r, q, cb) -> cb.equal(r.get("accion"), accion));
        }
        return repositorio.findAll(consulta, PageRequest.of(pagina, POR_PAGINA, Sort.by("fecha").descending()));
    }

    /** La IP de quien hizo la petición, o null si no hay petición (una tarea programada, por ejemplo). */
    private static String ipActual() {
        if (RequestContextHolder.getRequestAttributes() instanceof ServletRequestAttributes atributos) {
            HttpServletRequest peticion = atributos.getRequest();
            return peticion.getRemoteAddr();
        }
        return null;
    }

    private static String recortar(String texto) {
        return texto.length() <= 500 ? texto : texto.substring(0, 497) + "...";
    }
}
```

**El usuario y la IP salen de la petición en curso**, no los pasa quien registra. `SecurityContextHolder` da quién inició sesión (lo viste en la lección 6), y **`RequestContextHolder`** da la petición HTTP actual desde cualquier parte del código; si no hay petición (una tarea programada, por ejemplo), devuelve `null`. `getRemoteAddr()` es la IP de quien se conectó.

**`REQUIRES_NEW`** abre una transacción **nueva**, aparte de la que haya. Hace falta por dos razones:

- La clase dice `@Transactional(readOnly = true)`: sin la anotación en el método, `save` correría en modo solo lectura.
- Un `@TransactionalEventListener` corre **después** del *commit*: la transacción del servicio ya terminó, y un `save` sin transacción propia no se guardaría.

> [!aviso] Las llamadas dentro de la misma clase no pasan por Spring
>
> `@Transactional` funciona porque Spring no te da el `BitacoraServicio` que escribiste, sino un **proxy**: un objeto que lo envuelve, abre la transacción, llama a tu método y la cierra. Pero cuando `registrar(accion, detalle)` llama a `registrar(usuario, accion, detalle)` **dentro de la misma clase**, la llamada va directo al objeto, sin pasar por el proxy, y la anotación del segundo método **se ignora**. Por eso los dos métodos llevan `@Transactional(propagation = REQUIRES_NEW)`. Es uno de los errores más comunes con Spring: si una anotación "no hace nada", revisa si el método se llama desde la misma clase.

`recortar` asegura que el detalle quepa en la columna (`VARCHAR(500)`).

## Ver la bitácora

Las fechas se guardan en UTC (`Instant`, `TIMESTAMPTZ`), pero la dirección quiere verlas en su hora. La zona va en la configuración, como `ZoneId`:

```properties title="src/main/resources/application.properties" en="escuela@l08" fragmento
# Para mostrar las fechas de la bitácora (en la base se guardan en UTC)
escuela.zona-horaria=America/Mexico_City
```

Spring convierte el texto `America/Mexico_City` a `ZoneId` solo, al leer `EscuelaPropiedades`. La búsqueda usa *Specifications*, como la de alumnos, así que el repositorio extiende `JpaSpecificationExecutor<RegistroBitacora>`. El controlador:

```java title="src/main/java/com/tunombre/escuela/controlador/BitacoraControlador.java" en="escuela@l08"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.bitacora.Accion;
import com.tunombre.escuela.bitacora.BitacoraServicio;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

/** Solo la dirección (SeguridadConfig: /bitacora/**). */
@Controller
@RequestMapping("/bitacora")
public class BitacoraControlador {

    private final BitacoraServicio bitacora;

    public BitacoraControlador(BitacoraServicio bitacora) {
        this.bitacora = bitacora;
    }

    @GetMapping
    public String lista(@RequestParam(required = false) String usuario,
                        @RequestParam(required = false) Accion accion,
                        @RequestParam(defaultValue = "0") int pagina, Model modelo) {
        modelo.addAttribute("pagina", bitacora.buscar(usuario, accion, pagina));
        modelo.addAttribute("usuario", usuario);
        modelo.addAttribute("accion", accion);
        modelo.addAttribute("acciones", Accion.values());
        return "bitacora/lista";
    }
}
```

`Accion` como parámetro funciona sin hacer nada: Spring convierte `?accion=CAPTURA` en `Accion.CAPTURA`. Si llega un valor que no existe, responde 400.

```html title="src/main/resources/templates/bitacora/lista.html" en="escuela@l08" fragmento
<main>
    <h1>Bitácora</h1>

    <form method="get" class="filtros">
        <input name="usuario" th:value="${usuario}" placeholder="Correo del usuario" aria-label="Usuario">
        <select name="accion" aria-label="Acción">
            <option value="">Todas las acciones</option>
            <option th:each="a : ${acciones}" th:value="${a}" th:text="${a.descripcion}"
                    th:selected="${a == accion}">Inició sesión</option>
        </select>
        <button>Filtrar</button>
        <a th:href="@{/bitacora}">Limpiar</a>
    </form>

    <p th:unless="${pagina.hasContent()}" class="vacio">No hay registros.</p>

    <table th:if="${pagina.hasContent()}">
        <thead><tr><th>Fecha</th><th>Usuario</th><th>Acción</th><th>Detalle</th><th>IP</th></tr></thead>
        <tbody>
            <tr th:each="r : ${pagina.content}">
                <td th:text="${#temporals.format(r.fecha.atZone(escuela.zonaHoraria), 'd MMM yyyy HH:mm:ss')}">11 dic 2026 10:00:00</td>
                <td th:text="${r.usuario} ?: '—'">direccion@escuela.local</td>
                <td th:text="${r.accion.descripcion}">Inició sesión</td>
                <td th:text="${r.detalle}">Entró al sistema</td>
                <td th:text="${r.ip}">127.0.0.1</td>
            </tr>
        </tbody>
    </table>

    <nav class="paginas" th:if="${pagina.totalPages > 1}">
        <a th:if="${pagina.hasPrevious()}"
           th:href="@{/bitacora(pagina=${pagina.number - 1}, usuario=${usuario}, accion=${accion})}">← Más recientes</a>
        <span th:text="|Página ${pagina.number + 1} de ${pagina.totalPages}|">Página 1 de 2</span>
        <a th:if="${pagina.hasNext()}"
           th:href="@{/bitacora(pagina=${pagina.number + 1}, usuario=${usuario}, accion=${accion})}">Más antiguos →</a>
    </nav>
</main>
```

`r.fecha.atZone(escuela.zonaHoraria)` convierte el `Instant` en la hora de la escuela, y `#temporals.format` le da formato. `/bitacora/**` se agrega a las rutas de la dirección en `SeguridadConfig`, y el menú tiene un enlace "Bitácora" solo para ella.

## Probarlo

```consola
$ ./entrar.sh lucia.mendez@escuela.local equivocada
302 http://localhost:8080/login?error
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -d "_csrf=$(./csrf.sh)&materia=CIVICA&periodo=1&renglones[0].alumnoId=1&renglones[0].calificacion=9" http://localhost:8080/calificaciones/1/A
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -d "_csrf=$(./csrf.sh)&matricula=A-013&nombre=Pablo&apellidos=Ortiz Vega&fechaNacimiento=2019-05-02&grado=2&grupo=B" http://localhost:8080/alumnos/nuevo
$ curl -s -b galletas.txt -o /dev/null -d "_csrf=$(./csrf.sh)&matricula=A-013&nombre=Pablo&apellidos=Ortiz Vega&fechaNacimiento=2019-05-02&grado=3&grupo=B" http://localhost:8080/alumnos/13/editar
$ psql -h localhost -U curso -d escuela -c "SELECT to_char(fecha AT TIME ZONE 'America/Mexico_City', 'HH24:MI:SS') AS hora, usuario, accion, detalle, ip FROM bitacora ORDER BY id"
   hora   |          usuario           |     accion     |                            detalle                            |       ip
----------+----------------------------+----------------+---------------------------------------------------------------+-----------------
 11:03:57 |                            | INICIO_FALLIDO | Con el correo lucia.mendez@escuela.local                      | 0:0:0:0:0:0:0:1
 11:03:57 | lucia.mendez@escuela.local | INICIO_SESION  | Entró al sistema                                              | 0:0:0:0:0:0:0:1
 11:03:58 | lucia.mendez@escuela.local | CAPTURA        | 1° A, Formación cívica y ética, periodo 1: 1 calificaciones   | 0:0:0:0:0:0:0:1
 11:03:58 | direccion@escuela.local    | INICIO_SESION  | Entró al sistema                                              | 0:0:0:0:0:0:0:1
 11:03:58 | direccion@escuela.local    | ALTA_ALUMNO    | A-013 Pablo Ortiz Vega (2° B)                                 | 0:0:0:0:0:0:0:1
 11:03:58 | direccion@escuela.local    | CAMBIO_ALUMNO  | A-013 Pablo Ortiz Vega (2° B) → A-013 Pablo Ortiz Vega (3° B) | 0:0:0:0:0:0:0:1
(6 filas)
$ curl -s -b galletas.txt "http://localhost:8080/bitacora?accion=CAPTURA" | grep -A4 "<tr>" | grep "<td>"
                    <td>11 dic 2026 11:03:58</td>
                    <td>lucia.mendez@escuela.local</td>
                    <td>Captura de calificaciones</td>
                    <td>1° A, Formación cívica y ética, periodo 1: 1 calificaciones</td>
```

La IP `0:0:0:0:0:0:0:1` es `localhost` en IPv6: `curl` se conectó desde la misma máquina.

> [!consejo] Detrás de un proxy, la IP es la del proxy
>
> En producción, la aplicación suele estar detrás de nginx o Caddy, y `getRemoteAddr()` daría siempre la IP del proxy. Con `server.request.header.forwarded.strategy=web-server` (que pondrás en el perfil de producción en la lección 11), Tomcat toma la IP real del encabezado `X-Forwarded-For` que agrega el proxy.

> [!resumen] En resumen
>
> Los servicios publican eventos (`ApplicationEventPublisher.publishEvent`) sin saber quién los escucha. `@EventListener` reacciona en el momento; `@TransactionalEventListener` espera a que la transacción se confirme, así que solo se anota lo que de verdad se guardó. Spring Security publica sus propios eventos de inicio de sesión. El usuario y la IP salen de `SecurityContextHolder` y `RequestContextHolder`. `REQUIRES_NEW` da a cada registro su propia transacción, y como las llamadas dentro de una misma clase no pasan por el proxy de Spring, la anotación va en los dos métodos. Las fechas se guardan en UTC y se muestran en la zona de la escuela.

> [!ejercicio] Practica
>
> 1. Haz que la baja de un docente (si la hiciste en la lección 6) quede en la bitácora.
> 2. Agrega a la página de inicio de la dirección los últimos cinco registros de la bitácora.
> 3. Cambia `@TransactionalEventListener` por `@EventListener` en `alCambiar`, da de alta a un alumno con una matrícula repetida (desde `psql` crea antes uno con esa matrícula, para que solo la base lo detecte) y mira qué queda en la bitácora. Después regrésalo.

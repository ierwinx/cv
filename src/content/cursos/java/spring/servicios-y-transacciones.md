---
titulo: "Servicios y transacciones"
resumen: "Con `@Transactional`, varias escrituras se hacen todas o ninguna. Transacciones de solo lectura, el *dirty checking* de JPA (cambiar una entidad sin llamar a `save`), consultas de modificación con `@Modifying`, cuándo se deshace una transacción y la trampa de llamar un método del mismo objeto."
minutos: 22
orden: 13
---

En el módulo de bases de datos registraste un periodo escolar con `setAutoCommit(false)`, `commit()` y `rollback()`: varias sentencias que debían hacerse **todas o ninguna**. Con Spring, eso es una anotación. En esta lección la usarás para una operación nueva, **fusionar grupos**, y verás de paso por qué editar un contacto hacía dos `select`.

## `@Transactional`

Un método anotado con **`@Transactional`** corre dentro de una transacción:

1. Antes de que empiece el método, Spring toma una conexión del *pool* y hace el equivalente a `setAutoCommit(false)`.
2. Todo lo que hagan los repositorios dentro del método usa **esa misma** conexión.
3. Si el método termina bien, `commit()`. Si lanza una excepción (no comprobada), `rollback()`.

¿Cómo lo logra, si tú no escribiste nada de eso? Spring no te da tu objeto `GrupoServicio` tal cual: te da un **proxy**, un objeto que envuelve al tuyo, abre la transacción, llama a tu método y la cierra. Es la misma idea que el proxy de `LAZY` de la lección anterior.

## Fusionar grupos

Fusionar el grupo Amigos con Trabajo son dos escrituras: pasar los contactos de Amigos a Trabajo y borrar Amigos. Si la segunda falla, quedaría un grupo Amigos vacío… o peor, si fallara al revés, contactos apuntando a un grupo borrado. Va en un servicio propio:

```java title="src/main/java/com/tunombre/agenda/servicio/GrupoServicio.java" en="agenda@l13"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.modelo.Grupo;
import com.tunombre.agenda.modelo.GrupoConTotal;
import com.tunombre.agenda.repositorio.ContactoRepositorio;
import com.tunombre.agenda.repositorio.GrupoRepositorio;
import java.util.List;
import java.util.NoSuchElementException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class GrupoServicio {

    private final GrupoRepositorio grupos;
    private final ContactoRepositorio contactos;

    public GrupoServicio(GrupoRepositorio grupos, ContactoRepositorio contactos) {
        this.grupos = grupos;
        this.contactos = contactos;
    }

    public List<GrupoConTotal> conTotales() {
        return grupos.conTotales();
    }

    /**
     * Pasa todos los contactos del grupo origen al destino y borra el origen.
     * Son dos escrituras: o se hacen las dos, o ninguna.
     */
    @Transactional
    public Fusion fusionar(Long origenId, Long destinoId) {
        if (origenId.equals(destinoId)) {
            throw new IllegalArgumentException("Un grupo no se puede fusionar consigo mismo");
        }
        Grupo origen = buscar(origenId);
        Grupo destino = buscar(destinoId);
        int movidos = contactos.moverDeGrupo(origen, destino);
        grupos.delete(origen);
        return new Fusion(origen.getNombre(), destino.getNombre(), movidos);
    }

    private Grupo buscar(Long id) {
        return grupos.findById(id).orElseThrow(() -> new NoSuchElementException("No existe el grupo " + id));
    }

    public record Fusion(String origen, String destino, int movidos) {}
}
```

- **`@Transactional(readOnly = true)` en la clase**: todos sus métodos públicos corren en una transacción de **solo lectura**. Hibernate se ahorra revisar cambios al terminar, y PostgreSQL rechaza cualquier escritura por error.
- **`@Transactional` en `fusionar`**: la anotación del método gana sobre la de la clase. Esta sí escribe.
- Las validaciones (fusionar un grupo consigo mismo, un `id` que no existe) lanzan excepciones antes de escribir nada.
- `Fusion` es un *record* **anidado**: solo tiene sentido como resultado de este método, así que vive dentro de la clase (`GrupoServicio.Fusion`).

Pasar los contactos de un grupo a otro es una sola sentencia `UPDATE`, que se escribe en el repositorio con **`@Modifying`**:

```java title="src/main/java/com/tunombre/agenda/repositorio/ContactoRepositorio.java" en="agenda@l13" fragmento
@Modifying
@Query("UPDATE Contacto c SET c.grupo = :destino WHERE c.grupo = :origen")
int moverDeGrupo(Grupo origen, Grupo destino);
```

`@Query` sirve también para `UPDATE` y `DELETE` en JPQL; `@Modifying` le avisa a Spring Data que la consulta modifica datos y que devuelva cuántas filas cambió. Una consulta `@Modifying` **exige** una transacción de escritura: sin `@Transactional`, falla.

## La página de grupos

```java title="src/main/java/com/tunombre/agenda/controlador/GrupoControlador.java" en="agenda@l13"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.servicio.GrupoServicio;
import java.util.NoSuchElementException;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequestMapping("/grupos")
public class GrupoControlador {

    private final GrupoServicio grupos;

    public GrupoControlador(GrupoServicio grupos) {
        this.grupos = grupos;
    }

    @GetMapping
    public String lista(Model modelo) {
        modelo.addAttribute("grupos", grupos.conTotales());
        return "grupos/lista";
    }

    @PostMapping("/{id}/fusionar")
    public String fusionar(@PathVariable Long id, @RequestParam Long destino, RedirectAttributes redireccion) {
        try {
            GrupoServicio.Fusion fusion = grupos.fusionar(id, destino);
            redireccion.addFlashAttribute("aviso", "Se pasaron %d contactos de %s a %s"
                    .formatted(fusion.movidos(), fusion.origen(), fusion.destino()));
        } catch (IllegalArgumentException | NoSuchElementException e) {
            redireccion.addFlashAttribute("aviso", e.getMessage());
        }
        return "redirect:/grupos";
    }
}
```

El controlador no sabe nada de transacciones: llama al servicio y traduce el resultado (o el error) en un aviso. Las transacciones van **en los servicios**, porque son ellos los que saben qué operaciones deben ir juntas.

```html title="src/main/resources/templates/grupos/lista.html" en="agenda@l13"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Grupos')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1>Grupos</h1>
    <p th:replace="~{fragmentos :: aviso}"></p>

    <table>
        <thead>
            <tr><th>Grupo</th><th>Contactos</th><th>Fusionar con…</th></tr>
        </thead>
        <tbody>
            <tr th:each="grupo : ${grupos}">
                <td th:text="${grupo.nombre}">Familia</td>
                <td th:text="${grupo.total}">3</td>
                <td>
                    <form method="post" th:action="@{/grupos/{id}/fusionar(id=${grupo.id})}" class="en-linea">
                        <select name="destino">
                            <option th:each="otro : ${grupos}" th:unless="${otro.id == grupo.id}"
                                    th:value="${otro.id}" th:text="${otro.nombre}">Trabajo</option>
                        </select>
                        <button>Fusionar</button>
                    </form>
                </td>
            </tr>
        </tbody>
    </table>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

Cada fila tiene un pequeño formulario con los **otros** grupos (`th:unless="${otro.id == grupo.id}"`). El menú ganó el enlace "Grupos", y `InicioControlador` ahora pide los totales a `GrupoServicio`.

```consola
$ curl -s http://localhost:8080/grupos | grep -E '<td>[A-Za-z0-9]+</td>'
                <td>Amigos</td>
                <td>3</td>
                <td>Familia</td>
                <td>3</td>
                <td>Trabajo</td>
                <td>4</td>
$ curl -s -c galletas.txt -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "destino=2" http://localhost:8080/grupos/3/fusionar
302 http://localhost:8080/grupos
$ curl -s -b galletas.txt http://localhost:8080/grupos | grep -E 'class="aviso"|<td>[A-Za-z0-9]+</td>'
    <p class="aviso">Se pasaron 3 contactos de Amigos a Trabajo</p>
                <td>Familia</td>
                <td>3</td>
                <td>Trabajo</td>
                <td>7</td>
$ curl -s -c galletas.txt -o /dev/null -d "destino=2" http://localhost:8080/grupos/2/fusionar
$ curl -s -b galletas.txt http://localhost:8080/grupos | grep 'class="aviso"'
    <p class="aviso">Un grupo no se puede fusionar consigo mismo</p>
```

Y el SQL de la fusión: los dos `select` de los grupos, el `update` y el `delete`, en una sola transacción:

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T15:52:36.257-06:00 DEBUG 25736 --- [agenda] [omcat-handler-2] org.hibernate.SQL                        : select g1_0.id,g1_0.nombre from grupos g1_0 where g1_0.id=?
2026-12-10T15:52:36.265-06:00 DEBUG 25736 --- [agenda] [omcat-handler-2] org.hibernate.SQL                        : select g1_0.id,g1_0.nombre from grupos g1_0 where g1_0.id=?
2026-12-10T15:52:36.276-06:00 DEBUG 25736 --- [agenda] [omcat-handler-2] org.hibernate.SQL                        : update contactos c1_0 set grupo_id=? where c1_0.grupo_id=?
2026-12-10T15:52:36.285-06:00 DEBUG 25736 --- [agenda] [omcat-handler-2] org.hibernate.SQL                        : delete from grupos where id=?
```

## El experimento: una falla a la mitad

¿De verdad se deshace? Prueba esto: en `fusionar`, entre el `update` y el `delete`, lanza una excepción a propósito:

```java
int movidos = contactos.moverDeGrupo(origen, destino);
if (movidos > 0) {
    throw new IllegalStateException("¡Falla a la mitad de la fusión!");
}
grupos.delete(origen);
```

Arranca con la base de datos recién creada y fusiona Amigos con Trabajo:

```consola
$ curl -s -o /dev/null -w "%{http_code}\n" -d "destino=2" http://localhost:8080/grupos/3/fusionar
500
$ psql -h localhost -U curso -d agenda -c "SELECT g.nombre, count(c.id) FROM grupos g LEFT JOIN contactos c ON c.grupo_id = g.id GROUP BY g.nombre ORDER BY g.nombre"
 nombre  | count
---------+-------
 Amigos  |     3
 Familia |     3
 Trabajo |     4
(3 filas)
```

En el registro se ve que el `update` **sí se ejecutó**:

```texto
select g1_0.id,g1_0.nombre from grupos g1_0 where g1_0.id=?
select g1_0.id,g1_0.nombre from grupos g1_0 where g1_0.id=?
update contactos c1_0 set grupo_id=? where c1_0.grupo_id=?
java.lang.IllegalStateException: ¡Falla a la mitad de la fusión!
```

…y aun así Amigos conserva sus tres contactos: la excepción salió del método, Spring hizo `rollback()` y el `update` se deshizo. Quita la línea de prueba antes de seguir.

## Los servicios de contactos

`ContactoServicio` también se vuelve transaccional:

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l13"
package com.tunombre.agenda.servicio;

import com.tunombre.agenda.config.AgendaPropiedades;
import com.tunombre.agenda.formulario.ContactoFormulario;
import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.modelo.Grupo;
import com.tunombre.agenda.repositorio.ContactoRepositorio;
import com.tunombre.agenda.repositorio.GrupoRepositorio;
import java.time.Clock;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ContactoServicio {

    private final ContactoRepositorio repositorio;
    private final GrupoRepositorio grupos;
    private final AgendaPropiedades propiedades;
    private final Clock reloj;

    public ContactoServicio(ContactoRepositorio repositorio, GrupoRepositorio grupos,
                            AgendaPropiedades propiedades, Clock reloj) {
        this.repositorio = repositorio;
        this.grupos = grupos;
        this.propiedades = propiedades;
        this.reloj = reloj;
    }

    public List<Contacto> listar() {
        return repositorio.findAllByOrderByNombre();
    }

    /** Una página de contactos (la primera es la 0), ordenados por nombre, opcionalmente filtrados. */
    public Page<Contacto> pagina(String buscar, int numero) {
        Pageable pagina = PageRequest.of(numero, propiedades.contactosPorPagina(), Sort.by("nombre"));
        if (buscar == null) {
            return repositorio.findAll(pagina);
        }
        return repositorio.findByNombreContainingIgnoreCase(buscar.strip(), pagina);
    }

    public List<Contacto> cumpleanerosDelMes() {
        return repositorio.cumpleanerosDelMes(LocalDate.now(reloj).getMonthValue());
    }

    public Optional<Contacto> porId(Long id) {
        return repositorio.findConGrupoById(id);
    }

    @Transactional
    public Contacto agregar(ContactoFormulario datos) {
        return repositorio.save(new Contacto(datos.nombre(), datos.telefono(), datos.correo(), datos.cumpleanos(),
                grupo(datos.grupoId())));
    }

    @Transactional
    public Optional<Contacto> actualizar(Long id, ContactoFormulario datos) {
        return repositorio.findById(id).map(contacto -> {
            contacto.setNombre(datos.nombre());
            contacto.setTelefono(datos.telefono());
            contacto.setCorreo(datos.correo());
            contacto.setCumpleanos(datos.cumpleanos());
            contacto.setGrupo(grupo(datos.grupoId()));
            return contacto;
        });
    }

    @Transactional
    public boolean eliminar(Long id) {
        if (!repositorio.existsById(id)) {
            return false;
        }
        repositorio.deleteById(id);
        return true;
    }

    public List<Grupo> grupos() {
        return grupos.findAllByOrderByNombre();
    }

    /** El grupo con ese id, o ninguno. getReferenceById no consulta: solo hace falta su id para guardar. */
    private Grupo grupo(Long id) {
        return id == null ? null : grupos.getReferenceById(id);
    }

    public long dominiosDeCorreo() {
        return repositorio.contarDominiosDeCorreo();
    }

    public long total() {
        return repositorio.count();
    }
}
```

Fíjate en `actualizar`: **ya no llama a `save`**. Dentro de una transacción, las entidades que lees están **administradas** (*managed*): Hibernate recuerda cómo estaban y, al hacer `commit`, compara. Si cambiaste algo con un *setter*, escribe el `UPDATE` él solo. Se llama ***dirty checking***.

Por eso antes había dos `select` al editar: sin transacción, el contacto que devolvía `findById` ya estaba "desconectado", y `save` tenía que volver a leerlo para saber qué cambió. Ahora:

```consola
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "nombre=Ana Pérez&telefono=222 123 4567&correo=ana@ejemplo.com&cumpleanos=1990-03-14&grupoId=" http://localhost:8080/contactos/1
302 http://localhost:8080/contactos/1
```

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T15:52:41.980-06:00 DEBUG 25786 --- [agenda] [omcat-handler-1] org.hibernate.SQL                        : select c1_0.id,c1_0.correo,c1_0.cumpleanos,c1_0.grupo_id,c1_0.nombre,c1_0.telefono from contactos c1_0 where c1_0.id=?
2026-12-10T15:52:42.001-06:00 DEBUG 25786 --- [agenda] [omcat-handler-1] org.hibernate.SQL                        : update contactos set correo=?,cumpleanos=?,grupo_id=?,nombre=?,telefono=? where id=?
```

Un `select` y un `update`. Y como `grupoId` llegó vacío (la opción "(Sin grupo)"), Spring lo convirtió en `null` y Ana se quedó sin grupo.

## Cuándo se deshace (y cuándo no)

- **Excepciones no comprobadas** (`RuntimeException` y sus hijas, como `IllegalStateException` o `DataIntegrityViolationException`): `rollback`.
- **Excepciones comprobadas** (`IOException`, o una tuya que extienda `Exception`): por omisión, ¡`commit`! Si quieres que también deshagan, `@Transactional(rollbackFor = Exception.class)`.
- Si **atrapas** la excepción dentro del método transaccional y no la vuelves a lanzar, Spring no se entera: `commit`.

## La trampa del proxy

Como la transacción la abre el proxy **al entrar** al bean, solo funciona cuando el método se llama **desde otro bean**. Si dentro de `GrupoServicio` un método sin `@Transactional` llama a `this.fusionar(…)`, la llamada no pasa por el proxy y **no hay transacción**. Lo mismo con métodos `private`: el proxy no puede interceptarlos.

La regla práctica: `@Transactional` en métodos **públicos** de los **servicios**, y que los controladores los llamen.

> [!consejo] ¿Por qué no `@Transactional` en el controlador?
>
> Funcionaría, pero mezcla responsabilidades: la transacción quedaría abierta mientras se arma la respuesta, y si mañana la misma operación se usa desde una API o una tarea programada, tendrías que repetirla. El servicio es el lugar donde vive "qué operaciones van juntas".

> [!resumen] En resumen
>
> `@Transactional` hace que todo un método use una conexión y una transacción: `commit` si termina bien, `rollback` con una excepción no comprobada (con las comprobadas, solo si lo pides con `rollbackFor`). Ponlo en los servicios: `@Transactional(readOnly = true)` en la clase y `@Transactional` en los métodos que escriben. Dentro de una transacción, las entidades leídas están administradas y sus cambios se guardan solos (*dirty checking*). `@Modifying` + `@Query` ejecuta `UPDATE` y `DELETE` en JPQL. Solo funciona llamando el método público desde otro bean.

> [!ejercicio] Practica
>
> 1. Agrega a `GrupoServicio` un método `renombrar(Long id, String nombre)` que cambie el nombre **sin llamar a `save`**. ¿Qué le falta a `Grupo`?
> 2. Haz el experimento de la falla con una excepción **comprobada** (crea `class FusionFallida extends Exception`). ¿Qué pasa con los contactos movidos? Arréglalo con `rollbackFor`.
> 3. Quita `@Transactional` de `fusionar` (deja el de la clase) e intenta fusionar. Lee el error: ¿qué tipo de transacción tenía el método?
> 4. Agrega en la página de grupos un botón para eliminar un grupo. ¿Qué pasa con sus contactos? (Pista: la migración `V3`.)

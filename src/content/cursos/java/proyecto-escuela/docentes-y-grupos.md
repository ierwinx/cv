---
titulo: "Docentes y grupos: cada quien ve lo suyo"
resumen: "La dirección da de alta a los docentes y les asigna grupos. Después, la regla más importante del sistema: un docente solo ve a los alumnos de sus grupos, en la lista (con una subconsulta `EXISTS` en una *Specification*) y en cada página (con `@PreAuthorize` y un componente de permisos propio)."
minutos: 30
orden: 6
---

Hasta ahora, la seguridad decidía por **rol**: la dirección entra a `/alumnos`, un docente no. Pero la regla real es más fina: un docente **sí** puede ver alumnos, solo que **los de sus grupos**. Eso ya no depende solo de quién eres, sino también de **qué dato** pides. Es lo que en seguridad se llama *autorización a nivel de datos*, y es donde más fallan los sistemas reales: esconder un enlace no basta si alguien puede escribir la dirección a mano.

## Los docentes

Primero, que la dirección pueda dar de alta a los docentes y asignarles grupos. Es un CRUD como el de alumnos, así que solo veremos lo nuevo.

El formulario de alta lleva una contraseña inicial, que la dirección le comunica al docente:

```java title="src/main/java/com/tunombre/escuela/formulario/DocenteFormulario.java" en="escuela@l06"
package com.tunombre.escuela.formulario;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** El alta de un docente: la dirección le da una contraseña inicial. */
public record DocenteFormulario(
        @NotBlank @Size(max = 120) String nombre,
        @NotBlank @Email @Size(max = 120) String correo,
        @NotBlank @Size(min = 8, max = 72, message = "debe tener entre 8 y 72 caracteres") String contrasena) {

    public static DocenteFormulario vacio() {
        return new DocenteFormulario(null, null, null);
    }
}
```

El repositorio de asignaciones, con las consultas que hacen falta. Fíjate en `existsByDocenteCorreoAndGradoAndGrupo`: Spring Data entiende que `DocenteCorreo` es "el `correo` del `docente`" y hace el `JOIN` solo:

```java title="src/main/java/com/tunombre/escuela/repositorio/AsignacionRepositorio.java" en="escuela@l06"
package com.tunombre.escuela.repositorio;

import com.tunombre.escuela.modelo.Asignacion;
import com.tunombre.escuela.modelo.Usuario;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AsignacionRepositorio extends JpaRepository<Asignacion, Long> {

    List<Asignacion> findByDocenteOrderByGradoAscGrupoAsc(Usuario docente);

    List<Asignacion> findByDocenteCorreoOrderByGradoAscGrupoAsc(String correo);

    boolean existsByDocenteAndGradoAndGrupo(Usuario docente, int grado, String grupo);

    boolean existsByDocenteCorreoAndGradoAndGrupo(String correo, int grado, String grupo);
}
```

El servicio:

```java title="src/main/java/com/tunombre/escuela/servicio/DocenteServicio.java" en="escuela@l06"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.formulario.DocenteFormulario;
import com.tunombre.escuela.modelo.Asignacion;
import com.tunombre.escuela.modelo.Rol;
import com.tunombre.escuela.modelo.Usuario;
import com.tunombre.escuela.repositorio.AsignacionRepositorio;
import com.tunombre.escuela.repositorio.UsuarioRepositorio;
import java.util.List;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class DocenteServicio {

    private final UsuarioRepositorio usuarios;
    private final AsignacionRepositorio asignaciones;
    private final PasswordEncoder codificador;

    public DocenteServicio(UsuarioRepositorio usuarios, AsignacionRepositorio asignaciones, PasswordEncoder codificador) {
        this.usuarios = usuarios;
        this.asignaciones = asignaciones;
        this.codificador = codificador;
    }

    public List<Usuario> listar() {
        return usuarios.findByRolOrderByNombre(Rol.DOCENTE);
    }

    public Usuario obtener(Long id) {
        return usuarios.findById(id)
                .filter(usuario -> usuario.getRol() == Rol.DOCENTE)
                .orElseThrow(() -> new NoEncontradoException("No existe el docente " + id));
    }

    /** Los grupos de un docente, en orden. */
    public List<Asignacion> grupos(Usuario docente) {
        return asignaciones.findByDocenteOrderByGradoAscGrupoAsc(docente);
    }

    public List<Asignacion> gruposDe(String correo) {
        return asignaciones.findByDocenteCorreoOrderByGradoAscGrupoAsc(correo);
    }

    @Transactional
    public Usuario agregar(DocenteFormulario datos) {
        String correo = datos.correo().strip().toLowerCase();
        if (usuarios.existsByCorreo(correo)) {
            throw new CorreoRepetidoException(correo);
        }
        return usuarios.save(new Usuario(correo, datos.nombre().strip(), codificador.encode(datos.contrasena()),
                Rol.DOCENTE));
    }

    /** Asigna un grupo al docente. Devuelve false si ya lo tenía. */
    @Transactional
    public boolean asignar(Long docenteId, int grado, String grupo) {
        Usuario docente = obtener(docenteId);
        if (asignaciones.existsByDocenteAndGradoAndGrupo(docente, grado, grupo)) {
            return false;
        }
        asignaciones.save(new Asignacion(docente, grado, grupo));
        return true;
    }

    @Transactional
    public Asignacion quitar(Long docenteId, Long asignacionId) {
        Asignacion asignacion = asignaciones.findById(asignacionId)
                .filter(a -> a.getDocente().getId().equals(docenteId))
                .orElseThrow(() -> new NoEncontradoException("No existe la asignación " + asignacionId));
        asignaciones.delete(asignacion);
        return asignacion;
    }
}
```

- `obtener` filtra por rol: `/docentes/1` no debe mostrar a la dirección aunque su `id` sea 1.
- `asignar` devuelve `false` si el docente ya tenía ese grupo, en lugar de chocar con la restricción `UNIQUE`.
- `quitar` revisa que la asignación sea **de ese docente**. Sin ese `filter`, alguien podría mandar `/docentes/1/grupos/7/quitar` y quitar la asignación 7 de otro docente. Es el mismo tipo de error que esta lección quiere evitar: confiar en un `id` que llega en la URL.

El controlador y las plantillas siguen el patrón de alumnos:

```java title="src/main/java/com/tunombre/escuela/controlador/DocenteControlador.java" en="escuela@l06"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.formulario.AsignacionFormulario;
import com.tunombre.escuela.formulario.DocenteFormulario;
import com.tunombre.escuela.modelo.Asignacion;
import com.tunombre.escuela.modelo.Usuario;
import com.tunombre.escuela.servicio.CorreoRepetidoException;
import com.tunombre.escuela.servicio.DocenteServicio;
import jakarta.validation.Valid;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

/** Solo la dirección llega aquí (SeguridadConfig: /docentes/**). */
@Controller
@RequestMapping("/docentes")
public class DocenteControlador {

    private final DocenteServicio docentes;

    public DocenteControlador(DocenteServicio docentes) {
        this.docentes = docentes;
    }

    @GetMapping
    public String lista(Model modelo) {
        modelo.addAttribute("docentes", docentes.listar());
        return "docentes/lista";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model modelo) {
        modelo.addAttribute("formulario", DocenteFormulario.vacio());
        return "docentes/formulario";
    }

    @PostMapping("/nuevo")
    public String agregar(@Valid @ModelAttribute("formulario") DocenteFormulario formulario, BindingResult errores,
                          RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            return "docentes/formulario";
        }
        try {
            Usuario docente = docentes.agregar(formulario);
            redireccion.addFlashAttribute("aviso", "Se dio de alta a " + docente.getNombre() + ". Ahora asígnale sus grupos.");
            return "redirect:/docentes/" + docente.getId();
        } catch (CorreoRepetidoException e) {
            errores.rejectValue("correo", "repetido", "ya pertenece a otro usuario");
            return "docentes/formulario";
        }
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model modelo) {
        Usuario docente = docentes.obtener(id);
        modelo.addAttribute("docente", docente);
        modelo.addAttribute("grupos", docentes.grupos(docente));
        modelo.addAttribute("asignacion", new AsignacionFormulario(null, null));
        return "docentes/detalle";
    }

    @PostMapping("/{id}/grupos")
    public String asignar(@PathVariable Long id, @Valid AsignacionFormulario asignacion, BindingResult errores,
                          RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            redireccion.addFlashAttribute("aviso", "Elige un grado y un grupo");
        } else if (docentes.asignar(id, asignacion.grado(), asignacion.grupo())) {
            redireccion.addFlashAttribute("aviso", "Se asignó " + asignacion.grado() + "° " + asignacion.grupo());
        } else {
            redireccion.addFlashAttribute("aviso", "Ya tenía ese grupo");
        }
        return "redirect:/docentes/" + id;
    }

    @PostMapping("/{id}/grupos/{asignacionId}/quitar")
    public String quitar(@PathVariable Long id, @PathVariable Long asignacionId, RedirectAttributes redireccion) {
        Asignacion quitada = docentes.quitar(id, asignacionId);
        redireccion.addFlashAttribute("aviso", "Se quitó " + quitada.getGradoYGrupo());
        return "redirect:/docentes/" + id;
    }
}
```

`@Valid AsignacionFormulario asignacion` no lleva `@ModelAttribute`: si un parámetro de un método de controlador no es un tipo simple, Spring supone que es un `@ModelAttribute`, con el nombre de la clase en minúsculas (`asignacionFormulario`). Aquí no se vuelve a mostrar el formulario con errores, así que el nombre no importa.

La página de un docente muestra sus grupos, un botón para quitar cada uno y un formulario para asignar otro:

```html title="src/main/resources/templates/docentes/detalle.html" en="escuela@l06"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza(${docente.nombre})}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <p><a th:href="@{/docentes}">← Docentes</a></p>
        <h1 th:text="${docente.nombre}">Lucía Méndez</h1>
        <p th:text="${docente.correo}">lucia@escuela.local</p>
        <p th:replace="~{fragmentos :: aviso}"></p>

        <h2>Sus grupos</h2>
        <p th:if="${grupos.isEmpty()}" class="vacio">No tiene grupos asignados.</p>
        <table th:unless="${grupos.isEmpty()}">
            <tbody>
                <tr th:each="a : ${grupos}">
                    <td th:text="${a.gradoYGrupo}">1° A</td>
                    <td>
                        <form method="post" class="en-linea"
                              th:action="@{/docentes/{id}/grupos/{a}/quitar(id=${docente.id}, a=${a.id})}">
                            <button class="peligro">Quitar</button>
                        </form>
                    </td>
                </tr>
            </tbody>
        </table>

        <form method="post" th:action="@{/docentes/{id}/grupos(id=${docente.id})}" th:object="${asignacion}" class="filtros">
            <select th:field="*{grado}" aria-label="Grado">
                <option value="">Grado…</option>
                <option th:each="g : ${#numbers.sequence(1, 6)}" th:value="${g}" th:text="|${g}°|">1°</option>
            </select>
            <select th:field="*{grupo}" aria-label="Grupo">
                <option value="">Grupo…</option>
                <option th:each="g : ${ {'A', 'B', 'C'} }" th:value="${g}" th:text="${g}">A</option>
            </select>
            <button>Asignar grupo</button>
        </form>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

`docentes/lista.html` y `docentes/formulario.html` son como las de alumnos (están en el código del proyecto).

## Que cada docente vea solo sus alumnos

Hay dos puertas por las que un docente podría ver a un alumno ajeno: la **lista** (`/alumnos`) y la **página** de un alumno (`/alumnos/5`). Cada una se cierra de forma distinta.

### La lista: un filtro más

En la lista no se puede responder "no tienes permiso": el docente sí puede verla, solo que con menos alumnos. Así que su búsqueda lleva siempre un filtro más, "de los grupos de este docente". Con *Specifications*, es una pieza nueva:

```java title="src/main/java/com/tunombre/escuela/repositorio/AlumnoEspecificaciones.java" en="escuela@l06" fragmento
    /** Solo los alumnos de los grupos asignados al docente con ese correo. */
    public static Specification<Alumno> deLosGruposDe(String correoDocente) {
        return (alumno, consulta, cb) -> {
            // EXISTS (SELECT 1 FROM asignaciones s WHERE s.docente.correo = ? AND s.grado = alumno.grado AND …)
            Subquery<Integer> asignado = consulta.subquery(Integer.class);
            Root<Asignacion> s = asignado.from(Asignacion.class);
            asignado.select(cb.literal(1)).where(
                    cb.equal(s.get("docente").get("correo"), correoDocente),
                    cb.equal(s.get("grado"), alumno.get("grado")),
                    cb.equal(s.get("grupo"), alumno.get("grupo")));
            return cb.exists(asignado);
        };
    }
}
```

Es una **subconsulta**: "el alumno, si existe (`EXISTS`) una asignación de este docente con el mismo grado y grupo que el alumno". La subconsulta usa columnas de la consulta de afuera (`alumno.get("grado")`), así que se evalúa para cada alumno. En SQL quedaría así:

```sql
SELECT * FROM alumnos a
WHERE EXISTS (SELECT 1 FROM asignaciones s JOIN usuarios u ON u.id = s.docente_id
              WHERE u.correo = ? AND s.grado = a.grado AND s.grupo = a.grupo)
ORDER BY a.apellidos, a.nombre
```

El servicio la agrega cuando le pasan el correo de un docente:

```java title="src/main/java/com/tunombre/escuela/servicio/AlumnoServicio.java" en="escuela@l06" fragmento
/**
 * Una página de alumnos que cumplen los filtros, por apellidos.
 * Si correoDocente no es null, solo de los grupos de ese docente.
 */
public Page<Alumno> buscar(FiltroAlumnos filtro, String correoDocente, int pagina) {
    Specification<Alumno> consulta = Specification.unrestricted();
    if (correoDocente != null) {
        consulta = consulta.and(deLosGruposDe(correoDocente));
    }
    if (filtro.tieneTexto()) {
        consulta = consulta.and(contiene(filtro.texto()));
    }
    if (filtro.grado() != null) {
        consulta = consulta.and(delGrado(filtro.grado()));
    }
    if (filtro.tieneGrupo()) {
        consulta = consulta.and(delGrupo(filtro.grupo()));
    }
    return repositorio.findAll(consulta, PageRequest.of(pagina, POR_PAGINA, Sort.by("apellidos", "nombre")));
```

Y el controlador decide, según quién pide, si pasa un correo o `null` (la dirección ve todo). Spring le pasa al método la **`Authentication`**, el usuario que inició sesión, con solo declararla como parámetro:

```java title="src/main/java/com/tunombre/escuela/controlador/AlumnoControlador.java" en="escuela@l06" fragmento
@GetMapping
public String lista(@ModelAttribute("filtro") FiltroAlumnos filtro,
                    @RequestParam(defaultValue = "0") int pagina,
                    Authentication usuario, Model modelo) {
    // Un docente solo encuentra a los alumnos de sus grupos
    modelo.addAttribute("pagina", alumnos.buscar(filtro, Permisos.docenteOTodos(usuario), pagina));
    return "alumnos/lista";
```

Lo importante: el filtro lo pone **el servidor**, a partir de la sesión. No depende de nada que mande el navegador, así que no hay forma de quitarlo desde la URL.

### Una página: `@PreAuthorize` con un componente propio

Para `/alumnos/5`, la respuesta correcta sí es "no tienes permiso" (403). La regla necesita consultar la base de datos ("¿el grupo de este alumno es de este docente?"), así que no cabe en el `SecurityFilterChain`, que solo ve la URL. Va en un componente propio:

```java title="src/main/java/com/tunombre/escuela/seguridad/Permisos.java" en="escuela@l06"
package com.tunombre.escuela.seguridad;

import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.repositorio.AsignacionRepositorio;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Las reglas de "quién puede ver qué" que dependen de los datos, no solo del rol.
 * Se usan en @PreAuthorize como @permisos.puedeVerGrupo(…).
 */
@Component("permisos")
public class Permisos {

    private final AsignacionRepositorio asignaciones;
    private final AlumnoRepositorio alumnos;

    public Permisos(AsignacionRepositorio asignaciones, AlumnoRepositorio alumnos) {
        this.asignaciones = asignaciones;
        this.alumnos = alumnos;
    }

    /** La dirección ve todos los grupos; un docente, solo los que tiene asignados. */
    public boolean puedeVerGrupo(int grado, String grupo) {
        Authentication usuario = SecurityContextHolder.getContext().getAuthentication();
        return esAdmin(usuario)
                || asignaciones.existsByDocenteCorreoAndGradoAndGrupo(usuario.getName(), grado, grupo);
    }

    /** Puede ver a un alumno quien puede ver su grupo. Si el alumno no existe, sí: que el controlador dé 404. */
    public boolean puedeVerAlumno(Long id) {
        return alumnos.findById(id)
                .map(alumno -> puedeVerGrupo(alumno.getGrado(), alumno.getGrupo()))
                .orElse(true);
    }

    public static boolean esAdmin(Authentication usuario) {
        return usuario.getAuthorities().stream().anyMatch(permiso -> permiso.getAuthority().equals("ROLE_ADMIN"));
    }

    /** El correo del docente para filtrar sus alumnos, o null si es la dirección (ve todo). */
    public static String docenteOTodos(Authentication usuario) {
        return esAdmin(usuario) ? null : usuario.getName();
    }
}
```

- `SecurityContextHolder.getContext().getAuthentication()` da el usuario de la petición actual desde cualquier parte del código.
- `@Component("permisos")` le da al *bean* un nombre fijo, para usarlo en la anotación de abajo.
- Si el alumno no existe, `puedeVerAlumno` dice que sí: así el controlador lo busca y responde 404, que es la respuesta correcta. Si dijera que no, un alumno inexistente daría 403.

Y en el controlador, la regla se pone sobre el método con **`@PreAuthorize`**:

```java title="src/main/java/com/tunombre/escuela/controlador/AlumnoControlador.java" en="escuela@l06" fragmento
@GetMapping("/{id}")
@PreAuthorize("@permisos.puedeVerAlumno(#id)")
public String detalle(@PathVariable Long id, Model modelo) {
    modelo.addAttribute("alumno", alumnos.obtener(id));
    return "alumnos/detalle";
```

`@PreAuthorize` recibe una expresión en SpEL (el lenguaje de expresiones de Spring) que se evalúa **antes** de ejecutar el método. Si da `false`, Spring Security responde 403 y el método nunca corre. En la expresión, **`@permisos`** es el *bean* con ese nombre, y **`#id`** es el parámetro `id` del método. Para que funcione, la configuración tiene `@EnableMethodSecurity` desde la lección 4.

### Las reglas por URL

Las demás rutas siguen siendo cosa de la dirección, y esas sí se resuelven por URL:

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l06" fragmento
.authorizeHttpRequests(reglas -> reglas
    .requestMatchers("/css/**", "/error", "/login").permitAll()
    .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
    .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN")
    // Lo que solo hace la dirección; ver alumnos lo deciden los controladores (Permisos)
    .requestMatchers("/docentes/**", "/alumnos/nuevo", "/alumnos/*/editar").hasRole("ADMIN")
    .requestMatchers(HttpMethod.POST, "/alumnos/**").hasRole("ADMIN")
    .anyRequest().authenticated())
```

`HttpMethod.POST` hace que la regla aplique solo a ese método: un docente puede **ver** `/alumnos/5` (GET), pero no puede mandar nada a `/alumnos/**` (dar de alta, editar o borrar). El orden importa: Spring Security usa la **primera** regla que coincide.

> [!aviso] Esconder no es proteger
>
> El menú muestra "Docentes" solo a la dirección (`sec:authorize`), y la página de un alumno muestra los botones de editar solo a la dirección. Eso es comodidad, no seguridad: la protección real son las reglas del `SecurityFilterChain` y los `@PreAuthorize`. Pruébalo siempre escribiendo las direcciones a mano, como en la sección de abajo.

## El inicio de cada docente

La página de inicio ahora depende del rol: la dirección ve los números de la escuela, y un docente, sus grupos:

```java title="src/main/java/com/tunombre/escuela/controlador/InicioControlador.java" en="escuela@l06"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.modelo.Rol;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.repositorio.CalificacionRepositorio;
import com.tunombre.escuela.repositorio.UsuarioRepositorio;
import com.tunombre.escuela.seguridad.Permisos;
import com.tunombre.escuela.servicio.AlumnoServicio;
import com.tunombre.escuela.servicio.DocenteServicio;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class InicioControlador {

    private final AlumnoRepositorio alumnos;
    private final UsuarioRepositorio usuarios;
    private final CalificacionRepositorio calificaciones;
    private final DocenteServicio docentes;
    private final AlumnoServicio alumnoServicio;

    public InicioControlador(AlumnoRepositorio alumnos, UsuarioRepositorio usuarios,
                             CalificacionRepositorio calificaciones, DocenteServicio docentes,
                             AlumnoServicio alumnoServicio) {
        this.alumnos = alumnos;
        this.usuarios = usuarios;
        this.calificaciones = calificaciones;
        this.docentes = docentes;
        this.alumnoServicio = alumnoServicio;
    }

    /** La dirección ve los números de la escuela; un docente, sus grupos. */
    @GetMapping("/")
    public String inicio(Authentication usuario, Model modelo) {
        if (Permisos.esAdmin(usuario)) {
            modelo.addAttribute("totalAlumnos", alumnos.count());
            modelo.addAttribute("totalDocentes", usuarios.countByRol(Rol.DOCENTE));
            modelo.addAttribute("totalCalificaciones", calificaciones.count());
            return "inicio";
        }
        var grupos = docentes.gruposDe(usuario.getName()).stream()
                .map(a -> new GrupoConAlumnos(a.getGrado(), a.getGrupo(),
                        alumnoServicio.contarDelGrupo(a.getGrado(), a.getGrupo())))
                .toList();
        modelo.addAttribute("grupos", grupos);
        return "inicio-docente";
    }

    /** Lo que muestra cada tarjeta de grupo. */
    public record GrupoConAlumnos(int grado, String grupo, long alumnos) {}
}
```

`GrupoConAlumnos` es un *record* anidado que existe solo para la plantilla: agrupa lo que muestra cada tarjeta.

```html title="src/main/resources/templates/inicio-docente.html" en="escuela@l06"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Mis grupos')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1>Mis grupos</h1>

        <p th:if="${grupos.isEmpty()}" class="vacio">
            Todavía no tienes grupos asignados. La dirección de la escuela te los asigna.
        </p>

        <div class="tarjetas">
            <div class="tarjeta" th:each="g : ${grupos}">
                <strong th:text="|${g.grado}° ${g.grupo}|">1° A</strong>
                <span th:text="|${g.alumnos} alumnos|">4 alumnos</span>
                <p><a th:href="@{/alumnos(grado=${g.grado}, grupo=${g.grupo})}">Ver alumnos</a></p>
            </div>
        </div>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

## Probarlo

Lucía (el docente con `id` 1) tiene 1° A y 1° B; Jorge, 2° A. El alumno con `id` 8, Héctor, es de 2° A:

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt http://localhost:8080/ | grep -E "<strong>|alumnos</span>"
                <strong>1° A</strong>
                <span>4 alumnos</span>
                <strong>1° B</strong>
                <span>3 alumnos</span>
$ curl -s -b galletas.txt http://localhost:8080/alumnos | grep -A2 "<td>A-" | grep "°"
                    <td>1° B</td>
                    <td>1° A</td>
                    <td>1° A</td>
                    <td>1° A</td>
                    <td>1° B</td>
                    <td>1° B</td>
                    <td>1° A</td>
$ curl -s -b galletas.txt "http://localhost:8080/alumnos?grado=2" | grep -c "<td>A-"
0
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/8
403
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/1
200
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/docentes
403
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" -d "_csrf=$(./csrf.sh)" http://localhost:8080/alumnos/1/eliminar
403
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "_csrf=$(./csrf.sh)&grado=2&grupo=A" http://localhost:8080/docentes/1/grupos
302 http://localhost:8080/docentes/1
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/8
200
```

Lucía ve sus dos grupos en el inicio y solo sus siete alumnos en la lista; aunque filtre por 2°, no aparece nadie. Héctor le da 403, Ana (la 1) sí la ve, y `/docentes` y dar de baja le dan 403. Cuando la dirección le asigna 2° A, ya puede ver a Héctor.

> [!resumen] En resumen
>
> Cuando la regla depende de los datos ("solo sus grupos"), no basta el rol. En las **listas**, el servidor agrega un filtro según el usuario de la sesión (aquí, una *Specification* con una subconsulta `EXISTS`). En las **páginas de un registro**, `@PreAuthorize("@permisos.puedeVerAlumno(#id)")` llama a un componente propio antes del método y responde 403 si da `false`. Las reglas que solo dependen de la URL y del método HTTP siguen en el `SecurityFilterChain`, en orden. Esconder enlaces es comodidad; la seguridad se prueba escribiendo las direcciones a mano.

> [!ejercicio] Practica
>
> 1. Agrega a `DocenteServicio` y al controlador la opción de **dar de baja** a un docente. ¿Qué pasa con sus asignaciones? ¿Y con lo que hizo, que en la lección 8 quedará en la bitácora?
> 2. En la página de un docente, muestra junto a cada grupo cuántos alumnos tiene.
> 3. Quita el `.filter(...)` de `DocenteServicio.quitar` y demuestra con `curl` el problema que evita.

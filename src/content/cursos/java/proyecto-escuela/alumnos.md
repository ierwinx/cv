---
titulo: "Alumnos: alta, cambios, baja y búsqueda"
resumen: "El primer CRUD del control escolar: una búsqueda con filtros opcionales armada con *Specifications* de Spring Data, páginas de 10 en 10 que conservan los filtros, un formulario que sirve para dar de alta y para editar, una matrícula que no se repite ni cambia, y páginas de error propias."
minutos: 30
orden: 5
---

La dirección necesita dar de alta, corregir y dar de baja a los alumnos, y encontrarlos rápido entre cientos. Por ahora, todo esto es solo para la dirección; en la lección siguiente los docentes podrán ver a los alumnos de sus grupos.

## Búsquedas con filtros opcionales

La lista tiene tres filtros: un texto (nombre, apellidos o matrícula), el grado y el grupo. Cualquiera puede venir vacío. Con los métodos derivados que conoces, harían falta ocho: `findByGrado`, `findByGradoAndGrupo`, `findByNombreContaining…`, uno por cada combinación. Con cuatro filtros serían dieciséis.

Para estos casos, Spring Data tiene las **Specifications**: piezas de consulta que se combinan con `and` y `or` según lo que llegue. Cada pieza es una *lambda* que recibe la entidad (`alumno`), la consulta y un `CriteriaBuilder` (`cb`), que fabrica las condiciones:

```java title="src/main/java/com/tunombre/escuela/repositorio/AlumnoEspecificaciones.java" en="escuela@l05"
package com.tunombre.escuela.repositorio;

import com.tunombre.escuela.modelo.Alumno;
import org.springframework.data.jpa.domain.Specification;

/** Piezas de consulta que se combinan según los filtros que lleguen. */
public final class AlumnoEspecificaciones {

    private AlumnoEspecificaciones() {}

    /** El nombre, los apellidos o la matrícula contienen el texto, sin importar mayúsculas. */
    public static Specification<Alumno> contiene(String texto) {
        String patron = "%" + texto.strip().toLowerCase() + "%";
        return (alumno, consulta, cb) -> cb.or(
                cb.like(cb.lower(alumno.get("nombre")), patron),
                cb.like(cb.lower(alumno.get("apellidos")), patron),
                cb.like(cb.lower(alumno.get("matricula")), patron));
    }

    public static Specification<Alumno> delGrado(int grado) {
        return (alumno, consulta, cb) -> cb.equal(alumno.get("grado"), grado);
    }

    public static Specification<Alumno> delGrupo(String grupo) {
        return (alumno, consulta, cb) -> cb.equal(alumno.get("grupo"), grupo);
    }
}
```

- `alumno.get("nombre")` es la columna; `cb.lower(...)`, la función `lower()` de SQL; `cb.like(...)`, el operador `LIKE`.
- `"%" + texto + "%"` busca el texto en cualquier parte. Va como **parámetro** de la consulta, nunca pegado al SQL: Hibernate usa sentencias preparadas, así que no hay inyección de SQL (repasa [Sentencias preparadas](/cursos/java/bases-de-datos/sentencias-preparadas.html)).
- La clase es `final` con constructor privado: solo guarda métodos estáticos, nadie necesita crear objetos de ella.

Para usarlas, el repositorio extiende también **`JpaSpecificationExecutor`**, que le agrega `findAll(Specification, Pageable)`:

```java title="src/main/java/com/tunombre/escuela/repositorio/AlumnoRepositorio.java" en="escuela@l05"
package com.tunombre.escuela.repositorio;

import com.tunombre.escuela.modelo.Alumno;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface AlumnoRepositorio extends JpaRepository<Alumno, Long>, JpaSpecificationExecutor<Alumno> {

    List<Alumno> findByGradoAndGrupoOrderByApellidosAscNombreAsc(int grado, String grupo);

    boolean existsByMatricula(String matricula);
}
```

Los filtros llegan en un *record*; Spring llena sus componentes con los parámetros de la URL (`?texto=…&grado=…&grupo=…`):

```java title="src/main/java/com/tunombre/escuela/formulario/FiltroAlumnos.java" en="escuela@l05"
package com.tunombre.escuela.formulario;

/** Los filtros de la lista de alumnos (?texto=…&grado=…&grupo=…). Cualquiera puede faltar. */
public record FiltroAlumnos(String texto, Integer grado, String grupo) {

    public boolean tieneTexto() {
        return texto != null && !texto.isBlank();
    }

    public boolean tieneGrupo() {
        return grupo != null && !grupo.isBlank();
    }
}
```

`grado` es `Integer`, no `int`, porque puede faltar. Y el servicio arma la consulta pieza por pieza:

```java title="src/main/java/com/tunombre/escuela/servicio/AlumnoServicio.java" en="escuela@l05"
package com.tunombre.escuela.servicio;

import static com.tunombre.escuela.repositorio.AlumnoEspecificaciones.contiene;
import static com.tunombre.escuela.repositorio.AlumnoEspecificaciones.delGrado;
import static com.tunombre.escuela.repositorio.AlumnoEspecificaciones.delGrupo;

import com.tunombre.escuela.formulario.AlumnoFormulario;
import com.tunombre.escuela.formulario.FiltroAlumnos;
import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class AlumnoServicio {

    private static final int POR_PAGINA = 10;

    private final AlumnoRepositorio repositorio;

    public AlumnoServicio(AlumnoRepositorio repositorio) {
        this.repositorio = repositorio;
    }

    /** Una página de alumnos que cumplen los filtros, por apellidos. */
    public Page<Alumno> buscar(FiltroAlumnos filtro, int pagina) {
        Specification<Alumno> consulta = Specification.unrestricted();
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
    }

    public Alumno obtener(Long id) {
        return repositorio.findById(id).orElseThrow(() -> new NoEncontradoException("No existe el alumno " + id));
    }

    @Transactional
    public Alumno agregar(AlumnoFormulario datos) {
        if (repositorio.existsByMatricula(datos.matricula())) {
            throw new MatriculaRepetidaException(datos.matricula());
        }
        return repositorio.save(new Alumno(datos.matricula(), datos.nombre().strip(), datos.apellidos().strip(),
                datos.fechaNacimiento(), datos.grado(), datos.grupo()));
    }

    /** La matrícula no cambia: es la identidad del alumno en la escuela. */
    @Transactional
    public Alumno actualizar(Long id, AlumnoFormulario datos) {
        Alumno alumno = obtener(id);
        alumno.actualizar(datos.nombre().strip(), datos.apellidos().strip(), datos.fechaNacimiento(),
                datos.grado(), datos.grupo());
        return alumno;
    }

    @Transactional
    public Alumno eliminar(Long id) {
        Alumno alumno = obtener(id);
        repositorio.delete(alumno);
        return alumno;
    }
}
```

- **`Specification.unrestricted()`** es la consulta sin condiciones (todos los alumnos). Cada filtro que llega le agrega un `and`. Si no llega ninguno, la consulta queda sin `WHERE`.
- **`PageRequest.of(pagina, 10, Sort.by(...))`**: la página pedida, de 10 en 10, por apellidos y nombre. El resultado es un `Page<Alumno>`, que además de los alumnos sabe cuántas páginas y cuántos alumnos hay en total (repasa [Consultas con Spring Data](/cursos/java/spring/consultas-con-spring-data.html)).
- **La matrícula no cambia**: `actualizar` no la toca. Si una matrícula se pudiera cambiar, los documentos impresos con la vieja ya no corresponderían a nadie.
- **`agregar` revisa la matrícula antes de guardar**, para dar un buen mensaje. La restricción `UNIQUE` de la base sigue ahí, por si dos personas dan de alta la misma matrícula en el mismo instante.

Cuando algo no existe o la matrícula se repite, el servicio lo dice con una excepción propia:

```java title="src/main/java/com/tunombre/escuela/servicio/NoEncontradoException.java" en="escuela@l05"
package com.tunombre.escuela.servicio;

/** Se pidió algo que no existe: termina en una página 404. */
public class NoEncontradoException extends RuntimeException {

    public NoEncontradoException(String mensaje) {
        super(mensaje);
    }
}
```

`MatriculaRepetidaException` es igual, con el mensaje `"Ya existe un alumno con la matrícula " + matricula`.

## El formulario

Un *record* con las validaciones, y dos métodos de fábrica: el formulario vacío y el lleno con los datos de un alumno, para editar:

```java title="src/main/java/com/tunombre/escuela/formulario/AlumnoFormulario.java" en="escuela@l05"
package com.tunombre.escuela.formulario;

import com.tunombre.escuela.modelo.Alumno;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/** Lo que llega del formulario de alumno. */
public record AlumnoFormulario(
        @NotBlank @Pattern(regexp = "A-\\d{3}", message = "debe tener la forma A-000") String matricula,
        @NotBlank @Size(max = 80) String nombre,
        @NotBlank @Size(max = 80) String apellidos,
        @NotNull @Past LocalDate fechaNacimiento,
        @NotNull @Min(1) @Max(6) Integer grado,
        @NotBlank @Pattern(regexp = "[ABC]", message = "debe ser A, B o C") String grupo) {

    /** El formulario vacío, para dar de alta. */
    public static AlumnoFormulario vacio() {
        return new AlumnoFormulario(null, null, null, null, null, null);
    }

    /** El formulario lleno con los datos de un alumno, para editarlo. */
    public static AlumnoFormulario de(Alumno alumno) {
        return new AlumnoFormulario(alumno.getMatricula(), alumno.getNombre(), alumno.getApellidos(),
                alumno.getFechaNacimiento(), alumno.getGrado(), alumno.getGrupo());
    }
}
```

`@Past` exige una fecha anterior a hoy; `@Pattern`, que el texto tenga una forma (una expresión regular: `A-` y tres dígitos).

## El controlador

```java title="src/main/java/com/tunombre/escuela/controlador/AlumnoControlador.java" en="escuela@l05"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.formulario.AlumnoFormulario;
import com.tunombre.escuela.formulario.FiltroAlumnos;
import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.servicio.AlumnoServicio;
import com.tunombre.escuela.servicio.MatriculaRepetidaException;
import jakarta.validation.Valid;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.validation.BindingResult;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

@Controller
@RequestMapping("/alumnos")
public class AlumnoControlador {

    private final AlumnoServicio alumnos;

    public AlumnoControlador(AlumnoServicio alumnos) {
        this.alumnos = alumnos;
    }

    @GetMapping
    public String lista(@ModelAttribute("filtro") FiltroAlumnos filtro,
                        @RequestParam(defaultValue = "0") int pagina, Model modelo) {
        modelo.addAttribute("pagina", alumnos.buscar(filtro, pagina));
        return "alumnos/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model modelo) {
        modelo.addAttribute("alumno", alumnos.obtener(id));
        return "alumnos/detalle";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model modelo) {
        modelo.addAttribute("formulario", AlumnoFormulario.vacio());
        return "alumnos/formulario";
    }

    @PostMapping("/nuevo")
    public String agregar(@Valid @ModelAttribute("formulario") AlumnoFormulario formulario, BindingResult errores,
                          RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            return "alumnos/formulario";
        }
        try {
            Alumno alumno = alumnos.agregar(formulario);
            redireccion.addFlashAttribute("aviso", "Se dio de alta a " + alumno.getNombreCompleto());
            return "redirect:/alumnos/" + alumno.getId();
        } catch (MatriculaRepetidaException e) {
            errores.rejectValue("matricula", "repetida", "ya pertenece a otro alumno");
            return "alumnos/formulario";
        }
    }

    @GetMapping("/{id}/editar")
    public String editar(@PathVariable Long id, Model modelo) {
        Alumno alumno = alumnos.obtener(id);
        modelo.addAttribute("alumno", alumno);
        modelo.addAttribute("formulario", AlumnoFormulario.de(alumno));
        return "alumnos/formulario";
    }

    @PostMapping("/{id}/editar")
    public String actualizar(@PathVariable Long id,
                             @Valid @ModelAttribute("formulario") AlumnoFormulario formulario, BindingResult errores,
                             Model modelo, RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            modelo.addAttribute("alumno", alumnos.obtener(id));
            return "alumnos/formulario";
        }
        alumnos.actualizar(id, formulario);
        redireccion.addFlashAttribute("aviso", "Se guardaron los cambios");
        return "redirect:/alumnos/" + id;
    }

    @PostMapping("/{id}/eliminar")
    public String eliminar(@PathVariable Long id, RedirectAttributes redireccion) {
        Alumno alumno = alumnos.eliminar(id);
        redireccion.addFlashAttribute("aviso", "Se dio de baja a " + alumno.getNombreCompleto());
        return "redirect:/alumnos";
    }
}
```

Todo lo conoces de [Formularios y validación](/cursos/java/spring/formularios-y-validacion.html): validar, regresar al formulario con los errores, y si todo está bien, guardar y redirigir con un aviso (*Post/Redirect/Get*). Dos detalles:

- Una matrícula repetida no la detecta `@Valid`, sino el servicio, así que solo se revisa cuando lo demás es válido. El controlador atrapa la excepción y la convierte en un error del campo con **`errores.rejectValue("matricula", …)`**: se ve junto al campo, igual que los demás errores.
- Al editar con errores, hay que volver a poner `alumno` en el modelo, porque la plantilla lo usa para saber que está editando.

## Las plantillas

La lista, con los filtros y las páginas:

```html title="src/main/resources/templates/alumnos/lista.html" en="escuela@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security">
<head th:replace="~{fragmentos :: cabeza('Alumnos')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1>Alumnos</h1>
        <p th:replace="~{fragmentos :: aviso}"></p>

        <p sec:authorize="hasRole('ADMIN')"><a th:href="@{/alumnos/nuevo}" class="boton">+ Dar de alta</a></p>

        <form method="get" th:action="@{/alumnos}" th:object="${filtro}" class="filtros">
            <input th:field="*{texto}" placeholder="Nombre o matrícula" aria-label="Buscar">
            <select th:field="*{grado}" aria-label="Grado">
                <option value="">Todos los grados</option>
                <option th:each="g : ${#numbers.sequence(1, 6)}" th:value="${g}" th:text="|${g}°|">1°</option>
            </select>
            <select th:field="*{grupo}" aria-label="Grupo">
                <option value="">Todos los grupos</option>
                <option th:each="g : ${ {'A', 'B', 'C'} }" th:value="${g}" th:text="${g}">A</option>
            </select>
            <button>Buscar</button>
            <a th:href="@{/alumnos}">Limpiar</a>
        </form>

        <p th:unless="${pagina.hasContent()}" class="vacio">No hay alumnos que coincidan.</p>

        <table th:if="${pagina.hasContent()}">
            <thead>
                <tr><th>Matrícula</th><th>Nombre</th><th>Grupo</th><th>Nacimiento</th></tr>
            </thead>
            <tbody>
                <tr th:each="alumno : ${pagina.content}">
                    <td th:text="${alumno.matricula}">A-001</td>
                    <td><a th:href="@{/alumnos/{id}(id=${alumno.id})}"
                           th:text="|${alumno.apellidos}, ${alumno.nombre}|">López García, Ana</a></td>
                    <td th:text="${alumno.gradoYGrupo}">1° A</td>
                    <td th:text="${#temporals.format(alumno.fechaNacimiento, 'd MMM yyyy')}">14 mar 2020</td>
                </tr>
            </tbody>
        </table>

        <nav class="paginas" th:if="${pagina.totalPages > 1}">
            <a th:if="${pagina.hasPrevious()}"
               th:href="@{/alumnos(pagina=${pagina.number - 1}, texto=${filtro.texto}, grado=${filtro.grado}, grupo=${filtro.grupo})}">← Anterior</a>
            <span th:text="|Página ${pagina.number + 1} de ${pagina.totalPages} (${pagina.totalElements} alumnos)|">Página 1 de 2</span>
            <a th:if="${pagina.hasNext()}"
               th:href="@{/alumnos(pagina=${pagina.number + 1}, texto=${filtro.texto}, grado=${filtro.grado}, grupo=${filtro.grupo})}">Siguiente →</a>
        </nav>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

- **El formulario de filtros es `GET`**: los filtros quedan en la URL, así que una búsqueda se puede guardar en favoritos o compartir, y el botón "Atrás" del navegador funciona.
- `th:object="${filtro}"` y `th:field` vuelven a mostrar los filtros elegidos. Spring pone el filtro en el modelo con el nombre `filtro` gracias a `@ModelAttribute("filtro")` en el controlador.
- **Los enlaces de las páginas repiten los filtros**: si no, al pasar a la página 2 se perdería la búsqueda. `@{/alumnos(pagina=…, texto=…)}` arma la URL y omite los parámetros vacíos.
- `${ {'A', 'B', 'C'} }` es una lista escrita en la plantilla; `#numbers.sequence(1, 6)`, los números del 1 al 6.

El formulario sirve para las dos cosas. Si hay `alumno` en el modelo, está editando:

```html title="src/main/resources/templates/alumnos/formulario.html" en="escuela@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza(${alumno} ? 'Editar alumno' : 'Nuevo alumno')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1 th:text="${alumno} ? |Editar a ${alumno.nombreCompleto}| : 'Nuevo alumno'">Nuevo alumno</h1>

        <form method="post" th:object="${formulario}" class="campos"
              th:action="${alumno} ? @{/alumnos/{id}/editar(id=${alumno.id})} : @{/alumnos/nuevo}">

            <label for="matricula">Matrícula</label>
            <input th:field="*{matricula}" placeholder="A-000" th:readonly="${alumno != null}" th:errorclass="invalido">
            <span class="error" th:errors="*{matricula}">Error</span>

            <label for="nombre">Nombre</label>
            <input th:field="*{nombre}" th:errorclass="invalido">
            <span class="error" th:errors="*{nombre}">Error</span>

            <label for="apellidos">Apellidos</label>
            <input th:field="*{apellidos}" th:errorclass="invalido">
            <span class="error" th:errors="*{apellidos}">Error</span>

            <label for="fechaNacimiento">Fecha de nacimiento</label>
            <input type="date" th:field="*{fechaNacimiento}" th:errorclass="invalido">
            <span class="error" th:errors="*{fechaNacimiento}">Error</span>

            <label for="grado">Grado</label>
            <select th:field="*{grado}" th:errorclass="invalido">
                <option value="">Elige…</option>
                <option th:each="g : ${#numbers.sequence(1, 6)}" th:value="${g}" th:text="|${g}°|">1°</option>
            </select>
            <span class="error" th:errors="*{grado}">Error</span>

            <label for="grupo">Grupo</label>
            <select th:field="*{grupo}" th:errorclass="invalido">
                <option value="">Elige…</option>
                <option th:each="g : ${ {'A', 'B', 'C'} }" th:value="${g}" th:text="${g}">A</option>
            </select>
            <span class="error" th:errors="*{grupo}">Error</span>

            <button>Guardar</button>
            <a th:href="${alumno} ? @{/alumnos/{id}(id=${alumno.id})} : @{/alumnos}">Cancelar</a>
        </form>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

Al editar, la matrícula se muestra pero no se puede cambiar (`th:readonly`). Y la página del alumno:

```html title="src/main/resources/templates/alumnos/detalle.html" en="escuela@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org"
      xmlns:sec="http://www.thymeleaf.org/extras/spring-security">
<head th:replace="~{fragmentos :: cabeza(${alumno.nombreCompleto})}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <p><a th:href="@{/alumnos}">← Alumnos</a></p>
        <h1 th:text="${alumno.nombreCompleto}">Ana López García</h1>
        <p th:replace="~{fragmentos :: aviso}"></p>

        <table>
            <tr><th>Matrícula</th><td th:text="${alumno.matricula}">A-001</td></tr>
            <tr><th>Grupo</th><td th:text="${alumno.gradoYGrupo}">1° A</td></tr>
            <tr><th>Fecha de nacimiento</th>
                <td th:text="${#temporals.format(alumno.fechaNacimiento, 'd ''de'' MMMM ''de'' yyyy')}">14 de marzo de 2020</td></tr>
        </table>

        <div sec:authorize="hasRole('ADMIN')">
            <a th:href="@{/alumnos/{id}/editar(id=${alumno.id})}" class="boton secundario">Editar</a>
            <form method="post" th:action="@{/alumnos/{id}/eliminar(id=${alumno.id})}" class="en-linea"
                  onsubmit="return confirm('¿Dar de baja a este alumno? Se borrarán también sus calificaciones.')">
                <button class="peligro">Dar de baja</button>
            </form>
        </div>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

Dar de baja pide confirmación con `confirm()` de JavaScript: borrar a un alumno borra también sus calificaciones.

Falta proteger las rutas y agregar "Alumnos" al menú, por ahora solo para la dirección:

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l05" fragmento
.authorizeHttpRequests(reglas -> reglas
    .requestMatchers("/css/**", "/error", "/login").permitAll()
    .requestMatchers(EndpointRequest.to(HealthEndpoint.class, InfoEndpoint.class)).permitAll()
    .requestMatchers(EndpointRequest.toAnyEndpoint()).hasRole("ADMIN")
    .requestMatchers("/alumnos/**").hasRole("ADMIN")
    .anyRequest().authenticated())
```

```html title="src/main/resources/templates/fragmentos.html" en="escuela@l05" fragmento
<nav class="menu">
    <a th:href="@{/}">Inicio</a>
    <a th:href="@{/alumnos}" sec:authorize="hasRole('ADMIN')">Alumnos</a>
</nav>
```

## Páginas de error

Si alguien abre `/alumnos/9999`, el servicio lanza `NoEncontradoException`. Sin hacer nada más, el usuario vería un error 500, que además se registraría como una falla del sistema. Un **`@ExceptionHandler`** en un `@ControllerAdvice` la convierte en un 404 con su propia página:

```java title="src/main/java/com/tunombre/escuela/controlador/ManejoDeErrores.java" en="escuela@l05"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.config.EscuelaPropiedades;
import com.tunombre.escuela.servicio.NoEncontradoException;
import org.springframework.http.HttpStatus;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;

@ControllerAdvice
public class ManejoDeErrores {

    private final EscuelaPropiedades escuela;

    public ManejoDeErrores(EscuelaPropiedades escuela) {
        this.escuela = escuela;
    }

    @ExceptionHandler(NoEncontradoException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public String noEncontrado(Model modelo) {
        // Un @ExceptionHandler empieza con un modelo vacío: los @ModelAttribute de DatosComunes no corren aquí
        modelo.addAttribute("escuela", escuela);
        return "error/404";
    }
}
```

> [!aviso] Un `@ExceptionHandler` empieza con el modelo vacío
>
> Los métodos `@ModelAttribute` de los `@ControllerAdvice`, como `escuela()` en `DatosComunes`, se ejecutan **antes de cada método de un controlador**, no antes de un `@ExceptionHandler`. Sin la línea que agrega `escuela`, la plantilla fallaría al buscar `${escuela.nombre}`, y en lugar del 404 verías un error al mostrar el error.

Spring Boot busca las demás páginas de error por su código en `templates/error/`: `403.html` para "no tienes permiso", `404.html` para lo que no existe, y `error.html` para todo lo demás:

```html title="src/main/resources/templates/error/404.html" en="escuela@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('No existe')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>
    <main>
        <h1>No encontramos lo que buscas</h1>
        <p>La página no existe o el registro ya fue dado de baja.</p>
        <p><a th:href="@{/}">Volver al inicio</a></p>
    </main>
</body>
</html>
```

`403.html` dice "No tienes permiso para ver esta página"; `error.html`, "Algo salió mal". (Repasa [Errores y páginas de error](/cursos/java/spring/errores-y-paginas-de-error.html).)

## Probarlo

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt "http://localhost:8080/alumnos?grado=1" | grep "<td>A-"
                    <td>A-005</td>
                    <td>A-002</td>
                    <td>A-001</td>
                    <td>A-004</td>
                    <td>A-007</td>
                    <td>A-006</td>
                    <td>A-003</td>
$ curl -s -b galletas.txt "http://localhost:8080/alumnos?texto=gar" | grep -A1 "<td>A-"
                    <td>A-001</td>
                    <td><a href="/alumnos/1">López García, Ana</a></td>
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "_csrf=$(./csrf.sh)&matricula=A-013&nombre=Pablo&apellidos=Ortiz Vega&fechaNacimiento=2019-05-02&grado=2&grupo=B" http://localhost:8080/alumnos/nuevo
302 http://localhost:8080/alumnos/13
$ curl -s -b galletas.txt -d "_csrf=$(./csrf.sh)&matricula=A-013&nombre=&apellidos=Ruiz&fechaNacimiento=2030-01-01&grado=7&grupo=D" http://localhost:8080/alumnos/nuevo | grep 'class="error"'
            <span class="error">no debe estar vacío</span>
            <span class="error">debe ser una fecha pasada</span>
            <span class="error">debe ser menor que o igual a 6</span>
            <span class="error">debe ser A, B o C</span>
$ curl -s -b galletas.txt -d "_csrf=$(./csrf.sh)&matricula=A-013&nombre=Rosa&apellidos=Ruiz&fechaNacimiento=2019-01-01&grado=2&grupo=B" http://localhost:8080/alumnos/nuevo | grep 'class="error"'
            <span class="error">ya pertenece a otro alumno</span>
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos/9999
404
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/alumnos
403
```

En orden: la búsqueda por grado, la búsqueda por texto (encuentra "García" en los apellidos), un alta correcta que redirige a la página del nuevo alumno, un alta con varios errores de validación, otra correcta pero con la matrícula que se acaba de usar, un alumno que no existe, y una docente que todavía no puede entrar a `/alumnos`.

> [!resumen] En resumen
>
> Las **Specifications** son piezas de consulta que se combinan con `and`/`or`; con `Specification.unrestricted()` y un `and` por cada filtro que llega, una sola consulta cubre todas las combinaciones. El repositorio necesita `JpaSpecificationExecutor`. Los filtros viajan en la URL (formulario `GET`), y los enlaces de las páginas los repiten. Un mismo formulario sirve para dar de alta y editar; los errores que detecta el servicio se agregan al campo con `rejectValue`. Las excepciones propias se convierten en páginas de error con `@ExceptionHandler`, que empieza con el modelo vacío.

> [!ejercicio] Practica
>
> 1. Agrega un filtro "nacidos desde" (una fecha) a la lista, con su `Specification` (`cb.greaterThanOrEqualTo`).
> 2. Agrega un enlace en los encabezados de la tabla para ordenar por matrícula. (Pista: un parámetro `orden` y `Sort.by(orden)`; ¿qué pasa si alguien escribe a mano `orden=contrasena`? Acepta solo una lista de valores permitidos.)
> 3. Abre `/alumnos?pagina=999`. ¿Qué muestra y por qué no falla?

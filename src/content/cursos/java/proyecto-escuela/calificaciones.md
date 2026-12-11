---
titulo: "Calificaciones: capturar un grupo completo"
resumen: "Una pantalla para capturar una materia y un periodo de todo un grupo: un formulario con una lista de renglones, validado campo por campo; por qué aquí conviene una clase con *setters* y no un *record*; mensajes propios para lo que no es un número; guardar, cambiar o borrar cada calificación; y promedios exactos con `BigDecimal`."
minutos: 35
orden: 7
---

Un docente no captura calificaciones alumno por alumno: abre su lista, elige la materia y el periodo, y escribe una columna de números. Esa es la pantalla de esta lección, y trae un reto nuevo: un formulario con **una lista** de valores, cada uno con su validación.

## La captura es una lista de renglones

Lo que llega del formulario: la materia, el periodo, y un renglón por alumno con su calificación (vacía si todavía no tiene):

```java title="src/main/java/com/tunombre/escuela/formulario/CapturaFormulario.java" en="escuela@l07"
package com.tunombre.escuela.formulario;

import com.tunombre.escuela.modelo.Materia;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * La captura de un grupo: una materia, un periodo y un renglón por alumno.
 *
 * Es una clase con setters, no un record: si una calificación no es un número ("abc"), Spring guarda el
 * error de ese campo y sigue llenando los demás, y la página se puede volver a mostrar con todo lo escrito.
 * Un record se construye de una vez: con un solo valor que no se puede convertir, no hay objeto.
 */
public class CapturaFormulario {

    @NotNull
    private Materia materia;

    @NotNull @Min(1) @Max(3)
    private Integer periodo;

    @Valid
    private List<Renglon> renglones = new ArrayList<>();

    public CapturaFormulario() {}

    public CapturaFormulario(Materia materia, Integer periodo, List<Renglon> renglones) {
        this.materia = materia;
        this.periodo = periodo;
        this.renglones = renglones;
    }

    /** La calificación de un alumno. Vacía (null) significa "sin calificar". */
    public static class Renglon {

        @NotNull
        private Long alumnoId;

        /** Viaja en un campo oculto solo para volver a mostrar el nombre si hay errores. */
        private String nombre;

        @DecimalMin(value = "5.0", message = "va del 5.0 al 10.0")
        @DecimalMax(value = "10.0", message = "va del 5.0 al 10.0")
        @Digits(integer = 2, fraction = 1, message = "lleva a lo más un decimal")
        private BigDecimal calificacion;

        public Renglon() {}

        public Renglon(Long alumnoId, String nombre, BigDecimal calificacion) {
            this.alumnoId = alumnoId;
            this.nombre = nombre;
            this.calificacion = calificacion;
        }

        public Long getAlumnoId() {
            return alumnoId;
        }

        public void setAlumnoId(Long alumnoId) {
            this.alumnoId = alumnoId;
        }

        public String getNombre() {
            return nombre;
        }

        public void setNombre(String nombre) {
            this.nombre = nombre;
        }

        public BigDecimal getCalificacion() {
            return calificacion;
        }

        public void setCalificacion(BigDecimal calificacion) {
            this.calificacion = calificacion;
        }
    }

    public Materia getMateria() {
        return materia;
    }

    public void setMateria(Materia materia) {
        this.materia = materia;
    }

    public Integer getPeriodo() {
        return periodo;
    }

    public void setPeriodo(Integer periodo) {
        this.periodo = periodo;
    }

    public List<Renglon> getRenglones() {
        return renglones;
    }

    public void setRenglones(List<Renglon> renglones) {
        this.renglones = renglones;
    }
}
```

- **`@Valid` sobre la lista** hace que se valide cada renglón. Sin él, las anotaciones de `Renglon` se ignorarían.
- **`@DecimalMin`/`@DecimalMax`** comparan como números exactos: `"5.0"` y `"10.0"` van como texto para no pasar por `double`. **`@Digits(integer = 2, fraction = 1)`** exige a lo más un decimal: `8.75` no pasa.
- La calificación **no lleva `@NotNull`**: vacía significa "sin calificar", y es válido.
- El nombre del alumno viaja en un campo oculto, solo para volver a mostrarlo si hay errores.

> [!nota] ¿Por qué una clase con *setters* y no un *record*?
>
> En los demás formularios usaste *records*. Aquí no se puede, por una razón práctica. Si un docente escribe `abc` en una calificación, Spring no puede convertirlo a `BigDecimal`. Con una **clase con *setters***, Spring crea el objeto vacío, llama a cada *setter* con lo que sí pudo convertir, y anota un error en el campo que no: la página se vuelve a mostrar con todo lo escrito y un mensaje junto a `abc`. Con un **record**, Spring tiene que llamar al constructor con **todos** los valores a la vez; si uno no se puede convertir, no hay objeto, y la plantilla falla al intentar mostrar el formulario. Para formularios sencillos, el *record* funciona bien; para listas de valores, la clase.

Los nombres de los campos en el HTML le dicen a Spring dónde va cada valor: `renglones[0].calificacion=9.5` es "la `calificacion` del renglón 0". Spring crea los renglones que hagan falta.

## Mensajes para lo que no es un número

Cuando la conversión falla, Spring busca el mensaje con el código **`typeMismatch`**. El de fábrica es largo y en inglés (`Failed to convert property value of type…`). Los mensajes propios van en `messages.properties`, en `src/main/resources`:

```properties title="src/main/resources/messages.properties" en="escuela@l07"
# Mensajes propios para los errores de los formularios (este archivo sí se lee como UTF-8)
# Cuando lo escrito no se puede convertir al tipo del campo:
typeMismatch.java.math.BigDecimal=debe ser un número, como 8.5
typeMismatch.java.time.LocalDate=debe ser una fecha
typeMismatch=no tiene un formato válido
```

Spring busca primero el código más específico (`typeMismatch.java.math.BigDecimal`) y después el general (`typeMismatch`). Spring Boot carga `messages.properties` solo, y a diferencia de `application.properties`, **sí lo lee como UTF-8**, así que los acentos van tal cual.

## Guardar: crear, cambiar o borrar

El servicio:

```java title="src/main/java/com/tunombre/escuela/servicio/CalificacionServicio.java" en="escuela@l07"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.formulario.CapturaFormulario;
import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.modelo.Calificacion;
import com.tunombre.escuela.modelo.Materia;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.repositorio.CalificacionRepositorio;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class CalificacionServicio {

    public static final int PERIODOS = 3;

    private final CalificacionRepositorio calificaciones;
    private final AlumnoRepositorio alumnos;

    public CalificacionServicio(CalificacionRepositorio calificaciones, AlumnoRepositorio alumnos) {
        this.calificaciones = calificaciones;
        this.alumnos = alumnos;
    }

    /** El formulario de captura de un grupo, con lo que ya estaba guardado. */
    public CapturaFormulario captura(int grado, String grupo, Materia materia, int periodo) {
        Map<Long, BigDecimal> guardadas = calificaciones
                .findByAlumnoGradoAndAlumnoGrupoAndMateriaAndPeriodo(grado, grupo, materia, periodo).stream()
                .collect(Collectors.toMap(c -> c.getAlumno().getId(), Calificacion::getCalificacion));
        List<CapturaFormulario.Renglon> renglones = alumnos.findByGradoAndGrupoOrderByApellidosAscNombreAsc(grado, grupo)
                .stream()
                .map(a -> new CapturaFormulario.Renglon(a.getId(), a.getApellidos() + ", " + a.getNombre(),
                        guardadas.get(a.getId())))
                .toList();
        return new CapturaFormulario(materia, periodo, renglones);
    }

    /**
     * Guarda la captura de un grupo: crea, cambia o borra (si quedó vacía) cada calificación.
     * Devuelve cuántas calificaciones quedaron guardadas.
     */
    @Transactional
    public int guardar(int grado, String grupo, CapturaFormulario captura) {
        Map<Long, Alumno> delGrupo = alumnos.findByGradoAndGrupoOrderByApellidosAscNombreAsc(grado, grupo).stream()
                .collect(Collectors.toMap(Alumno::getId, Function.identity()));
        Map<Long, Calificacion> guardadas = calificaciones
                .findByAlumnoGradoAndAlumnoGrupoAndMateriaAndPeriodo(grado, grupo, captura.getMateria(), captura.getPeriodo())
                .stream()
                .collect(Collectors.toMap(c -> c.getAlumno().getId(), Function.identity()));

        int total = 0;
        for (CapturaFormulario.Renglon renglon : captura.getRenglones()) {
            Alumno alumno = delGrupo.get(renglon.getAlumnoId());
            if (alumno == null) {
                // Nunca confíes en lo que llega del navegador: el id pudo haberse cambiado a mano
                throw new DatosInvalidosException("El alumno " + renglon.getAlumnoId() + " no es de " + grado + "° " + grupo);
            }
            Calificacion existente = guardadas.get(alumno.getId());
            if (renglon.getCalificacion() == null) {
                if (existente != null) {
                    calificaciones.delete(existente);
                }
            } else if (existente == null) {
                calificaciones.save(new Calificacion(alumno, captura.getMateria(), captura.getPeriodo(), renglon.getCalificacion()));
                total++;
            } else {
                existente.setCalificacion(renglon.getCalificacion());
                total++;
            }
        }
        return total;
    }

    /** Todas las calificaciones de un alumno, con el promedio de cada materia y el general. */
    public TablaCalificaciones tablaDe(Alumno alumno) {
        Map<Materia, List<Calificacion>> porMateria = calificaciones.findByAlumno(alumno).stream()
                .collect(Collectors.groupingBy(Calificacion::getMateria));
        List<TablaCalificaciones.Renglon> renglones = new ArrayList<>();
        for (Materia materia : Materia.values()) {
            BigDecimal[] periodos = new BigDecimal[PERIODOS];
            for (Calificacion c : porMateria.getOrDefault(materia, List.of())) {
                periodos[c.getPeriodo() - 1] = c.getCalificacion();
            }
            List<BigDecimal> lista = Arrays.asList(periodos);
            renglones.add(new TablaCalificaciones.Renglon(materia, lista, promedio(lista)));
        }
        BigDecimal general = promedio(renglones.stream().map(TablaCalificaciones.Renglon::promedio).toList());
        return new TablaCalificaciones(renglones, general);
    }

    /** El promedio de los valores que no son null, a un decimal; null si no hay ninguno. */
    static BigDecimal promedio(List<BigDecimal> valores) {
        List<BigDecimal> presentes = valores.stream().filter(Objects::nonNull).toList();
        if (presentes.isEmpty()) {
            return null;
        }
        BigDecimal suma = presentes.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
        return suma.divide(BigDecimal.valueOf(presentes.size()), 1, RoundingMode.HALF_UP);
    }
}
```

**`captura`** arma el formulario: los alumnos del grupo y, para cada uno, la calificación que ya tenía (o `null`). Las calificaciones guardadas se convierten en un `Map` de `id` del alumno a calificación, para encontrar la de cada alumno sin recorrer la lista cada vez.

**`guardar`** decide, renglón por renglón:

| La celda… | y en la base… | entonces |
| --- | --- | --- |
| tiene un número | no había calificación | la crea (`save`) |
| tiene un número | había una | la cambia (`setCalificacion`; JPA la guarda al terminar la transacción) |
| está vacía | había una | la borra |
| está vacía | no había | nada |

A esta combinación de "crea o cambia" se le llama ***upsert*** (*update* + *insert*). Todo pasa en una transacción: si algo falla a la mitad, no se guarda nada.

> [!aviso] Nunca confíes en lo que manda el navegador
>
> Los `alumnoId` viajan en campos ocultos, y "oculto" solo significa que no se ve: cualquiera puede cambiarlos con las herramientas del navegador o con `curl`. Si `guardar` usara el `id` tal cual, un docente podría calificar a un alumno de otro grupo cambiando un número. Por eso `guardar` busca primero **los alumnos del grupo** (que ya pasó por `@PreAuthorize`) y rechaza cualquier `id` que no esté entre ellos.

Esa situación no es un error de captura que el docente pueda corregir, sino datos que el formulario nunca habría mandado. La respuesta correcta es **400 Bad Request**, y `@ResponseStatus` en la excepción basta para que Spring la dé:

```java title="src/main/java/com/tunombre/escuela/servicio/DatosInvalidosException.java" en="escuela@l07"
package com.tunombre.escuela.servicio;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

/** Llegaron datos que el formulario nunca habría mandado (alguien los cambió a mano): 400 Bad Request. */
@ResponseStatus(HttpStatus.BAD_REQUEST)
public class DatosInvalidosException extends RuntimeException {

    public DatosInvalidosException(String mensaje) {
        super(mensaje);
    }
}
```

El repositorio tiene una consulta derivada larga, pero legible: "las calificaciones cuyo alumno tiene este grado y este grupo, de esta materia y este periodo":

```java title="src/main/java/com/tunombre/escuela/repositorio/CalificacionRepositorio.java" en="escuela@l07"
package com.tunombre.escuela.repositorio;

import com.tunombre.escuela.modelo.Alumno;
import com.tunombre.escuela.modelo.Calificacion;
import com.tunombre.escuela.modelo.Materia;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CalificacionRepositorio extends JpaRepository<Calificacion, Long> {

    List<Calificacion> findByAlumno(Alumno alumno);

    /** Las de un grupo, en una materia y un periodo: lo que se ve en la pantalla de captura. */
    List<Calificacion> findByAlumnoGradoAndAlumnoGrupoAndMateriaAndPeriodo(int grado, String grupo, Materia materia,
                                                                           int periodo);
}
```

## Promedios exactos

`tablaDe` arma lo que muestra la página de un alumno: cada materia con sus tres periodos (`null` si falta) y su promedio, más el promedio general. El resultado es un *record* pensado para la plantilla (y en la lección 9, para la boleta):

```java title="src/main/java/com/tunombre/escuela/servicio/TablaCalificaciones.java" en="escuela@l07"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.modelo.Materia;
import java.math.BigDecimal;
import java.util.List;

/**
 * Las calificaciones de un alumno, materia por materia: lo que muestran su página y su boleta.
 * Los valores que faltan son null.
 */
public record TablaCalificaciones(List<Renglon> materias, BigDecimal promedioGeneral) {

    public record Renglon(Materia materia, List<BigDecimal> periodos, BigDecimal promedio) {}
}
```

`promedio` ignora los periodos sin calificar y redondea a un decimal con **`RoundingMode.HALF_UP`**, el redondeo de la escuela: 8.75 se vuelve 8.8. Con `double`, `(8.5 + 9.0) / 2` funciona, pero otras sumas acumulan errores pequeños que, al redondear, cambian un 5.95 en 5.9 en lugar de 6.0. En una boleta, esa décima es aprobar o reprobar (repasa [Números exactos con BigDecimal](/cursos/java/colecciones/numeros-exactos-con-bigdecimal.html)).

## El controlador

```java title="src/main/java/com/tunombre/escuela/controlador/CalificacionControlador.java" en="escuela@l07"
package com.tunombre.escuela.controlador;

import com.tunombre.escuela.formulario.CapturaFormulario;
import com.tunombre.escuela.modelo.Materia;
import com.tunombre.escuela.servicio.CalificacionServicio;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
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

/** La captura de calificaciones de un grupo: /calificaciones/1/A?materia=ESPANOL&periodo=1 */
@Controller
@RequestMapping("/calificaciones/{grado}/{grupo}")
@PreAuthorize("@permisos.puedeVerGrupo(#grado, #grupo)")
public class CalificacionControlador {

    private final CalificacionServicio calificaciones;

    public CalificacionControlador(CalificacionServicio calificaciones) {
        this.calificaciones = calificaciones;
    }

    @ModelAttribute
    public void datosDeLaPagina(@PathVariable int grado, @PathVariable String grupo, Model modelo) {
        modelo.addAttribute("grado", grado);
        modelo.addAttribute("grupo", grupo);
        modelo.addAttribute("materias", Materia.values());
    }

    @GetMapping
    public String captura(@PathVariable int grado, @PathVariable String grupo,
                          @RequestParam(defaultValue = "ESPANOL") Materia materia,
                          @RequestParam(defaultValue = "1") int periodo, Model modelo) {
        modelo.addAttribute("captura", calificaciones.captura(grado, grupo, materia, periodo));
        return "calificaciones/captura";
    }

    @PostMapping
    public String guardar(@PathVariable int grado, @PathVariable String grupo,
                          @Valid @ModelAttribute("captura") CapturaFormulario captura, BindingResult errores,
                          RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            return "calificaciones/captura";
        }
        int guardadas = calificaciones.guardar(grado, grupo, captura);
        redireccion.addFlashAttribute("aviso", "Se guardaron " + guardadas + " calificaciones");
        redireccion.addAttribute("materia", captura.getMateria());
        redireccion.addAttribute("periodo", captura.getPeriodo());
        return "redirect:/calificaciones/{grado}/{grupo}";
    }
}
```

- **`@PreAuthorize` sobre la clase** aplica a todos sus métodos: nadie llega a la captura de un grupo que no es suyo, ni por GET ni por POST. `#grado` y `#grupo` son los parámetros de cada método.
- **Un método `@ModelAttribute` dentro del controlador** se ejecuta antes de cada método de **ese** controlador (como `DatosComunes`, pero solo aquí). Pone en el modelo lo que la página necesita siempre, también cuando se vuelve a mostrar con errores.
- Al redirigir, **`redireccion.addAttribute`** agrega parámetros a la URL (`?materia=…&periodo=…`), y `{grado}` y `{grupo}` en `"redirect:/calificaciones/{grado}/{grupo}"` se llenan con las variables de la ruta. Así, después de guardar, el docente sigue en la misma materia y periodo.

## La pantalla

```html title="src/main/resources/templates/calificaciones/captura.html" en="escuela@l07"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza(|Calificaciones de ${grado}° ${grupo}|)}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1 th:text="|Calificaciones de ${grado}° ${grupo}|">Calificaciones de 1° A</h1>
        <p th:replace="~{fragmentos :: aviso}"></p>

        <!-- Elegir qué capturar: un GET que solo cambia la página -->
        <form method="get" class="filtros">
            <select name="materia" aria-label="Materia">
                <option th:each="m : ${materias}" th:value="${m}" th:text="${m.nombre}"
                        th:selected="${m == captura.materia}">Español</option>
            </select>
            <select name="periodo" aria-label="Periodo">
                <option th:each="p : ${#numbers.sequence(1, 3)}" th:value="${p}" th:text="|Periodo ${p}|"
                        th:selected="${p == captura.periodo}">Periodo 1</option>
            </select>
            <button class="secundario">Cambiar</button>
        </form>

        <p th:if="${captura.renglones.isEmpty()}" class="vacio">Este grupo no tiene alumnos.</p>

        <!-- Con th:action, Thymeleaf agrega el campo oculto del token CSRF; sin él, el envío daría 403 -->
        <form method="post" th:object="${captura}" th:unless="${captura.renglones.isEmpty()}"
              th:action="@{/calificaciones/{grado}/{grupo}(grado=${grado}, grupo=${grupo})}">
            <input type="hidden" th:field="*{materia}">
            <input type="hidden" th:field="*{periodo}">

            <p class="nota">Del 5.0 al 10.0, con un decimal. Deja vacío lo que todavía no califiques.</p>
            <table>
                <thead><tr><th>Alumno</th><th class="numero">Calificación</th><th></th></tr></thead>
                <tbody>
                    <tr th:each="renglon, i : *{renglones}">
                        <td>
                            <span th:text="${renglon.nombre}">López García, Ana</span>
                            <input type="hidden" th:field="*{renglones[__${i.index}__].alumnoId}">
                            <input type="hidden" th:field="*{renglones[__${i.index}__].nombre}">
                        </td>
                        <td class="numero">
                            <input th:field="*{renglones[__${i.index}__].calificacion}" class="calificacion"
                                   inputmode="decimal" th:errorclass="invalido"
                                   th:attr="aria-label=|Calificación de ${renglon.nombre}|">
                        </td>
                        <td class="error" th:errors="*{renglones[__${i.index}__].calificacion}">Error</td>
                    </tr>
                </tbody>
            </table>
            <button>Guardar calificaciones</button>
        </form>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

- **Dos formularios**: el de arriba es un `GET` que solo cambia qué se muestra; el de abajo es el `POST` que guarda.
- **`th:each="renglon, i : *{renglones}"`**: la segunda variable, `i`, trae el estado de la vuelta (`i.index` es la posición). `__${i.index}__` es el **preprocesamiento** de Thymeleaf: primero calcula lo que está entre `__`, y con el resultado arma la expresión. Así, `*{renglones[__${i.index}__].calificacion}` se vuelve `*{renglones[0].calificacion}`, `*{renglones[1].calificacion}`… y `th:field` genera el `name`, el `id` y el valor de cada campo.
- **`inputmode="decimal"`** muestra el teclado numérico con punto en el celular.

> [!aviso] Sin `th:action`, no hay token CSRF
>
> Thymeleaf agrega el campo oculto `_csrf` solo en los formularios que tienen **`th:action`**. Un `<form method="post">` sin él (que envía a la misma página) se ve bien, pero al enviarlo Spring Security responde **403**. Si un formulario "no tiene permiso" sin razón aparente, revisa esto primero.

La página del alumno muestra ahora su tabla de calificaciones, con las reprobatorias marcadas:

```html title="src/main/resources/templates/alumnos/detalle.html" en="escuela@l07" fragmento
<h2>Calificaciones</h2>
<table>
    <thead>
        <tr><th>Materia</th><th class="numero">1</th><th class="numero">2</th><th class="numero">3</th>
            <th class="numero">Promedio</th></tr>
    </thead>
    <tbody>
        <tr th:each="renglon : ${tabla.materias}">
            <td th:text="${renglon.materia.nombre}">Español</td>
            <td class="numero" th:each="c : ${renglon.periodos}" th:text="${c} ?: '—'"
                th:classappend="${c != null and c < 6} ? 'reprobada'">9.5</td>
            <td class="numero"><strong th:text="${renglon.promedio} ?: '—'">9.5</strong></td>
        </tr>
    </tbody>
    <tfoot>
        <tr><th colspan="4">Promedio general</th>
            <th class="numero" th:text="${tabla.promedioGeneral} ?: '—'">9.0</th></tr>
    </tfoot>
</table>
```

`${c} ?: '—'` es el operador **Elvis**: si `c` es `null`, muestra la raya. `th:classappend` agrega la clase `reprobada` (en rojo, en `estilos.css`) a las menores de 6.

## Probarlo

En los datos de ejemplo, 1° A tiene calificaciones de Español en el periodo 1. Los alumnos de 1° A tienen los `id` del 1 al 4, y Héctor (`id` 8) es de 2° A:

```consola
$ ./entrar.sh lucia.mendez@escuela.local docente123
302 http://localhost:8080/
$ curl -s -b galletas.txt "http://localhost:8080/calificaciones/1/A?materia=ESPANOL&periodo=1" | grep -E '<span>[^<]*, |calificacion" value'
                            <span>Hernández Ruiz, Bruno</span>
                                   inputmode="decimal" aria-label="Calificación de Hernández Ruiz, Bruno" id="renglones0.calificacion" name="renglones[0].calificacion" value="8.0">
                            <span>López García, Ana</span>
                                   inputmode="decimal" aria-label="Calificación de López García, Ana" id="renglones1.calificacion" name="renglones[1].calificacion" value="9.5">
                            <span>Martínez Sol, Diego</span>
                                   inputmode="decimal" aria-label="Calificación de Martínez Sol, Diego" id="renglones2.calificacion" name="renglones[2].calificacion" value="9.0">
                            <span>Torres Vega, Camila</span>
                                   inputmode="decimal" aria-label="Calificación de Torres Vega, Camila" id="renglones3.calificacion" name="renglones[3].calificacion" value="6.0">
$ curl -s -b galletas.txt -d "_csrf=$(./csrf.sh)&materia=HISTORIA&periodo=1&renglones[0].alumnoId=1&renglones[0].calificacion=abc&renglones[1].alumnoId=2&renglones[1].calificacion=11&renglones[2].alumnoId=3&renglones[2].calificacion=8.75&renglones[3].alumnoId=4&renglones[3].calificacion=9" http://localhost:8080/calificaciones/1/A | grep 'class="error"'
                        <td class="error">debe ser un número, como 8.5</td>
                        <td class="error">va del 5.0 al 10.0</td>
                        <td class="error">lleva a lo más un decimal</td>
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "_csrf=$(./csrf.sh)&materia=HISTORIA&periodo=1&renglones[0].alumnoId=1&renglones[0].calificacion=9.5&renglones[1].alumnoId=2&renglones[1].calificacion=5.5&renglones[2].alumnoId=3&renglones[2].calificacion=&renglones[3].alumnoId=4&renglones[3].calificacion=8" http://localhost:8080/calificaciones/1/A
302 http://localhost:8080/calificaciones/1/A?materia=HISTORIA&periodo=1
$ curl -s -b galletas.txt http://localhost:8080/alumnos/2 | grep -A5 "<td>Historia"
                    <td>Historia</td>
                    <td class="numero reprobada">5.5</td>
                    <td class="numero">—</td>
                    <td class="numero">—</td>
                    <td class="numero"><strong>5.5</strong></td>
                </tr>
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" -d "_csrf=$(./csrf.sh)&materia=HISTORIA&periodo=1&renglones[0].alumnoId=8&renglones[0].calificacion=10" http://localhost:8080/calificaciones/1/A
400
$ curl -s -b galletas.txt -o /dev/null -w "%{http_code}\n" http://localhost:8080/calificaciones/2/A
403
```

En orden: la captura de Español con lo que ya estaba guardado; un envío con tres errores distintos (no es número, fuera de rango y dos decimales); uno correcto, que redirige a la misma materia y periodo; el 5.5 de Bruno marcado como reprobado en su página; un `id` cambiado a mano (400); y un grupo ajeno (403).

> [!resumen] En resumen
>
> Un formulario con una lista usa nombres como `renglones[0].calificacion`, y en Thymeleaf se generan con `th:each` y el preprocesamiento `__${i.index}__`. `@Valid` sobre la lista valida cada renglón. Para que un valor imposible de convertir (`abc`) no rompa la página, el formulario es una clase con *setters*, no un *record*, y los mensajes `typeMismatch` van en `messages.properties` (UTF-8). Guardar es un *upsert* por renglón dentro de una transacción, que revisa que cada `id` sea del grupo: lo que llega en campos ocultos se puede cambiar. `@PreAuthorize` en la clase protege todos sus métodos. Los promedios usan `BigDecimal` y `HALF_UP`. Y sin `th:action`, un formulario POST no lleva su token CSRF.

> [!ejercicio] Practica
>
> 1. En la pantalla de captura, muestra junto a cada alumno su promedio en esa materia (con los tres periodos).
> 2. Agrega a la página de inicio de la dirección cuántas calificaciones reprobatorias hay en la escuela (un método derivado `countByCalificacionLessThan`).
> 3. Quita el `th:action` del formulario de captura, guarda, y comprueba el 403. Después vuelve a ponerlo.

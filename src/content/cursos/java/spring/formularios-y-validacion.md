---
titulo: "Formularios y validación"
resumen: "Recibe formularios en un *record* con `@ModelAttribute`, valídalo con anotaciones de Bean Validation (`@NotBlank`, `@Email`, `@Pattern`, `@Past`…), vuelve a mostrar los errores con `th:field` y `th:errors`, y redirige con mensajes *flash*. Crear, editar y eliminar contactos."
minutos: 25
orden: 7
---

En el módulo anterior, recibir un formulario era: leer el cuerpo, separar los `&` y los `=`, decodificar, validar campo por campo, volver a llenar el formulario con lo escrito y escapar todo. Con Spring, casi todo eso desaparece.

## Agregar la validación

La validación viene en su propio *starter*. En `build.gradle.kts`, junto a los demás:

```kotlin title="build.gradle.kts" en="agenda@l07" fragmento
dependencies {
	implementation("org.springframework.boot:spring-boot-starter-thymeleaf")
	implementation("org.springframework.boot:spring-boot-starter-validation")
	implementation("org.springframework.boot:spring-boot-starter-webmvc")
	testImplementation("org.springframework.boot:spring-boot-starter-thymeleaf-test")
	testImplementation("org.springframework.boot:spring-boot-starter-validation-test")
	testImplementation("org.springframework.boot:spring-boot-starter-webmvc-test")
	testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
```

(Si generas un proyecto nuevo, en start.spring.io es la dependencia **Validation**.) Trae **Bean Validation** (el estándar de Jakarta) y su implementación, Hibernate Validator.

## El formulario como *record*

Lo que llega del formulario se describe con un *record*, en el paquete `formulario`, con las reglas de cada campo como anotaciones:

```java title="src/main/java/com/tunombre/agenda/formulario/ContactoFormulario.java" en="agenda@l07"
package com.tunombre.agenda.formulario;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import org.springframework.format.annotation.DateTimeFormat;

/** Lo que llega del formulario de contactos, con sus reglas de validación. */
public record ContactoFormulario(

        @NotBlank(message = "Escribe el nombre")
        @Size(max = 80, message = "El nombre no puede pasar de {max} caracteres")
        String nombre,

        @NotBlank(message = "Escribe el teléfono")
        @Pattern(regexp = "[0-9 +()-]{7,20}", message = "Solo números, espacios y + ( ) -, entre 7 y 20")
        String telefono,

        @Email(message = "No parece un correo válido")
        String correo,

        @Past(message = "El cumpleaños tiene que ser una fecha pasada")
        @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
        LocalDate cumpleanos) {

    public static ContactoFormulario vacio() {
        return new ContactoFormulario("", "", "", null);
    }
}
```

Las anotaciones más usadas de `jakarta.validation.constraints`:

| Anotación | Regla |
| --- | --- |
| `@NotNull` | No puede ser `null` |
| `@NotBlank` | Texto no vacío ni solo espacios |
| `@Size(min, max)` | Largo de un texto o tamaño de una lista |
| `@Min`, `@Max`, `@Positive`, `@DecimalMax` | Límites numéricos |
| `@Email` | Forma de correo electrónico |
| `@Pattern(regexp)` | Debe cumplir una expresión regular |
| `@Past`, `@Future`, `@PastOrPresent` | Fechas antes o después de hoy |

- `message` es el texto que verá la persona. `{max}` se reemplaza por el valor de la anotación.
- `@Email` no rechaza un texto **vacío**: el correo es opcional. Si fuera obligatorio, le agregarías `@NotBlank`.
- **`@DateTimeFormat(iso = ISO.DATE)`** le dice a Spring cómo convertir el texto `"1992-07-30"` (el formato que manda un `<input type="date">`) en una `LocalDate`.
- `vacio()` crea un formulario en blanco para la página de "nuevo".

¿Por qué un *record* aparte y no el `Contacto`? Porque lo que se **escribe** en un formulario no es lo mismo que lo que se **guarda**: el formulario no trae el `id`, y más adelante el contacto tendrá datos que nadie escribe (fechas de alta, el dueño…). Separarlos evita que alguien mande en el formulario un campo que no debería poder cambiar.

## El controlador

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l07"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.formulario.ContactoFormulario;
import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.servicio.ContactoServicio;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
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
import org.springframework.web.server.ResponseStatusException;

@Controller
@RequestMapping("/contactos")
public class ContactoControlador {

    private final ContactoServicio contactos;

    public ContactoControlador(ContactoServicio contactos) {
        this.contactos = contactos;
    }

    @GetMapping
    public String lista(@RequestParam(required = false) String buscar, Model modelo) {
        modelo.addAttribute("contactos", buscar == null ? contactos.listar() : contactos.buscar(buscar));
        modelo.addAttribute("buscar", buscar);
        return "contactos/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model modelo) {
        modelo.addAttribute("contacto", buscar(id));
        return "contactos/detalle";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model modelo) {
        modelo.addAttribute("formulario", ContactoFormulario.vacio());
        return "contactos/formulario";
    }

    @PostMapping
    public String crear(@Valid @ModelAttribute("formulario") ContactoFormulario formulario, BindingResult errores,
                        RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            return "contactos/formulario";
        }
        Contacto nuevo = contactos.agregar(formulario);
        redireccion.addFlashAttribute("aviso", "Se agregó a " + nuevo.nombre());
        return "redirect:/contactos/" + nuevo.id();
    }

    @GetMapping("/{id}/editar")
    public String editar(@PathVariable Long id, Model modelo) {
        Contacto contacto = buscar(id);
        modelo.addAttribute("id", id);
        modelo.addAttribute("formulario", new ContactoFormulario(
                contacto.nombre(), contacto.telefono(), contacto.correo(), contacto.cumpleanos()));
        return "contactos/formulario";
    }

    @PostMapping("/{id}")
    public String actualizar(@PathVariable Long id, @Valid @ModelAttribute("formulario") ContactoFormulario formulario,
                             BindingResult errores, Model modelo, RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            modelo.addAttribute("id", id);
            return "contactos/formulario";
        }
        Contacto contacto = contactos.actualizar(id, formulario).orElseThrow(() -> noExiste(id));
        redireccion.addFlashAttribute("aviso", "Se guardaron los cambios de " + contacto.nombre());
        return "redirect:/contactos/" + id;
    }

    @PostMapping("/{id}/eliminar")
    public String eliminar(@PathVariable Long id, RedirectAttributes redireccion) {
        Contacto contacto = buscar(id);
        contactos.eliminar(id);
        redireccion.addFlashAttribute("aviso", "Se eliminó a " + contacto.nombre());
        return "redirect:/contactos";
    }

    private Contacto buscar(Long id) {
        return contactos.porId(id).orElseThrow(() -> noExiste(id));
    }

    private static ResponseStatusException noExiste(Long id) {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "No existe el contacto " + id);
    }
}
```

Las rutas nuevas siguen el patrón de las aplicaciones web clásicas:

| Petición | Qué hace |
| --- | --- |
| `GET /contactos/nuevo` | Muestra el formulario vacío |
| `POST /contactos` | Crea el contacto |
| `GET /contactos/{id}/editar` | Muestra el formulario con los datos actuales |
| `POST /contactos/{id}` | Guarda los cambios |
| `POST /contactos/{id}/eliminar` | Lo elimina |

(Los formularios HTML solo saben hacer `GET` y `POST`, por eso editar y eliminar usan `POST` con rutas distintas en lugar de `PUT` y `DELETE`. En las APIs sí usarás esos métodos.)

### Recibir y validar

```java
public String crear(@Valid @ModelAttribute("formulario") ContactoFormulario formulario, BindingResult errores,
                    RedirectAttributes redireccion) {
```

En esa línea pasa todo:

1. **`@ModelAttribute("formulario")`**: Spring lee los campos del formulario (`nombre=…&telefono=…`), los **convierte** al tipo de cada componente (texto, `LocalDate`…) y crea el *record*. Además, lo deja en el modelo con el nombre `"formulario"`, para volver a mostrarlo.
2. **`@Valid`**: revisa todas las anotaciones del *record*.
3. **`BindingResult errores`**: aquí quedan los errores de conversión y de validación. **Debe ir justo después** del parámetro validado; si no lo pides, un formulario inválido lanza una excepción en lugar de llegar a tu método.

Si `errores.hasErrors()`, se devuelve la misma vista del formulario: como el *record* y los errores están en el modelo, la página se vuelve a dibujar **con lo que la persona escribió** y un mensaje junto a cada campo incorrecto.

### Redirigir con un aviso

Si todo está bien, se guarda y se **redirige** (POST/redirección/GET, como en el módulo anterior): `return "redirect:/contactos/" + nuevo.id()`.

¿Y el aviso "Se agregó a Mario Luna"? Se pone con **`RedirectAttributes.addFlashAttribute`**. Un atributo *flash* se guarda en la **sesión** solo hasta la siguiente petición: sobrevive a la redirección, se muestra una vez y desaparece. Si recargas la página, el aviso ya no está.

## La vista del formulario

Una sola plantilla sirve para crear y para editar:

```html title="src/main/resources/templates/contactos/formulario.html" en="agenda@l07"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza(${id == null} ? 'Nuevo contacto' : 'Editar contacto')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1 th:text="${id == null} ? 'Nuevo contacto' : 'Editar contacto'">Contacto</h1>

    <form th:object="${formulario}" method="post"
          th:action="${id == null} ? @{/contactos} : @{/contactos/{id}(id=${id})}">

        <p th:if="${#fields.hasAnyErrors()}" class="error">Revisa los datos marcados.</p>

        <label>Nombre
            <input th:field="*{nombre}" th:errorclass="invalido" maxlength="80" required>
        </label>
        <small class="error" th:errors="*{nombre}">Error</small>

        <label>Teléfono
            <input th:field="*{telefono}" th:errorclass="invalido" type="tel" required>
        </label>
        <small class="error" th:errors="*{telefono}">Error</small>

        <label>Correo
            <input th:field="*{correo}" th:errorclass="invalido" type="email">
        </label>
        <small class="error" th:errors="*{correo}">Error</small>

        <label>Cumpleaños
            <input th:field="*{cumpleanos}" th:errorclass="invalido" type="date">
        </label>
        <small class="error" th:errors="*{cumpleanos}">Error</small>

        <button>Guardar</button>
        <a th:href="${id == null} ? @{/contactos} : @{/contactos/{id}(id=${id})}">Cancelar</a>
    </form>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

- **`th:object="${formulario}"`** dice qué objeto llena el formulario. Dentro, **`*{nombre}`** es un atajo de `${formulario.nombre}`.
- **`th:field="*{nombre}"`** pone de una vez el `id`, el `name` y el `value` del `<input>`. Así el nombre del campo siempre coincide con el del *record*, y el valor escrito reaparece si hay errores.
- **`th:errors="*{nombre}"`** muestra los mensajes de error de ese campo; si no hay, la etiqueta desaparece.
- **`th:errorclass="invalido"`** agrega la clase `invalido` al campo solo si tiene errores, para marcarlo en rojo.
- **`#fields.hasAnyErrors()`** dice si hay algún error en el formulario.
- El `id` (que el controlador pone solo al editar) decide el título y el `th:action`.

Los atributos `required`, `type="email"` y `type="date"` hacen que el navegador revise y ayude antes de enviar. Son comodidad, no seguridad: la validación que cuenta es la de `@Valid`.

El aviso es un fragmento nuevo en `fragmentos.html`, que la lista y el detalle incluyen:

```html title="src/main/resources/templates/fragmentos.html" en="agenda@l07" fragmento
<p th:fragment="aviso" th:if="${aviso}" class="aviso" th:text="${aviso}">Se guardó el contacto</p>
```

Y el detalle tiene los botones de editar y eliminar. Eliminar es un pequeño formulario `POST` (borrar con un enlace `GET` sería peligroso, como viste en la lección de HTTP), con una confirmación en el navegador:

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l07" fragmento
<p>
    <a th:href="@{/contactos/{id}/editar(id=${contacto.id})}">Editar</a>
</p>
<form method="post" th:action="@{/contactos/{id}/eliminar(id=${contacto.id})}"
      onsubmit="return confirm('¿Eliminar este contacto?')">
    <button class="peligro">Eliminar</button>
</form>
```

El servicio ganó los métodos para guardar, actualizar y eliminar:

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l07" fragmento
public Contacto agregar(ContactoFormulario datos) {
    return agregar(datos.nombre(), datos.telefono(), datos.correo(), datos.cumpleanos());
}

public Optional<Contacto> actualizar(Long id, ContactoFormulario datos) {
    return Optional.ofNullable(contactos.computeIfPresent(id,
            (clave, anterior) -> new Contacto(id, datos.nombre(), datos.telefono(), datos.correo(), datos.cumpleanos())));
}

public boolean eliminar(Long id) {
    return contactos.remove(id) != null;
}
```

`computeIfPresent` reemplaza el contacto solo si existe, de forma segura entre hilos, y devuelve `null` si no existía.

## Una propiedad necesaria

```properties title="src/main/resources/application.properties" en="agenda@l07"
spring.application.name=agenda

# La sesión viaja solo en una cookie, nunca pegada a la URL (;jsessionid=…)
server.servlet.session.tracking-modes=cookie
```

La sesión (donde viven los atributos *flash*) se identifica con una *cookie*, `JSESSIONID`. Si el navegador todavía no la tiene, Tomcat también la pega **en la URL** (`/contactos/4;jsessionid=A291…`), lo que es feo y poco seguro (la URL puede quedar en historiales y registros). Esta propiedad lo impide.

## Probarlo

En el navegador: entra a "Agregar contacto", envía el formulario vacío y mira los errores; llénalo bien y verás el aviso en el detalle. Con `curl`:

```consola
$ curl -s -d "nombre=&telefono=abc&correo=sin-arroba&cumpleanos=2099-01-01" http://localhost:8080/contactos | sed -n '/<form/,/<\/form>/p'
    <form method="post"
          action="/contactos">

        <p class="error">Revisa los datos marcados.</p>

        <label>Nombre
            <input maxlength="80" required id="nombre" name="nombre" value="" class="invalido">
        </label>
        <small class="error">Escribe el nombre</small>

        <label>Teléfono
            <input type="tel" required id="telefono" name="telefono" value="abc" class="invalido">
        </label>
        <small class="error">Solo números, espacios y + ( ) -, entre 7 y 20</small>

        <label>Correo
            <input type="email" id="correo" name="correo" value="sin-arroba" class="invalido">
        </label>
        <small class="error">No parece un correo válido</small>

        <label>Cumpleaños
            <input type="date" id="cumpleanos" name="cumpleanos" value="2099-01-01" class="invalido">
        </label>
        <small class="error">El cumpleaños tiene que ser una fecha pasada</small>

        <button>Guardar</button>
        <a href="/contactos">Cancelar</a>
    </form>
$ curl -i -c galletas.txt -d "nombre=Mario Luna&telefono=222 555 0101&correo=mario@ejemplo.com&cumpleanos=1992-07-30" http://localhost:8080/contactos
HTTP/1.1 302
Set-Cookie: JSESSIONID=C2362C870CF27B7B619614B9A7F43B3C; Path=/; HttpOnly
Location: /contactos/4
Content-Language: es-MX
Content-Length: 0
Date: Thu, 10 Dec 2026 18:30:22 GMT
$ curl -s -b galletas.txt http://localhost:8080/contactos/4 | grep 'class="aviso"'
    <p class="aviso">Se agregó a Mario Luna</p>
$ curl -s -b galletas.txt http://localhost:8080/contactos/4 | grep -c 'class="aviso"'
0
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "" http://localhost:8080/contactos/4/eliminar
302 http://localhost:8080/contactos
```

- Con datos inválidos, el formulario regresa con cada error en su campo y lo escrito intacto.
- Con datos buenos, la respuesta es una redirección (`302`) a `/contactos/4` y llega la *cookie* de la sesión. (`-c` guarda las *cookies* en un archivo y `-b` las manda, como el navegador.)
- La primera vez, el detalle muestra el aviso; la segunda ya no (`grep -c` cuenta 0 líneas): el atributo *flash* se usó una vez y desapareció.

Spring usa `302` para `redirect:`. Los navegadores siempre siguen un `302` después de un `POST` con un `GET`, igual que un `303`.

> [!resumen] En resumen
>
> El *starter* de validación trae Bean Validation. Un *record* en `formulario` describe los campos con reglas (`@NotBlank`, `@Size`, `@Email`, `@Pattern`, `@Past`…). `@Valid @ModelAttribute` convierte y valida; `BindingResult`, justo después, recoge los errores; si hay, se devuelve la vista del formulario. En Thymeleaf, `th:object`, `th:field`, `th:errors` y `th:errorclass` hacen el resto. Si todo sale bien, `redirect:` con un atributo *flash* para el aviso.

> [!ejercicio] Practica
>
> 1. Haz el correo obligatorio. ¿Qué dos anotaciones lleva ahora?
> 2. Agrega un campo `notas` (texto largo, opcional, máximo 500 caracteres) con un `<textarea th:field="*{notas}">`.
> 3. Valida que no haya dos contactos con el mismo teléfono. Esa regla no cabe en una anotación: revísala en el controlador y, si se repite, agrega el error con `errores.rejectValue("telefono", "repetido", "Ya tienes un contacto con ese teléfono")`.
> 4. Quita el `BindingResult` de `crear` y manda el formulario vacío. ¿Qué responde Spring?

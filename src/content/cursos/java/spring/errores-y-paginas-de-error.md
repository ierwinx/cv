---
titulo: "Errores y páginas de error"
resumen: "Excepciones propias en los servicios, un `@ControllerAdvice` que las convierte en respuestas para todos los controladores, el teléfono repetido como error de formulario con `rejectValue`, y páginas de error propias en `templates/error/` en lugar de la *Whitelabel Error Page*."
minutos: 20
orden: 14
---

Hasta ahora, varios errores terminaban mal: un teléfono repetido daba una página 500, un contacto que no existe lanzaba una `ResponseStatusException` desde el controlador, y cualquier dirección equivocada mostraba la página blanca de Spring ("*Whitelabel Error Page*"). En esta lección cada error tendrá su respuesta, escrita **una sola vez**.

## Excepciones del dominio

Los servicios avisan de los problemas con excepciones que **dicen qué pasó**, en el idioma de la aplicación y no en el de HTTP:

```java title="src/main/java/com/tunombre/agenda/servicio/NoEncontradoException.java" en="agenda@l14"
package com.tunombre.agenda.servicio;

/** Se pidió algo (un contacto, un grupo) que no existe. */
public class NoEncontradoException extends RuntimeException {

    public NoEncontradoException(String mensaje) {
        super(mensaje);
    }
}
```

```java title="src/main/java/com/tunombre/agenda/servicio/TelefonoRepetidoException.java" en="agenda@l14"
package com.tunombre.agenda.servicio;

/** Ya hay otro contacto con ese teléfono. */
public class TelefonoRepetidoException extends RuntimeException {

    public TelefonoRepetidoException(String telefono) {
        super("Ya tienes un contacto con el teléfono " + telefono);
    }
}
```

Son no comprobadas (extienden `RuntimeException`), así que no ensucian las firmas y, como viste en la lección anterior, **deshacen la transacción**. Viven en el paquete `servicio` porque son parte de lo que el servicio promete: "si me pides un contacto que no existe, lanzo `NoEncontradoException`".

¿Por qué no lanzar `ResponseStatusException(NOT_FOUND)` desde el servicio? Porque el servicio no debe saber de HTTP: mañana lo usará una tarea programada o una API, y un "404" no significa nada ahí.

## El servicio

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l14" fragmento
public Contacto obtener(Long id) {
    return porId(id).orElseThrow(() -> new NoEncontradoException("No existe el contacto " + id));
}

@Transactional
public Contacto agregar(ContactoFormulario datos) {
    if (repositorio.existsByTelefono(datos.telefono())) {
        throw new TelefonoRepetidoException(datos.telefono());
    }
    return repositorio.save(new Contacto(datos.nombre(), datos.telefono(), datos.correo(), datos.cumpleanos(),
            grupo(datos.grupoId())));
}

@Transactional
public Contacto actualizar(Long id, ContactoFormulario datos) {
    Contacto contacto = obtener(id);
    if (repositorio.existsByTelefonoAndIdNot(datos.telefono(), id)) {
        throw new TelefonoRepetidoException(datos.telefono());
    }
    contacto.setNombre(datos.nombre());
    contacto.setTelefono(datos.telefono());
    contacto.setCorreo(datos.correo());
    contacto.setCumpleanos(datos.cumpleanos());
    contacto.setGrupo(grupo(datos.grupoId()));
    return contacto;
}

@Transactional
public Contacto eliminar(Long id) {
    Contacto contacto = obtener(id);
    repositorio.delete(contacto);
    return contacto;
}
```

- **`obtener(id)`** devuelve el contacto o lanza `NoEncontradoException`. (`porId` sigue devolviendo un `Optional` para la API.)
- **Antes de guardar, revisa el teléfono** con dos consultas nuevas del repositorio: `existsByTelefono` y, al editar, `existsByTelefonoAndIdNot` (otro contacto con ese teléfono, sin contarse a sí mismo).

```java title="src/main/java/com/tunombre/agenda/repositorio/ContactoRepositorio.java" en="agenda@l14" fragmento
boolean existsByTelefono(String telefono);

boolean existsByTelefonoAndIdNot(String telefono, Long id);
```

¿Y la restricción `UNIQUE` de la base de datos? Se queda: es la **red de seguridad**. La revisión del servicio da un mensaje amable en el caso normal; la restricción garantiza que, aunque dos personas guarden el mismo teléfono en el mismo instante, nunca entren dos.

## El controlador

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l14"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.formulario.ContactoFormulario;
import com.tunombre.agenda.modelo.Contacto;
import com.tunombre.agenda.servicio.ContactoServicio;
import com.tunombre.agenda.servicio.TelefonoRepetidoException;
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
@RequestMapping("/contactos")
public class ContactoControlador {

    private final ContactoServicio contactos;

    public ContactoControlador(ContactoServicio contactos) {
        this.contactos = contactos;
    }

    @GetMapping
    public String lista(@RequestParam(required = false) String buscar,
                        @RequestParam(defaultValue = "0") int pagina, Model modelo) {
        if (buscar != null && buscar.isBlank()) {
            buscar = null;
        }
        modelo.addAttribute("pagina", contactos.pagina(buscar, Math.max(pagina, 0)));
        modelo.addAttribute("buscar", buscar);
        return "contactos/lista";
    }

    @GetMapping("/{id}")
    public String detalle(@PathVariable Long id, Model modelo) {
        modelo.addAttribute("contacto", contactos.obtener(id));
        return "contactos/detalle";
    }

    @GetMapping("/nuevo")
    public String nuevo(Model modelo) {
        modelo.addAttribute("formulario", ContactoFormulario.vacio());
        return vistaFormulario(modelo);
    }

    @PostMapping
    public String crear(@Valid @ModelAttribute("formulario") ContactoFormulario formulario, BindingResult errores,
                        Model modelo, RedirectAttributes redireccion) {
        if (errores.hasErrors()) {
            return vistaFormulario(modelo);
        }
        try {
            Contacto nuevo = contactos.agregar(formulario);
            redireccion.addFlashAttribute("aviso", "Se agregó a " + nuevo.getNombre());
            return "redirect:/contactos/" + nuevo.getId();
        } catch (TelefonoRepetidoException e) {
            errores.rejectValue("telefono", "repetido", e.getMessage());
            return vistaFormulario(modelo);
        }
    }

    @GetMapping("/{id}/editar")
    public String editar(@PathVariable Long id, Model modelo) {
        Contacto contacto = contactos.obtener(id);
        modelo.addAttribute("id", id);
        modelo.addAttribute("formulario", new ContactoFormulario(
                contacto.getNombre(), contacto.getTelefono(), contacto.getCorreo(), contacto.getCumpleanos(),
                contacto.getGrupo() == null ? null : contacto.getGrupo().getId()));
        return vistaFormulario(modelo);
    }

    @PostMapping("/{id}")
    public String actualizar(@PathVariable Long id, @Valid @ModelAttribute("formulario") ContactoFormulario formulario,
                             BindingResult errores, Model modelo, RedirectAttributes redireccion) {
        modelo.addAttribute("id", id);
        if (errores.hasErrors()) {
            return vistaFormulario(modelo);
        }
        try {
            Contacto contacto = contactos.actualizar(id, formulario);
            redireccion.addFlashAttribute("aviso", "Se guardaron los cambios de " + contacto.getNombre());
            return "redirect:/contactos/" + id;
        } catch (TelefonoRepetidoException e) {
            errores.rejectValue("telefono", "repetido", e.getMessage());
            return vistaFormulario(modelo);
        }
    }

    @PostMapping("/{id}/eliminar")
    public String eliminar(@PathVariable Long id, RedirectAttributes redireccion) {
        Contacto contacto = contactos.eliminar(id);
        redireccion.addFlashAttribute("aviso", "Se eliminó a " + contacto.getNombre());
        return "redirect:/contactos";
    }

    /** La vista del formulario, con los grupos para elegir. */
    private String vistaFormulario(Model modelo) {
        modelo.addAttribute("grupos", contactos.grupos());
        return "contactos/formulario";
    }
}
```

- Ya no hay `orElseThrow` ni `ResponseStatusException`: el controlador llama a `contactos.obtener(id)` y, si no existe, la excepción **sigue de largo**. Alguien más la atenderá (ahora verás quién).
- **`TelefonoRepetidoException` sí se atrapa aquí**, porque solo el controlador sabe qué hacer: volver a mostrar el formulario con el error junto al campo. **`errores.rejectValue("telefono", "repetido", mensaje)`** agrega un error al `BindingResult` como si lo hubiera encontrado `@Valid`, y `th:errors` lo muestra igual que los demás.

```consola
$ curl -s -d "nombre=Ana Repetida&telefono=222 123 4567" http://localhost:8080/contactos | grep -A3 'id="telefono"'
            <input type="tel" required id="telefono" name="telefono" value="222 123 4567" class="invalido">
        </label>
        <small class="error">Ya tienes un contacto con el teléfono 222 123 4567</small>
$ curl -s -d "nombre=Ana Pérez&telefono=222 765 4321" http://localhost:8080/contactos/1 | grep -A3 'id="telefono"'
            <input type="tel" required id="telefono" name="telefono" value="222 765 4321" class="invalido">
        </label>
        <small class="error">Ya tienes un contacto con el teléfono 222 765 4321</small>
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "nombre=Ana Pérez&telefono=222 123 4567&grupoId=1" http://localhost:8080/contactos/1
302 http://localhost:8080/contactos/1
```

Un contacto nuevo con el teléfono de Ana, y Ana con el teléfono de Luis: los dos regresan al formulario con el mensaje. Guardar a Ana con **su propio** teléfono sí funciona, gracias al `IdNot`.

## `@ControllerAdvice`: un lugar para los errores

```java title="src/main/java/com/tunombre/agenda/controlador/ManejoDeErrores.java" en="agenda@l14"
package com.tunombre.agenda.controlador;

import com.tunombre.agenda.servicio.NoEncontradoException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.ResponseStatus;

/** Lo que responden todos los controladores cuando algo sale mal. */
@ControllerAdvice
public class ManejoDeErrores {

    private static final Logger log = LoggerFactory.getLogger(ManejoDeErrores.class);

    @ExceptionHandler(NoEncontradoException.class)
    @ResponseStatus(HttpStatus.NOT_FOUND)
    public String noEncontrado(NoEncontradoException e, Model modelo) {
        log.info("No encontrado: {}", e.getMessage());
        modelo.addAttribute("mensaje", e.getMessage());
        return "error/404";
    }
}
```

- **`@ControllerAdvice`** es un bean que "aconseja" a **todos** los controladores. Sus métodos **`@ExceptionHandler(Tipo.class)`** se ejecutan cuando cualquier controlador deja escapar una excepción de ese tipo.
- Funcionan como un método de controlador: reciben la excepción y el `Model`, y devuelven el nombre de una vista.
- **`@ResponseStatus(HttpStatus.NOT_FOUND)`** fija el código de la respuesta: sin él, la página de error saldría con un 200, y los buscadores y los programas creerían que la página existe.

Así, "no existe" se maneja **igual** en el detalle, en editar, en eliminar y en la fusión de grupos, sin repetir nada. (`GrupoServicio` también lanza ahora `NoEncontradoException`.)

> [!nota] `@ExceptionHandler` en un solo controlador
>
> Un método `@ExceptionHandler` también puede ir **dentro** de un controlador; entonces solo atiende las excepciones de ese controlador. Úsalo para casos particulares; lo común va en el `@ControllerAdvice`.

## Las páginas de error

Cuando un error no lo atiende nadie (una dirección que no existe, un parámetro inválido, una excepción inesperada), Spring Boot lo manda a su propio controlador de errores, que busca una plantilla en este orden:

1. `templates/error/404.html` (el código exacto)
2. `templates/error/4xx.html` (toda la familia)
3. `templates/error.html` (cualquier error)
4. Si no hay ninguna, la *Whitelabel Error Page*.

La página 404 la comparten el `@ControllerAdvice` (que le pasa `mensaje`) y Spring Boot (que no):

```html title="src/main/resources/templates/error/404.html" en="agenda@l14"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('No encontrado')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1>No encontramos lo que buscas</h1>
    <p th:text="${mensaje} ?: 'La página que pediste no existe.'">La página que pediste no existe.</p>
    <p><a th:href="@{/}">Volver al inicio</a></p>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

`${mensaje} ?: 'texto'` es el **operador Elvis**: si `mensaje` es `null`, usa el texto. Y una página para todo lo demás:

```html title="src/main/resources/templates/error.html" en="agenda@l14"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Error')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1>Algo salió mal</h1>
    <p>No pudimos atender tu petición (error <span th:text="${status}">500</span>).
       Si el problema sigue, intenta de nuevo en un momento.</p>
    <p><a th:href="@{/}">Volver al inicio</a></p>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

Spring Boot le pasa a la plantilla `status`, `error` (el nombre del código, como `Not Found`), `path` y `timestamp`. **No** le pasa el mensaje de la excepción ni la traza, a propósito: podrían revelar detalles internos (nombres de tablas, rutas de archivos) a cualquiera.

```consola
$ curl -s -i http://localhost:8080/contactos/99 | sed -n '1p;/<h1>/,/<\/p>/p'
HTTP/1.1 404
    <h1>No encontramos lo que buscas</h1>
    <p>No existe el contacto 99</p>
$ curl -s -i -H "Accept: text/html" http://localhost:8080/no-existe | sed -n '1p;/<h1>/,/<\/p>/p'
HTTP/1.1 404
    <h1>No encontramos lo que buscas</h1>
    <p>La página que pediste no existe.</p>
$ curl -s -i -H "Accept: text/html" "http://localhost:8080/contactos?pagina=abc" | sed -n '1p;/<h1>/,/<\/p>/p'
HTTP/1.1 400
    <h1>Algo salió mal</h1>
    <p>No pudimos atender tu petición (error <span>400</span>).
       Si el problema sigue, intenta de nuevo en un momento.</p>
$ curl -s http://localhost:8080/no-existe
{"timestamp":"2026-12-10T21:54:45.719Z","status":404,"error":"Not Found","path":"/no-existe"}
```

- El contacto 99 lo atendió el `@ControllerAdvice`, con su mensaje.
- `/no-existe` y `?pagina=abc` los atendió Spring Boot con tus plantillas.
- El último `curl` no pidió HTML (`curl` manda `Accept: */*`), y Spring Boot respondió el mismo error **en JSON**. Los navegadores siempre piden HTML, así que verán tu página. Es útil: el mismo error sirve a personas y a programas.

En el registro queda cada caso, para que tú sí te enteres:

```consola
$ ./gradlew bootRun
…
2026-12-10T15:54:45.576-06:00  INFO 26171 --- [agenda] [omcat-handler-1] c.t.agenda.controlador.ManejoDeErrores   : No encontrado: No existe el contacto 99
2026-12-10T15:54:45.701-06:00  WARN 26171 --- [agenda] [omcat-handler-4] .w.s.m.s.DefaultHandlerExceptionResolver : Resolved [org.springframework.web.method.annotation.MethodArgumentTypeMismatchException: Method parameter 'pagina': Failed to convert value of type 'java.lang.String' to required type 'int'; For input string: "abc"]
```

> [!consejo] ¿Y los errores 500?
>
> Una excepción inesperada (un `NullPointerException`, la base de datos caída) también llega a `error.html`, con `status` 500, y Spring escribe la traza completa en el registro con nivel `ERROR`. No la atrapes "por si acaso" en cada método: deja que llegue, que se registre y que la persona vea una página amable. Atrapa solo lo que sabes resolver, como el teléfono repetido.

> [!resumen] En resumen
>
> Los servicios lanzan excepciones del dominio (`NoEncontradoException`, `TelefonoRepetidoException`), sin saber de HTTP. El controlador atrapa las que se resuelven en su pantalla (`rejectValue` para mostrar un error junto a un campo). Las demás las atiende un `@ControllerAdvice` con métodos `@ExceptionHandler` y `@ResponseStatus`, en un solo lugar. Lo que nadie atiende lo muestra Spring Boot con `templates/error/<código>.html`, `error/4xx.html` o `error.html`, sin revelar detalles internos.

> [!ejercicio] Practica
>
> 1. Crea `templates/error/4xx.html` y comprueba con `?pagina=abc` que ahora se usa en lugar de `error.html`.
> 2. Agrega al `@ControllerAdvice` un `@ExceptionHandler(DataIntegrityViolationException.class)` que responda 409 con una página "Ese dato ya existe". ¿En qué caso llegaría ahí, si el servicio ya revisa el teléfono?
> 3. Muestra en `error.html` el valor de `${path}`. ¿Qué otros datos tiene disponibles?
> 4. Haz que la fusión de un grupo inexistente regrese a `/grupos` con un aviso, en lugar de la página 404. ¿Dónde atrapas la excepción?

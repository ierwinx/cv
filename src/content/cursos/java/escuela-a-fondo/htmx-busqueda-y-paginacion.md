---
titulo: "htmx: búsqueda y paginación en vivo"
resumen: "Una página que cambia sin recargar y sin escribir JavaScript: htmx como WebJar, `hx-get`, `hx-trigger` con `delay`, `hx-target` y `hx-swap`, `hx-push-url`, la herencia con `:inherited`, un fragmento de Thymeleaf que el controlador devuelve solo cuando htmx pide una parte (`HX-Request-Type`), el botón Atrás, la cabecera `Vary` y por qué la página sigue funcionando sin JavaScript."
minutos: 35
orden: 4
---

La lista de alumnos funciona, pero cada búsqueda, cada cambio de grado y cada «Siguiente →» **recarga toda la página**: el menú, los estilos, el pie… para cambiar una tabla. Hoy se resuelve con JavaScript: una biblioteca (React, Vue…) que pide datos en JSON y vuelve a dibujar la página en el navegador. Es mucho para esto, y trae su propio mundo (un *build*, un estado, otra forma de validar).

**htmx** ofrece otra idea: el **servidor sigue mandando HTML**, como siempre, y htmx solo se encarga de pedir un **pedazo** de HTML y ponerlo en su lugar. Sin escribir una línea de JavaScript: se le dice qué hacer con **atributos** en las etiquetas, como `href` o `action`. Y todo lo que ya sabes (Thymeleaf, Spring Security, validación) sigue igual.

## Instalar htmx: un WebJar

htmx es un archivo `.js`. En vez de copiarlo a mano a `static/` (y acordarse de actualizarlo), se pide como cualquier dependencia de Gradle, empaquetado como **WebJar**: un `.jar` que trae archivos del navegador.

```kotlin title="build.gradle.kts" en="escuela@l15" fragmento
// htmx, empaquetado como WebJar: se sirve desde /webjars/htmx.org/… sin copiar nada a mano (trae sus extensiones en dist/ext)
implementation("org.webjars.npm:htmx.org:4.0.2")
implementation("org.webjars:webjars-locator-lite:1.1.0")
```

Spring Boot sirve todo lo que haya en un WebJar bajo **`/webjars/`**. La biblioteca `webjars-locator-lite` permite pedirlo **sin la versión** en la ruta: `/webjars/htmx.org/dist/htmx.min.js` en vez de `/webjars/htmx.org/4.0.2/dist/htmx.min.js`. Subir de versión es cambiar un número en `build.gradle.kts`, y ninguna plantilla se entera. El mismo WebJar trae las **extensiones** oficiales de htmx en `dist/ext/` (usarás una en la lección de tiempo real).

La etiqueta va en el `<head>` común, el fragmento `cabeza` de `fragmentos.html`:

```html title="src/main/resources/templates/fragmentos.html" en="escuela@l15" fragmento
<!-- htmx: sin la versión en la ruta, la resuelve webjars-locator-lite -->
<script th:src="@{/webjars/htmx.org/dist/htmx.min.js}" defer></script>
```

`defer` hace que el navegador lo cargue sin detener la página y lo ejecute al terminar de leerla.

> [!aviso] Un recurso público: `/webjars/**`
>
> La primera versión de esta lección dejaba `/webjars/**` detrás del inicio de sesión. Al abrir `/login` en un navegador, la consola decía *Refused to execute script … because its MIME type ('text/html') is not executable*: como todas las páginas llevan el script y la página de login **todavía no tiene sesión**, Spring Security respondía al script con una redirección a… la página de login (HTML), y el navegador se negaba a ejecutarla como JavaScript. Es el mismo caso de `/css/**`: lo que usa la página de login tiene que ser público. Es una librería, sin datos de nadie:

```java title="src/main/java/com/tunombre/escuela/config/SeguridadConfig.java" en="escuela@l15" fragmento
.requestMatchers("/css/**", "/webjars/**", "/error", "/login", "/recuperar/**").permitAll()
```

## Cómo funciona htmx, en cuatro atributos

Un elemento con `hx-get="/alumnos"` pide esa dirección con `GET` cuando pasa algo, y mete lo que recibe en otro lugar de la página. Cada parte tiene su atributo:

| Atributo | Responde a | Ejemplo |
| --- | --- | --- |
| `hx-get` (o `hx-post`…) | **A dónde** pedir | `hx-get="/alumnos"` |
| `hx-trigger` | **Cuándo** pedir | `input delay:300ms, change` |
| `hx-target` | **Dónde** poner la respuesta | `hx-target="#resultados"` |
| `hx-swap` | **Cómo** ponerla | `outerHTML` (reemplaza el elemento entero) |

## La búsqueda en vivo

```html title="src/main/resources/templates/alumnos/lista.html" en="escuela@l15" fragmento
<!-- Sin JavaScript es un formulario GET de siempre (el botón Buscar). Con htmx, además, busca mientras se escribe -->
<form method="get" th:action="@{/alumnos}" th:object="${filtro}" class="filtros"
      th:hx-get="@{/alumnos}"
      hx-trigger="input delay:300ms, change, submit"
      hx-target="#resultados" hx-swap="outerHTML" hx-push-url="true" hx-indicator="#buscando">
    <input th:field="*{texto}" placeholder="Nombre o matrícula" aria-label="Buscar" autocomplete="off">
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
    <span id="buscando" class="htmx-indicator">Buscando…</span>
</form>
```

- **El formulario sigue siendo un formulario GET normal** (`method="get"`, `th:action`, el botón «Buscar»). Si el JavaScript no carga, o el navegador no lo soporta, o la persona usa un lector de pantalla, **todo sigue funcionando**, recargando la página como antes. A eso se le llama *mejora progresiva*: htmx se **suma**, no es requisito.
- **`th:hx-get`**: Thymeleaf procesa cualquier atributo con `th:` delante, así que `@{/alumnos}` se resuelve igual que en `th:href` (con el contexto de la aplicación).
- **`hx-get` en un `<form>`** manda los valores de **todos sus campos** como parámetros (`?texto=ana&grado=&grupo=`): exactamente lo que mandaría el formulario normal.
- **`hx-trigger="input delay:300ms, change, submit"`**: tres disparadores. `input` ocurre en cada tecla; `delay:300ms` espera a que se deje de escribir 300 ms antes de pedir, para no hacer una consulta por letra. `change` es para los `<select>`. `submit` es el botón «Buscar» (htmx cancela el envío normal y lo hace él).
- **`hx-target="#resultados"` con `hx-swap="outerHTML"`**: la respuesta reemplaza **el elemento completo** `#resultados` (el que **trae su propio `id`** en la respuesta; con el `innerHTML` de siempre quedaría un `#resultados` dentro de otro).
- **`hx-push-url="true"`**: htmx actualiza la **dirección** del navegador (`/alumnos?texto=ana…`). Sin esto, buscar «ana» y recargar la página mostraría **todos** los alumnos, y el botón «atrás» no volvería a la búsqueda anterior. Con esto, cada búsqueda es un enlace que se puede copiar y compartir.
- **`hx-indicator`**: el elemento que se muestra mientras la petición está en curso. Lleva la clase `htmx-indicator` (invisible); htmx le agrega `htmx-request` mientras espera la respuesta, y el CSS que trae htmx lo hace aparecer. No escribes ni una regla de estilo.

## El fragmento

Falta lo importante: ¿qué responde el servidor? Si respondiera la página completa, htmx metería un `<html>` entero **dentro** de la tabla. El servidor tiene que responder **solo la parte que cambia**. Thymeleaf lo permite con un **fragmento**: un pedazo de plantilla con nombre.

```html title="src/main/resources/templates/alumnos/lista.html" en="escuela@l15" fragmento
<!-- Esto es lo que htmx cambia: el controlador responde solo este fragmento cuando la petición viene de htmx -->
<div id="resultados" th:fragment="resultados">
```

`th:fragment="resultados"` le pone nombre a ese `<div>`: la tabla, el mensaje de «no hay alumnos» y la paginación. La página completa lo usa tal cual; el controlador puede pedir **solo ese fragmento** con la sintaxis `plantilla :: fragmento`:

```java title="src/main/java/com/tunombre/escuela/controlador/AlumnoControlador.java" en="escuela@l15" fragmento
@GetMapping
public String lista(@ModelAttribute("filtro") FiltroAlumnos filtro,
                    @RequestParam(defaultValue = "0") int pagina,
                    @RequestHeader(value = "HX-Request-Type", required = false) String tipo,
                    Authentication usuario, Model modelo, HttpServletResponse respuesta) {
    // Un docente solo encuentra a los alumnos de sus grupos
    modelo.addAttribute("pagina", alumnos.buscar(filtro, Permisos.docenteOTodos(usuario), pagina));
    // La misma dirección responde dos cosas distintas según quién pregunta: que ninguna caché las confunda
    respuesta.addHeader("Vary", "HX-Request-Type");
    // htmx avisa si va a cambiar solo una parte («partial»: la tabla y la paginación) o la página entera («full»:
    // al volver con el botón Atrás, htmx pide la dirección otra vez para todo el cuerpo). El navegador solo, sin htmx,
    // no manda el encabezado: página completa
    return "partial".equals(tipo) ? "alumnos/lista :: resultados" : "alumnos/lista";
}
```

- htmx agrega cabeceras propias a **todas** sus peticiones. **`HX-Request-Type`** dice qué va a hacer con la respuesta: `partial` si la pone en una parte de la página (aquí, en `#resultados`) o `full` si va a reemplazar **todo** el `<body>`. El navegador solo, sin htmx, no la manda. Por eso el controlador responde el fragmento únicamente con `partial`: en cualquier otro caso, la página completa.
- ¿Cuándo pide htmx una página `full`? Al usar el **botón Atrás**. htmx no guarda copias de las páginas en el navegador: cuando vuelves a una dirección que él agregó con `hx-push-url`, la pide **otra vez** al servidor (con la cabecera `HX-History-Restore-Request: true`) y reemplaza el cuerpo entero. Si el controlador respondiera el fragmento, Atrás dejaría la pantalla con una tabla suelta, sin menú ni buscador.
- Es **la misma dirección** y **el mismo método de controlador**: la regla de seguridad (un docente solo ve a los alumnos de sus grupos) y la búsqueda se escriben **una vez**. No hay una «API para htmx» aparte que pueda olvidar un permiso.
- **`Vary: HX-Request-Type`** avisa a las cachés (la del navegador, la de un servidor intermedio) que la respuesta **depende** de esa cabecera. Sin él, el navegador podría guardar el fragmento como respuesta de `/alumnos?texto=ana` y, al volver con el botón «atrás», mostrar un pedazo de HTML sin estilos en lugar de la página.

## La paginación

```html title="src/main/resources/templates/alumnos/lista.html" en="escuela@l15" fragmento
<nav class="paginas" th:if="${pagina.totalPages > 1}" hx-target:inherited="#resultados" hx-swap:inherited="outerHTML" hx-push-url:inherited="true">
    <a th:if="${pagina.hasPrevious()}"
       th:href="@{/alumnos(pagina=${pagina.number - 1}, texto=${filtro.texto}, grado=${filtro.grado}, grupo=${filtro.grupo})}"
       th:hx-get="@{/alumnos(pagina=${pagina.number - 1}, texto=${filtro.texto}, grado=${filtro.grado}, grupo=${filtro.grupo})}">← Anterior</a>
    <span th:text="|Página ${pagina.number + 1} de ${pagina.totalPages} (${pagina.totalElements} alumnos)|">Página 1 de 2</span>
    <a th:if="${pagina.hasNext()}"
       th:href="@{/alumnos(pagina=${pagina.number + 1}, texto=${filtro.texto}, grado=${filtro.grado}, grupo=${filtro.grupo})}"
       th:hx-get="@{/alumnos(pagina=${pagina.number + 1}, texto=${filtro.texto}, grado=${filtro.grado}, grupo=${filtro.grupo})}">Siguiente →</a>
</nav>
```

Cada enlace tiene **los dos**: `th:href` (para el navegador sin htmx) y `th:hx-get` (para htmx). `hx-target`, `hx-swap` y `hx-push-url` se escriben **una vez** en el `<nav>`, con **`:inherited`** al final del nombre: así pasan a todos los elementos de dentro. En htmx los atributos **no se heredan** si no lo pides; esa terminación lo dice en el mismo lugar donde se escribe, y nadie se lleva la sorpresa de un `hx-target` que llegó de un elemento lejano. Los enlaces conservan el texto de búsqueda y los filtros, y el `pagina` del enlace pasa a la dirección del navegador.

## Pruébalo

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt -D - -o completa.html "http://localhost:8080/alumnos?texto=ana" | tr -d '\r' | grep -iE "^(HTTP|vary)"
HTTP/1.1 200
Vary: HX-Request-Type
$ grep -c "<html" completa.html; grep -o 'src="[^"]*htmx[^"]*"' completa.html
1
src="/webjars/htmx.org/4.0.2/dist/htmx.min.js"
$ curl -s -b galletas.txt -H "HX-Request: true" -H "HX-Request-Type: partial" "http://localhost:8080/alumnos?texto=ana" -o fragmento.html
$ grep -c "<html" fragmento.html; wc -c < completa.html; wc -c < fragmento.html
0
    3390
     552
$ grep -E "<div id=|López" fragmento.html
<div id="resultados">
                        <td><a href="/alumnos/1">López García, Ana</a></td>
$ curl -s -b galletas.txt -H "HX-Request: true" -H "HX-Request-Type: full" -H "HX-History-Restore-Request: true" "http://localhost:8080/alumnos?texto=ana" | grep -c "<html"
1
$ curl -s -b galletas.txt -H "HX-Request: true" -H "HX-Request-Type: partial" "http://localhost:8080/alumnos?pagina=1" | grep -oE 'hx-get="[^"]*"|Página [0-9] de [0-9]'
hx-get="/alumnos?pagina=0&amp;texto=&amp;grado=&amp;grupo="
Página 2 de 2
$ curl -s -o /dev/null -w "%{http_code} %{content_type}\n" http://localhost:8080/webjars/htmx.org/dist/htmx.min.js
200 text/javascript
$ rm completa.html fragmento.html
```

Con `curl` se ve la diferencia: la misma dirección responde la página completa (con `<html>`, el menú y el `<script>` de htmx) o solo el fragmento, que es mucho más corto. La petición de Atrás (`full`) vuelve a recibir la página completa. Fíjate en el `src` del script: en la plantilla escribiste `/webjars/htmx.org/dist/…` y el HTML que sale dice `/webjars/htmx.org/4.0.2/dist/…`. Spring le **agrega la versión** al enlace al generar la página, así el navegador puede guardar el archivo por mucho tiempo, y al subir de versión pide el nuevo sin que nadie limpie su caché. Las dos rutas funcionan.

Para ver el efecto, abre `/alumnos` en el navegador, escribe «ana» en el buscador y observa dos cosas: la tabla cambia **sin que la página parpadee** (el menú no se vuelve a pintar, y lo que hayas escrito sigue ahí), y la dirección de la pestaña cambia a `/alumnos?texto=ana…`. Haz clic en «Siguiente →» y lo mismo: solo la tabla. Luego usa el botón Atrás: vuelves a la búsqueda anterior con la página entera.

## Las pruebas

```java title="src/test/java/com/tunombre/escuela/HtmxAlumnosTest.java" en="escuela@l15" fragmento
void conHtmxLaRespuestaEsSoloElFragmento() {
    var respuesta = mvc.get().uri("/alumnos").param("texto", "ana")
            .header("HX-Request", "true").header("HX-Request-Type", "partial").exchange();

    assertThat(respuesta).hasStatusOk().bodyText()
            .contains("id=\"resultados\"", "Ana")
            .doesNotContain("<html", "<header", "Control escolar ·");
}
```

```java title="src/test/java/com/tunombre/escuela/HtmxAlumnosTest.java" en="escuela@l15" fragmento
void alVolverConAtrasHtmxPideLaPaginaCompleta() {
    // Al restaurar el historial, htmx vuelve a pedir la dirección para reemplazar todo el cuerpo («full»)
    var respuesta = mvc.get().uri("/alumnos").param("texto", "ana").header("HX-Request", "true")
            .header("HX-Request-Type", "full").header("HX-History-Restore-Request", "true").exchange();

    assertThat(respuesta).hasStatusOk().bodyText().contains("<html", "<header", "id=\"resultados\"");
}
```

```consola
$ ./gradlew test --tests '*HtmxAlumnosTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
HtmxAlumnosTest > elScriptDeHtmxSeSirveSinSesionParaQueTambienCargueEnElLogin() PASSED
HtmxAlumnosTest > alVolverConAtrasHtmxPideLaPaginaCompleta() PASSED
HtmxAlumnosTest > sinHtmxLaRespuestaEsLaPaginaCompleta() PASSED
HtmxAlumnosTest > elFragmentoRespetaLosPermisosDeLaPagina() PASSED
HtmxAlumnosTest > conHtmxLaRespuestaEsSoloElFragmento() PASSED
BUILD SUCCESSFUL in 5s
```

> [!resumen] En resumen
>
> htmx deja el HTML en el servidor: **atributos** (`hx-get`, `hx-trigger`, `hx-target`, `hx-swap`, `hx-push-url`) dicen qué pedir, cuándo, y dónde poner la respuesta; con `:inherited` pasan a los elementos de dentro. El servidor responde un **fragmento** de Thymeleaf cuando `HX-Request-Type` vale `partial` (y la página entera con `full`, como al usar Atrás), con `Vary` para las cachés, **en el mismo método** que sirve la página completa, así que los permisos y la lógica no se duplican. Y la página sigue funcionando sin JavaScript.

> [!ejercicio] Retos
>
> 1. Agrega `hx-trigger="keyup changed delay:300ms"` en lugar de `input` y compara: ¿qué pasa al pegar texto con el ratón?
> 2. Muestra la cantidad de resultados en el título de la pestaña. (Pista: htmx puede cambiar `<title>` si la respuesta trae uno.)
> 3. Haz que la lista de **docentes** también busque en vivo. ¿Cuánto del código de esta lección puedes reutilizar sin copiarlo?
> 4. Agrega `hx-disable="find button"` al formulario y mira qué hace mientras la petición está en curso.
> 5. Pon un `Thread.sleep(2000)` en el servicio y escribe rápido. Mientras una búsqueda está en curso, htmx **forma en la fila** solo la siguiente y descarta las demás. ¿Qué cambia con `hx-sync="replace"`? (Pista: cancela la búsqueda vieja en cuanto llega una nueva.)

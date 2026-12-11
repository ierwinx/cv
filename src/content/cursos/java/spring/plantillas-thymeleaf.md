---
titulo: "Plantillas con Thymeleaf"
resumen: "Las expresiones de Thymeleaf (`${…}`, `@{…}`, `|…|`, `~{…}`), condicionales con `th:if`/`th:unless`, repeticiones con estado, clases condicionales, fechas con `#temporals` y fragmentos reutilizables para la cabecera, el menú y el pie de todas las páginas."
minutos: 22
orden: 5
---

Cada página de la agenda repite lo mismo: el `<head>` con el CSS, el menú, el pie. Copiarlo en cada archivo es la receta para que, al cambiar el menú, se te olvide alguna página. En esta lección harás que todas las páginas compartan esas piezas y aprenderás el resto de lo que Thymeleaf ofrece para mostrar datos.

## Las expresiones

Thymeleaf tiene cuatro tipos de expresiones, cada una con su símbolo:

| Expresión | Para qué | Ejemplo |
| --- | --- | --- |
| `${…}` | Un valor del modelo | `${contacto.nombre}` |
| `@{…}` | Un enlace dentro de la aplicación | `@{/contactos/{id}(id=${contacto.id})}` |
| `\|…\|` | Un texto con valores intercalados | `\|mailto:${contacto.correo}\|` |
| `~{…}` | Un fragmento de otra plantilla | `~{fragmentos :: menu}` |

Dentro de `${…}` puedes llamar métodos (`${contactos.size()}`, `${contacto.nombre.toUpperCase()}`), comparar (`${buscar != null}`, `${fila.count > 3}`), usar operadores (`and`, `or`, `not`) y el operador condicional `condición ? sí : no`.

## Fragmentos: escribir una vez, usar en todas

Crea `templates/fragmentos.html` con las piezas comunes. Cada una se marca con **`th:fragment`** y un nombre:

```html title="src/main/resources/templates/fragmentos.html" en="agenda@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">

<head th:fragment="cabeza(titulo)">
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title th:text="${titulo} + ' · Agenda'">Agenda</title>
    <link rel="stylesheet" th:href="@{/css/estilos.css}">
</head>

<body>
    <nav th:fragment="menu" class="menu">
        <a th:href="@{/}">Inicio</a>
        <a th:href="@{/contactos}">Contactos</a>
    </nav>

    <footer th:fragment="pie" class="pie">
        Agenda · hecha con Spring Boot
    </footer>
</body>
</html>
```

- `cabeza(titulo)` es un fragmento **con parámetro**: cada página le pasa su título.
- El `<body>` de este archivo solo sirve para agrupar los fragmentos; nunca se muestra como página.

Y cada página **reemplaza** sus etiquetas por los fragmentos con **`th:replace`**:

```html title="src/main/resources/templates/inicio.html" en="agenda@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Inicio')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1 th:text="${titulo}">Agenda</h1>
    <p>Hoy es <strong th:text="${#temporals.format(hoy, 'EEEE d ''de'' MMMM ''de'' yyyy')}">lunes</strong>.</p>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

`<head th:replace="~{fragmentos :: cabeza('Inicio')}">` significa: "cambia esta etiqueta completa por el fragmento `cabeza` del archivo `fragmentos.html`, con el título `'Inicio'`". Ahora, para agregar un enlace al menú, cambias un solo archivo.

(Existe también `th:insert`, que mete el fragmento **dentro** de la etiqueta en lugar de reemplazarla.)

## Fechas: `#temporals`

Thymeleaf trae **objetos de utilidad** que empiezan con `#`. El más usado es **`#temporals`**, para fechas de `java.time`:

```html
<strong th:text="${#temporals.format(hoy, 'EEEE d ''de'' MMMM ''de'' yyyy')}">lunes</strong>
```

El patrón es el mismo de `DateTimeFormatter` (lección de fechas): `EEEE` el día de la semana, `d` el día, `MMMM` el mes con letra, `yyyy` el año. Los textos fijos van entre comillas simples, y como el atributo ya usa comillas simples, se escriben dobles: `''de''`. El resultado: "jueves 10 de diciembre de 2026".

El **idioma** de los nombres de días y meses sale del encabezado `Accept-Language` del navegador; si no viene, del idioma del sistema. En la lección de configuración lo fijarás en español para todos.

Otros objetos útiles: `#strings` (`#strings.abbreviate(texto, 30)`, `#strings.isEmpty(…)`), `#numbers` (`#numbers.formatDecimal(promedio, 1, 2)`), `#lists` (`#lists.isEmpty(…)`, `#lists.size(…)`).

## La lista, completa

```html title="src/main/resources/templates/contactos/lista.html" en="agenda@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Contactos')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1>Contactos</h1>

    <form method="get" th:action="@{/contactos}">
        <input name="buscar" th:value="${buscar}" placeholder="Buscar por nombre">
        <button>Buscar</button>
    </form>

    <p th:if="${buscar != null}">
        Resultados para «<span th:text="${buscar}">texto</span>»:
        <span th:text="${contactos.size()}">0</span>
        <a th:href="@{/contactos}">(ver todos)</a>
    </p>

    <p th:if="${contactos.isEmpty()}" class="vacio">No hay contactos que mostrar.</p>

    <table th:unless="${contactos.isEmpty()}">
        <thead>
            <tr><th>#</th><th>Nombre</th><th>Teléfono</th><th>Cumpleaños</th></tr>
        </thead>
        <tbody>
            <tr th:each="contacto, fila : ${contactos}" th:classappend="${fila.odd} ? 'non'">
                <td th:text="${fila.count}">1</td>
                <td><a th:href="@{/contactos/{id}(id=${contacto.id})}" th:text="${contacto.nombre}">Nombre</a></td>
                <td th:text="${contacto.telefono}">222 000 0000</td>
                <td th:text="${contacto.cumpleanos} ? ${#temporals.format(contacto.cumpleanos, 'd ''de'' MMMM')} : '—'">1 de enero</td>
            </tr>
        </tbody>
    </table>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

Lo nuevo:

- **`th:if="${…}"`** muestra la etiqueta solo si la condición se cumple; **`th:unless`** solo si **no** se cumple. Aquí: el aviso "No hay contactos" o la tabla, nunca los dos. Y el resumen de la búsqueda solo si se buscó algo.
- **`th:each="contacto, fila : ${contactos}"`**: la segunda variable, `fila`, es el **estado** de la repetición: `fila.count` (1, 2, 3…), `fila.index` (desde 0), `fila.first`, `fila.last`, `fila.odd`, `fila.even`, `fila.size`.
- **`th:classappend="${fila.odd} ? 'non'"`** agrega la clase `non` a las filas impares, para pintarlas de otro color. (Un condicional sin `:` da `null` cuando no se cumple, y entonces no agrega nada.)
- El cumpleaños usa el operador condicional: si existe, la fecha formateada; si es `null`, una raya.

## El detalle

```html title="src/main/resources/templates/contactos/detalle.html" en="agenda@l05"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza(${contacto.nombre})}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1 th:text="${contacto.nombre}">Nombre</h1>

    <dl>
        <dt>Teléfono</dt>
        <dd><a th:href="|tel:${contacto.telefono}|" th:text="${contacto.telefono}">222 000 0000</a></dd>
        <dt>Correo</dt>
        <dd><a th:href="|mailto:${contacto.correo}|" th:text="${contacto.correo}">correo@ejemplo.com</a></dd>
        <th:block th:if="${contacto.cumpleanos != null}">
            <dt>Cumpleaños</dt>
            <dd th:text="${#temporals.format(contacto.cumpleanos, 'd ''de'' MMMM')}">1 de enero</dd>
        </th:block>
    </dl>

    <p><a th:href="@{/contactos}">← Volver a la lista</a></p>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

- `th:href="|tel:${contacto.telefono}|"` arma un enlace que, en un celular, llama al número; `mailto:` abre el correo. Las barras `|…|` evitan concatenar con `+`.
- **`<th:block>`** es una etiqueta que no existe en HTML: Thymeleaf la quita y deja solo su contenido. Sirve para aplicar un `th:if` a **varias** etiquetas juntas (aquí, el `<dt>` y el `<dd>` del cumpleaños).
- El fragmento `cabeza` recibe el nombre del contacto como título: `cabeza(${contacto.nombre})`.

Y unos estilos para la tabla, el menú y el pie:

```css title="src/main/resources/static/css/estilos.css" en="agenda@l05"
body {
    font-family: system-ui, sans-serif;
    max-width: 52rem;
    margin: 2rem auto;
    padding: 0 1rem;
    color: #1f2933;
}

h1 {
    color: #2f6f3e;
}

a {
    color: #2f6f3e;
}

.menu {
    display: flex;
    gap: 1rem;
    padding-bottom: 0.75rem;
    border-bottom: 1px solid #d9e2ec;
}

table {
    width: 100%;
    border-collapse: collapse;
}

th, td {
    text-align: left;
    padding: 0.4rem 0.6rem;
}

tr.non {
    background: #f0f4f8;
}

.vacio {
    color: #7b8794;
}

.pie {
    margin-top: 3rem;
    font-size: 0.85rem;
    color: #7b8794;
}
```

## El resultado

```consola
$ curl -s http://localhost:8080/
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Inicio · Agenda</title>
    <link rel="stylesheet" href="/css/estilos.css">
</head>
<body>
    <nav class="menu">
        <a href="/">Inicio</a>
        <a href="/contactos">Contactos</a>
    </nav>

    <h1>Mi agenda</h1>
    <p>Hoy es <strong>jueves 10 de diciembre de 2026</strong>.</p>

    <footer class="pie">
        Agenda · hecha con Spring Boot
    </footer>
</body>
</html>
$ curl -s http://localhost:8080/contactos | sed -n '/<table>/,/<\/table>/p'
    <table>
        <thead>
            <tr><th>#</th><th>Nombre</th><th>Teléfono</th><th>Cumpleaños</th></tr>
        </thead>
        <tbody>
            <tr class="non">
                <td>1</td>
                <td><a href="/contactos/1">Ana Pérez</a></td>
                <td>222 123 4567</td>
                <td>14 de marzo</td>
            </tr>
            <tr>
                <td>2</td>
                <td><a href="/contactos/2">Luis Gómez</a></td>
                <td>222 765 4321</td>
                <td>—</td>
            </tr>
            <tr class="non">
                <td>3</td>
                <td><a href="/contactos/3">Sofía Ruiz</a></td>
                <td>55 1234 5678</td>
                <td>24 de diciembre</td>
            </tr>
        </tbody>
    </table>
$ curl -s "http://localhost:8080/contactos?buscar=xyz" | sed -n '/<h1>/,/<footer/p'
    <h1>Contactos</h1>

    <form method="get" action="/contactos">
        <input name="buscar" value="xyz" placeholder="Buscar por nombre">
        <button>Buscar</button>
    </form>

    <p>
        Resultados para «<span>xyz</span>»:
        <span>0</span>
        <a href="/contactos">(ver todos)</a>
    </p>

    <p class="vacio">No hay contactos que mostrar.</p>



    <footer class="pie">
$ curl -s http://localhost:8080/contactos/1 | sed -n '/<dl>/,/<\/dl>/p'
    <dl>
        <dt>Teléfono</dt>
        <dd><a href="tel:222 123 4567">222 123 4567</a></dd>
        <dt>Correo</dt>
        <dd><a href="mailto:ana@ejemplo.com">ana@ejemplo.com</a></dd>

            <dt>Cumpleaños</dt>
            <dd>14 de marzo</dd>

    </dl>
```

Las etiquetas con `th:if` que no se cumplieron desaparecieron (quedan líneas en blanco donde estaban, que el navegador ignora).

> [!consejo] Thymeleaf siempre escapa… salvo que le digas
>
> `th:text` escapa los caracteres especiales de HTML, así que la inyección de HTML de la lección de formularios ya no es un problema. Existe `th:utext` ("*unescaped*"), que **no** escapa: úsalo solo con HTML que tú generaste, nunca con datos que escribió alguien.

> [!resumen] En resumen
>
> `${…}` lee el modelo, `@{…}` arma enlaces, `|…|` intercala valores y `~{…}` trae fragmentos. Los fragmentos (`th:fragment`, con parámetros) se usan con `th:replace` para no repetir la cabecera, el menú y el pie. `th:if`/`th:unless` muestran u ocultan, `th:each` repite con una variable de estado (`count`, `odd`…), `th:classappend` agrega clases y `th:block` agrupa sin dejar etiqueta. `#temporals.format` formatea fechas.

> [!ejercicio] Practica
>
> 1. Agrega al menú un enlace "Acerca de" y comprueba que aparece en todas las páginas cambiando solo `fragmentos.html`.
> 2. Haz que el menú marque la sección actual: pasa un parámetro al fragmento (`menu(activo)`) y usa `th:classappend` para poner la clase `activo` al enlace correspondiente.
> 3. Muestra en la lista, junto al cumpleaños, cuántos años cumple este año (pista: `${T(java.time.LocalDate).now().year - contacto.cumpleanos.year}`, o mejor, un método `edad()` en el *record*).
> 4. Muestra en `inicio.html` cuántos contactos hay. ¿Qué tienes que agregar en `InicioControlador`?

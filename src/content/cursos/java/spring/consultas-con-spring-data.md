---
titulo: "Consultas, páginas y orden"
resumen: "Divide la lista en páginas con `Pageable` y `Page`, ordena con `Sort`, escribe consultas propias en JPQL con `@Query` y parámetros con nombre, y usa SQL de PostgreSQL con `nativeQuery` cuando JPQL no alcanza."
minutos: 22
orden: 11
---

Con tres contactos, una lista de una sola página está bien. Con trescientos, no: la página tarda, el navegador sufre y nadie encuentra nada. En esta lección la lista se divide en **páginas** y aprenderás a escribir las consultas que no caben en el nombre de un método.

Primero, más datos para probar. La migración repetible de ejemplo ahora tiene doce contactos (al cambiar su contenido, Flyway la vuelve a aplicar, y `ON CONFLICT` se salta los que ya estaban):

```sql title="src/main/resources/db/datos/R__contactos_de_ejemplo.sql" en="agenda@l11"
-- Datos de ejemplo para desarrollar. Solo se cargan con el perfil dev.
INSERT INTO contactos (nombre, telefono, correo, cumpleanos) VALUES
    ('Ana Pérez',       '222 123 4567', 'ana@ejemplo.com',      '1990-03-14'),
    ('Luis Gómez',      '222 765 4321', 'luis@ejemplo.com',     NULL),
    ('Sofía Ruiz',      '55 1234 5678', 'sofia@ejemplo.com',    '1985-12-24'),
    ('Carlos Méndez',   '33 2345 6789', 'carlos@correo.mx',     '1978-12-03'),
    ('Daniela Ortiz',   '81 3456 7890', 'dani@correo.mx',       '2001-07-19'),
    ('Elena Vargas',    '222 234 5678', 'elena@escuela.edu.mx', '1995-12-31'),
    ('Fernando Castro', '55 4567 8901', NULL,                   NULL),
    ('Gabriela Núñez',  '222 345 6789', 'gaby@ejemplo.com',     '1988-05-02'),
    ('Héctor Ramos',    '33 5678 9012', 'hector@correo.mx',     '1969-11-11'),
    ('Irene Salas',     '81 6789 0123', 'irene@escuela.edu.mx', '1999-02-28'),
    ('Jorge Treviño',   '222 456 7890', 'jorge@ejemplo.com',    '1983-12-10'),
    ('Karla Zamora',    '55 7890 1234', 'karla@correo.mx',      NULL)
ON CONFLICT (telefono) DO NOTHING;
```

## El repositorio

```java title="src/main/java/com/tunombre/agenda/repositorio/ContactoRepositorio.java" en="agenda@l11"
package com.tunombre.agenda.repositorio;

import com.tunombre.agenda.modelo.Contacto;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ContactoRepositorio extends JpaRepository<Contacto, Long> {

    List<Contacto> findAllByOrderByNombre();

    Page<Contacto> findByNombreContainingIgnoreCase(String texto, Pageable pagina);

    @Query("""
            SELECT c FROM Contacto c
            WHERE EXTRACT(MONTH FROM c.cumpleanos) = :mes
            ORDER BY EXTRACT(DAY FROM c.cumpleanos), c.nombre
            """)
    List<Contacto> cumpleanerosDelMes(int mes);

    @Query(value = "SELECT count(DISTINCT split_part(correo, '@', 2)) FROM contactos", nativeQuery = true)
    long contarDominiosDeCorreo();
}
```

Tres cosas nuevas.

### `Pageable` y `Page`

Si el último parámetro de un método es un **`Pageable`**, Spring Data trae solo **una página** de resultados (con `OFFSET … FETCH FIRST …`, el `LIMIT` del estándar SQL) y, si el método devuelve **`Page`**, también hace un `SELECT count(*)` para saber cuántos hay en total. `findAll(Pageable)` ya viene en `JpaRepository`.

Un `Page<Contacto>` tiene:

| Método | Qué da |
| --- | --- |
| `getContent()` | La lista de contactos de esta página |
| `getNumber()` | El número de página (la primera es la **0**) |
| `getSize()` | Cuántos por página |
| `getTotalElements()` | Cuántos hay en total |
| `getTotalPages()` | Cuántas páginas hay |
| `hasNext()`, `hasPrevious()`, `hasContent()` | Si hay siguiente, anterior, o algo |

### `@Query` con JPQL

Los cumpleañeros del mes no se pueden pedir con un nombre de método. Para eso está **`@Query`**, con una consulta en **JPQL** (*Jakarta Persistence Query Language*):

- Se parece mucho a SQL, pero habla de **entidades y sus campos**, no de tablas y columnas: `FROM Contacto c` (la clase), `c.cumpleanos` (el campo). Si renombras la tabla, la consulta no cambia.
- **`:mes`** es un **parámetro con nombre**: Spring lo llena con el parámetro del método que se llama igual. Como en un `PreparedStatement`, el valor nunca se pega al texto de la consulta, así que no hay inyección SQL.
- La consulta va en un bloque de texto `"""` (lo viste en el módulo de fundamentos), así se lee como SQL.
- Hibernate la **revisa al arrancar**: si escribes mal un campo, la aplicación no arranca.

### `nativeQuery`: SQL de PostgreSQL

Cuando necesitas algo propio de PostgreSQL, como la función `split_part` (que aquí corta el correo en la `@` para contar los dominios distintos), usas **`nativeQuery = true`**: la consulta es SQL de verdad, con tablas y columnas, y se manda tal cual. Pierdes la revisión al arrancar y la independencia de la base de datos, así que úsala solo cuando JPQL no alcance.

## El servicio

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l11" fragmento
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
```

- **`PageRequest.of(numero, tamaño, orden)`** crea el `Pageable`. El tamaño sale de la propiedad `agenda.contactos-por-pagina` de la lección de configuración (por eso el servicio ahora pide `AgendaPropiedades`).
- **`Sort.by("nombre")`** ordena por ese campo de la entidad. Se combinan: `Sort.by("cumpleanos").descending().and(Sort.by("nombre"))`.
- El mes actual sale del `Clock`: en una prueba, con un reloj fijo, sabrás exactamente qué cumpleañeros esperar.

El servicio recibe en su constructor el repositorio, las propiedades y el reloj:

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l11" fragmento
private final ContactoRepositorio repositorio;
private final AgendaPropiedades propiedades;
private final Clock reloj;

public ContactoServicio(ContactoRepositorio repositorio, AgendaPropiedades propiedades, Clock reloj) {
    this.repositorio = repositorio;
    this.propiedades = propiedades;
    this.reloj = reloj;
}
```

## El controlador

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l11" fragmento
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
```

- `@RequestParam(defaultValue = "0") int pagina`: si la URL no trae `?pagina=`, es la primera. Spring convierte el texto a `int`; si alguien manda `?pagina=abc`, responde 400. Y `Math.max` evita números negativos.
- Una búsqueda vacía (`?buscar=`, lo que manda el formulario si no escribes nada) se trata como "sin búsqueda".

> [!nota] `Pageable` como parámetro
>
> Spring Data también puede armar el `Pageable` a partir de la URL si lo pones como parámetro del controlador: `lista(@PageableDefault(size = 10, sort = "nombre") Pageable pagina)` lee `?page=1&size=20&sort=telefono,desc`. Es práctico en APIs; en una página web suele ser más claro decidir tú el tamaño y el orden, como aquí.

## La vista

```html title="src/main/resources/templates/contactos/lista.html" en="agenda@l11"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Contactos')}"></head>
<body>
    <nav th:replace="~{fragmentos :: menu}"></nav>

    <h1>Contactos</h1>
    <p th:replace="~{fragmentos :: aviso}"></p>

    <p><a th:href="@{/contactos/nuevo}">+ Agregar contacto</a></p>

    <form method="get" th:action="@{/contactos}">
        <input name="buscar" th:value="${buscar}" placeholder="Buscar por nombre">
        <button>Buscar</button>
    </form>

    <p th:if="${buscar != null}">
        Resultados para «<span th:text="${buscar}">texto</span>»:
        <span th:text="${pagina.totalElements}">0</span>
        <a th:href="@{/contactos}">(ver todos)</a>
    </p>

    <p th:unless="${pagina.hasContent()}" class="vacio">No hay contactos que mostrar.</p>

    <table th:if="${pagina.hasContent()}">
        <thead>
            <tr><th>#</th><th>Nombre</th><th>Teléfono</th><th>Cumpleaños</th></tr>
        </thead>
        <tbody>
            <tr th:each="contacto, fila : ${pagina.content}" th:classappend="${fila.odd} ? 'non'">
                <td th:text="${pagina.number * pagina.size + fila.count}">1</td>
                <td><a th:href="@{/contactos/{id}(id=${contacto.id})}" th:text="${contacto.nombre}">Nombre</a></td>
                <td th:text="${contacto.telefono}">222 000 0000</td>
                <td th:text="${contacto.cumpleanos} ? ${#temporals.format(contacto.cumpleanos, 'd ''de'' MMMM')} : '—'">1 de enero</td>
            </tr>
        </tbody>
    </table>

    <nav class="paginas" th:if="${pagina.totalPages > 1}">
        <a th:if="${pagina.hasPrevious()}"
           th:href="@{/contactos(pagina=${pagina.number - 1}, buscar=${buscar})}">← Anterior</a>
        <span th:text="|Página ${pagina.number + 1} de ${pagina.totalPages}|">Página 1 de 2</span>
        <a th:if="${pagina.hasNext()}"
           th:href="@{/contactos(pagina=${pagina.number + 1}, buscar=${buscar})}">Siguiente →</a>
    </nav>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

- La tabla recorre `pagina.content`, y el número de fila continúa entre páginas: `pagina.number * pagina.size + fila.count`.
- La navegación aparece solo si hay más de una página. Los enlaces conservan la búsqueda: `@{/contactos(pagina=…, buscar=${buscar})}` arma `/contactos?pagina=1&buscar=ra`, con los valores codificados para la URL.
- En Thymeleaf, `pagina.totalElements` llama a `getTotalElements()` y `pagina.hasNext()` al método del mismo nombre.

La página de inicio usa las otras dos consultas:

```html title="src/main/resources/templates/inicio.html" en="agenda@l11" fragmento
<p>Tienes <a th:href="@{/contactos}" th:text="|${total} contactos|">0 contactos</a> en tu agenda,
    con correos de <span th:text="${dominios}">0</span> dominios distintos.</p>

<section th:unless="${cumpleaneros.isEmpty()}">
    <h2>Cumpleaños de este mes</h2>
    <ul>
        <li th:each="contacto : ${cumpleaneros}">
            <a th:href="@{/contactos/{id}(id=${contacto.id})}" th:text="${contacto.nombre}">Ana</a>,
            <span th:text="${#temporals.format(contacto.cumpleanos, 'd ''de'' MMMM')}">14 de marzo</span>
        </li>
    </ul>
</section>
```

## Probarlo

```consola
$ curl -s http://localhost:8080/ | sed -n '/Tienes/,/<\/section>/p'
    <p>Tienes <a href="/contactos">12 contactos</a> en tu agenda,
        con correos de <span>3</span> dominios distintos.</p>

    <section>
        <h2>Cumpleaños de este mes</h2>
        <ul>
            <li>
                <a href="/contactos/8">Carlos Méndez</a>,
                <span>3 de diciembre</span>
            </li>
            <li>
                <a href="/contactos/15">Jorge Treviño</a>,
                <span>10 de diciembre</span>
            </li>
            <li>
                <a href="/contactos/3">Sofía Ruiz</a>,
                <span>24 de diciembre</span>
            </li>
            <li>
                <a href="/contactos/10">Elena Vargas</a>,
                <span>31 de diciembre</span>
            </li>
        </ul>
    </section>
$ curl -s http://localhost:8080/contactos | sed -n '/class="paginas"/,/<\/nav>/p'
    <nav class="paginas">

        <span>Página 1 de 2</span>
        <a href="/contactos?pagina=1&amp;buscar=">Siguiente →</a>
    </nav>
$ curl -s "http://localhost:8080/contactos?pagina=1" | sed -n '/<tbody>/,/<\/nav>/p'
        <tbody>
            <tr class="non">
                <td>11</td>
                <td><a href="/contactos/2">Luis Gómez</a></td>
                <td>222 765 4321</td>
                <td>—</td>
            </tr>
            <tr>
                <td>12</td>
                <td><a href="/contactos/3">Sofía Ruiz</a></td>
                <td>55 1234 5678</td>
                <td>24 de diciembre</td>
            </tr>
        </tbody>
    </table>

    <nav class="paginas">
        <a href="/contactos?pagina=0&amp;buscar=">← Anterior</a>
        <span>Página 2 de 2</span>

    </nav>
$ curl -s "http://localhost:8080/contactos?buscar=ra" | sed -n '/Resultados/,/<\/p>/p'
        Resultados para «<span>ra</span>»:
        <span>2</span>
        <a href="/contactos">(ver todos)</a>
    </p>
```

Y el SQL que generó Hibernate para cada cosa:

```consola
$ ./gradlew bootRun --args='--spring.profiles.active=dev'
…
2026-12-10T12:42:58.107-06:00 DEBUG 21134 --- [agenda] [omcat-handler-1] org.hibernate.SQL                        : select count(*) from contactos c1_0
2026-12-10T12:42:58.141-06:00 DEBUG 21134 --- [agenda] [omcat-handler-1] org.hibernate.SQL                        : SELECT count(DISTINCT split_part(correo, '@', 2)) FROM contactos
2026-12-10T12:42:58.163-06:00 DEBUG 21134 --- [agenda] [omcat-handler-1] org.hibernate.SQL                        : select c1_0.id,c1_0.correo,c1_0.cumpleanos,c1_0.nombre,c1_0.telefono from contactos c1_0 where extract(month from c1_0.cumpleanos)=? order by extract(day from c1_0.cumpleanos),c1_0.nombre
2026-12-10T12:42:58.310-06:00 DEBUG 21134 --- [agenda] [omcat-handler-2] org.hibernate.SQL                        : select c1_0.id,c1_0.correo,c1_0.cumpleanos,c1_0.nombre,c1_0.telefono from contactos c1_0 order by c1_0.nombre offset ? rows fetch first ? rows only
2026-12-10T12:42:58.313-06:00 DEBUG 21134 --- [agenda] [omcat-handler-2] org.hibernate.SQL                        : select count(c1_0.id) from contactos c1_0
2026-12-10T12:42:58.342-06:00 DEBUG 21134 --- [agenda] [omcat-handler-4] org.hibernate.SQL                        : select c1_0.id,c1_0.correo,c1_0.cumpleanos,c1_0.nombre,c1_0.telefono from contactos c1_0 order by c1_0.nombre offset ? rows fetch first ? rows only
2026-12-10T12:42:58.387-06:00 DEBUG 21134 --- [agenda] [omcat-handler-6] org.hibernate.SQL                        : select c1_0.id,c1_0.correo,c1_0.cumpleanos,c1_0.nombre,c1_0.telefono from contactos c1_0 where upper(c1_0.nombre) like upper(?) escape '\' order by c1_0.nombre fetch first ? rows only
```

Mira las consultas: la de los cumpleaños (`extract(month from …)`), la nativa tal cual la escribiste, la de cada página con `offset ? rows fetch first ? rows only` y el `count` para el total. En la segunda página no hubo `count`: con solo dos contactos en ella, Spring Data dedujo el total sin preguntar.

> [!consejo] Índices
>
> Ordenar y buscar por `nombre` con miles de filas es más rápido con un índice. Sería una migración más: `CREATE INDEX contactos_nombre ON contactos (nombre);`. (La búsqueda con `LIKE '%texto%'` no lo aprovecha; para eso PostgreSQL tiene índices de trigramas, un tema para cuando lo necesites.)

> [!resumen] En resumen
>
> Un `Pageable` como último parámetro hace que el repositorio traiga una página; `Page` trae además el total (`getContent`, `getNumber`, `getTotalPages`, `hasNext`…). `PageRequest.of(numero, tamaño, Sort.by("campo"))` crea el `Pageable`, con la primera página en 0. `@Query` escribe consultas en JPQL, sobre entidades y campos, con parámetros `:nombre`, revisadas al arrancar. `nativeQuery = true` permite SQL de PostgreSQL cuando JPQL no alcanza.

> [!ejercicio] Practica
>
> 1. Cambia `agenda.contactos-por-pagina` a 5 y recorre las páginas. ¿Cuántas hay?
> 2. Agrega un enlace por cada número de página (1, 2, 3…). Pista: `th:each="n : ${#numbers.sequence(0, pagina.totalPages - 1)}"`.
> 3. Permite ordenar por cumpleaños con `?orden=cumpleanos`. ¿Dónde quedan los que no tienen cumpleaños? (Busca `Sort.Order.nullsLast()`.)
> 4. Escribe con `@Query` una consulta que devuelva los contactos sin correo, y otra con `nativeQuery` que cuente cuántos contactos hay de cada dominio de correo (`GROUP BY`).

---
titulo: "El problema N+1 y EXPLAIN"
resumen: "Por qué una pantalla que funciona con 4 alumnos se arrastra con 400: contar las consultas SQL con las estadísticas de Hibernate, arreglar un N+1 de consultas en un ciclo (`IN` y un mapa), uno de asociaciones LAZY (`@EntityGraph`) y uno de conteos (`GROUP BY` con proyección), y leer un plan de `EXPLAIN ANALYZE` para decidir un índice con datos y no con intuición."
minutos: 50
orden: 9
---

En [la lección del Excel](/cursos/java/escuela-a-fondo/exportar-a-excel.html) dejamos una deuda anotada: para cada alumno, el servicio llamaba a `tablaDe(alumno)`, y eso era **una consulta a la base por alumno**. Con los 4 alumnos de la demostración nadie lo nota. Con un grupo de 40, la exportación hace 81 consultas; con las boletas de toda la escuela, miles. Es el problema más común de rendimiento en aplicaciones con base de datos, y tiene nombre: **N+1**.

> Una consulta para traer **N** filas, y luego **una más por cada una** de ellas (N consultas) para completar sus datos: 1 + N.

## Por qué nadie lo ve venir

- **Funciona.** El resultado es correcto; solo es lento.
- **No se ve en el código.** Un ciclo que llama a un método, o un `getDocente().getNombre()` en una plantilla, no *parecen* consultas.
- **Crece con los datos, no con el código.** Pasa las pruebas, pasa el desarrollo y falla el día que la escuela tiene datos de verdad.

Por eso la primera herramienta es **medir**.

## Contar las consultas

Hibernate lleva la cuenta de lo que manda a la base si se lo pides. En el perfil de pruebas:

```properties
spring.jpa.properties.hibernate.generate_statistics=true
```

Y una prueba que **vigila** el número, no el tiempo (el tiempo depende de la máquina; el número de consultas, de tu código):

```java title="src/test/java/com/tunombre/escuela/RendimientoTest.java" en="escuela@l20" fragmento
/** Las consultas que manda a la base lo que haga la acción (los datos de prueba ya están creados). */
private long consultasDe(Runnable accion) {
    Statistics estadisticas = fabrica.unwrap(SessionFactory.class).getStatistics();
    estadisticas.clear();
    accion.run();
    return estadisticas.getPrepareStatementCount();
}
```

`getPrepareStatementCount()` cuenta las sentencias SQL preparadas desde el último `clear()`. Una prueba así **falla el día que alguien reintroduce el problema**, que es mucho mejor que descubrirlo en producción.

> [!consejo] Para *ver* las consultas
> Con `logging.level.org.hibernate.SQL=DEBUG` el registro imprime cada SQL. Contar es para las pruebas; mirar el registro, para entender qué pasó.

## Sabor 1: consultas en un ciclo

Esto es lo que había:

```java
for (Alumno alumno : lista) {
    TablaCalificaciones tabla = calificaciones.tablaDe(alumno);   // una consulta por alumno
    …
}
```

Y la hoja «Detalle» lo repetía: **2N + 1** consultas. La prueba lo muestra con números:

```java title="src/test/java/com/tunombre/escuela/RendimientoTest.java" en="escuela@l20" fragmento
void unaConsultaPorAlumnoCreceConElGrupoYUnaParaTodosNo() {
    List<Alumno> delGrupo = alumnos.findByGradoAndGrupoOrderByApellidosAscNombreAsc(1, "A");

    // El N+1 de las consultas en un ciclo: una por alumno
    long ingenua = consultasDe(() -> delGrupo.forEach(calificaciones::tablaDe));
    // La misma información, en lote
    long enLote = consultasDe(() -> calificaciones.tablasDe(delGrupo));

    assertThat(ingenua).isEqualTo(delGrupo.size());
    assertThat(enLote).isEqualTo(1);
}
```

La solución es **traer todo de una vez y repartirlo en memoria**. Primero, una consulta que acepta muchos alumnos (`WHERE alumno_id IN (…)`):

```java title="src/main/java/com/tunombre/escuela/repositorio/CalificacionRepositorio.java" en="escuela@l20" fragmento
/** Las de varios alumnos en UNA consulta (WHERE alumno_id IN (...)): para un grupo entero, sin una consulta por alumno. */
List<Calificacion> findByAlumnoIdIn(Collection<Long> alumnoIds);
```

Y un método de servicio que las reparte en un `Map` por alumno:

```java title="src/main/java/com/tunombre/escuela/servicio/CalificacionServicio.java" en="escuela@l20" fragmento
public Map<Long, TablaCalificaciones> tablasDe(List<Alumno> alumnos) {
    Map<Long, List<Calificacion>> porAlumno = calificaciones
            .findByAlumnoIdIn(alumnos.stream().map(Alumno::getId).toList()).stream()
            .collect(Collectors.groupingBy(c -> c.getAlumno().getId()));
    Map<Long, TablaCalificaciones> tablas = new HashMap<>();
    for (Alumno alumno : alumnos) {
        tablas.put(alumno.getId(), armar(porAlumno.getOrDefault(alumno.getId(), List.of())));
    }
    return tablas;
}
```

Dos detalles:

- **`c.getAlumno().getId()`** no consulta nada, aunque `alumno` sea `LAZY`: Hibernate sabe el id sin cargar al alumno (viene en la columna `alumno_id`). Leer **otra** propiedad (`getNombre()`) sí lo cargaría.
- **Los alumnos sin calificaciones también salen** (con la tabla vacía): quien arma el Excel no tiene que preguntar si el mapa trae a cada uno.

El Excel construye el mapa **una vez** y las dos hojas lo leen:

```java title="src/main/java/com/tunombre/escuela/servicio/ExcelServicio.java" en="escuela@l20" fragmento
// Una sola consulta para todo el grupo; las dos hojas leen de aquí
Map<Long, TablaCalificaciones> tablas = calificaciones.tablasDe(lista);
resumen(libro.createSheet("Resumen"), lista, tablas, estilos);
detalle(libro.createSheet("Detalle"), lista, tablas, estilos);
```

Y las boletas del grupo, igual: `BoletaServicio.deGrupo` pide `tablasDe(delGrupo)` y le pasa a cada boleta **su** tabla.

> [!aviso] Un `IN` no es infinito
> PostgreSQL acepta hasta 32 767 parámetros por consulta, y una lista enorme es un plan lento. Para un grupo de 40 es perfecto; si alguna vez pides los alumnos de **toda** la escuela de una vez, parte la lista en bloques de unos cientos (`Lists.partition` de Guava o un ciclo con `subList`).

## Sabor 2: la asociación `LAZY`

El que parece más inocente. `Asignacion.docente` es `LAZY` (así debe ser: casi nunca hace falta). Hibernate entrega un **sustituto** (*proxy*) del docente y solo va a la base **cuando alguien lee una propiedad** que no es el id. Una pantalla que lista asignaciones y muestra el nombre del docente:

```java
for (Asignacion a : asignaciones.findAll()) {          // 1 consulta
    a.getDocente().getNombre();                         // +1 por cada docente distinto
}
```

El remedio: pedir el docente **en la misma consulta**, con un `JOIN`. En Spring Data, con una anotación:

```java title="src/main/java/com/tunombre/escuela/repositorio/AsignacionRepositorio.java" en="escuela@l20" fragmento
@EntityGraph(attributePaths = "docente")
List<Asignacion> findAllByOrderByGradoAscGrupoAsc();
```

`@EntityGraph(attributePaths = "docente")` dice «para **esta** consulta, trae también `docente`». La asociación sigue siendo `LAZY` para todo lo demás: **lo que se carga lo decide cada consulta**, no la entidad. Es mejor que poner `EAGER` en el campo, que obliga a **todas** las consultas a cargar el docente, lo necesiten o no.

Se prueba con la comparación de las dos formas:

```java title="src/test/java/com/tunombre/escuela/RendimientoTest.java" en="escuela@l20" fragmento
void sinElGrafoCadaDocenteEsOtraConsultaYConElGrafoSonTodosEnUna() {
    // La versión ingenua: una consulta por las asignaciones y OTRA por cada docente distinto que se lea (LAZY)
    long ingenua = consultasDe(() -> transaccion.executeWithoutResult(estado -> {
        List<Asignacion> todas = asignaciones.findAll();
        todas.forEach(a -> a.getDocente().getNombre());
    }));
    long conGrafo = consultasDe(() -> transaccion.executeWithoutResult(estado -> {
        List<Asignacion> todas = asignaciones.findAllByOrderByGradoAscGrupoAsc();
        todas.forEach(a -> a.getDocente().getNombre());
    }));

    assertThat(ingenua).isGreaterThan(2);     // 1 + los docentes distintos: crece con los datos
    assertThat(conGrafo).isEqualTo(1);        // con un JOIN, siempre una
}
```

Alternativas que conviene reconocer cuando las veas:

| Forma | Cuándo |
| --- | --- |
| `@EntityGraph` | Lo más simple con Spring Data |
| `JOIN FETCH` en un `@Query` | Lo mismo, escrito a mano en JPQL |
| `@BatchSize` / `hibernate.default_batch_fetch_size` | No puedes cambiar la consulta: Hibernate carga los proxies **de 10 en 10** (`IN` de 10) en vez de uno a uno. De N+1 a N/10+1 |
| Una **proyección** (solo las columnas que usas) | Cuando no necesitas la entidad completa |

> [!aviso] Traer **colecciones** con `JOIN FETCH` tiene sus reglas
> Un `JOIN` a una colección (`@OneToMany`) **repite** la fila principal por cada elemento, y combinado con paginación (`Pageable`) Hibernate se ve obligado a paginar **en memoria**, con una advertencia en el registro («HHH000104… applying in memory»). Y traer dos colecciones a la vez da `MultipleBagFetchException`. Aquí solo se une una asociación de **uno a uno/muchos a uno** (el docente), que no tiene ninguno de esos problemas.

## Sabor 3: contar en un ciclo

Una pantalla «Grupos» para la dirección: cuántos alumnos tiene cada grupo y qué docentes lo atienden. La forma ingenua cuenta **grupo por grupo**:

```java
for (grupo : gruposConocidos) {
    alumnos.countByGradoAndGrupo(grado, grupo);       // una consulta por grupo
}
```

La buena, **una consulta agrupada** (`GROUP BY`) con una **proyección**: una interfaz con solo las tres columnas que se piden, sin armar entidades de alumnos:

```java title="src/main/java/com/tunombre/escuela/repositorio/AlumnoRepositorio.java" en="escuela@l20" fragmento
/** Cuántos alumnos tiene cada grupo, en UNA consulta (GROUP BY), en vez de un count por grupo. */
@Query("select a.grado as grado, a.grupo as grupo, count(a) as alumnos from Alumno a "
        + "group by a.grado, a.grupo order by a.grado, a.grupo")
List<AlumnosPorGrupo> contarPorGrupo();

/** Una proyección: solo las tres columnas que se piden, sin armar entidades. */
interface AlumnosPorGrupo {
    int getGrado();

    String getGrupo();

    long getAlumnos();
}
```

```java title="src/main/java/com/tunombre/escuela/servicio/GrupoServicio.java" en="escuela@l20"
package com.tunombre.escuela.servicio;

import com.tunombre.escuela.modelo.Asignacion;
import com.tunombre.escuela.repositorio.AlumnoRepositorio;
import com.tunombre.escuela.repositorio.AsignacionRepositorio;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** La vista de la dirección: cada grupo con cuántos alumnos tiene y qué docentes lo atienden. */
@Service
@Transactional(readOnly = true)
public class GrupoServicio {

    private final AlumnoRepositorio alumnos;
    private final AsignacionRepositorio asignaciones;

    public GrupoServicio(AlumnoRepositorio alumnos, AsignacionRepositorio asignaciones) {
        this.alumnos = alumnos;
        this.asignaciones = asignaciones;
    }

    public record Grupo(int grado, String grupo, long alumnos, List<String> docentes) {
        public String getNombre() {
            return grado + "° " + grupo;
        }
    }

    /**
     * Dos consultas en total, sean 3 grupos o 18: los conteos con un GROUP BY y las asignaciones con su docente
     * (EntityGraph). La versión ingenua (un count por grupo y un getDocente() por asignación) haría decenas.
     */
    public List<Grupo> resumen() {
        // Las llaves "grado/grupo", en orden, con los dos lados (alumnos y docentes) mezclados
        Map<String, long[]> conteos = new TreeMap<>();
        Map<String, List<String>> docentes = new TreeMap<>();

        for (AlumnoRepositorio.AlumnosPorGrupo fila : alumnos.contarPorGrupo()) {
            conteos.put(llave(fila.getGrado(), fila.getGrupo()), new long[] {fila.getGrado(), fila.getAlumnos()});
        }
        for (Asignacion a : asignaciones.findAllByOrderByGradoAscGrupoAsc()) {
            docentes.computeIfAbsent(llave(a.getGrado(), a.getGrupo()), k -> new ArrayList<>()).add(a.getDocente().getNombre());
        }

        List<Grupo> resultado = new ArrayList<>();
        // Un grupo puede tener docentes y ningún alumno todavía (o alumnos y ningún docente): salen todos
        Set<String> llaves = new TreeSet<>(conteos.keySet());
        llaves.addAll(docentes.keySet());
        for (String llave : llaves) {
            String[] partes = llave.split("/");
            long alumnosDelGrupo = conteos.containsKey(llave) ? conteos.get(llave)[1] : 0;
            resultado.add(new Grupo(Integer.parseInt(partes[0]), partes[1], alumnosDelGrupo,
                    docentes.getOrDefault(llave, List.of())));
        }
        resultado.sort(Comparator.comparingInt(Grupo::grado).thenComparing(Grupo::grupo));
        return resultado;
    }

    private static String llave(int grado, String grupo) {
        return grado + "/" + grupo;
    }
}
```

Dos consultas en total (los conteos y las asignaciones con su docente), **sean 3 grupos o 18**. La prueba lo vigila:

```java title="src/test/java/com/tunombre/escuela/RendimientoTest.java" en="escuela@l20" fragmento
void laPantallaDeGruposHaceDosConsultasSeanLosGruposQueSean() {
    assertThat(consultasDe(() -> grupos.resumen())).isEqualTo(2);
    assertThat(grupos.resumen()).anySatisfy(g -> {
        assertThat(g.getNombre()).isEqualTo("1° A");
        assertThat(g.docentes()).contains("Lucía Méndez");
    });
}
```

La pantalla (`/grupos`, solo para la dirección, con su enlace en el menú) es una tabla de las de siempre:

```html title="src/main/resources/templates/grupos/lista.html" en="escuela@l20"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head th:replace="~{fragmentos :: cabeza('Grupos')}"></head>
<body>
    <header th:replace="~{fragmentos :: menu}"></header>

    <main>
        <h1>Grupos</h1>

        <p th:if="${grupos.isEmpty()}" class="vacio">Todavía no hay grupos con alumnos ni docentes.</p>

        <table th:unless="${grupos.isEmpty()}">
            <thead><tr><th>Grupo</th><th class="numero">Alumnos</th><th>Docentes</th><th></th></tr></thead>
            <tbody>
                <tr th:each="g : ${grupos}">
                    <td th:text="${g.nombre}">1° A</td>
                    <td class="numero" th:text="${g.alumnos}">12</td>
                    <td th:text="${g.docentes.isEmpty()} ? '—' : ${#strings.listJoin(g.docentes, ', ')}">Lucía Méndez</td>
                    <td><a th:href="@{/calificaciones/{grado}/{grupo}(grado=${g.grado}, grupo=${g.grupo})}">Calificaciones</a></td>
                </tr>
            </tbody>
        </table>
    </main>

    <footer th:replace="~{fragmentos :: pie}"></footer>
</body>
</html>
```

## Cuando la consulta es una sola pero lenta: `EXPLAIN`

Quitar consultas de más es la mitad. La otra mitad: que **cada** consulta sea rápida. PostgreSQL te dice **cómo** piensa ejecutarla con `EXPLAIN`, y qué pasó realmente con `EXPLAIN ANALYZE`.

La bitácora (`BitacoraServicio.buscar`) permite filtrar por acción y muestra **lo más nuevo primero**: `WHERE accion = ? ORDER BY fecha DESC LIMIT 20`. La tabla ya tiene un índice por `fecha DESC` desde el principio. ¿Basta? Probemos con una tabla temporal de 300 000 registros (que desaparece al cerrar la sesión: no toca los datos de verdad), donde `INICIO_FALLIDO` es poco común:

```consola
$ psql -h localhost -U curso -d escuela -c "create temp table b as select * from bitacora with no data; insert into b (id, fecha, usuario, accion, detalle) select g, now() - (g || ' seconds')::interval, 'usuario' || (g % 500), case when g % 2000 = 0 then 'INICIO_FALLIDO' else 'INICIO_SESION' end, 'Detalle ' || g from generate_series(1, 300000) g; create index b_fecha on b (fecha desc); analyze b; select count(*) as filas, count(*) filter (where accion = 'INICIO_FALLIDO') as fallidos from b; explain (analyze, buffers off, costs off, timing off) select * from b where accion = 'INICIO_FALLIDO' order by fecha desc limit 20; create index b_accion_fecha on b (accion, fecha desc); analyze b; explain (analyze, buffers off, costs off, timing off) select * from b where accion = 'INICIO_FALLIDO' order by fecha desc limit 20; explain (analyze, buffers off, costs off, timing off) select count(*) from b where lower(usuario) like '%ario42%'"
CREATE TABLE AS
INSERT 0 300000
CREATE INDEX
ANALYZE
 filas  | fallidos
--------+----------
 300000 |      150
(1 fila)

                           QUERY PLAN
-----------------------------------------------------------------
 Limit (actual rows=20.00 loops=1)
   ->  Index Scan using b_fecha on b (actual rows=20.00 loops=1)
         Filter: ((accion)::text = 'INICIO_FALLIDO'::text)
         Rows Removed by Filter: 39980
         Index Searches: 1
 Planning Time: 0.095 ms
 Execution Time: 3.997 ms
(7 filas)

CREATE INDEX
ANALYZE
                               QUERY PLAN
------------------------------------------------------------------------
 Limit (actual rows=20.00 loops=1)
   ->  Index Scan using b_accion_fecha on b (actual rows=20.00 loops=1)
         Index Cond: ((accion)::text = 'INICIO_FALLIDO'::text)
         Index Searches: 1
 Planning Time: 0.086 ms
 Execution Time: 0.105 ms
(6 filas)

                          QUERY PLAN
--------------------------------------------------------------
 Aggregate (actual rows=1.00 loops=1)
   ->  Seq Scan on b (actual rows=6600.00 loops=1)
         Filter: (lower((usuario)::text) ~~ '%ario42%'::text)
         Rows Removed by Filter: 293400
 Planning Time: 0.014 ms
 Execution Time: 44.568 ms
(6 filas)
```

Cómo leer un plan (de adentro hacia afuera, lo más sangrado se ejecuta primero):

| Dice | Significa |
| --- | --- |
| `Seq Scan` | Lee **toda** la tabla. Bien si la tabla es chica o piden casi todo; mal si buscas pocas filas en una tabla grande |
| `Index Scan` | Va al índice y de ahí a las filas |
| `Index Cond` | La condición que **el índice** resolvió: justo lo que quieres ver |
| `Filter` + `Rows Removed by Filter` | Leyó filas y **las descartó** a mano. Un número grande es la señal de que falta un índice |
| `actual rows` | Cuántas filas hubo de verdad (compárala con lo que esperabas) |
| `Execution Time` | El tiempo real |

El primer plan usa el índice por fecha pero tiene que **descartar casi 40 000 filas** que no son del tipo pedido hasta juntar 20 (`Rows Removed by Filter`): el índice ordena por fecha, no sabe de acciones. Con el índice por `(accion, fecha DESC)` el segundo plan tiene una `Index Cond` por acción y las 20 filas salen **ya en orden**, sin descartar nada: de unos 4 ms a una décima de milisegundo, y la diferencia crece con la tabla. Ese índice es la migración nueva del proyecto:

```sql title="src/main/resources/db/migration/V5__indice_de_bitacora_por_accion.sql" en="escuela@l20"
-- La bitácora filtra por acción y muestra lo más nuevo primero (BitacoraServicio.buscar):
--   WHERE accion = ? ORDER BY fecha DESC LIMIT 20
-- Con este índice PostgreSQL lee de un solo lugar las 20 filas de esa acción, ya ordenadas, sin recorrer
-- la tabla entera ni ordenar nada. Ver la lección sobre EXPLAIN.
CREATE INDEX bitacora_accion_fecha ON bitacora (accion, fecha DESC);
```

La tercera consulta es el contraejemplo: `lower(usuario) LIKE '%ario42%'` **no puede usar un índice normal**: un índice ordenado sirve para «empieza con», pero no para «contiene» (ni para una función aplicada a la columna). Recorre todo (`Seq Scan`), y es lo esperable. Si buscar por usuario llegara a ser lento, la herramienta es otra (`pg_trgm`, un índice de trigramas), no un índice más.

> [!aviso] `EXPLAIN ANALYZE` **ejecuta** la consulta
> Para un `SELECT` es inofensivo. Para un `UPDATE` o `DELETE` hace el cambio de verdad. Si necesitas analizar uno, envuélvelo: `BEGIN; EXPLAIN ANALYZE UPDATE …; ROLLBACK;`.

> [!nota] Los índices no son gratis
> Cada índice **ocupa espacio** y **hace más lentas las escrituras** (hay que actualizarlo en cada `INSERT`). Se crean para consultas que **existen y se miden**, no «por si acaso». Y las estadísticas (`ANALYZE`, que PostgreSQL corre solo con `autovacuum`) son las que le permiten elegir bien: con datos de prueba pequeños, el plan puede ser otro que en producción.

## Pruébalo

Las pruebas de rendimiento, con el número de consultas de cada operación:

```consola
$ ./gradlew test --tests '*RendimientoTest' --rerun-tasks 2>&1 | grep -E "PASSED|FAILED|SKIPPED|BUILD"
RendimientoTest > unaConsultaPorAlumnoCreceConElGrupoYUnaParaTodosNo() PASSED
RendimientoTest > sinElGrafoCadaDocenteEsOtraConsultaYConElGrafoSonTodosEnUna() PASSED
RendimientoTest > elExcelDeUnGrupoEsUnaConsultaParaLosAlumnosYUnaParaTodasSusNotas() PASSED
RendimientoTest > laPantallaDeGruposHaceDosConsultasSeanLosGruposQueSean() PASSED
RendimientoTest > lasBoletasDeUnGrupoNoHacenUnaConsultaPorBoleta() PASSED
BUILD SUCCESSFUL in 6s
```

Y la pantalla nueva, como la ve la dirección, y como la ve una docente:

```consola
$ ./entrar.sh direccion@escuela.local admin123
302 http://localhost:8080/
$ curl -s -b galletas.txt http://localhost:8080/grupos | sed -n '/<tbody>/,/<\/tbody>/p' | sed 's/<[^>]*>/ /g' | tr -s ' \n' ' '
 1° A 4 Lucía Méndez Calificaciones 1° B 3 Lucía Méndez Calificaciones 2° A 3 Jorge Ramírez Calificaciones 2° B 1 — Calificaciones 3° A 1 — Calificaciones
$ ./entrar.sh lucia.mendez@escuela.local docente123 > /dev/null; curl -s -b galletas.txt -o /dev/null -w "una docente en /grupos: %{http_code}\n" http://localhost:8080/grupos
una docente en /grupos: 403
```

> [!resumen] En resumen
>
> **N+1** es una consulta más por cada fila de otra: sale de un ciclo que llama a la base, de una asociación `LAZY` leída en cada elemento o de un conteo por grupo. Se **mide** (las estadísticas de Hibernate en una prueba) y se arregla trayendo todo de una vez: `IN` y un mapa, `@EntityGraph` (o `JOIN FETCH`), `GROUP BY` con una proyección. Cuando una sola consulta es lenta, `EXPLAIN ANALYZE` dice por qué: un `Seq Scan` o un `Rows Removed by Filter` enorme piden un índice, que se decide con el plan en la mano y se crea con una migración.

> [!ejercicio] Retos
>
> 1. La pantalla de **captura** (`CalificacionServicio.captura`): ¿cuántas consultas hace? Mídelo con `consultasDe` y escribe la prueba que lo vigile.
> 2. Activa `hibernate.default_batch_fetch_size=20` y repite la versión ingenua de las asignaciones: ¿de cuántas consultas pasa a cuántas?
> 3. Agrega a «Grupos» la columna «Promedio general del grupo» **con una sola consulta** más (un `AVG … GROUP BY`) y actualiza la prueba: ¿cuántas consultas debe tener ahora?
> 4. Mide en tu máquina el plan de `select * from b where usuario = 'usuario42' order by fecha desc limit 20` con y sin un índice `(usuario, fecha DESC)`. ¿Cuándo **no** lo usaría PostgreSQL?
> 5. Crea el índice de trigramas (`create extension pg_trgm` y un índice `gin`) para `lower(usuario) like '%…%'` y compara el plan. ¿Qué cuesta en escritura?

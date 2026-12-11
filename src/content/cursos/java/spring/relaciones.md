---
titulo: "Relaciones entre entidades"
resumen: "Agrupa los contactos en Familia, Trabajo y Amigos: una llave foránea en la migración, `@ManyToOne` en la entidad, un `<select>` en el formulario. Por qué la carga perezosa (`LAZY`) lanza `LazyInitializationException`, el problema N+1 y cómo resolver los dos con `@EntityGraph`. Consultas que devuelven *records*."
minutos: 28
orden: 12
---

Los datos de verdad casi nunca viven en una sola tabla. Viste en el módulo de bases de datos cómo se unen con llaves foráneas y `JOIN`. En esta lección, cada contacto pertenecerá a un **grupo** (Familia, Trabajo, Amigos) y verás cómo JPA representa esa relación… y las dos trampas más famosas de JPA.

## La migración

```sql title="src/main/resources/db/migration/V3__grupos.sql" en="agenda@l12"
CREATE TABLE grupos (
    id     BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre VARCHAR(40) NOT NULL UNIQUE
);

INSERT INTO grupos (nombre) VALUES ('Familia'), ('Trabajo'), ('Amigos');

-- Cada contacto puede pertenecer a un grupo; si se borra el grupo, el contacto se queda sin grupo
ALTER TABLE contactos
    ADD COLUMN grupo_id BIGINT REFERENCES grupos (id) ON DELETE SET NULL;

CREATE INDEX contactos_grupo ON contactos (grupo_id);
```

- Una tabla `grupos`, con los tres grupos iniciales. (Son datos que la aplicación **necesita** en cualquier ambiente, así que van en la migración versionada, no en los de ejemplo.)
- `contactos.grupo_id` es una **llave foránea**, opcional (un contacto puede no tener grupo). Con `ON DELETE SET NULL`, si se borra un grupo, sus contactos se quedan sin grupo en lugar de impedir el borrado.
- Un índice sobre `grupo_id`: PostgreSQL no indexa solo las llaves foráneas, y vas a buscar contactos por grupo.

Los datos de ejemplo ahora asignan un grupo a cada contacto, buscando el `id` del grupo por su nombre:

```sql title="src/main/resources/db/datos/R__contactos_de_ejemplo.sql" en="agenda@l12"
-- Datos de ejemplo para desarrollar. Solo se cargan con el perfil dev.
INSERT INTO contactos (nombre, telefono, correo, cumpleanos, grupo_id) VALUES
    ('Ana Pérez',       '222 123 4567', 'ana@ejemplo.com',      '1990-03-14', (SELECT id FROM grupos WHERE nombre = 'Familia')),
    ('Luis Gómez',      '222 765 4321', 'luis@ejemplo.com',     NULL,         (SELECT id FROM grupos WHERE nombre = 'Trabajo')),
    ('Sofía Ruiz',      '55 1234 5678', 'sofia@ejemplo.com',    '1985-12-24', (SELECT id FROM grupos WHERE nombre = 'Amigos')),
    ('Carlos Méndez',   '33 2345 6789', 'carlos@correo.mx',     '1978-12-03', (SELECT id FROM grupos WHERE nombre = 'Trabajo')),
    ('Daniela Ortiz',   '81 3456 7890', 'dani@correo.mx',       '2001-07-19', (SELECT id FROM grupos WHERE nombre = 'Amigos')),
    ('Elena Vargas',    '222 234 5678', 'elena@escuela.edu.mx', '1995-12-31', (SELECT id FROM grupos WHERE nombre = 'Trabajo')),
    ('Fernando Castro', '55 4567 8901', NULL,                   NULL,         NULL),
    ('Gabriela Núñez',  '222 345 6789', 'gaby@ejemplo.com',     '1988-05-02', (SELECT id FROM grupos WHERE nombre = 'Familia')),
    ('Héctor Ramos',    '33 5678 9012', 'hector@correo.mx',     '1969-11-11', (SELECT id FROM grupos WHERE nombre = 'Familia')),
    ('Irene Salas',     '81 6789 0123', 'irene@escuela.edu.mx', '1999-02-28', (SELECT id FROM grupos WHERE nombre = 'Trabajo')),
    ('Jorge Treviño',   '222 456 7890', 'jorge@ejemplo.com',    '1983-12-10', (SELECT id FROM grupos WHERE nombre = 'Amigos')),
    ('Karla Zamora',    '55 7890 1234', 'karla@correo.mx',      NULL,         NULL)
ON CONFLICT (telefono) DO UPDATE SET grupo_id = EXCLUDED.grupo_id;
```

`ON CONFLICT … DO UPDATE` actualiza el grupo de los contactos que ya existían (antes solo los saltábamos con `DO NOTHING`).

## Las entidades

`Grupo` es una entidad sencilla:

```java title="src/main/java/com/tunombre/agenda/modelo/Grupo.java" en="agenda@l12"
package com.tunombre.agenda.modelo;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "grupos")
public class Grupo {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String nombre;

    protected Grupo() {}

    public Grupo(String nombre) {
        this.nombre = nombre;
    }

    public Long getId() {
        return id;
    }

    public String getNombre() {
        return nombre;
    }
}
```

Y `Contacto` gana un campo que **no es un `Long`**, sino el `Grupo` completo:

```java title="src/main/java/com/tunombre/agenda/modelo/Contacto.java" en="agenda@l12" fragmento
@ManyToOne(fetch = FetchType.LAZY)
@JoinColumn(name = "grupo_id")
private Grupo grupo;
```

- **`@ManyToOne`**: muchos contactos pertenecen a un grupo. Es el lado de la tabla que tiene la llave foránea.
- **`@JoinColumn(name = "grupo_id")`**: la columna de la llave foránea.
- **`fetch = FetchType.LAZY`**: el grupo se carga **solo cuando se usa**. Ahora verás por qué es importante, y por qué trae un problema.

El constructor recibe el grupo y hay `getGrupo`/`setGrupo`. En código, `contacto.getGrupo().getNombre()` da "Familia", sin escribir ningún `JOIN`.

> [!nota] ¿Y del otro lado?
>
> También se puede poner en `Grupo` una lista de sus contactos: `@OneToMany(mappedBy = "grupo") List<Contacto> contactos`. Es una relación **bidireccional**. Agrégala solo si de verdad la necesitas: un grupo puede tener miles de contactos, y es fácil cargarlos todos sin querer. Para contar o listar los contactos de un grupo, una consulta del repositorio suele ser mejor.

## La trampa 1: `LazyInitializationException`

Agrega la columna del grupo a la lista (`${contacto.grupo?.nombre}`; el `?.` es el operador seguro de SpEL: si el grupo es `null`, da `null` en lugar de fallar) y abre `/contactos`:

```consola
$ curl -s -o /dev/null -w "%{http_code}\n" http://localhost:8080/contactos
500
```

```texto
org.hibernate.LazyInitializationException: Could not initialize proxy [com.tunombre.agenda.modelo.Grupo#1] - no session
```

¿Qué pasó? Con `LAZY`, Hibernate no trae el grupo: pone en su lugar un **proxy**, un objeto vacío que sabe su `id` y que irá por el resto **la primera vez que se use**. Pero el repositorio ya terminó y cerró su conexión; cuando Thymeleaf pide `grupo.nombre`, el proxy ya no tiene con qué consultar ("*no session*").

Es lo que `open-in-view=true` habría "resuelto" dejando la conexión abierta hasta dibujar la vista, a costa de esconder consultas. Por eso la apagaste: el error te obliga a decidir **qué datos necesita cada página**.

## La trampa 2: el problema N+1

¿Y si quitas el `LAZY`? En `@ManyToOne`, la carga por omisión es `EAGER` ("ansiosa"): el grupo se carga siempre. La página funciona, pero mira el SQL:

```texto
select c1_0.id,c1_0.correo,c1_0.cumpleanos,c1_0.grupo_id,c1_0.nombre,c1_0.telefono from contactos c1_0 order by c1_0.nombre offset ? rows fetch first ? rows only
select g1_0.id,g1_0.nombre from grupos g1_0 where g1_0.id=?
select g1_0.id,g1_0.nombre from grupos g1_0 where g1_0.id=?
select g1_0.id,g1_0.nombre from grupos g1_0 where g1_0.id=?
select count(c1_0.id) from contactos c1_0
```

Una consulta para los contactos y luego **una más por cada grupo distinto**. Con tres grupos no se nota; con una relación donde cada fila apunta a algo diferente (el alumno de cada calificación, por ejemplo), una página de 50 filas hace 51 consultas. Es el famoso **problema N+1**, y es la causa número uno de aplicaciones con JPA lentas. Además, `EAGER` carga el grupo **siempre**, aunque la página no lo muestre.

La regla práctica: **`@ManyToOne(fetch = LAZY)` siempre**, y pide lo relacionado explícitamente cuando lo necesites.

## La solución: `@EntityGraph`

```java title="src/main/java/com/tunombre/agenda/repositorio/ContactoRepositorio.java" en="agenda@l12"
package com.tunombre.agenda.repositorio;

import com.tunombre.agenda.modelo.Contacto;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface ContactoRepositorio extends JpaRepository<Contacto, Long> {

    @EntityGraph(attributePaths = "grupo")
    List<Contacto> findAllByOrderByNombre();

    @Override
    @EntityGraph(attributePaths = "grupo")
    Page<Contacto> findAll(Pageable pagina);

    @EntityGraph(attributePaths = "grupo")
    Page<Contacto> findByNombreContainingIgnoreCase(String texto, Pageable pagina);

    @EntityGraph(attributePaths = "grupo")
    Optional<Contacto> findConGrupoById(Long id);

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

**`@EntityGraph(attributePaths = "grupo")`** le dice a Spring Data: "en esta consulta, trae también el grupo, con un `JOIN`". Se pone en los métodos cuyos resultados muestran el grupo:

- `findAll(Pageable)` ya existía en `JpaRepository`; para ponerle la anotación, se **vuelve a declarar** con `@Override`.
- `findConGrupoById` es un `findById` con otro nombre: en un nombre de método, lo que va entre `find` y `By` es libre, así que `findConGrupoById` busca por `id`. El servicio lo usa en `porId`, para el detalle.

Ahora cada página es **una sola consulta** con `left join grupos`:

```texto
select c1_0.id,c1_0.correo,c1_0.cumpleanos,g1_0.id,g1_0.nombre,c1_0.nombre,c1_0.telefono from contactos c1_0 left join grupos g1_0 on g1_0.id=c1_0.grupo_id order by c1_0.nombre offset ? rows fetch first ? rows only
```

(Lo mismo se logra en JPQL con `JOIN FETCH`: `SELECT c FROM Contacto c LEFT JOIN FETCH c.grupo`.)

## Consultas que devuelven un *record*

Para la página de inicio quieres cada grupo con su número de contactos. No es una entidad: es un resultado calculado. Se describe con un *record*:

```java title="src/main/java/com/tunombre/agenda/modelo/GrupoConTotal.java" en="agenda@l12"
package com.tunombre.agenda.modelo;

/** Un grupo y cuántos contactos tiene. No es una entidad: lo arma una consulta. */
public record GrupoConTotal(Long id, String nombre, long total) {}
```

y la consulta JPQL lo construye con **`SELECT new`** y el nombre completo de la clase:

```java title="src/main/java/com/tunombre/agenda/repositorio/GrupoRepositorio.java" en="agenda@l12"
package com.tunombre.agenda.repositorio;

import com.tunombre.agenda.modelo.Grupo;
import com.tunombre.agenda.modelo.GrupoConTotal;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

public interface GrupoRepositorio extends JpaRepository<Grupo, Long> {

    List<Grupo> findAllByOrderByNombre();

    @Query("""
            SELECT new com.tunombre.agenda.modelo.GrupoConTotal(g.id, g.nombre, count(c))
            FROM Grupo g LEFT JOIN Contacto c ON c.grupo = g
            GROUP BY g.id, g.nombre
            ORDER BY g.nombre
            """)
    List<GrupoConTotal> conTotales();
}
```

`LEFT JOIN Contacto c ON c.grupo = g` incluye los grupos sin contactos (con `count` 0). Es el `GROUP BY` del módulo de bases de datos, devolviendo objetos de Java. A esto se le llama una **proyección**: traer solo los datos que necesitas, en la forma que los necesitas.

## El servicio y el formulario

El servicio ofrece los grupos y convierte el `grupoId` del formulario en un `Grupo`:

```java title="src/main/java/com/tunombre/agenda/servicio/ContactoServicio.java" en="agenda@l12" fragmento
public List<Grupo> grupos() {
    return grupos.findAllByOrderByNombre();
}

public List<GrupoConTotal> gruposConTotales() {
    return grupos.conTotales();
}

/** El grupo con ese id, o ninguno. getReferenceById no consulta: solo hace falta su id para guardar. */
private Grupo grupo(Long id) {
    return id == null ? null : grupos.getReferenceById(id);
}
```

**`getReferenceById`** no consulta la base de datos: crea un proxy con ese `id`. Para guardar un contacto, a Hibernate solo le importa el `id` del grupo (es lo que va en `grupo_id`), así que no tiene caso leerlo.

El formulario recibe el grupo como un `Long grupoId` (lo que manda un `<select>` es el `value` de la opción elegida):

```java title="src/main/java/com/tunombre/agenda/formulario/ContactoFormulario.java" en="agenda@l12"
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
        LocalDate cumpleanos,

        Long grupoId) {

    public static ContactoFormulario vacio() {
        return new ContactoFormulario("", "", "", null, null);
    }
}
```

El controlador pone la lista de grupos en el modelo cada vez que muestra el formulario, con un método privado para no repetirlo en los cuatro lugares:

```java title="src/main/java/com/tunombre/agenda/controlador/ContactoControlador.java" en="agenda@l12" fragmento
/** La vista del formulario, con los grupos para elegir. */
private String vistaFormulario(Model modelo) {
    modelo.addAttribute("grupos", contactos.grupos());
    return "contactos/formulario";
}
```

Y en la plantilla, un `<select>` con `th:field`: Thymeleaf marca como `selected` la opción cuyo valor coincide con `grupoId`:

```html title="src/main/resources/templates/contactos/formulario.html" en="agenda@l12" fragmento
<label>Grupo
    <select th:field="*{grupoId}">
        <option value="">(Sin grupo)</option>
        <option th:each="grupo : ${grupos}" th:value="${grupo.id}" th:text="${grupo.nombre}">Familia</option>
    </select>
</label>
```

## Probarlo

```consola
$ curl -s http://localhost:8080/ | sed -n '/<h2>Grupos/,/<\/ul>/p'
    <h2>Grupos</h2>
    <ul>
        <li>Amigos: 3</li>
        <li>Familia: 3</li>
        <li>Trabajo: 4</li>
    </ul>
$ curl -s http://localhost:8080/contactos | sed -n '/<tbody>/,/<\/tr>/p'
        <tbody>
            <tr class="non">
                <td>1</td>
                <td><a href="/contactos/1">Ana Pérez</a></td>
                <td>Familia</td>
                <td>222 123 4567</td>
                <td>14 de marzo</td>
            </tr>
$ curl -s http://localhost:8080/contactos/1/editar | sed -n '/<select/,/<\/select>/p'
            <select id="grupoId" name="grupoId">
                <option value="">(Sin grupo)</option>
                <option value="3">Amigos</option>
                <option value="1" selected="selected">Familia</option>
                <option value="2">Trabajo</option>
            </select>
$ curl -s -o /dev/null -w "%{http_code} %{redirect_url}\n" -d "nombre=Ana Pérez&telefono=222 123 4567&correo=ana@ejemplo.com&cumpleanos=1990-03-14&grupoId=3" http://localhost:8080/contactos/1
302 http://localhost:8080/contactos/1
$ curl -s http://localhost:8080/api/contactos/1
{"nombre":"Ana Pérez","telefono":"222 123 4567","correo":"ana@ejemplo.com","cumpleanos":"1990-03-14","grupo":{"nombre":"Amigos","id":3},"id":1}
```

Ana pasó de Familia a Amigos, y la API ahora muestra el grupo **anidado** en el JSON.

Revisa en el registro el SQL de la actualización: hay **dos** `select` iguales del contacto antes del `update`. Uno es tuyo (`findById`); el otro lo hace `save`, porque recibe un contacto que ya no está "conectado" a la base de datos. En la siguiente lección, con transacciones, desaparecerá.

> [!resumen] En resumen
>
> Una llave foránea es un `@ManyToOne` + `@JoinColumn` en la entidad que tiene la columna. Ponle siempre `fetch = LAZY`: el valor por omisión (`EAGER`) causa el problema N+1. Con `LAZY` y `open-in-view=false`, usar algo que no se cargó lanza `LazyInitializationException`; la solución es pedirlo en la consulta con `@EntityGraph(attributePaths = "…")` (o `JOIN FETCH`). `SELECT new paquete.Record(…)` devuelve proyecciones calculadas. `getReferenceById` da una referencia sin consultar, útil para asignar relaciones.

> [!ejercicio] Practica
>
> 1. Agrega un filtro por grupo a la lista: `?grupo=2`. Necesitarás `Page<Contacto> findByGrupoId(Long grupoId, Pageable pagina)` (con su `@EntityGraph`).
> 2. Haz que cada grupo de la página de inicio sea un enlace a la lista filtrada del ejercicio 1.
> 3. Quita el `@EntityGraph` de `findConGrupoById` y abre el detalle de un contacto con grupo. Lee el error y vuelve a ponerlo.
> 4. Agrega una página para crear grupos nuevos (con su formulario y validación: nombre obligatorio, máximo 40 caracteres). ¿Qué pasa si escribes un nombre que ya existe?

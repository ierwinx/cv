---
titulo: "Transacciones: todo o nada"
resumen: "Agrupa varios cambios en una transacción con `setAutoCommit(false)`, `commit()` y `rollback()`, para que se guarden todos o ninguno. Entiende el modo *autocommit*, el patrón `try`/`catch`/`finally` y las propiedades ACID."
minutos: 16
orden: 7
---

La maestra de 3.º B captura las calificaciones de Matemáticas del segundo periodo para todo su grupo y presiona "Guardar". A la mitad, una calificación resulta inválida. ¿Qué debería pasar? Si las primeras ya se guardaron y las demás no, el grupo queda **a medias**: unos alumnos con calificación y otros sin ella, y nadie sabe bien cuáles. Lo correcto es que se guarden **todas o ninguna**.

Eso es una **transacción**: un grupo de cambios que la base de datos trata como uno solo.

## *Autocommit*

Hasta ahora, cada `executeUpdate()` se guardaba en el acto. Es el modo **autocommit** de JDBC, activo por defecto: cada sentencia es su propia transacción y se confirma (*commit*) sola al terminar.

Para agrupar varias, se apaga el *autocommit*, se ejecutan las sentencias y al final se decide:

- **`commit()`**: confirma todos los cambios. Desde ese momento son permanentes y los ven los demás.
- **`rollback()`**: deshace todos los cambios desde el inicio de la transacción, como si nunca hubieran pasado.

## Registrar un periodo completo

```java title="app/src/main/java/com/tunombre/escuela/RegistrarPeriodo.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela;

import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.List;

/** Registra las calificaciones de un periodo para varios alumnos: o se guardan todas, o ninguna. */
public class RegistrarPeriodo {

    record Captura(String matricula, String materia, String calificacion) {}

    private static final String SQL = """
            INSERT INTO calificaciones (alumno_id, materia, periodo, calificacion)
            SELECT id, ?, ?, ? FROM alumnos WHERE matricula = ?
            """;

    public static void main(String[] args) throws SQLException {
        List<Captura> conError = List.of(
                new Captura("A-001", "Matemáticas", "9.0"),
                new Captura("A-002", "Matemáticas", "7.0"),
                new Captura("A-003", "Matemáticas", "12"));
        List<Captura> corregida = List.of(
                new Captura("A-001", "Matemáticas", "9.0"),
                new Captura("A-002", "Matemáticas", "7.0"),
                new Captura("A-003", "Matemáticas", "10"));

        try (Connection conexion = BaseDeDatos.conectar()) {
            System.out.println("Calificaciones del periodo 2: " + contar(conexion, 2));
            registrar(conexion, 2, conError);
            System.out.println("Calificaciones del periodo 2: " + contar(conexion, 2));
            registrar(conexion, 2, corregida);
            System.out.println("Calificaciones del periodo 2: " + contar(conexion, 2));
        }
    }

    static void registrar(Connection conexion, int periodo, List<Captura> capturas) throws SQLException {
        conexion.setAutoCommit(false);
        try (PreparedStatement sentencia = conexion.prepareStatement(SQL)) {
            for (Captura c : capturas) {
                sentencia.setString(1, c.materia());
                sentencia.setInt(2, periodo);
                sentencia.setBigDecimal(3, new BigDecimal(c.calificacion()));
                sentencia.setString(4, c.matricula());
                sentencia.executeUpdate();
                System.out.println("  guardada " + c.matricula() + " " + c.calificacion());
            }
            conexion.commit();
            System.out.println("Listo: se confirmaron " + capturas.size() + " calificaciones");
        } catch (SQLException e) {
            conexion.rollback();
            System.out.println("Error: " + e.getMessage().lines().findFirst().orElse(""));
            System.out.println("Se deshizo todo: no se guardó ninguna calificación");
        } finally {
            conexion.setAutoCommit(true);
        }
    }

    static int contar(Connection conexion, int periodo) throws SQLException {
        try (PreparedStatement sentencia = conexion.prepareStatement("SELECT count(*) FROM calificaciones WHERE periodo = ?")) {
            sentencia.setInt(1, periodo);
            try (ResultSet filas = sentencia.executeQuery()) {
                filas.next();
                return filas.getInt(1);
            }
        }
    }
}
```

```salida
Calificaciones del periodo 2: 0
  guardada A-001 9.0
  guardada A-002 7.0
Error: ERROR: new row for relation "calificaciones" violates check constraint "calificaciones_calificacion_check"
Se deshizo todo: no se guardó ninguna calificación
Calificaciones del periodo 2: 0
  guardada A-001 9.0
  guardada A-002 7.0
  guardada A-003 10
Listo: se confirmaron 3 calificaciones
Calificaciones del periodo 2: 3
```

Lee lo que pasó con la primera captura: las calificaciones de Ana y Luis **sí** se insertaron (dice "guardada"), pero la de Sofía (12) violó la regla `CHECK`. El `catch` hizo `rollback()`, y el conteo sigue en 0: las dos primeras se deshicieron. Con la captura corregida, las tres se insertan y el `commit()` las confirma.

El patrón, paso a paso:

1. **`conexion.setAutoCommit(false)`** inicia el modo transacción: nada se confirma hasta que tú lo digas.
2. Se ejecutan todas las sentencias.
3. Si todo salió bien, **`commit()`**.
4. Si algo lanzó una excepción, el `catch` hace **`rollback()`**.
5. El `finally` vuelve a activar el *autocommit*, para que la conexión quede como estaba, pase lo que pase.

> [!nota] Un `INSERT … SELECT`
>
> El SQL de `RegistrarPeriodo` inserta el resultado de un `SELECT`: busca el `id` del alumno por su matrícula y, en la misma sentencia, inserta la calificación. Si la matrícula no existe, el `SELECT` no devuelve filas y no se inserta nada (`executeUpdate()` devolvería 0).

> [!aviso] Mientras no hay `commit`, nadie más lo ve
>
> Los cambios de una transacción sin confirmar solo los ve **la misma conexión**. Si en otra terminal consultas con `psql` a la mitad de la transacción, no verás las calificaciones nuevas. Y si el programa se cae antes del `commit`, PostgreSQL las descarta solo.

## ACID

Las transacciones de una base de datos relacional cumplen cuatro garantías, conocidas por sus iniciales en inglés:

- **Atomicidad**: todo o nada, como acabas de ver.
- **Consistencia**: al terminar, se cumplen todas las reglas (`CHECK`, llaves foráneas, `UNIQUE`). Si alguna no se cumple, la transacción no se confirma.
- **Aislamiento** (*isolation*): las transacciones que corren al mismo tiempo no se estorban; cada una ve los datos como si estuviera sola (con matices que se ajustan con el "nivel de aislamiento").
- **Durabilidad**: lo confirmado queda guardado, aunque el servidor se apague un segundo después.

Son la razón principal para usar una base de datos en lugar de archivos: con archivos, tendrías que programar todo esto tú.

## ¿Cuándo usar una transacción?

Siempre que una operación del programa haga **más de un cambio** que deba quedar junto:

- Inscribir a un alumno y crear sus registros de calificaciones vacías.
- Pasar a un alumno de grupo y registrarlo en la bitácora.
- Importar un CSV completo (o rechazarlo completo).
- Cualquier traspaso: lo que sale de un lado entra en otro.

Para un cambio único, el *autocommit* basta.

> [!consejo] En Spring es una anotación
>
> En Spring no escribirás `setAutoCommit`, `commit` ni `rollback`: pondrás `@Transactional` sobre un método, y Spring hará exactamente este patrón por ti (abrir, confirmar si todo sale bien, deshacer si hay una excepción). Ahora sabes qué hay detrás de esa anotación.

> [!resumen] En resumen
>
> Una transacción agrupa varios cambios para que se guarden todos o ninguno. Con JDBC: `setAutoCommit(false)`, las sentencias, `commit()` si todo salió bien, `rollback()` en el `catch` y `setAutoCommit(true)` en el `finally`. Las transacciones cumplen ACID: atomicidad, consistencia, aislamiento y durabilidad. Úsalas siempre que una operación haga varios cambios relacionados.

> [!ejercicio] Practica
>
> 1. Agrega a la captura con error una matrícula que no existe (`A-999`) en lugar de la calificación 12. ¿Se deshace la transacción? ¿Por qué? Haz que `registrar` lance una excepción si `executeUpdate()` devuelve 0, para que sí se deshaga.
> 2. Escribe `CambiarDeGrupo`, que mueva a todos los alumnos de 4.º A a 5.º A y, en la misma transacción, borre sus calificaciones del periodo 3.
> 3. Abre `psql` en otra terminal, pon un `Thread.sleep(10_000)` antes del `commit()` y consulta las calificaciones del periodo 2 mientras el programa espera. ¿Las ves?
> 4. Prueba en `psql` una transacción a mano: `BEGIN;`, un `DELETE FROM calificaciones;`, un `SELECT count(*) FROM calificaciones;` y luego `ROLLBACK;`. ¿Qué quedó?

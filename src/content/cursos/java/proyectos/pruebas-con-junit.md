---
titulo: "Pruebas automáticas con JUnit"
resumen: "Escribe pruebas con JUnit 6 en `src/test/java`: `@Test`, `assertEquals`, `assertThrows`, `@DisplayName`, `@BeforeEach` y pruebas con varios valores (`@ParameterizedTest`). Córrelas con `./gradlew test`, lee una prueba fallida y abre el reporte."
minutos: 22
orden: 9
---

Cada vez que cambias `Alumno` o `Grupo`, ¿cómo sabes que no rompiste nada? Hasta ahora, ejecutando el programa y mirando el reporte con atención. Eso funciona con un reporte; no funciona con una aplicación web de cuarenta pantallas. La solución son las **pruebas automáticas**: código que ejecuta tu código y comprueba que el resultado es el esperado. Las escribes una vez y las corres miles.

En Java, la herramienta estándar es **JUnit** (versión 6). El proyecto de Gradle ya la tiene: es la dependencia `testImplementation` del catálogo.

## Dónde van

Las pruebas viven en `src/test/java`, con **el mismo paquete** que la clase que prueban, y se llaman como ella más `Test`:

```texto
app/src/
├── main/java/com/tunombre/escuela/modelo/
│   ├── Alumno.java
│   └── …
└── test/java/com/tunombre/escuela/modelo/
    ├── AlumnoTest.java
    ├── CalificacionTest.java
    └── GrupoTest.java
```

Al estar en el mismo paquete, las pruebas pueden usar lo que no es `public`. Y como están en `src/test`, **nunca** llegan al programa final.

## La primera prueba

```java title="app/src/test/java/com/tunombre/escuela/modelo/AlumnoTest.java" en="m4/escuela-gradle"
package com.tunombre.escuela.modelo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class AlumnoTest {

    @Test
    void normalizaLaMatriculaYElNombre() {
        var alumno = new Alumno("  a-001 ", "ana PÉREZ");

        assertEquals("A-001", alumno.getMatricula());
        assertEquals("Ana Pérez", alumno.getNombre());
    }

    @Test
    void sinCalificacionesElPromedioEsCero() {
        assertEquals(0, new Alumno("A-001", "Ana").promedio());
    }

    @Test
    void calculaElPromedio() {
        var alumno = new Alumno("A-001", "Ana");
        alumno.registrar(new Calificacion(Materia.MATEMATICAS, 1, 9));
        alumno.registrar(new Calificacion(Materia.ESPANOL, 1, 8));

        assertEquals(8.5, alumno.promedio(), 0.001);
    }

    @Test
    @DisplayName("registrar la misma materia y periodo corrige en lugar de duplicar")
    void corrigeUnaCalificacion() {
        var alumno = new Alumno("A-001", "Ana");

        assertTrue(alumno.registrar(new Calificacion(Materia.HISTORIA, 1, 5)));
        assertFalse(alumno.registrar(new Calificacion(Materia.HISTORIA, 1, 7)));

        assertEquals(1, alumno.getCalificaciones().size());
        assertEquals(7, alumno.promedio());
    }

    @Test
    void rechazaUnNombreVacio() {
        var error = assertThrows(IllegalArgumentException.class, () -> new Alumno("A-001", "  "));
        assertEquals("la matrícula y el nombre son obligatorios", error.getMessage());
    }
}
```

Las piezas:

- **`@Test`** marca un método como prueba. JUnit lo ejecuta solo. Los métodos de prueba no son `public` ni reciben nada; la clase tampoco necesita ser `public`.
- El **nombre del método** describe lo que se comprueba, como una frase: `calculaElPromedio`, `rechazaUnNombreVacio`. Cuando una falle, el nombre te dirá qué se rompió.
- **`assertEquals(esperado, obtenido)`** comprueba que dos valores son iguales. El orden importa: primero lo que **esperas**, después lo que dio tu código. Con números `double` se agrega un tercer valor, la tolerancia (`0.001`), porque las cuentas con decimales pueden tener diferencias mínimas.
- **`assertTrue` y `assertFalse`** comprueban una condición.
- **`assertThrows(Excepción.class, () -> …)`** comprueba que el código de la lambda **lanza** esa excepción. Devuelve la excepción, así que puedes revisar también su mensaje.
- **`@DisplayName`** cambia el nombre que se muestra en los resultados, cuando una frase con espacios se lee mejor que el nombre del método.

Los `import static` traen los métodos `assertEquals`, `assertThrows`… para escribirlos sin `Assertions.` delante.

Cada prueba sigue la misma forma de tres pasos: **preparar** (crear el alumno), **actuar** (registrar calificaciones) y **comprobar** (el `assert`). La línea en blanco entre ellos ayuda a leerla.

## Correrlas

```consola
$ ./gradlew test
```

Si todo pasa, Gradle no dice nada especial: `BUILD SUCCESSFUL`. Para ver cada prueba mientras corre, configura la tarea `test` en `app/build.gradle.kts`:

```kotlin title="app/build.gradle.kts"
import org.gradle.api.tasks.testing.logging.TestExceptionFormat

// … plugins, dependencies, etc.

tasks.test {
    useJUnitPlatform()
    testLogging {
        events("passed", "skipped", "failed")
        exceptionFormat = TestExceptionFormat.FULL
    }
}
```

El `import` va en la primera línea del archivo. `events` dice qué resultados mostrar y `exceptionFormat = FULL` muestra el detalle completo cuando una prueba falla. Ahora:

```consola
$ ./gradlew test
AlumnoTest > registrar la misma materia y periodo corrige en lugar de duplicar PASSED
AlumnoTest > calculaElPromedio() PASSED
AlumnoTest > rechazaUnNombreVacio() PASSED
AlumnoTest > normalizaLaMatriculaYElNombre() PASSED
AlumnoTest > sinCalificacionesElPromedioEsCero() PASSED
…
BUILD SUCCESSFUL in 2s
```

Las pruebas no corren en el orden en que las escribiste, y no debe importar: cada una tiene que funcionar sola.

## Cuando una prueba falla

Cambia en `calculaElPromedio` el `8.5` por `9.0` (como si te hubieras equivocado en la cuenta, o como si `promedio()` tuviera un error):

```consola
$ ./gradlew test
AlumnoTest > calculaElPromedio() FAILED
    org.opentest4j.AssertionFailedError: expected: <9.0> but was: <8.5>
        at app//org.junit.jupiter.api.Assertions.assertEquals(Assertions.java:1063)
        at app//com.tunombre.escuela.modelo.AlumnoTest.calculaElPromedio(AlumnoTest.java:32)
14 tests completed, 1 failed

FAILURE: Build failed with an exception.

* What went wrong:
Execution failed for task ':app:test'.
> There were failing tests. See the report at: file:///…/app/build/reports/tests/test/index.html
```

Todo lo que necesitas: **qué prueba** (`calculaElPromedio`), **qué esperaba y qué obtuvo** (`expected: <9.0> but was: <8.5>`) y **en qué línea** (`AlumnoTest.java:32`). Cuando una prueba falla, hay dos posibilidades: el código tiene un error, o la prueba está mal. Decidir cuál es parte del trabajo.

El reporte HTML (`app/build/reports/tests/test/index.html`) muestra lo mismo en el navegador, con cada clase y cada prueba. Ábrelo con doble clic.

> [!consejo] `build` también prueba
>
> `./gradlew build` corre las pruebas antes de dar el visto bueno. Si una falla, no hay `BUILD SUCCESSFUL`. Acostúmbrate a correr `build` antes de dar algo por terminado.

## Preparar lo común: `@BeforeEach`

Cuando varias pruebas necesitan el mismo punto de partida, se prepara en un método con **`@BeforeEach`**, que JUnit ejecuta antes de **cada** prueba:

```java title="app/src/test/java/com/tunombre/escuela/modelo/GrupoTest.java" en="m4/escuela-gradle"
package com.tunombre.escuela.modelo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class GrupoTest {

    private Grupo grupo;

    @BeforeEach
    void prepararGrupo() {
        grupo = new Grupo("1.º A");
        grupo.inscribir(alumno("A-001", "Ana", 9));
        grupo.inscribir(alumno("A-002", "Beto", 5));
        grupo.inscribir(alumno("A-003", "Caro", 10));
    }

    @Test
    void elCuadroDeHonorVaDeMayorAMenor() {
        List<String> nombres = grupo.cuadroDeHonor(2).stream().map(Alumno::getNombre).toList();

        assertEquals(List.of("Caro", "Ana"), nombres);
    }

    @Test
    void buscaSinImportarMayusculasNiEspacios() {
        assertTrue(grupo.buscar(" a-002 ").isPresent());
        assertTrue(grupo.buscar("A-999").isEmpty());
    }

    @Test
    void noInscribeDosVecesLaMismaMatricula() {
        assertThrows(IllegalArgumentException.class, () -> grupo.inscribir(alumno("A-001", "Otra", 8)));
    }

    @Test
    void detectaALosReprobados() {
        assertEquals(List.of("Beto"), grupo.reprobadosPorMateria().get(Materia.MATEMATICAS));
    }

    private static Alumno alumno(String matricula, String nombre, double calificacion) {
        var alumno = new Alumno(matricula, nombre);
        alumno.registrar(new Calificacion(Materia.MATEMATICAS, 1, calificacion));
        return alumno;
    }
}
```

Como `@BeforeEach` corre antes de cada prueba, cada una recibe un grupo **nuevo**: si `noInscribeDosVecesLaMismaMatricula` modificara el grupo, las demás no se enterarían. El método `alumno(...)` es un ayudante normal (sin `@Test`) para no repetir código.

## Varios valores: `@ParameterizedTest`

Para probar lo mismo con distintos valores, en lugar de copiar la prueba, se usa **`@ParameterizedTest`** con una fuente de valores:

```java title="app/src/test/java/com/tunombre/escuela/modelo/CalificacionTest.java" en="m4/escuela-gradle"
package com.tunombre.escuela.modelo;

import static org.junit.jupiter.api.Assertions.assertThrows;

import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class CalificacionTest {

    @ParameterizedTest
    @ValueSource(doubles = {-1, 10.5, 11})
    void rechazaValoresFueraDeRango(double valor) {
        assertThrows(IllegalArgumentException.class, () -> new Calificacion(Materia.INGLES, 1, valor));
    }

    @ParameterizedTest
    @ValueSource(ints = {0, 4})
    void rechazaPeriodosInexistentes(int periodo) {
        assertThrows(IllegalArgumentException.class, () -> new Calificacion(Materia.INGLES, periodo, 8));
    }
}
```

JUnit ejecuta el método una vez por cada valor de `@ValueSource`, y los muestra por separado:

```consola
CalificacionTest > rechazaValoresFueraDeRango(double) > [1] -1.0 PASSED
CalificacionTest > rechazaValoresFueraDeRango(double) > [2] 10.5 PASSED
CalificacionTest > rechazaValoresFueraDeRango(double) > [3] 11.0 PASSED
CalificacionTest > rechazaPeriodosInexistentes(int) > [1] 0 PASSED
CalificacionTest > rechazaPeriodosInexistentes(int) > [2] 4 PASSED
```

Hay otras fuentes: `@CsvSource({"9, 8, 8.5", "10, 6, 8"})` para varios valores por caso (por ejemplo, dos calificaciones y su promedio esperado) o `@EnumSource(Materia.class)` para recorrer un `enum`.

## Correr solo algunas

Con `--tests` eliges qué pruebas correr; acepta `*` como comodín:

```consola
$ ./gradlew test --tests "*GrupoTest"
GrupoTest > buscaSinImportarMayusculasNiEspacios() PASSED
GrupoTest > noInscribeDosVecesLaMismaMatricula() PASSED
GrupoTest > elCuadroDeHonorVaDeMayorAMenor() PASSED
GrupoTest > detectaALosReprobados() PASSED
```

En el editor, cada prueba tiene un botón ▶ al lado para correrla sola.

## Qué probar

No hace falta probar cada línea. Prueba lo que tiene **reglas**: validaciones (`rechazaUnNombreVacio`), cálculos (`calculaElPromedio`), casos raros (sin calificaciones, matrícula repetida) y lo que ya se rompió alguna vez. Una buena costumbre: cuando encuentres un error, escribe primero la prueba que lo demuestra (y que falla) y después corrige el código hasta que pase. Así ese error no vuelve.

> [!resumen] En resumen
>
> Las pruebas van en `src/test/java` con el mismo paquete que el código. Un método con `@Test` prepara, actúa y comprueba con `assertEquals`, `assertTrue` o `assertThrows`. `@BeforeEach` prepara lo común antes de cada prueba, y `@ParameterizedTest` con `@ValueSource` repite una prueba con varios valores. `./gradlew test` las corre (`--tests` filtra), y una falla muestra qué se esperaba, qué se obtuvo y en qué línea.

> [!ejercicio] Practica
>
> 1. Copia las tres clases de prueba a tu proyecto y córrelas con `./gradlew test`.
> 2. Rompe a propósito `Alumno.promedio()` (por ejemplo, que devuelva siempre `0`). ¿Cuántas pruebas fallan? Lee sus mensajes y luego arréglalo.
> 3. Escribe en `GrupoTest` una prueba para `promedioGeneral()` y otra para `promedioPorMateria()`.
> 4. Escribe una prueba con `@CsvSource` que compruebe que `aprobada()` de `Calificacion` devuelve `true` con 6, 8 y 10, y `false` con 0 y 5.9.
> 5. Usa `@EnumSource(Materia.class)` para comprobar que ninguna materia tiene el nombre vacío.

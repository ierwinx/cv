---
titulo: "JDBC: conectarte desde Java"
resumen: "Prepara un proyecto de Gradle con el *driver* de PostgreSQL, conéctate con `DriverManager.getConnection` y una URL JDBC, cierra la conexión con `try`-con-recursos, lee los datos de conexión de variables de entorno y reconoce los errores típicos."
minutos: 18
orden: 4
---

**JDBC** (*Java Database Connectivity*) es la forma estándar de hablar con una base de datos desde Java. Son un puñado de interfaces del paquete `java.sql` (que viene con el JDK): `Connection`, `Statement`, `PreparedStatement`, `ResultSet`… Tu código usa esas interfaces, y un **driver** (una biblioteca que pone cada fabricante) las implementa para su base de datos. Si mañana cambias PostgreSQL por otra base, cambias el *driver*, y casi todo tu código sigue igual.

## El proyecto

Crea un proyecto de Gradle para el módulo, como aprendiste en el módulo de proyectos, en la carpeta donde guardaste `sql/escuela.sql`:

```consola
$ gradle init --type java-application --dsl kotlin --test-framework junit-jupiter \
    --package com.tunombre.escuela --project-name jdbc --java-version 27 \
    --no-split-project --no-incubating
```

Borra el `App.java` y el `AppTest.java` de ejemplo. Agrega el *driver* al catálogo:

```toml title="gradle/libs.versions.toml"
[versions]
postgresql = "42.7.15"

[libraries]
postgresql = { module = "org.postgresql:postgresql", version.ref = "postgresql" }
```

Y en `app/build.gradle.kts`, como dependencia de **ejecución**:

```kotlin title="app/build.gradle.kts"
dependencies {
    runtimeOnly(libs.postgresql)
}
```

Es `runtimeOnly` porque tu código nunca usa clases del *driver* directamente: escribe contra `java.sql`, y el *driver* solo hace falta al ejecutar. Es justo el caso que se mencionó en la lección de dependencias.

En este módulo escribirás varios programas, cada uno con su `main`. Para elegir cuál ejecuta `./gradlew run`, configura `mainClass` así:

```kotlin title="app/build.gradle.kts"
application {
    // ./gradlew run -Pclase=ListarAlumnos ejecuta otra clase; sin -Pclase, ejecuta Conectar
    mainClass = providers.gradleProperty("clase")
        .map { "com.tunombre.escuela.$it" }
        .orElse("com.tunombre.escuela.Conectar")
}

tasks.named<JavaExec>("run") {
    standardInput = System.`in`
}
```

`providers.gradleProperty("clase")` lee una propiedad que pasas con `-Pclase=…`; si no la pasas, se usa `Conectar`. El bloque de `run` conecta el teclado, para el programa interactivo del final.

## La primera conexión

```java title="app/src/main/java/com/tunombre/escuela/Conectar.java" en="m6/jdbc" ejecuta
package com.tunombre.escuela;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.DriverManager;
import java.sql.SQLException;

public class Conectar {
    public static void main(String[] args) throws SQLException {
        String url = "jdbc:postgresql://localhost:5432/curso_java";

        try (Connection conexion = DriverManager.getConnection(url, "curso", "curso")) {
            DatabaseMetaData datos = conexion.getMetaData();
            System.out.println("Conectado a " + datos.getDatabaseProductName() + " " + datos.getDatabaseProductVersion());
            System.out.println("Driver: " + datos.getDriverName() + " " + datos.getDriverVersion());
            System.out.println("Base de datos: " + conexion.getCatalog());
            System.out.println("Usuario: " + datos.getUserName());
        }
        System.out.println("Conexión cerrada");
    }
}
```

Ejecútalo con `./gradlew run -q` (sin `-Pclase`, es el que corre):

```salida
Conectado a PostgreSQL 18.7 (Homebrew)
Driver: PostgreSQL JDBC Driver 42.7.15
Base de datos: curso_java
Usuario: curso
Conexión cerrada
```

Paso a paso:

- La **URL JDBC** dice a qué base conectarse: `jdbc:postgresql://localhost:5432/curso_java` es "con el *driver* de PostgreSQL, al servidor `localhost`, puerto `5432` (el de PostgreSQL), base `curso_java`".
- **`DriverManager.getConnection(url, usuario, contraseña)`** busca entre los *drivers* del *classpath* el que entiende esa URL y abre una **conexión**: un canal abierto con el servidor.
- La conexión va en un **`try`-con-recursos**: una conexión abierta ocupa recursos del servidor de PostgreSQL (que acepta un número limitado), así que **siempre** hay que cerrarla. Al salir del `try`, se cierra sola.
- `getMetaData()` da información de la base y del *driver*. Aquí solo sirve para comprobar que todo funciona.

> [!consejo] Corre las clases como quieras
>
> `./gradlew run -q -Pclase=ListarAlumnos` ejecuta otra clase. También puedes darle al botón ▶ que aparece junto al `main` en tu editor, que es lo más cómodo mientras practicas.

## Los errores típicos

Si algo no está bien, `getConnection` lanza una `SQLException` (o su subclase de PostgreSQL, `PSQLException`). Los tres mensajes que más verás:

La base no existe (aquí, un error de dedo en la URL):

```consola
Exception in thread "main" org.postgresql.util.PSQLException: FATAL: database "curso_javaa" does not exist
```

El servidor no está corriendo, o el puerto es otro:

```consola
Exception in thread "main" org.postgresql.util.PSQLException: Connection to localhost:5433 refused. Check that the hostname and port are correct and that the postmaster is accepting TCP/IP connections.
```

(En macOS, `brew services start postgresql@18` lo arranca.) Y si el *driver* no está en el *classpath*, Java no sabe a quién darle esa URL:

```consola
Exception in thread "main" java.sql.SQLException: No suitable driver found for jdbc:postgresql://localhost:5432/curso_java
```

Si ves este último, revisa la dependencia `runtimeOnly(libs.postgresql)`. Y si el usuario o la contraseña están mal, el mensaje es `FATAL: password authentication failed for user "curso"`.

## Los datos de conexión, fuera del código

En la lección de configuración aprendiste que las contraseñas no van en el código. Para no repetir la URL, el usuario y la contraseña en cada programa, ponlos en una clase que los lea de **variables de entorno**, con los valores del curso por defecto:

```java title="app/src/main/java/com/tunombre/escuela/BaseDeDatos.java" en="m6/jdbc"
package com.tunombre.escuela;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;

/** Abre conexiones a la base de la escuela. Los datos salen de variables de entorno, con valores para el curso. */
public final class BaseDeDatos {
    private static final String URL = variable("ESCUELA_BD_URL", "jdbc:postgresql://localhost:5432/curso_java");
    private static final String USUARIO = variable("ESCUELA_BD_USUARIO", "curso");
    private static final String CONTRASENA = variable("ESCUELA_BD_CONTRASENA", "curso");

    private BaseDeDatos() {
    }

    public static Connection conectar() throws SQLException {
        return DriverManager.getConnection(URL, USUARIO, CONTRASENA);
    }

    private static String variable(String nombre, String porDefecto) {
        String valor = System.getenv(nombre);
        return valor == null || valor.isBlank() ? porDefecto : valor;
    }
}
```

- Es `final` con constructor `private`: es una clase de utilidad, que nadie debe heredar ni instanciar; solo se usa su método estático.
- Las tres constantes `static final` se calculan una vez, al usar la clase por primera vez.
- `BaseDeDatos.conectar()` devuelve una conexión abierta. Quien la pida es responsable de cerrarla.

En tu computadora funciona sin configurar nada. En un servidor se definen `ESCUELA_BD_URL`, `ESCUELA_BD_USUARIO` y `ESCUELA_BD_CONTRASENA`, y el mismo programa se conecta a otra base sin recompilar. Desde aquí, todos los ejemplos usan `BaseDeDatos.conectar()`.

> [!resumen] En resumen
>
> JDBC son las interfaces de `java.sql`; el *driver* de PostgreSQL (`runtimeOnly`) las implementa. `DriverManager.getConnection(url, usuario, contraseña)` abre una conexión con una URL como `jdbc:postgresql://localhost:5432/curso_java`, y siempre va en un `try`-con-recursos para cerrarla. Los errores llegan como `SQLException`. Los datos de conexión se leen de variables de entorno.

> [!ejercicio] Practica
>
> 1. Arma el proyecto y ejecuta `Conectar`.
> 2. Provoca los tres errores: escribe mal el nombre de la base, cambia el puerto a `5433` y quita la dependencia del *driver*.
> 3. Cambia `Conectar` para usar `BaseDeDatos.conectar()` en lugar de `DriverManager` directamente.
> 4. Define la variable de entorno `ESCUELA_BD_URL` con una base que no existe y ejecuta un programa que use `BaseDeDatos`. ¿Qué error sale?

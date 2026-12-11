---
titulo: "Un pool de conexiones con HikariCP"
resumen: "Abrir una conexión es caro. Un *pool* las abre una vez y las presta: configura HikariCP, pide conexiones a un `DataSource` y compara la velocidad. Es exactamente lo que Spring Boot usa por dentro."
minutos: 14
orden: 8
---

Cada `DriverManager.getConnection` abre una conexión **nueva**: un canal de red con el servidor, un saludo, la autenticación y un proceso nuevo dentro de PostgreSQL. Tarda unos milisegundos, que no se notan en un programa que hace una consulta, pero en un servidor web que atiende cientos de peticiones por segundo, abrir y cerrar una conexión en cada una es un desperdicio enorme. Además, PostgreSQL acepta un número limitado de conexiones (100 por defecto).

La solución es un **pool de conexiones**: un grupo de conexiones que se abren **una vez** y se **prestan**. Cuando tu código "cierra" una conexión del *pool*, en realidad la devuelve para que la use otro.

## HikariCP

**HikariCP** es el *pool* más usado en Java (y el que trae Spring Boot). Agrégalo al catálogo, junto con un registro sencillo para ver sus mensajes:

```toml title="gradle/libs.versions.toml" en="m6/jdbc"
[versions]
postgresql = "42.7.15"
hikaricp = "7.1.0"
slf4j = "2.0.20"

[libraries]
postgresql = { module = "org.postgresql:postgresql", version.ref = "postgresql" }
hikaricp = { module = "com.zaxxer:HikariCP", version.ref = "hikaricp" }
slf4j-simple = { module = "org.slf4j:slf4j-simple", version.ref = "slf4j" }
```

```kotlin title="app/build.gradle.kts" en="m6/jdbc"
plugins {
    application
}

repositories {
    mavenCentral()
}

dependencies {
    implementation(libs.hikaricp)
    runtimeOnly(libs.postgresql)
    runtimeOnly(libs.slf4j.simple)
}

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(27)
    }
}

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

- HikariCP va en `implementation`, porque tu código sí usa sus clases (`HikariConfig`, `HikariDataSource`).
- HikariCP registra lo que hace con **SLF4J**, la fachada de registros que se mencionó en la lección de *logs*. `slf4j-simple` es la implementación más sencilla: escribe los mensajes en la terminal. Sin ella, SLF4J avisa que no encontró ninguna y no muestra nada.

## Usarlo

```java title="app/src/main/java/com/tunombre/escuela/ConPool.java" en="m6/jdbc" ejecuta reinicia
package com.tunombre.escuela;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.Duration;
import javax.sql.DataSource;

public class ConPool {
    private static final String URL = "jdbc:postgresql://localhost:5432/curso_java";

    public static void main(String[] args) throws SQLException {
        HikariConfig config = new HikariConfig();
        config.setJdbcUrl(URL);
        config.setUsername("curso");
        config.setPassword("curso");
        config.setMaximumPoolSize(5);
        config.setPoolName("escuela");

        try (HikariDataSource pool = new HikariDataSource(config)) {
            System.out.println("Con el pool: " + nombreDe(pool, "A-001"));

            long sinPool = medir(() -> {
                try (Connection conexion = DriverManager.getConnection(URL, "curso", "curso")) {
                    consultar(conexion, "A-002");
                }
            });
            long conPool = medir(() -> {
                try (Connection conexion = pool.getConnection()) {
                    consultar(conexion, "A-002");
                }
            });
            System.out.println("200 consultas abriendo una conexión nueva cada vez y 200 con el pool");
            System.out.println("¿El pool fue al menos 5 veces más rápido? " + (conPool * 5 < sinPool));
        }
    }

    static String nombreDe(DataSource fuente, String matricula) throws SQLException {
        try (Connection conexion = fuente.getConnection()) {
            return consultar(conexion, matricula);
        }
    }

    static String consultar(Connection conexion, String matricula) throws SQLException {
        try (PreparedStatement sentencia = conexion.prepareStatement("SELECT nombre FROM alumnos WHERE matricula = ?")) {
            sentencia.setString(1, matricula);
            try (ResultSet filas = sentencia.executeQuery()) {
                return filas.next() ? filas.getString("nombre") : "(no existe)";
            }
        }
    }

    interface Tarea {
        void ejecutar() throws SQLException;
    }

    static long medir(Tarea tarea) throws SQLException {
        long inicio = System.nanoTime();
        for (int i = 0; i < 200; i++) {
            tarea.ejecutar();
        }
        return Duration.ofNanos(System.nanoTime() - inicio).toMillis();
    }
}
```

```consola
$ ./gradlew run -q -Pclase=ConPool
[main] INFO com.zaxxer.hikari.HikariDataSource - escuela - Starting...
[main] INFO com.zaxxer.hikari.pool.HikariPool - escuela - Added connection org.postgresql.jdbc.PgConnection@6d4b1c02
[main] INFO com.zaxxer.hikari.HikariDataSource - escuela - Start completed.
```

```salida
Con el pool: Ana
200 consultas abriendo una conexión nueva cada vez y 200 con el pool
¿El pool fue al menos 5 veces más rápido? true
```

```consola
[main] INFO com.zaxxer.hikari.HikariDataSource - escuela - Shutdown initiated...
[main] INFO com.zaxxer.hikari.HikariDataSource - escuela - Shutdown completed.
```

(Las líneas con `[main] INFO` son los registros de HikariCP; el resto es la salida del programa.)

- **`HikariConfig`** junta la configuración: la URL, el usuario, la contraseña y cuántas conexiones como máximo (`setMaximumPoolSize`). Con 5, si llegan 20 peticiones al mismo tiempo, 5 trabajan y las demás esperan su turno un instante.
- **`HikariDataSource`** es el *pool*. Al crearlo abre las conexiones; al cerrarlo (en el `try`-con-recursos) las cierra todas.
- **`pool.getConnection()`** presta una conexión. El `try`-con-recursos la "cierra", que aquí significa **devolverla**. Por eso sigue siendo obligatorio cerrarla: una conexión que no se devuelve se queda prestada para siempre, y cuando se acaban, el programa se traba.

En la comparación, 200 consultas abriendo una conexión cada vez contra 200 consultas con conexiones prestadas: el *pool* es varias veces más rápido, y la diferencia crece con un servidor en otra máquina.

## `DataSource`: la interfaz

`HikariDataSource` implementa la interfaz **`javax.sql.DataSource`** del JDK: "algo que da conexiones". Observa que `nombreDe` recibe un `DataSource`, no un `HikariDataSource`. Así, el código que consulta no sabe ni le importa de dónde salen las conexiones: del *pool*, de otro *pool* o, en las pruebas, de una base de prueba. Es la misma idea de las interfaces del módulo de objetos, y es como trabaja Spring: tú pides un `DataSource` y Spring te da un HikariCP ya configurado con los datos de `application.properties`.

> [!consejo] ¿Cuántas conexiones?
>
> Más no es mejor: una base de datos atiende bien unas pocas decenas de consultas a la vez, y más conexiones solo la saturan. Para empezar, el valor por defecto de HikariCP (10) es razonable. Si tienes varias copias de tu aplicación, todas juntas no deben pasar del límite del servidor.

> [!resumen] En resumen
>
> Abrir conexiones es caro; un *pool* las abre una vez y las presta. HikariCP se configura con `HikariConfig` (URL, usuario, contraseña, tamaño máximo) y se usa como `DataSource`: `getConnection()` presta y `close()` devuelve, así que sigue yendo en un `try`-con-recursos. El código que consulta debe recibir un `DataSource`, no saber qué *pool* hay detrás.

> [!ejercicio] Practica
>
> 1. Cambia `setMaximumPoolSize` a 1 y lanza 10 consultas a la vez con un ejecutor de hilos virtuales, cada una con un `pg_sleep(0.5)` (`SELECT pg_sleep(0.5)`). ¿Cuánto tarda? ¿Y con 10 conexiones?
> 2. Quita `slf4j-simple` del `build.gradle.kts` y ejecuta `ConPool`. ¿Qué aviso aparece?
> 3. Pide una conexión al *pool* sin cerrarla, dentro de un bucle de 6 vueltas, con `setMaximumPoolSize(5)` y `setConnectionTimeout(2000)`. ¿Qué pasa en la sexta?

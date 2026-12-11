---
titulo: "Registros (logs) en lugar de println"
resumen: "Deja registro de lo que hace el programa con `System.Logger`: niveles (`DEBUG`, `INFO`, `WARNING`, `ERROR`), mensajes con parámetros, excepciones con su traza y formato configurable. Y qué usarás en Spring: SLF4J."
minutos: 14
orden: 5
---

Hasta ahora, para saber qué hacía tu programa, ponías `IO.println("llegué aquí")`. Funciona mientras pruebas, pero en un programa real tiene problemas: se mezcla con la salida de verdad, no dice **cuándo** pasó ni **qué tan grave** es, y para quitarlo hay que borrarlo del código.

Los **registros** (*logs*) resuelven eso. Cada mensaje lleva un **nivel** de importancia, y la configuración decide cuáles se muestran y dónde (la terminal, un archivo, un servicio externo), sin tocar el código. Un servidor web escribe miles de registros al día, y cuando algo falla a las tres de la mañana, son lo único que tienes para saber qué pasó.

## `System.Logger`

Java trae un *logger* listo para usar, sin bibliotecas: `System.Logger`.

```java title="Registros.java"
System.Logger log = System.getLogger("escuela");

void main() {
    System.setProperty("java.util.logging.SimpleFormatter.format", "[%4$s] %5$s%n");

    log.log(System.Logger.Level.INFO, "Iniciando la importación de calificaciones");
    log.log(System.Logger.Level.DEBUG, "Leyendo la línea 1");
    log.log(System.Logger.Level.WARNING, "La línea 3 tiene una calificación inválida");
    log.log(System.Logger.Level.ERROR, "No se pudo guardar el reporte");
    log.log(System.Logger.Level.INFO, "Importación terminada");
}
```

```salida unido
[INFO] Iniciando la importación de calificaciones
[WARNING] La línea 3 tiene una calificación inválida
[SEVERE] No se pudo guardar el reporte
[INFO] Importación terminada
```

- `System.getLogger("escuela")` da un *logger* con nombre. Por costumbre, cada clase usa el suyo, con el nombre de la clase, para saber de dónde vino cada mensaje.
- `log.log(nivel, mensaje)` registra un mensaje con su nivel.
- La primera línea de `main` solo cambia el **formato** para que la salida sea corta (luego verás el formato normal). Tiene que ir antes del primer registro.

> [!nota] ¿`SEVERE`? ¿Y dónde quedó el `DEBUG`?
>
> `System.Logger` es solo la "fachada": por debajo, quien escribe los registros es el sistema de *logging* clásico de Java, `java.util.logging`, que usa sus propios nombres de nivel. Por eso `ERROR` aparece como `SEVERE` (y `DEBUG` sería `FINE`). Es el mismo nivel con otro nombre.
>
>
> Además, el mensaje de nivel `DEBUG` no apareció. Por defecto, solo se muestran los niveles `INFO` y superiores. Así puedes dejar en el código mensajes de depuración muy detallados, que no molestan en el uso normal y se activan solo cuando investigas un problema.

Los registros salen por la **salida de errores** (`System.err`), no por la normal. En la terminal ves las dos mezcladas, pero si rediriges la salida del programa a un archivo (`java Registros.java > salida.txt`), los registros siguen apareciendo en la terminal.

## Los niveles

| Nivel | Cuándo usarlo | Ejemplo |
| --- | --- | --- |
| `ERROR` | Algo falló y no se pudo hacer lo que se pedía | No se pudo conectar a la base de datos |
| `WARNING` | Algo raro, pero el programa sigue | Una línea del CSV con datos inválidos |
| `INFO` | Eventos normales e importantes | Servidor iniciado, 120 calificaciones importadas |
| `DEBUG` | Detalles para investigar problemas | El valor de cada campo leído |
| `TRACE` | Detalles todavía más finos | Cada paso de un cálculo |

Una buena regla: con `INFO` deberías poder seguir la historia de lo que hizo el programa, sin ahogarte en detalles.

## Mensajes con datos y excepciones

```java title="Parametros.java"
System.Logger log = System.getLogger("Importador");

void main() {
    System.setProperty("java.util.logging.SimpleFormatter.format", "[%4$s] %3$s: %5$s%6$s%n");

    int importadas = 118;
    int errores = 2;
    log.log(System.Logger.Level.INFO, "Se importaron {0} calificaciones con {1} errores", importadas, errores);

    try {
        Double.parseDouble("nueve");
    } catch (NumberFormatException e) {
        log.log(System.Logger.Level.WARNING, "Calificación inválida en la línea 3", e);
    }
}
```

```salida unido
[INFO] Importador: Se importaron 118 calificaciones con 2 errores
[WARNING] Importador: Calificación inválida en la línea 3
java.lang.NumberFormatException: For input string: "nueve"
	at java.base/jdk.internal.math.FloatingDecimal.check(FloatingDecimal.java:1751)
	at java.base/jdk.internal.math.FloatingDecimal.readJavaFormatString(FloatingDecimal.java:1374)
	at java.base/jdk.internal.math.FloatingDecimal.parseDouble(FloatingDecimal.java:61)
	at java.base/java.lang.Double.parseDouble(Double.java:993)
	at Parametros.main(Parametros.java:11)
	at java.base/jdk.internal.reflect.DirectMethodHandleAccessor.invoke(DirectMethodHandleAccessor.java:104)
	at java.base/java.lang.reflect.Method.invoke(Method.java:583)
	at jdk.compiler/com.sun.tools.javac.launcher.SourceLauncher.execute(SourceLauncher.java:266)
	at jdk.compiler/com.sun.tools.javac.launcher.SourceLauncher.run(SourceLauncher.java:139)
	at jdk.compiler/com.sun.tools.javac.launcher.SourceLauncher.main(SourceLauncher.java:77)
```

- Los `{0}`, `{1}`… se reemplazan por los valores que siguen al mensaje, en orden. Es mejor que concatenar con `+`: si el nivel está apagado, el mensaje ni siquiera se arma.
- Si pasas una **excepción** como último argumento, el registro incluye su traza completa. **Nunca** atrapes una excepción para "tragártela" en silencio; como mínimo, regístrala.
- En el formato, `%3$s` es el nombre del *logger* y `%6$s` la traza de la excepción (vacía si no hay). Lee la traza como siempre, de arriba hacia abajo hasta encontrar tu código: `at Parametros.main(Parametros.java:11)`. Las últimas líneas (`SourceLauncher`…) son del lanzador de `java Archivo.java`.

## El formato normal

Sin cambiar el formato, cada registro ocupa dos líneas, con fecha, hora, clase y método:

```consola
$ java Registros.java
dic 10, 2026 11:48:14 A.M. Registros main
INFO: Iniciando la importación de calificaciones
dic 10, 2026 11:48:14 A.M. Registros main
WARNING: La línea 3 tiene una calificación inválida
…
```

Es más largo, pero en un servidor la fecha y la hora son indispensables. El formato usa los marcadores de `String.format`: `%1$t…` es la fecha, `%2$s` el origen, `%3$s` el *logger*, `%4$s` el nivel, `%5$s` el mensaje y `%6$s` la excepción. Uno práctico, con fecha y hora en una línea:

```texto
%1$tF %1$tT %4$s %3$s - %5$s%6$s%n
```

que produce líneas como `2026-12-10 11:48:14 INFO escuela - Importación terminada`.

> [!consejo] Configurar sin tocar el código
>
> En lugar de `System.setProperty` dentro del programa, el formato se puede pasar al arrancar, como cualquier propiedad del sistema: `java -Djava.util.logging.SimpleFormatter.format='%4$s: %5$s%n' Registros.java`. Y con un archivo `logging.properties` (se indica con `-Djava.util.logging.config.file=logging.properties`) se elige el nivel mínimo y se mandan los registros a un archivo.

## Lo que usarás en Spring: SLF4J

`System.Logger` está bien para programas pequeños sin dependencias. En el mundo de las bibliotecas y de Spring, el estándar de hecho es **SLF4J** con **Logback** detrás. Spring Boot ya los trae configurados, con fecha, nivel, hilo y clase en cada línea. Se usa casi igual:

```java
private static final Logger log = LoggerFactory.getLogger(AlumnoService.class);

log.info("Se importaron {} calificaciones con {} errores", importadas, errores);
log.warn("Calificación inválida en la línea {}", numero, e);
```

Cambian los nombres de los métodos (`info`, `warn`, `error`, `debug`) y los marcadores son `{}` sin número. Las ideas (niveles, parámetros, la excepción al final) son exactamente las mismas, y el nivel de cada parte del programa se ajusta en `application.properties` con líneas como `logging.level.com.tunombre=DEBUG`.

> [!resumen] En resumen
>
> Los registros reemplazan a los `println` de depuración: cada mensaje tiene un nivel (`ERROR`, `WARNING`, `INFO`, `DEBUG`, `TRACE`) y la configuración decide cuáles se ven y dónde. `System.getLogger(nombre)` da un *logger* del JDK; `log.log(nivel, "texto {0}", valor)` registra con parámetros, y una excepción al final agrega su traza. En Spring usarás SLF4J (`log.info("… {}", valor)`), con las mismas ideas.

> [!ejercicio] Practica
>
> 1. Agrega registros a `Importar.java` de la lección de CSV: `INFO` al empezar y al terminar (con cuántas importó), `WARNING` por cada línea con error y `DEBUG` por cada línea leída.
> 2. Cambia el formato para que cada línea empiece con la hora (`%1$tT`).
> 3. Redirige la salida normal a un archivo (`java Registros.java > salida.txt`) y comprueba que los registros siguen en la terminal.
> 4. Investiga cómo activar los mensajes `DEBUG` con un archivo `logging.properties` (pista: el archivo necesita tres líneas: `handlers=java.util.logging.ConsoleHandler`, `.level=FINE` y `java.util.logging.ConsoleHandler.level=FINE`).

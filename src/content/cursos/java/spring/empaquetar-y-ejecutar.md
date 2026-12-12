---
titulo: "Empaquetar y ejecutar en un servidor"
resumen: "Lleva la agenda a producción: el `.jar` ejecutable de `bootJar`, configurarla desde fuera con variables de entorno y una carpeta `config/`, un perfil `prod`, apagado ordenado, arranque más rápido con la caché AOT de Java, y dejarla corriendo como servicio de systemd."
minutos: 25
orden: 24
---

Hasta ahora la agenda vive dentro de Gradle: `./gradlew bootRun` la compila y la arranca. En un servidor no quieres instalar Gradle ni el código fuente; quieres **un archivo** que se copie y se ejecute. Spring Boot lo genera: un `.jar` ejecutable que lo trae todo, incluido el servidor web.

## El `.jar` ejecutable

En la lección [Archivos JAR](/cursos/java/proyectos/archivos-jar.html) viste que un `.jar` normal solo trae tus clases: las bibliotecas van aparte, en el *classpath*. El *plugin* de Spring Boot agrega la tarea **`bootJar`**, que hace un `.jar` "gordo" (*fat jar*) con tus clases **y todas sus dependencias** adentro.

Antes de empaquetar, dos ajustes en `build.gradle.kts`. La versión deja de ser `0.0.1-SNAPSHOT` (*snapshot* significa "en desarrollo"):

```kotlin title="build.gradle.kts" en="agenda@l24" fragmento
group = "com.tunombre"
version = "1.0.0"
description = "Agenda de contactos"
```

Y se apaga la tarea `jar` normal, que generaba además un `agenda-…-plain.jar` que no sirve para ejecutar la aplicación y solo confunde:

```kotlin title="build.gradle.kts" en="agenda@l24" fragmento
// Solo el .jar ejecutable (bootJar): sin el "-plain.jar", que no sirve para correr la aplicación
tasks.jar {
	enabled = false
}
```

Ahora sí:

```consola
$ ./gradlew -q bootJar
$ ls -lh build/libs/*.jar | awk '{print $5, $9}'
63M build/libs/agenda-1.0.0.jar
$ unzip -l build/libs/agenda-1.0.0.jar | awk '{print $4}' | grep -E '^(BOOT-INF/(lib/(postgresql|spring-webmvc|tomcat-embed-core)|classes/(application.properties|templates/inicio.html|com/tunombre/agenda/AgendaApplication.class))|org/springframework/boot/loader/launch/JarLauncher.class)'
org/springframework/boot/loader/launch/JarLauncher.class
BOOT-INF/classes/com/tunombre/agenda/AgendaApplication.class
BOOT-INF/classes/application.properties
BOOT-INF/classes/templates/inicio.html
BOOT-INF/lib/postgresql-42.7.14.jar
BOOT-INF/lib/spring-webmvc-7.1.0.jar
BOOT-INF/lib/tomcat-embed-core-11.0.27.jar
```

`./gradlew build` también lo genera, después de correr las pruebas. Por dentro, el `.jar` tiene:

| Dentro del `.jar` | Qué hay |
| --- | --- |
| `BOOT-INF/classes/` | Tus clases y `src/main/resources`: propiedades, plantillas, CSS, migraciones |
| `BOOT-INF/lib/` | Cada dependencia, como un `.jar` dentro del `.jar` |
| `org/springframework/boot/loader/` | El **lanzador** de Spring Boot: sabe leer los `.jar` de `BOOT-INF/lib` |

Unos 60 MB: parece mucho, pero es **todo** lo que la aplicación necesita, salvo Java.

## Ejecutarlo

En el servidor solo hace falta **Java 27** (el JRE basta; no el JDK completo) y el archivo:

```consola
$ java -jar agenda-1.0.0.jar
```

Para simular un servidor en tu computadora, copia el `.jar` a una carpeta aparte, por ejemplo `~/agenda-servidor`, con el nombre `agenda.jar` (sin la versión, para que el comando de arranque no cambie con cada versión). Desde ahí:

```consola
$ SPRING_PROFILES_ACTIVE=prod java -jar agenda.jar

  .   ____          _            __ _ _
 /\\ / ___'_ __ _ _(_)_ __  __ _ \ \ \ \
( ( )\___ | '_ | '_| | '_ \/ _` | \ \ \ \
 \\/  ___)| |_)| | | | | || (_| |  ) ) ) )
  '  |____| .__|_| |_|_| |_\__, | / / / /
 =========|_|==============|___/=/_/_/_/
 :: Spring Boot ::                (v4.2.0)

2026-12-11T10:35:57.340-06:00  INFO 8806 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : Starting AgendaApplication v1.0.0 using Java 27.0.1.1 with PID 8806
2026-12-11T10:35:57.346-06:00  INFO 8806 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : The following 1 profile is active: "prod"
2026-12-11T10:35:58.796-06:00  INFO 8806 --- [agenda] [           main] o.f.core.internal.command.DbValidate     : Successfully validated 7 migrations (execution time 00:00.017s)
2026-12-11T10:35:58.812-06:00  INFO 8806 --- [agenda] [           main] o.f.core.internal.command.DbMigrate      : Schema "public" is up to date. No migration necessary.
…
2026-12-11T10:36:00.906-06:00  INFO 8806 --- [agenda] [           main] o.s.boot.tomcat.TomcatWebServer          : Tomcat started on port 8080 (http) with context path '/'
2026-12-11T10:36:00.919-06:00  INFO 8806 --- [agenda] [           main] com.tunombre.agenda.AgendaApplication    : Started AgendaApplication in 3.844 seconds (process running for 4.143)
```

Fíjate en `AgendaApplication v1.0.0`: la versión sale del `.jar`. Y en Flyway: al arrancar revisa las migraciones y, si el `.jar` trae una nueva, la aplica antes de abrir el puerto. **Actualizar la base de datos es parte de arrancar la nueva versión**; no hay que hacerlo a mano.

## Configurar desde fuera

El `.jar` trae su `application.properties`, pero no lo vas a abrir para cambiar una contraseña. Spring Boot lee la configuración de varios lugares, y **los de más arriba ganan**:

1. Argumentos de la línea de comandos: `java -jar agenda.jar --server.port=9090`
2. Variables de entorno: `SERVER_PORT=9090`
3. Un `application.properties` en una carpeta `config/` junto a donde arrancas
4. Un `application.properties` junto a donde arrancas
5. El `application.properties` de dentro del `.jar`

Cada nivel solo reemplaza las propiedades que menciona; las demás siguen saliendo del `.jar`. (Y cada perfil activo suma sus `application-<perfil>.properties` en cada nivel.)

### Variables de entorno

**Cualquier** propiedad se puede dar como variable de entorno: en mayúsculas, con `_` en lugar de `.` y sin guiones.

| Propiedad | Variable de entorno |
| --- | --- |
| `spring.profiles.active` | `SPRING_PROFILES_ACTIVE` |
| `spring.datasource.url` | `SPRING_DATASOURCE_URL` |
| `spring.mail.host` | `SPRING_MAIL_HOST` |
| `agenda.contactos-por-pagina` | `AGENDA_CONTACTOSPORPAGINA` |

Es la forma recomendada para las **contraseñas**: no se quedan escritas en ningún archivo del proyecto ni en git. Por eso, desde la lección de configuración, `application.properties` las lee así: `${AGENDA_BD_CONTRASENA:curso}`.

### Una carpeta `config/`

Para lo que no es secreto pero cambia en cada instalación, un archivo es más cómodo que diez variables. Junto a `agenda.jar`:

```properties title="~/agenda-servidor/config/application.properties"
agenda.nombre=Agenda de la oficina
```

Al arrancar desde `~/agenda-servidor`, la página de inicio ya dice "Agenda de la oficina", sin volver a compilar nada.

## El perfil `prod`

Así como `dev` tiene lo de desarrollo, conviene un perfil con lo que solo tiene sentido en el servidor:

```properties title="src/main/resources/application-prod.properties" en="agenda@l24"
# Perfil "prod": la agenda en un servidor, detrás de un proxy inverso que atiende HTTPS (nginx, Caddy…)

# Confía en los encabezados X-Forwarded-* del proxy: así la agenda sabe que la petición original llegó por HTTPS
server.request.header.forwarded.strategy=web-server

# La cookie de sesión solo viaja por HTTPS
server.servlet.session.cookie.secure=true

# Al apagarse, espera hasta 20 s a que terminen las peticiones en curso
spring.lifecycle.timeout-per-shutdown-phase=20s

# Los registros, en la carpeta que diga la variable AGENDA_REGISTROS (si no, en registros/)
logging.file.name=${AGENDA_REGISTROS:registros}/agenda.log
```

- **Proxy inverso.** En producción, lo normal es que la aplicación **no** atienda directo a internet: delante va un servidor como **nginx** o **Caddy**, que atiende el puerto 443 con el certificado real (de Let's Encrypt, como viste en la lección de HTTPS) y le pasa las peticiones a la agenda en el 8080. Ese proxy avisa con los encabezados `X-Forwarded-Proto: https` y `X-Forwarded-For: <ip del cliente>`; `request.header.forwarded.strategy=web-server` le dice a Tomcat que les crea, para que las redirecciones usen `https://` y la agenda conozca la IP real de cada persona.
- **Cookie segura.** Con `secure=true`, el navegador nunca manda la cookie de sesión por HTTP sin cifrar.
- **Apagado ordenado.** Lo explica la siguiente sección.
- **Registros**: en la carpeta que diga `AGENDA_REGISTROS`, como `/var/log/agenda` en Linux.

> [!nota] Un nombre nuevo en Spring Boot 4.2
> Casi todos los tutoriales (y Spring Boot hasta la 4.1) escriben `server.forward-headers-strategy=native`. En la 4.2 esa propiedad quedó **deprecada**: ahora es `server.request.header.forwarded.strategy`, y el valor `native` se llama `web-server` (lo resuelve el servidor web, Tomcat). La vieja todavía funciona, pero el IDE la marca y desaparecerá en una versión futura.

> [!aviso] ¿Y la contraseña del administrador?
>
> El perfil `prod` no define `agenda.admin.contrasena`: viene vacía. Recuerda que `CrearAdministrador` solo crea el primer administrador si la base no tiene usuarios. En la primera instalación, arranca con `AGENDA_ADMIN_CONTRASENA=<una contraseña larga>`; después, esa variable ya no hace falta.

## Apagado ordenado

Cuando detienes la aplicación (con <kbd>Ctrl</kbd>+<kbd>C</kbd> o como lo hace un servidor, con la señal `SIGTERM`), Spring Boot no se corta de golpe:

```consola
^C
2026-12-11T10:36:42.360-06:00  INFO 8806 --- [agenda] [ionShutdownHook] o.s.boot.tomcat.GracefulShutdown         : Commencing graceful shutdown. Waiting for active requests to complete
2026-12-11T10:36:42.369-06:00  INFO 8806 --- [agenda] [tomcat-shutdown] o.s.boot.tomcat.GracefulShutdown         : Graceful shutdown complete
2026-12-11T10:36:42.376-06:00  INFO 8806 --- [agenda] [ionShutdownHook] j.LocalContainerEntityManagerFactoryBean : Closing JPA EntityManagerFactory for persistence unit 'default'
2026-12-11T10:36:42.378-06:00  INFO 8806 --- [agenda] [ionShutdownHook] com.zaxxer.hikari.HikariDataSource       : HikariPool-1 - Shutdown initiated...
2026-12-11T10:36:42.380-06:00  INFO 8806 --- [agenda] [ionShutdownHook] com.zaxxer.hikari.HikariDataSource       : HikariPool-1 - Shutdown completed.
```

1. Deja de aceptar peticiones nuevas (y `/actuator/health/readiness` pasa a `OUT_OF_SERVICE`).
2. Espera a que terminen las que estaban en curso, hasta 20 segundos (`timeout-per-shutdown-phase`).
3. Cierra la base de datos y termina.

Así, actualizar la aplicación no le corta a nadie una petición a la mitad, como guardar un contacto.

## Arrancar más rápido: la caché AOT

Casi 4 segundos de arranque no es mucho, pero se puede reducir a menos de la mitad sin tocar el código. Java 25 trajo la **caché AOT** (*ahead of time*, "por adelantado"): en una **corrida de entrenamiento**, Java anota qué clases carga y cómo las prepara, y lo guarda en un archivo. Las siguientes veces, las toma ya listas de ese archivo.

Funciona mejor con el `.jar` **extraído**: las dependencias como archivos sueltos, no dentro de otro `.jar`. Spring Boot trae una herramienta para eso:

```consola
$ java -Djarmode=tools -jar agenda.jar extract --destination agenda
$ cd agenda
$ ls
agenda.jar	lib
```

`agenda/agenda.jar` tiene ahora solo tus clases, y `lib/` las dependencias. Luego, la corrida de entrenamiento:

```consola
$ SPRING_PROFILES_ACTIVE=prod java -XX:AOTCacheOutput=agenda.aot -Dspring.context.exit=onRefresh -jar agenda.jar
…
AOTCache creation is complete: agenda.aot 149880832 bytes
```

- **`-XX:AOTCacheOutput=agenda.aot`**: al terminar, escribe la caché en ese archivo.
- **`-Dspring.context.exit=onRefresh`**: Spring arranca todo (base de datos incluida) y, en cuanto está listo, se apaga solo. Así el entrenamiento recorre el arranque completo sin quedarse corriendo.

Y desde entonces, se arranca con la caché:

```consola
$ SPRING_PROFILES_ACTIVE=prod java -XX:AOTCache=agenda.aot -jar agenda.jar
…
Started AgendaApplication in 1.563 seconds (process running for 1.748)
```

De 3.8 a 1.6 segundos. La caché vale para **ese** `.jar` y **esa** versión de Java: cuando instalas una versión nueva de la agenda, la vuelves a generar (es parte de la instalación, como copiar el `.jar`).

## Dejarla corriendo: un servicio de systemd

Si la arrancas en una terminal, se detiene al cerrar la terminal. En un servidor Linux, la aplicación se registra como **servicio** de **systemd**, el programa que arranca y vigila los servicios del sistema. Así arranca sola al encender el servidor y se vuelve a levantar si se cae. Un servicio se describe en un archivo:

```ini title="despliegue/agenda.service" en="agenda@l24"
# Servicio de systemd para la agenda (Linux). Se copia a /etc/systemd/system/agenda.service
[Unit]
Description=Agenda de contactos
# Arranca después de la red y de PostgreSQL
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
# Un usuario sin privilegios, solo para la agenda
User=agenda
WorkingDirectory=/opt/agenda
# Las contraseñas y el perfil, en un archivo que solo puede leer root
EnvironmentFile=/etc/agenda/agenda.env
ExecStart=/usr/bin/java -XX:AOTCache=agenda.aot -jar agenda.jar
# systemd manda SIGTERM al detenerlo: Spring Boot termina las peticiones en curso y se apaga
SuccessExitStatus=143
# Si se cae, se vuelve a levantar a los 5 s
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
```

- **`User=agenda`**: nunca corras una aplicación web como `root`. Si alguien encontrara una falla en ella, tendría el control de todo el servidor; como el usuario `agenda`, solo de lo que ese usuario puede tocar.
- **`EnvironmentFile`**: las variables de entorno, en un archivo que solo `root` puede leer:

```ini title="despliegue/agenda.env.ejemplo" en="agenda@l24"
# Copia este archivo a /etc/agenda/agenda.env, pon las contraseñas reales y: chmod 600 /etc/agenda/agenda.env
SPRING_PROFILES_ACTIVE=prod
SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/agenda
SPRING_DATASOURCE_USERNAME=agenda
AGENDA_BD_CONTRASENA=cambia-esto
AGENDA_ADMIN_CONTRASENA=cambia-esto-tambien
SPRING_MAIL_HOST=smtp.tu-proveedor.com
SPRING_MAIL_PORT=587
SPRING_MAIL_USERNAME=agenda@tu-dominio.com
SPRING_MAIL_PASSWORD=cambia-esto
AGENDA_FOTOS=/var/lib/agenda/fotos
AGENDA_REGISTROS=/var/log/agenda
```

- **`SuccessExitStatus=143`**: Java termina con el código 143 cuando recibe `SIGTERM` (128 + 15). Sin esta línea, systemd creería que cada `stop` fue una falla.

Y se maneja con `systemctl`:

```consola
$ sudo systemctl daemon-reload            # leer el archivo nuevo
$ sudo systemctl enable --now agenda      # arrancarla ahora y en cada encendido
$ sudo systemctl status agenda            # ¿está corriendo?
$ sudo systemctl restart agenda           # tras copiar una versión nueva
$ journalctl -u agenda -f                 # sus registros de consola, en vivo
```

En macOS el equivalente es **launchd** (lo que usa `brew services`), y en Windows, un servicio de Windows; las ideas son las mismas.

## Lista para instalar una versión nueva

Con todo lo anterior, publicar una versión es siempre igual:

1. Sube `version` en `build.gradle.kts` y corre `./gradlew build` (pruebas incluidas).
2. Copia `build/libs/agenda-X.Y.Z.jar` al servidor como `/opt/agenda/agenda.jar` (puedes extraerlo y regenerar la caché AOT).
3. `sudo systemctl restart agenda`: apagado ordenado de la versión vieja, Flyway aplica las migraciones nuevas y arranca la nueva.
4. Revisa `/actuator/health` y `/actuator/info`: `UP`, y con la versión nueva.

> [!nota] ¿Y Docker?
>
> Otra forma muy común de llevar aplicaciones a producción es empaquetarlas en una **imagen de contenedor** (Docker), que incluye la aplicación, Java y todo el sistema que necesita. Spring Boot puede generarla sin escribir un `Dockerfile` (`./gradlew bootBuildImage`). Es un tema completo por sí mismo y lo dejamos para más adelante: lo que aprendiste aquí (el `.jar`, configurar por variables de entorno, el apagado ordenado, la salud de Actuator) es exactamente lo que un contenedor necesita.

> [!resumen] En resumen
>
> `./gradlew bootJar` (o `build`) genera en `build/libs` un `.jar` ejecutable con tus clases, tus recursos, todas las dependencias y el lanzador de Spring Boot; se ejecuta con `java -jar`. La configuración se da desde fuera, y gana sobre la del `.jar`: argumentos `--propiedad=valor`, variables de entorno (`SPRING_DATASOURCE_URL`), y un `config/application.properties` junto a donde arrancas. Un perfil `prod` reúne lo del servidor: `server.request.header.forwarded.strategy` tras un proxy inverso, cookies seguras, `spring.lifecycle.timeout-per-shutdown-phase` para el **apagado ordenado**. La caché AOT (`-XX:AOTCacheOutput` con `-Dspring.context.exit=onRefresh`, y luego `-XX:AOTCache`) acelera el arranque, mejor sobre el `.jar` extraído con `-Djarmode=tools extract`. En Linux, un servicio de **systemd** la arranca sola, con un usuario propio y las contraseñas en un `EnvironmentFile`.

> [!ejercicio] Practica
>
> 1. Genera el `.jar`, cópialo a una carpeta aparte y arráncalo con `--server.port=9090`. Luego quita el argumento y usa `SERVER_PORT=9091`. ¿Qué pasa si pones los dos?
> 2. Crea un `config/application.properties` con `agenda.contactos-por-pagina=3` y comprueba que la lista se pagina de 3 en 3.
> 3. Mide el arranque con y sin la caché AOT en tu computadora.
> 4. Arranca el `.jar` y, desde otra terminal, haz `curl http://localhost:8080/actuator/info`. ¿Qué versión dice? Cambia la versión a `1.0.1`, vuelve a empaquetar y compruébalo.

## Siguiente paso

Terminaste la agenda: tiene todo lo que suele tener una aplicación web de verdad. En el siguiente módulo empiezas un proyecto nuevo, desde cero y más grande: **un control escolar**, donde vas a usar todo lo que viste, junto y sin ayuda paso a paso en lo que ya sabes.

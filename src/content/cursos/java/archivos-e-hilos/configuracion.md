---
titulo: "Configurar un programa sin tocar el código"
resumen: "Separa la configuración del código: archivos `.properties` con `Properties`, valores por defecto, variables de entorno con `System.getenv`, propiedades del sistema con `-D`, y archivos dentro del programa con `getResourceAsStream` (`src/main/resources`)."
minutos: 16
orden: 4
---

Imagina que tu programa guarda los reportes en `/Users/ana/reportes` y se conecta a la base de datos con la contraseña `secreta123`, todo escrito en el código. Funciona en tu computadora… y en ninguna otra. Para cambiar la carpeta o la contraseña habría que editar el código y recompilar. Y la contraseña quedaría en el repositorio a la vista de todos.

La solución es separar la **configuración** (lo que cambia según dónde corre el programa) del **código** (lo que hace). Java ofrece varias fuentes de configuración; los programas reales, incluido Spring Boot, combinan varias.

## Archivos `.properties`

El formato clásico de configuración en Java es el archivo `.properties`: una línea `clave=valor` por dato, con `#` para comentarios.

```properties title="escuela.properties"
# Configuración de la escuela
escuela.nombre=Escuela Primaria Benito Juárez
escuela.ciclo=2026-2027
reportes.carpeta=reportes
calificacion.minima=6
```

Se lee con la clase `Properties` (de `java.util`):

```java title="LeerConfig.java"
void main() throws IOException {
    Files.writeString(Path.of("escuela.properties"), """
            # Configuración de la escuela
            escuela.nombre=Escuela Primaria Benito Juárez
            escuela.ciclo=2026-2027
            reportes.carpeta=reportes
            calificacion.minima=6
            """);

    Properties config = new Properties();
    try (Reader lector = Files.newBufferedReader(Path.of("escuela.properties"))) {
        config.load(lector);
    }

    String nombre = config.getProperty("escuela.nombre");
    String ciclo = config.getProperty("escuela.ciclo");
    double minima = Double.parseDouble(config.getProperty("calificacion.minima"));
    int periodos = Integer.parseInt(config.getProperty("calificacion.periodos", "3"));

    IO.println(nombre + " · ciclo " + ciclo);
    IO.println("Mínima aprobatoria: " + minima);
    IO.println("Periodos: " + periodos);
    IO.println("Sin valor por defecto: " + config.getProperty("no.existe"));
}
```

```salida
Escuela Primaria Benito Juárez · ciclo 2026-2027
Mínima aprobatoria: 6.0
Periodos: 3
Sin valor por defecto: null
```

- `config.load(lector)` lee el archivo. Usa un `Reader` de `Files.newBufferedReader` para que los acentos se lean en UTF-8.
- `getProperty("clave")` devuelve el valor como **texto**, o `null` si no existe. Los números se convierten con `parseDouble`/`parseInt`.
- `getProperty("clave", "valor por defecto")` devuelve el segundo argumento si la clave no está. Así el programa funciona aunque el archivo no traiga todo.

(El texto entre `"""` es un **bloque de texto**: un `String` de varias líneas, sin `\n` ni `+`. Java quita la sangría común a todas las líneas.)

> [!nota] Spring Boot usa este mismo formato
>
> Una aplicación de Spring Boot se configura con `src/main/resources/application.properties`, con líneas como `server.port=8080` o `spring.datasource.url=…`. Lo que aprendes aquí lo vas a usar todos los días.

## Variables de entorno

El sistema operativo le pasa a cada programa unas **variables de entorno**: pares nombre–valor como `HOME` (tu carpeta personal) o `PATH` (dónde buscar comandos). Son la forma estándar de configurar programas en servidores y contenedores de Docker, y el lugar correcto para **secretos** como contraseñas, porque no viven en ningún archivo del proyecto.

```java title="Entorno.java"
void main() {
    String carpeta = System.getenv("ESCUELA_CARPETA");
    if (carpeta == null) {
        carpeta = "datos";
    }
    IO.println("Carpeta de datos: " + carpeta);

    String contrasena = System.getenv().getOrDefault("ESCUELA_BD_CONTRASENA", "");
    IO.println("¿Hay contraseña? " + !contrasena.isEmpty());
}
```

```salida
Carpeta de datos: datos
¿Hay contraseña? false
```

`System.getenv("NOMBRE")` devuelve el valor, o `null` si no existe. `System.getenv()` sin argumentos da un `Map` con todas, y `getOrDefault` pone un valor por defecto.

Para definir una variable solo para un comando, en macOS y Linux se escribe antes de él:

```consola
$ ESCUELA_CARPETA=/srv/escuela ESCUELA_BD_CONTRASENA=secreta java Entorno.java
Carpeta de datos: /srv/escuela
¿Hay contraseña? true
```

En PowerShell de Windows se define primero con `$env:ESCUELA_CARPETA="C:\escuela"` y luego se ejecuta el programa.

> [!aviso] Los secretos nunca van en el código
>
> Contraseñas, claves de APIs y *tokens* **jamás** se escriben en el código ni en un archivo que se sube al repositorio: cualquiera con acceso al repositorio (o a su historial, aunque luego borres la línea) los vería. Van en variables de entorno o en un archivo local que está en `.gitignore`.

## Propiedades del sistema: `-D`

La tercera fuente son las **propiedades del sistema** de Java. Unas las pone Java mismo (`java.version`, `user.home`, `os.name`), y tú puedes agregar otras al ejecutar con `-Dclave=valor`:

```java title="Sistema.java"
void main() {
    String modo = System.getProperty("escuela.modo", "desarrollo");
    IO.println("Modo: " + modo);
    IO.println("Java " + Runtime.version().feature());
    IO.println("¿Hay carpeta personal? " + !System.getProperty("user.home").isEmpty());
}
```

```salida
Modo: desarrollo
Java 27
¿Hay carpeta personal? true
```

```consola
$ java -Descuela.modo=produccion Sistema.java
Modo: produccion
Java 27
¿Hay carpeta personal? true
```

El `-D` va **antes** del nombre del archivo o de la clase; lo que va después son argumentos para tu `main`. Con Gradle, se configura en `build.gradle.kts` (`tasks.named<JavaExec>("run") { systemProperty("escuela.modo", "produccion") }`).

## Archivos dentro del programa: recursos

A veces el archivo de configuración (o una plantilla, o una imagen) es **parte del programa**: debe viajar dentro del JAR. En un proyecto de Gradle, esos archivos van en `src/main/resources`, y Gradle los copia al JAR junto a las clases:

```texto
app/src/main/
├── java/com/tunombre/escuela/App.java
└── resources/
    └── escuela.properties
```

Como dentro de un JAR no hay "carpetas" de verdad, estos archivos no se leen con `Path`, sino como **recursos** del *classpath*:

```java
Properties config = new Properties();
try (InputStream entrada = App.class.getResourceAsStream("/escuela.properties");
     Reader lector = new InputStreamReader(entrada, StandardCharsets.UTF_8)) {
    config.load(lector);
}
```

- `App.class.getResourceAsStream("/escuela.properties")` busca el archivo en el *classpath*. La `/` inicial significa "desde la raíz", es decir, directo en `resources`.
- Devuelve un `InputStream` (bytes), que `InputStreamReader` convierte en texto UTF-8.
- Si el recurso no existe, devuelve `null` (y `InputStreamReader` fallaría con `NullPointerException`): revisa el nombre y la ubicación.

## ¿Qué va dónde?

| Fuente | Para qué | Ejemplo |
| --- | --- | --- |
| `src/main/resources` | Valores por defecto que viajan con el programa | Nombre de la app, mínima aprobatoria |
| Archivo `.properties` externo | Lo que cambia por instalación | Carpeta de reportes de esta escuela |
| Variables de entorno | Secretos y servidores | Contraseña de la base de datos |
| `-D` | Ajustes puntuales al arrancar | Modo de depuración |

Lo habitual es una **cadena**: el valor de la variable de entorno si existe; si no, el del archivo externo; si no, el que viene dentro del programa. Spring Boot hace exactamente eso de forma automática, con un orden de prioridades documentado.

> [!resumen] En resumen
>
> La configuración se separa del código. Los archivos `.properties` (`clave=valor`) se leen con `Properties.load` y `getProperty(clave, porDefecto)`. Las variables de entorno (`System.getenv`) son el lugar de los secretos. Las propiedades del sistema se pasan con `-Dclave=valor` y se leen con `System.getProperty`. Los archivos que viajan dentro del programa van en `src/main/resources` y se leen con `getResourceAsStream`.

> [!ejercicio] Practica
>
> 1. Escribe un `Config` con un método `String valor(String clave, String porDefecto)` que busque primero en las variables de entorno (convirtiendo `reportes.carpeta` en `REPORTES_CARPETA`), luego en `escuela.properties` y por último devuelva el valor por defecto.
> 2. Haz que el programa del grupo lea la calificación mínima aprobatoria de `escuela.properties` en lugar de tenerla fija en `Calificacion`.
> 3. Imprime todas las propiedades del sistema ordenadas por nombre (`System.getProperties()` es un `Properties`; usa `stringPropertyNames()`).
> 4. En tu proyecto de Gradle, crea `src/main/resources/escuela.properties`, léelo con `getResourceAsStream` y comprueba con `jar --list` que quedó dentro del JAR.

---
nombre: "Curso de Java"
lenguaje: "Java"
icono: "☕"
etiqueta: "Curso completo y gratuito"
lema: "De cero a crear aplicaciones web completas y APIs REST con Java 27, Gradle, PostgreSQL y Spring Boot. Paso a paso, sin saltarte nada."
descripcion: "Curso completo y gratuito de Java en español: Java 27 desde cero, compilar a mano y con Gradle, PostgreSQL con JDBC, la web sin frameworks, Spring Boot fullstack con Thymeleaf y APIs REST documentadas con Swagger."
primeraLeccion: "primeros-pasos/que-es-java"
orden: 4
simbolos: ["☕", "☕", "☕", "☕", "🌱", "🌱", "🐘", "void main()", "IO.println()", "class", "record", "interface", "sealed", "var", "new", "static", "final", "switch", "->", "List.of()", "Map", "Optional", "stream()", "@Override", "@Controller", "@GetMapping", "@Entity", "@Service", "javac", "java", ".jar", "Gradle", "Spring", "SQL", "try", "null"]
colores:
  primario: "#e76f00"
  primarioVivo: "#f89820"
  primarioHondo: "#9c4300"
  acento: "#6db33f"
  acentoClaro: "#a6dc86"
  acentoHondo: "#4a8a26"
  sobreAcento: "#0e2a04"
  enlaceClaro: "#b05300"
  enlaceOscuro: "#ffb469"
  acentoTextoClaro: "#3d7a1e"
  acentoTextoOscuro: "#8fd16a"
---

## Para quién es este curso

Para alguien que **nunca ha programado** y quiere llegar a construir aplicaciones web de verdad con Java. Cada lección explica un único tema, con ejemplos que puedes copiar, ejecutar y romper para ver qué pasa. No se da nada por sabido: cuando aparece una palabra nueva, se explica en ese mismo momento.

También sirve si ya programas en otro lenguaje, o si aprendiste Java hace años y quieres ponerte al día: el Java de hoy (registros, `switch` con patrones, `var`, hilos virtuales, programas sin `public static void main`) se parece poco al de hace diez años.

## Qué vas a construir

El curso avanza en línea recta, de lo más simple a lo más completo:

1. **El lenguaje.** Variables, decisiones, bucles, métodos, clases, colecciones y *streams*.
2. **Compilar tú solo.** Primero con `javac`, `java` y `jar` en la terminal, para entender qué pasa por debajo; después con **Gradle**, la herramienta que usan los proyectos reales.
3. **Datos.** Archivos, hilos y **PostgreSQL** desde Java puro con JDBC: un CRUD completo sin ningún framework.
4. **La web sin frameworks.** Consumir servicios web con el cliente HTTP de Java y levantar tu propio servidor, incluso con HTTPS.
5. **Spring Boot fullstack.** Controladores, plantillas, formularios, validación, base de datos, inicio de sesión, PDF, correos y HTTPS, explicando **dónde va cada cosa** del proyecto.
6. **El proyecto: un control escolar.** Alumnos, calificaciones, docentes con sus grupos, boletas en PDF y bitácora de cambios.
7. **APIs REST.** El mismo control escolar como servicio REST, documentado con **Swagger**, protegido con tokens y consumido desde otro programa.

## Qué versiones usamos

- **Java 27.** Todo lo que se enseña funciona también en Java 25, la versión de soporte largo (LTS).
- **Gradle 9** con sus archivos en Kotlin (`build.gradle.kts`). En este curso no se usa Maven.
- **PostgreSQL 18.**
- **Spring Boot 4.2** (con Spring Framework 7).
- **Nada obsoleto ni experimental.** Si una forma de hacer algo está marcada como desaprobada, o todavía es una «vista previa» que puede cambiar, aquí no aparece. Cuando encuentres por internet código que el curso hace de otra manera, casi siempre será por eso.

## Cómo sacarle partido

> [!consejo] Escribe el código, no lo copies
>
> Existe una diferencia enorme entre leer un ejemplo y teclearlo. Al teclearlo cometerás erratas, verás errores y aprenderás a leerlos. Ese es justo el trabajo real de programar.

Ve en orden, haz los ejercicios antes de mirar la solución y no pases a la siguiente lección si la anterior te ha dejado dudas. Puedes usar el buscador de arriba o pulsar la tecla <kbd>/</kbd> en cualquier momento para encontrar un tema concreto, y moverte entre lecciones con las flechas del teclado.

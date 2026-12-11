---
titulo: "Proyectos, bibliotecas y Gradle"
icono: "🐘"
orden: 4
resumen: "Organiza el código en paquetes, empaquétalo en un `.jar`, usa bibliotecas de otros a mano para entender el *classpath* y luego deja que Gradle compile, descargue dependencias, pruebe con JUnit y arme tu programa para repartirlo."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Organizar un proyecto en paquetes y decidir qué es `public` y qué no
> - Compilar y ejecutar un proyecto de varias carpetas tú solo, con `javac` y `java`
> - Empaquetar tu programa en un `.jar` que se ejecuta con `java -jar`
> - Usar bibliotecas de terceros y entender qué es el *classpath* (y por qué falla)
> - Crear un runtime propio con módulos y `jlink`
> - Crear y entender un proyecto de **Gradle**: `build.gradle.kts`, tareas y el *wrapper*
> - Declarar dependencias con un catálogo de versiones
> - Escribir pruebas automáticas con **JUnit**
> - Repartir tu programa: distribución con scripts, *jar* completo y app nativa con `jpackage`

Hasta ahora todos tus archivos vivían en una sola carpeta y los ejecutabas con `java Archivo.java`. Así se aprende, pero así no se trabaja: un proyecto real tiene cientos de clases repartidas en carpetas, usa código de otros (bibliotecas) y tiene pruebas que se corren solas.

Este módulo va en dos partes. Primero lo haces **todo a mano**, con las herramientas del JDK, para que entiendas qué pasa por dentro. Después pasas a **Gradle**, la herramienta que lo automatiza y la que usarás con Spring Boot. Cuando Gradle falle (y alguna vez fallará), sabrás leer el error porque ya hiciste su trabajo tú mismo.

El proyecto de ejemplo es el del módulo anterior: las estadísticas del grupo. Al final del módulo será un proyecto de Gradle con pruebas, una biblioteca externa y un instalador.

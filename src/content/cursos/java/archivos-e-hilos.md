---
titulo: "Archivos, configuración y concurrencia"
icono: "🧵"
orden: 5
resumen: "Lee y escribe archivos con `java.nio.file`, procesa CSV, configura un programa con propiedades y variables de entorno, deja registros con un *logger* y haz varias cosas a la vez con hilos virtuales, *executors* y `CompletableFuture`."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Moverte por el sistema de archivos con `Path` y `Files`: crear, listar, copiar y borrar
> - Leer y escribir archivos de texto, completos o línea por línea, con `try`-con-recursos
> - Importar y exportar datos en CSV, y manejar las líneas con errores
> - Configurar un programa sin tocar el código: archivos `.properties`, variables de entorno y propiedades del sistema
> - Dejar registros (*logs*) con niveles en lugar de `println`
> - Ejecutar muchas tareas a la vez con **hilos virtuales**
> - Evitar los errores clásicos de la concurrencia con tipos atómicos, `synchronized` y colecciones concurrentes
> - Combinar resultados de tareas en paralelo con `CompletableFuture`

Hasta ahora, tus programas olvidaban todo al terminar y hacían una sola cosa a la vez. Un programa real guarda datos, lee su configuración de algún lado, deja registro de lo que hizo y atiende a muchas personas al mismo tiempo. Un servidor web como el que harás con Spring es exactamente eso.

Los ejemplos vuelven a ser archivos compactos (`void main()`), que puedes ejecutar con `java Archivo.java`. Los archivos que crean quedan en la carpeta desde donde los ejecutas. `java.nio.file` y `java.util.concurrent` forman parte de `java.base`, así que en los archivos compactos no necesitan `import`.

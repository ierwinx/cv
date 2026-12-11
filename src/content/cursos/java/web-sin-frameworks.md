---
titulo: "La web con Java puro"
icono: "🌐"
orden: 7
resumen: "Entiende cómo funciona HTTP, consume servicios web con el `HttpClient` de Java, lee y escribe JSON con Jackson, levanta tu propio servidor con páginas, formularios y una API JSON sobre PostgreSQL, y protégelo con HTTPS. Sin ningún framework."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Cómo viaja una petición HTTP: métodos, rutas, encabezados, cuerpo y códigos de estado
> - Probar cualquier servidor desde la terminal con `curl`
> - Consumir servicios web con `HttpClient`: GET, POST, PUT y DELETE, errores, tiempos de espera y peticiones en paralelo
> - Convertir JSON en objetos de Java y al revés con Jackson
> - Levantar tu propio servidor con `HttpServer` y atender cada ruta
> - Recibir los datos de un formulario HTML y protegerte de la inyección de HTML
> - Escribir una API JSON con los códigos de estado correctos, sobre la base de datos del módulo anterior
> - Servir tu aplicación por HTTPS con un certificado, y qué cambia en producción
> - Si hoy se usa Java "solo" para la web, y qué opciones hay

Casi todo lo que hace una aplicación hoy pasa por la web: un navegador que pide una página, una app de celular que pide datos a un servidor, un programa que consulta el tipo de cambio en el servicio de un banco. Todo eso habla el mismo idioma: **HTTP**.

En este módulo aprenderás ese idioma desde abajo, con lo que trae el JDK: el cliente HTTP de `java.net.http` y el servidor de `com.sun.net.httpserver`. Solo agregarás una biblioteca, **Jackson**, para el JSON. Es justo lo que Spring hace por ti en los siguientes módulos; cuando lo uses, sabrás qué pasa debajo de cada anotación.

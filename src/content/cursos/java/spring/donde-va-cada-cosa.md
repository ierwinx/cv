---
titulo: "Dónde va cada cosa"
resumen: "El mapa del proyecto: qué capa hace qué (controlador, servicio, repositorio, modelo), en qué paquete y carpeta vive cada archivo, y el recorrido de una petición de principio a fin. Tu primer `@Controller` con una plantilla Thymeleaf y un archivo CSS."
minutos: 15
orden: 3
---

Antes de escribir código conviene tener el mapa. En una aplicación de Spring, cada tipo de clase tiene **un trabajo** y **un lugar**. Si respetas el mapa, siempre sabrás dónde buscar algo, y cualquier persona que conozca Spring entenderá tu proyecto en minutos.

## Las capas

```texto
 navegador
    │  GET /contactos
    ▼
┌─────────────────┐
│  Controlador    │  recibe la petición, valida la entrada, elige qué mostrar
└───────┬─────────┘
        │ llama a
┌───────▼─────────┐
│  Servicio       │  las reglas del negocio y las transacciones
└───────┬─────────┘
        │ llama a
┌───────▼─────────┐
│  Repositorio    │  guarda y consulta datos (SQL, lo genera Spring Data)
└───────┬─────────┘
        ▼
   PostgreSQL
```

- El **controlador** es la puerta de entrada: sabe de HTTP (rutas, parámetros, formularios, vistas), pero **no** de SQL ni de reglas del negocio.
- El **servicio** sabe de las reglas: "no se puede borrar un grupo con contactos", "al registrar, enviar un correo". No sabe de HTTP: el mismo servicio sirve a una página web, a una API o a una tarea programada.
- El **repositorio** sabe guardar y buscar. Es la capa que hiciste a mano con JDBC en el CRUD; con Spring Data, casi no tendrás que escribirla.

Cada capa solo habla con la de abajo. Es la misma separación de responsabilidades del CRUD de alumnos, con un nivel más.

## El mapa de carpetas

Así quedará la agenda al final del módulo. Cada lección agrega piezas a este mapa:

```texto
src/main/java/com/tunombre/agenda/
├── AgendaApplication.java   ← arranca todo
├── controlador/             ← @Controller y @RestController: reciben peticiones
├── servicio/                ← @Service: reglas del negocio, @Transactional
├── repositorio/             ← interfaces de Spring Data: acceso a la base
├── modelo/                  ← @Entity: las tablas como clases
├── formulario/              ← records con lo que llega de los formularios y sus validaciones
├── config/                  ← @Configuration: seguridad y beans propios
└── …                        ← otros paquetes por tema (pdf, correo…) cuando hagan falta

src/main/resources/
├── application.properties   ← configuración
├── db/migration/            ← scripts SQL de Flyway: V1__…sql, V2__…sql
├── templates/               ← HTML de Thymeleaf
│   ├── inicio.html
│   ├── contactos/           ← una carpeta por sección
│   └── error/               ← páginas de error (404.html, 500.html)
└── static/                  ← se sirve tal cual: css/, js/, img/

src/test/java/com/tunombre/agenda/   ← pruebas, con los mismos paquetes
```

Esta forma, **por capas**, es la más común y la más fácil de seguir al empezar. En proyectos grandes también se organiza **por funcionalidad** (un paquete `contactos` con su controlador, servicio y repositorio juntos; otro `grupos`…). Las dos funcionan; lo importante es elegir una y ser constante.

## Tu primer controlador

```java title="src/main/java/com/tunombre/agenda/controlador/InicioControlador.java" en="agenda@l03"
package com.tunombre.agenda.controlador;

import java.time.LocalDate;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

@Controller
public class InicioControlador {

    @GetMapping("/")
    public String inicio(Model modelo) {
        modelo.addAttribute("titulo", "Mi agenda");
        modelo.addAttribute("hoy", LocalDate.now());
        return "inicio";
    }
}
```

- **`@Controller`** marca la clase como controlador. Al arrancar, Spring la encuentra (está dentro del paquete principal), crea **un** objeto de ella y lo guarda como bean.
- **`@GetMapping("/")`**: este método atiende los `GET` a la ruta `/`. Es tu `createContext` más el `if` del método, en una línea.
- **`Model modelo`**: Spring te pasa un "modelo", un mapa donde pones los datos que la vista va a mostrar.
- **`return "inicio"`**: el método no devuelve HTML; devuelve el **nombre de la vista**. Thymeleaf lo convierte en el archivo `templates/inicio.html`.

## Tu primera plantilla

```html title="src/main/resources/templates/inicio.html" en="agenda@l03"
<!DOCTYPE html>
<html lang="es" xmlns:th="http://www.thymeleaf.org">
<head>
    <meta charset="utf-8">
    <title th:text="${titulo}">Agenda</title>
    <link rel="stylesheet" th:href="@{/css/estilos.css}">
</head>
<body>
    <h1 th:text="${titulo}">Agenda</h1>
    <p>Hoy es <strong th:text="${hoy}">2026-01-01</strong>.</p>
</body>
</html>
```

Es HTML normal, con atributos `th:` que Thymeleaf procesa en el servidor:

- `xmlns:th="http://www.thymeleaf.org"` declara el prefijo `th` (para que el editor no lo marque como error).
- **`th:text="${titulo}"`** reemplaza el contenido de la etiqueta por el valor de `titulo` del modelo, **escapado** (adiós a tu método `html(…)`: Thymeleaf escapa solo).
- **`th:href="@{/css/estilos.css}"`** arma un enlace dentro de la aplicación. Con `@{…}` las rutas siempre quedan bien, aunque la aplicación se publique en una subcarpeta.
- El texto que queda dentro de las etiquetas ("Agenda", "2026-01-01") es de muestra: se ve si abres el archivo directo en el navegador, y Thymeleaf lo reemplaza al procesarlo. Así un diseñador puede trabajar el HTML sin arrancar la aplicación.

Y el CSS, en `static`, que se sirve tal cual:

```css title="src/main/resources/static/css/estilos.css" en="agenda@l03"
body {
    font-family: system-ui, sans-serif;
    max-width: 52rem;
    margin: 2rem auto;
    padding: 0 1rem;
    color: #1f2933;
}

h1 {
    color: #2f6f3e;
}
```

Arranca la aplicación (`./gradlew bootRun`) y abre `http://localhost:8080/`. Con `curl`:

```consola
$ curl http://localhost:8080/
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="utf-8">
    <title>Mi agenda</title>
    <link rel="stylesheet" href="/css/estilos.css">
</head>
<body>
    <h1>Mi agenda</h1>
    <p>Hoy es <strong>2026-12-10</strong>.</p>
</body>
</html>
$ curl -i http://localhost:8080/css/estilos.css
HTTP/1.1 200
Last-Modified: Thu, 10 Dec 2026 18:23:57 GMT
Accept-Ranges: bytes
Content-Type: text/css
Content-Length: 163
Date: Thu, 10 Dec 2026 18:24:37 GMT

body {
    font-family: system-ui, sans-serif;
    max-width: 52rem;
    margin: 2rem auto;
    padding: 0 1rem;
    color: #1f2933;
}

h1 {
    color: #2f6f3e;
}
```

Los atributos `th:` desaparecieron: el navegador recibe HTML puro. Y el CSS se sirvió solo, con su `Content-Type`, sin escribir ningún controlador. (Tomcat no manda el texto "OK" después del 200; solo el número, que es lo que importa.)

## El recorrido completo

Cuando el navegador pide `GET /`:

1. **Tomcat** recibe la conexión y la pasa al **`DispatcherServlet`**, el "repartidor" de Spring MVC (es el que aparece en el registro: `Initializing Servlet 'dispatcherServlet'`).
2. El `DispatcherServlet` busca qué método tiene `@GetMapping("/")`: `InicioControlador.inicio`.
3. Crea un `Model` vacío, llama al método y recibe `"inicio"`.
4. Le pide a **Thymeleaf** la vista `templates/inicio.html`, que la procesa con los datos del modelo.
5. El HTML resultante se manda como respuesta, con `Content-Type: text/html;charset=UTF-8`.

Si la ruta no la atiende ningún controlador, Spring busca un archivo en `static/`; si tampoco existe, responde 404.

> [!consejo] Reinicia después de cada cambio
>
> Spring lee tus clases y plantillas al arrancar. Después de cambiar algo, detén la aplicación (<kbd>Ctrl</kbd>+<kbd>C</kbd>) y vuelve a correr `./gradlew bootRun`. (Existe `spring-boot-devtools`, que reinicia solo al recompilar; es cómodo con IntelliJ, pero por ahora reiniciar a mano te deja ver mejor qué pasa.)

> [!resumen] En resumen
>
> Controlador (HTTP), servicio (reglas) y repositorio (datos): cada uno en su paquete dentro del principal. Las plantillas van en `resources/templates`, los archivos fijos en `resources/static` y las migraciones en `resources/db/migration`. Un `@Controller` con `@GetMapping` llena el `Model` y devuelve el nombre de una vista; Thymeleaf la procesa con `th:text` (escapando) y `@{…}` para los enlaces.

> [!ejercicio] Practica
>
> 1. Agrega al modelo de `inicio` la hora actual y muéstrala.
> 2. Crea un `AcercaDeControlador` con `@GetMapping("/acerca")` y su plantilla `acerca.html`, y enlázalo desde `inicio.html` con `th:href="@{/acerca}"`.
> 3. Cambia el `return "inicio"` por `return "inicioo"` y pide la página. ¿Qué error aparece en la terminal?
> 4. Mueve `InicioControlador` al paquete `com.tunombre.controlador` (fuera del principal) y arranca. ¿Responde `/`?

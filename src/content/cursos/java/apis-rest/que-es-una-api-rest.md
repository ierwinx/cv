---
titulo: "Qué es una API REST"
resumen: "Antes del código, el diseño: recursos con URL, métodos de HTTP como verbos (seguros e idempotentes), códigos de estado con significado, JSON sin estado entre peticiones, y la API completa del control escolar que construirás en este módulo."
minutos: 15
orden: 1
---

Una **API** (*Application Programming Interface*) es la forma en que un programa le ofrece sus servicios a otros. Una **API web** lo hace por HTTP: el otro programa manda una petición a una URL y recibe datos, casi siempre en JSON.

Hay varias formas de diseñar una API web. La más usada es **REST** (*Representational State Transfer*), y no es una biblioteca ni un formato: es un **estilo**, un conjunto de reglas para que cualquier persona que conozca HTTP entienda tu API sin leer un manual de cien páginas.

## Recursos con URL

En REST, todo gira alrededor de los **recursos**: las cosas de las que trata el sistema. En el control escolar, los alumnos y sus calificaciones. Cada recurso tiene una URL:

| URL | Qué es |
| --- | --- |
| `/api/alumnos` | La **colección** de alumnos |
| `/api/alumnos/7` | **Un** alumno: el que tiene el id 7 |
| `/api/alumnos/7/calificaciones` | Las calificaciones **de ese alumno** |
| `/api/alumnos/7/calificaciones/HISTORIA/1` | Su calificación de Historia en el primer periodo |

Las URL tienen **sustantivos en plural**, no verbos. No hay `/api/darDeAltaAlumno` ni `/api/borrarAlumno?id=7`: lo que se hace con el recurso lo dice el método.

## Los métodos son los verbos

| Método | Qué hace | ¿Seguro? | ¿Idempotente? |
| --- | --- | --- | --- |
| `GET` | Leer | Sí | Sí |
| `POST` | Crear algo nuevo dentro de una colección | No | No |
| `PUT` | Reemplazar un recurso completo (o crearlo en esa URL) | No | Sí |
| `PATCH` | Cambiar solo algunos campos | No | No necesariamente |
| `DELETE` | Borrar | No | Sí |

- **Seguro** quiere decir que no cambia nada. Un navegador, un buscador o un programa pueden repetir un `GET` sin miedo.
- **Idempotente** quiere decir que hacerlo una vez o diez da el mismo resultado. Si un `PUT` falla por la red y el cliente no sabe si llegó, lo puede repetir: la calificación queda igual. Un `POST` repetido, en cambio, crearía dos alumnos.

Por eso, en este módulo, las calificaciones se ponen con `PUT /api/alumnos/7/calificaciones/HISTORIA/1`: el cliente sabe exactamente dónde va cada calificación, y repetir la petición no la duplica.

## Los códigos de estado tienen significado

El código de la respuesta es lo primero que lee el cliente, y debe bastar para saber qué pasó:

| Código | Cuándo |
| --- | --- |
| `200 OK` | Todo bien, y aquí está el resultado |
| `201 Created` | Se creó; el encabezado `Location` dice dónde quedó |
| `204 No Content` | Todo bien, y no hay nada que devolver (al borrar) |
| `400 Bad Request` | Los datos que mandaste están mal (y el cuerpo dice cuáles) |
| `401 Unauthorized` | No dijiste quién eres, o tu token no sirve |
| `403 Forbidden` | Sé quién eres, y no tienes permiso |
| `404 Not Found` | Eso no existe |
| `409 Conflict` | Choca con lo que ya hay (una matrícula repetida) |
| `500 Internal Server Error` | Falló el servidor: no es culpa del cliente |

Un error que se nota mucho en APIs mal hechas: responder `200` con `{"ok": false, "error": "…"}`. Así, cada cliente tiene que leer el cuerpo para saber si falló, y las herramientas (registros, métricas, proxies) cuentan los errores como éxitos.

## Sin estado entre peticiones

En el control escolar, el servidor **recordaba** quién había entrado: una sesión, con una cookie. En REST, cada petición trae **todo** lo necesario para atenderla, incluido quién la hace. El servidor no guarda nada entre una y otra.

Eso permite que cualquier copia del servidor atienda cualquier petición (puedes tener cinco detrás de un balanceador) y que los clientes no sean navegadores. Quién eres viaja en cada petición como un **token**, en el encabezado `Authorization`. Lo harás en la lección 8.

## La API que vas a construir

| Petición | Quién | Qué hace |
| --- | --- | --- |
| `POST /api/token` | Cualquiera | Cambia correo y contraseña por un token |
| `GET /api/alumnos?texto=&grado=&grupo=&pagina=&tamano=&orden=` | Todos | Busca alumnos, de página en página (un docente, solo los de sus grupos) |
| `GET /api/alumnos/{id}` | Quien vea al alumno | Un alumno |
| `POST /api/alumnos` | Dirección | Da de alta; `201` con `Location` |
| `PUT /api/alumnos/{id}` | Dirección | Cambia sus datos |
| `DELETE /api/alumnos/{id}` | Dirección | Lo da de baja; `204` |
| `GET /api/alumnos/{id}/calificaciones` | Quien vea al alumno | Todas sus calificaciones |
| `PUT /api/alumnos/{id}/calificaciones/{materia}/{periodo}` | Quien vea al alumno | Pone o cambia una; `201` si era nueva, `200` si cambió |
| `DELETE /api/alumnos/{id}/calificaciones/{materia}/{periodo}` | Quien vea al alumno | La quita; `204` |

Y además, sin escribir una línea extra por cada ruta: la documentación en `/v3/api-docs` y una página para probarla en `/swagger-ui.html`.

Los errores tendrán siempre la misma forma, un estándar llamado **Problem Details**:

```json
{
  "title": "Datos inválidos",
  "status": 400,
  "detail": "Revisa los campos de \"errores\"",
  "errores": {"grado": "debe ser menor que o igual a 6"}
}
```

## Las herramientas

- **`curl`**, que ya conoces, para mandar peticiones desde la terminal.
- **`jq`**, para leer el JSON de las respuestas: `jq .` lo acomoda con sangría y colores, y `jq .content[0].nombre` saca un solo dato. Instálalo con `brew install jq` en macOS, `sudo apt install jq` en Ubuntu o `winget install jqlang.jq` en Windows.
- **Swagger UI**, en el navegador, a partir de la lección 7.

> [!resumen] En resumen
>
> REST es un estilo para diseñar APIs web: **recursos** con URL de sustantivos en plural (colecciones y elementos, y recursos dentro de otros), **métodos** de HTTP como verbos (`GET` seguro; `PUT` y `DELETE` idempotentes; `POST` no), **códigos de estado** que dicen qué pasó, JSON, y **sin estado**: cada petición trae quién la hace, en un token. Los errores siguen el formato Problem Details.

> [!ejercicio] Practica
>
> 1. Diseña las rutas de una API para los **docentes** y sus grupos: listar, ver uno, dar de alta, asignarle un grupo y quitárselo. ¿Qué método y qué código de respuesta lleva cada una?
> 2. ¿Por qué `POST /api/alumnos/7/calificaciones` con `{"materia": "HISTORIA", "periodo": 1, "calificacion": 9}` sería peor que el `PUT` de la tabla? Piensa en qué pasa si el cliente la manda dos veces.
> 3. Busca una API pública que uses (la de GitHub, por ejemplo: `curl -s https://api.github.com/repos/spring-projects/spring-boot | jq .stargazers_count`) y fíjate en sus URL, sus códigos y la forma de sus errores (`curl -si https://api.github.com/repos/no/existe`).

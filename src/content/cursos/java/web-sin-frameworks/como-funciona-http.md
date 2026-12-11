---
titulo: "Cómo funciona HTTP"
resumen: "Una petición y una respuesta: la URL y sus partes, los métodos (`GET`, `POST`, `PUT`, `DELETE`), los encabezados, el cuerpo y los códigos de estado. Levanta un servidor de archivos con `jwebserver` y míralo todo con `curl`."
minutos: 18
orden: 1
---

**HTTP** (*HyperText Transfer Protocol*) es el idioma en el que se hablan un **cliente** (el navegador, una app, tu programa) y un **servidor** (el programa que tiene las páginas o los datos). La conversación siempre es igual: el cliente manda una **petición** (*request*) y el servidor contesta con una **respuesta** (*response*). Una petición, una respuesta. Nada más.

## Las partes de una URL

Cada petición va dirigida a una **URL**:

```texto
https://escuela.ejemplo.com:8443/alumnos/A-001?periodo=2&orden=nombre#calificaciones
└─┬──┘   └───────┬─────────┘ └┬─┘└─────┬─────┘ └──────────┬─────────┘ └─────┬──────┘
esquema       servidor      puerto    ruta              consulta         fragmento
```

- **Esquema**: `http` o `https` (la versión cifrada, que verás al final del módulo).
- **Servidor** (*host*): el nombre de la máquina. `localhost` es tu propia computadora.
- **Puerto**: el número de la "puerta" donde escucha el servidor. Si no se escribe, es 80 para `http` y 443 para `https`. En desarrollo se usan otros, como 8000 u 8080.
- **Ruta** (*path*): qué recurso quieres, como una ruta de archivos.
- **Consulta** (*query string*): parámetros extra, en pares `nombre=valor` separados por `&`, después de `?`.
- **Fragmento**: la parte tras `#`. Solo la usa el navegador (para saltar a una sección); **nunca** se manda al servidor.

En una URL no pueden ir espacios ni ciertos caracteres, así que se **codifican** con `%` y su código: un espacio es `%20` (o `+` en la consulta) y la `í` es `%C3%AD`. Por eso a veces ves URLs como `?nombre=Mar%C3%ADa%20Jos%C3%A9`.

## Tu primer servidor, sin escribir código

El JDK trae un servidor de archivos listo para usar: **`jwebserver`**. Crea una carpeta `sitio` con un archivo `index.html`:

```html title="sitio/index.html"
<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>Escuela</title></head>
<body><h1>Escuela Benito Juárez</h1><p>Bienvenido</p></body>
</html>
```

Y, dentro de esa carpeta, arráncalo:

```consola
$ cd sitio
$ jwebserver
Binding to loopback by default. For all interfaces use "-b 0.0.0.0" or "-b ::".
Serving /Users/tu/sitio and subdirectories on 127.0.0.1 port 8000
URL http://127.0.0.1:8000/
```

Abre `http://localhost:8000/` en el navegador y verás la página. El servidor se queda corriendo hasta que lo detengas con <kbd>Ctrl</kbd>+<kbd>C</kbd>. (Si la terminal dice que no encuentra `jwebserver`, revisa que la carpeta `bin` del JDK esté en tu `PATH`, como en la lección de instalación.)

> [!nota] "Binding to loopback"
>
> Por seguridad, `jwebserver` solo acepta conexiones de tu propia computadora (*loopback*, `127.0.0.1`). Con `-b 0.0.0.0` aceptaría las de otras máquinas de tu red. Con `-p 9000` usa otro puerto.

## `curl`: un cliente HTTP en la terminal

El navegador oculta la conversación. Para verla, usa **`curl`**, que viene con macOS, Linux y Windows 10 en adelante. Abre **otra** terminal (la primera está ocupada con el servidor) y pide la página:

```consola
$ curl http://localhost:8000/
<!DOCTYPE html>
<html lang="es">
<head><meta charset="utf-8"><title>Escuela</title></head>
<body><h1>Escuela Benito Juárez</h1><p>Bienvenido</p></body>
</html>
```

`curl` muestra el **cuerpo** de la respuesta. Con `-v` (*verbose*) muestra la conversación entera: las líneas con `>` son lo que **mandó** `curl` y las que tienen `<`, lo que **contestó** el servidor:

```consola
$ curl -v http://localhost:8000/
* Connected to localhost (127.0.0.1) port 8000
> GET / HTTP/1.1
> Host: localhost:8000
> User-Agent: curl/8.7.1
> Accept: */*
>
< HTTP/1.1 200 OK
< Date: Thu, 10 Dec 2026 18:10:58 GMT
< Last-modified: Thu, 10 Dec 2026 18:05:29 GMT
< Content-type: text/html
< Content-length: 161
<
<!DOCTYPE html>
…
```

Así se ve HTTP por dentro: **texto**. Lo vas a leer línea por línea.

## La petición

```texto
GET / HTTP/1.1                 ← método, ruta y versión
Host: localhost:8000           ← encabezados: "Nombre: valor"
User-Agent: curl/8.7.1
Accept: */*
                               ← una línea vacía
(cuerpo, si lo hay)
```

El **método** dice qué quieres hacer con el recurso de la ruta:

| Método | Para qué | ¿Lleva cuerpo? |
| --- | --- | --- |
| `GET` | Pedir algo (una página, una lista de alumnos) | No |
| `POST` | Enviar datos para crear algo o ejecutar una acción | Sí |
| `PUT` | Reemplazar o cambiar algo que ya existe | Sí |
| `PATCH` | Cambiar solo una parte de algo | Sí |
| `DELETE` | Borrar algo | No |
| `HEAD` | Como `GET`, pero solo los encabezados | No |

`GET` debe ser **seguro**: pedir algo no debe cambiar nada en el servidor. Un buscador o el navegador pueden repetir un `GET` las veces que quieran; si tu `GET /alumnos/A-001/borrar` borra, un día alguien lo borrará sin querer. Lo que cambia datos va con `POST`, `PUT`, `PATCH` o `DELETE`.

Los **encabezados** (*headers*) son datos sobre la petición. Algunos muy usados:

- `Host`: a qué servidor va (un mismo servidor puede atender varios dominios).
- `Accept`: qué tipo de respuesta prefiere el cliente (`text/html`, `application/json`…).
- `Content-Type`: de qué tipo es el **cuerpo** que manda el cliente (en un `POST`, por ejemplo).
- `Authorization`: credenciales, como un usuario o un *token*.
- `Cookie`: datos que el servidor le pidió guardar al navegador (como la sesión iniciada).

## La respuesta

```texto
HTTP/1.1 200 OK                ← versión, código de estado y su texto
Content-type: text/html        ← encabezados
Content-length: 161
                               ← una línea vacía
<!DOCTYPE html>…               ← el cuerpo
```

El **código de estado** dice en un número cómo salió todo. El primer dígito da la familia:

| Código | Familia | Los más comunes |
| --- | --- | --- |
| 2xx | Éxito | `200 OK`, `201 Created` (se creó algo), `204 No Content` (bien, y no hay nada que mostrar) |
| 3xx | Redirección: búscalo en otro lado | `301 Moved Permanently`, `303 See Other`, `304 Not Modified` |
| 4xx | Error **del cliente**: pidió algo mal | `400 Bad Request`, `401 Unauthorized` (no te identificaste), `403 Forbidden` (no tienes permiso), `404 Not Found`, `405 Method Not Allowed`, `409 Conflict` |
| 5xx | Error **del servidor**: falló al atenderte | `500 Internal Server Error`, `503 Service Unavailable` |

Pruébalos con `-i`, que muestra los encabezados de la respuesta además del cuerpo. Una página que no existe:

```consola
$ curl -i http://localhost:8000/no-existe.html
HTTP/1.1 404 Not Found
Date: Thu, 10 Dec 2026 18:05:31 GMT
Content-type: text/html; charset=UTF-8
Content-length: 137

<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8"/>
</head>
<body>
<h1>File not found</h1>
<p>&#x2F;no-existe.html</p>
</body>
</html>
```

Y un método que este servidor no acepta (`-X` elige el método):

```consola
$ curl -i -X POST http://localhost:8000/
HTTP/1.1 405 Method Not Allowed
Date: Thu, 10 Dec 2026 18:05:31 GMT
Allow: HEAD, GET
Content-length: 0
```

`jwebserver` solo sirve archivos, así que solo acepta `GET` y `HEAD`, y lo dice en el encabezado `Allow`. Mientras tanto, en la terminal del servidor aparece una línea por cada petición recibida, con su código:

```consola
127.0.0.1 - - [10/dic/2026:12:05:31 -0600] "GET / HTTP/1.1" 200 -
127.0.0.1 - - [10/dic/2026:12:05:31 -0600] "GET /no-existe.html HTTP/1.1" 404 -
127.0.0.1 - - [10/dic/2026:12:05:31 -0600] "POST / HTTP/1.1" 405 -
```

## El tipo de contenido

`Content-Type` dice qué hay en el cuerpo, con un **tipo MIME**:

- `text/html`: una página web.
- `text/plain`: texto simple.
- `application/json`: datos en JSON (lo que intercambian las APIs).
- `application/x-www-form-urlencoded`: los datos de un formulario HTML (`nombre=Ana&grado=3`).
- `image/png`, `application/pdf`…

Añadir `; charset=utf-8` indica cómo están codificadas las letras. Sin él, un acento puede llegar como `Ã³`.

## HTTP no tiene memoria

Cada petición es **independiente**: el servidor no recuerda la anterior. Entonces, ¿cómo sabe una tienda en línea que ya iniciaste sesión? Con una **cookie**: al entrar, el servidor responde con `Set-Cookie: sesion=abc123`, el navegador la guarda y la manda en cada petición siguiente (`Cookie: sesion=abc123`). Spring lo hará por ti en el módulo de seguridad; ahora sabes cómo funciona.

> [!consejo] Las herramientas del navegador
>
> En cualquier navegador, <kbd>F12</kbd> (o clic derecho → *Inspeccionar*) abre las herramientas de desarrollo. En la pestaña **Red** (*Network*) ves cada petición que hace una página, con su método, su código, sus encabezados y su cuerpo. Es el `curl -v` del navegador.

> [!resumen] En resumen
>
> HTTP es una conversación de petición y respuesta, en texto. La petición lleva método (`GET`, `POST`, `PUT`, `PATCH`, `DELETE`), ruta, encabezados y, a veces, un cuerpo. La respuesta lleva un código de estado (2xx éxito, 3xx redirección, 4xx error del cliente, 5xx error del servidor), encabezados y cuerpo. `Content-Type` dice qué hay en el cuerpo. `jwebserver` sirve una carpeta y `curl` (con `-i`, `-v` y `-X`) te deja ver y probar todo desde la terminal.

> [!ejercicio] Practica
>
> 1. Agrega a la carpeta `sitio` un archivo `alumnos.txt` y una imagen. Pídelos con `curl -i`. ¿Qué `Content-type` pone `jwebserver` a cada uno?
> 2. Usa `curl -I` (con `i` mayúscula). ¿Qué método manda? ¿Qué diferencia hay con `-i`?
> 3. Arranca `jwebserver -p 9000` y pide `http://localhost:8000/`. ¿Qué error da `curl` cuando no hay nadie escuchando en el puerto?
> 4. Abre `http://localhost:8000/` en el navegador con la pestaña **Red** abierta y busca los encabezados que manda el navegador. ¿Cuáles no mandaba `curl`?

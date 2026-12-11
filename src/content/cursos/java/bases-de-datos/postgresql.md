---
titulo: "Bases de datos relacionales y PostgreSQL"
resumen: "Qué es una base de datos relacional (tablas, filas, columnas, llaves), por qué PostgreSQL, cómo instalarlo, crear un usuario y una base para el curso, y moverte en la consola `psql`."
minutos: 16
orden: 1
---

Una **base de datos** es un programa especializado en guardar datos y encontrarlos rápido, de forma segura, aunque muchas personas los usen al mismo tiempo. Tu aplicación no escribe archivos: le **pide** a la base de datos que guarde o busque cosas, y ella se encarga del resto.

## Tablas, filas y columnas

Las bases de datos **relacionales** guardan los datos en **tablas**, parecidas a hojas de cálculo:

| id | matricula | nombre | apellidos | grado | grupo |
| --- | --- | --- | --- | --- | --- |
| 1 | A-001 | Ana | Pérez López | 3 | B |
| 2 | A-002 | Luis | Gómez Ruiz | 3 | B |

- Cada **columna** tiene un nombre y un **tipo** fijo: `grado` es un número, `nombre` es texto. La base de datos rechaza un texto en una columna numérica.
- Cada **fila** es un registro: un alumno.
- La **llave primaria** (*primary key*), aquí `id`, identifica cada fila de forma única. No se repite nunca.

Lo de "relacionales" viene de que las tablas se **relacionan**: la tabla de calificaciones no repite el nombre del alumno, sino que guarda su `id`. Esa columna que apunta a otra tabla es una **llave foránea** (*foreign key*), y la base de datos garantiza que siempre apunte a un alumno que existe.

| id | alumno_id | materia | periodo | calificacion |
| --- | --- | --- | --- | --- |
| 1 | 1 | Matemáticas | 1 | 9.5 |
| 2 | 1 | Español | 1 | 9.0 |
| 4 | 2 | Matemáticas | 1 | 6.0 |

Para hablar con la base de datos se usa **SQL** (*Structured Query Language*), un lenguaje para crear tablas y para consultar y modificar datos. Es el mismo, con pequeñas diferencias, en PostgreSQL, MySQL, SQL Server, Oracle o SQLite.

## ¿Por qué PostgreSQL?

**PostgreSQL** (o "Postgres") es una base de datos relacional gratuita, de código abierto, muy completa y muy confiable. Es de las más usadas del mundo, funciona igual en macOS, Windows y Linux, y todos los servicios en la nube la ofrecen. Es la que usarás en todo el curso, también con Spring.

## Instalarlo

- **macOS**, con Homebrew:

  ```consola
  $ brew install postgresql@18
  $ brew services start postgresql@18
  ```

  El segundo comando lo deja corriendo en segundo plano, también después de reiniciar. Homebrew crea un superusuario con tu mismo nombre de usuario del sistema, sin contraseña.

- **Windows**: descarga el instalador de `postgresql.org/download/windows`. Durante la instalación te pide una contraseña para el superusuario `postgres`: anótala. Incluye `psql` y pgAdmin.
- **Linux** (Ubuntu/Debian): `sudo apt install postgresql`. El superusuario es `postgres`; entras con `sudo -u postgres psql`.

Comprueba que tienes la consola `psql`:

```consola
$ psql --version
psql (PostgreSQL) 18.7 (Homebrew)
```

## Un usuario y una base para el curso

No es buena idea que tus programas usen el superusuario: puede hacerlo todo, incluso borrar otras bases. Crea un usuario (en PostgreSQL se llaman **roles**) solo para el curso, y una base que le pertenezca. Entra como superusuario a la base `postgres`, que siempre existe:

```consola
$ psql postgres
```

(En Windows o Linux: `psql -U postgres`, con la contraseña que elegiste al instalar.) Dentro de `psql`, escribe:

```consola
postgres=# CREATE ROLE curso LOGIN PASSWORD 'curso';
CREATE ROLE
postgres=# CREATE DATABASE curso_java OWNER curso;
CREATE DATABASE
postgres=# \q
```

- `CREATE ROLE curso LOGIN PASSWORD 'curso'` crea el usuario `curso` con contraseña `curso` y permiso para conectarse (`LOGIN`).
- `CREATE DATABASE curso_java OWNER curso` crea la base `curso_java`, cuyo dueño es `curso`: dentro de ella puede crear tablas y hacer lo que quiera.
- `\q` sale de `psql`.

Las sentencias de SQL terminan con **punto y coma**. Si lo olvidas, `psql` cambia el indicador a `postgres-#` y espera a que termines la sentencia: escribe `;` y Enter.

> [!aviso] Contraseñas de práctica
>
> `curso`/`curso` es una contraseña de juguete para tu computadora, donde PostgreSQL solo acepta conexiones locales. En un servidor real, cada aplicación tiene su usuario con una contraseña larga y aleatoria, guardada fuera del código.

## Conectarte como `curso`

```consola
$ psql -h localhost -U curso -d curso_java
psql (18.7 (Homebrew))
Digite «help» para obtener ayuda.

curso_java=>
```

- `-h localhost`: el servidor (*host*), en tu propia computadora.
- `-U curso`: el usuario.
- `-d curso_java`: la base.

El indicador ahora es `curso_java=>`: el nombre de la base, y `=>` en lugar de `=#` porque ya no eres superusuario. (Según cómo esté configurado tu PostgreSQL, puede pedirte la contraseña.)

> [!nota] ¿Mensajes en inglés?
>
> `psql` habla el idioma de tu sistema. En este curso verás los mensajes en español (`(2 filas)`, `Listado de tablas`); si tu sistema está en inglés verás `(2 rows)`, `List of relations`. Es lo mismo.

## Los comandos de `psql`

Además de SQL, `psql` tiene sus propios comandos, que empiezan con `\` y **no** llevan punto y coma:

| Comando | Qué hace |
| --- | --- |
| `\l` | Lista las bases de datos |
| `\c otra_base` | Cambia a otra base |
| `\dt` | Lista las tablas de la base actual |
| `\d alumnos` | Describe una tabla: columnas, tipos, llaves |
| `\du` | Lista los usuarios (roles) |
| `\i archivo.sql` | Ejecuta los comandos de un archivo |
| `\x` | Alterna la vista expandida (una columna por línea), útil con tablas anchas |
| `\?` | Ayuda de los comandos de `psql` |
| `\h SELECT` | Ayuda de una sentencia de SQL |
| `\q` | Salir |

Con las flechas ↑ y ↓ recorres lo que ya escribiste, como en la terminal.

> [!consejo] Herramientas gráficas
>
> `psql` es lo que siempre tendrás a mano, incluso en un servidor sin pantalla. Pero para explorar datos, una herramienta gráfica es cómoda: **DBeaver** (gratuita, para cualquier base de datos), **pgAdmin** (la oficial de PostgreSQL) o la pestaña *Database* de IntelliJ IDEA. Se conectan con los mismos datos: servidor `localhost`, puerto `5432`, base `curso_java`, usuario y contraseña `curso`.

> [!resumen] En resumen
>
> Una base de datos relacional guarda los datos en tablas con columnas tipadas; cada fila se identifica con una llave primaria, y las llaves foráneas relacionan tablas. Se habla con ella en SQL. PostgreSQL se instala con Homebrew, el instalador oficial o `apt`. Para el curso, crea el rol `curso` y la base `curso_java`, y conéctate con `psql -h localhost -U curso -d curso_java`. Los comandos de `psql` empiezan con `\`; las sentencias de SQL terminan con `;`.

> [!ejercicio] Practica
>
> 1. Instala PostgreSQL, crea el rol `curso` y la base `curso_java`, y conéctate con `psql`.
> 2. Escribe `\l` y encuentra tu base. ¿Quién es su dueño?
> 3. Escribe `SELECT version();` y luego `SELECT now();`. ¿Qué te devuelve cada una?
> 4. Instala DBeaver (o abre la pestaña *Database* de tu editor) y conéctate a `curso_java`.

---
titulo: "El proyecto: qué vamos a construir"
resumen: "Antes de escribir código, el diseño: quién usa el sistema y qué puede hacer cada quien, las pantallas y sus rutas, las tablas de la base de datos, las reglas de la escuela y dónde va cada pieza del proyecto."
minutos: 15
orden: 1
---

Hasta ahora cada lección te decía qué construir. En un proyecto real, lo primero es **entender el problema** y decidir cómo lo vas a resolver. Diez minutos de diseño ahorran días de rehacer código. Esta lección no tiene código: es el plano de lo que harás en las siguientes.

## El problema

La **Escuela Primaria Benito Juárez** lleva el control de sus alumnos y calificaciones en hojas de cálculo que cada maestro guarda en su computadora. Cada periodo, la dirección junta los archivos a mano para imprimir las boletas. Se pierden datos, nadie sabe quién cambió qué y a veces aparecen calificaciones de 11.

Quieren un sistema web donde:

- La **dirección** dé de alta a los alumnos y a los docentes, y decida qué grupos tiene cada docente.
- Cada **docente** vea a los alumnos de **sus** grupos y capture sus calificaciones.
- Se impriman las **boletas** en PDF, de un alumno o de todo un grupo.
- Quede registro de **quién hizo qué y cuándo**.
- Quien olvide su contraseña pueda **recuperarla** sin llamar a nadie.

## Quién lo usa: los roles

| Rol | Quién es | Qué puede hacer |
| --- | --- | --- |
| `ADMIN` | La dirección | Todo: alumnos, docentes, grupos, calificaciones de cualquier grupo, bitácora |
| `DOCENTE` | Cada maestra o maestro | Ver a los alumnos de sus grupos, capturar sus calificaciones, imprimir sus boletas |

Los padres y los alumnos no entran al sistema (al menos en esta versión). Decidir qué **no** se hace también es diseñar.

La regla más importante, y la más fácil de olvidar, es esta: **un docente solo ve sus grupos**. No basta con esconder los enlaces: si alguien escribe a mano la dirección de un alumno de otro grupo, el sistema debe responder "no tienes permiso".

## Las pantallas

Cada pantalla es una ruta, y casi todas las rutas siguen el patrón que ya usaste en la agenda:

| Ruta | Quién | Qué muestra |
| --- | --- | --- |
| `/login`, `/recuperar` | Cualquiera | Iniciar sesión y recuperar la contraseña |
| `/` | Todos | La dirección ve los números de la escuela; un docente, sus grupos |
| `/alumnos` | Todos | La lista, con búsqueda y filtros (un docente solo ve los suyos) |
| `/alumnos/{id}` | Todos | Los datos del alumno y sus calificaciones |
| `/alumnos/nuevo`, `/alumnos/{id}/editar` | Dirección | Alta y cambios |
| `/docentes`, `/docentes/{id}` | Dirección | Los docentes y sus grupos |
| `/calificaciones/{grado}/{grupo}` | Quien tenga el grupo | Capturar una materia y un periodo de todo el grupo |
| `/alumnos/{id}/boleta.pdf` | Quien vea al alumno | Su boleta |
| `/calificaciones/{grado}/{grupo}/boletas.pdf` | Quien tenga el grupo | Las boletas del grupo, una por página |
| `/bitacora` | Dirección | Quién hizo qué |

## Los datos

Seis tablas guardan todo:

```texto
usuarios ─────────┐
  id, correo,     │ 1
  nombre,         │
  contrasena, rol │      * asignaciones
                  └────────  id, docente_id, grado, grupo
                  │
                  │ 1    * tokens_recuperacion
                  └────────  id, usuario_id, hash, expira, usado

alumnos ──────────┐
  id, matricula,  │ 1    * calificaciones
  nombre,         └────────  id, alumno_id, materia, periodo, calificacion
  apellidos,
  fecha_nacimiento,
  grado, grupo

bitacora
  id, fecha, usuario, accion, detalle, ip
```

Algunas decisiones, y por qué:

- **El grupo de un alumno son dos columnas** (`grado` y `grupo`), no una tabla `grupos`. En esta escuela los grupos son fijos (1° A a 6° C) y no tienen más datos que su nombre. Si un día necesitaran salón o turno, se crearía la tabla.
- **Una asignación une a un docente con un grado y un grupo.** Un docente puede tener varios grupos, y un grupo puede tener varios docentes (el de inglés, por ejemplo).
- **Las materias no son una tabla**, sino un `enum` de Java: cambian una vez cada muchos años, con el plan de estudios, y entonces se cambia el código.
- **Una calificación es única por alumno, materia y periodo**: la base de datos lo garantiza con una restricción `UNIQUE`, además de la aplicación.
- **La bitácora guarda el correo del usuario como texto**, no como llave foránea: si un usuario se borra, su historia debe quedarse.
- **La contraseña de recuperación nunca se guarda tal cual**, sino su *hash*, igual que las contraseñas.

## Las reglas de la escuela

| Regla | Dónde se cumple |
| --- | --- |
| La matrícula tiene la forma `A-000` y no se repite | Validación del formulario y `UNIQUE` en la base |
| Grados del 1 al 6, grupos A, B o C | Validación y `CHECK` en la base |
| Calificaciones del 5.0 al 10.0, con un decimal | Validación y `CHECK` en la base |
| Menos de 6.0 es reprobatoria | En la boleta y en la página del alumno, en rojo |
| Tres periodos por ciclo; el promedio usa solo los calificados | El servicio de calificaciones |
| Un docente solo ve y califica sus grupos | Los permisos (`@PreAuthorize`) y los servicios |
| Todo cambio queda en la bitácora, y la bitácora no se edita | Eventos de Spring; la bitácora no tiene pantalla para cambiar nada |
| Un enlace de recuperación vence a los 30 minutos y sirve una vez | El servicio de recuperación |

Fíjate en que varias reglas se cumplen **dos veces**: en la aplicación, para dar un buen mensaje de error, y en la base de datos, como última defensa. Si un día alguien escribe en la base con otro programa, o hay un error en la aplicación, los datos siguen siendo válidos.

## Dónde va cada cosa

El proyecto sigue el mismo orden que la agenda (repásalo en [Dónde va cada cosa](/cursos/java/spring/donde-va-cada-cosa.html)):

```texto
src/main/java/com/tunombre/escuela/
├── EscuelaApplication.java
├── config/          configuración: seguridad, propiedades, HTTPS
├── modelo/          las entidades (una por tabla) y los enum
├── repositorio/     el acceso a la base de datos (Spring Data)
├── servicio/        las reglas de la escuela y las transacciones
├── formulario/      lo que llega de cada formulario, con su validación
├── controlador/     las rutas: reciben la petición y eligen la plantilla
├── seguridad/       usuarios, el primer administrador y los permisos por grupo
└── bitacora/        el registro de cambios
src/main/resources/
├── application*.properties
├── db/migration/    el esquema (Flyway)
├── db/datos/        datos de ejemplo, solo en desarrollo
├── templates/       las páginas (Thymeleaf) y los correos
└── static/css/      los estilos
```

## El plan

| Lección | Qué agrega |
| --- | --- |
| 2. Crear el proyecto | Spring Initializr, configuración, plantilla base y estilos |
| 3. El esquema y las entidades | Las tablas con Flyway, las entidades, los repositorios y datos de ejemplo |
| 4. Usuarios e inicio de sesión | Spring Security con los dos roles y el primer administrador |
| 5. Alumnos | Alta, cambios, baja, búsqueda con filtros y páginas |
| 6. Docentes y grupos | Asignar grupos y que cada docente vea solo los suyos |
| 7. Calificaciones | Capturar las de un grupo en una sola pantalla, con promedios |
| 8. La bitácora | Registrar cada cambio y cada inicio de sesión con eventos |
| 9. Boletas en PDF | La de un alumno y las de un grupo |
| 10. Recuperar la contraseña | Un enlace por correo, de un solo uso, que vence |
| 11. Pruebas y producción | Probar las reglas importantes, HTTPS y empaquetar |

> [!consejo] Hazlo a tu manera
>
> El código de las lecciones es una solución, no la única. Si al leer el plan se te ocurre algo distinto (otra forma de guardar los grupos, otra pantalla), anótalo e inténtalo después de terminar. Comparar tu solución con la del curso es de lo que más enseña.

> [!resumen] En resumen
>
> Antes de programar se decide: **quién** usa el sistema y qué puede hacer (dirección y docentes), **qué pantallas** hay y sus rutas, **qué datos** se guardan (seis tablas) y **qué reglas** se cumplen, y dónde. Las reglas importantes se aplican en la aplicación y también en la base de datos. El código se reparte en paquetes por responsabilidad, como en la agenda.

> [!ejercicio] Practica
>
> 1. Piensa en un rol más: el **padre o la madre** de un alumno, que solo puede ver las calificaciones de sus hijos. ¿Qué tabla nueva necesitarías? ¿Qué rutas podría ver?
> 2. La escuela quiere registrar las **faltas** de cada alumno por día. Dibuja la tabla, con sus columnas y restricciones.
> 3. ¿Qué pasaría si las calificaciones se guardaran como `double` en lugar de `NUMERIC(3,1)`? (Pista: la lección [Números exactos con BigDecimal](/cursos/java/colecciones/numeros-exactos-con-bigdecimal.html).)

---
titulo: "APIs REST con Spring"
icono: "🔌"
orden: 10
resumen: "El control escolar, ahora como servicio web para otros programas: recursos y verbos de HTTP, errores con Problem Details, páginas y filtros, documentación con OpenAPI y Swagger UI, seguridad con tokens JWT, pruebas de la API y un cliente que la consume. Cierra con lo que sigue después del curso."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Diseñar una API REST: recursos, métodos, códigos de estado y recursos dentro de otros
> - Construirla con `@RestController`, *records* de entrada y de salida, y validaciones
> - Responder los errores con el formato estándar **Problem Details** (RFC 9457), en español
> - Paginar, filtrar y ordenar con `Pageable` sin dejar que el cliente pida cualquier cosa
> - Documentarla con **OpenAPI** y probarla desde el navegador con **Swagger UI**
> - Protegerla con **tokens JWT**: sin sesión, sin cookies, con permisos por rol y por grupo
> - Probarla completa con `MockMvcTester`, tokens de prueba y la base de datos real
> - Consumirla desde otro programa de Spring con un cliente declarativo, y abrirla al navegador con **CORS**

En el módulo anterior construiste un sistema para **personas**: páginas, formularios, una sesión que recuerda quién entró. Muchas veces, quien usa un sistema no es una persona, sino **otro programa**: la app de celular de la escuela, una página hecha con JavaScript, el sistema de la Secretaría que recibe las calificaciones, un reporte que corre cada noche.

Para ellos, el sistema expone una **API**: rutas que reciben y devuelven datos (JSON), no páginas. En este módulo construirás la API del control escolar, en un proyecto nuevo, `escuela-api`, con los mismos alumnos y calificaciones.

Ya hiciste una API a mano en [Proyecto: una API JSON de alumnos](/cursos/java/web-sin-frameworks/proyecto-api-de-alumnos.html), sin *frameworks*. Ahora verás cómo se hace en un proyecto real: lo que Spring resuelve por ti, y las decisiones que siguen siendo tuyas.

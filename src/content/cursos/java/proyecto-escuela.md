---
titulo: "Proyecto: un control escolar"
icono: "🏫"
orden: 9
resumen: "Construye desde cero, con Spring Boot, el sistema de una escuela: alumnos, docentes con sus grupos, captura de calificaciones, bitácora de cambios, boletas en PDF, recuperación de contraseña por correo, pruebas y HTTPS. Todo lo que aprendiste, junto, en una aplicación de verdad."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Pasar de unos requisitos a un diseño: roles, pantallas, tablas y reglas
> - Armar un proyecto de Spring Boot completo y ordenado, de la base de datos a las páginas
> - Hacer búsquedas con filtros opcionales usando *Specifications* de Spring Data
> - Aplicar permisos que dependen de los datos ("un docente solo ve sus grupos") con `@PreAuthorize`
> - Recibir formularios con listas (una calificación por alumno) y validarlos
> - Registrar quién hizo qué con eventos de Spring y una bitácora
> - Generar documentos PDF de varias páginas
> - Recuperar contraseñas de forma segura: tokens al azar, de un solo uso, que vencen
> - Probar las reglas importantes y dejar el sistema listo para producción

En el módulo anterior aprendiste cada pieza de Spring Boot por separado, con la agenda. Aquí las vas a usar **todas juntas** para resolver un problema real: el control escolar de una primaria.

El ritmo cambia. Lo que ya sabes (crear un controlador, una plantilla, una migración) se explica poco, y el espacio se usa en las decisiones: dónde va cada regla, qué puede salir mal y cómo se evita. Cada lección termina con el sistema funcionando, y el código completo de cada paso es el que ves en las lecciones.

Si una lección te deja dudas sobre una pieza, vuelve a la lección de la agenda donde se explicó: los enlaces están en el texto.

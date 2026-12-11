---
titulo: "Clases y objetos"
icono: "🧩"
orden: 2
resumen: "Programación orientada a objetos con Java: crear tus propias clases con atributos, métodos y constructores, proteger sus datos, usar `record` y `enum`, heredar, describir capacidades con interfaces y modelar opciones cerradas con `sealed` y patrones."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Crear tus propias clases y objetos con atributos, métodos y constructores
> - Proteger los datos de un objeto con `private` y exponer solo lo necesario
> - Qué significan `static` y la forma clásica `public static void main(String[] args)`
> - Entender que las variables de objeto son referencias, y comparar objetos con `equals`
> - Usar `record` para datos y `enum` para opciones fijas
> - Heredar con `extends`, sobrescribir con `@Override` y describir capacidades con interfaces
> - Modelar casos cerrados con `sealed` y tratarlos con `switch` y patrones
> - Escribir clases y métodos genéricos

En Fundamentos, una calificación era un `double` suelto y un alumno era un `String` en un arreglo y su promedio en otro, y tú tenías que mantenerlos sincronizados a mano. En este módulo aprenderás a crear el tipo `Alumno`, con todo lo que un alumno **es** y **sabe hacer**, en un solo sitio.

Así está construido todo en Java: `String`, `Random` o `Arrays` son clases escritas con las mismas herramientas que vas a aprender, y en Spring Boot cada controlador, servicio y tabla de la base de datos será una clase tuya.

Los ejemplos siguen siendo de un solo archivo: la clase que declares vive en el mismo archivo que `void main()`. En el módulo de proyectos aprenderás a repartir las clases en archivos y carpetas, como en un proyecto real.

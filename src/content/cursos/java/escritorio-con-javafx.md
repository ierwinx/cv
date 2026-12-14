---
titulo: "Aplicaciones de escritorio con JavaFX"
icono: "🖥️"
orden: 15
resumen: "Una app de escritorio de verdad, moderna y bonita, que usa la API de la escuela: JavaFX 27 con el tema de AtlantaFX, propiedades y binding, datos de la API sin congelar la ventana, inicio de sesión con tokens que se renuevan solos, formularios con los errores del servidor, gráficas animadas, pruebas sin ventanas y un instalador .dmg."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Crear un proyecto de JavaFX con Gradle y el plugin de OpenJFX, como módulo de Java, y entender el ciclo de vida de `Application`
> - Darle a la app una apariencia moderna con un tema de AtlantaFX, íconos de Ikonli y CSS de JavaFX, en claro y en oscuro
> - Usar propiedades y *binding* para que la pantalla se actualice sola y validar formularios en vivo
> - Consumir la API de la escuela con `HttpClient` y Jackson: búsqueda, filtros, páginas y orden en el servidor
> - Hacer el trabajo lento en hilos virtuales con `Task` y `Service` sin congelar la ventana
> - Iniciar sesión con tokens de acceso y de renovación, y renovarlos sin que se note
> - Armar diálogos que guardan en la API y muestran sus errores junto a cada campo
> - Editar datos en una tabla, dibujar gráficas y animar con moderación
> - Probar la interfaz sin abrir ventanas y crear el instalador con `jlink` y `jpackage`

Hasta aquí, todo lo que construiste vive en un servidor y se usa desde el navegador. En este módulo cambias de lado: escribes un **cliente**, una app de escritorio para la dirección de la escuela que habla con `escuela-api`, la API REST que hiciste en el módulo 10. Un proyecto nuevo, `escuela-escritorio`, que crece lección a lección hasta convertirse en un `.dmg` que se instala como cualquier app.

> [!nota] Antes de empezar
> Necesitas `escuela-api` corriendo con el perfil `dev` (`./gradlew -q bootRun --args='--spring.profiles.active=dev'`), que crea a los alumnos de ejemplo y a la usuaria `direccion@escuela.local` con la contraseña `admin123`. Desde la lección 4, la app la usa en `http://localhost:8080`.

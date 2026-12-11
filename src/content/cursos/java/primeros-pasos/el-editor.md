---
titulo: "Tu editor: IntelliJ IDEA o VS Code"
resumen: "Elige un editor para programar en Java: IntelliJ IDEA (el más usado) o VS Code con las extensiones de Java. Cómo abrir tu carpeta del curso, ejecutar un archivo y usar su terminal integrada."
minutos: 12
orden: 7
---

Un editor de texto cualquiera sirve, pero programar sin un editor pensado para programar es como escribir un libro sin corrector. Un buen editor de código colorea el texto, **te avisa de los errores mientras escribes**, completa los nombres y te deja ejecutar el programa con un clic. A este tipo de editor se le llama **IDE** (*Integrated Development Environment*).

Para Java hay dos opciones muy buenas. Elige una; el curso funciona igual con cualquiera.

## Opción 1: IntelliJ IDEA

Es el IDE más usado para Java, hecho por JetBrains. Su versión gratuita incluye todo lo que necesitas para este curso, incluidos los proyectos de Gradle.

1. Descárgalo de [jetbrains.com/idea/download](https://www.jetbrains.com/idea/download/) (o con **JetBrains Toolbox**, que lo mantiene actualizado).
2. Ábrelo y elige **Open**. Selecciona tu carpeta `curso-java`.
3. Si te pregunta por el JDK (**Project SDK**), elige el 27 que instalaste. Si no aparece, pulsa **Add JDK** y busca su carpeta.
4. Abre `Hola.java`. Junto a `void main()` verás un triángulo verde ▶: púlsalo y elige **Run**. La salida aparece abajo.

> [!nota] Las ayudas de Spring
>
> IntelliJ IDEA tiene ayudas especiales para Spring Boot (autocompletar propiedades, ver las rutas de la aplicación…) que forman parte de su suscripción de pago. **No las necesitas**: todo el curso se puede hacer con la versión gratuita y la terminal, porque se enseña a ejecutar cada cosa a mano.

## Opción 2: Visual Studio Code

Es un editor ligero y gratuito de Microsoft. Por sí solo no sabe Java, pero con extensiones lo hace muy bien.

1. Descárgalo de [code.visualstudio.com](https://code.visualstudio.com).
2. En la barra lateral, abre **Extensiones** e instala **Extension Pack for Java** (de Microsoft). Más adelante, para el módulo de Spring, instala también **Spring Boot Extension Pack**.
3. **Archivo → Abrir carpeta…** y elige `curso-java`.
4. Abre `Hola.java`: encima de `void main()` aparece **Run | Debug**. Pulsa **Run**.

## La terminal dentro del editor

Los dos editores traen una terminal integrada (en IntelliJ, la pestaña **Terminal** de abajo; en VS Code, **Ver → Terminal** o <kbd>Ctrl</kbd> + <kbd>`</kbd>). Se abre ya en la carpeta de tu proyecto, así que puedes escribir ahí `javac` y `java` sin cambiar de ventana.

> [!consejo] El botón ▶ y la terminal hacen lo mismo
>
> Cuando pulsas ▶, el editor ejecuta por ti algo muy parecido a `javac` y `java`. Usa el botón para ir rápido, pero no olvides los comandos: cuando algo falle, o cuando tengas que ejecutar tu programa en un servidor donde no hay editor, los necesitarás.

## Lo que hace por ti mientras escribes

- **Subraya en rojo** los errores antes de compilar. Pasa el ratón por encima para leer el mensaje.
- **Autocompleta**: escribe `IO.pr` y espera (o pulsa <kbd>Ctrl</kbd> + <kbd>Espacio</kbd>).
- **Reformatea** tu código con la sangría correcta: <kbd>⌥</kbd> + <kbd>⌘</kbd> + <kbd>L</kbd> en IntelliJ para Mac (<kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>L</kbd> en Windows y Linux); <kbd>⇧</kbd> + <kbd>⌥</kbd> + <kbd>F</kbd> en VS Code para Mac (<kbd>Shift</kbd> + <kbd>Alt</kbd> + <kbd>F</kbd> en Windows).
- **Sugiere arreglos**: con el cursor sobre un error, <kbd>⌥</kbd> + <kbd>Intro</kbd> en IntelliJ (<kbd>Alt</kbd> + <kbd>Intro</kbd> en Windows) o <kbd>⌘</kbd> + <kbd>.</kbd> en VS Code.

> [!aviso] No aceptes arreglos a ciegas
>
> Las sugerencias automáticas son útiles, pero si no entiendes qué cambian, no las aceptes todavía. Ahora mismo lo importante es que **tú** entiendas el error.

> [!resumen] En resumen
>
> Un IDE colorea, avisa de errores al escribir, autocompleta y ejecuta. Usa IntelliJ IDEA (versión gratuita) o VS Code con el Extension Pack for Java. Abre siempre la **carpeta** del proyecto, no un archivo suelto, y usa su terminal integrada para los comandos.

> [!ejercicio] Practica
>
> 1. Instala uno de los dos editores y abre tu carpeta `curso-java`.
> 2. Ejecuta `Hola.java` con el botón ▶ y después desde la terminal integrada con `java Hola.java`.
> 3. Borra a propósito una comilla de un texto y observa cómo te avisa el editor antes de ejecutar.
> 4. Desordena la sangría de un archivo y usa el atajo de reformatear.

---
titulo: "Tu primer programa"
resumen: "Escribes, compilas y ejecutas tu primer archivo de Kotlin desde la terminal, y entiendes línea por línea qué acaba de pasar."
minutos: 12
orden: 4
---

Ha llegado el momento. Vas a escribir un programa, compilarlo, ejecutarlo y ver el resultado en pantalla.

## Crear el archivo

Abre IntelliJ IDEA. En la ventana de bienvenida pulsa **Open**, elige tu carpeta `curso-kotlin/modulo-0` y ábrela. Después, en el panel de la izquierda, haz clic derecho sobre la carpeta y elige **New → File**. Llámalo `hola.kt`.

> [!nota] Si IntelliJ muestra algún aviso sobre configurar Kotlin
>
> Ciérralo. Ahora mismo solo usamos IntelliJ como editor de un archivo suelto; compilaremos desde la terminal. En la próxima lección crearás un proyecto de verdad y esos avisos desaparecen.

> [!aviso] La extensión .kt no es opcional
>
> El `.kt` del final es lo que le dice al editor que coloree Kotlin y al compilador que ese archivo es un programa. Si lo llamas `hola` a secas o `hola.kt.txt`, nada funcionará. En Windows, si no ves las extensiones, actívalas en el explorador: **Ver → Mostrar → Extensiones de nombre de archivo**.

## Escribir el programa

Escribe exactamente esto, con todo y comillas:

```kotlin title="hola.kt"
fun main() {
    println("Hola, mundo")
}
```

IntelliJ guarda solo, pero no está de más pulsar <kbd>Ctrl</kbd> + <kbd>S</kbd> (<kbd>⌘</kbd> + <kbd>S</kbd> en Mac). Fíjate en estos detalles mientras lo tecleas:

- `fun main()` es **el punto de entrada**: el sitio donde empieza tu programa. Todo programa de Kotlin necesita uno.
- Las llaves `{` y `}` encierran lo que hay **dentro** de `main`. Lo que esté entre ellas es lo que se ejecuta.
- La línea de dentro va desplazada cuatro espacios a la derecha. Kotlin no lo exige, pero se hace siempre para que se vea de un vistazo qué está dentro de qué.
- `println` va en minúsculas. Kotlin distingue mayúsculas de minúsculas: `Println` no es `println`.
- El texto va entre **comillas dobles** `"`. En Kotlin las comillas simples `'` son para otra cosa.
- No hace falta punto y coma al final. Kotlin lo admite, pero nadie lo pone.

## Compilarlo y ejecutarlo

Abre una terminal en la carpeta del archivo. Puedes usar la que trae IntelliJ, abajo a la izquierda (el icono **Terminal**, o <kbd>Alt</kbd> + <kbd>F12</kbd>; en Mac <kbd>⌥</kbd> + <kbd>F12</kbd>): ya se abre en la carpeta correcta. Escribe:

```bash
kotlinc hola.kt -include-runtime -d hola.jar
```

Espera unos segundos: compilar en Kotlin no es instantáneo. Si no sale nada, es buena señal. Ahora ejecuta el resultado:

```bash
java -jar hola.jar
```

```salida
Hola, mundo
```

Si has visto ese texto: enhorabuena, acabas de programar. Si has visto un error, baja a la sección de problemas al final de la lección.

## Qué ha pasado exactamente

Fueron dos pasos separados, y conviene que entiendas los dos:

1. **Compilar.** `kotlinc` leyó tu archivo entero, comprobó que todo estaba bien escrito y lo tradujo a instrucciones para la máquina virtual de Java. Las guardó en `hola.jar` (eso significa `-d hola.jar`, de *destination*). Con `-include-runtime` le pediste que metiera dentro también la biblioteca básica de Kotlin, para que el `.jar` funcione solo.
2. **Ejecutar.** `java -jar hola.jar` arrancó la máquina virtual de Java, buscó dentro del `.jar` la función `main` y la ejecutó. Su única línea **llama** a `println`, una **función** que ya viene incluida en Kotlin y cuyo trabajo es escribir en pantalla y saltar a la línea siguiente (de ahí el `ln`, de *line*).

Haz `ls` y verás `hola.jar` junto a tu código. Ese archivo es tu programa compilado: puedes ejecutarlo en cualquier computadora con Java sin volver a compilar.

Tres palabras nuevas que vas a oír constantemente:

| Palabra | Qué significa |
| --- | --- |
| Función | Una orden con nombre que hace algo por ti. `println` es una función, y `main` también: la tuya. |
| Llamar a una función | Ejecutarla, escribiendo su nombre seguido de paréntesis: `println()`. |
| Argumento | Lo que le pasas dentro de los paréntesis para que trabaje con ello. |

> [!nota] Las comillas marcan dónde empieza y acaba el texto
>
> `"Hola, mundo"` con comillas es un texto, lo que en programación se llama una *cadena* (en inglés, *string*). Sin comillas, Kotlin creería que `Hola` es el nombre de algo que debería existir en el programa, no lo encontraría y no compilaría. Las comillas no se imprimen: solo delimitan.

## Hacerlo un poco más tuyo

Amplía `main` con dos líneas más:

```kotlin title="hola.kt"
fun main() {
    println("Hola, mundo")
    println("Me llamo Erwin y estoy aprendiendo Kotlin")
    println("2 + 2 = " + (2 + 2))
}
```

Vuelve a compilar y a ejecutar (usa la flecha arriba para recuperar las órdenes):

```salida
Hola, mundo
Me llamo Erwin y estoy aprendiendo Kotlin
2 + 2 = 4
```

Tres cosas nuevas aparecen aquí:

- **Las líneas se ejecutan en orden**, de arriba abajo. Siempre.
- `+` entre un texto y otra cosa **pega** las dos en un solo texto. `println` recibe un único argumento, así que juntamos las piezas antes de dárselas.
- `(2 + 2)` **no lleva comillas**, así que Kotlin no lo trata como texto sino como una operación: la calcula y pega el resultado. Los paréntesis hacen que la suma se calcule primero. Si hubieras puesto `"2 + 2"` habría impreso los caracteres tal cual.

Esa diferencia entre "texto" y "valor a calcular" es una de las ideas centrales del próximo módulo. Allí verás también una forma mucho más cómoda de meter valores dentro de un texto.

## Si te ha dado error

> [!error] error: syntax error: Expecting '"'.
>
> Te falta una comilla de cierre. El mensaje empieza con algo como `hola.kt:2:19:`, que significa "archivo `hola.kt`, línea 2, carácter 19": ve justo ahí. Es normal que debajo salga un segundo error pidiendo `)`: es consecuencia del primero.

> [!error] error: unresolved reference 'Println'.
>
> Has escrito `Println` o `PRINTLN` con mayúsculas. En Kotlin, `println` va entero en minúsculas. *Unresolved reference* quiere decir "este nombre no sé a qué se refiere".

> [!error] Error: Unable to access jarfile hola.jar
>
> `java` no encuentra el `.jar`. O la compilación falló (revisa si `kotlinc` mostró algún error) o la terminal no está en la carpeta correcta: ejecuta `pwd` y `ls` para comprobarlo.

> [!error] no main manifest attribute, in hola.jar
>
> El programa se compiló, pero no tiene función `main`, así que `java` no sabe por dónde empezar. Revisa que hayas escrito `fun main()` exactamente así.

> [!error] Ejecuto y no sale nada nuevo
>
> Cambiaste el código pero no **volviste a compilar**. `java -jar` ejecuta el `.jar` que había, no tu archivo `.kt`. Cada cambio necesita los dos pasos.

> [!resumen] En resumen
>
> Un programa de Kotlin es un archivo de texto con extensión `.kt` que empieza a ejecutarse en `fun main()`. Primero se compila con `kotlinc archivo.kt -include-runtime -d archivo.jar` y después se ejecuta con `java -jar archivo.jar`. Las líneas se ejecutan en orden. `println()` es una función que escribe en pantalla lo que le pases entre paréntesis; con comillas lo trata como texto y sin comillas lo evalúa como una operación.

> [!ejercicio] Practica
>
> 1. Cambia el programa para que te salude a ti por tu nombre.
> 2. Añade una línea que imprima el resultado de `7 * 6` y otra que imprima el texto `"7 * 6"` tal cual. Compila, ejecuta y compara las dos salidas.
> 3. Provoca un error a propósito: quita un paréntesis y compila. **Lee el mensaje completo** y fíjate en qué línea y carácter te señala. Luego arréglalo.
> 4. Crea un segundo archivo, `suma.kt`, con su propio `main` que imprima tres operaciones distintas. Compílalo en `suma.jar` y ejecútalo.

> [!nota] Esta lección en Swift
>
> [Tu primer programa](/cursos/swift/primeros-pasos/tu-primer-programa.html): el mismo "Hola, mundo", ejecutado con `swift`.

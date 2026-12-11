---
titulo: "Qué es Java y para qué sirve"
resumen: "Qué es un lenguaje de programación, qué son la JVM, el JDK y el *bytecode*, dónde se usa Java hoy y qué versiones usa este curso: Java 27, Gradle y Spring Boot 4."
minutos: 10
orden: 1
---

## Qué es programar

Una computadora no entiende instrucciones como "calcula el promedio de este grupo". Solo sabe ejecutar órdenes muy simples y muy exactas, millones de veces por segundo. **Programar es escribir esas órdenes en un idioma que la máquina pueda seguir**, con tanto detalle que no quede nada a interpretación.

Ese idioma es el lenguaje de programación. Java es uno de ellos. Mira este programa completo:

```java title="Hola.java"
void main() {
    String nombre = "Erwin";
    IO.println("Hola, " + nombre);
}
```

```salida
Hola, Erwin
```

Aunque no sepas nada de Java, probablemente adivinas qué hace: guarda un nombre y luego lo escribe dentro de un saludo. La primera línea y las llaves marcan dónde empieza y termina el programa; las verás en detalle en unas lecciones.

## Qué es Java exactamente

Java nació en 1995 en Sun Microsystems (hoy es de Oracle) con una promesa que lo hizo famoso: ***write once, run anywhere***, "escríbelo una vez, ejecútalo en cualquier parte". Un mismo programa de Java funciona sin cambios en Windows, macOS, Linux o un servidor en la nube.

Para cumplir esa promesa, Java no traduce tu código directamente al idioma de tu procesador, como hacen C o Swift. Lo hace en dos pasos:

1. El **compilador** (`javac`) lee tu código, comprueba que cumple las reglas y lo traduce a ***bytecode***: unas instrucciones que no son de ningún procesador concreto. Se guardan en archivos `.class`.
2. La **máquina virtual de Java** (la **JVM**, *Java Virtual Machine*) lee ese *bytecode* y lo ejecuta en tu computadora. Hay una JVM para cada sistema operativo; el *bytecode* es el mismo para todos.

```texto
  Hola.java  ──javac──▶  Hola.class  ──java (la JVM)──▶  "Hola, Erwin"
  (tu código)            (bytecode)
```

La JVM, además, es muy lista: mientras tu programa corre, detecta las partes que más se repiten y las traduce al idioma real del procesador para que vayan más rápido (eso se llama compilación *JIT*, *just in time*). Por eso Java es de los lenguajes más rápidos en servidores.

### Tres siglas que vas a ver siempre

| Sigla | Qué es |
| --- | --- |
| **JVM** | La máquina virtual que ejecuta el *bytecode*. |
| **JDK** | *Java Development Kit*: el kit para programar. Trae la JVM, el compilador `javac` y muchas herramientas más (`jar`, `jshell`, `javadoc`…). Es lo que vas a instalar. |
| **JRE** | *Java Runtime Environment*: solo lo necesario para *ejecutar* Java, sin el compilador. Hoy ya casi no se distribuye por separado. |

> [!nota] Compilado, pero no del todo
>
> En algunos lenguajes, como Python, un programa (el intérprete) va leyendo tu código línea por línea mientras se ejecuta. Java no funciona así: **antes de ejecutar nada, el compilador revisa el programa entero**. Si encuentra un error, no se ejecuta ni una sola línea. Al principio parece más estricto, pero es una ventaja enorme: muchos fallos que en otros lenguajes descubrirías con el programa ya en manos de tus usuarios, en Java los descubres al compilar.

## Dónde se usa Java hoy

Java tiene más de treinta años y sigue entre los lenguajes más usados del mundo. No por inercia: se renueva cada seis meses.

- **Servidores y aplicaciones web.** Bancos, aseguradoras, tiendas en línea, gobiernos. Buena parte de lo que pasa "detrás" de una página web grande está escrito en Java, casi siempre con **Spring Boot**, el framework que aprenderás en este curso.
- **APIs y microservicios.** Los servicios que intercambian datos entre aplicaciones móviles, páginas web y otros sistemas.
- **Datos a gran escala.** Herramientas como Kafka, Elasticsearch o Hadoop están hechas en Java.
- **Android.** Las apps de Android se ejecutan sobre una máquina parecida a la JVM. Hoy se escriben sobre todo en Kotlin, que es pariente de Java (hay un [Curso de Kotlin](/cursos/kotlin/) en esta misma web).
- **Aplicaciones de escritorio y herramientas.** IntelliJ IDEA, el editor que usarás, está hecho en Java.

## Las versiones de este curso

Java publica una versión nueva **cada seis meses**, en marzo y en septiembre. Cada dos años, una de ellas es **LTS** (*Long-Term Support*): recibe correcciones durante muchos años, y es la que suelen usar las empresas.

| Qué | Versión | Por qué |
| --- | --- | --- |
| Java | **27** | La más reciente. Todo lo que se enseña funciona también en **Java 25**, la LTS actual. |
| Herramienta de construcción | **Gradle 9** | Compila, descarga bibliotecas y empaqueta. Primero aprenderás a hacerlo a mano. |
| Base de datos | **PostgreSQL 18** | La base de datos libre más completa. |
| Framework web | **Spring Boot 4.2** | El estándar para aplicaciones web y APIs con Java. |

> [!aviso] Cuidado con el código viejo de internet
>
> Java ha cambiado muchísimo desde Java 8 (2014), que todavía aparece en muchos tutoriales. Si ves programas que empiezan con `public class` y `public static void main(String[] args)` para imprimir un simple saludo, no están mal, pero son la forma antigua. En este curso empezarás con la forma corta y moderna, y aprenderás la larga cuando tenga sentido, en el módulo de clases. Lo mismo pasa con `Date` (hoy se usa `java.time`), `Vector` o `StringBuffer`: si el curso no los usa, es porque hay algo mejor.

## Cómo está organizado el curso

Cada lección explica **una idea**, con ejemplos completos que puedes ejecutar. Debajo de cada ejemplo verás la **salida en pantalla** que debe producir: si tu resultado no coincide, algo ha cambiado y vale la pena averiguar qué.

Al final de cada lección hay un **resumen** y unos **ejercicios**. Hazlos. Leer código no enseña a programar; escribirlo, equivocarte y arreglarlo, sí. Tu progreso se guarda en tu navegador con el botón "marcar como completada".

> [!resumen] En resumen
>
> Java es un lenguaje compilado a *bytecode*: `javac` traduce tu código a archivos `.class` y la JVM los ejecuta en cualquier sistema. Para programar necesitas el JDK, que trae la JVM y el compilador. Se usa sobre todo en servidores, aplicaciones web y APIs, y este curso usa Java 27, Gradle 9, PostgreSQL 18 y Spring Boot 4.2.

> [!ejercicio] Practica
>
> 1. Explica con tus palabras la diferencia entre `javac` y la JVM.
> 2. ¿Por qué un mismo archivo `.class` funciona en Windows y en macOS, y un programa hecho en C no?
> 3. Busca qué versión de Java es la LTS más reciente y en qué mes salió Java 27.

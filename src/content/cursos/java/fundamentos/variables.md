---
titulo: "Variables"
resumen: "Guarda datos con nombre: declarar una variable con su tipo, asignarle un valor, cambiarlo, usar `var` para que Java deduzca el tipo y `final` para que no cambie. Cómo nombrarlas."
minutos: 12
orden: 1
---

Un programa trabaja con datos: el nombre de un alumno, su calificación, cuántos alumnos hay en un grupo. Para poder usar un dato varias veces, cambiarlo o hacer cuentas con él, lo guardas en una **variable**: una cajita con nombre donde Java guarda un valor.

## Declarar una variable

```java title="Variables.java"
void main() {
    String nombre = "Ana";
    int edad = 15;

    IO.println(nombre);
    IO.println(edad);
}
```

```salida
Ana
15
```

Cada línea como `int edad = 15;` tiene tres partes:

| Parte | En el ejemplo | Qué es |
| --- | --- | --- |
| Tipo | `int` | Qué clase de dato guarda: `int` es un número entero, `String` un texto. |
| Nombre | `edad` | Cómo la llamarás después. |
| Valor inicial | `15` | Lo que guarda al empezar. El `=` significa "guarda", no "es igual". |

En Java **cada variable tiene un tipo, y ese tipo nunca cambia**. Una variable `int` siempre guardará enteros. Por eso se dice que Java es un lenguaje de **tipado estático**: el compilador conoce el tipo de cada dato antes de ejecutar, y te avisa si los mezclas mal.

```java title="TipoEquivocado.java" falla
void main() {
    int edad = "quince";
}
```

```consola
$ java TipoEquivocado.java
TipoEquivocado.java:2: error: incompatible types: String cannot be converted to int
    int edad = "quince";
               ^
1 error
error: compilation failed
```

## Usar variables

Donde escribirías un valor, puedes escribir una variable que lo guarde. Y el `+` entre un texto y otra cosa **las une** en un texto nuevo:

```java title="Ficha.java"
void main() {
    String nombre = "Ana";
    int grado = 3;
    String grupo = "B";

    IO.println("Alumna: " + nombre);
    IO.println("Grupo: " + grado + grupo);
}
```

```salida
Alumna: Ana
Grupo: 3B
```

## Cambiar el valor

Una variable puede cambiar de valor (por eso se llama *variable*). Para darle uno nuevo, escribe su nombre, `=` y el valor, **sin** repetir el tipo:

```java title="Cambiar.java"
void main() {
    int puntos = 10;
    IO.println(puntos);

    puntos = 25;
    IO.println(puntos);

    puntos = puntos + 5;
    IO.println(puntos);
}
```

```salida
10
25
30
```

La última asignación parece rara si piensas en matemáticas, pero recuerda que `=` significa "guarda": **calcula lo de la derecha** (`puntos + 5`, o sea `25 + 5`) **y guárdalo en la variable de la izquierda**.

> [!error] No declares dos veces la misma variable
>
> Si escribes `int puntos = 25;` una segunda vez, el compilador dirá `variable puntos is already defined`. El tipo se escribe solo al **declarar** (crear) la variable, la primera vez.

## Declarar sin valor

Puedes declarar una variable y darle valor después. Pero **no puedes usarla antes de darle uno**:

```java title="SinValor.java"
void main() {
    int total;
    total = 3 + 4;
    IO.println(total);
}
```

```salida
7
```

Si quitas la segunda línea, el compilador dirá `variable total might not have been initialized` ("puede no tener valor"). Java no te deja leer una caja vacía.

## `var`: que Java deduzca el tipo

Cuando el valor inicial deja claro el tipo, puedes escribir **`var`** en su lugar:

```java title="ConVar.java"
void main() {
    var nombre = "Luis";   // Java deduce String
    var edad = 16;         // Java deduce int

    IO.println(nombre + " tiene " + edad + " años");
}
```

```salida
Luis tiene 16 años
```

Ojo: **`var` no significa que la variable pueda guardar cualquier cosa**. El tipo se decide al declararla y sigue siendo fijo: después de `var edad = 16;`, `edad = "dieciséis";` da error igual que antes. `var` solo te ahorra escribirlo.

> [!consejo] ¿`var` o el tipo?
>
> Usa `var` cuando el tipo salta a la vista por el valor (`var nombre = "Luis"`). Escribe el tipo cuando ayude a entender el código. En las primeras lecciones verás mucho el tipo escrito, para que te acostumbres a ellos.

Lo que viene después de `//` es un **comentario**: una nota para las personas que Java ignora. Lo verás a fondo en la lección de estilo, pero ya puedes usarlos.

## `final`: valores que no cambian

Si un dato no debe cambiar nunca, márcalo con **`final`**. Si alguien intenta cambiarlo, el programa no compila:

```java title="Constante.java" falla
void main() {
    final int calificacionMaxima = 10;
    calificacionMaxima = 11;
}
```

```consola
$ java Constante.java
Constante.java:3: error: cannot assign a value to final variable calificacionMaxima
    calificacionMaxima = 11;
    ^
1 error
error: compilation failed
```

Usar `final` siempre que puedas es una buena costumbre: quien lea tu código sabe que ese valor no va a cambiar más abajo, y el compilador lo garantiza. También funciona con `var`: `final var maximo = 10;`.

## Cómo nombrar las variables

- Empiezan con **minúscula**, y si tienen varias palabras, cada palabra siguiente empieza con mayúscula: `nombre`, `fechaDeNacimiento`, `promedioFinal`. Esto se llama ***camelCase*** (porque las mayúsculas parecen las jorobas de un camello).
- Pueden tener letras, números, `_` y `$`, pero **no pueden empezar por un número** ni tener espacios.
- No pueden ser **palabras reservadas** de Java: `int`, `class`, `void`, `if`…
- Pueden llevar acentos y `ñ` (`año` es válido), pero la costumbre en el mundo profesional es evitarlos. En este curso se evitan.
- Que digan **qué guardan**: `promedio` es mejor que `p`, y `alumnosAprobados` mejor que `x`.

> [!resumen] En resumen
>
> Una variable se declara con tipo, nombre y valor: `int edad = 15;`. El tipo nunca cambia, pero el valor sí: `edad = 16;`. `var` deduce el tipo del valor inicial, `final` impide cambiarla, y los nombres van en *camelCase* y dicen qué guardan.

> [!ejercicio] Practica
>
> 1. Crea variables para tu nombre, tu edad y tu ciudad, e imprime una frase con las tres.
> 2. Declara `int vidas = 3;`, réstale una vida dos veces con `vidas = vidas - 1;` e imprime cuántas quedan.
> 3. Declara `final int diasDeLaSemana = 7;` e intenta cambiarla. Lee el error.
> 4. ¿Cuáles de estos nombres son válidos? `2grupo`, `grupo2`, `mi nombre`, `miNombre`, `class`, `_total`.

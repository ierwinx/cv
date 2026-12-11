---
titulo: "Elegir entre muchos casos con switch"
resumen: "El `switch` moderno con flechas `->`: elige según un valor, agrupa casos con comas, úsalo como expresión que devuelve un resultado, `default` y `yield`. Y por qué evitar el `switch` antiguo con `break`."
minutos: 12
orden: 8
---

Cuando comparas **un mismo valor** contra muchas opciones, una cadena de `else if` se vuelve larga y repetitiva:

```java
if (dia == 1) { … } else if (dia == 2) { … } else if (dia == 3) { … } …
```

Para eso existe **`switch`**: miras un valor una sola vez y eliges qué hacer según cuál sea.

## `switch` con flechas

```java title="Dia.java"
void main() {
    int dia = Integer.parseInt(IO.readln("Número de día (1-7): "));

    switch (dia) {
        case 1 -> IO.println("Lunes");
        case 2 -> IO.println("Martes");
        case 3 -> IO.println("Miércoles");
        case 4 -> IO.println("Jueves");
        case 5 -> IO.println("Viernes");
        case 6, 7 -> IO.println("Fin de semana");
        default -> IO.println("Ese día no existe");
    }
}
```

<!-- entrada: 6 -->
```salida
Número de día (1-7): 6
Fin de semana
```

- Entre paréntesis va el valor que se examina.
- Cada **`case`** es una opción. Si el valor coincide, se ejecuta lo que hay después de la flecha **`->`**, y solo eso.
- Puedes **agrupar** varios valores en un `case` separándolos con comas: `case 6, 7`.
- **`default`** atrapa cualquier valor que no coincida con ningún `case`, como el `else` final.

Si un caso necesita varias líneas, usa llaves:

```java
case 5 -> {
    IO.println("Viernes");
    IO.println("¡Último día de clases de la semana!");
}
```

`switch` funciona con números enteros, `char`, `String` y con enumeraciones (que verás en el módulo de clases).

## `switch` con textos

```java title="Comando.java"
void main() {
    String comando = IO.readln("Comando: ").strip().toLowerCase();

    switch (comando) {
        case "agregar", "nuevo" -> IO.println("Agregando alumno…");
        case "listar" -> IO.println("Mostrando alumnos…");
        case "salir" -> IO.println("¡Hasta luego!");
        default -> IO.println("No conozco el comando: " + comando);
    }
}
```

<!-- entrada: NUEVO -->
```salida
Comando: NUEVO
Agregando alumno…
```

Con textos, `switch` compara el contenido (como `equals`), así que no tienes el problema de `==`. Normalizar con `strip().toLowerCase()` antes hace que dé igual cómo lo escriban.

## `switch` como expresión: devuelve un valor

Muy a menudo no quieres *hacer* algo distinto en cada caso, sino **obtener un valor** distinto. `switch` puede devolverlo directamente:

```java title="NombreDelMes.java"
void main() {
    int mes = 9;

    String nombre = switch (mes) {
        case 1 -> "enero";
        case 2 -> "febrero";
        case 3 -> "marzo";
        case 9 -> "septiembre";
        case 12 -> "diciembre";
        default -> "otro mes";
    };

    IO.println("El mes " + mes + " es " + nombre);
}
```

```salida
El mes 9 es septiembre
```

Fíjate en el **punto y coma después de la llave de cierre**: toda la línea `String nombre = switch (…) { … };` es una asignación, y las asignaciones terminan en `;`.

Cuando `switch` se usa como expresión, **tiene que cubrir todos los casos posibles**: con un `int` hay infinitos, así que el `default` es obligatorio. Si lo quitas, el compilador protesta con `the switch expression does not cover all possible input values`. Es una ayuda: nunca te quedarás sin valor.

### Casos con varias líneas: `yield`

Si un caso necesita calcular algo antes de dar su valor, usa llaves y devuelve el resultado con **`yield`** ("produce"):

```java title="DiasDelMes.java"
void main() {
    int mes = 2;
    int anio = 2028;

    int dias = switch (mes) {
        case 4, 6, 9, 11 -> 30;
        case 2 -> {
            boolean bisiesto = (anio % 4 == 0 && anio % 100 != 0) || anio % 400 == 0;
            yield bisiesto ? 29 : 28;
        }
        default -> 31;
    };

    IO.println("Febrero de " + anio + " tiene " + dias + " días");
}
```

```salida
Febrero de 2028 tiene 29 días
```

## El `switch` antiguo: con dos puntos y `break`

En código viejo (y en muchos tutoriales) verás esta otra forma, con `:` en lugar de `->`:

```java title="Antiguo.java"
void main() {
    int dia = 1;
    switch (dia) {
        case 1:
            IO.println("Lunes");
        case 2:
            IO.println("Martes");
            break;
        default:
            IO.println("Otro");
    }
}
```

```salida
Lunes
Martes
```

¡Imprimió "Lunes" **y** "Martes"! En la forma antigua, después de entrar en un `case` la ejecución **sigue cayendo** a los de abajo hasta encontrar un `break`. Olvidar un `break` es un error clásico y difícil de ver. Es la razón por la que se inventaron las flechas.

> [!consejo] Usa siempre las flechas
>
> La forma con `->` no cae a los casos de abajo, no necesita `break` y además puede devolver valores. En este curso solo usarás esa. Si encuentras la antigua, ya sabes leerla.

> [!resumen] En resumen
>
> `switch (valor) { case a -> …; case b, c -> …; default -> …; }` elige qué ejecutar según un valor, sin caer a los casos de abajo. Como expresión (`var x = switch (…) { … };`) devuelve un valor y debe cubrir todos los casos; con llaves, el valor se da con `yield`. La forma antigua con `:` necesita `break` y conviene evitarla.

> [!ejercicio] Practica
>
> 1. Pide un número del 1 al 12 e imprime la estación del año del hemisferio norte (diciembre–febrero, invierno; etc.) con casos agrupados.
> 2. Haz una calculadora: pide dos números y una operación (`+`, `-`, `*`, `/`) y usa un `switch` como expresión para calcular el resultado.
> 3. Convierte una calificación entera de 5 a 10 en texto (`10` → "Excelente", `9` → "Muy bien", `8` → "Bien", `7` y `6` → "Suficiente", el resto → "No acreditado").
> 4. Quita el `default` del ejercicio anterior y lee el error del compilador.

---
titulo: "Textos"
resumen: "Todo sobre `String`: unir textos, sus métodos más útiles, comparar con `equals` (nunca con `==`), dar formato con `formatted`, bloques de texto con `\"\"\"` y construir textos largos con `StringBuilder`."
minutos: 16
orden: 4
---

Casi todo programa muestra textos: nombres, mensajes, reportes. En Java los textos son de tipo **`String`**, y tienen muchos métodos útiles.

## Unir textos

Ya lo has usado: `+` une textos, y si uno de los lados no es texto, lo convierte:

```java title="Unir.java"
void main() {
    String nombre = "Ana";
    String apellidos = "Pérez López";
    int grado = 3;

    String completo = nombre + " " + apellidos;
    IO.println(completo);
    IO.println("Grado: " + grado);
    IO.println("Suma: " + 2 + 3);
    IO.println("Suma: " + (2 + 3));
}
```

```salida
Ana Pérez López
Grado: 3
Suma: 23
Suma: 5
```

¿Viste lo de `"Suma: " + 2 + 3`? Java va de izquierda a derecha: primero une `"Suma: "` con `2` (da el texto `"Suma: 2"`) y después le une el `3`. Para sumar antes, usa paréntesis.

## Métodos útiles

```java title="MetodosDeTexto.java"
void main() {
    String materia = "  Ciencias Naturales  ";
    String limpia = materia.strip();

    IO.println(limpia);
    IO.println(limpia.length());
    IO.println(limpia.toUpperCase());
    IO.println(limpia.toLowerCase());
    IO.println(limpia.contains("Natur"));
    IO.println(limpia.startsWith("Cien"));
    IO.println(limpia.endsWith("es"));
    IO.println(limpia.indexOf("Nat"));
    IO.println(limpia.charAt(0));
    IO.println(limpia.substring(0, 8));
    IO.println(limpia.replace("Naturales", "Sociales"));
    IO.println("".isEmpty());
    IO.println("   ".isBlank());
    IO.println("ja".repeat(3));
}
```

```salida
Ciencias Naturales
18
CIENCIAS NATURALES
ciencias naturales
true
true
true
9
C
Ciencias
Ciencias Sociales
true
true
jajaja
```

| Método | Qué hace |
| --- | --- |
| `strip()` | Quita los espacios del principio y del final. |
| `length()` | Cuántos caracteres tiene. |
| `toUpperCase()` / `toLowerCase()` | A mayúsculas / minúsculas. |
| `contains(t)`, `startsWith(t)`, `endsWith(t)` | ¿Contiene, empieza o termina con `t`? |
| `indexOf(t)` | Posición donde aparece `t` por primera vez, o `-1` si no está. |
| `charAt(i)` | El carácter de la posición `i`. |
| `substring(desde, hasta)` | El trozo entre dos posiciones (`hasta` no se incluye). |
| `replace(a, b)` | Cambia cada `a` por `b`. |
| `isEmpty()` / `isBlank()` | ¿Está vacío? / ¿Está vacío o solo tiene espacios? |
| `repeat(n)` | Lo repite `n` veces. |

> [!nota] Las posiciones empiezan en 0
>
> En Java (y en casi todos los lenguajes) **el primer carácter está en la posición 0**, no en la 1. En `"Ciencias"`, la `C` es la 0 y la `s` final es la 7. Por eso `substring(0, 8)` da los 8 primeros caracteres.

### Los textos no cambian

Ningún método cambia el texto original: **devuelven uno nuevo**. En el ejemplo, `materia` sigue teniendo los espacios; el resultado de `strip()` lo guardamos en otra variable. Se dice que los `String` son **inmutables**. Si quieres "cambiar" una variable, guarda el resultado en ella misma: `materia = materia.strip();`.

## Comparar textos: `equals`, nunca `==`

Esta es una de las reglas más importantes de Java:

```java title="Comparar.java"
void main() {
    String a = "hola";
    String b = IO.readln();

    IO.println(a == b);
    IO.println(a.equals(b));
    IO.println("HOLA".equalsIgnoreCase(b));
}
```

<!-- entrada: hola -->
```salida
hola
false
true
true
```

(La primera línea de la salida es lo que se tecleó. `IO.readln()` lee una línea del teclado; lo verás en dos lecciones.)

Los dos textos dicen `"hola"`, pero `a == b` da `false`. Recuerda que un `String` es una **referencia**: `==` compara si las dos variables apuntan **al mismo objeto en memoria**, no si tienen las mismas letras. Para comparar el contenido, usa siempre **`equals`**, o **`equalsIgnoreCase`** si no te importan las mayúsculas.

> [!error] `==` a veces "funciona", y eso es peor
>
> Si comparas dos textos escritos directamente en el código (`"hola" == "hola"`), Java reutiliza el mismo objeto y `==` da `true`. Eso hace que el error pase desapercibido hasta que el texto viene del teclado, de un archivo o de una base de datos. **Con textos, siempre `equals`.**

## Dar formato: `formatted`

Unir muchas piezas con `+` se vuelve ilegible. Con **`formatted`** escribes una plantilla con huecos y después los rellenas:

```java title="Formato.java"
void main() {
    String nombre = "Ana";
    int grado = 3;
    double promedio = 8.6666;

    String linea = "%s, de %d.º, tiene %.2f de promedio".formatted(nombre, grado, promedio);
    IO.println(linea);

    IO.println("|%-10s|%5d|".formatted("Luis", 42));
    IO.println("%05d".formatted(42));
}
```

```salida
Ana, de 3.º, tiene 8.67 de promedio
|Luis      |   42|
00042
```

| Hueco | Para | Ejemplo |
| --- | --- | --- |
| `%s` | Cualquier cosa como texto | `"Ana"` |
| `%d` | Enteros | `42` |
| `%.2f` | Decimales, con 2 cifras | `8.67` |
| `%-10s` | Texto alineado a la izquierda en 10 espacios | `Luis      ` |
| `%5d` | Entero alineado a la derecha en 5 espacios | `   42` |
| `%05d` | Entero con ceros a la izquierda | `00042` |
| `%n` | Salto de línea | |

El ancho (`10`, `5`) es útil para hacer tablas en la terminal. `formatted` redondea al dar formato, sin cambiar el número original.

## Bloques de texto

Para textos de varias líneas, escribe tres comillas `"""`, salta de línea y escribe tal cual:

```java title="Bloque.java"
void main() {
    String nombre = "Ana";
    String carta = """
        Estimada %s:

        Le informamos que su boleta
        ya está disponible.
        """.formatted(nombre);

    IO.print(carta);
}
```

```salida
Estimada Ana:

Le informamos que su boleta
ya está disponible.
```

Java quita la sangría común a todas las líneas (la que pusiste para que el código se vea ordenado), así que el texto sale pegado a la izquierda. Los bloques de texto son perfectos para mensajes largos, HTML o consultas SQL, que usarás mucho más adelante.

## Caracteres especiales

Dentro de comillas, la barra invertida `\` introduce un **carácter especial**:

| Escribe | Obtienes |
| --- | --- |
| `\n` | Salto de línea |
| `\t` | Tabulador |
| `\"` | Comillas dobles |
| `\\` | Una barra invertida |

```java title="Escapes.java"
void main() {
    IO.println("Dijo: \"ya terminé\"");
    IO.println("Línea 1\nLínea 2");
    IO.println("C:\\Usuarios\\ana");
}
```

```salida
Dijo: "ya terminé"
Línea 1
Línea 2
C:\Usuarios\ana
```

## Construir textos poco a poco: `StringBuilder`

Como los `String` no cambian, cada `+` crea un texto nuevo. Si construyes un texto largo pieza a pieza (por ejemplo, dentro de un bucle con miles de vueltas), es más eficiente usar un **`StringBuilder`**, que sí se puede modificar:

```java title="Constructor.java"
void main() {
    var sb = new StringBuilder();
    sb.append("Materias: ");
    sb.append("Español");
    sb.append(", ");
    sb.append("Historia");

    String resultado = sb.toString();
    IO.println(resultado);
}
```

```salida
Materias: Español, Historia
```

`new StringBuilder()` crea uno vacío (la palabra `new` la entenderás en el módulo de clases), `append` le añade texto y `toString()` te da el `String` final. Para unir unos pocos textos, `+` está bien; `StringBuilder` es para cuando hay muchos.

> [!resumen] En resumen
>
> `+` une textos de izquierda a derecha. Los métodos de `String` (`strip`, `length`, `toUpperCase`, `contains`, `substring`, `replace`…) devuelven un texto nuevo: los `String` son inmutables y las posiciones empiezan en 0. **Compara con `equals`, nunca con `==`.** Usa `formatted` con `%s`, `%d` y `%.2f` para dar formato, `"""` para textos de varias líneas y `StringBuilder` para construir textos largos.

> [!ejercicio] Practica
>
> 1. Dado `"  ana PÉREZ  "`, imprime `Ana Pérez` (pista: `strip`, `substring`, `toUpperCase` y `toLowerCase`).
> 2. Imprime una tabla de tres alumnos con su promedio alineado usando `"%-12s %5.1f"`.
> 3. Escribe un bloque de texto con un pequeño HTML: `<h1>Boleta</h1>` y un párrafo con el nombre de un alumno.
> 4. Pide una palabra con `IO.readln()` y di si es igual a `"java"` sin importar mayúsculas.

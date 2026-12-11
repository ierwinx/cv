---
titulo: "Tipos de datos"
resumen: "Los tipos básicos de Java: enteros (`int`, `long`), decimales (`double`), `boolean`, `char` y `String`. Qué es un tipo primitivo, qué es una referencia y cuánto cabe en cada uno."
minutos: 12
orden: 2
---

En la lección anterior usaste `int` y `String`. Java tiene unos cuantos tipos más, y elegir el correcto importa: decide qué valores caben, qué operaciones puedes hacer y cuánta memoria se usa.

## Los tipos que usarás casi siempre

| Tipo | Guarda | Ejemplos |
| --- | --- | --- |
| `int` | Números enteros | `15`, `-3`, `2026` |
| `long` | Enteros muy grandes | `8_000_000_000L` |
| `double` | Números con decimales | `9.5`, `-0.25`, `3.0` |
| `boolean` | Verdadero o falso | `true`, `false` |
| `char` | Un solo carácter | `'A'`, `'ñ'`, `'7'` |
| `String` | Texto | `"Hola"`, `""`, `"3B"` |

```java title="Tipos.java"
void main() {
    int alumnos = 32;
    long poblacionMundial = 8_100_000_000L;
    double promedio = 8.75;
    boolean aprobado = true;
    char grupo = 'B';
    String materia = "Matemáticas";

    IO.println(alumnos);
    IO.println(poblacionMundial);
    IO.println(promedio);
    IO.println(aprobado);
    IO.println(grupo);
    IO.println(materia);
}
```

```salida
32
8100000000
8.75
true
B
Matemáticas
```

Algunos detalles de este ejemplo:

- **El guion bajo** en `8_100_000_000` solo sirve para leer mejor; Java lo ignora. Puedes usarlo en cualquier número.
- **La `L`** al final le dice a Java que el número es `long`. Sin ella, Java intentaría tratarlo como `int` y protestaría porque no cabe.
- **Los decimales se escriben con punto**, nunca con coma: `8.75`.
- **`char` usa comillas simples** (`'B'`) y `String`, dobles (`"B"`). `'B'` es un carácter; `"B"`, un texto que tiene un carácter. Para Java son cosas distintas.

## Cuánto cabe en cada tipo

Los tipos numéricos tienen un tamaño fijo, y por tanto un límite:

| Tipo | Tamaño | Rango aproximado |
| --- | --- | --- |
| `byte` | 8 bits | −128 a 127 |
| `short` | 16 bits | −32 768 a 32 767 |
| `int` | 32 bits | ± 2 100 millones |
| `long` | 64 bits | ± 9 trillones |
| `float` | 32 bits | decimales, ~7 cifras exactas |
| `double` | 64 bits | decimales, ~15 cifras exactas |

`byte`, `short` y `float` existen, pero casi no se usan: hoy la memoria sobra, y lo normal es **`int` para enteros y `double` para decimales**. Usa `long` cuando el número pueda pasar de dos mil millones (una cantidad de milisegundos, por ejemplo, o un identificador de base de datos).

Si te pasas del límite, Java no avisa: el número "da la vuelta". Pruébalo:

```java title="Desborde.java"
void main() {
    int maximo = Integer.MAX_VALUE;
    IO.println(maximo);
    IO.println(maximo + 1);
}
```

```salida
2147483647
-2147483648
```

Esto se llama **desbordamiento** (*overflow*), y es un error silencioso clásico. Por eso, ante la duda con cantidades muy grandes, usa `long`.

## Primitivos y referencias

Los ocho tipos de la tabla de tamaños, más `boolean` y `char`, son los **tipos primitivos** de Java. Se reconocen porque van en minúscula. Guardan **directamente el valor** y son lo más básico que existe en el lenguaje.

`String` es distinto: empieza con mayúscula porque es una **clase**. Una variable `String` no guarda el texto en sí, sino una **referencia**: algo así como la dirección donde está guardado el texto en la memoria. Todo lo que no es primitivo en Java (textos, listas, fechas, tus propias clases) funciona con referencias.

Por ahora la diferencia práctica es esta: los valores de tipos primitivos **no tienen métodos**, y los de clases como `String`, sí. Un método es una acción que le pides al valor escribiendo un punto:

```java title="Metodos.java"
void main() {
    String materia = "Historia";
    IO.println(materia.length());
    IO.println(materia.toUpperCase());
}
```

```salida
8
HISTORIA
```

Entenderás bien las referencias en el módulo de clases. Por ahora, quédate con la idea: **minúscula = primitivo, mayúscula = clase**.

## `null`: la referencia vacía

Una variable de tipo referencia puede no apuntar a nada. Ese "nada" se escribe **`null`**:

```java title="Nulo.java"
void main() {
    String apodo = null;
    IO.println(apodo);
}
```

```salida
null
```

Imprimir `null` no pasa nada, pero intentar usar un método sobre `null` (`apodo.length()`) lanza la famosa **`NullPointerException`**: le pides algo a una caja que no apunta a ningún sitio. Los primitivos no pueden ser `null`: un `int` siempre tiene un número.

> [!aviso] `null` es una fuente de errores
>
> El propio inventor de `null` lo llamó "mi error de mil millones de dólares". En el curso aprenderás formas de evitarlo, como `Optional`. Por ahora, la regla es simple: no uses `null` a menos que tengas un buen motivo.

> [!resumen] En resumen
>
> Usa `int` para enteros, `long` para enteros enormes (con `L` al final), `double` para decimales (con punto), `boolean` para sí/no, `char` para un carácter (comillas simples) y `String` para texto (comillas dobles). Los tipos en minúscula son primitivos y guardan el valor; las clases como `String` guardan una referencia, tienen métodos y pueden ser `null`.

> [!ejercicio] Practica
>
> 1. Declara una variable de cada tipo de la primera tabla con datos de un alumno inventado e imprímelas.
> 2. Imprime `Long.MAX_VALUE` y `Integer.MIN_VALUE`. ¿Cuántas cifras tiene cada uno?
> 3. Guarda `'7'` en un `char` y `7` en un `int`. ¿Qué imprime `IO.println(caracter + 1)`? ¿Y `IO.println(numero + 1)`? (El primero te sorprenderá: los `char` son números por dentro.)
> 4. En JShell, escribe `String s = null;` y luego `s.length()`. Lee la excepción.

---
titulo: "Números exactos con BigDecimal"
resumen: "Por qué `double` no sirve para dinero ni para calificaciones que deben cuadrar al decimal, cómo crear un `BigDecimal` desde texto, sumar, multiplicar y dividir con escala y `RoundingMode`, y compararlos con `compareTo`."
minutos: 12
orden: 8
---

En la lección de números viste que `0.1 + 0.2` da `0.30000000000000004`. Para un promedio que solo se muestra, no importa. Pero hay datos que **tienen que cuadrar exactamente**: el dinero de una colegiatura, o una calificación que se guarda con un decimal y no puede convertirse en `8.499999` por el camino. Para ellos Java tiene **`BigDecimal`**.

## El problema

```java title="ProblemaDouble.java"
void main() {
    double colegiatura = 0.0;
    for (int i = 0; i < 10; i++) {
        colegiatura += 0.10;
    }
    IO.println(colegiatura);
    IO.println(colegiatura == 1.0);
}
```

```salida
0.9999999999999999
false
```

Diez veces diez centavos no dan un peso. `double` guarda los números en binario, y en binario `0.1` no se puede escribir exacto (igual que 1/3 en decimal es `0.333…`). Los errores son pequeñísimos, pero se acumulan y hacen fallar las comparaciones.

## `BigDecimal`: decimales exactos

```java title="Exacto.java"
void main() {
    BigDecimal colegiatura = BigDecimal.ZERO;
    BigDecimal diezCentavos = new BigDecimal("0.10");

    for (int i = 0; i < 10; i++) {
        colegiatura = colegiatura.add(diezCentavos);
    }
    IO.println(colegiatura);
    IO.println(colegiatura.compareTo(BigDecimal.ONE) == 0);
}
```

```salida
1.00
true
```

- **Créalo desde un texto**: `new BigDecimal("0.10")`. Si escribes `new BigDecimal(0.10)` (con un `double`), heredas el error del `double` y obtienes `0.1000000000000000055511151231257827…`. También sirve `BigDecimal.valueOf(0.10)`, que pasa por el texto del número.
- **Las operaciones son métodos**, no operadores: `add`, `subtract`, `multiply`, `divide`. No puedes usar `+` con `BigDecimal`.
- **Es inmutable**: `add` devuelve uno nuevo. Hay que guardarlo: `colegiatura = colegiatura.add(…)`.
- `BigDecimal.ZERO`, `ONE` y `TEN` son constantes listas.

## Escala y redondeo

Un `BigDecimal` recuerda cuántos decimales tiene: su **escala**. `1.00` tiene escala 2. Al dividir, a veces el resultado no termina nunca (10 / 3), y Java no puede guardar infinitos decimales, así que **tienes que decirle cuántos quieres y cómo redondear**:

```java title="Dividir.java"
void main() {
    List<BigDecimal> calificaciones = List.of(
        new BigDecimal("9.5"), new BigDecimal("8.0"), new BigDecimal("7.5"));

    BigDecimal suma = calificaciones.stream().reduce(BigDecimal.ZERO, BigDecimal::add);
    BigDecimal promedio = suma.divide(BigDecimal.valueOf(calificaciones.size()), 1, RoundingMode.HALF_UP);

    IO.println(suma);
    IO.println(promedio);

    try {
        suma.divide(BigDecimal.valueOf(3));
    } catch (ArithmeticException e) {
        IO.println("Error: " + e.getMessage());
    }

    IO.println(new BigDecimal("8.25").setScale(1, RoundingMode.HALF_UP));
    IO.println(new BigDecimal("8.25").setScale(1, RoundingMode.HALF_EVEN));
}
```

```salida
25.0
8.3
Error: Non-terminating decimal expansion; no exact representable decimal result.
8.3
8.2
```

- **`divide(divisor, escala, RoundingMode)`**: 25 / 3 = 8.333…, redondeado a **1 decimal** con `HALF_UP` da `8.3`.
- Sin escala, si la división no es exacta, lanza `ArithmeticException`. Es una protección: Java no redondea a escondidas.
- **`setScale(decimales, modo)`** ajusta los decimales de un número.
- **`RoundingMode.HALF_UP`** es el redondeo de la escuela (de 5 hacia arriba). **`HALF_EVEN`** (llamado "del banquero") redondea el 5 hacia el par más cercano, y se usa en finanzas porque reparte mejor los errores.
- **`reduce(BigDecimal.ZERO, BigDecimal::add)`** suma un *stream* de `BigDecimal`: empieza en cero y va sumando. Los `BigDecimal` no tienen `mapToDouble().sum()` porque eso volvería a `double`.

## Comparar: `compareTo`, no `equals`

```java title="Comparar.java"
void main() {
    BigDecimal a = new BigDecimal("9.5");
    BigDecimal b = new BigDecimal("9.50");

    IO.println(a.equals(b));
    IO.println(a.compareTo(b) == 0);
    IO.println(a.compareTo(new BigDecimal("6")) >= 0);
}
```

```salida
false
true
true
```

`equals` considera distintos `9.5` y `9.50` porque **su escala es distinta**. Para comparar valores, usa **`compareTo`**: `== 0` (iguales), `< 0` (menor), `> 0` (mayor).

> [!nota] Lo verás en la base de datos
>
> PostgreSQL tiene un tipo `numeric(4, 1)`: hasta 4 cifras, 1 de ellas decimal. Es perfecto para calificaciones como `9.5` o `10.0`, y en Java se lee justamente como `BigDecimal`. En el proyecto de la escuela, las calificaciones serán `BigDecimal`.

> [!resumen] En resumen
>
> `double` no es exacto; para dinero o decimales que deben cuadrar usa `BigDecimal`, creado desde texto (`new BigDecimal("0.10")`) o con `BigDecimal.valueOf`. Se opera con `add`, `subtract`, `multiply` y `divide(divisor, escala, RoundingMode)`, y es inmutable. `setScale` ajusta decimales. Compara con `compareTo`, no con `equals`.

> [!ejercicio] Practica
>
> 1. Calcula el total de una colegiatura de `1250.50` más un 16 % de IVA, redondeado a 2 decimales.
> 2. Reparte `1000.00` entre 3 hermanos con 2 decimales. ¿Cuánto sobra o falta? Ajusta el último pago para que la suma cuadre.
> 3. Escribe `BigDecimal promedio(List<BigDecimal> valores)` que devuelva el promedio con 1 decimal (o cero si está vacía).
> 4. Comprueba qué da `new BigDecimal(0.1)` y compáralo con `new BigDecimal("0.1")`.

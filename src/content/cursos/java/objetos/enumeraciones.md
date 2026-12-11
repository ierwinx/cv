---
titulo: "Enumeraciones"
resumen: "Modela un conjunto cerrado de opciones con `enum`: declarar los valores, usarlos en `switch` sin `default`, `values()`, `valueOf` y `name()`, y enums con atributos, constructor y métodos."
minutos: 12
orden: 8
---

En la escuela, un periodo de evaluación solo puede ser el primero, el segundo o el tercero. Un usuario del sistema es **dirección** o **docente**, nada más. Si guardas estas cosas como texto (`"docente"`), nada impide escribir `"docnete"` y que el error aparezca mucho después. Si las guardas como números (`1`, `2`, `3`), nadie sabe qué significa el `2`.

Para un conjunto **cerrado y conocido** de opciones, Java tiene las **enumeraciones**: `enum`.

## Declarar y usar un `enum`

```java title="Enum.java"
enum Rol {
    DIRECCION,
    DOCENTE
}

void main() {
    Rol rol = Rol.DOCENTE;
    IO.println(rol);

    if (rol == Rol.DOCENTE) {
        IO.println("Solo puede ver sus grupos");
    }
}
```

```salida
DOCENTE
Solo puede ver sus grupos
```

- `enum Rol { … }` declara un tipo nuevo cuyos **únicos valores posibles** son los que escribes dentro.
- Los valores se escriben en **mayúsculas**, como las constantes, y se usan con el nombre del tipo: `Rol.DOCENTE`.
- Una variable `Rol` **solo puede** valer `DIRECCION`, `DOCENTE` o `null`. `Rol.DOCNETE` no compila.
- Los enums sí se pueden comparar con `==`: cada valor existe una sola vez.

## `enum` y `switch`

Los enums y `switch` hacen una pareja perfecta. Y como el compilador conoce todos los valores posibles, en un `switch` que devuelve un valor **no hace falta `default`**:

```java title="EnumSwitch.java"
enum Periodo { PRIMERO, SEGUNDO, TERCERO }

String meses(Periodo p) {
    return switch (p) {
        case PRIMERO -> "septiembre a noviembre";
        case SEGUNDO -> "diciembre a marzo";
        case TERCERO -> "abril a julio";
    };
}

void main() {
    for (Periodo p : Periodo.values()) {
        IO.println(p + ": " + meses(p));
    }
}
```

```salida
PRIMERO: septiembre a noviembre
SEGUNDO: diciembre a marzo
TERCERO: abril a julio
```

Fíjate en dos detalles:

- Dentro del `switch` se escribe `case PRIMERO`, sin `Periodo.` delante.
- **No hay `default`**. Si algún día añades `CUARTO` al enum, el compilador marcará este `switch` como incompleto y te obligará a decidir qué hacer. Con `default`, el caso nuevo se colaría sin avisar. Por eso, con enums, **evita el `default`**.

## Métodos que traen todos los enums

```java title="EnumMetodos.java"
enum Periodo { PRIMERO, SEGUNDO, TERCERO }

void main() {
    IO.println(Arrays.toString(Periodo.values()));
    IO.println(Periodo.SEGUNDO.name());
    IO.println(Periodo.SEGUNDO.ordinal());

    Periodo p = Periodo.valueOf("TERCERO");
    IO.println(p);

    try {
        Periodo.valueOf("cuarto");
    } catch (IllegalArgumentException e) {
        IO.println("No existe: " + e.getMessage());
    }
}
```

```salida
[PRIMERO, SEGUNDO, TERCERO]
SEGUNDO
1
TERCERO
No existe: No enum constant EnumMetodos.Periodo.cuarto
```

| Método | Qué hace |
| --- | --- |
| `values()` | Un arreglo con todos los valores, en orden. |
| `name()` | El nombre exacto como texto (`"SEGUNDO"`). |
| `ordinal()` | Su posición, desde 0. No la guardes en ningún sitio: cambia si reordenas el enum. |
| `valueOf("…")` | Convierte un texto en el valor del enum. Lanza `IllegalArgumentException` si no existe (distingue mayúsculas). |

`name()` y `valueOf()` son justo lo que usarás para guardar un enum en la base de datos como texto y recuperarlo.

## Enums con datos y métodos

Un enum es una clase especial, así que sus valores pueden tener **atributos, un constructor y métodos**:

```java title="EnumConDatos.java"
enum Materia {
    MATEMATICAS("Matemáticas", 5),
    ESPANOL("Español", 5),
    CIENCIAS("Ciencias Naturales", 4),
    HISTORIA("Historia", 3),
    INGLES("Inglés", 3);

    private final String nombre;
    private final int horasPorSemana;

    Materia(String nombre, int horasPorSemana) {
        this.nombre = nombre;
        this.horasPorSemana = horasPorSemana;
    }

    String getNombre() {
        return nombre;
    }

    int getHorasPorSemana() {
        return horasPorSemana;
    }
}

void main() {
    int total = 0;
    for (Materia m : Materia.values()) {
        IO.println("%-20s %d h".formatted(m.getNombre(), m.getHorasPorSemana()));
        total += m.getHorasPorSemana();
    }
    IO.println("Total: " + total + " h a la semana");
}
```

```salida
Matemáticas          5 h
Español              5 h
Ciencias Naturales   4 h
Historia             3 h
Inglés               3 h
Total: 20 h a la semana
```

- Cada valor pasa sus datos entre paréntesis: `MATEMATICAS("Matemáticas", 5)`.
- Después del último valor va un **punto y coma**, y luego el resto de la clase.
- El constructor no lleva `public`: solo Java lo usa, para crear los valores al principio.

Así cada valor lleva consigo su información, y el nombre "bonito" (`"Ciencias Naturales"`) queda separado del identificador interno (`CIENCIAS`), que nunca debe cambiar.

> [!resumen] En resumen
>
> `enum Tipo { A, B, C }` define un tipo con un conjunto cerrado de valores, que se usan como `Tipo.A` y se comparan con `==`. En un `switch` que devuelve un valor no necesitan `default`, y así el compilador te avisa si añades uno nuevo. `values()`, `name()` y `valueOf()` convierten entre enums, listas y texto. Los valores pueden llevar datos con un constructor, atributos y métodos.

> [!ejercicio] Practica
>
> 1. Crea `enum DiaDeLaSemana` y un método `boolean esLaborable(DiaDeLaSemana d)` con un `switch`.
> 2. Pide un texto al usuario y conviértelo en `Periodo` con `valueOf(texto.strip().toUpperCase())`, atrapando el error si no existe.
> 3. Añade a `Materia` un método `boolean esTroncal()` que sea `true` para Matemáticas y Español.
> 4. Crea `enum Semaforo { VERDE, AMARILLO, ROJO }` con un método `Semaforo siguiente()`.

---
titulo: "Lambdas y referencias a métodos"
resumen: "Pasa comportamiento como si fuera un dato: la sintaxis de las lambdas, las interfaces funcionales de Java (`Predicate`, `Function`, `Consumer`, `Supplier`), referencias a métodos con `::` y ordenar listas con `Comparator`."
minutos: 16
orden: 3
---

Ya usaste dos veces algo con una flecha: `grupo.removeIf(a -> a.promedio() < 6)` y `mapa.forEach((grupo, total) -> …)`. Eso es una **lambda**: una función pequeña, sin nombre, escrita justo donde se necesita. Las lambdas permiten **pasar comportamiento como parámetro**, y son la base de los *streams* y de buena parte de Spring.

## El problema que resuelven

Imagina un método que filtra alumnos. Primero los aprobados; luego, los de un grupo; luego, los que tienen beca… Cada filtro sería un método casi idéntico, cambiando solo la condición del `if`. Lo ideal sería escribir **un** método de filtrar y **pasarle la condición**. Eso es lo que hace `removeIf`: el método sabe recorrer y quitar; tú le dices el criterio.

## La sintaxis

Una lambda es: **parámetros**, flecha **`->`** y **cuerpo**.

```java title="Sintaxis.java"
void main() {
    Predicate<Integer> esPar = n -> n % 2 == 0;
    Function<String, Integer> largo = texto -> texto.length();
    BinaryOperator<Double> promedio = (a, b) -> (a + b) / 2;
    Consumer<String> saludar = nombre -> {
        String mensaje = "Hola, " + nombre;
        IO.println(mensaje);
    };

    IO.println(esPar.test(4));
    IO.println(largo.apply("Historia"));
    IO.println(promedio.apply(8.0, 9.0));
    saludar.accept("Ana");
}
```

```salida
true
8
8.5
Hola, Ana
```

- **Un parámetro**: sin paréntesis, `n -> …`.
- **Varios** (o ninguno): con paréntesis, `(a, b) -> …`, `() -> …`.
- **Cuerpo de una expresión**: va después de la flecha y su valor se devuelve solo, sin `return`.
- **Cuerpo de varias líneas**: entre llaves, y con `return` si devuelve algo.
- Los tipos de los parámetros casi nunca se escriben: Java los deduce.

## Interfaces funcionales

¿Qué tipo tiene una lambda? Una lambda **implementa una interfaz que tiene un solo método abstracto**. A esas interfaces se les llama **funcionales**. Java trae las más comunes en el paquete `java.util.function`:

| Interfaz | Recibe | Devuelve | Su método | Para |
| --- | --- | --- | --- | --- |
| `Predicate<T>` | un `T` | `boolean` | `test` | Condiciones, filtros |
| `Function<T, R>` | un `T` | un `R` | `apply` | Transformar un dato en otro |
| `Consumer<T>` | un `T` | nada | `accept` | Hacer algo con un dato |
| `Supplier<T>` | nada | un `T` | `get` | Producir un dato cuando se pida |
| `BinaryOperator<T>` | dos `T` | un `T` | `apply` | Combinar dos datos |

No hace falta memorizarlas: lo importante es saber leer la firma de un método que recibe una. `removeIf(Predicate<? super E> filtro)` significa "dame una condición sobre cada elemento". (`? super E` es un detalle de genéricos que puedes leer simplemente como "elemento".)

### Escribir métodos que reciben lambdas

Tus métodos también pueden recibirlas. Aquí está el filtro único del principio:

```java title="Filtrar.java"
record Alumno(String nombre, String grupo, double promedio) {}

List<Alumno> filtrar(List<Alumno> alumnos, Predicate<Alumno> condicion) {
    List<Alumno> resultado = new ArrayList<>();
    for (Alumno a : alumnos) {
        if (condicion.test(a)) {
            resultado.add(a);
        }
    }
    return resultado;
}

void main() {
    List<Alumno> grupo = List.of(
        new Alumno("Ana", "3B", 9.2),
        new Alumno("Luis", "1A", 5.8),
        new Alumno("Sofía", "3B", 8.5));

    IO.println(filtrar(grupo, a -> a.promedio() >= 6));
    IO.println(filtrar(grupo, a -> a.grupo().equals("1A")));

    Predicate<Alumno> aprobado = a -> a.promedio() >= 6;
    Predicate<Alumno> del3B = a -> a.grupo().equals("3B");
    IO.println(filtrar(grupo, aprobado.and(del3B.negate())).size());
}
```

```salida
[Alumno[nombre=Ana, grupo=3B, promedio=9.2], Alumno[nombre=Sofía, grupo=3B, promedio=8.5]]
[Alumno[nombre=Luis, grupo=1A, promedio=5.8]]
0
```

Un solo método `filtrar` sirve para **cualquier** condición. Y como los `Predicate` son objetos, se pueden combinar: `and`, `or` y `negate`.

## Las lambdas ven las variables de alrededor

Una lambda puede usar variables del método donde se escribe, siempre que **no cambien** después (Java dice que deben ser *effectively final*, "finales en la práctica"):

```java title="Captura.java"
void main() {
    List<Double> calificaciones = new ArrayList<>(List.of(5.5, 7.0, 9.5, 6.0));
    double minima = 6.0;

    calificaciones.removeIf(c -> c < minima);
    IO.println(calificaciones);
}
```

```salida
[7.0, 9.5, 6.0]
```

Si más abajo escribieras `minima = 7;`, la lambda dejaría de compilar. Es una protección: así nunca hay dudas sobre qué valor vio la lambda.

## Referencias a métodos: `::`

Cuando una lambda solo llama a un método que ya existe, se puede escribir más corto con **`::`**:

| Lambda | Referencia a método |
| --- | --- |
| `a -> a.nombre()` | `Alumno::nombre` |
| `texto -> texto.toUpperCase()` | `String::toUpperCase` |
| `x -> IO.println(x)` | `IO::println` |
| `texto -> Integer.parseInt(texto)` | `Integer::parseInt` |
| `() -> new ArrayList<>()` | `ArrayList::new` |

```java title="Referencias.java"
void main() {
    List<String> nombres = new ArrayList<>(List.of("sofía", "ana", "luis"));

    nombres.replaceAll(String::toUpperCase);
    nombres.forEach(IO::println);
}
```

```salida
SOFÍA
ANA
LUIS
```

`replaceAll` aplica una función a cada elemento y lo reemplaza por el resultado. Ya habías visto una referencia a método en `Integer::sum` (dentro de `merge`) y en `Alumno::promedio` (dentro de `Comparator`).

## Ordenar con `Comparator` y lambdas

Con lo anterior, ordenar listas por cualquier criterio es una línea:

```java title="OrdenarLista.java"
record Alumno(String nombre, int grado, double promedio) {}

void main() {
    List<Alumno> grupo = new ArrayList<>(List.of(
        new Alumno("Sofía", 2, 8.5),
        new Alumno("Ana", 3, 9.2),
        new Alumno("Luis", 2, 9.2)));

    grupo.sort(Comparator.comparing(Alumno::nombre));
    grupo.forEach(a -> IO.println(a.nombre()));

    grupo.sort(Comparator.comparingDouble(Alumno::promedio).reversed()
            .thenComparing(Alumno::nombre));
    grupo.forEach(a -> IO.println(a.nombre() + " " + a.promedio()));
}
```

```salida
Ana
Luis
Sofía
Ana 9.2
Luis 9.2
Sofía 8.5
```

`lista.sort(comparador)` ordena la propia lista. `Comparator.comparing(…)` recibe una función que dice **por qué** ordenar; se encadena con `reversed()` y `thenComparing(…)`.

> [!consejo] Lambdas cortas
>
> Si una lambda pasa de dos o tres líneas, sácala a un método con nombre y usa una referencia (`this::esCandidatoABeca`). El nombre explica lo que hace mejor que el código.

> [!resumen] En resumen
>
> Una lambda (`x -> expresión` o `(a, b) -> { … }`) es una función sin nombre que implementa una interfaz funcional: `Predicate` (condición), `Function` (transformar), `Consumer` (hacer algo), `Supplier` (producir), `BinaryOperator` (combinar). Puede usar variables de alrededor si no cambian. `Clase::metodo` abrevia una lambda que solo llama a un método. Con `Comparator.comparing(…)` y `lista.sort` ordenas por cualquier criterio.

> [!ejercicio] Practica
>
> 1. Escribe `Function<Double, String> enLetra` que convierta una calificación en A, B, C, D o F, y aplícala a una lista con un bucle.
> 2. Escribe un método genérico `<T> int contar(List<T> lista, Predicate<T> condicion)` y úsalo para contar aprobados y reprobados.
> 3. Ordena una lista de palabras por su longitud y, si empatan, alfabéticamente.
> 4. Crea un `Supplier<Integer>` que devuelva un número al azar del 1 al 6 cada vez que llames a `get()`.

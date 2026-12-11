---
titulo: "Optional: valores que pueden faltar"
resumen: "`Optional` como alternativa a devolver `null`: crearlo con `of`, `ofNullable` y `empty`, sacar el valor con `orElse`, `orElseThrow` e `ifPresentOrElse`, transformarlo con `map` y `filter`, y cuándo usarlo y cuándo no."
minutos: 12
orden: 6
---

¿Qué debería devolver un método que busca un alumno por matrícula cuando **no lo encuentra**? En la libreta lanzabas una excepción. La alternativa clásica es devolver `null`, pero tiene un problema grave: nada en la firma del método avisa de que puede pasar, y quien lo llama se olvida de comprobarlo hasta que salta una `NullPointerException`.

`Optional` resuelve eso: es una **caja que puede contener un valor o estar vacía**, y la firma lo dice claramente.

## Devolver un `Optional`

```java title="Buscar.java"
record Alumno(String matricula, String nombre) {}

final List<Alumno> alumnos = List.of(new Alumno("A-001", "Ana"), new Alumno("A-002", "Luis"));

Optional<Alumno> buscar(String matricula) {
    return alumnos.stream()
            .filter(a -> a.matricula().equals(matricula))
            .findFirst();
}

void main() {
    Optional<Alumno> encontrado = buscar("A-002");
    Optional<Alumno> perdido = buscar("A-999");

    IO.println(encontrado.isPresent());
    IO.println(perdido.isEmpty());
    IO.println(encontrado.get().nombre());
}
```

```salida
true
true
Luis
```

`Optional<Alumno>` le grita a quien lo lee: **"puede que no haya alumno"**. No hay forma de usar el alumno sin abrir la caja antes. Los *streams* ya devuelven `Optional` en `findFirst`, `min` y `max`, como viste.

> [!aviso] `get()` sin comprobar es otro `null`
>
> `perdido.get()` lanza `NoSuchElementException`. Llamar a `get()` sin comprobar antes destruye la ventaja de `Optional`. Hay formas mucho mejores de sacar el valor.

## Sacar el valor bien

```java title="SacarValor.java"
record Alumno(String matricula, String nombre) {}

final List<Alumno> alumnos = List.of(new Alumno("A-001", "Ana"));

Optional<Alumno> buscar(String matricula) {
    return alumnos.stream().filter(a -> a.matricula().equals(matricula)).findFirst();
}

void main() {
    String nombre = buscar("A-999").map(Alumno::nombre).orElse("(sin nombre)");
    IO.println(nombre);

    buscar("A-001").ifPresentOrElse(
        a -> IO.println("Encontrado: " + a.nombre()),
        () -> IO.println("No existe"));

    try {
        Alumno a = buscar("A-999").orElseThrow(() -> new IllegalArgumentException("no existe A-999"));
    } catch (IllegalArgumentException e) {
        IO.println("Error: " + e.getMessage());
    }
}
```

```salida
(sin nombre)
Encontrado: Ana
Error: no existe A-999
```

| Método | Qué hace |
| --- | --- |
| `orElse(valor)` | El valor de dentro o, si está vacío, el que le das. |
| `orElseGet(() -> …)` | Igual, pero calcula el valor de repuesto solo si hace falta. |
| `orElseThrow(() -> excepción)` | El valor, o lanza tu excepción si está vacío. |
| `ifPresent(acción)` | Hace algo solo si hay valor. |
| `ifPresentOrElse(acción, otraAcción)` | Una cosa u otra. |
| `map(función)` | Transforma el valor de dentro, si lo hay (y si no, sigue vacío). |
| `filter(condición)` | Se vacía si el valor no cumple la condición. |

El patrón **`buscar(…).orElseThrow(…)`** lo usarás muchísimo en Spring: los repositorios de la base de datos devuelven `Optional`, y en el controlador lo conviertes en un "404, no encontrado" si está vacío.

## Crear un `Optional`

```java title="Crear.java"
void main() {
    Optional<String> conValor = Optional.of("Ana");
    Optional<String> vacio = Optional.empty();

    String apodo = null;
    Optional<String> quizas = Optional.ofNullable(apodo);

    IO.println(conValor + " " + vacio + " " + quizas);
}
```

```salida
Optional[Ana] Optional.empty Optional.empty
```

- `Optional.of(x)` cuando seguro hay valor (si `x` es `null`, lanza excepción).
- `Optional.empty()` para la caja vacía.
- `Optional.ofNullable(x)` convierte un valor que **puede** ser `null` (por ejemplo, uno que te da código antiguo) en un `Optional`.

## Cuándo usarlo

> [!consejo] `Optional` es para lo que devuelve un método
>
> Úsalo como **tipo de retorno** cuando un resultado puede no existir: buscar, el primero, el máximo. **No** lo uses en atributos, en parámetros ni dentro de colecciones (una `List<Optional<…>>` no tiene sentido: simplemente no metas lo que no existe). Para colecciones, devuelve una lista vacía, nunca `null` ni `Optional`.

> [!resumen] En resumen
>
> `Optional<T>` es una caja con un valor o vacía, y avisa en la firma de que el resultado puede faltar. Se crea con `of`, `empty` u `ofNullable`. Para sacar el valor usa `orElse`, `orElseThrow`, `ifPresent` o `ifPresentOrElse`, y para transformarlo `map` y `filter`; evita `get()`. Úsalo como tipo de retorno de métodos que buscan.

> [!ejercicio] Practica
>
> 1. Escribe `Optional<Double> promedio(List<Double> calificaciones)` que esté vacío si la lista está vacía.
> 2. Busca en una lista el primer alumno con promedio menor que 6 e imprime su nombre o "Todos aprobaron".
> 3. Escribe `Optional<Integer> aEntero(String texto)` que devuelva vacío si el texto no es un número (atrapa la `NumberFormatException`).
> 4. Encadena `map` para obtener la longitud del nombre de un alumno buscado, o 0 si no existe.

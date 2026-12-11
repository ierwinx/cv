---
titulo: "Tipos sellados y patrones"
resumen: "Cierra la lista de tipos que pueden implementar una interfaz con `sealed` y `permits`, pregunta el tipo de un objeto con `instanceof` y patrones, y trata cada caso con un `switch` exhaustivo que desarma records."
minutos: 16
orden: 11
---

Una interfaz normal está abierta: cualquiera puede implementarla mañana. A veces quieres justo lo contrario. Piensa en el resultado de registrar una calificación: o se **guardó**, o los datos eran **inválidos**, o el alumno **no existe**. No hay más opciones, y quieres que el compilador te obligue a tratar las tres. Para eso están los tipos **sellados** y los **patrones**.

## `instanceof` con patrón

Primero, una herramienta: preguntar de qué tipo es un objeto. `instanceof` responde con un `boolean` y, si escribes un nombre después, **guarda el objeto ya convertido** a ese tipo:

```java title="Instanceof.java"
record Alumno(String nombre, int grado) {}
record Docente(String nombre, String materia) {}

String describir(Object persona) {
    if (persona instanceof Alumno a) {
        return a.nombre() + " va en " + a.grado() + ".º";
    } else if (persona instanceof Docente d) {
        return d.nombre() + " da " + d.materia();
    }
    return "desconocido";
}

void main() {
    IO.println(describir(new Alumno("Ana", 3)));
    IO.println(describir(new Docente("Marta", "Historia")));
    IO.println(describir("un texto"));
}
```

```salida
Ana va en 3.º
Marta da Historia
desconocido
```

`persona instanceof Alumno a` hace dos cosas: comprueba si `persona` es un `Alumno` y, si lo es, crea la variable `a` de tipo `Alumno` para usarla dentro del `if`. A esto se le llama **patrón de tipo**. (`Object` es el tipo más general de todos: acepta cualquier objeto.)

## `switch` con patrones

La cadena de `if`–`instanceof` se puede escribir mucho mejor con `switch`:

```java title="SwitchPatrones.java"
record Alumno(String nombre, int grado) {}
record Docente(String nombre, String materia) {}

String describir(Object persona) {
    return switch (persona) {
        case Alumno a when a.grado() == 6 -> a.nombre() + " está en su último año";
        case Alumno a -> a.nombre() + " va en " + a.grado() + ".º";
        case Docente d -> d.nombre() + " da " + d.materia();
        default -> "desconocido";
    };
}

void main() {
    IO.println(describir(new Alumno("Ana", 3)));
    IO.println(describir(new Alumno("Luis", 6)));
    IO.println(describir(new Docente("Marta", "Historia")));
}
```

```salida
Ana va en 3.º
Luis está en su último año
Marta da Historia
```

- Cada `case` es un patrón de tipo: `case Alumno a`.
- **`when`** añade una condición extra al caso. Los casos se revisan en orden, por eso el más específico (`when a.grado() == 6`) va antes.
- Como `Object` puede ser cualquier cosa, hace falta `default`. Ahí es donde entran los tipos sellados.

## `sealed`: una lista cerrada de tipos

Una interfaz **`sealed`** ("sellada") dice exactamente **quiénes** pueden implementarla, con **`permits`**:

```java title="Sellado.java"
sealed interface Resultado permits Guardada, Invalida, AlumnoInexistente {}

record Guardada(String alumno, double valor) implements Resultado {}
record Invalida(String motivo) implements Resultado {}
record AlumnoInexistente(String matricula) implements Resultado {}

Resultado registrar(String matricula, double valor) {
    if (!matricula.startsWith("A-")) {
        return new AlumnoInexistente(matricula);
    }
    if (valor < 0 || valor > 10) {
        return new Invalida("la calificación debe estar entre 0 y 10");
    }
    return new Guardada(matricula, valor);
}

String mensaje(Resultado r) {
    return switch (r) {
        case Guardada g -> "✅ Guardado " + g.valor() + " para " + g.alumno();
        case Invalida i -> "⚠️ " + i.motivo();
        case AlumnoInexistente x -> "❓ No existe el alumno " + x.matricula();
    };
}

void main() {
    IO.println(mensaje(registrar("A-001", 9.5)));
    IO.println(mensaje(registrar("A-001", 12)));
    IO.println(mensaje(registrar("Z-999", 8)));
}
```

```salida
✅ Guardado 9.5 para A-001
⚠️ la calificación debe estar entre 0 y 10
❓ No existe el alumno Z-999
```

Ahora el compilador **sabe** que un `Resultado` solo puede ser uno de esos tres. Por eso:

- **El `switch` no necesita `default`**: cubre todos los casos posibles. Se dice que es **exhaustivo**.
- **Si mañana añades un cuarto tipo** a `permits` (por ejemplo, `PeriodoCerrado`), todos los `switch` que no lo traten **dejarán de compilar**. El compilador te lleva de la mano a cada sitio que hay que actualizar.

Esta combinación (interfaz sellada + records + `switch`) es una de las herramientas más potentes del Java moderno para modelar situaciones con varios casos. Cada caso lleva sus propios datos: `Guardada` tiene alumno y valor; `Invalida`, solo el motivo.

> [!nota] Sellado frente a excepciones
>
> Podrías resolver lo mismo lanzando excepciones para los casos de error. Las dos formas son válidas. Los resultados sellados encajan cuando todos los casos son **normales y esperados** (que un alumno no exista no es raro) y quieres que quien llama los trate todos. Las excepciones, cuando algo **no debería pasar** o no se puede manejar ahí mismo.

## Desarmar records en el patrón

Un patrón puede además **abrir el record** y sacar sus componentes directamente. Se llama **patrón de record**:

```java title="PatronRecord.java"
sealed interface Figura permits Circulo, Rectangulo {}
record Circulo(double radio) implements Figura {}
record Rectangulo(double ancho, double alto) implements Figura {}

double area(Figura f) {
    return switch (f) {
        case Circulo(double r) -> Math.PI * r * r;
        case Rectangulo(double w, double h) when w == h -> w * w;
        case Rectangulo(double w, double h) -> w * h;
    };
}

void main() {
    IO.println("%.2f".formatted(area(new Circulo(1))));
    IO.println(area(new Rectangulo(3, 3)));
    IO.println(area(new Rectangulo(2, 5)));
}
```

```salida
3.14
9.0
10.0
```

`case Circulo(double r)` comprueba que sea un `Circulo` **y** saca su radio en `r`, todo de una vez. Puedes usar `var` en lugar del tipo: `case Rectangulo(var w, var h)`. También funciona con `instanceof`: `if (f instanceof Circulo(var r)) { … }`.

> [!resumen] En resumen
>
> `x instanceof Tipo t` comprueba el tipo y crea la variable `t` ya convertida. `switch` acepta patrones de tipo (`case Alumno a ->`), condiciones con `when` y patrones de record que sacan los componentes (`case Circulo(var r) ->`). Una interfaz `sealed … permits A, B, C` cierra la lista de implementaciones, y entonces el `switch` es exhaustivo sin `default` y el compilador te avisa si aparece un caso nuevo.

> [!ejercicio] Practica
>
> 1. Añade `record Triangulo(double base, double altura)` a `Figura`. ¿Qué pasa al compilar antes de tocar `area`? Arréglalo.
> 2. Modela `sealed interface Pago permits Efectivo, Tarjeta, Transferencia` con datos distintos en cada uno y un método que describa cada pago.
> 3. Añade a `Resultado` el caso `PeriodoCerrado(int periodo)` y haz que `registrar` lo devuelva para el periodo 1.
> 4. Escribe con `switch` y `when` un método que clasifique una `Calificacion(String materia, double valor)` en "excelente", "aprobada" o "reprobada".

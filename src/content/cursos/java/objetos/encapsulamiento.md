---
titulo: "Encapsulamiento: private y public"
resumen: "Protege los datos de tus objetos: atributos `private`, métodos `public` para leerlos (*getters*) y cambiarlos con reglas, los cuatro niveles de acceso de Java y por qué los *setters* para todo no son buena idea."
minutos: 14
orden: 4
---

Con un constructor que valida, un `Alumno` nace correcto. Pero nada impide que, una línea después, alguien haga esto:

```java
ana.promedio = 47;
```

Toda la validación del constructor no sirve de nada si cualquiera puede cambiar los atributos directamente. La solución es **esconderlos**, y dejar que solo la propia clase los toque. Eso se llama **encapsulamiento**.

## `private`: solo la clase

Un atributo **`private`** solo se puede usar **dentro de su clase**. Desde otra clase, ni se lee ni se escribe. Para que el resto del programa pueda trabajar con el objeto, la clase ofrece métodos **`public`**.

Para verlo de verdad necesitas **dos clases en dos archivos**, como en un proyecto real. Crea una carpeta `encapsulamiento` y, dentro, el archivo de la clase:

```java title="CuentaEscolar.java"
class CuentaEscolar {
    private final String alumno;
    private double saldo;

    CuentaEscolar(String alumno) {
        this.alumno = alumno;
    }

    public String getAlumno() {
        return alumno;
    }

    public double getSaldo() {
        return saldo;
    }

    public void depositar(double cantidad) {
        if (cantidad <= 0) {
            throw new IllegalArgumentException("el depósito debe ser positivo");
        }
        saldo += cantidad;
    }

    public void pagar(double cantidad) {
        if (cantidad > saldo) {
            throw new IllegalStateException("saldo insuficiente: hay " + saldo);
        }
        saldo -= cantidad;
    }
}
```

Y en la misma carpeta, el programa que la usa:

```java title="Principal.java" usa="CuentaEscolar.java"
void main() {
    var cuenta = new CuentaEscolar("Ana");
    cuenta.depositar(500);
    cuenta.pagar(120);
    IO.println(cuenta.getAlumno() + " tiene " + cuenta.getSaldo());

    try {
        cuenta.pagar(1000);
    } catch (IllegalStateException e) {
        IO.println("No se pudo: " + e.getMessage());
    }
}
```

```consola
$ java Principal.java
Ana tiene 380.0
No se pudo: saldo insuficiente: hay 380.0
```

Al ejecutar `java Principal.java`, Java ve que usas `CuentaEscolar`, encuentra `CuentaEscolar.java` en la misma carpeta y lo compila también. Así funcionan los programas de varios archivos sin herramientas extra.

Ahora intenta hacer trampa desde otro archivo de la misma carpeta:

```java title="Trampa.java" usa="CuentaEscolar.java" falla
void main() {
    var cuenta = new CuentaEscolar("Ana");
    cuenta.saldo = 1_000_000;
}
```

```consola
$ java Trampa.java
Trampa.java:3: error: saldo has private access in CuentaEscolar
    cuenta.saldo = 1_000_000;
          ^
1 error
error: compilation failed
```

La única forma de cambiar el saldo es `depositar` o `pagar`, que siempre comprueban las reglas. La clase **garantiza** que el saldo nunca es negativo, pase lo que pase fuera.

> [!aviso] Dentro de un mismo archivo, `private` no te protege de ti
>
> Si declaras la clase en el mismo archivo que `void main()`, como en las lecciones anteriores, `main` **sí** puede tocar sus atributos privados: Java considera que todo lo que está dentro del mismo archivo es "de la casa". `private` separa **clases de archivos distintos**, que es como se organiza cualquier proyecto real. Por eso, a partir de ahora, las clases importantes irán en su propio archivo.

## *Getters*: leer sin poder cambiar

Un método que solo devuelve un atributo se llama ***getter*** ("obtenedor") y, por convención, se nombra **`get` + el atributo**: `getSaldo()`, `getAlumno()`. Para los `boolean` se usa `is`: `isActivo()`. Muchas herramientas, Spring y Thymeleaf entre ellas, dependen de esta convención para encontrar los datos de tus objetos, así que sigue el patrón al pie de la letra.

## *Setters*: con cuidado

Un método que cambia un atributo se llama ***setter*** y se nombra `set` + el atributo:

```java
public void setNombre(String nombre) {
    if (nombre == null || nombre.isBlank()) {
        throw new IllegalArgumentException("el nombre es obligatorio");
    }
    this.nombre = nombre.strip();
}
```

Un *setter* tiene sentido cuando cambiar ese dato es algo normal (corregir un nombre) y puede validar. Pero **no escribas un *getter* y un *setter* para cada atributo por costumbre**: un `setSaldo(double)` público destruiría todo lo que acabas de lograr. Piensa qué **operaciones** tienen sentido (`depositar`, `pagar`) y ofrece esas.

> [!nota] Los editores generan *getters* y *setters*
>
> IntelliJ IDEA (<kbd>⌘</kbd> + <kbd>N</kbd> en Mac, <kbd>Alt</kbd> + <kbd>Insert</kbd> en Windows → **Getter and Setter**) y VS Code (clic derecho → **Source Action**) los escriben por ti. Es cómodo, pero elige cuáles generas.

## Los cuatro niveles de acceso

Java tiene cuatro niveles de visibilidad, de más cerrado a más abierto:

| Modificador | Se puede usar desde… |
| --- | --- |
| `private` | Solo la misma clase. |
| *(ninguno)* | Las clases del mismo **paquete** (la misma carpeta). Se llama acceso de paquete. |
| `protected` | El mismo paquete y las clases que heredan de esta (lo verás en herencia). |
| `public` | Cualquier sitio. |

Los paquetes los verás en el módulo de proyectos. Hasta ahora, como todo estaba en un mismo archivo, el acceso de paquete (sin escribir nada) era suficiente. A partir de aquí, sigue la regla de oro:

> [!consejo] Lo más cerrado posible
>
> **Atributos, siempre `private`.** Métodos, `public` solo los que otras clases necesitan usar; el resto, `private`. Es fácil abrir algo más tarde, pero cerrarlo cuando otros ya lo usan es muy difícil.

## Métodos privados como ayuda

Los métodos también pueden ser `private`: son piezas internas que la clase usa pero que no le interesan a nadie más.

```java title="MetodoPrivado.java"
class Boleta {
    private final String alumno;
    private final double[] calificaciones;

    Boleta(String alumno, double... calificaciones) {
        this.alumno = alumno;
        this.calificaciones = calificaciones.clone();
    }

    public String resumen() {
        return "%s: promedio %.1f, %s".formatted(alumno, promedio(), aprobada() ? "aprobada" : "reprobada");
    }

    private double promedio() {
        double suma = 0;
        for (double c : calificaciones) {
            suma += c;
        }
        return suma / calificaciones.length;
    }

    private boolean aprobada() {
        return promedio() >= 6;
    }
}

void main() {
    IO.println(new Boleta("Ana", 9, 8.5, 10).resumen());
    IO.println(new Boleta("Beto", 5, 6, 5.5).resumen());
}
```

```salida
Ana: promedio 9.2, aprobada
Beto: promedio 5.5, reprobada
```

¿Viste el **`.clone()`** del constructor? Los arreglos se pasan por referencia: si guardaras el arreglo que te dan tal cual, quien lo creó podría cambiar las calificaciones de la boleta desde fuera. `clone()` guarda una **copia** propia. Es otro detalle del encapsulamiento: no dejes que entren ni salgan referencias a tus datos internos.

> [!resumen] En resumen
>
> Encapsular es esconder los datos (`private`) y ofrecer métodos (`public`) que los usan respetando las reglas. Los *getters* (`getX`, `isX`) leen; los *setters* (`setX`) cambian, pero solo escríbelos cuando cambiar el dato tenga sentido, y valida dentro. Los niveles son `private`, paquete, `protected` y `public`: usa siempre el más cerrado posible.

> [!ejercicio] Practica
>
> 1. Encapsula la clase `Libro`: atributos `private`, *getters* para todo y ningún *setter*.
> 2. Crea una clase `Termostato` con una temperatura `private` y los métodos `subir()` y `bajar()`, que nunca dejen pasar de 30 ni bajar de 15.
> 3. Escribe una clase `Inscripcion` con un cupo máximo y un contador de inscritos `private`, y un método `inscribir()` que lance `IllegalStateException` cuando no haya lugar.
> 4. Con `Libro.java` y `Principal.java` en archivos separados, intenta leer un atributo `private` desde `main`. ¿Qué dice el error? Luego prueba lo mismo con todo en un solo archivo.

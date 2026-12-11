---
titulo: "Herencia"
resumen: "Crea una clase a partir de otra con `extends`, llama al constructor del padre con `super`, sobrescribe métodos con `@Override`, usa `protected`, clases `abstract` y `final`, y la clase `Object` de la que desciende todo."
minutos: 15
orden: 9
---

En una escuela hay alumnos y docentes. Los dos son **personas**: tienen nombre, apellidos y correo. Pero cada uno tiene además lo suyo: el alumno, su matrícula y grado; el docente, su número de empleado. Repetir nombre, apellidos y correo en las dos clases es duplicar código. La **herencia** permite escribirlo una vez.

## `extends`: una clase a partir de otra

```java title="Herencia.java"
class Persona {
    protected final String nombre;
    protected final String apellidos;

    Persona(String nombre, String apellidos) {
        this.nombre = nombre;
        this.apellidos = apellidos;
    }

    String nombreCompleto() {
        return nombre + " " + apellidos;
    }

    String presentacion() {
        return "Soy " + nombreCompleto();
    }
}

class Alumno extends Persona {
    private final int grado;

    Alumno(String nombre, String apellidos, int grado) {
        super(nombre, apellidos);
        this.grado = grado;
    }

    @Override
    String presentacion() {
        return super.presentacion() + " y voy en " + grado + ".º";
    }
}

class Docente extends Persona {
    private final String materia;

    Docente(String nombre, String apellidos, String materia) {
        super(nombre, apellidos);
        this.materia = materia;
    }

    @Override
    String presentacion() {
        return "Soy " + nombre + ", doy " + materia;
    }
}

void main() {
    var ana = new Alumno("Ana", "Pérez", 3);
    var marta = new Docente("Marta", "Ruiz", "Historia");

    IO.println(ana.nombreCompleto());
    IO.println(ana.presentacion());
    IO.println(marta.presentacion());
}
```

```salida
Ana Pérez
Soy Ana Pérez y voy en 3.º
Soy Marta, doy Historia
```

- **`class Alumno extends Persona`**: `Alumno` **hereda** de `Persona`. Tiene todo lo de `Persona` (atributos y métodos) más lo suyo. `Persona` es la **superclase** (o clase padre) y `Alumno`, la **subclase** (o clase hija).
- **`ana.nombreCompleto()`** funciona aunque `Alumno` no lo declara: lo heredó.
- **`super(nombre, apellidos)`** llama al constructor del padre. Tiene que ser la primera instrucción del constructor hijo, porque primero se construye "la parte de persona" del objeto.
- **`@Override`** indica que `Alumno` **reemplaza** (sobrescribe) un método que heredó. Cuando llamas a `presentacion()` sobre un alumno, se ejecuta la versión de `Alumno`.
- **`super.presentacion()`** llama a la versión del padre desde dentro de la nueva, para ampliarla en lugar de repetirla.
- **`protected`** permite que las subclases usen el atributo (`Docente` usa `nombre` directamente) sin hacerlo público para todo el mundo.

## Una variable del tipo padre

Un alumno **es una** persona. Por eso una variable de tipo `Persona` puede guardar un `Alumno` o un `Docente`:

```java title="Polimorfismo.java"
class Persona {
    final String nombre;

    Persona(String nombre) {
        this.nombre = nombre;
    }

    String rol() {
        return "persona";
    }
}

class Alumno extends Persona {
    Alumno(String nombre) {
        super(nombre);
    }

    @Override
    String rol() {
        return "alumno";
    }
}

class Docente extends Persona {
    Docente(String nombre) {
        super(nombre);
    }

    @Override
    String rol() {
        return "docente";
    }
}

void main() {
    Persona[] escuela = {new Alumno("Ana"), new Docente("Marta"), new Alumno("Luis")};

    for (Persona p : escuela) {
        IO.println(p.nombre + " es " + p.rol());
    }
}
```

```salida
Ana es alumno
Marta es docente
Luis es alumno
```

El bucle trata a todos como `Persona`, pero `p.rol()` ejecuta **la versión del objeto real**. Esto se llama **polimorfismo** ("muchas formas"): el mismo mensaje, `rol()`, produce respuestas distintas según quién lo recibe. El código que recorre la escuela no necesita saber qué tipos de persona existen.

## Clases abstractas

En la escuela, nadie es "solo una persona": todo el mundo es alumno o docente. Una clase **`abstract`** no se puede instanciar con `new`; existe solo para que otras hereden de ella. Y puede declarar **métodos abstractos**: sin cuerpo, que cada subclase **está obligada** a escribir:

```java title="Abstracta.java"
abstract class Persona {
    final String nombre;

    Persona(String nombre) {
        this.nombre = nombre;
    }

    abstract String rol();

    String etiqueta() {
        return nombre + " (" + rol() + ")";
    }
}

class Alumno extends Persona {
    Alumno(String nombre) {
        super(nombre);
    }

    @Override
    String rol() {
        return "alumno";
    }
}

void main() {
    Persona p = new Alumno("Ana");
    IO.println(p.etiqueta());
}
```

```salida
Ana (alumno)
```

`new Persona("X")` ya no compila (`Persona is abstract; cannot be instantiated`), y una subclase que olvide escribir `rol()` tampoco. Fíjate en que `etiqueta()`, escrito en la clase abstracta, llama a `rol()`, que todavía no existe: cada subclase lo completará.

## `final`: prohibido heredar

Si marcas una clase como **`final`**, nadie puede heredar de ella. `String` es `final`, por ejemplo: así nadie puede crear un "texto raro" que se comporte distinto. Un método `final` no se puede sobrescribir. Los records y los enums son `final` automáticamente.

## `Object`: el padre de todos

Toda clase que no dice `extends` hereda, sin escribirlo, de **`Object`**. Por eso cualquier objeto tiene `toString()`, `equals()` y `hashCode()`: vienen de `Object`, y cuando escribes `@Override public String toString()` estás sobrescribiendo el de `Object`. Ahora entiendes por qué hace falta el `@Override` y el `public` (en `Object`, `toString` es `public`, y al sobrescribir no se puede hacer más cerrado).

> [!aviso] La herencia, con moderación
>
> La herencia une mucho dos clases: cualquier cambio en la superclase afecta a todas las hijas. Úsala solo cuando de verdad "un X **es un** Y" (un alumno es una persona). Si solo quieres reutilizar código, normalmente es mejor que una clase **tenga** a la otra como atributo (composición), o usar una **interfaz**, que verás en la siguiente lección. Java solo permite heredar de **una** clase.

> [!resumen] En resumen
>
> `class Hija extends Padre` hereda atributos y métodos. El constructor hijo llama al del padre con `super(…)` y un método se reemplaza con `@Override` (puedes llamar al original con `super.metodo()`). Una variable del tipo padre puede guardar cualquier hija, y cada objeto responde con su propia versión: eso es polimorfismo. `abstract` impide instanciar y obliga a completar métodos; `final` impide heredar. Todas las clases descienden de `Object`.

> [!ejercicio] Practica
>
> 1. Crea `abstract class Figura` con `abstract double area()` y las subclases `Circulo` y `Rectangulo`. Suma las áreas de un arreglo de figuras.
> 2. Añade a `Persona` un método `String correo()` que construya `nombre.apellidos@escuela.edu` en minúsculas, y úsalo desde `Alumno` y `Docente`.
> 3. Crea `class Director extends Docente` que sobrescriba `presentacion()` usando `super.presentacion()`.
> 4. Intenta heredar de `String`. ¿Qué dice el compilador?

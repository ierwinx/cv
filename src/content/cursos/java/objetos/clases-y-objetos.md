---
titulo: "Tu primera clase"
resumen: "Qué es una clase y qué es un objeto, cómo declarar una clase con atributos, crear objetos con `new`, leer y cambiar sus atributos con el punto, y por qué esto ordena tus datos."
minutos: 14
orden: 1
---

Piensa en cómo guardarías los datos de un alumno con lo que sabes hasta ahora:

```java
String nombre = "Ana";
int grado = 3;
char grupo = 'B';
double promedio = 9.2;
```

Funciona para uno. Pero con 30 alumnos necesitarías cuatro arreglos paralelos (`nombres`, `grados`, `grupos`, `promedios`) y cuidar que la posición 7 de cada uno sea siempre la misma persona. Al ordenar uno, tendrías que ordenar los otros tres igual. Es muy fácil equivocarse.

Lo que de verdad quieres decirle a Java es: **"existe una cosa llamada alumno, que tiene nombre, grado, grupo y promedio"**. Eso es una **clase**.

## Clase y objeto

- Una **clase** es un **molde**: describe qué datos tiene algo y qué sabe hacer. `Alumno` es una clase.
- Un **objeto** es **una cosa concreta hecha con ese molde**: Ana, de 3.º B, es un objeto de la clase `Alumno`; Luis es otro. También se les llama **instancias** de la clase.

Una clase es, por tanto, **un tipo nuevo** que inventas tú, igual que `String` o `Random`, pero hecho a la medida de tu programa.

## Declarar una clase

```java title="PrimeraClase.java"
class Alumno {
    String nombre;
    int grado;
    char grupo;
    double promedio;
}

void main() {
    Alumno ana = new Alumno();
    ana.nombre = "Ana";
    ana.grado = 3;
    ana.grupo = 'B';
    ana.promedio = 9.2;

    Alumno luis = new Alumno();
    luis.nombre = "Luis";
    luis.grado = 2;
    luis.grupo = 'A';
    luis.promedio = 7.8;

    IO.println(ana.nombre + " (" + ana.grado + "." + ana.grupo + "): " + ana.promedio);
    IO.println(luis.nombre + " (" + luis.grado + "." + luis.grupo + "): " + luis.promedio);
}
```

```salida
Ana (3.B): 9.2
Luis (2.A): 7.8
```

Por partes:

- **`class Alumno { … }`** declara la clase. Su nombre va en *PascalCase*, como los archivos: `Alumno`, `Calificacion`, `GrupoEscolar`.
- Las variables de dentro (`nombre`, `grado`…) son sus **atributos** (también llamados **campos**). Cada objeto tendrá **los suyos**.
- **`new Alumno()`** crea un objeto nuevo de la clase. `new` reserva memoria para él y lo prepara.
- `Alumno ana = …` guarda el objeto en una variable **de tipo `Alumno`**.
- **El punto** accede a los atributos de un objeto concreto: `ana.nombre` es el nombre de Ana; `luis.nombre`, el de Luis. Son variables distintas.

```texto
        ana                         luis
 ┌──────────────────┐       ┌──────────────────┐
 │ nombre   "Ana"   │       │ nombre   "Luis"  │
 │ grado    3       │       │ grado    2       │
 │ grupo    'B'     │       │ grupo    'A'     │
 │ promedio 9.2     │       │ promedio 7.8     │
 └──────────────────┘       └──────────────────┘
     un objeto Alumno           otro objeto Alumno
```

## Valores iniciales

Si no le das valor a un atributo, Java le pone uno por defecto, igual que en los arreglos creados con `new`: `0` para números, `false` para `boolean`, `'\u0000'` (un carácter vacío) para `char` y `null` para referencias como `String`.

```java title="PorDefecto.java"
class Alumno {
    String nombre;
    int grado;
    double promedio;
}

void main() {
    Alumno nuevo = new Alumno();
    IO.println(nuevo.nombre);
    IO.println(nuevo.grado);
    IO.println(nuevo.promedio);
}
```

```salida
null
0
0.0
```

Un alumno con nombre `null` es un objeto a medio hacer, y es fácil olvidarse de rellenar algo. En dos lecciones aprenderás a **obligar** a dar los datos al crear el objeto, con los constructores.

## Objetos en arreglos (y en todas partes)

Como `Alumno` es un tipo, lo puedes usar donde usarías cualquier otro: en arreglos, como parámetro de un método o como valor devuelto. Se acabaron los arreglos paralelos:

```java title="Grupo.java"
class Alumno {
    String nombre;
    double promedio;
}

void main() {
    Alumno[] grupo = {
        nuevoAlumno("Ana", 9.2),
        nuevoAlumno("Luis", 7.8),
        nuevoAlumno("Sofía", 8.5),
    };

    Alumno mejor = grupo[0];
    for (Alumno a : grupo) {
        if (a.promedio > mejor.promedio) {
            mejor = a;
        }
    }
    IO.println("Mejor promedio: " + mejor.nombre + " con " + mejor.promedio);
}

Alumno nuevoAlumno(String nombre, double promedio) {
    Alumno a = new Alumno();
    a.nombre = nombre;
    a.promedio = promedio;
    return a;
}
```

```salida
Mejor promedio: Ana con 9.2
```

Cada elemento del arreglo es un alumno **completo**. Si ordenaras el arreglo, cada nombre seguiría pegado a su promedio, porque están en el mismo objeto.

## ¿Dónde va la clase?

En estos ejemplos, la clase está en el mismo archivo que `void main()`, arriba o abajo (el orden no importa). Es cómodo para aprender. En los proyectos reales, **cada clase va en su propio archivo**, con el mismo nombre (`Alumno.java`), y los archivos se organizan en carpetas. Lo harás en el módulo de proyectos y Gradle, y en Spring Boot lo verás en cada lección.

> [!nota] Programación orientada a objetos
>
> Organizar un programa alrededor de clases y objetos se llama **programación orientada a objetos** (POO). Java fue diseñado desde el principio para ella. La idea central es juntar **los datos** y **las operaciones** que trabajan con esos datos. Hoy has visto la primera mitad; en la siguiente lección verás la segunda.

> [!resumen] En resumen
>
> Una clase es un molde que define un tipo nuevo con sus atributos: `class Alumno { String nombre; double promedio; }`. Un objeto es una instancia concreta, creada con `new Alumno()`. Con el punto accedes a los atributos de cada objeto (`ana.nombre`). Los atributos sin valor empiezan en 0, `false` o `null`. Los objetos se usan como cualquier tipo: en arreglos, parámetros y resultados.

> [!ejercicio] Practica
>
> 1. Crea una clase `Libro` con `titulo`, `autor` y `paginas`. Crea dos libros e imprime cuál tiene más páginas.
> 2. Crea un arreglo de 4 objetos `Producto` (nombre y precio) y calcula el precio total.
> 3. Escribe un método `void imprimir(Alumno a)` que muestre un alumno con formato, y úsalo con un `for-each`.
> 4. Crea un alumno sin darle nombre e intenta imprimir `alumno.nombre.length()`. ¿Qué excepción aparece y por qué?

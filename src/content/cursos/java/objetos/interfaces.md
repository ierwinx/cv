---
titulo: "Interfaces"
resumen: "Describe lo que un tipo sabe hacer sin decir cómo: declarar una `interface`, implementarla con `implements`, implementar varias a la vez, métodos `default`, y por qué programar contra interfaces es la base de Spring."
minutos: 15
orden: 10
---

La herencia dice **qué es** algo: un alumno *es una* persona. Una **interfaz** dice **qué sabe hacer**: algo *se puede exportar a PDF*, *se puede notificar*, *se puede guardar*. Cosas muy distintas pueden compartir una capacidad sin ser parientes. Las interfaces están en todas partes en Java y son la pieza central de cómo funciona Spring.

## Declarar e implementar una interfaz

```java title="Interfaz.java"
interface Notificador {
    void enviar(String destinatario, String mensaje);
}

class NotificadorPorCorreo implements Notificador {
    @Override
    public void enviar(String destinatario, String mensaje) {
        IO.println("📧 A " + destinatario + "@escuela.edu: " + mensaje);
    }
}

class NotificadorPorSms implements Notificador {
    @Override
    public void enviar(String destinatario, String mensaje) {
        IO.println("📱 SMS a " + destinatario + ": " + mensaje);
    }
}

void avisarBoleta(Notificador notificador, String alumno) {
    notificador.enviar(alumno, "Tu boleta ya está disponible");
}

void main() {
    avisarBoleta(new NotificadorPorCorreo(), "ana");
    avisarBoleta(new NotificadorPorSms(), "luis");
}
```

```salida
📧 A ana@escuela.edu: Tu boleta ya está disponible
📱 SMS a luis: Tu boleta ya está disponible
```

- **`interface Notificador`** declara un tipo que solo tiene **la firma** de sus métodos: nombre, parámetros y tipo de retorno, sin cuerpo. Es un **contrato**: "quien sea un `Notificador` sabe `enviar`".
- **`class … implements Notificador`** firma el contrato: la clase **debe** escribir todos los métodos de la interfaz, o no compila.
- Los métodos de una interfaz son **públicos** siempre, por eso al implementarlos hay que poner `public`.
- **`avisarBoleta` recibe un `Notificador`**, sin saber ni importarle cuál. Funciona con el de correo, con el de SMS y con cualquiera que inventes mañana (WhatsApp, notificaciones push…) **sin cambiar una línea**.

Eso último es la clave: el método depende de **lo que se puede hacer** (la interfaz), no de **cómo se hace** (la clase concreta). A esto se le llama **programar contra interfaces**.

## Varias interfaces a la vez

Una clase solo puede heredar de una clase, pero puede implementar **todas las interfaces que quiera**:

```java title="VariasInterfaces.java"
interface Imprimible {
    String imprimir();
}

interface Calificable {
    double promedio();

    default boolean aprobado() {
        return promedio() >= 6;
    }
}

record Boleta(String alumno, double... calificaciones) implements Imprimible, Calificable {
    @Override
    public double promedio() {
        return Arrays.stream(calificaciones).average().orElse(0);
    }

    @Override
    public String imprimir() {
        return "%s: %.1f %s".formatted(alumno, promedio(), aprobado() ? "✅" : "❌");
    }
}

void main() {
    var boleta = new Boleta("Ana", 9, 8, 10);
    IO.println(boleta.imprimir());

    Calificable c = new Boleta("Beto", 5, 6, 4);
    IO.println(c.aprobado());
}
```

```salida
Ana: 9.0 ✅
false
```

Ahí hay dos novedades:

- **Los records también implementan interfaces.** Es muy común.
- **Métodos `default`**: una interfaz puede incluir métodos **con cuerpo**, marcados `default`, que las clases reciben ya hechos (y pueden sobrescribir si quieren). `aprobado()` funciona para cualquier `Calificable`, porque se apoya en `promedio()`, que cada uno define.

(`Arrays.stream(…).average().orElse(0)` calcula el promedio de un arreglo, o 0 si está vacío. Lo entenderás en el módulo de colecciones.)

## Interfaces que ya usas

Java está lleno de interfaces. Algunas que aparecerán pronto:

| Interfaz | Capacidad |
| --- | --- |
| `Comparable<T>` | "Sé compararme con otro para ordenarme." |
| `List<T>`, `Map<K, V>` | "Soy una lista" / "soy un diccionario". Hay varias implementaciones. |
| `Runnable` | "Soy una tarea que se puede ejecutar." |
| `AutoCloseable` | "Hay que cerrarme al terminar" (archivos, conexiones a la base de datos). |

## Interfaz o clase abstracta

| | Interfaz | Clase abstracta |
| --- | --- | --- |
| Describe | Una **capacidad** (qué sabe hacer) | Una **familia** (qué es) |
| Atributos | No (solo constantes) | Sí |
| ¿Cuántas por clase? | Todas las que quieras | Solo una |
| Constructor | No | Sí |

Ante la duda, **empieza por una interfaz**. Es más flexible, y es lo que espera el ecosistema de Java.

## Por qué esto importa tanto en Spring

En Spring Boot escribirás cosas como esta:

```java
@Service
class ServicioDeBoletas {
    private final Notificador notificador;

    ServicioDeBoletas(Notificador notificador) {
        this.notificador = notificador;
    }
}
```

El servicio pide **un `Notificador`** en su constructor, sin decir cuál. Spring busca una clase que lo implemente, la crea y se la pasa. En tu computadora puede ser uno que solo imprime en la consola; en producción, uno que envía correos de verdad; en las pruebas, uno falso que solo cuenta mensajes. El servicio no cambia nunca. Esa idea se llama **inyección de dependencias**, y la verás a fondo en el módulo de Spring. Todo empieza con una interfaz.

> [!resumen] En resumen
>
> Una `interface` declara métodos sin cuerpo: un contrato de lo que un tipo sabe hacer. Una clase (o un record) lo cumple con `implements`, escribiendo todos sus métodos como `public`, y puede implementar varias. Los métodos `default` traen cuerpo. Programar contra interfaces (pedir un `Notificador`, no un `NotificadorPorCorreo`) hace el código flexible, y es la base de Spring.

> [!ejercicio] Practica
>
> 1. Crea `interface Figura { double area(); }` e impleméntala con los records `Circulo(double radio)` y `Cuadrado(double lado)`.
> 2. Añade a `Figura` un método `default String describir()` que devuelva el área con dos decimales.
> 3. Crea un `NotificadorDePrueba` que, en lugar de imprimir, cuente cuántos mensajes se "enviaron" en un atributo, y úsalo con `avisarBoleta`.
> 4. Escribe un método que reciba un arreglo de `Calificable` y devuelva cuántos están aprobados.

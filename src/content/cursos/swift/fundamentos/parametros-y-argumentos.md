---
titulo: "Etiquetas, valores por defecto y tuplas"
resumen: "Que las llamadas se lean como frases con etiquetas de argumento y `_`, dar valores por defecto a los parámetros y devolver varios valores a la vez con una tupla."
minutos: 12
orden: 25
---

Ya sabes declarar funciones. Ahora vas a hacer que sean **cómodas de usar**: que la llamada se lea sola, que no haya que escribir lo obvio y que puedan devolver más de un resultado.

## Etiquetas de argumento

En Swift, cada parámetro puede tener **dos nombres**: uno para quien **llama** a la función (la etiqueta) y otro para usar **dentro** de ella. Se escriben uno detrás del otro:

```swift title="etiquetas.swift"
func saludar(a nombre: String) {
    print("¡Hola, \(nombre)!")
}

func mover(de origen: String, a destino: String) {
    print("Mudanza: \(origen) → \(destino)")
}

saludar(a: "Ana")
mover(de: "Monterrey", a: "Mérida")
```

```salida
¡Hola, Ana!
Mudanza: Monterrey → Mérida
```

Fuera, la llamada se lee como una frase: "saludar a Ana", "mover de Monterrey a Mérida". Dentro, los nombres son claros para trabajar: `nombre`, `origen`, `destino`. Si solo escribes un nombre (como en la lección anterior), se usa para las dos cosas.

## Sin etiqueta: `_`

Cuando la etiqueta no aporta nada porque el nombre de la función ya lo dice todo, pon `_` en su lugar:

```swift title="sin-etiqueta.swift"
func doble(_ numero: Int) -> Int {
    numero * 2
}

func esPar(_ numero: Int) -> Bool {
    numero % 2 == 0
}

print(doble(21))
print(esPar(7))
```

```salida
42
false
```

`doble(21)` se lee mejor que `doble(numero: 21)`. Ya lo habías visto sin saberlo: en `print("Hola")` el primer parámetro no lleva etiqueta, pero `terminator:` sí; en `lista.insert("café", at: 0)` el valor va sin etiqueta y la posición con `at:`.

> [!consejo] Cómo elegir
>
> Lee la llamada en voz alta. Si suena como una frase natural, está bien. `restar(5, de: 20)`, `buscar("Ana", en: invitados)`, `dividir(10, entre: 3)`.

## Valores por defecto

Un parámetro puede tener un **valor por defecto**. Si al llamar no lo pasas, se usa ese:

```swift title="por-defecto.swift"
func saludar(_ nombre: String, con saludo: String = "Hola") {
    print("\(saludo), \(nombre).")
}

saludar("Ana")
saludar("Luis", con: "Buenos días")
```

```salida
Hola, Ana.
Buenos días, Luis.
```

Es la forma de tener una función sencilla para el caso habitual y flexible para el resto. `print` lo hace: su `terminator` vale `"\n"` por defecto.

## Devolver varios valores: tuplas

Una función devuelve **un** valor. Pero ese valor puede ser una **tupla**: varios valores agrupados entre paréntesis, cada uno con su nombre.

```swift title="tuplas.swift"
func horasYMinutos(_ totalMinutos: Int) -> (horas: Int, minutos: Int) {
    (totalMinutos / 60, totalMinutos % 60)
}

let duracion = horasYMinutos(135)
print("\(duracion.horas) h \(duracion.minutos) min")

let (h, m) = horasYMinutos(90)
print("\(h) h \(m) min")
```

```salida
2 h 15 min
1 h 30 min
```

- `-> (horas: Int, minutos: Int)` dice que devuelve dos enteros con nombre.
- Puedes guardar la tupla entera y leer cada parte con su nombre: `duracion.horas`.
- O **desarmarla** directamente en dos constantes: `let (h, m) = …`. Es lo mismo que hacías con `for (indice, nombre) in lista.enumerated()`: aquello también era una tupla.

Las tuplas son perfectas para devolver dos o tres valores relacionados. Cuando necesites agrupar más cosas o usarlas en muchos sitios, usarás una estructura, en el módulo de objetos.

> [!resumen] En resumen
>
> `func f(etiqueta nombre: Tipo)` da al parámetro una etiqueta para la llamada y un nombre para dentro; `_` quita la etiqueta. `parametro: Tipo = valor` le da un valor por defecto, que se usa si no lo pasas. Una función puede devolver una tupla `(a: Tipo, b: Tipo)` para entregar varios valores; se leen con `.a` o se desarman con `let (x, y) = …`.

> [!ejercicio] Practica
>
> 1. Escribe `func dividir(_ a: Int, entre b: Int) -> (cociente: Int, resto: Int)` e imprime el resultado de dividir 17 entre 5.
> 2. Escribe `func repetir(_ texto: String, veces: Int = 2) -> String` y pruébala con y sin `veces`.
> 3. Escribe una función que reciba un array de notas y devuelva una tupla con la nota más alta y la más baja. ¿Qué devolverías si el array está vacío? (Lo resolverás en la lección siguiente.)
> 4. Reescribe `precioConIVA` para que el porcentaje sea un parámetro con valor por defecto 16, y una etiqueta que se lea bien.

> [!nota] Esta lección en Kotlin
>
> [Argumentos con nombre, valores por defecto y Pair](/cursos/kotlin/fundamentos/parametros-y-argumentos.html): la versión de Kotlin.

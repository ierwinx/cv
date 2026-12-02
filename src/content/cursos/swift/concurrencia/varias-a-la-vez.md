---
titulo: "Varias cosas a la vez: async let"
resumen: "Empezar varias operaciones asíncronas a la vez con `async let` y esperar sus resultados juntos: tres descargas en el tiempo de una, cargar datos de distinto tipo en paralelo y cuándo no conviene."
minutos: 12
orden: 3
---

Al final de la lección anterior, las tres fotos se descargaban **una detrás de otra**: tres segundos. Pero las descargas no dependen unas de otras; nada impide empezar las tres a la vez y esperar a que terminen. Como la persona que cocina: pone el agua, enciende el horno y saca la sartén, y luego espera a que todo esté listo.

## `async let`: empieza ya, espera después

```swift title="a-la-vez.swift"
func descargarFoto(_ numero: Int) async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "foto\(numero).jpg"
}

let reloj = ContinuousClock()
let tiempo = await reloj.measure {
    async let primera = descargarFoto(1)
    async let segunda = descargarFoto(2)
    async let tercera = descargarFoto(3)

    let fotos = await [primera, segunda, tercera]
    print("Descargadas: \(fotos)")
}

print("Tiempo: \(tiempo.components.seconds) s")
```

```salida
Descargadas: ["foto1.jpg", "foto2.jpg", "foto3.jpg"]
Tiempo: 1 s
```

**Un segundo** en lugar de tres. Esto es lo que pasa:

1. `async let primera = descargarFoto(1)` **empieza** la descarga y sigue de inmediato a la línea siguiente, **sin esperar**. Fíjate en que no lleva `await`.
2. Lo mismo con la segunda y la tercera. En un instante, las tres descargas están en marcha **a la vez**.
3. `await [primera, segunda, tercera]` espera a que estén los tres resultados. Como empezaron juntas, terminan juntas: un segundo.

Una constante `async let` es una **promesa de valor**: el valor todavía no está, pero estará. Cuando lo necesitas, lo pides con `await`. Si ya llegó, lo obtienes al instante; si no, el código espera.

> [!nota] Un solo `await` para varias esperas
>
> En `await [primera, segunda, tercera]`, un único `await` cubre las tres: basta con uno por expresión, aunque dentro haya varias esperas.

## Datos de distinto tipo

`async let` brilla cuando una pantalla necesita varios datos que vienen de sitios distintos. Por ejemplo, el perfil de una red social: el nombre, las publicaciones y el número de amigos, cada uno con su propia espera.

```swift title="perfil.swift"
struct Perfil {
    let nombre: String
    let publicaciones: [String]
    let amigos: Int
}

func cargarNombre() async -> String {
    try? await Task.sleep(for: .seconds(1))
    return "Ana"
}

func cargarPublicaciones() async -> [String] {
    try? await Task.sleep(for: .seconds(2))
    return ["¡Hola!", "Mi gato duerme", "Aprendiendo Swift"]
}

func cargarAmigos() async -> Int {
    try? await Task.sleep(for: .seconds(1))
    return 128
}

func cargarPerfil() async -> Perfil {
    async let nombre = cargarNombre()
    async let publicaciones = cargarPublicaciones()
    async let amigos = cargarAmigos()

    return await Perfil(nombre: nombre, publicaciones: publicaciones, amigos: amigos)
}

let reloj = ContinuousClock()
let tiempo = await reloj.measure {
    let perfil = await cargarPerfil()
    print("\(perfil.nombre): \(perfil.publicaciones.count) publicaciones, \(perfil.amigos) amigos")
}

print("Tiempo: \(tiempo.components.seconds) s")
```

```salida
Ana: 3 publicaciones, 128 amigos
Tiempo: 2 s
```

- Una después de otra, las tres cargas tardarían 1 + 2 + 1 = **4 segundos**. A la vez, tardan lo que la **más lenta**: 2 segundos.
- Cada `async let` tiene su tipo: `nombre` será un `String`; `publicaciones`, un `[String]`; `amigos`, un `Int`. Swift lo comprueba igual que siempre.
- `return await Perfil(…)` espera los tres valores y crea el perfil con ellos.

## Cuándo no sirve

`async let` solo acelera las cosas cuando las operaciones son **independientes**. Si la segunda necesita el resultado de la primera, no queda más remedio que esperar:

```swift
let usuario = await buscarUsuario(nombre: "ana")
let fotos = await cargarFotos(de: usuario)   // necesita el usuario: tiene que ir después
```

Y tampoco sirve para un número de operaciones que no conoces al escribir el código, como "descargar todas las fotos del álbum", sean 3 o 300: no puedes escribir 300 líneas `async let`. Para eso están los **grupos de tareas**, que verás más adelante en este módulo.

> [!consejo] ¿Y si nunca hago `await`?
>
> Si un `async let` no se espera nunca, Swift no lo deja abandonado: al salir de la función, lo **cancela** y espera a que termine. Un `async let` nunca sobrevive a la función que lo creó. Esto evita trabajo "huérfano" que sigue gastando batería sin que nadie lo use.

> [!resumen] En resumen
>
> `async let nombre = funcionAsync()` empieza la operación y sigue sin esperar; `await nombre` espera su resultado cuando hace falta. Varias operaciones independientes lanzadas con `async let` tardan lo que la más lenta, no la suma. Solo sirve con operaciones independientes y en número fijo. Un `async let` nunca vive más que la función que lo crea.

> [!ejercicio] Practica
>
> 1. Añade una cuarta y una quinta foto a `a-la-vez.swift`. ¿Cuánto tarda ahora? ¿Y con la versión una-detrás-de-otra de la lección anterior?
> 2. Cambia `cargarAmigos` para que tarde 3 segundos. Antes de ejecutarlo, predice el tiempo total. Comprueba si acertaste.
> 3. Añade a `Perfil` una propiedad `foto: String` que se cargue con una nueva función `cargarFotoDePerfil()` de 1 segundo, también con `async let`. ¿Cambia el tiempo total?
> 4. Escribe una versión de `cargarPerfil` **sin** `async let` (con `await` en cada línea) y compara los tiempos.

> [!nota] Esta lección en Kotlin
>
> [Varias cosas a la vez: async](/cursos/kotlin/concurrencia/varias-a-la-vez.html): lo mismo en Kotlin, con `async` y `await()` dentro de `coroutineScope`.

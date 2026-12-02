---
titulo: "Concurrencia: hacer varias cosas a la vez"
icono: "⚡"
orden: 3
resumen: "Esperar sin congelar el programa con `async` y `await`, lanzar trabajo a la vez con `async let`, tareas y grupos, cancelarlo, y compartir datos sin errores gracias a los actores y a la seguridad de Swift 6."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Explicar por qué una app no puede quedarse esperando y qué es el hilo principal
> - Escribir y llamar funciones asíncronas con `async` y `await`
> - Lanzar varias operaciones a la vez con `async let`, `Task` y grupos de tareas
> - Manejar errores y cancelar trabajo que ya no hace falta
> - Saber qué código corre en el hilo principal (`@MainActor`) y cómo sacar de él el trabajo pesado
> - Compartir datos entre tareas sin errores, con actores y tipos `Sendable`
> - Recibir valores que llegan poco a poco, con secuencias asíncronas

Hasta ahora, tus programas hacían una cosa detrás de otra, y cada una terminaba al instante. Las apps de verdad pasan mucho tiempo **esperando**: a que responda un servidor, a que se lea un archivo, a que termine un cálculo largo. Si la app se queda quieta mientras espera, la pantalla se congela y la persona cierra la app.

La **concurrencia** es el arte de esperar sin quedarse quieto: empezar algo, seguir con otra cosa y recoger el resultado cuando esté listo. Es uno de los temas con fama de difíciles, pero Swift lo ha convertido en uno de sus puntos fuertes: con `async` y `await` el código asíncrono se lee como el normal, y el modo Swift 6 **detecta al compilar** los errores típicos de la concurrencia, los que en otros lenguajes solo aparecen de vez en cuando y en producción.

## Cómo vas a trabajar

Seguirás con **archivos sueltos**, ahora en `curso-swift/modulo-3`, uno por lección. En este módulo es imprescindible ejecutarlos en modo Swift 6:

```consola
swift -swift-version 6 nombre.swift
```

(O `swift6 nombre.swift`, si creaste el atajo en el módulo de Fundamentos.) Sin esa opción, Swift no comprueba la seguridad de la concurrencia y algunos errores de las lecciones no te aparecerían.

Muchos ejemplos **simulan** esperas, como una descarga que tarda un segundo, para que veas la diferencia de tiempos sin depender de internet. En el módulo de datos y red cambiarás esas esperas simuladas por descargas reales.

Todos los ejemplos están probados en modo Swift 6.

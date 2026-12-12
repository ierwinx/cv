---
titulo: "Un asistente con inteligencia artificial"
icono: "🤖"
orden: 13
resumen: "Un modelo de lenguaje que corre en tu propia computadora, conectado a la aplicación de la escuela con Spring AI y Ollama: un primer chat, instrucciones y respuestas estructuradas, herramientas que consultan los datos con los permisos de quien pregunta, documentos propios (RAG), respuestas que llegan palabra por palabra, y la seguridad y las pruebas que exige un sistema que no siempre contesta lo mismo."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Conectar una aplicación Spring Boot a un modelo de lenguaje local con Spring AI y Ollama
> - Pedirle al modelo un objeto (no un texto) y validar lo que contesta
> - Darle herramientas de solo lectura que respetan los permisos de quien pregunta
> - Responder con documentos propios (RAG), con fuentes y filtrando por quién pregunta
> - Mostrar la respuesta palabra por palabra con Server-Sent Events
> - Defender la aplicación de la inyección de instrucciones, de la salida no confiable y del abuso
> - Probar y evaluar un sistema cuyas respuestas no son siempre las mismas, sin depender de un modelo real

La aplicación de la escuela ya tiene datos, permisos y pantallas. En este módulo le agregas un asistente, siempre sobre el mismo proyecto, `escuela`. Y un principio que no cambia en todo el módulo: **el modelo no es de fiar**. Puede equivocarse, inventar y obedecer a quien no debe; por eso el código y los permisos de la aplicación siguen mandando.

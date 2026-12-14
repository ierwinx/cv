---
titulo: "Mensajería y notificaciones"
icono: "📨"
orden: 14
resumen: "Trabajo en segundo plano con RabbitMQ y Spring AMQP: boletas que se generan sin hacer esperar a nadie, reintentos y cola de fallidos, el patrón outbox para no perder mensajes, notificaciones Web Push y de Firebase Cloud Messaging, resiliencia con Resilience4j, métricas y trazas que cruzan la cola, y Kafka para los eventos que leen muchos."
---

> [!objetivo] Al terminar este módulo sabrás
>
> - Explicar qué resuelve una cola de mensajes y qué complica, y usar RabbitMQ: exchange, cola, binding y confirmación
> - Mandar trabajo a segundo plano con Spring AMQP (`RabbitTemplate` y `@RabbitListener`) y mostrar su avance en vivo
> - Reintentar con espera, apartar los mensajes que fallan en una cola de fallidos y escribir consumidores idempotentes
> - Guardar en la base y publicar un mensaje sin perder ninguno de los dos, con el patrón *outbox*
> - Mandar notificaciones al navegador con Web Push y con Firebase Cloud Messaging
> - Proteger la aplicación de los servicios externos que fallan o tardan, con Resilience4j
> - Medir y seguir un mensaje de la petición al consumidor con Micrometer
> - Publicar y leer eventos con Kafka (temas, particiones, grupos y *offsets*) y elegir entre RabbitMQ y Kafka

Hasta aquí, todo lo que hace la escuela ocurre **mientras alguien espera**: se hace clic, el servidor trabaja y responde. En este módulo aparece el trabajo que **no** debe hacer esperar a nadie: generar las boletas de toda la escuela y avisar cuando estén listas. Siempre sobre el mismo proyecto, `escuela`.

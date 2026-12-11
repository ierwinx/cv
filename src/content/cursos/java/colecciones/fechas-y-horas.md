---
titulo: "Fechas y horas"
resumen: "El paquete `java.time`: fechas con `LocalDate`, fechas con hora con `LocalDateTime`, sumar y restar días, calcular edades con `Period`, duraciones con `Duration`, zonas horarias, y mostrar fechas en español con `DateTimeFormatter`."
minutos: 15
orden: 7
---

Una escuela vive de fechas: nacimientos, fechas de examen, periodos, plazos de entrega. Calcular con fechas a mano es una trampa (meses de 28, 30 y 31 días, años bisiestos, husos horarios…), así que Java trae un paquete entero para ello: **`java.time`**.

> [!aviso] Olvida `Date` y `Calendar`
>
> En tutoriales viejos verás `java.util.Date`, `Calendar` y `SimpleDateFormat`. Son de los años 90, tienen errores de diseño famosos (los meses empiezan en 0) y no se usan en código nuevo. Todo lo de esta lección es `java.time`, que es lo que usan también Spring y la base de datos.

## `LocalDate`: una fecha

```java title="Fecha.java"
void main() {
    LocalDate nacimiento = LocalDate.of(2014, 3, 5);
    LocalDate inicioDeCurso = LocalDate.parse("2026-08-24");

    IO.println(nacimiento);
    IO.println(inicioDeCurso.getYear() + " " + inicioDeCurso.getMonthValue() + " " + inicioDeCurso.getDayOfMonth());
    IO.println(inicioDeCurso.getDayOfWeek());
    IO.println(inicioDeCurso.plusWeeks(6));
    IO.println(inicioDeCurso.minusDays(1));
    IO.println(nacimiento.isBefore(inicioDeCurso));
    IO.println(inicioDeCurso.isLeapYear());
}
```

```salida
2014-03-05
2026 8 24
MONDAY
2026-10-05
2026-08-23
true
false
```

- **`LocalDate`** es una fecha sin hora: año, mes y día. "Local" significa que no tiene zona horaria: es la fecha tal como se escribe en un calendario.
- Se crea con **`LocalDate.of(año, mes, día)`** (los meses van de **1 a 12**, como en la vida real) o leyéndola de un texto con **`parse`**, que espera el formato estándar **`AAAA-MM-DD`** (ISO 8601). Es el mismo formato que usan las bases de datos y los formularios web.
- `plusDays`, `plusWeeks`, `plusMonths`, `minusYears`… **devuelven una fecha nueva**: las fechas son inmutables, como los `String`.
- `isBefore`, `isAfter` e `isEqual` comparan fechas.

Para la fecha de hoy: **`LocalDate.now()`**. (En los ejemplos se usan fechas fijas para que la salida sea siempre la misma.)

## Diferencias entre fechas: `Period` y `ChronoUnit`

```java title="Edad.java"
int edad(LocalDate nacimiento, LocalDate hoy) {
    return Period.between(nacimiento, hoy).getYears();
}

void main() {
    LocalDate hoy = LocalDate.of(2026, 12, 10);
    LocalDate nacimiento = LocalDate.of(2014, 3, 5);

    Period p = Period.between(nacimiento, hoy);
    IO.println(p.getYears() + " años, " + p.getMonths() + " meses y " + p.getDays() + " días");
    IO.println("Edad: " + edad(nacimiento, hoy));

    LocalDate examen = LocalDate.of(2027, 1, 15);
    long faltan = ChronoUnit.DAYS.between(hoy, examen);
    IO.println("Faltan " + faltan + " días para el examen");
}
```

```salida
12 años, 9 meses y 5 días
Edad: 12
Faltan 36 días para el examen
```

- **`Period.between(a, b)`** da la diferencia en años, meses y días "de calendario". Es la forma correcta de calcular una **edad**.
- **`ChronoUnit.DAYS.between(a, b)`** da la diferencia total en una sola unidad (días, semanas, meses…).

## Fecha y hora: `LocalDateTime`, `Duration` e `Instant`

```java title="FechaHora.java"
void main() {
    LocalDateTime entrada = LocalDateTime.of(2026, 12, 10, 7, 45);
    LocalDateTime salida = entrada.plusHours(6).plusMinutes(30);

    IO.println(entrada);
    IO.println(salida.toLocalTime());

    Duration jornada = Duration.between(entrada, salida);
    IO.println(jornada.toMinutes() + " minutos");
    IO.println(jornada.toHoursPart() + " h " + jornada.toMinutesPart() + " min");

    LocalTime recreo = LocalTime.of(10, 30);
    IO.println(recreo.isAfter(entrada.toLocalTime()));
}
```

```salida
2026-12-10T07:45
14:15
390 minutos
6 h 30 min
true
```

| Clase | Guarda | Ejemplo |
| --- | --- | --- |
| `LocalDate` | Fecha | `2026-12-10` |
| `LocalTime` | Hora | `07:45` |
| `LocalDateTime` | Fecha y hora, sin zona | `2026-12-10T07:45` |
| `ZonedDateTime` | Fecha y hora **con zona** | `2026-12-10T07:45-06:00[America/Mexico_City]` |
| `Instant` | Un instante exacto en el tiempo universal | `2026-12-10T13:45:00Z` |
| `Period` | Una cantidad de años, meses y días | `P12Y9M5D` |
| `Duration` | Una cantidad de horas, minutos, segundos | `PT6H30M` |

La `T` del medio separa fecha y hora en el formato estándar.

### Zonas horarias

Una cita a las 8:30 en Ciudad de México no es a las 8:30 en Madrid. Cuando un momento tiene que ser **el mismo para todo el mundo** (la hora en que alguien modificó una calificación, por ejemplo), se guarda como **`Instant`** o como fecha **con zona**:

```java title="Zonas.java"
void main() {
    LocalDateTime cita = LocalDateTime.of(2026, 12, 10, 8, 30);
    ZonedDateTime enMexico = cita.atZone(ZoneId.of("America/Mexico_City"));
    ZonedDateTime enMadrid = enMexico.withZoneSameInstant(ZoneId.of("Europe/Madrid"));

    IO.println(enMexico);
    IO.println(enMadrid);
    IO.println(enMexico.toInstant());
}
```

```salida
2026-12-10T08:30-06:00[America/Mexico_City]
2026-12-10T15:30+01:00[Europe/Madrid]
2026-12-10T14:30:00Z
```

La `Z` final significa hora universal (UTC). La regla práctica: **fechas de calendario** (nacimiento, examen) como `LocalDate`; **momentos en que pasó algo** (creado, modificado) como `Instant`. En PostgreSQL y en Spring verás exactamente esta división.

## Mostrar fechas en español

`toString` da el formato ISO, perfecto para guardar pero no para mostrar. Para mostrar, usa **`DateTimeFormatter`**:

```java title="Formato.java"
void main() {
    var espanol = Locale.of("es", "MX");
    LocalDate fecha = LocalDate.of(2026, 12, 10);

    IO.println(fecha.format(DateTimeFormatter.ofPattern("dd/MM/yyyy")));
    IO.println(fecha.format(DateTimeFormatter.ofPattern("EEEE d 'de' MMMM 'de' yyyy", espanol)));
    IO.println(fecha.format(DateTimeFormatter.ofLocalizedDate(FormatStyle.LONG).withLocale(espanol)));

    LocalDateTime t = LocalDateTime.of(2026, 12, 10, 8, 5);
    IO.println(t.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm")));

    LocalDate leida = LocalDate.parse("05/03/2014", DateTimeFormatter.ofPattern("dd/MM/yyyy"));
    IO.println(leida);
}
```

```salida
10/12/2026
jueves 10 de diciembre de 2026
10 de diciembre de 2026
10/12/2026 08:05
2014-03-05
```

| Letra | Significa | Ejemplo |
| --- | --- | --- |
| `d` / `dd` | Día / con dos cifras | `5` / `05` |
| `M` / `MM` / `MMMM` | Mes / dos cifras / nombre | `3` / `03` / `marzo` |
| `yyyy` | Año | `2026` |
| `EEEE` | Nombre del día | `jueves` |
| `HH:mm` | Hora (0–23) y minutos | `08:05` |
| `'texto'` | Texto literal | `'de'` |

- **`Locale.of("es", "MX")`** dice en qué idioma y país mostrar los nombres de meses y días.
- **`ofLocalizedDate(FormatStyle.LONG)`** usa el formato habitual del país, sin que tengas que escribir el patrón.
- Con un formateador también puedes **leer** (`parse`) fechas escritas como las escribe la gente.

> [!error] `mm` no es `MM`
>
> `MM` es el **mes** y `mm` son los **minutos**. `"dd/mm/yyyy"` da fechas absurdas como `10/05/2026` para el 10 de diciembre a las 8:05. Es un error clásico.

> [!resumen] En resumen
>
> Usa `java.time`: `LocalDate` para fechas, `LocalDateTime` para fecha y hora, `Instant` o `ZonedDateTime` para momentos exactos. Se crean con `of` o `parse` (formato ISO `AAAA-MM-DD`), son inmutables y se operan con `plusX`/`minusX`. `Period.between` calcula edades y `ChronoUnit.DAYS.between` días totales; `Duration` mide horas y minutos. `DateTimeFormatter.ofPattern(…, Locale.of("es", "MX"))` muestra y lee fechas en español.

> [!ejercicio] Practica
>
> 1. Pide la fecha de nacimiento en formato `dd/MM/yyyy` y muestra la edad y el día de la semana en que naciste, en español.
> 2. Calcula cuántos días faltan para el próximo 1 de enero desde `LocalDate.now()`.
> 3. Dada la fecha de inicio de un periodo, calcula su fecha de fin (12 semanas después) y muéstralas como "24 de agosto de 2026".
> 4. Una clase empieza a las 7:45 y dura 50 minutos con 10 de descanso entre clases. Imprime el horario de las 6 clases del día.

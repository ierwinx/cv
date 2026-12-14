---
titulo: "Propiedades y binding: formularios que reaccionan solos"
resumen: "El modelo observable de JavaFX: propiedades que avisan cuando cambian, listeners, bindings que se recalculan solos (`Bindings.createStringBinding`, `when`/`then`, `concat`) y enlaces bidireccionales. Con ellos, el formulario de un alumno que se valida mientras escribes, sin un solo `if` en la vista, y pruebas del modelo sin abrir ventanas."
minutos: 45
orden: 3
---

En una interfaz, el problema de siempre es **mantener la pantalla al día**. Escribes en un campo y hay que revisar si el formulario ya es válido, activar el botón Guardar, actualizar la vista previa, mostrar u ocultar un mensaje de error. Hecho a mano, cada cambio dispara una cadena de `setText`, `setDisable` y `setVisible` que hay que recordar en cada lugar. JavaFX resuelve esto con **propiedades** y ***binding***: declaras de qué depende cada cosa una vez, y JavaFX la mantiene al día.

En esta lección haces el formulario para dar de alta a un alumno:

![El formulario con dos errores: la matrícula no tiene la forma A-000 y falta el nombre](/cursos/java/escritorio-con-javafx/l03-errores.webp "Los errores aparecen al salir de cada campo; Guardar sigue desactivado")

![El formulario completo y válido, con la vista previa del alumno arriba](/cursos/java/escritorio-con-javafx/l03-valido.webp "Con todo correcto, Guardar se activa solo")

## Propiedades

Una **propiedad** es un valor que **avisa cuando cambia**. Todos los controles de JavaFX están hechos de ellas: `textProperty()` de un campo, `disableProperty()` de un botón, `valueProperty()` de un `DatePicker`. Y puedes crear las tuyas:

```java
StringProperty nombre = new SimpleStringProperty("");
nombre.addListener((propiedad, antes, ahora) -> System.out.println(antes + " → " + ahora));
nombre.set("Ana");          // imprime « → Ana»
nombre.get();               // "Ana"
```

Hay una clase para cada tipo: `StringProperty`, `IntegerProperty`, `BooleanProperty`, `DoubleProperty` y, para cualquier objeto, `ObjectProperty<T>` (una fecha, un `Integer` que puede ser `null`). Por convención, una clase que tiene una propiedad `nombre` ofrece `nombreProperty()`, y a veces `getNombre()`/`setNombre()`.

Un ***binding*** es un valor **calculado** a partir de otros observables, que se recalcula cuando alguno cambia. Y **enlazar** (`bind`) una propiedad a otra hace que siempre valga lo mismo:

| Forma | Qué hace | Ejemplo |
| --- | --- | --- |
| `a.bind(b)` | `a` sigue a `b` (de un solo sentido); `a` ya no se puede cambiar a mano | `boton.disableProperty().bind(invalido)` |
| `a.bindBidirectional(b)` | Cualquiera de las dos cambia a la otra | El texto de un campo ↔ una propiedad del modelo |
| `Bindings.createStringBinding(calculo, dependencias…)` | Un valor calculado con tu código | Un mensaje de error |
| `x.isEmpty()`, `x.and(y)`, `x.not()`… | Bindings ya hechos, encadenables | `error.isEmpty().and(otro.isEmpty())` |
| `Bindings.when(c).then(a).otherwise(b)` | Un valor u otro según una condición | «Alumno nuevo» si no hay nombre |

## El modelo del formulario

Lo importante: el formulario se divide en dos clases. El **modelo** (`AlumnoFormulario`) guarda los datos y las reglas, como propiedades y bindings, y no sabe nada de controles. La **vista** (`FormularioAlumno`) crea los controles y los enlaza al modelo. Así el modelo se prueba sin abrir una ventana.

```java title="src/main/java/com/tunombre/escritorio/modelo/AlumnoFormulario.java" en="escuela-escritorio@l03" fragmento
public class AlumnoFormulario {

    private final StringProperty matricula = new SimpleStringProperty("");
    private final StringProperty nombre = new SimpleStringProperty("");
    private final StringProperty apellidos = new SimpleStringProperty("");
    private final ObjectProperty<LocalDate> fechaNacimiento = new SimpleObjectProperty<>();
    private final ObjectProperty<Integer> grado = new SimpleObjectProperty<>();
    private final StringProperty grupo = new SimpleStringProperty();

    // Cada error es un binding: un valor calculado que se recalcula solo cuando cambia lo que observa.
    // Cadena vacía = sin error
    private final StringBinding errorMatricula;
    private final StringBinding errorNombre;
    private final StringBinding errorApellidos;
    private final StringBinding errorFecha;
    private final StringBinding errorGrupo;
    private final BooleanBinding valido;

    public AlumnoFormulario(Clock reloj) {
        errorMatricula = error(() -> matricula.get().strip().matches("A-\\d{3}") ? "" : "Debe tener la forma A-000", matricula);
        errorNombre = error(() -> texto(nombre.get(), "el nombre"), nombre);
        errorApellidos = error(() -> texto(apellidos.get(), "los apellidos"), apellidos);
        errorFecha = error(() -> fechaNacimiento.get() == null ? "Falta la fecha de nacimiento"
                : fechaNacimiento.get().isBefore(LocalDate.now(reloj)) ? "" : "Debe ser una fecha pasada", fechaNacimiento);
        errorGrupo = error(() -> grado.get() == null || grupo.get() == null ? "Elige el grado y el grupo" : "", grado, grupo);
        // Válido si TODOS los errores están vacíos: el botón Guardar se enlaza a esto
        valido = errorMatricula.isEmpty().and(errorNombre.isEmpty()).and(errorApellidos.isEmpty())
                .and(errorFecha.isEmpty()).and(errorGrupo.isEmpty());
    }
```

- Cada error es un **`StringBinding`**: una cadena calculada a partir de las propiedades que lee. Cadena vacía es «sin error». `Bindings.createStringBinding` recibe el cálculo (un `Callable`) y **de qué depende**: cuando una de esas propiedades cambia, el binding se marca como viejo y se recalcula la próxima vez que alguien lo lea.
- **`valido`** encadena bindings ya hechos: es verdadero si todos los errores están vacíos. Nadie lo «actualiza»: siempre es correcto.
- Las reglas son **las mismas** que revisa `escuela-api` (matrícula `A-000`, hasta 80 letras, fecha pasada). Aquí sirven para avisar antes de enviar; la API sigue revisando, porque no confía en ningún cliente.
- El `Clock` del constructor es para las pruebas: «hoy» se puede fijar.

> [!aviso] Di de qué depende, o no se recalcula
> Si en `createStringBinding` olvidas pasar una dependencia, el binding calcula bien la primera vez y luego **nunca** se entera de que esa propiedad cambió. Es el error más común con bindings. La regla: toda propiedad que lea el cálculo va en la lista.

## La vista: enlazar controles

```java title="src/main/java/com/tunombre/escritorio/vista/FormularioAlumno.java" en="escuela-escritorio@l03" fragmento
public FormularioAlumno(AlumnoFormulario formulario) {
    getStyleClass().add("formulario");

    TextField matricula = new TextField();
    matricula.setPromptText("A-013");
    // Bidireccional: el campo y la propiedad siempre valen lo mismo, cambie quien cambie
    matricula.textProperty().bindBidirectional(formulario.matriculaProperty());

    TextField nombre = new TextField();
    nombre.setPromptText("Nombre");
    nombre.textProperty().bindBidirectional(formulario.nombreProperty());

    TextField apellidos = new TextField();
    apellidos.setPromptText("Apellidos");
    apellidos.textProperty().bindBidirectional(formulario.apellidosProperty());

    DatePicker fecha = new DatePicker();
    fecha.setPromptText("dd/mm/aaaa");
    fecha.setMaxWidth(Double.MAX_VALUE);
    fecha.valueProperty().bindBidirectional(formulario.fechaNacimientoProperty());

    ComboBox<Integer> grado = new ComboBox<>(FXCollections.observableArrayList(1, 2, 3, 4, 5, 6));
    grado.setPromptText("Grado");
    grado.valueProperty().bindBidirectional(formulario.gradoProperty());

    GridPane campos = new GridPane();
    campos.getStyleClass().add("campos");
    campos.getColumnConstraints().addAll(new ColumnConstraints(), new ColumnConstraints());
    campos.getColumnConstraints().forEach(c -> {
        c.setHgrow(Priority.ALWAYS);
        c.setPercentWidth(50);
    });
    campos.add(campo("Matrícula", matricula, formulario.errorMatricula()), 0, 0);
    campos.add(campo("Fecha de nacimiento", fecha, formulario.errorFecha()), 1, 0);
    campos.add(campo("Nombre", nombre, formulario.errorNombre()), 0, 1);
    campos.add(campo("Apellidos", apellidos, formulario.errorApellidos()), 1, 1);
    campos.add(campo("Grado y grupo", new HBox(10, grado, botonesDeGrupo(formulario)), formulario.errorGrupo()), 0, 2, 2, 1);

    getChildren().addAll(vistaPrevia(formulario), campos);
}
```

`bindBidirectional` une cada control con su propiedad del modelo: lo que se escribe llega al modelo, y si el modelo cambia (al abrir el formulario de un alumno que ya existe, en la lección 7), el control lo muestra. No hay ningún `getText()` en todo el formulario.

El `GridPane` acomoda los campos en dos columnas del mismo ancho (`setPercentWidth(50)`); la fila de grado y grupo ocupa las dos (`add(…, 0, 2, 2, 1)`: columna 0, fila 2, dos columnas de ancho, una de alto).

### Los mensajes de error

```java title="src/main/java/com/tunombre/escritorio/vista/FormularioAlumno.java" en="escuela-escritorio@l03" fragmento
private Node campo(String texto, Node control, StringBinding error) {
    Label etiqueta = new Label(texto);
    etiqueta.getStyleClass().add("etiqueta");
    Label mensaje = new Label();
    mensaje.getStyleClass().add("mensaje-error");
    mensaje.textProperty().bind(error);

    BooleanProperty tocado = new SimpleBooleanProperty(false);
    control.focusedProperty().addListener((propiedad, antes, ahora) -> {
        if (!ahora) {
            tocado.set(true);
        }
    });
    var conError = tocado.and(error.isNotEmpty());
    mensaje.visibleProperty().bind(conError);
    // managed = false: si no se ve, tampoco ocupa lugar
    mensaje.managedProperty().bind(conError);
    if (control instanceof Control c) {
        // La clase «danger» de AtlantaFX pinta el borde en rojo
        conError.addListener((propiedad, antes, ahora) -> c.pseudoClassStateChanged(Styles.STATE_DANGER, ahora));
        c.setMaxWidth(Double.MAX_VALUE);
    }
    return new VBox(6, etiqueta, control, mensaje);
}
```

Un formulario recién abierto no debería aparecer lleno de rojo. Por eso el error se ve solo si **hay uno y la persona ya pasó por ese campo**: `tocado` se vuelve verdadero cuando el control pierde el foco, y `conError` combina las dos condiciones. Tres cosas se enlazan a `conError`:

- `visibleProperty()`: el mensaje se ve o no.
- `managedProperty()`: si no se ve, **tampoco ocupa lugar**. Un nodo invisible pero *managed* deja su hueco.
- La pseudoclase `STATE_DANGER` de AtlantaFX, que pinta el borde de rojo. Las pseudoclases no son propiedades, así que esta se cambia con un *listener*.

### El grupo con botones

```java title="src/main/java/com/tunombre/escritorio/vista/FormularioAlumno.java" en="escuela-escritorio@l03" fragmento
private Node botonesDeGrupo(AlumnoFormulario formulario) {
    ToggleGroup grupo = new ToggleGroup();
    HBox botones = new HBox();
    for (String letra : List.of("A", "B", "C")) {
        ToggleButton boton = new ToggleButton(letra);
        boton.setUserData(letra);
        boton.setToggleGroup(grupo);
        boton.getStyleClass().add(letra.equals("A") ? Styles.LEFT_PILL : letra.equals("C") ? Styles.RIGHT_PILL : Styles.CENTER_PILL);
        botones.getChildren().add(boton);
    }
    // ToggleGroup no tiene una propiedad de texto que enlazar: se escuchan los dos lados
    grupo.selectedToggleProperty().addListener((propiedad, antes, ahora) ->
            formulario.grupoProperty().set(ahora == null ? null : (String) ahora.getUserData()));
    formulario.grupoProperty().addListener((propiedad, antes, letra) -> seleccionar(grupo, letra));
    seleccionar(grupo, formulario.grupoProperty().get());
    return botones;
}
```

No todo tiene una propiedad que enlazar. Un `ToggleGroup` expone el botón elegido, no la letra, así que el enlace se hace a mano con **dos listeners**: del grupo al modelo y del modelo al grupo. Las clases `LEFT_PILL`, `CENTER_PILL` y `RIGHT_PILL` de AtlantaFX unen los tres botones en una sola píldora.

### La vista previa

```java title="src/main/java/com/tunombre/escritorio/vista/FormularioAlumno.java" en="escuela-escritorio@l03" fragmento
private Node vistaPrevia(AlumnoFormulario formulario) {
    Label iniciales = new Label();
    iniciales.getStyleClass().add("avatar");
    iniciales.textProperty().bind(Bindings.createStringBinding(
            () -> (inicial(formulario.nombreProperty().get()) + inicial(formulario.apellidosProperty().get())).toUpperCase(),
            formulario.nombreProperty(), formulario.apellidosProperty()));

    Label nombre = new Label();
    nombre.getStyleClass().add("nombre");
    // concat une valores que cambian; when/then/otherwise elige uno según una condición
    nombre.textProperty().bind(Bindings.when(formulario.nombreProperty().isEmpty().and(formulario.apellidosProperty().isEmpty()))
            .then("Alumno nuevo")
            .otherwise(Bindings.concat(formulario.nombreProperty(), " ", formulario.apellidosProperty())));

    Label grupo = new Label();
    grupo.getStyleClass().add("pildora");
    grupo.textProperty().bind(Bindings.createStringBinding(
            () -> formulario.gradoProperty().get() == null || formulario.grupoProperty().get() == null ? "Sin grupo"
                    : formulario.gradoProperty().get() + "° " + formulario.grupoProperty().get(),
            formulario.gradoProperty(), formulario.grupoProperty()));

    Label matricula = new Label();
    matricula.getStyleClass().add("secundario");
    matricula.textProperty().bind(formulario.matriculaProperty());

    HBox previa = new HBox(12, iniciales, new VBox(2, nombre, matricula), grupo);
    previa.getStyleClass().add("vista-previa");
    previa.setAlignment(Pos.CENTER_LEFT);
    return previa;
}
```

La tarjeta de arriba muestra cómo quedará el alumno en la lista **mientras escribes**. Son enlaces de un solo sentido (`bind`): las etiquetas siguen al modelo, nunca al revés. `Bindings.concat` une valores que cambian y `when/then/otherwise` elige un texto según una condición, también observable.

## El diálogo

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l03" fragmento
private void nuevoAlumno() {
    AlumnoFormulario formulario = new AlumnoFormulario();
    Dialog<AlumnoPeticion> dialogo = new Dialog<>();
    dialogo.setTitle("Nuevo alumno");
    dialogo.initOwner(getScene().getWindow());
    ButtonType guardar = new ButtonType("Guardar", ButtonBar.ButtonData.OK_DONE);
    dialogo.getDialogPane().getButtonTypes().addAll(ButtonType.CANCEL, guardar);
    dialogo.getDialogPane().setContent(new FormularioAlumno(formulario));
    dialogo.getDialogPane().lookupButton(guardar).disableProperty().bind(formulario.validoProperty().not());
    // Lo que devuelve el diálogo según el botón: la petición con Guardar, null con Cancelar
    dialogo.setResultConverter(boton -> boton == guardar ? formulario.aPeticion() : null);
    dialogo.showAndWait().ifPresent(peticion -> System.out.println("Nuevo alumno: " + peticion));
}
```

Un **`Dialog<R>`** es una ventana modal con botones, que devuelve un resultado de tipo `R`. `showAndWait()` la muestra y **espera** a que se cierre (la ventana de atrás no responde mientras tanto), y devuelve un `Optional<R>`: lo que dio el `ResultConverter` según el botón, o vacío.

La línea clave: `lookupButton(guardar).disableProperty().bind(formulario.validoProperty().not())`. El botón Guardar está desactivado **mientras el formulario no sea válido**, sin que nadie lo revise en cada tecla. Por ahora el resultado se imprime; en la lección 7 se manda a la API.

## Probar el modelo sin ventanas

Como el modelo no sabe de controles, sus pruebas son JUnit de siempre: no arrancan JavaFX ni abren nada.

```kotlin title="build.gradle.kts" en="escuela-escritorio@l03" fragmento
testImplementation(platform("org.junit:junit-bom:6.1.3"))
testImplementation("org.junit.jupiter:junit-jupiter")
testRuntimeOnly("org.junit.platform:junit-platform-launcher")
```

```java title="src/test/java/com/tunombre/escritorio/modelo/AlumnoFormularioTest.java" en="escuela-escritorio@l03" fragmento
class AlumnoFormularioTest {

    // Un reloj fijo: «hoy» siempre es el 14 de diciembre de 2026, corra cuando corra la prueba
    private final Clock reloj = Clock.fixed(LocalDate.of(2026, 12, 14).atStartOfDay(ZoneId.of("America/Mexico_City")).toInstant(),
            ZoneId.of("America/Mexico_City"));

    @Test
    void recienCreadoNoEsValidoYCadaCampoDiceQueFalta() {
        AlumnoFormulario formulario = new AlumnoFormulario(reloj);
        assertFalse(formulario.validoProperty().get());
        assertEquals("Debe tener la forma A-000", formulario.errorMatricula().get());
        assertEquals("Falta el nombre", formulario.errorNombre().get());
        assertEquals("Falta la fecha de nacimiento", formulario.errorFecha().get());
        assertEquals("Elige el grado y el grupo", formulario.errorGrupo().get());
    }
```

```java title="src/test/java/com/tunombre/escritorio/modelo/AlumnoFormularioTest.java" en="escuela-escritorio@l03" fragmento
void alLlenarloSeVuelveValidoSinLlamarANada() {
    AlumnoFormulario formulario = new AlumnoFormulario(reloj);
    List<Boolean> cambios = new ArrayList<>();
    // Un listener se entera de cada cambio del binding
    formulario.validoProperty().addListener((propiedad, antes, ahora) -> cambios.add(ahora));

    formulario.matriculaProperty().set("A-013");
    formulario.nombreProperty().set("Pablo");
    formulario.apellidosProperty().set("Ortiz Vega");
    formulario.fechaNacimientoProperty().set(LocalDate.of(2019, 5, 2));
    formulario.gradoProperty().set(2);
    assertFalse(formulario.validoProperty().get());
    formulario.grupoProperty().set("B");

    assertTrue(formulario.validoProperty().get());
    assertEquals(List.of(true), cambios);
    assertEquals(new AlumnoPeticion("A-013", "Pablo", "Ortiz Vega", LocalDate.of(2019, 5, 2), 2, "B"),
            formulario.aPeticion());
}
```

La segunda prueba registra un *listener* en `valido` y comprueba que avisó **una sola vez**, al llenar el último campo: `List.of(true)`. Antes no cambió (seguía en `false`), y los *listeners* de cambio solo se llaman cuando el valor de verdad cambia.

```consola
$ ./gradlew test --rerun 2>&1 | grep -E "PASSED|FAILED|BUILD"
AlumnoFormularioTest > losEspaciosDeMasNoCuentanNiSeMandan() PASSED
AlumnoFormularioTest > recienCreadoNoEsValidoYCadaCampoDiceQueFalta() PASSED
AlumnoFormularioTest > unaFechaDeHoyOFuturaNoSirve() PASSED
AlumnoFormularioTest > alLlenarloSeVuelveValidoSinLlamarANada() PASSED
BUILD SUCCESSFUL in 1s
```

> [!resumen] En resumen
>
> Una **propiedad** es un valor que avisa cuando cambia; los controles de JavaFX están hechos de ellas. Un **binding** es un valor calculado que se recalcula cuando cambian sus dependencias (que hay que declarar todas). `bind` hace que una propiedad siga a otra; `bindBidirectional`, que se sigan entre sí. Con eso, el formulario se divide en un **modelo** con propiedades y reglas (probado con JUnit, sin ventanas) y una **vista** que solo enlaza: Guardar se activa solo, los errores aparecen al salir del campo y la vista previa sigue lo que escribes. `managed` decide si un nodo ocupa lugar aunque no se vea.

> [!ejercicio] Retos
>
> 1. Agrega al modelo un `IntegerBinding edad` calculado con la fecha de nacimiento y el reloj, y muéstralo en la vista previa: «6 años».
> 2. Haz que la matrícula se escriba siempre en mayúsculas: un *listener* en `matriculaProperty` que la cambie si llega en minúsculas. ¿Qué pasa si en lugar de un listener usas un `TextFormatter` en el campo?
> 3. Escribe una prueba que compruebe que `errorGrupo` vuelve a mostrar «Elige el grado y el grupo» si, después de elegir los dos, el grupo regresa a `null`.

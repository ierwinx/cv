---
titulo: "Formularios y diálogos: alta, cambios y baja"
resumen: "El formulario de la lección 3 ahora guarda en la API: un diálogo que no se cierra hasta que el servidor acepta, los errores de la API junto a cada campo (con un mapa observable), cambiar datos con doble clic o menú contextual, dar de baja con una confirmación que por omisión dice «Cancelar» y avisos que aparecen y se van solos."
minutos: 45
orden: 7
---

La app ya lee alumnos; ahora los **escribe**. Con eso aparece un problema nuevo: la app revisa los datos antes de enviarlos (lección 3), pero hay reglas que solo el servidor puede revisar. Que la matrícula no esté repetida, por ejemplo: la app no conoce a todos los alumnos. Cuando la API rechaza algo, el error debe aparecer **junto al campo**, como los de la app, y el diálogo debe quedarse abierto para corregirlo.

![El diálogo con la matrícula A-001 en rojo: «Ya existe un alumno con la matrícula A-001»](/cursos/java/escritorio-con-javafx/l07-repetida.webp "La API rechazó la matrícula repetida: el error aparece en su campo y el diálogo sigue abierto")

## Crear, cambiar y borrar en la API

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l07" fragmento
/** POST /api/alumnos: la API responde 201 con el alumno ya guardado (y su id). */
public Alumno crear(AlumnoPeticion alumno) {
    return enviar(conCuerpo("POST", "/api/alumnos", alumno), new TypeReference<>() { }, true);
}
```

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l07" fragmento
/** PUT /api/alumnos/{id}: todos sus datos (la matrícula no cambia). */
public Alumno actualizar(long id, AlumnoPeticion alumno) {
    return enviar(conCuerpo("PUT", "/api/alumnos/" + id, alumno), new TypeReference<>() { }, true);
}
```

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l07" fragmento
/** DELETE /api/alumnos/{id}: 204, sin cuerpo. */
public void eliminar(long id) {
    enviar(HttpRequest.newBuilder(base.resolve("/api/alumnos/" + id)).DELETE(), null, true);
}
```

Las tres usan el mismo `enviar` de siempre (con la renovación de tokens incluida). Lo que cambia es el método HTTP y el cuerpo:

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l07" fragmento
/** Una petición con un cuerpo JSON: POST, PUT… */
private HttpRequest.Builder conCuerpo(String metodo, String ruta, Object cuerpo) {
    return HttpRequest.newBuilder(base.resolve(ruta))
            .header("Content-Type", "application/json")
            .method(metodo, HttpRequest.BodyPublishers.ofByteArray(json.writeValueAsBytes(cuerpo)));
}
```

`DELETE` responde **204 No Content**, sin cuerpo. Leer JSON de un cuerpo vacío falla, así que `enviar` ahora lo revisa:

```java title="src/main/java/com/tunombre/escritorio/api/ClienteApi.java" en="escuela-escritorio@l07" fragmento
// Sin tipo o sin cuerpo (204 No Content): no hay nada que convertir
return tipo == null || respuesta.body().length == 0 ? null : json.readValue(respuesta.body(), tipo);
```

## Los errores del servidor en el modelo

Cuando la API rechaza los datos, responde 400 con un Problem Details que trae los errores por campo (`{"errores": {"apellidos": "no debe estar vacío"}}`), o 409 si la matrícula ya existe. El modelo del formulario los guarda en un **mapa observable**:

```java title="src/main/java/com/tunombre/escritorio/modelo/AlumnoFormulario.java" en="escuela-escritorio@l07" fragmento
// Lo que la API rechazó, por campo (matricula → «Ya existe un alumno con la matrícula A-001»). Un mapa observable:
// los errores de arriba lo observan, así que al llegar la respuesta aparecen solos en el formulario
private final ObservableMap<String, String> erroresDelServidor = FXCollections.observableHashMap();
```

Un `ObservableMap` avisa cuando se agrega o quita una clave, como una propiedad avisa cuando cambia. Así que puede ser **una dependencia más** de cada error:

```java title="src/main/java/com/tunombre/escritorio/modelo/AlumnoFormulario.java" en="escuela-escritorio@l07" fragmento
/**
 * El error de un campo: primero la regla local; si la cumple, lo que haya dicho la API de ese campo. Depende de
 * las propiedades del campo y del mapa de errores del servidor. En cuanto el campo cambia, el error del servidor
 * se borra: ya no se sabe si sigue valiendo, se volverá a revisar al guardar.
 */
private StringBinding error(String campo, Callable<String> regla, ObservableValue<?>... propiedades) {
    for (ObservableValue<?> propiedad : propiedades) {
        propiedad.addListener((observable, antes, ahora) -> erroresDelServidor.remove(campo));
    }
    Callable<String> conServidor = () -> {
        String local = regla.call();
        return local.isEmpty() ? erroresDelServidor.getOrDefault(campo, "") : local;
    };
    Observable[] depende = Arrays.copyOf(propiedades, propiedades.length + 1, Observable[].class);
    depende[propiedades.length] = erroresDelServidor;
    return Bindings.createStringBinding(conServidor, depende);
}
```

El error de cada campo ahora tiene dos fuentes, en orden: la regla local y, si la cumple, lo que haya dicho la API. Y en cuanto la persona **cambia** el campo, el error del servidor se borra: ya no se sabe si sigue valiendo, y se volverá a revisar al guardar. Como `valido` depende de los errores, el botón Guardar se desactiva mientras haya un error del servidor sin corregir.

> [!consejo] Por qué un mapa y no una propiedad por campo
> La API manda los errores con **sus** nombres de campo (`fechaNacimiento`, `grado`). Con un mapa, guardarlos es un `putAll`, sin un `if` por campo; y si mañana la API valida algo nuevo, el formulario ya sabe mostrarlo. `grado` se muestra junto con `grupo` porque están en la misma fila.

```java title="src/main/java/com/tunombre/escritorio/modelo/AlumnoFormulario.java" en="escuela-escritorio@l07" fragmento
/**
 * Los errores que mandó la API, con sus nombres de campo. grado se muestra junto con grupo (están en la misma
 * fila). Devuelve true si alguno era de un campo del formulario.
 */
public boolean errorDelServidor(Map<String, String> errores) {
    Map<String, String> nuevos = new HashMap<>();
    errores.forEach((campo, mensaje) -> nuevos.put(campo.equals("grado") ? "grupo" : campo, mayuscula(mensaje)));
    erroresDelServidor.putAll(nuevos);
    return !nuevos.isEmpty();
}
```

En la vista, cada campo recibe además un binding que dice si hay un error del servidor (`Bindings.valueAt(mapa, "matricula")`): ese error se muestra **aunque nadie haya tocado el campo**, porque la persona ya presionó Guardar.

```java title="src/main/java/com/tunombre/escritorio/vista/FormularioAlumno.java" en="escuela-escritorio@l07" fragmento
var conError = tocado.or(delServidor.isNotNull()).and(error.isNotEmpty());
```

Y una prueba, sin ventanas, de todo el recorrido:

```java title="src/test/java/com/tunombre/escritorio/modelo/AlumnoFormularioTest.java" en="escuela-escritorio@l07" fragmento
void loQueRechazoLaApiSeVeHastaQueSeCambiaEseCampo() {
    AlumnoFormulario formulario = AlumnoFormulario.de(
            new Alumno(1L, "A-001", "Ana", "López García", LocalDate.of(2020, 3, 14), 1, "A", null));
    assertTrue(formulario.validoProperty().get());

    // Como llegan de la API: {"errores": {"apellidos": "no debe estar vacío", "grado": "debe ser 1 a 6"}}
    formulario.errorDelServidor(Map.of("apellidos", "ya no caben más alumnos con esos apellidos", "grado", "debe ser 1 a 6"));

    assertEquals("Ya no caben más alumnos con esos apellidos", formulario.errorApellidos().get());
    assertEquals("Debe ser 1 a 6", formulario.errorGrupo().get());
    assertFalse(formulario.validoProperty().get());

    formulario.apellidosProperty().set("López Gómez");
    assertEquals("", formulario.errorApellidos().get());
    assertEquals("Debe ser 1 a 6", formulario.errorGrupo().get());
    formulario.grupoProperty().set("B");
    assertTrue(formulario.validoProperty().get());
    assertFalse(formulario.esNuevo());
}
```

```consola
$ ./gradlew test --rerun --tests '*AlumnoFormularioTest' 2>&1 | grep -E "PASSED|FAILED|BUILD"
AlumnoFormularioTest > losEspaciosDeMasNoCuentanNiSeMandan() PASSED
AlumnoFormularioTest > recienCreadoNoEsValidoYCadaCampoDiceQueFalta() PASSED
AlumnoFormularioTest > unaFechaDeHoyOFuturaNoSirve() PASSED
AlumnoFormularioTest > loQueRechazoLaApiSeVeHastaQueSeCambiaEseCampo() PASSED
AlumnoFormularioTest > alLlenarloSeVuelveValidoSinLlamarANada() PASSED
BUILD SUCCESSFUL in 1s
```

## Un diálogo que espera a la API

```java title="src/main/java/com/tunombre/escritorio/vista/DialogoAlumno.java" en="escuela-escritorio@l07"
package com.tunombre.escritorio.vista;

import atlantafx.base.controls.Message;
import atlantafx.base.theme.Styles;
import com.tunombre.escritorio.api.ApiException;
import com.tunombre.escritorio.api.ClienteApi;
import com.tunombre.escritorio.modelo.Alumno;
import com.tunombre.escritorio.modelo.AlumnoFormulario;
import com.tunombre.escritorio.modelo.AlumnoPeticion;
import com.tunombre.escritorio.tareas.EnFondo;
import java.util.Map;
import java.util.Optional;
import javafx.beans.binding.Bindings;
import javafx.beans.property.BooleanProperty;
import javafx.beans.property.SimpleBooleanProperty;
import javafx.event.ActionEvent;
import javafx.scene.control.Button;
import javafx.scene.control.ButtonBar;
import javafx.scene.control.ButtonType;
import javafx.scene.control.Dialog;
import javafx.scene.layout.VBox;
import javafx.stage.Window;
import org.kordamp.ikonli.feather.Feather;
import org.kordamp.ikonli.javafx.FontIcon;

/**
 * El diálogo para dar de alta o cambiar a un alumno. Al presionar Guardar NO se cierra: primero manda los datos a la
 * API y espera. Si la API los acepta, se cierra con el alumno guardado; si no, se queda abierto con los errores junto
 * a cada campo.
 */
public final class DialogoAlumno {

    private DialogoAlumno() {
    }

    /** existente: el alumno a cambiar, o null para uno nuevo. Devuelve el alumno como quedó en la API. */
    public static Optional<Alumno> mostrar(Window duena, ClienteApi api, Alumno existente) {
        AlumnoFormulario formulario = existente == null ? new AlumnoFormulario() : AlumnoFormulario.de(existente);
        BooleanProperty guardando = new SimpleBooleanProperty();

        Dialog<Alumno> dialogo = new Dialog<>();
        dialogo.setTitle(existente == null ? "Nuevo alumno" : "Cambiar datos de " + existente.nombreCompleto());
        dialogo.initOwner(duena);
        ButtonType tipoGuardar = new ButtonType("Guardar", ButtonBar.ButtonData.OK_DONE);
        dialogo.getDialogPane().getButtonTypes().addAll(ButtonType.CANCEL, tipoGuardar);

        // Un error que no es de ningún campo (sin red, 500…) va arriba del formulario
        Message general = new Message();
        general.getStyleClass().add(Styles.DANGER);
        general.setGraphic(new FontIcon(Feather.ALERT_TRIANGLE));
        general.setVisible(false);
        general.managedProperty().bind(general.visibleProperty());
        dialogo.getDialogPane().setContent(new VBox(12, general, new FormularioAlumno(formulario)));

        Button guardar = (Button) dialogo.getDialogPane().lookupButton(tipoGuardar);
        guardar.disableProperty().bind(formulario.validoProperty().not().or(guardando));
        guardar.textProperty().bind(Bindings.when(guardando).then("Guardando…").otherwise("Guardar"));
        // Un FILTRO ve el evento antes que el botón. consume() lo detiene: el diálogo ya no se cierra solo
        guardar.addEventFilter(ActionEvent.ACTION, evento -> {
            evento.consume();
            guardando.set(true);
            general.setVisible(false);
            AlumnoPeticion peticion = formulario.aPeticion();
            EnFondo.ejecutar(
                    () -> formulario.esNuevo() ? api.crear(peticion) : api.actualizar(formulario.id(), peticion),
                    guardado -> {
                        // setResult y close: ahora sí se cierra, y showAndWait devuelve el alumno
                        dialogo.setResult(guardado);
                        dialogo.close();
                    },
                    error -> {
                        guardando.set(false);
                        if (!mostrarEnLosCampos(formulario, error)) {
                            general.setTitle("No se pudo guardar");
                            general.setDescription(error.getMessage());
                            general.setVisible(true);
                        }
                    });
        });
        // Cancelar (o la X de la ventana): sin resultado
        dialogo.setResultConverter(boton -> null);
        return dialogo.showAndWait();
    }

    /**
     * 400 con «errores»: cada uno junto a su campo. 409 (matrícula repetida) también es de un campo, aunque la API
     * lo mande solo en el detalle.
     */
    private static boolean mostrarEnLosCampos(AlumnoFormulario formulario, Throwable error) {
        if (error instanceof ApiException e && e.estado() == 409) {
            return formulario.errorDelServidor(Map.of("matricula", e.getMessage()));
        }
        return error instanceof ApiException e && !e.errores().isEmpty() && formulario.errorDelServidor(e.errores());
    }
}
```

Un `Dialog` se cierra solo al presionar cualquiera de sus botones. Eso no sirve aquí: Guardar tiene que **esperar la respuesta** y, si la API rechaza los datos, dejar el diálogo abierto. La clave es un **filtro de eventos**:

- Los eventos de JavaFX viajan en dos fases: primero **bajan** por el árbol de nodos hasta el destino (ahí actúan los **filtros**, `addEventFilter`) y luego **suben** de regreso (ahí actúan los **manejadores**, `setOnAction`). El cierre del diálogo es un manejador.
- El filtro ve el clic **antes** y lo consume (`evento.consume()`): el diálogo ya no se entera de que se presionó Guardar y no se cierra.
- Mientras la API contesta, `guardando` desactiva el botón y cambia su texto. Si la API acepta, `setResult` y `close()` cierran el diálogo **con el alumno que devolvió la API** (ya con su `id`). Si no, los errores van al formulario.

El 409 (matrícula repetida) no trae `errores`, solo un detalle; como es de un campo, se pone en `matricula`. Los errores que no son de ningún campo (sin red, un 500) van en un aviso arriba del formulario.

## Cambiar y dar de baja desde la tabla

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l07" fragmento
/** Doble clic en una fila: cambiar sus datos. Clic derecho: un menú con Cambiar y Dar de baja. */
private TableRow<Alumno> fila(TableView<Alumno> tabla) {
    TableRow<Alumno> fila = new TableRow<>();
    MenuItem cambiar = new MenuItem("Cambiar datos", new FontIcon(Feather.EDIT_2));
    cambiar.setOnAction(e -> editar(fila.getItem()));
    MenuItem baja = new MenuItem("Dar de baja", new FontIcon(Feather.TRASH_2));
    baja.setOnAction(e -> eliminar(fila.getItem()));
    ContextMenu menu = new ContextMenu(cambiar, new SeparatorMenuItem(), baja);
    // Las filas vacías (debajo del último alumno) no llevan menú
    fila.contextMenuProperty().bind(Bindings.when(fila.emptyProperty()).then((ContextMenu) null).otherwise(menu));
    fila.setOnMouseClicked(e -> {
        if (e.getClickCount() == 2 && !fila.isEmpty()) {
            editar(fila.getItem());
        }
    });
    return fila;
}
```

Un ***row factory*** crea las filas de la tabla, como el *cell factory* crea las celdas. Cada fila lleva un menú contextual (clic derecho) con «Cambiar datos» y «Dar de baja», y el doble clic abre el diálogo. Las filas vacías (debajo del último alumno) no llevan menú: `contextMenuProperty` se **enlaza** a `null` mientras la fila esté vacía.

```java title="src/main/java/com/tunombre/escritorio/vista/PantallaAlumnos.java" en="escuela-escritorio@l07" fragmento
/** Dar de baja pide confirmación: no se puede deshacer. */
private void eliminar(Alumno alumno) {
    Alert confirmar = new Alert(Alert.AlertType.CONFIRMATION);
    confirmar.initOwner(getScene().getWindow());
    confirmar.setTitle("Dar de baja");
    confirmar.setHeaderText("¿Dar de baja a " + alumno.nombreCompleto() + "?");
    confirmar.setContentText("También se borran sus calificaciones. No se puede deshacer.");
    ButtonType darDeBaja = new ButtonType("Dar de baja", ButtonBar.ButtonData.OK_DONE);
    confirmar.getButtonTypes().setAll(ButtonType.CANCEL, darDeBaja);
    confirmar.getDialogPane().lookupButton(darDeBaja).getStyleClass().add(Styles.DANGER);
    // El botón por omisión (Enter) es Cancelar: lo seguro
    ((Button) confirmar.getDialogPane().lookupButton(darDeBaja)).setDefaultButton(false);
    ((Button) confirmar.getDialogPane().lookupButton(ButtonType.CANCEL)).setDefaultButton(true);
    if (confirmar.showAndWait().orElse(ButtonType.CANCEL) != darDeBaja) {
        return;
    }
    EnFondo.ejecutar(() -> {
        api.eliminar(alumno.id());
        return alumno;
    }, borrado -> {
        cargar(consulta);
        Ventana.de(this).avisar("Se dio de baja a " + borrado.nombreCompleto());
    }, this::mostrarError);
}
```

Dar de baja no se puede deshacer, así que pide confirmación con un **`Alert`**: un diálogo ya hecho, con ícono, encabezado y botones. Dos detalles de buena interfaz:

- El botón peligroso dice **qué hace** («Dar de baja»), no «Aceptar», y va en rojo (`Styles.DANGER`).
- El botón por omisión (el que presiona Enter) es **Cancelar**. Quien presiona Enter sin leer no pierde nada.

## Avisos que se van solos

Después de guardar, un aviso arriba a la derecha confirma lo que pasó y se va a los 3 segundos:

![Arriba a la derecha, el aviso verde «Se dio de alta a Pablo Ortiz Vega»; la lista ya dice 13 alumnos](/cursos/java/escritorio-con-javafx/l07-aviso.webp "Pablo ya está en la API: la lista se recargó y el aviso se quitará solo")

```java title="src/main/java/com/tunombre/escritorio/vista/Ventana.java" en="escuela-escritorio@l07" fragmento
/** Un aviso arriba a la derecha que se quita solo a los 3 segundos (o antes, con su botón de cerrar). */
public void avisar(String texto) {
    Notification aviso = new Notification(texto, new FontIcon(Feather.CHECK_CIRCLE));
    aviso.getStyleClass().addAll(Styles.SUCCESS, Styles.ELEVATED_1);
    aviso.setMaxSize(360, USE_PREF_SIZE);
    aviso.setOnClose(e -> avisos.getChildren().remove(aviso));
    avisos.getChildren().add(aviso);
    PauseTransition espera = new PauseTransition(Duration.seconds(3));
    espera.setOnFinished(e -> avisos.getChildren().remove(aviso));
    espera.play();
}
```

Los avisos viven en una **capa** encima de todo el contenido: un `StackPane` con el contenido y, encima, un `VBox` alineado arriba a la derecha. `setPickOnBounds(false)` deja pasar los clics por las partes transparentes de la capa: sin eso, el `VBox` (que ocupa toda la ventana) se comería todos los clics. `Notification` es un control de AtlantaFX, y la `PauseTransition` de la lección 5 lo quita a los 3 segundos.

> [!resumen] En resumen
>
> El cliente crea, cambia y borra con `POST`, `PUT` y `DELETE` (que responde 204 sin cuerpo). Los errores que manda la API se guardan en un **`ObservableMap`** que es una dependencia más de los errores del formulario: aparecen junto a su campo y se borran al cambiarlo. Un **filtro de eventos** que consume el clic de Guardar deja el diálogo abierto hasta que la API responde. Un ***row factory*** da a cada fila su menú contextual y su doble clic. Lo que no se puede deshacer pide confirmación con un **`Alert`** cuyo botón por omisión es Cancelar, y lo que salió bien se confirma con un aviso que se va solo.

> [!ejercicio] Retos
>
> 1. Agrega «Dar de baja» también con la tecla Supr: un `setOnKeyPressed` en la tabla que use la fila seleccionada.
> 2. Al guardar un alumno nuevo, busca su matrícula para que aparezca en la tabla aunque esté en otra página.
> 3. Haz que el aviso de error (cuando falla dar de baja) se muestre como un `Notification` rojo en lugar de en la tabla.

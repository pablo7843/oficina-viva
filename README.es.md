<div align="center">
<a href="https://pcliment.is-a.dev/"><img src=".github/banner.svg" alt="Oficina viva: una oficina en pixel art donde el personaje programa, los tests salen en verde, hace un commit y se va a dormir" width="100%"></a>
</div>

[English](README.md) · **Español**

# Oficina viva

Una oficina isométrica en pixel art, en una ventana de escritorio, con un personaje que se mueve por ella y reacciona a lo que programas. Hecha con Rust y [Tauri](https://tauri.app).

![La oficina en vista isométrica, con el personaje tumbado en la cama](docs/navidad.png)

| Tests en verde | Algo falla | Commit |
|---|---|---|
| ![Celebra con confeti](docs/en-verde.png) | ![Se lleva la mano a la cabeza](docs/fallo.png) | ![El commit nuevo se engancha a la rama, con su hash y su mensaje](docs/commit.png) |

## Instalarla

Hace falta [Rust](https://rustup.rs) y, en Windows, las C++ Build Tools de Visual Studio.

```
cargo install --path .
```

Instala dos programas: `oficina-viva` (la ventana) y `oficina` (el comando de terminal).

## Usarla

```
oficina run cargo test      # trabaja mientras corre; celebra o se desespera al acabar
oficina watch               # celebra los commits del repositorio actual
oficina unwatch             # deja de vigilarlo
oficina list                # qué repositorios vigila
```

`oficina run` conserva la salida y el código de salida del comando, así que se puede usar en scripts. Si la ventana está cerrada, no pasa nada.

La ventana se puede dejar abierta todo el día:

- **Cerrarla la guarda en la bandeja del sistema.** Se vuelve a abrir con un clic en su icono y se sale con el botón derecho, «Salir».
- **«Mini y siempre visible»**, en ese mismo menú, la encoge y la fija en la esquina de la pantalla.
- **Tras diez minutos sin actividad** el personaje se duerme.
- **La decoración cambia con la fecha:** Navidad, invierno, primavera, verano, otoño y Halloween. El calendario de la pared pasa de una a otra. La luz de la calle sigue la hora del ordenador.
- **Al acercar el ratón, unas flechas señalan lo que se puede pulsar:** la mesa, la cama, la cafetera, la lámpara, el gato, el calendario y la estantería, que abre los ocho logros. También funciona con el tabulador y Enter.
- **Habla español e inglés.** Usa el idioma del sistema; la variable de entorno `OFICINA_LANG=es` u `OFICINA_LANG=en` lo cambia, en la ventana y en la terminal.

| Primavera | Verano | Halloween |
|---|---|---|
| ![Cerezo en flor y tulipanes](docs/primavera.png) | ![Piscina, sombrilla y ventilador](docs/verano.png) | ![Calabazas encendidas y un fantasma](docs/halloween.png) |

| Logros | Siesta |
|---|---|
| ![Lista de logros](docs/logros.png) | ![Durmiendo con la luz apagada](docs/siesta.png) |

## Ver los cambios, hacer commit y subirlos

Al pulsar la mesa se abre el panel de cambios: qué archivos has tocado desde el último commit y qué líneas. Se actualiza solo mientras programas. Los proyectos se añaden desde el propio panel o con `oficina watch`.

![Lista de archivos cambiados, el diff de uno y el formulario del commit](docs/cambios.png)

Para hacer un commit, marca los archivos, escribe el mensaje y pulsa el botón (o Ctrl+Intro). Entra solo lo marcado, tal como está en el disco; lo que tuvieras preparado de otros archivos se queda como estaba. Si un archivo suele llevar claves, como `.env`, avisa y pide un segundo clic; se fija solo en el nombre.

Usa el Git que tengas instalado, con tu usuario y tus hooks. Mirar no escribe nada en el proyecto.

Abajo se ven los commits que faltan por subir y adónde irían. «Subir a GitHub» sube solo esos, y solo la rama en la que estás; las etiquetas no. Nunca fuerza: si allí hay commits que no tienes, se rechaza y toca hacer `git pull` en la terminal. La lista compara con la última vez que Git habló con el servidor.

## Privacidad

Todo se queda en tu equipo salvo los commits que subas tú con el botón. La app no se conecta por su cuenta, y del acceso a GitHub se encarga Git: no ve ni guarda tu contraseña. Solo se vigilan los repositorios que añades, y de ellos se leen el historial de git (`logs/HEAD`), para saber si hay un commit nuevo y enseñar su hash y su mensaje, y los cambios sin guardar, solo mientras el panel está abierto. Nada de eso se guarda. La lista está en `~/.oficina-viva.txt` y los contadores de los logros, en `~/.oficina-viva-logros.txt`.

## Cómo está hecha

- `src/office.rs`: la máquina de estados. Recibe la hora desde fuera, así que los tests son instantáneos.
- `src/signal.rs`: las señales y su viaje de la terminal a la ventana, por UDP en `127.0.0.1`. El puerto evita además que se abran dos ventanas.
- `src/awards.rs`: contadores y logros.
- `src/watch.rs`: la lista de repositorios y la detección de commits.
- `src/git.rs`: el estado, los diffs, los commits y las subidas de un proyecto, a través de Git.
- `src/lang.rs`: español o inglés, para la ventana, la bandeja y la terminal. `ui/lang.js` hace lo mismo con el dibujo y el panel.
- `src/main.rs`: la ventana y la bandeja del sistema. Un hilo es dueño del estado y recibe las señales por un canal.
- `src/bin/oficina.rs`: el comando de terminal.
- `ui/`: el dibujo en canvas 2D, sin librerías ni paso de compilación. `iso.js` es la proyección, `room.js` los muebles, `outside.js` la calle, `season.js` las épocas del año, `commit.js` la animación del commit, `actor.js` los paseos del personaje y `office.js` lo junta todo. `git.js`, `diff.js` y `secrets.js` son el panel de cambios, en HTML.

`cargo test` pasa los tests de Rust y `node tests/actor.check.mjs`, `node tests/season.check.mjs`, `node tests/diff.check.mjs` y `node tests/secrets.check.mjs`, los de los paseos, las fechas, el diff y el aviso de claves.

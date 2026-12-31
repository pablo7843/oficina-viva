<div align="center">
<a href="https://pcliment.is-a.dev/es/"><img src=".github/banner.svg" alt="Oficina viva: una oficina en pixel art donde el personaje programa, los tests salen en verde, hace un commit y se va a dormir" width="100%"></a>
</div>

[English](README.md) · **Español**

# Oficina viva

Una oficina isométrica en pixel art, en una ventana de escritorio, con un personaje que se mueve por ella y reacciona a lo que programas. Hecha con Rust y [Tauri](https://tauri.app).

![El personaje programa, algo falla, lo arregla, celebra y hace un commit](docs/oficina.gif)

| Tests en verde | Algo falla | Commit |
|---|---|---|
| ![Celebra con confeti](docs/en-verde.png) | ![Se lleva la mano a la cabeza](docs/fallo.png) | ![El commit nuevo se engancha a la rama, con su hash y su mensaje](docs/commit.png) |

**[Juega con la demo en el navegador](https://pablo7843.github.io/oficina-viva/)**: un proyecto inventado, sin instalar nada.

## Instalarla

**En Windows:** descarga `oficina-viva-setup.exe` de la [última versión](https://github.com/pablo7843/oficina-viva/releases/latest) y ábrelo. Se instala solo para tu usuario, sin permisos de administrador. El instalador no está firmado, así que Windows puede avisar: pulsa «Más información» y «Ejecutar de todas formas». Para los cambios y las ramas hace falta tener [Git](https://git-scm.com).

**Desde el código:** hace falta [Rust](https://rustup.rs) y, en Windows, las C++ Build Tools de Visual Studio.

```
cargo install --path .
```

Las dos formas instalan dos programas: `oficina-viva` (la ventana) y `oficina` (el comando de terminal).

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
- **Al acercar el ratón, unas flechas señalan lo que se puede pulsar:** la mesa, la cama, la cafetera, la lámpara, el gato, el calendario, la pizarra, la estantería de los logros y el propio muñeco, para vestirlo. También funciona con el tabulador y Enter.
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

Abajo se ven los commits que faltan por subir y adónde irían. El botón de subir dice la rama y sube solo esos commits, siempre a la rama que se llama igual; las etiquetas no. Nunca fuerza: si allí hay commits que no tienes, se rechaza y puedes recogerlos o subir lo tuyo a una rama nueva. La lista compara con la última vez que Git habló con el servidor.

## Ramas

Al pulsar el nombre de la rama se abre el edificio: cada rama es una planta, tu personaje está en la tuya y las cajas son los commits sin subir. Elige una planta para ir a ella o construye otra para crear una rama a partir de donde estás.

![Buscar en GitHub, recoger un commit, ir a otra planta y subir sus cajas](docs/edificio.gif)

- Al subir, las cajas caen al camión y se van. Una planta con telarañas lleva tres semanas o más sin commits.
- Los cambios sin guardar se vienen contigo. Si chocan con la otra rama, no te mueve ni toca nada.
- La rama principal es la planta baja. Subir a ella siempre pide confirmación y ofrece una rama nueva.
- «Buscar en GitHub» mira si hay ramas o commits nuevos. No cambia tus archivos ni tus ramas.
- Las cajas azules son commits que esperan en el servidor. «Recoger lo nuevo» los trae solo si no chocan con lo tuyo; si chocan, no toca nada.
- El último commit se puede deshacer mientras no lo hayas subido. Tus archivos se quedan como están.
- Con la rama ya subida, un botón abre GitHub para crear la pull request.
- Cuando todo lo de una rama está ya en la principal, puedes cerrar su planta. Solo se borra la copia de tu ordenador.
- Si el proyecto es público y tiene pruebas automáticas en GitHub (Actions), «Buscar en GitHub» enciende un semáforo en cada planta: verde, en marcha o fallo.

## Tu día, el vestuario y los logros

- **Hoy** (la pizarra): los commits que has hecho hoy en cada proyecto, los fallos arreglados y una caja por commit.
- **Vestuario** (pulsa al muñeco): gorros, gafas, sudaderas, dibujos, bufandas, pantalones y zapatillas. Lo ves puesto al momento, por delante y en el espejo. Lo que aún no tienes te lo puedes probar.
- **Oficina**: el gato, la alfombra, la pared y muebles como un acuario, un puf o una máquina recreativa, vistos en tu propia habitación.
- **Logros** (la estantería): 24 medallas, algunas con premio para el muñeco.

Un commit da 5 puntos, arreglar un fallo 3, y cada vez que algo sale bien, 1. Los puntos no se gastan: van desbloqueando cosas.

## Privacidad

Todo se queda en tu equipo salvo los commits que subas tú con el botón. La app solo se conecta cuando subes o pulsas «Buscar en GitHub» o «Recoger lo nuevo», y del acceso a GitHub se encarga Git: no ve ni guarda tu contraseña. Solo se vigilan los repositorios que añades, y de ellos se leen el historial de git (`logs/HEAD`), para saber si hay un commit nuevo y enseñar su hash y su mensaje, tus commits de hoy, para la pizarra, y los cambios sin guardar, solo mientras el panel está abierto. Nada de eso se guarda. Al buscar en un proyecto de GitHub, además se consulta con `curl`, sin claves, cómo han ido sus pruebas. La lista está en `~/.oficina-viva.txt` y los contadores de los logros, en `~/.oficina-viva-logros.txt`; la decoración elegida se queda en la propia ventana.

## Cómo está hecha

- `src/office.rs`: la máquina de estados. Recibe la hora desde fuera, así que los tests son instantáneos.
- `src/signal.rs`: las señales y su viaje de la terminal a la ventana, por UDP en `127.0.0.1`. El puerto evita además que se abran dos ventanas.
- `src/awards.rs`: contadores y logros.
- `src/watch.rs`: la lista de repositorios y la detección de commits.
- `src/git.rs`: el estado, los diffs, los commits, las ramas y las subidas de un proyecto, a través de Git.
- `src/lang.rs`: español o inglés, para la ventana, la bandeja y la terminal. `ui/lang.js` hace lo mismo con el dibujo y el panel.
- `src/main.rs`: la ventana y la bandeja del sistema. Un hilo es dueño del estado y recibe las señales por un canal.
- `src/bin/oficina.rs`: el comando de terminal.
- `ui/`: el dibujo en canvas 2D, sin librerías ni paso de compilación. `iso.js` es la proyección, `room.js` los muebles, `outside.js` la calle, `season.js` las épocas del año, `commit.js` la animación del commit, `actor.js` los paseos del personaje y `office.js` lo junta todo. `git.js`, `diff.js` y `secrets.js` son el panel de cambios, en HTML.
- `web/`: la demo. Usa la misma `ui/` con un Git de mentira en memoria (`git.js`). `node web/build.mjs` la deja en `_site/`.

`cargo test` pasa los tests de Rust y `node tests/<nombre>.check.mjs`, los de la ventana. GitHub los pasa todos en cada subida, y con una etiqueta `v*` construye el instalador y publica la versión.

## Autor

Hecho por **Pablo Climent**, desarrollador full-stack especializado en ciberseguridad. Más proyectos en [mi portfolio](https://pcliment.is-a.dev/es/) · [LinkedIn](https://www.linkedin.com/in/pabloclimentsanfelix) · [GitHub](https://github.com/pablo7843)

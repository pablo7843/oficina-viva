<div align="center">
<a href="https://pcliment.is-a.dev/"><img src=".github/banner.svg" alt="Oficina viva: a pixel art office where the character codes, the tests go green, a commit is made and it goes off to sleep" width="100%"></a>
</div>

**English** · [Español](README.es.md)

# Oficina viva

An isometric pixel art office in a desktop window, with a character that walks around and reacts to your coding. The name is Spanish for “living office”. Made with Rust and [Tauri](https://tauri.app).

![The character codes, something fails, it gets fixed, it celebrates and commits](docs/oficina.gif)

| Tests are green | Something fails | Commit |
|---|---|---|
| ![It celebrates with confetti](docs/en-verde.png) | ![It puts a hand to its head](docs/fallo.png) | ![The new commit hooks onto the branch, with its hash and message](docs/commit.png) |

**[Play the demo in your browser](https://pablo7843.github.io/oficina-viva/)**: a made-up project, nothing to install.

## Install it

**On Windows:** download `oficina-viva-setup.exe` from the [latest release](https://github.com/pablo7843/oficina-viva/releases/latest) and open it. It installs for your user only, with no administrator rights. The installer is not signed, so Windows may warn you: click “More info” and “Run anyway”. For the changes and the branches you need [Git](https://git-scm.com).

**From the code:** you need [Rust](https://rustup.rs) and, on Windows, the Visual Studio C++ Build Tools.

```
cargo install --path .
```

Either way you get two programs: `oficina-viva` (the window) and `oficina` (the terminal command).

## Use it

```
oficina run cargo test      # works while it runs; celebrates or despairs at the end
oficina watch               # celebrates the commits of the current repository
oficina unwatch             # stops watching it
oficina list                # which repositories it watches
```

`oficina run` keeps the output and the exit code of the command, so you can use it in scripts. If the window is closed, nothing happens.

You can leave the window open all day:

- **Closing it sends it to the system tray.** Click its icon to open it again; right-click and choose “Quit” to exit.
- **“Mini and always on top”**, in that same menu, shrinks it and pins it to the corner of the screen.
- **After ten minutes without activity** the character falls asleep.
- **The decoration changes with the date:** Christmas, winter, spring, summer, autumn and Halloween. The calendar on the wall moves from one to the next. The light outside follows the computer's clock.
- **When you bring the mouse closer, arrows point at what you can click:** the desk, the bed, the coffee maker, the lamp, the cat, the calendar, the board, the bookshelf with the achievements and the character itself, to dress it up. Tab and Enter work too.
- **It speaks English and Spanish.** It uses the system language; the `OFICINA_LANG=en` or `OFICINA_LANG=es` environment variable overrides it, for the window and the terminal.

| Spring | Summer | Halloween |
|---|---|---|
| ![Cherry tree in bloom and tulips](docs/primavera.png) | ![Pool, parasol and fan](docs/verano.png) | ![Lit pumpkins and a ghost](docs/halloween.png) |

| Achievements | Nap |
|---|---|
| ![List of achievements](docs/logros.png) | ![Sleeping with the light off](docs/siesta.png) |

The screenshots show the Spanish version.

## See your changes, commit and push them

Clicking the desk opens the changes panel: which files you have touched since the last commit, and which lines. It refreshes by itself while you code. Projects are added from the panel itself or with `oficina watch`.

![List of changed files, the diff of one of them and the commit form](docs/cambios.png)

To make a commit, select the files, write the message and press the button (or Ctrl+Enter). Only what you selected goes in, exactly as it is on disk; whatever you had staged from other files stays as it was. If a file usually contains keys, such as `.env`, it warns you and asks for a second click; it only looks at the name.

It uses the Git you have installed, with your user and your hooks. Looking writes nothing to the project.

At the bottom you can see the commits still to be pushed and where they would go. The push button names the branch and pushes only those commits, always to the branch with the same name; not the tags. It never forces: if there are commits there that you do not have, the push is rejected and you can collect them or push yours to a new branch. The list compares with the last time Git talked to the server.

## Branches

Clicking the branch name opens the building: each branch is a floor, your character is on the one you are on and the boxes are the commits still to be pushed. Choose a floor to go to it, or build a new one to create a branch from where you are.

![Looking on GitHub, collecting a commit, going to another floor and pushing its boxes](docs/edificio.gif)

- When you push, the boxes drop into the truck and leave. A floor with cobwebs has gone three weeks or more without commits.
- Unsaved changes come with you. If they clash with the other branch, you are not moved and nothing is touched.
- The main branch is the ground floor. Pushing to it always asks for confirmation and offers a new branch instead.
- “Look on GitHub” checks for new branches and commits. It changes neither your files nor your branches.
- Blue boxes are commits waiting on the server. “Collect what is new” brings them only if nothing of yours clashes; if it does, nothing is touched.
- The last commit can be undone while it has not been pushed. Your files stay as they are.
- Once a branch is pushed, a button opens GitHub to create the pull request.
- When everything on a branch is already on the main one, its floor can be closed. Only the copy on your computer is deleted.
- If the project is public and has automatic checks on GitHub (Actions), “Look on GitHub” turns on a traffic light on each floor: passed, running or failed.

## Your day, the wardrobe and the achievements

- **Today** (the board): the commits you made today in each project, the failures you fixed and one box per commit.
- **Wardrobe** (click the character): hats, glasses, hoodies, prints, scarves, trousers and shoes. You see it on straight away, from the front and in the mirror. You can try on what you do not have yet.
- **Office**: the cat, the rug, the wall and furniture such as a fish tank, a beanbag or an arcade machine, seen in your own room.
- **Achievements** (the bookshelf): 24 medals, some with a prize for the character.

A commit gives 5 points, fixing a failure 3, and each time something goes well, 1. Points are not spent: they unlock things as they add up.

## Privacy

Everything stays on your computer except the commits you push yourself with the button. The app only connects when you push or press “Look on GitHub” or “Collect what is new”, and Git takes care of access to GitHub: the app neither sees nor stores your password. Only the repositories you add are watched. From them it reads the git history (`logs/HEAD`), to know if there is a new commit and show its hash and message, your commits of today, for the board, and the uncommitted changes, only while the panel is open. None of that is stored. When you look on GitHub, it also asks how the project's checks went, with `curl` and without keys. The list is in `~/.oficina-viva.txt` and the achievement counters, in `~/.oficina-viva-logros.txt`; the decoration you choose stays in the window itself.

## How it is made

- `src/office.rs`: the state machine. It is given the time from outside, so the tests are instant.
- `src/signal.rs`: the signals and their trip from the terminal to the window, over UDP on `127.0.0.1`. The port also prevents two windows from opening.
- `src/awards.rs`: counters and achievements.
- `src/watch.rs`: the list of repositories and the detection of commits.
- `src/git.rs`: a project's status, diffs, commits, branches and pushes, through Git.
- `src/lang.rs`: English or Spanish, for the window, the tray and the terminal. `ui/lang.js` does the same for the drawing and the panel.
- `src/main.rs`: the window and the system tray. One thread owns the state and receives the signals through a channel.
- `src/bin/oficina.rs`: the terminal command.
- `ui/`: the drawing on a 2D canvas, with no libraries and no build step. `iso.js` is the projection, `room.js` the furniture, `outside.js` the street, `season.js` the seasons, `commit.js` the commit animation, `actor.js` the character's walks, and `office.js` puts it all together. `git.js`, `diff.js` and `secrets.js` are the changes panel, in HTML.
- `web/`: the demo. It uses the same `ui/` with a pretend Git in memory (`git.js`). `node web/build.mjs` leaves it in `_site/`.

`cargo test` runs the Rust tests and `node tests/<name>.check.mjs` those of the window. GitHub runs them all on every push, and a `v*` tag builds the installer and publishes the release.

## Author

Made by **Pablo Climent**, full-stack developer specialised in cybersecurity. More projects in [my portfolio](https://pcliment.is-a.dev/en/) · [LinkedIn](https://www.linkedin.com/in/pabloclimentsanfelix) · [GitHub](https://github.com/pablo7843)

# VAL AIM

VAL AIM is a native Rust aim trainer for **Windows 10 and 11 x64**. It opens a standalone 3D range with five drills, five first-person weapons, settings, saved results, and personal bests.

## Play on Windows

Download **ValAim.exe** from the [latest GitHub release](https://github.com/MrHassaanX/DevopsOEE/releases/latest/download/ValAim.exe) and double-click it. The executable bundles the game, renderer, and audio. It uses the graphics driver already installed on Windows. Settings and results are stored in `%LOCALAPPDATA%\ValAim\progress.json`.

| Control | Action |
| --- | --- |
| Mouse | Look and aim |
| WASD | Move |
| Left mouse | Fire |
| Right mouse | Aim down sights on supported weapons |
| R | Reload |
| Esc | Pause or resume |

Practice, Flick, and Tracking each move one target and replace it after every shot, including misses. Practice moves steadily, Flick uses smaller and quicker targets, and Tracking makes wider passes. Spray shows your impacts on a fixed board. Burst rewards three hits within a short string. A round lasts 30 seconds.

## Build from source

Install Rust 1.94 or newer with the Windows C++ build tools, then run:

```sh
cargo run --locked
cargo test --locked
cargo fmt --all -- --check
cargo clippy --locked --all-targets -- -D warnings
cargo build --locked --release
```

The local development build writes `target/release/val-aim.exe` on Windows. The Docker pipeline cross-compiles the x64 Windows distribution. Rust tests exercise timing, hits, reloads, movement, aiming, score and persistence. The executable accepts `--self-test` to validate startup and all weapon/drill combinations without a graphics window.

### Source layout

- `src/main.rs` manages the desktop window, audio and screen flow.
- `src/game.rs` implements rounds, controls, weapon behavior, targets and scoring.
- `src/range.rs` renders the range, targets and first-person weapon models with Macroquad.
- `src/style.rs` draws the menu, settings, HUD and results.
- `src/progress.rs` stores settings, history and personal bests.
- `src/mouse.rs` handles desktop cursor capture and Windows relative aiming.

## Jenkins setup

1. In [SonarQube](http://localhost:9000/), create a local project with key **`devopsoee`** and generate a **Project Analysis Token**.
2. In Jenkins, add these credentials under **Manage Jenkins → Credentials**.

   | ID | Kind | Value |
   | --- | --- | --- |
   | `sonarqube` | Secret text | SonarQube Project Analysis Token for `devopsoee` |
   | `dockerhub` | Username with password | Docker Hub username and a token with repository read/write access |

3. Create a Jenkins **Pipeline** job with **Pipeline script from SCM**, Git URL `https://github.com/MrHassaanX/DevopsOEE.git`, branch `*/main`, and script path `Jenkinsfile`. Use a trusted agent with Git and a working Linux-container Docker daemon. On a Windows agent, install Git for Windows and put Docker on the Jenkins agent's PATH. The optional `DOCKER_BIN_DIR` parameter can supply the Docker CLI directory for a manual build.
4. Create a public Docker Hub repository named `devopsoee` under the credential username. The optional `DOCKER_HUB_REPOSITORY` parameter can target a different existing repository. Run **Build Now**.

The scanner defaults to `http://host.docker.internal:9000` from inside Docker. Set `SONAR_HOST_URL` in the trusted Jenkins agent environment when SonarQube runs elsewhere. Jenkins imports Clippy and LCOV into SonarQube and waits for its quality gate before pushing the exact tested image under `latest` and `build-<number>-<commit>`.

SonarQube Community Build 26.11 and newer require a separate [Rust analyzer](https://github.com/SonarQubeCommunity/sonar-rust). Install it from **Administration → Marketplace**, or put the compatible plugin JAR in the SonarQube server's extensions/plugins directory and restart the server. Jenkins rejects a scan that detects zero source languages.

If Jenkins reports `docker: command not found`, open **Build with Parameters** and set `DOCKER_BIN_DIR` to the directory containing `docker.exe`. For Docker Desktop installed for one user, find the directory in that user's PowerShell with `(Get-Command docker.exe).Source`. For recurring builds, set `VAL_AIM_DOCKER_BIN_DIR` on the Jenkins build node. Docker Desktop must be running, and the Jenkins agent account needs access to its Linux engine.

## Docker and GitHub Actions

`sh ci/quality-gate.sh` runs the Rust checks, builds the distribution image, and verifies the packaged executable and checksum. It puts the executable and reports in `.ci/`. The image transports the Windows executable through Docker Hub. To extract it with Docker:

```sh
container=$(docker create namespace/devopsoee:latest)
docker cp "$container:/ValAim.exe" ./ValAim.exe
docker rm "$container"
```

Launch the extracted executable on Windows. For day-to-day use, download it directly from GitHub Releases.

GitHub Actions runs the same checks, verifies the packaged executable on a Windows runner and publishes the executable and SHA-256 checksum for each new Cargo version on `main`. Increase the version in `Cargo.toml` for the next release. The GitHub workflow requires no SonarQube or Docker Hub tokens.

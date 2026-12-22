#![cfg_attr(all(windows, not(debug_assertions)), windows_subsystem = "windows")]

mod game;
mod mouse;
mod progress;
mod range;
mod style;
mod viewmodel;

use game::{Drill, Input, Session, Settings, Weapon};
use macroquad::{audio, prelude::*};
use progress::{Progress, data_path};
use range::Range;
use style::{Action, Ui};

enum Screen {
    Menu,
    Settings,
    Play,
    Pause,
    Results,
}

enum Preview {
    Menu(String),
    Range(String, Option<Weapon>),
}

fn main() {
    let flags: Vec<String> = std::env::args().skip(1).collect();
    if flags.iter().any(|arg| arg == "--self-test") {
        for drill in Drill::ALL {
            for weapon in Weapon::ALL {
                let mut game = Session::new(
                    Settings {
                        drill,
                        weapon,
                        ..Default::default()
                    },
                    2026,
                );
                if game.targets.is_empty()
                    || !game.update(
                        &Input {
                            pressed: true,
                            ..Default::default()
                        },
                        0.016,
                    )
                    || game.magazine + 1 != weapon.profile().magazine
                {
                    std::process::exit(1);
                }
            }
        }
        return;
    }
    let preview_weapon = flags
        .iter()
        .find_map(|value| value.strip_prefix("--preview-weapon="))
        .and_then(|name| {
            Weapon::ALL
                .into_iter()
                .find(|weapon| weapon.profile().name.eq_ignore_ascii_case(name))
        });
    let preview = flags.iter().find_map(|value| {
        if let Some(path) = value.strip_prefix("--preview-menu=") {
            Some(Preview::Menu(path.to_owned()))
        } else {
            value
                .strip_prefix("--preview=")
                .map(|path| Preview::Range(path.to_owned(), preview_weapon))
        }
    });
    macroquad::Window::from_config(
        Conf {
            window_title: "VAL AIM - Training Range".to_string(),
            window_width: 1280,
            window_height: 800,
            window_resizable: true,
            high_dpi: true,
            sample_count: 4,
            ..Default::default()
        },
        run(preview),
    );
}

async fn run(preview: Option<Preview>) {
    let path = data_path();
    let mut progress = Progress::load(&path);
    let range = Range::new();
    let shot = audio::load_sound_from_bytes(&shot_wav()).await.ok();
    let mut screen = Screen::Menu;
    let mut game = Session::new(progress.settings.clone(), 2026);
    if let Some(Preview::Range(_, Some(weapon))) = &preview {
        game = Session::new(
            Settings {
                weapon: *weapon,
                ..progress.settings.clone()
            },
            2026,
        );
    }
    let mut launch = 0;
    let mut save_failed = false;
    let mut preview_frames = 0;
    loop {
        clear_background(style::BASE);
        if let Some(preview) = &preview {
            let path = match preview {
                Preview::Menu(path) => {
                    Ui::begin().menu(&mut progress, false);
                    path
                }
                Preview::Range(path, _) => {
                    range.draw(&game);
                    style::hud(&game);
                    path
                }
            };
            preview_frames += 1;
            if preview_frames == 4 {
                get_screen_data().export_png(path);
                return;
            }
            next_frame().await;
            continue;
        }

        let escape = is_key_pressed(KeyCode::Escape);
        let action = match screen {
            Screen::Menu => {
                let ui = Ui::begin();
                let action = ui.menu(&mut progress, save_failed);
                if is_key_pressed(KeyCode::Enter) {
                    Action::Start
                } else {
                    action
                }
            }
            Screen::Settings => {
                let ui = Ui::begin();
                let action = ui.settings(&mut progress.settings);
                if escape { Action::Menu } else { action }
            }
            Screen::Play => {
                if escape {
                    Action::Pause
                } else if let Some(look) = mouse::look() {
                    let held = |key| i32::from(is_key_down(key)) as f32;
                    let input = Input {
                        look,
                        movement: vec2(
                            held(KeyCode::D) - held(KeyCode::A),
                            held(KeyCode::W) - held(KeyCode::S),
                        ),
                        pressed: is_mouse_button_pressed(MouseButton::Left),
                        held: is_mouse_button_down(MouseButton::Left),
                        aim: is_mouse_button_down(MouseButton::Right),
                        reload: is_key_pressed(KeyCode::R),
                    };
                    if game.update(&input, get_frame_time())
                        && let Some(shot) = &shot
                    {
                        audio::play_sound(
                            shot,
                            audio::PlaySoundParams {
                                looped: false,
                                volume: game.settings.volume,
                            },
                        );
                    }
                    range.draw(&game);
                    style::hud(&game);
                    if game.finished() {
                        Action::Finish
                    } else {
                        Action::None
                    }
                } else {
                    Action::Pause
                }
            }
            Screen::Pause => {
                range.draw(&game);
                let ui = Ui::begin();
                if escape { Action::Resume } else { ui.pause() }
            }
            Screen::Results => {
                let ui = Ui::begin();
                ui.results(&game.result, &progress)
            }
        };

        match action {
            Action::Start => {
                launch += 1;
                let seed = (get_time() * 1000.0) as u64 + launch;
                game = Session::new(progress.settings.clone(), seed);
                save_failed = progress.save(&path).is_err();
                mouse::capture(true);
                screen = Screen::Play;
            }
            Action::Settings => screen = Screen::Settings,
            Action::Pause => {
                mouse::capture(false);
                screen = Screen::Pause;
            }
            Action::Resume => {
                mouse::capture(true);
                screen = Screen::Play;
            }
            Action::Menu => {
                mouse::capture(false);
                save_failed = progress.save(&path).is_err();
                screen = Screen::Menu;
            }
            Action::Finish => {
                mouse::capture(false);
                progress.record(game.result.clone());
                save_failed = progress.save(&path).is_err();
                screen = Screen::Results;
            }
            Action::Exit => {
                let _ = progress.save(&path);
                return;
            }
            Action::None => {}
        }
        next_frame().await;
    }
}

fn shot_wav() -> Vec<u8> {
    let samples = 2200_u32;
    let mut wave = Vec::with_capacity(44 + (samples * 2) as usize);
    wave.extend(b"RIFF");
    wave.extend((36 + samples * 2).to_le_bytes());
    wave.extend(b"WAVEfmt ");
    wave.extend(16_u32.to_le_bytes());
    wave.extend(1_u16.to_le_bytes());
    wave.extend(1_u16.to_le_bytes());
    wave.extend(22_050_u32.to_le_bytes());
    wave.extend(44_100_u32.to_le_bytes());
    wave.extend(2_u16.to_le_bytes());
    wave.extend(16_u16.to_le_bytes());
    wave.extend(b"data");
    wave.extend((samples * 2).to_le_bytes());
    let mut noise = 19_u32;
    for i in 0..samples {
        noise = noise.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
        let time = i as f32 / 22_050.0;
        let decay = (-time * 48.0).exp();
        let burst = (noise >> 16) as f32 / 32_768.0 - 1.0;
        let low = (std::f32::consts::TAU * 145.0 * time).sin();
        let sample = (decay * (burst * 0.43 + low * 0.51) * i16::MAX as f32) as i16;
        wave.extend(sample.to_le_bytes());
    }
    wave
}

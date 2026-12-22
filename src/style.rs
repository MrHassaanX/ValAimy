use crate::game::{Drill, ROUND_SECONDS, ResultLine, Session, Settings, Weapon};
use crate::progress::Progress;
use macroquad::prelude::*;

pub const BASE: Color = color_u8!(20, 22, 25, 255);
const PANEL: Color = color_u8!(31, 34, 37, 255);
const BORDER: Color = color_u8!(68, 72, 78, 255);
const ROSE: Color = color_u8!(255, 116, 126, 255);
const PALE: Color = color_u8!(239, 241, 244, 255);
const MUTED: Color = color_u8!(171, 180, 188, 255);

#[derive(Clone, Copy)]
pub enum Action {
    None,
    Start,
    Settings,
    Pause,
    Resume,
    Finish,
    Menu,
    Exit,
}

pub struct Ui {
    origin: Vec2,
    scale: f32,
    mouse: Vec2,
    clicked: bool,
}

impl Ui {
    pub fn begin() -> Self {
        let scale = (screen_width() / 1120.0)
            .min(screen_height() / 700.0)
            .max(0.01);
        let w = screen_width() / scale;
        let h = screen_height() / scale;
        set_default_camera();
        Self {
            origin: vec2((w - 1120.0) * 0.5, (h - 700.0) * 0.5),
            scale,
            mouse: Vec2::from(mouse_position()),
            clicked: is_mouse_button_pressed(MouseButton::Left),
        }
    }

    fn rect(&self, x: f32, y: f32, w: f32, h: f32) -> Rect {
        Rect::new(
            (x + self.origin.x) * self.scale,
            (y + self.origin.y) * self.scale,
            w * self.scale,
            h * self.scale,
        )
    }

    fn text(&self, label: &str, x: f32, y: f32, size: f32, color: Color) {
        let pixels = self.rect(x, y, 0.0, 0.0);
        draw_text(label, pixels.x, pixels.y, size * self.scale, color);
    }

    fn panel(&self, rect: Rect, fill: Color, stroke: Color) {
        draw_rectangle(rect.x, rect.y, rect.w, rect.h, fill);
        draw_rectangle_lines(rect.x, rect.y, rect.w, rect.h, 1.0, stroke);
    }

    fn button(&self, bounds: Rect, label: &str, primary: bool) -> bool {
        let hover = bounds.contains(self.mouse);
        let (fill, stroke, text) = match (primary, hover) {
            (true, true) => (color_u8!(255, 153, 160, 255), ROSE, BASE),
            (true, false) => (ROSE, ROSE, BASE),
            (false, true) => (color_u8!(69, 45, 50, 255), ROSE, PALE),
            (false, false) => (PANEL, BORDER, PALE),
        };
        self.panel(bounds, fill, stroke);
        let size = 25.0 * self.scale;
        let width = measure_text(label, None, size as u16, 1.0).width;
        draw_text(
            label,
            bounds.x + (bounds.w - width) * 0.5,
            bounds.y + (bounds.h + 14.0 * self.scale) * 0.5,
            size,
            text,
        );
        hover && self.clicked
    }

    fn section(&self, title: &str, x: f32, y: f32) {
        self.text(title, x, y, 19.0, ROSE);
    }

    pub fn menu(&self, progress: &mut Progress, save_failed: bool) -> Action {
        self.text("VAL AIM", 55., 72., 55., PALE);
        self.text("INDOOR TRAINING RANGE", 57., 105., 19., ROSE);
        if self.button(self.rect(780., 53., 138., 43.), "Settings", false) {
            return Action::Settings;
        }
        if self.button(self.rect(929., 53., 136., 43.), "Exit", false) {
            return Action::Exit;
        }
        self.section("TRAINING DRILL", 56., 161.);
        self.section("WEAPON", 605., 161.);
        for (index, drill) in Drill::ALL.into_iter().enumerate() {
            let y = 178. + index as f32 * 67.;
            let area = self.rect(56., y, 520., 57.);
            let selected = drill == progress.settings.drill;
            let hover = area.contains(self.mouse);
            self.panel(
                area,
                if selected {
                    color_u8!(60, 38, 44, 255)
                } else {
                    PANEL
                },
                if selected || hover { ROSE } else { BORDER },
            );
            self.text(drill.name(), 70., y + 23., 25., PALE);
            self.text(drill.description(), 70., y + 44., 17., MUTED);
            if self.clicked && hover {
                progress.settings.drill = drill;
            }
        }
        for (index, weapon) in Weapon::ALL.into_iter().enumerate() {
            let y = 178. + index as f32 * 67.;
            let profile = weapon.profile();
            let area = self.rect(606., y, 458., 57.);
            let selected = weapon == progress.settings.weapon;
            let hover = area.contains(self.mouse);
            self.panel(
                area,
                if selected {
                    color_u8!(60, 38, 44, 255)
                } else {
                    PANEL
                },
                if selected || hover { ROSE } else { BORDER },
            );
            self.text(profile.name, 620., y + 24., 25., PALE);
            let facts = format!(
                "{}  /  {} rounds  /  {:.0} RPM",
                if profile.auto { "Auto" } else { "Semi" },
                profile.magazine,
                60.0 / profile.interval
            );
            self.text(&facts, 620., y + 45., 17., MUTED);
            if self.clicked && hover {
                progress.settings.weapon = weapon;
            }
        }
        let points = progress.best(progress.settings.drill, progress.settings.weapon);
        self.text(&format!("Personal best   {points}"), 56., 553., 29., PALE);
        let recent = progress.history.first().map(|r| {
            format!(
                "Last round   {}   /   {} pts   /   {:.0}% accuracy",
                r.drill.name(),
                r.points,
                r.accuracy()
            )
        });
        if let Some(recent) = recent {
            self.text(&recent, 56., 581., 19., MUTED);
        }
        self.text(
            "WASD move    Mouse aim    Left fire    Right ADS    R reload    Esc pause",
            56.,
            643.,
            19.,
            MUTED,
        );
        if save_failed {
            self.text(
                "Progress could not be saved on this computer.",
                56.,
                673.,
                18.,
                ROSE,
            );
        }
        if self.button(self.rect(826., 540., 238., 62.), "Play    [Enter]", true) {
            Action::Start
        } else {
            Action::None
        }
    }

    pub fn settings(&self, settings: &mut Settings) -> Action {
        self.text("Settings", 55., 83., 52., PALE);
        self.text(
            "Changes apply the next time you enter the range.",
            56.,
            121.,
            22.,
            MUTED,
        );
        self.slider(
            "Mouse sensitivity",
            &mut settings.sensitivity,
            0.25,
            2.5,
            176.,
        );
        self.slider("Field of view", &mut settings.fov, 50., 100., 255.);
        self.slider("Target size", &mut settings.target_size, 0.65, 1.6, 334.);
        self.slider("Crosshair size", &mut settings.crosshair, 4., 18., 413.);
        self.slider("Sound volume", &mut settings.volume, 0., 1., 492.);
        if self.button(self.rect(56., 600., 210., 49.), "Save and return", true) {
            Action::Menu
        } else {
            Action::None
        }
    }

    fn slider(&self, label: &str, value: &mut f32, minimum: f32, maximum: f32, y: f32) {
        self.text(label, 56., y + 16., 26., PALE);
        let track = self.rect(56., y + 35., 710., 8.);
        let hit = self.rect(50., y + 23., 722., 32.);
        if hit.contains(self.mouse) && is_mouse_button_down(MouseButton::Left) {
            *value =
                minimum + ((self.mouse.x - track.x) / track.w).clamp(0., 1.) * (maximum - minimum);
        }
        let ratio = ((*value - minimum) / (maximum - minimum)).clamp(0.0, 1.0);
        draw_rectangle(track.x, track.y, track.w, track.h, BORDER);
        draw_rectangle(track.x, track.y, ratio * track.w, track.h, ROSE);
        draw_circle(
            track.x + ratio * track.w,
            track.y + track.h * 0.5,
            9.0 * self.scale,
            PALE,
        );
        self.text(&format!("{value:.2}"), 789., y + 45., 24., MUTED);
    }

    pub fn pause(&self) -> Action {
        let bounds = self.rect(336., 175., 448., 350.);
        self.panel(bounds, BASE, BORDER);
        self.text("Paused", 367., 246., 49., PALE);
        if self.button(self.rect(370., 279., 378., 50.), "Resume    [Esc]", true) {
            return Action::Resume;
        }
        if self.button(self.rect(370., 341., 378., 50.), "Restart drill", false) {
            return Action::Start;
        }
        if self.button(self.rect(370., 403., 378., 50.), "Training menu", false) {
            return Action::Menu;
        }
        Action::None
    }

    pub fn results(&self, result: &ResultLine, progress: &Progress) -> Action {
        self.text("Round results", 56., 96., 55., PALE);
        self.text(
            &format!(
                "{}   /   {}",
                result.drill.name(),
                result.weapon.profile().name
            ),
            56.,
            133.,
            24.,
            ROSE,
        );
        let personal = progress.best(result.drill, result.weapon);
        let reaction = result.reaction_seconds.map_or_else(
            || "-".to_owned(),
            |seconds| format!("{:.0} ms", seconds * 1000.0),
        );
        let entries = [
            ("SCORE", result.points.to_string()),
            ("ACCURACY", format!("{:.1}%", result.accuracy())),
            ("PERSONAL BEST", personal.to_string()),
            ("SHOTS", result.shots.to_string()),
            ("HITS", result.hits.to_string()),
            ("MISSES", (result.shots - result.hits).to_string()),
            ("AVERAGE REACTION", reaction),
        ];
        for (i, (label, value)) in entries.iter().enumerate() {
            let x = 56. + (i % 3) as f32 * 339.;
            let y = 172. + (i / 3) as f32 * 122.;
            self.panel(self.rect(x, y, 318., 100.), PANEL, BORDER);
            self.section(label, x + 15., y + 29.);
            self.text(value, x + 15., y + 76., 42., PALE);
        }
        if self.button(self.rect(56., 573., 222., 53.), "Retry drill", true) {
            return Action::Start;
        }
        if self.button(self.rect(290., 573., 235., 53.), "Training menu", false) {
            return Action::Menu;
        }
        Action::None
    }
}

pub fn hud(game: &Session) {
    let w = screen_width();
    let h = screen_height();
    let center = vec2(w * 0.5, h * 0.5);
    let offset = game.settings.crosshair;
    let stroke = if game.hit_marker > 0.0 { ROSE } else { WHITE };
    for axis in [Vec2::X, Vec2::Y] {
        for direction in [-1.0, 1.0] {
            let start = center + axis * (2.2 * direction);
            let end = center + axis * (offset * direction);
            draw_line(start.x, start.y, end.x, end.y, 3.4, BLACK);
            draw_line(start.x, start.y, end.x, end.y, 1.45, stroke);
        }
    }
    draw_rectangle(20., 20., 166., 68., color_u8!(17, 19, 21, 228));
    draw_text(game.settings.drill.name(), 33., 44., 20., ROSE);
    draw_text(
        format!("{:02}s", (ROUND_SECONDS - game.elapsed).ceil() as u32),
        33.,
        73.,
        29.,
        PALE,
    );
    draw_text("ESC  PAUSE", w - 127., 38., 18., PALE);
    draw_rectangle(20., h - 68., 330., 49., color_u8!(17, 19, 21, 228));
    draw_text(
        format!(
            "{} pts   {} hits   {} misses   {:.0}%",
            game.result.points,
            game.result.hits,
            game.result.shots - game.result.hits,
            game.result.accuracy()
        ),
        32.,
        h - 36.,
        21.,
        PALE,
    );
    draw_rectangle(w - 199., h - 85., 178., 66., color_u8!(17, 19, 21, 228));
    let profile = game.settings.weapon.profile();
    let status = if game.reload_left > 0.0 {
        "Reloading"
    } else if game.magazine == 0 && game.reserve > 0 {
        "R to reload"
    } else {
        profile.name
    };
    draw_text(status, w - 186., h - 59., 19., ROSE);
    draw_text(
        format!("{:02}  /  {:02}", game.magazine, game.reserve),
        w - 186.,
        h - 32.,
        25.,
        PALE,
    );
}

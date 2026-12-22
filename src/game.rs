use macroquad::prelude::*;
use serde::{Deserialize, Serialize};

pub const ROUND_SECONDS: f32 = 30.0;
const START: Vec3 = vec3(0.0, 1.7, 8.0);

#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
pub enum Drill {
    #[default]
    Practice,
    Flick,
    Tracking,
    Spray,
    Burst,
}

impl Drill {
    pub const ALL: [Self; 5] = [
        Self::Practice,
        Self::Flick,
        Self::Tracking,
        Self::Spray,
        Self::Burst,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Self::Practice => "Practice",
            Self::Flick => "Flick",
            Self::Tracking => "Tracking",
            Self::Spray => "Spray",
            Self::Burst => "Burst",
        }
    }

    pub fn description(self) -> &'static str {
        match self {
            Self::Practice => "Clear three static targets and their replacements.",
            Self::Flick => "Snap from one small target to the next.",
            Self::Tracking => "Follow the moving target and keep landing hits.",
            Self::Spray => "Hold fire on the board and watch the impact pattern.",
            Self::Burst => "Land three hits per burst. Reset between bursts.",
        }
    }
}

#[derive(Clone, Copy, Debug, Default, Deserialize, Eq, PartialEq, Serialize)]
pub enum Weapon {
    #[default]
    Vandal,
    Phantom,
    Sheriff,
    Guardian,
    Operator,
}

pub struct Profile {
    pub name: &'static str,
    pub magazine: u16,
    pub reserve: u16,
    pub interval: f32,
    pub reload: f32,
    pub recoil: f32,
    pub spread: f32,
    pub zoom: f32,
    pub auto: bool,
}

impl Weapon {
    pub const ALL: [Self; 5] = [
        Self::Vandal,
        Self::Phantom,
        Self::Sheriff,
        Self::Guardian,
        Self::Operator,
    ];

    pub fn profile(self) -> Profile {
        match self {
            Self::Vandal => Profile {
                name: "Vandal",
                magazine: 25,
                reserve: 75,
                interval: 0.103,
                reload: 2.1,
                recoil: 0.017,
                spread: 0.0023,
                zoom: 1.27,
                auto: true,
            },
            Self::Phantom => Profile {
                name: "Phantom",
                magazine: 30,
                reserve: 90,
                interval: 0.087,
                reload: 1.9,
                recoil: 0.013,
                spread: 0.0021,
                zoom: 1.25,
                auto: true,
            },
            Self::Sheriff => Profile {
                name: "Sheriff",
                magazine: 6,
                reserve: 24,
                interval: 0.24,
                reload: 2.0,
                recoil: 0.041,
                spread: 0.003,
                zoom: 1.0,
                auto: false,
            },
            Self::Guardian => Profile {
                name: "Guardian",
                magazine: 12,
                reserve: 36,
                interval: 0.17,
                reload: 1.85,
                recoil: 0.027,
                spread: 0.0015,
                zoom: 1.5,
                auto: false,
            },
            Self::Operator => Profile {
                name: "Operator",
                magazine: 5,
                reserve: 10,
                interval: 0.77,
                reload: 2.6,
                recoil: 0.077,
                spread: 0.001,
                zoom: 2.5,
                auto: false,
            },
        }
    }
}

#[derive(Clone, Deserialize, Serialize)]
#[serde(default)]
pub struct Settings {
    pub drill: Drill,
    pub weapon: Weapon,
    pub sensitivity: f32,
    pub fov: f32,
    pub target_size: f32,
    pub crosshair: f32,
    pub volume: f32,
}

impl Default for Settings {
    fn default() -> Self {
        Self {
            drill: Drill::Practice,
            weapon: Weapon::Vandal,
            sensitivity: 1.0,
            fov: 68.0,
            target_size: 1.0,
            crosshair: 8.0,
            volume: 0.35,
        }
    }
}

#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct ResultLine {
    pub drill: Drill,
    pub weapon: Weapon,
    pub points: u32,
    pub shots: u32,
    pub hits: u32,
    pub reaction_seconds: Option<f32>,
}

impl ResultLine {
    pub fn accuracy(&self) -> f32 {
        if self.shots == 0 {
            0.0
        } else {
            self.hits as f32 * 100.0 / self.shots as f32
        }
    }
}

#[derive(Clone, Debug)]
pub struct Target {
    pub center: Vec3,
    pub radius: f32,
    born: f32,
    anchor: Vec3,
    pub flash: f32,
}

#[derive(Default)]
pub struct Input {
    pub look: Vec2,
    pub movement: Vec2,
    pub pressed: bool,
    pub held: bool,
    pub aim: bool,
    pub reload: bool,
}

pub struct Session {
    pub settings: Settings,
    pub position: Vec3,
    pub yaw: f32,
    pub pitch: f32,
    pub elapsed: f32,
    pub magazine: u16,
    pub reserve: u16,
    pub reload_left: f32,
    pub aim: f32,
    pub kick: f32,
    pub muzzle: f32,
    pub hit_marker: f32,
    pub targets: Vec<Target>,
    pub impacts: Vec<Vec3>,
    pub result: ResultLine,
    cooldown: f32,
    shot_chain: u8,
    burst_hits: u8,
    movement_phase: f32,
    reaction_sum: f32,
    reaction_count: u32,
    entropy: u64,
}

impl Session {
    pub fn new(settings: Settings, seed: u64) -> Self {
        let profile = settings.weapon.profile();
        let result = ResultLine {
            drill: settings.drill,
            weapon: settings.weapon,
            points: 0,
            shots: 0,
            hits: 0,
            reaction_seconds: None,
        };
        let mut session = Self {
            settings,
            position: START,
            yaw: 0.0,
            pitch: 0.0,
            elapsed: 0.0,
            magazine: profile.magazine,
            reserve: profile.reserve,
            reload_left: 0.0,
            aim: 0.0,
            kick: 0.0,
            muzzle: 0.0,
            hit_marker: 0.0,
            targets: Vec::with_capacity(3),
            impacts: Vec::with_capacity(120),
            result,
            cooldown: 0.0,
            shot_chain: 0,
            burst_hits: 0,
            movement_phase: 0.0,
            reaction_sum: 0.0,
            reaction_count: 0,
            entropy: seed,
        };
        let count = if session.settings.drill == Drill::Practice {
            3
        } else {
            1
        };
        for index in 0..count {
            let initial = (count == 3).then_some((index as f32 - 1.0) * 2.5);
            let target = session.make_target(initial);
            session.targets.push(target);
        }
        session
    }

    fn sample(&mut self) -> f32 {
        self.entropy = self
            .entropy
            .wrapping_mul(6_364_136_223_846_793_005)
            .wrapping_add(1);
        (self.entropy >> 40) as f32 / 16_777_216.0
    }

    fn make_target(&mut self, initial_x: Option<f32>) -> Target {
        let radius = match self.settings.drill {
            Drill::Practice => 0.55,
            Drill::Flick => 0.42,
            Drill::Tracking => 0.48,
            Drill::Spray => 1.14,
            Drill::Burst => 0.58,
        } * self.settings.target_size;
        let center = match self.settings.drill {
            Drill::Spray => vec3(0.0, 1.7, -6.0),
            Drill::Tracking => vec3(0.0, 2.05, -10.0),
            _ => {
                let mut candidate = vec3(
                    initial_x.unwrap_or((self.sample() - 0.5) * 9.0),
                    1.35 + self.sample() * 1.5,
                    -7.0 - self.sample() * 8.0,
                );
                for _ in 0..8 {
                    if self.targets.iter().all(|other| {
                        (other.center.truncate() - candidate.truncate()).length()
                            > radius + other.radius + 0.22
                    }) {
                        break;
                    }
                    candidate.x = (self.sample() - 0.5) * 9.0;
                    candidate.y = 1.35 + self.sample() * 1.5;
                }
                candidate
            }
        };
        Target {
            center,
            radius,
            born: self.elapsed,
            anchor: center,
            flash: 0.0,
        }
    }

    pub fn forward(&self) -> Vec3 {
        direction(self.yaw, self.pitch)
    }

    pub fn sway(&self) -> f32 {
        self.movement_phase.sin() * 0.017 * (1.0 - self.aim)
    }

    pub fn finished(&self) -> bool {
        self.elapsed >= ROUND_SECONDS
    }

    pub fn update(&mut self, input: &Input, frame: f32) -> bool {
        if self.finished() {
            return false;
        }
        self.elapsed = (self.elapsed + frame).min(ROUND_SECONDS);
        let delta = frame.min(0.05);
        let profile = self.settings.weapon.profile();
        self.yaw += input.look.x * self.settings.sensitivity;
        self.pitch = (self.pitch - input.look.y * self.settings.sensitivity).clamp(-1.36, 1.36);
        let forward = direction(self.yaw, 0.0);
        let right = forward.cross(Vec3::Y);
        let movement = input.movement.clamp_length_max(1.0);
        self.position +=
            (forward * movement.y + right * movement.x) * (4.7 - self.aim * 2.6) * delta;
        self.position.x = self.position.x.clamp(-7.5, 7.5);
        self.position.z = self.position.z.clamp(-3.7, 10.0);
        self.movement_phase += movement.length() * delta * 10.0;
        let desired_aim = if input.aim && profile.zoom > 1.0 {
            1.0
        } else {
            0.0
        };
        self.aim += (desired_aim - self.aim) * (11.0 * delta).min(1.0);
        self.kick *= (-19.0 * delta).exp();
        self.muzzle = (self.muzzle - delta).max(0.0);
        self.hit_marker = (self.hit_marker - delta).max(0.0);
        self.cooldown -= delta;
        for target in &mut self.targets {
            target.flash = (target.flash - delta).max(0.0);
            if self.settings.drill == Drill::Tracking {
                target.center.x = target.anchor.x + (self.elapsed * 1.55).sin() * 4.1;
                target.center.y = target.anchor.y + (self.elapsed * 2.1).sin() * 0.64;
            }
        }
        if self.reload_left > 0.0 {
            self.reload_left -= delta;
            if self.reload_left <= 0.0 {
                let transfer = (profile.magazine - self.magazine).min(self.reserve);
                self.magazine += transfer;
                self.reserve -= transfer;
            }
            return false;
        }
        if input.reload && self.magazine < profile.magazine && self.reserve != 0 {
            self.reload_left = profile.reload;
            return false;
        }
        if self.cooldown < -0.28 {
            self.shot_chain = 0;
            self.burst_hits = 0;
        }
        let trigger = input.pressed || (profile.auto && input.held);
        if trigger && self.cooldown <= 0.0 && self.magazine != 0 && !self.finished() {
            self.cooldown = profile.interval;
            self.fire(&profile, movement.length());
            return true;
        }
        false
    }

    fn fire(&mut self, profile: &Profile, movement: f32) {
        self.magazine -= 1;
        self.result.shots += 1;
        self.shot_chain = self.shot_chain.saturating_add(1);
        let spread = profile.spread
            * (1.0 + movement * 2.3 + self.shot_chain as f32 * 0.12)
            * (1.0 - self.aim * 0.7);
        let yaw = self.yaw + (self.sample() - 0.5) * spread;
        let pitch = self.pitch + (self.sample() - 0.5) * spread;
        let ray = direction(yaw, pitch);
        if let Some((index, impact)) = self
            .targets
            .iter()
            .enumerate()
            .filter_map(|(index, target)| {
                hit_point(self.position, ray, target).map(|point| (index, point))
            })
            .min_by(|a, b| {
                a.1.distance_squared(self.position)
                    .total_cmp(&b.1.distance_squared(self.position))
            })
        {
            self.record_hit(index, impact);
        }
        self.pitch = (self.pitch + profile.recoil * (1.0 - self.aim * 0.48)).min(1.36);
        self.yaw += (self.sample() - 0.5) * profile.recoil * 0.55;
        self.kick = 1.0;
        self.muzzle = 0.045;
    }

    fn record_hit(&mut self, index: usize, impact: Vec3) {
        let target = &mut self.targets[index];
        self.result.points += 100;
        self.result.hits += 1;
        self.hit_marker = 0.15;
        if target.flash == 0.0 && !target.born.is_sign_negative() {
            self.reaction_sum += self.elapsed - target.born;
            self.reaction_count += 1;
            self.result.reaction_seconds = Some(self.reaction_sum / self.reaction_count as f32);
            target.born = -1.0;
        }
        target.flash = 0.13;
        match self.settings.drill {
            Drill::Tracking => {}
            Drill::Spray => {
                if self.impacts.len() == 120 {
                    self.impacts.remove(0);
                }
                self.impacts.push(impact);
            }
            Drill::Burst => {
                if self.shot_chain <= 3 {
                    self.burst_hits += 1;
                }
                if self.burst_hits == 3 {
                    self.replace(index);
                    self.burst_hits = 0;
                }
            }
            Drill::Practice | Drill::Flick => self.replace(index),
        }
    }

    fn replace(&mut self, index: usize) {
        self.targets[index] = self.make_target(None);
        self.result.points += 50;
    }
}

fn direction(yaw: f32, pitch: f32) -> Vec3 {
    vec3(
        yaw.sin() * pitch.cos(),
        pitch.sin(),
        -yaw.cos() * pitch.cos(),
    )
}

fn hit_point(origin: Vec3, ray: Vec3, target: &Target) -> Option<Vec3> {
    if ray.z.abs() < 0.0001 {
        return None;
    }
    let distance = (target.center.z - origin.z) / ray.z;
    if distance <= 0.0 {
        return None;
    }
    let impact = origin + ray * distance;
    (impact.distance_squared(target.center) <= target.radius * target.radius).then_some(impact)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn shoot() -> Input {
        Input {
            pressed: true,
            held: true,
            ..Default::default()
        }
    }

    #[test]
    fn every_weapon_fires_and_reloads() {
        for weapon in Weapon::ALL {
            let mut game = Session::new(
                Settings {
                    weapon,
                    ..Default::default()
                },
                8,
            );
            assert!(game.update(&shoot(), 0.016));
            assert_eq!(game.magazine, weapon.profile().magazine - 1);
            game.update(
                &Input {
                    reload: true,
                    ..Default::default()
                },
                0.016,
            );
            for _ in 0..72 {
                game.update(&Input::default(), 0.05);
            }
            assert_eq!(game.magazine, weapon.profile().magazine);
            assert_eq!(game.reserve, weapon.profile().reserve - 1);
        }
    }

    #[test]
    fn all_drills_start_with_targets_and_expire() {
        for drill in Drill::ALL {
            let mut game = Session::new(
                Settings {
                    drill,
                    ..Default::default()
                },
                99,
            );
            assert_eq!(
                game.targets.len(),
                if drill == Drill::Practice { 3 } else { 1 }
            );
            assert!(
                game.targets
                    .iter()
                    .all(|target| target.center.z < game.position.z)
            );
            game.update(&Input::default(), ROUND_SECONDS);
            assert!(game.finished());
            assert!(!game.update(&shoot(), 0.016));
        }
    }

    #[test]
    fn centered_hit_scores_and_replaces_a_static_target() {
        let mut game = Session::new(
            Settings {
                drill: Drill::Flick,
                ..Default::default()
            },
            52,
        );
        game.targets[0].center = vec3(0.0, 1.7, -8.0);
        assert!(game.update(&shoot(), 0.016));
        assert_eq!(game.result.hits, 1);
        assert_eq!(game.result.points, 150);
        assert_eq!(game.result.accuracy(), 100.0);
        assert!(game.result.reaction_seconds.is_some());
        assert_ne!(game.targets[0].center, vec3(0.0, 1.7, -8.0));
    }

    #[test]
    fn spray_collects_impacts_and_tracks_first_reaction() {
        let mut game = Session::new(
            Settings {
                drill: Drill::Spray,
                ..Default::default()
            },
            32,
        );
        game.update(&shoot(), 0.016);
        let reaction = game.result.reaction_seconds;
        for _ in 0..12 {
            game.update(&Input::default(), 0.05);
        }
        game.update(&shoot(), 0.016);
        assert_eq!(game.impacts.len(), 2);
        assert_eq!(game.result.reaction_seconds, reaction);
    }

    #[test]
    fn tracking_moves_and_burst_rewards_three_hits() {
        let mut tracking = Session::new(
            Settings {
                drill: Drill::Tracking,
                ..Default::default()
            },
            7,
        );
        let initial = tracking.targets[0].center;
        tracking.update(&Input::default(), 0.4);
        assert_ne!(tracking.targets[0].center, initial);

        let mut burst = Session::new(
            Settings {
                drill: Drill::Burst,
                ..Default::default()
            },
            95,
        );
        for _ in 0..3 {
            burst.targets[0].center = vec3(0.0, 1.7, -8.0);
            burst.pitch = 0.0;
            burst.yaw = 0.0;
            burst.cooldown = 0.0;
            burst.update(&shoot(), 0.12);
        }
        assert_eq!(burst.result.hits, 3);
        assert_eq!(burst.result.points, 350);
    }

    #[test]
    fn movement_and_ads_are_enabled_only_for_supported_inputs() {
        let input = Input {
            movement: Vec2::Y,
            aim: true,
            ..Default::default()
        };
        let mut operator = Session::new(
            Settings {
                weapon: Weapon::Operator,
                ..Default::default()
            },
            9,
        );
        operator.update(&input, 0.05);
        assert!(operator.position.z < START.z);
        assert!(operator.aim > 0.0);
        let mut sheriff = Session::new(
            Settings {
                weapon: Weapon::Sheriff,
                ..Default::default()
            },
            9,
        );
        sheriff.update(&input, 0.05);
        assert_eq!(sheriff.aim, 0.0);
    }
}

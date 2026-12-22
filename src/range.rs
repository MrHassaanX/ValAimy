use crate::game::{Drill, Session, Weapon};
use macroquad::camera::Camera;
use macroquad::prelude::*;

pub struct Range {
    room: Mesh,
    labels: Vec<(Vec3, &'static str)>,
}

impl Range {
    pub fn new() -> Self {
        let mut room = mesh();
        let axes = [Vec3::X, Vec3::Y, Vec3::Z];
        let mut block = |p, size, color| add_box(&mut room, p, size, axes, color);
        let walls = color_u8!(145, 139, 125, 255);
        let dark = color_u8!(36, 38, 38, 255);
        let steel = color_u8!(65, 66, 65, 255);
        let paint = color_u8!(195, 153, 76, 255);
        block(
            vec3(0., -0.25, -5.),
            vec3(22., 0.5, 34.),
            color_u8!(102, 99, 86, 255),
        );
        block(vec3(0., 6.8, -5.), vec3(22., 0.3, 34.), dark);
        block(vec3(0., 3.4, 12.), vec3(22., 6.8, 0.25), walls);
        for side in [-1., 1.] {
            block(vec3(side * 10.9, 3.4, -5.), vec3(0.4, 6.8, 34.), walls);
            block(vec3(side * 10.64, 3.08, -5.), vec3(0.12, 2.1, 34.), dark);
            for depth in [9., 3., -3., -9., -15.] {
                block(
                    vec3(side * 10.56, 3.08, depth),
                    vec3(0.08, 2.1, 0.075),
                    steel,
                );
            }
        }
        for lane in [-7.8, -3.8, 3.8, 7.8] {
            block(vec3(lane, 0.006, -5.3), vec3(0.047, 0.009, 27.), paint);
            block(vec3(lane, 6.35, -5.), vec3(0.11, 0.18, 30.), steel);
            for depth in [4., 0., -4., -8., -12., -16.] {
                block(
                    vec3(lane + 0.18, 0.009, depth),
                    vec3(0.3, 0.014, 0.05),
                    paint,
                );
            }
        }
        block(vec3(0., 0.008, 6.9), vec3(21.8, 0.014, 0.13), paint);
        for lane in [-8.2, -4.3, 4.3, 8.2] {
            block(vec3(lane, 1.12, 8.9), vec3(0.15, 2.24, 2.7), dark);
            block(vec3(lane, 1.13, 7.5), vec3(0.22, 2.26, 0.12), paint);
        }
        for depth in [9.5, 4., -1.5, -7., -12.5, -18.] {
            block(vec3(0., 6.33, depth - 0.45), vec3(21.8, 0.54, 0.15), steel);
            for lane in [-6.25, 0., 6.25] {
                block(vec3(lane, 6.27, depth), vec3(2.85, 0.18, 0.49), dark);
                block(
                    vec3(lane, 6.15, depth),
                    vec3(2.72, 0.06, 0.32),
                    color_u8!(255, 244, 211, 255),
                );
            }
        }
        for i in 0..12 {
            let y = 0.21 + i as f32 * 0.57;
            let ramp = [Vec3::X, vec3(0., 0.94, 0.34), vec3(0., -0.34, 0.94)];
            add_box(
                &mut room,
                vec3(0., y, -21.55),
                vec3(21.8, 0.28, 0.86),
                ramp,
                steel,
            );
        }
        Self {
            room,
            labels: vec![
                (vec3(-6., 5.15, -20.91), "LANE 01"),
                (vec3(0., 5.15, -20.91), "LANE 02"),
                (vec3(6., 5.15, -20.91), "LANE 03"),
            ],
        }
    }

    pub fn draw(&self, game: &Session) {
        let forward = game.forward();
        let zoom = game.settings.weapon.profile().zoom;
        let fov = (game.settings.fov / (1.0 + (zoom - 1.0) * game.aim)).to_radians();
        let camera = Camera3D {
            position: game.position,
            target: game.position + forward,
            up: Vec3::Y,
            fovy: fov,
            z_near: 0.04,
            z_far: 70.0,
            ..Default::default()
        };
        set_camera(&camera);
        draw_mesh(&self.room);
        let mut targets = mesh();
        for target in &game.targets {
            let color = if target.flash > 0.0 {
                color_u8!(255, 252, 186, 255)
            } else {
                match game.settings.drill {
                    Drill::Tracking => color_u8!(103, 227, 188, 255),
                    Drill::Burst => color_u8!(247, 156, 82, 255),
                    _ => color_u8!(238, 217, 170, 255),
                }
            };
            disk(
                &mut targets,
                target.center,
                target.radius * 1.04,
                color_u8!(49, 44, 37, 255),
            );
            disk(
                &mut targets,
                target.center + Vec3::Z * 0.006,
                target.radius,
                color,
            );
            disk(
                &mut targets,
                target.center + Vec3::Z * 0.011,
                target.radius * 0.72,
                color_u8!(69, 57, 41, 255),
            );
            disk(
                &mut targets,
                target.center + Vec3::Z * 0.016,
                target.radius * 0.54,
                color,
            );
            disk(
                &mut targets,
                target.center + Vec3::Z * 0.021,
                target.radius * 0.29,
                color_u8!(215, 94, 45, 255),
            );
        }
        for impact in &game.impacts {
            disk(
                &mut targets,
                *impact + Vec3::Z * 0.026,
                0.021,
                color_u8!(28, 24, 20, 255),
            );
        }
        draw_mesh(&targets);
        draw_weapon(game, forward, fov);
        set_default_camera();
        for (center, label) in &self.labels {
            if (*center - game.position).dot(forward) <= 0.0 {
                continue;
            }
            let projected = camera.matrix().project_point3(*center);
            let point = vec2(
                (projected.x + 1.0) * screen_width() * 0.5,
                (1.0 - projected.y) * screen_height() * 0.5,
            );
            let size = (425.0 / (*center - game.position).length()).clamp(11.0, 22.0);
            let width = measure_text(label, None, size as u16, 1.0).width;
            draw_rectangle(
                point.x - width * 0.5 - 8.0,
                point.y - size,
                width + 16.0,
                size + 5.0,
                color_u8!(33, 33, 30, 255),
            );
            draw_rectangle(
                point.x - width * 0.5 - 8.0,
                point.y + 4.0,
                width + 16.0,
                1.0,
                color_u8!(193, 148, 73, 255),
            );
            draw_text(
                label,
                point.x - width * 0.5,
                point.y,
                size,
                color_u8!(229, 203, 158, 255),
            );
        }
    }
}

fn mesh() -> Mesh {
    Mesh {
        vertices: Vec::new(),
        indices: Vec::new(),
        texture: None,
    }
}

fn vertex(p: Vec3, shade: Color) -> Vertex {
    Vertex::new(p.x, p.y, p.z, 0.0, 0.0, shade)
}

fn add_box(mesh: &mut Mesh, center: Vec3, size: Vec3, axes: [Vec3; 3], color: Color) {
    let half = size * 0.5;
    let mut points = [Vec3::ZERO; 8];
    for (i, point) in points.iter_mut().enumerate() {
        let x = if i & 1 == 0 { -half.x } else { half.x };
        let y = if i & 2 == 0 { -half.y } else { half.y };
        let z = if i & 4 == 0 { -half.z } else { half.z };
        *point = center + axes[0] * x + axes[1] * y + axes[2] * z;
    }
    for (face, brightness) in [
        ([0, 2, 3, 1], 0.61),
        ([4, 5, 7, 6], 0.78),
        ([0, 4, 6, 2], 0.72),
        ([1, 3, 7, 5], 0.91),
        ([0, 1, 5, 4], 0.56),
        ([2, 6, 7, 3], 1.0),
    ] {
        let start = mesh.vertices.len() as u16;
        let shade = Color::new(
            color.r * brightness,
            color.g * brightness,
            color.b * brightness,
            color.a,
        );
        mesh.vertices.extend(face.map(|i| vertex(points[i], shade)));
        mesh.indices
            .extend([start, start + 1, start + 2, start, start + 2, start + 3]);
    }
}

fn disk(mesh: &mut Mesh, center: Vec3, radius: f32, color: Color) {
    let start = mesh.vertices.len() as u16;
    mesh.vertices.push(vertex(center, color));
    for index in 0..=24 {
        let angle = index as f32 * std::f32::consts::TAU / 24.0;
        mesh.vertices.push(vertex(
            center + vec3(angle.cos(), angle.sin(), 0.0) * radius,
            color,
        ));
        if index > 0 {
            mesh.indices
                .extend([start, start + index, start + index + 1]);
        }
    }
}

fn draw_weapon(game: &Session, forward: Vec3, fov: f32) {
    let right = forward.cross(Vec3::Y).normalize();
    let up = right.cross(forward).normalize();
    let pitch = game.kick * 0.11 - game.reload_left.min(0.45) * 0.6;
    let yaw = (1.0 - game.aim) * 0.13;
    let forward = (forward * yaw.cos() - right * yaw.sin() + up * pitch).normalize();
    let right = forward.cross(up).normalize();
    let up = right.cross(forward).normalize();
    let scale = (fov * 0.5).tan() / (68.0_f32.to_radians() * 0.5).tan();
    let reload = if game.reload_left > 0.0 {
        (std::f32::consts::PI * game.reload_left / game.settings.weapon.profile().reload).sin()
    } else {
        0.0
    };
    let hip_x = if game.settings.weapon == Weapon::Sheriff {
        0.26
    } else {
        0.41
    };
    let center = game.position + right * ((hip_x * (1.0 - game.aim) + game.sway()) * scale)
        - up * ((0.37 - game.aim * 0.22 + reload * 0.58) * scale)
        + forward * (0.91 - game.kick * 0.075);
    let axes = [right, up, forward];
    let mut weapon = mesh();
    let mut part = |x: f32, y: f32, z: f32, size: Vec3, shade| {
        add_box(
            &mut weapon,
            center + right * (x * scale) + up * (y * scale) + forward * z,
            vec3(size.x * scale, size.y * scale, size.z),
            axes,
            shade,
        );
    };
    let metal = match game.settings.weapon {
        Weapon::Vandal => color_u8!(107, 85, 74, 255),
        Weapon::Phantom => color_u8!(79, 92, 105, 255),
        Weapon::Sheriff => color_u8!(145, 149, 152, 255),
        Weapon::Guardian => color_u8!(96, 104, 82, 255),
        Weapon::Operator => color_u8!(101, 103, 93, 255),
    };
    let black = color_u8!(43, 46, 47, 255);
    let grip = color_u8!(84, 66, 49, 255);
    let arm = color_u8!(43, 57, 67, 255);
    let is_pistol = game.settings.weapon == Weapon::Sheriff;
    let length = match game.settings.weapon {
        Weapon::Sheriff => 0.42,
        Weapon::Operator => 1.08,
        Weapon::Phantom => 0.92,
        Weapon::Guardian => 0.79,
        Weapon::Vandal => 0.72,
    };
    part(0., 0.0, 0.0, vec3(0.16, 0.14, 0.44), metal);
    part(0., 0.073, 0.18, vec3(0.13, 0.032, length * 0.70), black);
    part(
        0.,
        0.015,
        length * 0.57,
        vec3(0.11, 0.11, length * 0.72),
        metal,
    );
    part(
        0.,
        0.028,
        length * 0.91,
        vec3(0.055, 0.056, length * 0.29),
        black,
    );
    part(0., 0.106, length * 0.8, vec3(0.032, 0.039, 0.04), metal);
    for x in [-0.054, 0.054] {
        part(x, 0.108, -0.06, vec3(0.028, 0.046, 0.08), black);
    }
    part(0.018, -0.13, -0.04, vec3(0.124, 0.13, 0.15), grip);
    part(0.037, -0.205, -0.24, vec3(0.17, 0.17, 0.32), arm);
    if is_pistol {
        part(0., 0.019, 0.115, vec3(0.184, 0.16, 0.16), black);
    } else {
        part(0., -0.019, -0.32, vec3(0.17, 0.133, 0.31), black);
        part(
            0.,
            -0.16 - reload * 0.19,
            0.15,
            vec3(0.09, 0.22, 0.13),
            black,
        );
        part(
            -0.065,
            -0.088,
            length * 0.41,
            vec3(0.137, 0.115, 0.19),
            grip,
        );
        part(-0.105, -0.195, 0.15, vec3(0.15, 0.17, 0.33), arm);
        for n in 0..6 {
            part(
                0.,
                0.076,
                0.21 + n as f32 * 0.056,
                vec3(0.104, 0.028, 0.023),
                black,
            );
        }
    }
    if game.settings.weapon == Weapon::Phantom {
        part(0., 0.034, length, vec3(0.086, 0.09, 0.17), black);
    }
    if game.settings.weapon == Weapon::Operator {
        part(0., 0.12, 0.0, vec3(0.12, 0.045, 0.28), black);
        for side in [-1., 1.] {
            part(side * 0.077, 0.186, 0.055, vec3(0.035, 0.142, 0.4), metal);
            part(0., 0.18 + side * 0.069, 0.055, vec3(0.16, 0.03, 0.4), black);
        }
    }
    if game.muzzle > 0.0 {
        part(
            0.,
            0.034,
            length + 0.12,
            vec3(0.095, 0.10, 0.15),
            color_u8!(255, 203, 113, 255),
        );
        part(
            0.,
            0.032,
            length + 0.19,
            vec3(0.045, 0.04, 0.14),
            color_u8!(255, 242, 189, 255),
        );
    }
    draw_mesh(&weapon);
}

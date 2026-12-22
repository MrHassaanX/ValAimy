use crate::game::{Session, Weapon};
use macroquad::prelude::*;

struct Model {
    mesh: Mesh,
    origin: Vec3,
    right: Vec3,
    up: Vec3,
    forward: Vec3,
    scale: f32,
}

impl Model {
    fn point(&self, p: Vec3) -> Vec3 {
        self.origin
            + self.right * (p.x * self.scale)
            + self.up * (p.y * self.scale)
            + self.forward * p.z
    }

    fn face<const N: usize>(&mut self, points: [Vec3; N], color: Color) {
        // Macroquad's default geometry buffer caps each mesh submission at 5,000 indices.
        if self.mesh.indices.len() + (N - 2) * 3 >= 5_000 {
            draw_mesh(&self.mesh);
            self.mesh.vertices.clear();
            self.mesh.indices.clear();
        }
        let first = self.mesh.vertices.len() as u16;
        let vertices = points.map(|p| {
            let p = self.point(p);
            Vertex::new(p.x, p.y, p.z, 0.0, 0.0, color)
        });
        self.mesh.vertices.extend(vertices);
        for index in 1..(N as u16 - 1) {
            self.mesh
                .indices
                .extend([first, first + index, first + index + 1]);
        }
    }

    fn plate(&mut self, p: Vec3, size: Vec3, color: Color) {
        let hx = size.x * 0.5;
        let hy = size.y * 0.5;
        let bevel = hx.min(hy) * 0.36;
        let outline = [
            (-hx + bevel, -hy),
            (hx - bevel, -hy),
            (hx, -hy + bevel),
            (hx, hy - bevel),
            (hx - bevel, hy),
            (-hx + bevel, hy),
            (-hx, hy - bevel),
            (-hx, -hy + bevel),
        ];
        let end = |n: usize, z| p + vec3(outline[n].0, outline[n].1, z);
        let a = -size.z * 0.5;
        let b = size.z * 0.5;
        for (n, light) in [0.53, 0.63, 0.76, 0.99, 1.08, 0.88, 0.68, 0.57]
            .into_iter()
            .enumerate()
        {
            let i = (n + 1) % outline.len();
            self.face(
                [end(n, a), end(i, a), end(i, b), end(n, b)],
                shade(color, light),
            );
        }
        self.face(outline.map(|(x, y)| p + vec3(x, y, a)), shade(color, 0.78));
        self.face(outline.map(|(x, y)| p + vec3(x, y, b)), shade(color, 0.78));
    }

    fn collar(&mut self, p: Vec3, outer: f32, inner: f32, length: f32, color: Color) {
        let low = -length * 0.5;
        let high = length * 0.5;
        for section in 0..18 {
            let a = section as f32 * std::f32::consts::TAU / 18.0;
            let b = (section + 1) as f32 * std::f32::consts::TAU / 18.0;
            let circle = |r, t: f32, z| p + vec3(r * t.cos(), r * t.sin(), z);
            let a_out = |z| circle(outer, a, z);
            let b_out = |z| circle(outer, b, z);
            let a_in = |z| circle(inner, a, z);
            let b_in = |z| circle(inner, b, z);
            let light = 0.65 + 0.35 * ((a + b) * 0.5).sin().max(0.0);
            self.face(
                [a_out(low), b_out(low), b_out(high), a_out(high)],
                shade(color, light),
            );
            self.face(
                [a_in(high), b_in(high), b_in(low), a_in(low)],
                shade(color, 0.49),
            );
            self.face(
                [a_out(low), a_in(low), b_in(low), b_out(low)],
                shade(color, 0.86),
            );
            self.face(
                [a_out(high), b_out(high), b_in(high), a_in(high)],
                shade(color, 0.77),
            );
        }
    }
}

fn shade(color: Color, light: f32) -> Color {
    Color::new(
        (color.r * light).min(1.0),
        (color.g * light).min(1.0),
        (color.b * light).min(1.0),
        color.a,
    )
}

const STEEL: Color = color_u8!(92, 98, 105, 255);
const DARK: Color = color_u8!(37, 40, 43, 255);
const POLYMER: Color = color_u8!(51, 55, 56, 255);
const GLOVE: Color = color_u8!(89, 78, 63, 255);
const SLEEVE: Color = color_u8!(44, 56, 65, 255);

pub fn draw(game: &Session, camera_forward: Vec3, fov: f32) {
    let camera_right = camera_forward.cross(Vec3::Y).normalize();
    let camera_up = camera_right.cross(camera_forward).normalize();
    let profile = game.settings.weapon.profile();
    let load = (std::f32::consts::PI * game.reload_left.max(0.0) / profile.reload).sin();
    let yaw = (1.0 - game.aim) * 0.13 + load * 0.37;
    let pitch = game.kick * 0.10 - load * 0.31;
    let forward =
        (camera_forward * yaw.cos() - camera_right * yaw.sin() + camera_up * pitch).normalize();
    let right = forward.cross(camera_up).normalize();
    let up = right.cross(forward).normalize();
    let scale = (fov * 0.5).tan() / (68.0_f32.to_radians() * 0.5).tan();
    let weapon = game.settings.weapon;
    let hip = if weapon == Weapon::Sheriff {
        0.27
    } else {
        0.40
    };
    let sight = if weapon == Weapon::Operator {
        0.20
    } else {
        0.14
    };
    let drop = 0.36 + (sight - 0.36) * game.aim + load * 0.40;
    let origin = game.position + camera_right * ((hip * (1.0 - game.aim) + game.sway()) * scale)
        - camera_up * (drop * scale)
        + forward * (0.88 - game.kick * 0.073);
    let mut model = Model {
        mesh: Mesh {
            vertices: Vec::with_capacity(2450),
            indices: Vec::with_capacity(4000),
            texture: None,
        },
        origin,
        right,
        up,
        forward,
        scale,
    };
    let tip = if weapon == Weapon::Sheriff {
        revolver(&mut model)
    } else {
        rifle(&mut model, weapon, load)
    };
    if game.muzzle > 0.0 {
        let flash = color_u8!(255, 193, 89, 255);
        model.plate(
            vec3(0.0, 0.022, tip + 0.085),
            vec3(0.09, 0.083, 0.14),
            flash,
        );
        model.plate(
            vec3(0.0, 0.022, tip + 0.16),
            vec3(0.038, 0.038, 0.115),
            color_u8!(255, 245, 187, 255),
        );
    }
    draw_mesh(&model.mesh);
}

fn revolver(model: &mut Model) -> f32 {
    model.plate(vec3(0., 0.012, -0.054), vec3(0.149, 0.143, 0.235), STEEL);
    model.plate(vec3(0., 0.085, 0.114), vec3(0.103, 0.043, 0.39), STEEL);
    model.collar(
        vec3(0., -0.004, 0.106),
        0.092,
        0.012,
        0.139,
        color_u8!(83, 88, 93, 255),
    );
    for angle in 0..6 {
        let angle = angle as f32 * std::f32::consts::TAU / 6.;
        model.plate(
            vec3(angle.cos() * 0.079, angle.sin() * 0.083, 0.109),
            vec3(0.016, 0.018, 0.099),
            DARK,
        );
    }
    model.collar(vec3(0., 0.026, 0.315), 0.043, 0.020, 0.258, STEEL);
    model.collar(
        vec3(0., 0.026, 0.436),
        0.048,
        0.022,
        0.029,
        shade(STEEL, 1.18),
    );
    model.plate(vec3(0., 0.106, 0.375), vec3(0.017, 0.031, 0.025), DARK);
    model.plate(vec3(0., 0.108, -0.128), vec3(0.066, 0.019, 0.048), DARK);
    model.plate(
        vec3(0., -0.104, -0.103),
        vec3(0.106, 0.166, 0.104),
        color_u8!(110, 77, 57, 255),
    );
    hands(model, 0.05);
    0.45
}

fn rifle(model: &mut Model, weapon: Weapon, reload: f32) -> f32 {
    let (metal, fore, handguard, tip, mag_height) = match weapon {
        Weapon::Vandal => (
            color_u8!(99, 101, 104, 255),
            color_u8!(104, 74, 55, 255),
            0.39,
            0.83,
            0.22,
        ),
        Weapon::Phantom => (
            color_u8!(87, 96, 105, 255),
            color_u8!(57, 66, 73, 255),
            0.53,
            1.00,
            0.23,
        ),
        Weapon::Guardian => (
            color_u8!(88, 93, 91, 255),
            color_u8!(79, 87, 65, 255),
            0.46,
            0.95,
            0.145,
        ),
        Weapon::Operator => (
            color_u8!(102, 104, 92, 255),
            color_u8!(63, 67, 60, 255),
            0.45,
            1.15,
            0.125,
        ),
        Weapon::Sheriff => unreachable!(),
    };
    model.plate(vec3(0., 0.012, -0.028), vec3(0.142, 0.143, 0.40), metal);
    model.plate(
        vec3(0., 0.077, -0.028),
        vec3(0.137, 0.027, 0.41),
        shade(metal, 1.18),
    );
    model.plate(vec3(0.069, 0.032, -0.034), vec3(0.012, 0.043, 0.189), DARK);
    model.plate(vec3(0.078, 0.036, -0.067), vec3(0.026, 0.015, 0.08), STEEL);
    let fore_z = 0.18 + handguard * 0.5;
    model.plate(vec3(0., 0.013, fore_z), vec3(0.118, 0.109, handguard), fore);
    for n in 0..6 {
        let z = 0.24 + n as f32 * handguard * 0.145;
        model.plate(vec3(0., 0.082, z), vec3(0.083, 0.017, 0.022), metal);
        for side in [-1., 1.] {
            model.plate(
                vec3(side * 0.058, 0.016, z),
                vec3(0.007, 0.022, 0.037),
                DARK,
            );
        }
    }
    let barrel_start = 0.18 + handguard * 0.78;
    model.collar(
        vec3(0., 0.022, (barrel_start + tip) * 0.5),
        0.021,
        0.010,
        tip - barrel_start,
        shade(STEEL, 0.83),
    );
    let width = if weapon == Weapon::Phantom {
        0.043
    } else {
        0.029
    };
    let muzzle_length = if weapon == Weapon::Phantom {
        0.235
    } else {
        0.067
    };
    model.collar(
        vec3(0., 0.022, tip - muzzle_length * 0.45),
        width,
        0.014,
        muzzle_length,
        POLYMER,
    );
    model.collar(
        vec3(0., 0.022, tip + muzzle_length * 0.03),
        width * 0.97,
        0.015,
        0.016,
        STEEL,
    );
    model.plate(vec3(0., -0.031, -0.32), vec3(0.127, 0.114, 0.32), POLYMER);
    model.plate(vec3(0., -0.04, -0.46), vec3(0.139, 0.152, 0.039), DARK);
    model.plate(
        vec3(0.009, -0.126, -0.12),
        vec3(0.083, 0.181, 0.095),
        POLYMER,
    );
    let y = -0.108 - reload * 0.21;
    model.plate(
        vec3(0., y - mag_height * 0.28, 0.102),
        vec3(0.088, mag_height * 0.68, 0.11),
        DARK,
    );
    model.plate(
        vec3(0., y - mag_height * 0.64, 0.119),
        vec3(0.085, mag_height * 0.46, 0.11),
        POLYMER,
    );
    model.plate(
        vec3(0., y - mag_height * 0.89, 0.128),
        vec3(0.093, 0.024, 0.118),
        shade(metal, 0.88),
    );
    hands(model, 0.31);
    sights(model, weapon, barrel_start);
    tip
}

fn hands(model: &mut Model, support: f32) {
    model.plate(
        vec3(0.043, -0.155, -0.137),
        vec3(0.116, 0.123, 0.146),
        GLOVE,
    );
    model.plate(
        vec3(0.052, -0.208, -0.245),
        vec3(0.138, 0.127, 0.25),
        SLEEVE,
    );
    model.plate(
        vec3(-0.073, -0.077, support),
        vec3(0.096, 0.095, 0.143),
        GLOVE,
    );
    model.plate(
        vec3(-0.119, -0.179, support - 0.165),
        vec3(0.122, 0.12, 0.267),
        SLEEVE,
    );
    for finger in 0..4 {
        model.plate(
            vec3(-0.082, -0.039, support - 0.043 + finger as f32 * 0.026),
            vec3(0.056, 0.044, 0.019),
            shade(GLOVE, 1.12),
        );
    }
}

fn sights(model: &mut Model, weapon: Weapon, front: f32) {
    if weapon == Weapon::Operator {
        model.plate(vec3(0., 0.119, -0.015), vec3(0.113, 0.053, 0.266), DARK);
        model.collar(vec3(0., 0.206, 0.04), 0.065, 0.043, 0.420, POLYMER);
        model.collar(vec3(0., 0.206, -0.164), 0.086, 0.061, 0.12, DARK);
        model.collar(
            vec3(0., 0.206, 0.275),
            0.090,
            0.061,
            0.148,
            color_u8!(102, 104, 93, 255),
        );
        model.collar(
            vec3(0., 0.206, -0.232),
            0.080,
            0.064,
            0.017,
            color_u8!(71, 105, 105, 255),
        );
        model.plate(vec3(0., 0.292, 0.052), vec3(0.061, 0.047, 0.072), DARK);
    } else {
        model.plate(vec3(0., 0.1, front), vec3(0.062, 0.025, 0.037), DARK);
        model.plate(vec3(0., 0.126, front), vec3(0.014, 0.034, 0.018), STEEL);
        for side in [-1., 1.] {
            model.plate(
                vec3(side * 0.047, 0.125, -0.10),
                vec3(0.024, 0.062, 0.048),
                DARK,
            );
        }
    }
}

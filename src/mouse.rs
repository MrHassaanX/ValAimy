use macroquad::prelude::*;

#[cfg(windows)]
pub fn look() -> Option<Vec2> {
    use std::ffi::c_void;

    #[repr(C)]
    #[derive(Default)]
    struct Point {
        x: i32,
        y: i32,
    }

    #[repr(C)]
    #[derive(Default)]
    struct Bounds {
        left: i32,
        top: i32,
        right: i32,
        bottom: i32,
    }

    #[link(name = "user32")]
    unsafe extern "system" {
        #[link_name = "GetForegroundWindow"]
        fn foreground_window() -> *mut c_void;
        #[link_name = "GetWindowThreadProcessId"]
        fn window_process(window: *mut c_void, process: *mut u32) -> u32;
        #[link_name = "GetClientRect"]
        fn client_rect(window: *mut c_void, bounds: *mut Bounds) -> i32;
        #[link_name = "ClientToScreen"]
        fn to_screen(window: *mut c_void, point: *mut Point) -> i32;
        #[link_name = "GetCursorPos"]
        fn cursor_position(point: *mut Point) -> i32;
        #[link_name = "SetCursorPos"]
        fn set_cursor_position(x: i32, y: i32) -> i32;
    }

    // Only read and recenter the pointer while this process owns the foreground window.
    unsafe {
        let window = foreground_window();
        let mut process = 0;
        if window.is_null()
            || window_process(window, &mut process) == 0
            || process != std::process::id()
        {
            return None;
        }
        let mut bounds = Bounds::default();
        let mut cursor = Point::default();
        if client_rect(window, &mut bounds) == 0 || cursor_position(&mut cursor) == 0 {
            return None;
        }
        let mut center = Point {
            x: bounds.right / 2,
            y: bounds.bottom / 2,
        };
        if to_screen(window, &mut center) == 0 {
            return None;
        }
        let delta = vec2((cursor.x - center.x) as f32, (cursor.y - center.y) as f32);
        if delta.length_squared() > 0.0 {
            set_cursor_position(center.x, center.y);
        }
        Some(delta * 0.0022)
    }
}

#[cfg(not(windows))]
pub fn look() -> Option<Vec2> {
    Some(-mouse_delta_position() * vec2(screen_width(), screen_height()) * 0.0011)
}

pub fn capture(active: bool) {
    set_cursor_grab(active);
    show_mouse(!active);
    if active {
        let _ = look();
    }
}

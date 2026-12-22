use crate::game::{Drill, ResultLine, Settings, Weapon};
use serde::{Deserialize, Serialize};
use std::io;
use std::path::{Path, PathBuf};

#[derive(Default, Deserialize, Serialize)]
#[serde(default)]
pub struct Progress {
    pub settings: Settings,
    pub history: Vec<ResultLine>,
    best: Vec<ResultLine>,
}

impl Progress {
    pub fn load(path: &Path) -> Self {
        std::fs::read(path)
            .ok()
            .and_then(|data| serde_json::from_slice(&data).ok())
            .unwrap_or_default()
    }

    pub fn save(&self, path: &Path) -> io::Result<()> {
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        let temp = path.with_extension(format!("{}.tmp", std::process::id()));
        std::fs::write(&temp, serde_json::to_vec_pretty(self)?)?;
        std::fs::rename(&temp, path)
    }

    pub fn best(&self, drill: Drill, weapon: Weapon) -> u32 {
        self.best
            .iter()
            .find(|entry| entry.drill == drill && entry.weapon == weapon)
            .map_or(0, |entry| entry.points)
    }

    pub fn record(&mut self, result: ResultLine) {
        if let Some(entry) = self
            .best
            .iter_mut()
            .find(|entry| entry.drill == result.drill && entry.weapon == result.weapon)
        {
            if result.points > entry.points {
                *entry = result.clone();
            }
        } else {
            self.best.push(result.clone());
        }
        self.history.insert(0, result);
        self.history.truncate(50);
    }
}

pub fn data_path() -> PathBuf {
    std::env::var_os("LOCALAPPDATA")
        .or_else(|| std::env::var_os("XDG_DATA_HOME"))
        .map_or_else(std::env::temp_dir, PathBuf::from)
        .join("ValAim")
        .join("progress.json")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn retains_personal_bests_after_history_limit() {
        let mut progress = Progress::default();
        let mut line = ResultLine {
            drill: Drill::Flick,
            weapon: Weapon::Sheriff,
            points: 600,
            shots: 4,
            hits: 4,
            reaction_seconds: None,
        };
        progress.record(line.clone());
        line.points = 100;
        for _ in 0..55 {
            progress.record(line.clone());
        }
        assert_eq!(progress.history.len(), 50);
        assert_eq!(progress.best(Drill::Flick, Weapon::Sheriff), 600);
        let bytes = serde_json::to_vec(&progress).unwrap();
        assert_eq!(
            serde_json::from_slice::<Progress>(&bytes)
                .unwrap()
                .best(Drill::Flick, Weapon::Sheriff),
            600
        );
    }
}

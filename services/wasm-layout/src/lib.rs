//! Core types and LOD classification for Project Neuro-Genealogy's 3D graph engine.
//!
//! Planned Phase 3 expansion:
//! - Octree implementation for 3D Barnes-Hut force approximation (O(N log N))
//! - Flat typed-array buffer export for zero-copy transfer from Web Worker to Three.js
//! - Clan cluster nebula aggregation for Macro View (`Camera Z > 2000`)

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum LodLevel {
    /// Camera Z > 2000: glowing clan-cluster point cloud nebula
    Macro,
    /// 500 < Camera Z <= 2000: branch paths & pulsing electric-wave links
    Meso,
    /// Camera Z <= 500: full profile cards, photos & verification badge
    Micro,
}

pub fn select_lod(camera_z: f32) -> LodLevel {
    if camera_z > 2000.0 {
        LodLevel::Macro
    } else if camera_z > 500.0 {
        LodLevel::Meso
    } else {
        LodLevel::Micro
    }
}

#[derive(Debug, Clone, Copy)]
pub struct Node3D {
    pub x: f32,
    pub y: f32,
    pub z: f32,
    pub vx: f32,
    pub vy: f32,
    pub vz: f32,
    pub clan_id: u32,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_lod_thresholds() {
        assert_eq!(select_lod(2500.0), LodLevel::Macro);
        assert_eq!(select_lod(2000.0), LodLevel::Meso);
        assert_eq!(select_lod(500.1), LodLevel::Meso);
        assert_eq!(select_lod(500.0), LodLevel::Micro);
        assert_eq!(select_lod(120.0), LodLevel::Micro);
    }
}

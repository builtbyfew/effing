//! Compiles the bridge to Skia and links Skia, which `compile.mts` has put in `third-party`.

use std::{env, path::Path};

/// What Skia's own files were compiled with, where its headers depend on it.
const SKIA_DEFINES: [(&str, Option<&str>); 9] = [
    ("NDEBUG", None),
    ("SK_RELEASE", None),
    ("SK_DISABLE_TRACING", None),
    ("SK_ENABLE_LEGACY_SHADERCONTEXT", None),
    ("SK_GAMMA_APPLY_TO_A8", None),
    ("SK_R32_SHIFT", Some("0")),
    ("SK_CODEC_DECODES_JPEG", None),
    ("SK_CODEC_DECODES_PNG", None),
    ("SK_CODEC_DECODES_WEBP", None),
];

fn main() {
    let target = env::var("TARGET").unwrap();
    let third_party = Path::new(&env::var("CARGO_MANIFEST_DIR").unwrap()).join("third-party");

    let mut bridge = cxx_build::bridge("src/skia/bridge.rs");
    bridge
        .file("src/skia/bridge.cpp")
        .include(third_party.join("skia"))
        .std("c++20")
        // A fused multiply-add would move points that Skia itself puts elsewhere.
        .flag("-ffp-contract=off")
        .flag("-Wno-unused-parameter");
    for (name, value) in SKIA_DEFINES {
        bridge.define(name, value);
    }
    bridge.compile("effing-canvas-bridge");

    let library = third_party.join("skia-library").join(&target);
    // `compile.mts` writes the pins again whenever it fetches something.
    for changes in [
        Path::new("src/skia/bridge.rs"),
        Path::new("src/skia/bridge.h"),
        Path::new("src/skia/bridge.cpp"),
        &third_party.join("skia/pins.json"),
        &library.join("pins.json"),
    ] {
        println!("cargo:rerun-if-changed={}", changes.display());
    }
    println!("cargo:rustc-link-search={}", library.display());
    println!("cargo:rustc-link-lib=static=skia");
    // Only code that a release leaves out needs it, and it isn't there to link to but on a Mac.
    if target.contains("apple") && cfg!(target_os = "macos") {
        println!("cargo:rustc-link-lib=framework=ApplicationServices");
    }

    napi_build::setup();
}

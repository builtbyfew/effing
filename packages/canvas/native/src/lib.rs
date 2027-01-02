//! The native part of `@effing/canvas`. Takumi lays out text and JSX as Chrome does, Skia paints,
//! and this crate stands between the two and puts a canvas's 2D context on top.
//!
//! What JavaScript sees are the classes marked `#[napi]`. The TypeScript in `../src` finishes
//! them with what only exists over there, and documents them for their users.

mod context;
mod encode;
mod fonts;
mod image;
mod jsx;
mod paint;
mod skia;
mod styled;
mod text;
mod threads;

/// Runs when Node.js loads the addon.
#[napi_derive::module_init]
fn init() {
    skia::init();
}

/// An error that JavaScript throws.
fn error(message: impl std::fmt::Display) -> napi::Error {
    napi::Error::from_reason(message.to_string())
}

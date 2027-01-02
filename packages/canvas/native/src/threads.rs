//! Work that is shared between all processors.

use std::{
    num::NonZero,
    sync::atomic::{AtomicUsize, Ordering::Relaxed},
    thread,
};

/// How many threads are at it now, for everything together: several pictures can be drawn at once.
static BUSY: AtomicUsize = AtomicUsize::new(0);

/// Counts a thread for as long as it lives.
struct Busy;

impl Busy {
    fn start() -> Self {
        BUSY.fetch_add(1, Relaxed);
        Self
    }

    /// `None` when there is a thread for each processor already.
    fn start_below(most: usize) -> Option<Self> {
        let more = |busy| (busy < most).then_some(busy + 1);
        BUSY.try_update(Relaxed, Relaxed, more).is_ok().then(|| Self)
    }
}

impl Drop for Busy {
    fn drop(&mut self) {
        BUSY.fetch_sub(1, Relaxed);
    }
}

/// How many threads can work at once.
pub fn processors() -> usize {
    thread::available_parallelism().map_or(1, NonZero::get)
}

/// Does jobs 0 to `count`, in no particular order, and returns once all are done. Each thread starts
/// with `prepare`, for what its jobs need: when that gives this thread nothing, none are done, and
/// this returns `false`.
pub fn share<Tools>(
    count: usize,
    prepare: impl Fn() -> Option<Tools> + Sync,
    job: impl Fn(&mut Tools, usize) + Sync,
) -> bool {
    let processors = processors();
    let next = AtomicUsize::new(0);
    let take = || Some(next.fetch_add(1, Relaxed)).filter(|i| *i < count);

    // Goes until nothing is left to do, or there are more threads than processors: then somebody
    // else has started too.
    let help = |_busy: Busy| {
        let Some(mut tools) = prepare() else { return };
        while BUSY.load(Relaxed) <= processors
            && let Some(i) = take()
        {
            job(&mut tools, i);
        }
    };
    let help = &help;

    let _busy = Busy::start();
    let Some(mut tools) = prepare() else { return false };
    thread::scope(|scope| {
        while let Some(i) = take() {
            // No more than there are jobs left. This looks again each time, as a processor can be
            // free only later on.
            for _ in next.load(Relaxed)..count {
                let Some(busy) = Busy::start_below(processors) else { break };
                if thread::Builder::new().spawn_scoped(scope, move || help(busy)).is_err() {
                    break;
                }
            }
            job(&mut tools, i);
        }
    });
    true
}

//! Wakes the live sync streams when events are written.

use tokio::sync::{watch, Notify};

#[derive(Debug)]
pub struct Hub {
    written: Notify,
    closed: watch::Sender<bool>,
}

impl Default for Hub {
    fn default() -> Self {
        Hub {
            written: Notify::new(),
            closed: watch::channel(false).0,
        }
    }
}

impl Hub {
    /// Tell every waiting stream that the log has grown.
    pub fn wrote(&self) {
        self.written.notify_waiters();
    }

    /// Resolves after the next `wrote`. Only wakes for writes that happen after
    /// the future is first polled or `enable`d, so create it before reading.
    pub fn next_write(&self) -> tokio::sync::futures::Notified<'_> {
        self.written.notified()
    }

    /// End every stream, now and for streams opened later. Used on shutdown,
    /// which would otherwise wait for open connections forever.
    pub fn close(&self) {
        self.closed.send_replace(true);
    }

    pub fn closing(&self) -> watch::Receiver<bool> {
        self.closed.subscribe()
    }
}

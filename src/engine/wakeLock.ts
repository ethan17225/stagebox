interface WakeLockSentinelLike {
  released: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
}

interface NavigatorWithWakeLock {
  wakeLock?: {
    request: (type: 'screen') => Promise<WakeLockSentinelLike>;
  };
}

export class WakeLockManager {
  private sentinel: WakeLockSentinelLike | null = null;
  private desired = false;
  private listenerAttached = false;

  private readonly handleVisibilityChange = (): void => {
    if (!this.desired) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void this.requestSentinel();
    }
  };

  private readonly handleSentinelRelease = (): void => {
    this.sentinel = null;
  };

  private async requestSentinel(): Promise<boolean> {
    if (typeof navigator === 'undefined') return false;
    const nav = navigator as NavigatorWithWakeLock;
    if (!nav.wakeLock || typeof nav.wakeLock.request !== 'function') {
      return false;
    }
    if (this.sentinel && !this.sentinel.released) {
      return true;
    }
    try {
      const sentinel = await nav.wakeLock.request('screen');
      sentinel.addEventListener?.('release', this.handleSentinelRelease);
      this.sentinel = sentinel;
      return true;
    } catch {
      this.sentinel = null;
      return false;
    }
  }

  private attachVisibilityListener(): void {
    if (this.listenerAttached || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.listenerAttached = true;
  }

  private detachVisibilityListener(): void {
    if (!this.listenerAttached || typeof document === 'undefined') return;
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.listenerAttached = false;
  }

  async acquire(): Promise<boolean> {
    this.desired = true;
    this.attachVisibilityListener();
    return this.requestSentinel();
  }

  async release(): Promise<void> {
    this.desired = false;
    this.detachVisibilityListener();
    const current = this.sentinel;
    this.sentinel = null;
    if (current && !current.released) {
      try {
        current.removeEventListener?.('release', this.handleSentinelRelease);
        await current.release();
      } catch {
        // ignore release failure
      }
    }
  }

  isActive(): boolean {
    return this.sentinel !== null && !this.sentinel.released;
  }
}

export const wakeLockManager = new WakeLockManager();

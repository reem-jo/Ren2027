import { useCallback, useEffect, useRef, useState } from 'react';
import { demoPhotos, demoState } from '../demo.ts';
import { photoIds } from '../lib/board.ts';
import { iso } from '../lib/dates.ts';
import { planDay } from '../lib/engine.ts';
import {
  claim,
  erase,
  forgetKey,
  hasLock,
  load,
  replaceAll,
  save,
  setPassphrase,
  sweepPhotos,
  unlock as openVault,
} from '../lib/store.ts';
import type { Photos, State } from '../lib/types.ts';
import { emptyDay } from '../lib/validate.ts';

declare const __DEMO__: boolean;

export type Status = 'loading' | 'new' | 'locked' | 'open' | 'broken' | 'other-tab';
export type SaveStatus = 'saved' | 'saving' | 'failed';
interface Undo {
  text: string;
  before: State;
}

const LOCK = 'ren-2027';
const HAND_OVER_TIME = 1500;
const SAVE_DELAY = 250;
const UNDO_TIME = 6000;

/** Owns the planner's data: loading, editing, saving, undo and locking. */
export function usePlanner(today: string) {
  const [status, setStatus] = useState<Status>('loading');
  const [state, setState] = useState<State | null>(null);
  const [saving, setSaving] = useState<SaveStatus>('saved');
  const [undo, setUndo] = useState<Undo | null>(null);
  const current = useRef<State | null>(null); // the newest state, readable outside a render
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const show = useCallback((s: State) => {
    current.current = s;
    setState(s);
    setStatus('open');
  }, []);

  /** First look at stored data. Photos deleted last time are past undoing, so they go now. */
  const showStored = useCallback(
    (s: State) => {
      show(s);
      void sweepPhotos(photoIds(s.board)).catch(() => undefined);
    },
    [show],
  );

  const flush = useCallback(async () => {
    window.dispatchEvent(new Event('ren-flush')); // open text fields hand over what was typed
    clearTimeout(timer.current);
    if (!current.current) return true;
    try {
      await save(current.current);
      setSaving('saved');
      return true;
    } catch {
      setSaving('failed');
      return false;
    }
  }, []);

  const put = useCallback((s: State) => {
    current.current = s;
    setState(s);
    setSaving('saving');
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      save(s).then(
        () => {
          if (current.current === s) setSaving('saved');
        },
        () => setSaving('failed'),
      );
    }, SAVE_DELAY);
  }, []);

  const edit = useCallback(
    (change: (s: State) => void, undoLabel?: string) => {
      const before = current.current;
      if (!before) return;
      const next = structuredClone(before);
      change(next);
      put(next);
      setUndo(undoLabel ? { text: undoLabel, before } : null);
    },
    [put],
  );

  const lock = useCallback(async () => {
    if (!(await flush())) return; // never drop work that could not be saved
    if (current.current) await sweepPhotos(photoIds(current.current.board)).catch(() => undefined);
    forgetKey();
    current.current = null;
    setState(null);
    setUndo(null);
    setStatus('locked');
  }, [flush]);

  const start = useCallback(async () => {
    if (__DEMO__) {
      const demo = demoState(iso(new Date()));
      await replaceAll(demo, demoPhotos());
      return show(demo);
    }
    try {
      const found = await load();
      if (found.kind === 'open') showStored(found.state);
      else setStatus(found.kind);
    } catch {
      setStatus('broken');
    }
  }, [show, showStored]);

  /** Clears the planner from this window after another one has taken over. */
  const stepAside = useCallback(() => {
    clearTimeout(timer.current);
    forgetKey();
    current.current = null;
    setState(null);
    setUndo(null);
    setStatus('other-tab');
  }, []);

  // One window owns the data, and the one opened last wins. On a phone the installed app and
  // a forgotten browser tab are two windows, so the old one saves and hands over by itself.
  useEffect(() => {
    if (__DEMO__) {
      void start();
      return;
    }
    if (!navigator.locks) {
      claim();
      void start();
      return;
    }
    let owning = false;
    let closed = false;
    let release = () => {};
    const channel = new BroadcastChannel(LOCK);
    channel.onmessage = async () => {
      if (!owning) return;
      await flush();
      stepAside();
      release();
    };
    const own = async () => {
      if (closed) return;
      owning = true;
      claim();
      void start();
      await new Promise<void>((done) => {
        release = done;
      });
      owning = false;
    };
    const take = async () => {
      channel.postMessage('hand-over');
      try {
        await navigator.locks.request(LOCK, { signal: AbortSignal.timeout(HAND_OVER_TIME) }, own);
      } catch {
        // No answer: the other window is asleep. It saved when it went to the background.
        if (!owning && !closed) await navigator.locks.request(LOCK, { steal: true }, own);
        else throw new Error('taken');
      }
    };
    take().catch(() => {
      owning = false;
      if (!closed) stepAside();
    });
    return () => {
      closed = true;
      release();
      channel.close();
    };
  }, [start, flush, stepAside]);

  // Save when the app goes to the background, then lock once the chosen time has passed.
  useEffect(() => {
    let hiddenAt = 0;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const limit = () => (current.current?.lockAfter ?? 0) * 60_000;
    const change = () => {
      if (document.visibilityState === 'hidden') {
        hiddenAt = Date.now();
        void flush();
        if (hasLock()) wait = setTimeout(() => void lock(), limit());
        return;
      }
      clearTimeout(wait);
      // Phones pause timers in the background, so check the elapsed time as well.
      if (hiddenAt && hasLock() && Date.now() - hiddenAt >= limit()) void lock();
      hiddenAt = 0;
    };
    document.addEventListener('visibilitychange', change);
    return () => {
      clearTimeout(wait);
      document.removeEventListener('visibilitychange', change);
    };
  }, [flush, lock]);

  // Today's steps are chosen once and then stay as they are.
  useEffect(() => {
    if (!state || state.days[today]?.steps.length || !state.goals.some((g) => !g.closed)) return;
    edit((s) => {
      const plan = planDay(s, today);
      (s.days[today] ??= emptyDay()).steps = plan.steps;
      s.queue = plan.queue;
    });
  }, [state, today, edit]);

  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), UNDO_TIME);
    return () => clearTimeout(t);
  }, [undo]);

  return {
    status,
    state,
    saving,
    edit,
    lock,
    undo: undo && {
      text: undo.text,
      run: () => {
        put(undo.before);
        setUndo(null);
      },
    },
    /** Rejects when the passphrase is wrong. */
    unlock: async (passphrase: string) => showStored(await openVault(passphrase)),
    create: async (s: State, passphrase: string | null) => {
      if (passphrase) await setPassphrase(passphrase, s, []);
      else await save(s);
      void navigator.storage?.persist?.(); // ask the browser not to evict the data
      show(s);
    },
    replace: async (s: State, photos: Photos) => {
      clearTimeout(timer.current);
      await replaceAll(s, photos);
      setSaving('saved');
      setUndo(null);
      show(s);
    },
    wipe: async () => {
      clearTimeout(timer.current);
      current.current = null; // nothing may be saved again after the wipe
      await erase();
      location.reload();
    },
  };
}

import { useCallback, useEffect, useRef, useState } from 'react';
import { demoState } from '../demo.ts';
import { iso } from '../lib/dates.ts';
import { planDay } from '../lib/engine.ts';
import { erase, forgetKey, hasLock, load, save, setPassphrase, unlock as openVault } from '../lib/store.ts';
import type { State } from '../lib/types.ts';
import { emptyDay } from '../lib/validate.ts';

declare const __DEMO__: boolean;

export type Status = 'loading' | 'new' | 'locked' | 'open' | 'broken' | 'other-tab';
export type SaveStatus = 'saved' | 'saving' | 'failed';
interface Undo {
  text: string;
  before: State;
}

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
    forgetKey();
    current.current = null;
    setState(null);
    setUndo(null);
    setStatus('locked');
  }, [flush]);

  const start = useCallback(async () => {
    if (__DEMO__) return show(demoState(iso(new Date())));
    try {
      const found = await load();
      if (found.kind === 'open') show(found.state);
      else setStatus(found.kind);
    } catch {
      setStatus('broken');
    }
  }, [show]);

  // One tab owns the data. A second one would overwrite the first one's changes.
  useEffect(() => {
    if (__DEMO__ || !navigator.locks) {
      void start();
      return;
    }
    let release = () => {};
    let cancelled = false;
    void navigator.locks.request('ren-2027', { ifAvailable: true }, async (held) => {
      if (cancelled) return;
      if (!held) return setStatus('other-tab');
      void start();
      await new Promise<void>((done) => {
        release = done;
      });
    });
    return () => {
      cancelled = true;
      release();
    };
  }, [start]);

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
    unlock: async (passphrase: string) => show(await openVault(passphrase)),
    create: async (s: State, passphrase: string | null) => {
      if (passphrase) await setPassphrase(passphrase, s);
      else await save(s);
      void navigator.storage?.persist?.(); // ask the browser not to evict the data
      show(s);
    },
    replace: async (s: State) => {
      clearTimeout(timer.current);
      await save(s);
      setSaving('saved');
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

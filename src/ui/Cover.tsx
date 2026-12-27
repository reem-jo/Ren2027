import type { ReactNode } from 'react';
import type { State } from '../lib/types.ts';
import { WORDS } from './shared.tsx';

export function Cover({
  state,
  opening,
  children,
}: {
  state: State | null;
  opening: boolean;
  children: ReactNode;
}) {
  return (
    <main className={`desk cover ${opening ? 'opening' : ''}`}>
      <div className="folder">
        <div className="inside" />
        <div className="front">
          <span className="label" dir="ltr">
            FILE No. 2027
          </span>
          <h1 dir="ltr">
            Ren<b>2027</b>
          </h1>
          <p>{WORDS[state?.theme ?? 'case'].title}</p>
          {state && <p className="owner">{state.name}</p>}
          <span className="coverstamp" dir="ltr">
            PRIVATE
          </span>
          <span className="button" />
          <span className="button low" />
          <span className="string" />
        </div>
      </div>
      {children}
      <p className="motto" dir="ltr">
        No predefined path. Just my own algorithm.
      </p>
    </main>
  );
}

export function Notice({ title, text }: { title: string; text: string }) {
  return (
    <main className="desk">
      <section className="paper interview">
        <h1>{title}</h1>
        <p>{text}</p>
        <button type="button" className="primary" onClick={() => location.reload()}>
          إعادة المحاولة
        </button>
      </section>
    </main>
  );
}

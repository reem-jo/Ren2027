import type { ReactNode } from 'react';
import { WORDS } from './shared.tsx';

export function Cover({ opening, children }: { opening: boolean; children: ReactNode }) {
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
          <p>{WORDS.title}</p>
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

export function Notice({
  title,
  text,
  action = 'إعادة المحاولة',
}: {
  title: string;
  text: string;
  action?: string;
}) {
  return (
    <main className="desk">
      <section className="paper interview">
        <h1>{title}</h1>
        <p>{text}</p>
        <button type="button" className="primary" onClick={() => location.reload()}>
          {action}
        </button>
      </section>
    </main>
  );
}

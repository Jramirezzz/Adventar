import { useEffect, useState } from 'react';

const FLYBYS = [
  { label: 'Santa y sus renos', type: 'sleigh', className: 'flyby-sleigh' },
  { label: 'Reno navideño', type: 'reindeer', className: 'flyby-reindeer' },
  { label: 'Regalo navideño', type: 'gift', className: 'flyby-gift' },
  { label: 'Árbol de Navidad', type: 'tree', className: 'flyby-tree' },
];

function Artwork({ type }) {
  if (type === 'gift') {
    return (
      <svg className="flyby-art" viewBox="0 0 230 76" aria-hidden="true">
        <g transform="translate(55 0)">
          <path className="art-line" d="M28 34h64v34H28zM23 26h74v13H23zM60 26c-22-2-27-19-15-19 10 0 15 19 15 19Zm0 0c22-2 27-19 15-19-10 0-15 19-15 19Z" />
          <path className="art-accent" d="M60 27v40" />
          <path className="art-star" d="m103 15 2.5 5.5L111 23l-5.5 2.5L103 31l-2.5-5.5L95 23l5.5-2.5L103 15Z" />
        </g>
      </svg>
    );
  }
  if (type === 'tree') {
    return (
      <svg className="flyby-art" viewBox="0 0 230 76" aria-hidden="true">
        <g transform="translate(55 0)">
          <path className="art-line" d="m60 8 7 11h-5l12 15h-7l15 17H38l15-17h-7l12-15h-5l7-11Zm-6 43v15h12V51" />
          <path className="art-accent" d="M60 8v7m-9 16h18M44 46h32" />
          <circle className="art-star-fill" cx="60" cy="6" r="3" />
          <circle className="art-star-fill" cx="52" cy="37" r="2" />
          <circle className="art-star-fill" cx="68" cy="45" r="2" />
        </g>
      </svg>
    );
  }

  const reindeer = (
    <g className="art-line">
      <path d="M22 39c6-9 20-12 32-7l8 5 8-4 4-9 8-3m-9-1-3-8m5 8 6-7m-2 16 8 2" />
      <path d="m27 40-2 12m12-15-1 15m12-18 3 18m-3-18 8 18m-2-1 2 5m-22-5-2 5m-11-17-5-4" />
      <path d="M68 26c-2-5 0-9 4-10m4 12c3-4 6-4 9-2" />
      <circle cx="76" cy="23" r="1.2" className="art-eye" />
    </g>
  );
  if (type === 'reindeer') {
    return (
      <svg className="flyby-art" viewBox="0 0 230 76" aria-hidden="true">
        <g transform="translate(70 5) scale(1.05)">{reindeer}</g>
        <path className="art-star" d="m101 19 2.5 5.5L109 27l-5.5 2.5L101 35l-2.5-5.5L93 27l5.5-2.5L101 19Z" />
      </svg>
    );
  }
  return (
    <svg className="flyby-art" viewBox="0 0 230 76" aria-hidden="true">
      <path className="art-dotted" d="M2 52c14-7 21-9 32-9" />
      <g transform="translate(4 5) scale(.72)">{reindeer}</g>
      <g transform="translate(53 10) scale(.65)">{reindeer}</g>
      <path className="art-line" d="M112 39c9 0 14 3 22 3m0 0h45l-5 13h-31l-9-11m8 11c-2 7-8 9-17 7m4-3h55" />
      <path className="art-accent" d="M137 42c7-11 26-12 37 0" />
      <circle className="art-face" cx="162" cy="27" r="8" />
      <path className="art-santa" d="M154 23c2-11 18-13 22-2-5-3-9-2-13 2m-8 4c2 6 5 9 9 10 5-1 8-4 10-9" />
      <path className="art-star" d="m201 15 2.5 5.5L209 23l-5.5 2.5L201 31l-2.5-5.5L193 23l5.5-2.5L201 15Z" />
    </svg>
  );
}

export default function FestiveFlyby() {
  const [flyby, setFlyby] = useState(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let timer;
    let cancelled = false;
    let previousCharacter = -1;
    const schedule = (delay) => {
      timer = window.setTimeout(() => {
        if (cancelled) return;
        let characterIndex = Math.floor(Math.random() * FLYBYS.length);
        if (characterIndex === previousCharacter) characterIndex = (characterIndex + 1) % FLYBYS.length;
        previousCharacter = characterIndex;
        const character = FLYBYS[characterIndex];
        const track = Math.random() < 0.5 ? 'flyby-top' : 'flyby-bottom';
        const direction = Math.random() < 0.5 ? 'flyby-left-to-right' : 'flyby-right-to-left';
        setFlyby({ ...character, id: `${Date.now()}-${Math.random()}`, track, direction, offset: 5 + Math.random() * 8 });
        schedule(28000 + Math.random() * 14000);
      }, delay);
    };
    schedule(9500 + Math.random() * 7000);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  if (!flyby) return null;
  return (
    <div
      key={flyby.id}
      className={`festive-flyby ${flyby.className} ${flyby.track} ${flyby.direction}`}
      style={{ '--flyby-offset': `${flyby.offset}vh` }}
      aria-hidden="true"
      onAnimationEnd={() => setFlyby(null)}
    >
      <Artwork type={flyby.type} />
    </div>
  );
}

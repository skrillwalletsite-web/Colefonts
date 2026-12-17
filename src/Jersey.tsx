import type { Font } from "./content";

// CSS-drawn jersey in the club's researched kit colours, showing the
// font's lettering as "COLE 27" on the back
export function Jersey({ f, small = false }: { f: Font; small?: boolean }) {
  const j = f.jersey;
  const stripes =
    j.pattern === "stripes"
      ? `repeating-linear-gradient(90deg, ${j.body} 0 14%, ${j.accent} 14% 28%)`
      : j.pattern === "pinstripes"
        ? `repeating-linear-gradient(90deg, ${j.body} 0 26px, ${j.accent}22 26px 30px)`
        : j.body;
  return (
    <div
      className={"jersey" + (small ? " small" : "")}
      style={{ background: stripes, color: j.number }}
      aria-label={
        j.club + " " + j.season + " with COLE 27 in the " + f.name + " font"
      }
    >
      <div className="jersey-sleeve left" style={{ background: j.accent }} />
      <div className="jersey-sleeve right" style={{ background: j.accent }} />
      <div className="jersey-collar" style={{ background: j.accent }} />
      <div className="jersey-name" style={{ fontFamily: f.stack }}>
        COLE
      </div>
      <div className="jersey-number" style={{ fontFamily: f.stack }}>
        27
      </div>
      <div className="jersey-tag">
        {j.club} · {j.season}
      </div>
    </div>
  );
}

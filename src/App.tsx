import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowLeft,
  Download,
  Menu,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Shirt,
  Trophy,
  X,
} from "lucide-react";
import {
  fonts,
  leagues,
  licenses,
  reviews,
  findFont,
  fontLink,
  leagueName,
  shop,
  type Font,
  type LeagueId,
  type License,
} from "./content";
import { Jersey } from "./Jersey";
import { Admin, publicUrl, loadJerseys, type JerseyRow } from "./Admin";
import "@fontsource/anton";
import "@fontsource-variable/oswald";
import "@fontsource/bebas-neue";
import "@fontsource/bungee";
import "@fontsource/archivo-black";
import "@fontsource/saira-condensed";
import "@fontsource/rajdhani";
import "@fontsource/chakra-petch";

type Line = { fontId: number; licenseId: number; qty: number };
type Add = (font: Font, licenseId: number, qty?: number) => void;
type Uploads = Record<number, JerseyRow>;

const applyUploads =
  (uploads: Uploads) =>
  (f: Font): Font => {
    const row = uploads[f.id];
    if (!row) return f;
    return {
      ...f,
      jersey: {
        ...f.jersey,
        club: row.club,
        season: row.season,
        image: publicUrl(row.image_path),
      },
    };
  };

const product = (id: number) => findFont(id);
const linePrice = (l: Line) =>
  l.licenseId === 0 ? 0 : product(l.fontId).price * l.qty;

const links = (
  <>
    <a href="#fonts">All Fonts</a>
    <a href="#leagues">Leagues</a>
    <a href="#licenses">Licensing</a>
    <a href="#about">Our Story</a>
  </>
);
const logo = (
  <a href="#home" className="logo">
    Cole<span>Fonts</span>
  </a>
);
const browse = (
  <a className="cta" href="#fonts">
    Browse fonts <ArrowRight />
  </a>
);

function Stepper({ qty, set }: { qty: number; set: (n: number) => void }) {
  return (
    <div className="step">
      <button
        aria-label="Decrease quantity"
        disabled={qty === 1}
        onClick={() => set(qty - 1)}
      >
        <Minus />
      </button>
      {qty}
      <button aria-label="Increase quantity" onClick={() => set(qty + 1)}>
        <Plus />
      </button>
    </div>
  );
}

function TypeTester({ f }: { f: Font }) {
  const [text, setText] = useState("COLE");
  const [size, setSize] = useState(44);
  return (
    <div className="tester">
      <div className="tester-row">
        <input
          aria-label={"Type tester text for " + f.name}
          value={text}
          maxLength={40}
          onChange={(e) => setText(e.target.value)}
          placeholder="Type something…"
        />
        <label className="tester-size">
          Size
          <input
            type="range"
            min={20}
            max={110}
            value={size}
            aria-label="Type tester size"
            onChange={(e) => setSize(Number(e.target.value))}
          />
        </label>
      </div>
      <div
        className="tester-stage"
        style={{ fontFamily: f.stack, fontSize: size }}
      >
        {text.trim() || "TYPE HERE"}
      </div>
    </div>
  );
}

function FontCard({
  f,
  add,
}: {
  f: Font;
  add: Add;
}) {
  return (
    <article>
      <a href={fontLink(f)}>
        <Jersey f={f} small />
        <small>{f.style}</small>
        <div className="row">
          <h3>{f.name}</h3>
          <b>{f.free ? "Free" : "$" + f.price}</b>
        </div>
        <p>{leagueName(f.league)}</p>
      </a>
      <a className="quick" href={fontLink(f)}>
        View & download <ArrowRight size={17} />
      </a>
    </article>
  );
}

function Detail({ f, add }: { f: Font; add: Add }) {
  const [licenseId, pick] = useState(0);
  const [qty, set] = useState(1);
  const [got, setGot] = useState(false);
  const price = licenseId === 0 ? 0 : f.price * qty;
  const download = () => {
    const a = document.createElement("a");
    a.href = f.file;
    a.download = f.name.toLowerCase().replaceAll(" ", "-") + ".woff2";
    a.click();
    setGot(true);
  };
  return (
    <section className="page">
      <a className="back" href="#fonts">
        <ArrowLeft /> All fonts
      </a>
      <div className="split">
        <div>
          {f.jersey.image ? (
            <div className="jersey-photo">
              <img src={f.jersey.image} alt={f.jersey.club + " " + f.jersey.season} />
              <div className="jersey-overlay" style={{ fontFamily: f.stack }}>
                <div className="jersey-name">COLE</div>
                <div className="jersey-number">27</div>
              </div>
              <div className="jersey-tag">
                {f.jersey.club} · {f.jersey.season}
              </div>
            </div>
          ) : (
            <Jersey f={f} />
          )}
          <TypeTester f={f} />
        </div>
        <div>
          <small>{f.style} · {leagueName(f.league)}</small>
          <h1>{f.name}</h1>
          <b>
            {f.free
              ? "Free · Personal licence"
              : "$" + f.price + " · Commercial licence"}
          </b>
          <p>{f.description}</p>
          <p className="weights">{f.weights}</p>
          <label>
            Licence
            <select
              value={licenseId}
              onChange={(e) => pick(Number(e.target.value))}
            >
              {licenses.map((l: License) => (
                <option key={l.id} value={l.id}>
                  {l.name} — {l.id === 0 ? "Free" : "$" + f.price}
                </option>
              ))}
            </select>
          </label>
          {licenseId === 1 && (
            <div className="row qty-row">
              <span>Seats</span>
              <Stepper qty={qty} set={set} />
            </div>
          )}
          <div className="row">
            <button className="cta" onClick={() => add(f, licenseId, qty)}>
              {licenseId === 0 ? "Get it free" : "Buy licence · $" + price}
              <ArrowRight />
            </button>
          </div>
          <button className="under dl" onClick={download}>
            <Download size={16} /> Download font file{got ? " — done!" : ""}
          </button>
          <details>
            <summary>What's included</summary>
            One .woff2 font file, installable on Mac and Windows. The free
            version ships with the personal licence; commercial use needs the
            paid licence. Instant download, no subscription.
          </details>
        </div>
      </div>
      <div className="kit-note">
        <Shirt size={20} />
        <p>
          Shown as <b>COLE 27</b> on the {f.jersey.club} {f.jersey.season} —{" "}
          {f.jersey.club === "Arsenal"
            ? "red body, white sleeves and burgundy trim"
            : f.jersey.club === "Barcelona"
              ? "blaugrana stripes with gold numbers"
              : f.jersey.club === "Bayern München"
                ? "red pinstripes with white and gold trim"
                : f.jersey.club === "Inter Milan"
                  ? "black and blue stripes with gold numbers"
                  : f.jersey.club === "Al Hilal"
                    ? "intense royal blue with silver detailing"
                    : "this season's home colours"}
          .
        </p>
      </div>
      <div className="feedback">
        <h2>What designers say</h2>
        {reviews
          .filter((r) => r[2] === f.id)
          .map(([name, font, , text]) => (
            <figure className="review" key={name}>
              <small>★★★★★ · {font}</small>
              <blockquote>“{text}”</blockquote>
              <b>{name}</b>
            </figure>
          ))}
        {!reviews.some((r) => r[2] === f.id) && (
          <p>No reviews yet for this font.</p>
        )}
      </div>
      <div className="heading">
        <h2>More matchday fonts</h2>
      </div>
      <div className="grid">
        {fonts
          .filter((x) => x.id !== f.id)
          .slice(0, 3)
          .map((x) => (
            <FontCard f={x} add={add} key={x.id} />
          ))}
      </div>
    </section>
  );
}

function Listing({ add, uploads }: { add: Add; uploads: Uploads }) {
  const [league, set] = useState<LeagueId | "all">("all");
  const [price, setPrice] = useState("All");
  const shown = fonts
    .filter(
      (f) =>
        (league === "all" || f.league === league) &&
        (price === "All" ||
          (price === "Free" && f.free) ||
          (price === "Paid" && !f.free)),
    )
    .map(applyUploads(uploads));
  return (
    <section className="page">
      <h1>All fonts</h1>
      <p className="lede">
        Every font is drawn for football and shown on a real 2026/27 kit.
        Download the free ones instantly; paid fonts come with a commercial
        licence.
      </p>
      <div className="filters row">
        <div>
          <button
            aria-pressed={league === "all"}
            onClick={() => set("all")}
          >
            All leagues
          </button>
          {leagues.map((l) => (
            <button
              key={l.id}
              aria-pressed={league === l.id}
              onClick={() => set(l.id)}
            >
              {l.name}
            </button>
          ))}
        </div>
        <div>
          {["All", "Free", "Paid"].map((r) => (
            <button
              key={r}
              aria-pressed={price === r}
              onClick={() => setPrice(r)}
            >
              {r}
            </button>
          ))}
        </div>
      </div>
      <div className="grid">
        {shown.map((f) => (
          <FontCard f={f} add={add} key={f.id} />
        ))}
      </div>
      {!shown.length && <p>Nothing here yet.</p>}
    </section>
  );
}

function Leagues({ add, uploads }: { add: Add; uploads: Uploads }) {
  return (
    <section className="page">
      <h1>Leagues</h1>
      <p className="lede">
        Each league font is showcased on the latest home kit of that league's
        most iconic club, wearing the number COLE 27.
      </p>
      {leagues.map((l) => {
        const items = fonts
          .filter((f) => f.league === l.id)
          .map(applyUploads(uploads));
        if (!items.length) return null;
        return (
          <div key={l.id} className="league-block">
            <div className="heading">
              <h2>{l.name}</h2>
              <p>{l.note}</p>
            </div>
            <div className="grid">
              {items.map((f) => (
                <FontCard f={f} add={add} key={f.id} />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}

function Basket({
  lines,
  change,
}: {
  lines: Line[];
  change?: (i: number, n: number) => void;
}) {
  const total = lines.reduce((s, l) => s + linePrice(l), 0);
  if (!lines.length)
    return (
      <>
        <p>Your cart is empty.</p>
        {browse}
      </>
    );
  return (
    <>
      {lines.map((l, i) => {
        const f = product(l.fontId);
        const lic = licenses.find((x) => x.id === l.licenseId)!;
        return (
          <div className="line" key={l.fontId + "-" + l.licenseId}>
            <div className="glyph chip" style={{ fontFamily: f.stack }}>
              27
            </div>
            <div>
              <a href={fontLink(f)}>{f.name}</a>
              <div>
                {lic.name}
                {l.licenseId === 1
                  ? " · " + l.qty + " seat" + (l.qty > 1 ? "s" : "")
                  : ""}
              </div>
              {change && l.licenseId === 1 && (
                <Stepper qty={l.qty} set={(n) => change(i, n)} />
              )}
            </div>
            <div>
              <b>{linePrice(l) ? "$" + linePrice(l) : "Free"}</b>
              {change && (
                <button className="under" onClick={() => change(i, 0)}>
                  Remove
                </button>
              )}
            </div>
          </div>
        );
      })}
      <h3 className="row">
        Total <span>{total ? "$" + total : "Free"}</span>
      </h3>
      {change && (
        <a className="cta" href="#checkout">
          Checkout <ArrowRight />
        </a>
      )}
    </>
  );
}

function Checkout({ lines, clear }: { lines: Line[]; clear: () => void }) {
  const [done, set] = useState(false);
  const total = lines.reduce((s, l) => s + linePrice(l), 0);
  const paid = lines.some((l) => l.licenseId === 1);
  if (done)
    return (
      <section className="page order">
        <h1>Thank you!</h1>
        <p>
          {paid
            ? "Demo complete. No payment was taken. In the live store your downloads and receipt would be emailed now."
            : "Your free downloads are ready. In the live store you'd also get an email copy."}
        </p>
        <div className="downloads">
          {lines.map((l) => {
            const f = product(l.fontId);
            return (
              <a
                className="line dl-line"
                href={f.file}
                download
                key={l.fontId}
              >
                <Download />
                <span>{f.name} — font file (.woff2)</span>
                <ArrowRight />
              </a>
            );
          })}
        </div>
        {browse}
      </section>
    );
  return (
    <section className="page order">
      <h1>Checkout</h1>
      {!lines.length ? (
        <>
          <p>Your cart is empty.</p>
          {browse}
        </>
      ) : (
        <div className="split checkout">
          <div>
            <h2>Your order</h2>
            <Basket lines={lines} />
            <button
              className="under"
              type="button"
              onClick={() => (location.hash = "#fonts")}
            >
              Continue browsing
            </button>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              // In the live store, run payment and email the receipt + downloads here.
              clear();
              set(true);
              window.scrollTo(0, 0);
            }}
          >
            <h2>{paid ? "Delivery details" : "Where to send your fonts"}</h2>
            <p className="demo">
              {paid
                ? "Demo store — no payment is taken. Use sample details."
                : "Demo store — just an email and your downloads are ready."}
            </p>
            <label>
              Email
              <input required type="email" placeholder="you@example.com" />
            </label>
            {paid && (
              <>
                <label>
                  Full name
                  <input required type="text" />
                </label>
                <p className="order-note">
                  <Trophy size={17} /> Paid licence covers commercial use
                  forever. No subscription.
                </p>
              </>
            )}
            <p className="row total-row">
              To pay <b>{total ? "$" + total : "Free"}</b>
            </p>
            <button className="cta">
              {paid ? "Place demo order" : "Get free fonts"} <ArrowRight />
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function Find() {
  const [query, set] = useState("");
  const q = query.trim().toLowerCase();
  const results = fonts.filter((f) =>
    [f.name, f.style, f.description, leagueName(f.league), f.jersey.club]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
  return (
    <>
      <input
        autoFocus
        type="search"
        aria-label="Search fonts"
        placeholder="Font, league or club"
        value={query}
        onChange={(e) => set(e.target.value)}
      />
      {results.map((f) => (
        <a className="line" href={fontLink(f)} key={f.id}>
          <span className="glyph chip" style={{ fontFamily: f.stack }}>
            27
          </span>
          {f.name}
          <ArrowRight />
        </a>
      ))}
      {!results.length && <p>No fonts found. Try “Arsenal”.</p>}
    </>
  );
}

function Drawer({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current || (e.target as Element).closest("a"))
          close();
      }}
    >
      <div className="drawer">
        <div className="row">
          <h2>{title}</h2>
          <button aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

function Footer({ open }: { open: (s: string) => void }) {
  return (
    <footer>
      <div>
        {logo}
        <p>Fonts for the beautiful game</p>
      </div>
      <nav>{links}</nav>
      <div>
        {"Licence terms|Contact us|Privacy policy"
          .split("|")
          .map((t) => (
            <button key={t} onClick={() => open(t)}>
              {t}
            </button>
          ))}
        <button className="admin-link" onClick={() => (location.hash = "#admin")}>
          Admin dashboard
        </button>
      </div>
      <div>
        <h3>New releases</h3>
        <p>One email when a new font drops. No spam, ever.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            e.currentTarget.reset();
            alert("Thanks — you're on the list. (Demo only.)");
          }}
        >
          <input type="email" required placeholder="Email address" />
          <button className="cta">
            Subscribe <ArrowRight />
          </button>
        </form>
      </div>
    </footer>
  );
}

function Hero() {
  return (
    <section className="hero">
      <div className="copy">
        <small>
          <Trophy /> Matchday fonts
        </small>
        <h1>
          Premier League
          <br />
          style, for free.
        </h1>
        <p>{shop.tagline}</p>
        <div className="cta-row">
          <a className="cta" href="#font/premier-style">
            Get Premier Style <ArrowRight />
          </a>
          <a className="cta ghost" href="#fonts">
            See all fonts
          </a>
        </div>
      </div>
      <div className="scene" aria-hidden="true">
        <Jersey f={fonts[0]} />
        <div className="scene-note">
          <Shirt size={16} /> Arsenal 2026/27
        </div>
      </div>
    </section>
  );
}

function Home({ add, uploads }: { add: Add; uploads: Uploads }) {
  return (
    <>
      <Hero />
      <section className="page">
        <div className="row heading">
          <h2>Featured fonts</h2>
          <a href="#fonts">
            View all fonts <ArrowRight />
          </a>
        </div>
        <div className="grid">
          {fonts.slice(0, 4).map(applyUploads(uploads)).map((f) => (
            <FontCard f={f} add={add} key={f.id} />
          ))}
        </div>
      </section>
      <section className="page league-directory">
        <div className="row heading">
          <div>
            <small>
              <Trophy /> Browse by competition
            </small>
            <h2>Fonts by league</h2>
          </div>
          <a href="#leagues">
            Explore all leagues <ArrowRight />
          </a>
        </div>
        <div className="league-cards">
          {leagues.map((league, index) => (
            <a className="league-card" href="#leagues" key={league.id}>
              <span className="league-number">0{index + 1}</span>
              <div>
                <h3>{league.name}</h3>
                <p>{league.note}</p>
              </div>
              <ArrowRight />
            </a>
          ))}
        </div>
      </section>
      <section className="page">
        <div className="heading">
          <h2>Free vs commercial</h2>
        </div>
        <div className="grid">
          {licenses.map((l) => (
            <figure className="review" key={l.id}>
              <small>{l.id === 0 ? "FREE" : "FROM $19"}</small>
              <blockquote>{l.name}</blockquote>
              <p>{l.note}</p>
            </figure>
          ))}
        </div>
      </section>
    </>
  );
}

export function App() {
  const [page, go] = useState(location.hash);
  const [panel, open] = useState("");
  const [cart, save] = useState(restore);
  const [uploads, setUploads] = useState<Record<number, JerseyRow>>({});
  useEffect(() => {
    loadJerseys()
      .then((rows) =>
        setUploads(
          Object.fromEntries(rows.map((r) => [r.font_id, r])),
        ),
      )
      .catch(() => setUploads({}));
  }, [page]);
  useEffect(() => {
    const visit = () => {
      go(location.hash);
      window.scrollTo(0, 0);
      document.querySelector("main")?.focus({ preventScroll: true });
    };
    window.addEventListener("hashchange", visit);
    return () => window.removeEventListener("hashchange", visit);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem("colefonts", JSON.stringify(cart));
    } catch {
      /* Storage may be disabled. */
    }
  }, [cart]);
  const add: Add = (f, licenseId, qty = 1) => {
    const line = cart.find(
      (l) => l.fontId === f.id && l.licenseId === licenseId,
    );
    save(
      line
        ? cart.map((l) => (line === l ? { ...l, qty: l.qty + qty } : l))
        : [...cart, { fontId: f.id, licenseId, qty }],
    );
    open("Your cart");
  };
  const font = fonts.find((f) => page === fontLink(f));
  const withUploads = (f: Font): Font => {
    const row = uploads[f.id];
    if (!row) return f;
    return {
      ...f,
      jersey: {
        ...f.jersey,
        club: row.club,
        season: row.season,
        image: publicUrl(row.image_path),
      },
    };
  };
  return (
    <>
      <div className="notice">
        <Trophy /> Premier Style — the Premier League font — is free to
        download
      </div>
      <header>
        <button className="menu" aria-label="Menu" onClick={() => open("Menu")}>
          <Menu />
        </button>
        <nav>{links}</nav>
        {logo}
        <div>
          <button aria-label="Search" onClick={() => open("Search")}>
            <Search />
          </button>
          <button aria-label="Open cart" onClick={() => open("Your cart")}>
            <ShoppingBag />
            <span>Cart</span> ({cart.reduce((s, l) => s + l.qty, 0)})
          </button>
        </div>
      </header>
      <main tabIndex={-1}>
        {page === "#admin" ? (
          <Admin back={() => (location.hash = "#fonts")} />
        ) : font ? (
          <Detail key={font.id} f={withUploads(font)} add={add} />
        ) : page === "#checkout" ? (
          <Checkout lines={cart} clear={() => save([])} />
        ) : page === "#fonts" ? (
          <Listing add={add} uploads={uploads} />
        ) : page === "#leagues" ? (
          <Leagues add={add} uploads={uploads} />
        ) : page === "#licenses" ? (
          <section className="page">
            <h1>Licensing</h1>
            <p className="lede">{shop.licensing}</p>
            <div className="grid">
              {licenses.map((l) => (
                <figure className="review" key={l.id}>
                  <small>{l.id === 0 ? "FREE FOREVER" : "ONE PAYMENT"}</small>
                  <blockquote>{l.name}</blockquote>
                  <p>{l.note}</p>
                </figure>
              ))}
            </div>
            <div className="row heading">
              <h2>Pick a font</h2>
              <a href="#fonts">
                Browse fonts <ArrowRight />
              </a>
            </div>
            <div className="grid">
              {fonts.map(applyUploads(uploads)).map((f) => (
                <FontCard f={f} add={add} key={f.id} />
              ))}
            </div>
          </section>
        ) : page === "#about" ? (
          <section className="page split story">
            <div>
              <small>
                <Trophy /> ColeFonts
              </small>
              <h1>Our story</h1>
              <p>{shop.story}</p>
              <p>{shop.licensing}</p>
              {browse}
            </div>
            <img
              src="https://images.pexels.com/photos/39470725/pexels-photo-39470725.jpeg?auto=compress&cs=tinysrgb&h=650&w=940"
              alt="A packed football stadium under night lights"
            />
          </section>
        ) : (
          <Home add={add} uploads={uploads} />
        )}
      </main>
      <Footer open={open} />
      {panel && (
        <Drawer title={panel} close={() => open("")}>
          {panel === "Licence terms" ? (
            <>
              <h3>Personal licence — free</h3>
              <p>
                Use any free font for fan art, school projects, podcast covers
                you don't sell, and anything non-commercial. Don't resell the
                font files themselves.
              </p>
              <h3>Commercial licence — paid</h3>
              <p>
                One payment covers merchandise, club branding, client work and
                monetised channels, forever. Buy once per font; seat counts are
                for teams.
              </p>
              <button className="under" onClick={() => open("Contact us")}>
                Contact us
              </button>
            </>
          ) : panel === "Contact us" ? (
            <>
              <p>
                Questions about a licence or a font file? Ask away — we reply
                between matches.
              </p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  e.currentTarget.reset();
                  alert("Thanks for your message. (Demo only.)");
                }}
              >
                <input type="email" required placeholder="Email address" />
                <textarea
                  required
                  rows={6}
                  placeholder="How can we help?"
                  onChange={(e) =>
                    e.target.setCustomValidity(
                      e.target.value.trim() ? "" : "Enter a message.",
                    )
                  }
                />
                <button className="cta">
                  Send message <ArrowRight />
                </button>
              </form>
            </>
          ) : panel === "Privacy policy" ? (
            <>
              <h3>Local storage</h3>
              <p>
                This demo saves your cart in this browser only. Remove items or
                clear site data to delete them.
              </p>
              <h3>Forms</h3>
              <p>
                Contact, newsletter and checkout details stay on this page. No
                payment is collected in this demo.
              </p>
            </>
          ) : panel === "Menu" ? (
            <nav>{links}</nav>
          ) : panel === "Search" ? (
            <Find />
          ) : (
            <Basket
              lines={cart}
              change={(i, n) =>
                save(
                  cart
                    .map((l, j) => (j === i ? { ...l, qty: n } : l))
                    .filter((l) => l.qty),
                )
              }
            />
          )}
        </Drawer>
      )}
    </>
  );
}

function restore(): Line[] {
  try {
    const raw = JSON.parse(localStorage.getItem("colefonts") || "[]");
    if (!Array.isArray(raw)) return [];
    return raw.filter(
      (l: Line) =>
        findFont(l.fontId) &&
        licenses.some((x) => x.id === l.licenseId) &&
        Number.isSafeInteger(l.qty) &&
        l.qty > 0,
    );
  } catch {
    return [];
  }
}

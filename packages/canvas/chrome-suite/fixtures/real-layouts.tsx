import { IMAGES, page } from "../fixture.ts";
import type { FixtureGroup } from "../fixture.ts";

const photo = (style = {}) => (
  <img
    src={IMAGES.photo}
    style={{
      width: "100%",
      height: "100%",
      objectFit: "cover",
      display: "block",
      ...style,
    }}
  />
);
const label = {
  textShadow: "0 1px 4px rgba(0, 0, 0, 0.7), 0 2px 16px rgba(0, 0, 0, 0.6)",
};

const Facts = ({ facts }: { facts: string[] }) => (
  <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
    {facts.map((fact) => (
      <span
        key={fact}
        style={{
          padding: "8px 14px",
          borderRadius: 99,
          background: "rgba(255, 255, 255, 0.16)",
          border: "1px solid rgba(255, 255, 255, 0.35)",
          fontSize: 17,
        }}
      >
        {fact}
      </span>
    ))}
  </div>
);

const group: FixtureGroup = {
  name: "real layouts",
  fixtures: [
    page(
      "a tall overlay on a photo",
      [360, 640],
      <div style={{ position: "relative", height: 640, color: "#fff" }}>
        <div style={{ position: "absolute", inset: 0 }}>{photo()}</div>
        <div
          style={{
            position: "absolute",
            inset: 0,
            background:
              "linear-gradient(to bottom, rgba(12, 12, 10, 0) 30%, rgba(12, 12, 10, 0.85))",
          }}
        />
        <div
          style={{
            position: "absolute",
            left: 28,
            right: 28,
            bottom: 32,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <div
            style={{
              fontSize: 13,
              letterSpacing: 4,
              color: "#ffd98a",
              ...label,
            }}
          >
            FOR SALE · NEW
          </div>
          <div
            style={{
              fontSize: 36,
              fontWeight: 700,
              lineHeight: 1.08,
              ...label,
            }}
          >
            Bright villa with a garden at the edge of the woods
          </div>
          <div style={{ height: 2, width: 120, background: "#ffd98a" }} />
          <div style={{ fontSize: 28, fontWeight: 700, ...label }}>
            € 1.250.000
          </div>
          <Facts facts={["4 rooms", "2 baths", "320 m²", "EPC A"]} />
        </div>
      </div>,
    ),
    page(
      "a card with a photo, a badge and a price",
      [340, 380],
      <div
        style={{
          margin: 20,
          borderRadius: 20,
          overflow: "hidden",
          background: "#fff",
          boxShadow: "0 12px 30px rgba(0, 0, 0, 0.25)",
        }}
      >
        <div style={{ position: "relative", height: 180 }}>
          {photo()}
          <div
            style={{
              position: "absolute",
              left: 14,
              top: 14,
              padding: "6px 12px",
              borderRadius: 8,
              background: "#e63946",
              color: "#fff",
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            New
          </div>
        </div>
        <div style={{ padding: 18 }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "baseline",
            }}
          >
            <b style={{ fontSize: 22 }}>€ 349.000</b>
            <span style={{ fontSize: 14, color: "#666" }}>Ghent</span>
          </div>
          <p
            style={{
              fontSize: 15,
              lineHeight: 1.45,
              color: "#444",
              margin: "10px 0 0",
            }}
          >
            Renovated <b>terraced house</b> with three bedrooms and a{" "}
            <i>sunny</i> city garden.
          </p>
        </div>
      </div>,
    ),
    page(
      "a grid of photos with a count on the last",
      [360, 240],
      <div
        style={{
          display: "grid",
          height: 240,
          gridTemplateColumns: "2fr 1fr",
          gridTemplateRows: "1fr 1fr",
          gap: 6,
          background: "#fff",
        }}
      >
        <div style={{ gridRow: "1 / 3", overflow: "hidden" }}>{photo()}</div>
        <div style={{ overflow: "hidden" }}>
          {photo({ objectPosition: "left" })}
        </div>
        <div style={{ position: "relative", overflow: "hidden" }}>
          {photo({ filter: "brightness(0.5)" })}
          <div
            style={{
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#fff",
              fontSize: 30,
              fontWeight: 700,
            }}
          >
            +12
          </div>
        </div>
      </div>,
    ),
    page(
      "a quote with a portrait and stars",
      [380, 220],
      <div
        style={{
          height: 220,
          boxSizing: "border-box",
          padding: 26,
          background: "#f4efe6",
          display: "flex",
          gap: 20,
          alignItems: "center",
        }}
      >
        <img
          src={IMAGES.photo}
          style={{
            width: 90,
            height: 90,
            borderRadius: "50%",
            objectFit: "cover",
            border: "4px solid #fff",
            boxShadow: "0 4px 12px rgba(0, 0, 0, 0.2)",
          }}
        />
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", gap: 3, color: "#ffb703" }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <svg
                key={i}
                width={20}
                height={20}
                viewBox="0 0 24 24"
                fill={i < 4 ? "currentColor" : "#ddd"}
              >
                <path d="m12 2 3 7 7 .6-5.300 4.700 1.600 7.200L12 17.700 5.700 21.500l1.600-7.200L2 9.600 9 9z" />
              </svg>
            ))}
          </div>
          <div
            style={{
              fontSize: 19,
              fontStyle: "italic",
              lineHeight: 1.35,
              marginTop: 8,
            }}
          >
            “They called back within the hour, and sold it in a week.”
          </div>
          <div style={{ fontSize: 14, color: "#777", marginTop: 8 }}>
            Anna, seller
          </div>
        </div>
      </div>,
    ),
    page(
      "a sticker and a ribbon",
      [300, 220],
      <div style={{ position: "relative", height: 220, overflow: "hidden" }}>
        {photo()}
        <div
          style={{
            position: "absolute",
            right: -46,
            top: 28,
            width: 180,
            padding: "7px 0",
            transform: "rotate(45deg)",
            textAlign: "center",
            background: "#e63946",
            color: "#fff",
            fontSize: 18,
            fontWeight: 700,
            boxShadow: "0 3px 8px rgba(0, 0, 0, 0.4)",
          }}
        >
          SOLD
        </div>
        <div
          style={{
            position: "absolute",
            left: 18,
            bottom: 18,
            width: 84,
            height: 84,
            borderRadius: "50%",
            background: "#ffb703",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            fontWeight: 700,
            fontSize: 17,
            lineHeight: 1.1,
            transform: "rotate(-12deg)",
          }}
        >
          Open
          <br />
          today
        </div>
      </div>,
    ),
    page(
      "a chart of bars with values",
      [380, 220],
      <div
        style={{
          height: 220,
          boxSizing: "border-box",
          padding: 20,
          display: "flex",
          alignItems: "flex-end",
          gap: 14,
          background: "#fff",
        }}
      >
        {[42, 65, 58, 90, 74].map((value, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 6,
              fontSize: 14,
            }}
          >
            <b>{value}</b>
            <div
              style={{
                width: "100%",
                height: value * 1.4,
                borderRadius: "8px 8px 0 0",
                background:
                  i === 3 ? "#e63946" : "linear-gradient(#457b9d, #1d3557)",
              }}
            />
            <span style={{ color: "#777" }}>{2021 + i}</span>
          </div>
        ))}
      </div>,
    ),
    page(
      "a frosted caption",
      [360, 260],
      <div style={{ position: "relative", height: 260 }}>
        {photo()}
        <div
          style={{
            position: "absolute",
            left: 20,
            right: 20,
            bottom: 20,
            padding: "16px 20px",
            borderRadius: 18,
            background: "rgba(255, 255, 255, 0.45)",
            backdropFilter: "blur(10px)",
            border: "1px solid rgba(255, 255, 255, 0.6)",
          }}
        >
          <div style={{ fontSize: 22, fontWeight: 700 }}>House with a view</div>
          <div style={{ fontSize: 15, marginTop: 4 }}>
            Three rooms, a terrace and a garage
          </div>
        </div>
      </div>,
    ),
  ],
};

export default group;

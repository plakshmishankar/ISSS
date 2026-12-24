import { useEffect, useRef, useState } from "react";
import { client } from "./identity";

export type PromotionEvent = {
  slug: string;
  header?: string;
  logo?: string | null;
  title: string;
  venue: string;
  starts: string;
  ends: string;
  sponsors: string;
};
const themes = {
  classic: { paper: "#fff5db", ink: "#591b31" },
  evening: { paper: "#102e2a", ink: "#edffd9" },
};
export const eventPath = (slug: string) =>
  "/events/" + encodeURIComponent(slug);

function drawText(
  context: CanvasRenderingContext2D,
  value: string,
  x: number,
  y: number,
  width: number,
  size: number,
  lines: number,
  bold = false,
) {
  context.font = (bold ? "700 " : "") + size + "px system-ui, sans-serif";
  const wrapped: string[] = [];
  let line = "";
  for (const word of value.trim().split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (line && context.measureText(next).width > width) {
      wrapped.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  wrapped.push(line);
  wrapped.slice(0, lines).forEach((text, index) => {
    context.fillText(
      text + (index === lines - 1 && wrapped.length > lines ? "…" : ""),
      x,
      y + index * size * 1.2,
      width,
    );
  });
}

export default function EventPromotion({
  event,
  locale,
  path,
  preview = true,
}: {
  event: PromotionEvent;
  locale: string;
  path?: string;
  preview?: boolean;
}) {
  const [theme, setTheme] = useState<keyof typeof themes>("classic");
  const [layout, setLayout] = useState<"poster" | "banner">("poster");
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const url = new URL(path ?? eventPath(event.slug), location.origin).href;
  const banner = layout === "banner";
  const width = banner ? 1500 : 1000;
  const height = banner ? 660 : 1250;
  useEffect(() => {
    let active = true;
    setReady(false);
    setError(false);
    async function render() {
      const { toCanvas } = await import("qrcode");
      const qr = await toCanvas(url, {
        width: 220,
        margin: 4,
        errorCorrectionLevel: "M",
      });
      let logo: ImageBitmap | undefined;
      try {
        if (event.logo) {
          const result = await client!.functions.invoke("content-media", {
            body: { asset: event.logo, preview },
          });
          if (result.error || !(result.data instanceof Blob))
            throw new Error("Logo unavailable");
          logo = await createImageBitmap(result.data);
        }
        const context = canvas.current?.getContext("2d");
        if (!active || !context) return;
        const { paper, ink } = themes[theme];
        context.fillStyle = paper;
        context.fillRect(0, 0, width, height);
        context.strokeStyle = ink;
        context.lineWidth = 5;
        context.strokeRect(26, 26, width - 52, height - 52);
        context.fillStyle = ink;
        context.textBaseline = "top";
        if (logo) {
          const scale = 95 / Math.max(logo.width, logo.height);
          context.drawImage(
            logo,
            width - 173,
            64,
            logo.width * scale,
            logo.height * scale,
          );
        }
        const textWidth = banner ? width - 420 : width - 150;
        drawText(
          context,
          event.header || "ISSS",
          72,
          72,
          width - 260,
          32,
          2,
          true,
        );
        drawText(
          context,
          event.title,
          72,
          banner ? 155 : 260,
          textWidth,
          70,
          3,
          true,
        );
        const date = new Intl.DateTimeFormat(locale, {
          dateStyle: "long",
          timeStyle: "short",
        });
        drawText(
          context,
          date.formatRange(new Date(event.starts), new Date(event.ends)),
          72,
          banner ? 425 : 575,
          textWidth,
          32,
          2,
        );
        drawText(
          context,
          event.venue,
          72,
          banner ? 515 : 675,
          textWidth,
          34,
          2,
        );
        if (event.sponsors)
          drawText(
            context,
            event.sponsors,
            72,
            banner ? 595 : 775,
            textWidth,
            25,
            banner ? 1 : 3,
          );
        context.drawImage(qr, width - 300, height - 300, 220, 220);
        setReady(true);
      } finally {
        logo?.close();
      }
    }
    void render().catch(() => {
      if (active) setError(true);
    });
    return () => {
      active = false;
    };
  }, [event, locale, theme, banner, width, height, url, preview]);
  async function save(format: "png" | "pdf") {
    const image = canvas.current;
    if (!ready || !image) return;
    try {
      if (format === "pdf") {
        const { jsPDF } = await import("jspdf");
        const pdf = new jsPDF({
          orientation: banner ? "landscape" : "portrait",
          unit: "px",
          format: [width, height],
          hotfixes: ["px_scaling"],
        });
        pdf.addImage(image, "PNG", 0, 0, width, height);
        pdf.link(width - 300, height - 300, 220, 220, { url });
        pdf.save(event.slug + ".pdf");
      } else {
        const download = document.createElement("a");
        download.href = image.toDataURL("image/png");
        download.download = event.slug + ".png";
        download.click();
      }
    } catch {
      setError(true);
    }
  }
  const ta = locale === "ta";
  return (
    <section className="event-promo">
      <h3>{ta ? "விளம்பர முன்னோட்டம்" : "Promotion preview"}</h3>
      <label>
        {ta ? "வடிவம்" : "Layout"}{" "}
        <select
          value={layout}
          onChange={(e) => setLayout(e.target.value as typeof layout)}
        >
          <option value="poster">{ta ? "சுவரொட்டி" : "Poster"}</option>
          <option value="banner">{ta ? "பதாகை" : "Banner"}</option>
        </select>
      </label>
      <label>
        {ta ? "வண்ணத்திட்டம்" : "Theme"}{" "}
        <select
          value={theme}
          onChange={(e) => setTheme(e.target.value as typeof theme)}
        >
          <option value="classic">{ta ? "பாரம்பரியம்" : "Classic"}</option>
          <option value="evening">{ta ? "மாலை" : "Evening"}</option>
        </select>
      </label>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        role="img"
        aria-label={event.title + " · " + event.venue}
      />
      <p>
        <a href={url}>{url}</a>
      </p>
      <button disabled={!ready} onClick={() => void save("png")}>
        PNG
      </button>
      <button disabled={!ready} onClick={() => void save("pdf")}>
        PDF
      </button>
      {error && (
        <p role="alert">
          {ta
            ? "விளம்பரத்தை உருவாக்க முடியவில்லை."
            : "Could not render or export the promotion."}
        </p>
      )}
    </section>
  );
}

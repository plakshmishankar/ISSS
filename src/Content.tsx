import { useEffect, useState } from "react";
import { client } from "./identity";
import { externalLink, brand } from "./config";
import "./content.css";
export const pages = [
  ["home", "Home", "முகப்பு"],
  ["about", "About us", "எங்களைப் பற்றி"],
  ["history", "History & objectives", "வரலாறும் நோக்கங்களும்"],
  ["committee", "Trustees & committee", "அறங்காவலர்களும் குழுவும்"],
  ["mandapams", "Mandapams", "மண்டபங்கள்"],
  ["ambai", "Ambai Mandapam", "அம்பை மண்டபம்"],
  ["papanasam", "Papanasam Mandapam", "பாபநாசம் மண்டபம்"],
  ["events", "Events", "நிகழ்வுகள்"],
  ["education", "Education", "கல்வி"],
  ["welfare", "Community welfare", "சமூக நலன்"],
  ["achievements", "Achievements", "சாதனைகள்"],
  ["announcements", "Announcements", "அறிவிப்புகள்"],
  ["gallery", "Gallery", "படத்தொகுப்பு"],
  ["contact", "Contact", "தொடர்பு"],
];
export type Block = { kind: string; text: string; url: string };
export type PageData = {
  slug: string;
  locale: string;
  title: string;
  summary: string;
  blocks: Block[];
  expires?: string;
};
export function usePublishedPage(path: string, l: number) {
  const slug = path.slice(1) || "home";
  const locale = l ? "ta" : "en";
  const [data, set] = useState<PageData | null>(null);
  const page = data?.slug === slug && data.locale === locale ? data : null;
  useEffect(() => {
    if (!client || slug === "admin" || !/^([a-z][a-z0-9-]{0,59})$/.test(slug))
      return;
    const api = client;
    let active = true;
    async function refresh() {
      const { data, error } = await api
        .rpc("isss_page", { page_slug: slug, lang: locale })
        .single<PageData>();
      if (active)
        set(
          error ||
            !data ||
            (data.expires && Date.parse(data.expires) <= Date.now())
            ? null
            : data,
        );
    }
    void refresh();
    const timer = setInterval(refresh, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [slug, locale]);
  useEffect(() => {
    if (!page?.expires) return;
    const delay = Date.parse(page.expires) - Date.now();
    if (delay < 2147483647) {
      const id = setTimeout(() => set(null), Math.max(0, delay));
      return () => clearTimeout(id);
    }
  }, [page]);
  useEffect(() => {
    if (path.startsWith("/admin")) return;
    const title =
      page?.title ?? pages.find((row) => row[0] === slug)?.[1 + l] ?? brand;
    document.title = title + " | " + brand;
    for (const [key, value] of Object.entries({
      "og:title": title,
      "og:description": page?.summary ?? brand,
      description: page?.summary ?? brand,
      "og:url": location.href.split("#")[0],
    })) {
      const attr = key === "description" ? "name" : "property";
      const meta =
        document.querySelector<HTMLMetaElement>(
          "meta[" + attr + '="' + key + '"]',
        ) ?? document.createElement("meta");
      meta.setAttribute(attr, key);
      meta.content = value;
      document.head.append(meta);
    }
  }, [page, slug, l, path]);
  return page;
}
function Media({ block, preview }: { block: Block; preview: boolean }) {
  const [src, set] = useState("");
  useEffect(() => {
    let active = true,
      href = "";
    set("");
    client?.functions
      .invoke("content-media", { body: { asset: block.url, preview } })
      .then(({ data, error }) => {
        if (!active || error || !(data instanceof Blob)) return;
        href = URL.createObjectURL(
          new Blob([data], {
            type:
              block.kind === "document"
                ? "application/octet-stream"
                : block.url.endsWith(".png")
                  ? "image/png"
                  : "image/jpeg",
          }),
        );
        set(href);
      });
    return () => {
      active = false;
      if (href) URL.revokeObjectURL(href);
    };
  }, [block.url, block.kind, preview]);
  if (!src) return <span>{block.text}</span>;
  return block.kind === "image" ? (
    <img src={src} alt={block.text} loading="lazy" />
  ) : (
    <a href={src} download={block.url}>
      {block.text} ↓ PDF
    </a>
  );
}
export function Blocks({
  blocks,
  preview = false,
}: {
  blocks: Block[];
  preview?: boolean;
}) {
  return (
    <div className="story">
      {blocks.map((b, i) => {
        switch (b.kind) {
          case "heading":
            return <h2 key={i}>{b.text}</h2>;
          case "text":
            return (
              <p key={i}>
                {b.text
                  .split(/(\*\*[^*]+\*\*)/g)
                  .map((part, j) =>
                    j % 2 ? <strong key={j}>{part.slice(2, -2)}</strong> : part,
                  )}
              </p>
            );
          case "link":
            return externalLink(b.url) ? (
              <a key={i} href={externalLink(b.url)} rel="noreferrer">
                {b.text} ↗
              </a>
            ) : null;
          case "video":
            return /^https:\/\/www\.youtube-nocookie\.com\/embed\/[\w-]{11}$/.test(
              b.url,
            ) ? (
              <iframe
                key={i}
                title={b.text}
                loading="lazy"
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-same-origin allow-presentation"
                src={b.url}
              />
            ) : null;
          case "document":
          case "image":
            return <Media key={i + ":" + b.url} block={b} preview={preview} />;
          default:
            return null;
        }
      })}
    </div>
  );
}
export function SiteLinks({ l, ambaiUrl }: { l: number; ambaiUrl?: string }) {
  return (
    <footer>
      <div className="wrap">
        <strong>{brand}</strong>
        <nav aria-label={l ? "பக்கங்கள்" : "All pages"}>
          {pages.slice(1).map(([slug, en, ta]) => (
            <a key={slug} href={slug === 'ambai' && ambaiUrl ? ambaiUrl : "/" + slug}>
              {l ? ta : en}
            </a>
          ))}
        </nav>
      </div>
    </footer>
  );
}

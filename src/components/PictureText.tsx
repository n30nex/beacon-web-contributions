import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useAutoPictures } from "../hooks/useAutoPictures";

type Codec = typeof import("../lib/mcoimg");
type Preview = NonNullable<ReturnType<Codec["pictureInfo"]>> & { paint: Codec["drawPicture"] };
type Props = { text: string; detail?: boolean; children: ReactNode };

// Normal messages keep their existing renderer and never load the codec.
export function PictureText({ text, detail, children }: Props) {
  const body = text.trim();
  if (body.length > 512 || !/^im[34]:\S{5,}$/.test(body)) return children;
  return <Candidate key={text} text={text} detail={detail}>{children}</Candidate>;
}

function Candidate({ text, detail, children }: Props) {
  const { t } = useTranslation();
  const host = useRef<HTMLSpanElement>(null);
  const automatic = useAutoPictures();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [visible, setVisible] = useState(typeof IntersectionObserver === "undefined");
  const [choice, setChoice] = useState<boolean>();
  const [raw, setRaw] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || !host.current) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting));
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || preview || failed) return;
    let current = true;
    void import("../lib/mcoimg").then(({ pictureInfo, drawPicture }) => {
      if (!current) return;
      const info = pictureInfo(text);
      if (info) setPreview({ ...info, paint: drawPicture });
      else setFailed(true);
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [text, visible, preview, failed]);

  const scale = preview ? Math.max(1, Math.min(16, Math.floor(256 / Math.max(preview.width, preview.height)))) : 1;
  const paint = useCallback((canvas: HTMLCanvasElement | null) => {
    if (canvas && preview && !preview.paint(canvas, text, scale)) setFailed(true);
  }, [preview, scale, text]);

  if (failed) return children;
  if (!preview) return <span ref={host}>{children}</span>;

  const { format, width, height, profile, caption } = preview;
  const expanded = choice ?? automatic;
  const label = t("pictures.image", { format, width, height });

  return (
    <span ref={host} className="block max-w-full" onClick={(event) => event.stopPropagation()}>
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" aria-expanded={expanded}
          className="inline-flex items-center gap-1 rounded border border-border bg-bg-raised px-2 py-1 text-xs text-primary hover:text-text-bright"
          onClick={() => setChoice(!expanded)}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" aria-hidden="true">
            <rect x="1.5" y="2" width="13" height="12" rx="2" />
            <circle cx="5.5" cy="6" r="1.25" />
            <path d="m2 12 3-3 2 2 4-5 3 4" />
          </svg>
          {t(expanded ? "pictures.hide" : "pictures.view", { format, width, height })}
        </button>
        {detail && <span className="text-text-muted font-mono text-xs">{profile}</span>}
        <button type="button" aria-expanded={raw} className="text-xs text-text-muted hover:text-primary underline"
          onClick={() => setRaw(!raw)}>{t(raw ? "pictures.hideRaw" : "pictures.showRaw")}</button>
      </span>
      {expanded && (
        <span className="mt-1 block">
          <span className="block max-w-full" style={{ width: width * scale, aspectRatio: width / height }}>
            {visible && <canvas ref={paint} role="img" aria-label={label} className="block size-full" style={{ imageRendering: "pixelated" }} />}
          </span>
          {caption && <bdi className="block break-words text-text-normal">{caption}</bdi>}
        </span>
      )}
      {raw && <code className="block whitespace-pre-wrap break-all select-text">{text}</code>}
    </span>
  );
}

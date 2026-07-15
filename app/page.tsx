"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent,
} from "react";

type PageKey = "summary" | "full";
type DeviceKey = "desktop" | "tablet" | "mobile";
type BlockType =
  | "hero" | "profile" | "profileDetail" | "relation" | "world"
  | "timeline" | "narrative" | "quote" | "message" | "table"
  | "keywords" | "gallery" | "playlist" | "notice" | "divider";
type SettingValue = string | number | boolean;

type Theme = {
  main: string; point: string; background: string; card: string;
  text: string; muted: string; border: string; radius: number;
  font: "sans" | "serif"; gradient: "soft" | "diagonal" | "radial";
};

type PairBlock = {
  id: string; type: BlockType; title: string; subtitle: string;
  body: string; meta: string; imageUrl: string; fontFamily: string;
  settings: Record<string, SettingValue>;
};

type CustomFont = { id: string; name: string; dataUrl: string; format: string };
type MusicPlayer = { enabled: boolean; url: string; title: string; theme: "light" | "dark" };
type PairProject = {
  version: 2; name: string; pages: Record<PageKey, PairBlock[]>; theme: Theme;
  customFonts: CustomFont[]; musicPlayer: MusicPlayer; savedAt?: string;
};

const STORAGE_KEY = "pairnote-builder-project-v2";
const EDITOR_WIDTH_KEY = "pairnote-builder-editor-width";

const blockCatalog: Array<{ type: BlockType; label: string; description: string; glyph: string; pages?: PageKey[] }> = [
  { type: "hero", label: "페어 표지", description: "로고·배경·핵심 문장", glyph: "✦" },
  { type: "profile", label: "간단 캐릭터", description: "요약 프로필과 두상", glyph: "人" },
  { type: "profileDetail", label: "상세 캐릭터", description: "전신·두상·프로필·서사", glyph: "全", pages: ["full"] },
  { type: "relation", label: "관계성 소개", description: "호칭과 관계 요약", glyph: "∞" },
  { type: "world", label: "세계관", description: "배경과 주요 규칙", glyph: "◉" },
  { type: "timeline", label: "타임라인", description: "시기별 주요 사건", glyph: "↳" },
  { type: "narrative", label: "상세 서사", description: "긴 챕터형 본문", glyph: "¶" },
  { type: "quote", label: "인용문", description: "대표 대사와 출처", glyph: "“" },
  { type: "message", label: "짧은 대화", description: "카톡·DM형 대화", glyph: "▣" },
  { type: "table", label: "정보표", description: "자유 항목과 내용", glyph: "▦" },
  { type: "keywords", label: "키워드", description: "태그형 핵심어", glyph: "#" },
  { type: "gallery", label: "갤러리", description: "이미지와 설명", glyph: "▧" },
  { type: "playlist", label: "플레이리스트", description: "음악·가사·발췌", glyph: "♪" },
  { type: "notice", label: "안내문", description: "열람 안내·주의사항", glyph: "!" },
  { type: "divider", label: "구분 제목", description: "섹션 사이 제목", glyph: "—" },
];

const defaultTheme: Theme = {
  main: "#233a66", point: "#e6b84a", background: "#f5f7fc", card: "#ffffff",
  text: "#182033", muted: "#687087", border: "#dce2ef", radius: 18,
  font: "sans", gradient: "soft",
};

const themePresets = {
  navy: { ...defaultTheme },
  rose: { main: "#9b4f69", point: "#e8a25d", background: "#fff8f7", card: "#ffffff", text: "#35252d", muted: "#806b74", border: "#eedde2", radius: 22, font: "serif", gradient: "radial" },
  forest: { main: "#315d52", point: "#c7904d", background: "#f4f7f1", card: "#fffef9", text: "#20312d", muted: "#65756f", border: "#d9e2db", radius: 14, font: "sans", gradient: "diagonal" },
  mono: { main: "#252525", point: "#bb4242", background: "#f4f4f2", card: "#ffffff", text: "#161616", muted: "#727272", border: "#ddddda", radius: 8, font: "serif", gradient: "soft" },
  lavender: { main: "#6d5da8", point: "#e89bc2", background: "#f8f5ff", card: "#ffffff", text: "#29233c", muted: "#786f91", border: "#e5def2", radius: 24, font: "serif", gradient: "radial" },
  ocean: { main: "#176b87", point: "#f2b84b", background: "#eef9fc", card: "#ffffff", text: "#17313d", muted: "#607e89", border: "#d4e8ee", radius: 16, font: "sans", gradient: "diagonal" },
  sunset: { main: "#d45f4c", point: "#7258b6", background: "#fff5ef", card: "#fffdfb", text: "#412822", muted: "#8e6f67", border: "#f0dcd2", radius: 20, font: "serif", gradient: "radial" },
  cherry: { main: "#a83258", point: "#f0a7bb", background: "#fff4f7", card: "#ffffff", text: "#3b1f2b", muted: "#866674", border: "#efd8e0", radius: 26, font: "sans", gradient: "soft" },
  mint: { main: "#167c72", point: "#8bd5b8", background: "#effaf6", card: "#ffffff", text: "#173a35", muted: "#638079", border: "#d3ebe2", radius: 18, font: "sans", gradient: "radial" },
  midnight: { main: "#1d2854", point: "#65c6d4", background: "#eef1f9", card: "#fbfcff", text: "#151b35", muted: "#626b89", border: "#d7ddef", radius: 12, font: "serif", gradient: "diagonal" },
} satisfies Record<string, Theme>;

type ThemePresetKey = keyof typeof themePresets;

function uid(prefix = "b") { return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`; }
function sval(block: PairBlock, key: string, fallback = "") { const value = block.settings[key]; return typeof value === "string" ? value : fallback; }
function nval(block: PairBlock, key: string, fallback: number) { const value = block.settings[key]; return typeof value === "number" ? value : fallback; }

function makeBlock(type: BlockType): PairBlock {
  const shared = { id: uid(), type, fontFamily: "inherit", settings: {} as Record<string, SettingValue> };
  const presets: Record<BlockType, Omit<PairBlock, "id" | "type" | "fontFamily" | "settings"> & { settings?: Record<string, SettingValue> }> = {
    hero: {
      title: "페어 타이틀", subtitle: "CHARACTER A × CHARACTER B",
      body: "페어를 소개하는 짧은 문장을 입력하세요.", meta: "키워드 1, 키워드 2, 키워드 3", imageUrl: "",
      settings: { imageX: 50, imageY: 50, imageScale: 100, blur: 2, overlayColor: "#101828", overlayOpacity: 68, overlayDirection: "left", logoUrl: "", logoScale: 72, tagText: "#ffffff", tagBg: "#111827", tagOpacity: 38, tagBorder: "#ffffff" },
    },
    profile: {
      title: "캐릭터 A", subtitle: "나이 · 소속 · 역할", body: "캐릭터의 간단한 소개문을 입력하세요.",
      meta: "성격 키워드 1, 성격 키워드 2", imageUrl: "", settings: { imageX: 50, imageY: 50, imageScale: 100 },
    },
    profileDetail: {
      title: "캐릭터 A", subtitle: "CHARACTER PROFILE", body: "캐릭터의 전체적인 소개문을 입력하세요.",
      meta: "성격 키워드 1, 성격 키워드 2", imageUrl: "",
      settings: { fullImage: "", headImage: "", fullX: 50, fullY: 50, fullScale: 100, headX: 50, headY: 50, headScale: 100, profileInfo: "이름 | 캐릭터 A\n나이 | 00세\n소속 | 소속 또는 역할\n생일 | 00월 00일", personality: "성격과 가치관, 습관 등을 입력하세요.", story: "캐릭터의 과거와 현재 서사를 입력하세요." },
    },
    relation: {
      title: "관계성 제목", subtitle: "A → B · 호칭 / B → A · 호칭",
      body: "두 캐릭터의 관계를 한눈에 볼 수 있도록 핵심 관계성과 현재의 상태를 요약하세요.",
      meta: "관계 키워드 1, 관계 키워드 2", imageUrl: "",
      settings: { relationChanges: "시작 | 시기 | 관계의 시작과 첫인상을 입력하세요.\n변화 | 시기 | 관계가 달라진 계기와 사건을 입력하세요.\n현재 | 현재 | 현재의 관계와 앞으로의 방향을 입력하세요." },
    },
    world: { title: "세계관 제목", subtitle: "WORLD SETTING", body: "시대와 장소, 조직, 능력, 세계의 규칙을 입력하세요.\n\n빈 줄을 넣어 문단을 나눌 수 있습니다.", meta: "장르 또는 분위기", imageUrl: "" },
    timeline: { title: "타임라인", subtitle: "IMPORTANT MOMENTS", body: "시기 | 사건명 | 사건에 대한 설명\n시기 | 사건명 | 관계의 변화", meta: "", imageUrl: "" },
    narrative: { title: "서사 소제목", subtitle: "CHAPTER 01", body: "두 캐릭터의 관계와 상세 서사를 입력하세요.\n\n긴 글은 여러 블록으로 나누면 읽기 편합니다.", meta: "", imageUrl: "" },
    quote: { title: "발췌 문구", subtitle: "— 출처 또는 화자", body: "기억하고 싶은 대사나 문장을 입력하세요.", meta: "", imageUrl: "" },
    message: {
      title: "짧은 대화", subtitle: "DM · CHAT", body: "A | 첫 번째 메시지를 입력하세요.\nB | 두 번째 메시지를 입력하세요.\nA | 대화를 이어 입력하세요.", meta: "", imageUrl: "",
      settings: { personA: "캐릭터 A", personAImage: "", personB: "캐릭터 B", personBImage: "", messageTheme: "kakao" },
    },
    table: { title: "관계 정보", subtitle: "INFORMATION", body: "항목 | 내용을 입력하세요\n호칭 | A / B\n관계 키워드 | 키워드 1, 키워드 2", meta: "", imageUrl: "" },
    keywords: { title: "페어 키워드", subtitle: "", body: "키워드 1, 키워드 2, 키워드 3", meta: "", imageUrl: "" },
    gallery: { title: "갤러리", subtitle: "IMAGE ARCHIVE", body: "이미지 URL | 이미지 설명\n이미지 URL | 이미지 설명", meta: "", imageUrl: "", settings: { imageX: 50, imageY: 50, imageScale: 100 } },
    playlist: { title: "플레이리스트", subtitle: "MUSIC & LYRICS", body: "곡 제목 | 아티스트 | 음악 링크 | 가사 또는 발췌 문구\n곡 제목 | 아티스트 | 음악 링크 | 가사 또는 발췌 문구", meta: "", imageUrl: "" },
    notice: { title: "열람 안내", subtitle: "", body: "스포일러, 개인 해석 등 열람 전 확인할 내용을 입력하세요.", meta: "", imageUrl: "" },
    divider: { title: "섹션 제목", subtitle: "SECTION", body: "", meta: "", imageUrl: "" },
  };
  const preset = presets[type];
  return { ...shared, ...preset, settings: { ...shared.settings, ...(preset.settings ?? {}) } };
}

function createDefaultProject(): PairProject {
  const hero = makeBlock("hero");
  const a = makeBlock("profile");
  const b = makeBlock("profile"); b.title = "캐릭터 B";
  const relation = makeBlock("relation");
  const shortTimeline = makeBlock("timeline");
  const detailA = makeBlock("profileDetail");
  const detailB = makeBlock("profileDetail"); detailB.title = "캐릭터 B"; detailB.settings = { ...detailB.settings, profileInfo: "이름 | 캐릭터 B\n나이 | 00세\n소속 | 소속 또는 역할\n생일 | 00월 00일" };
  return {
    version: 2, name: "새 페어 프로젝트",
    pages: { summary: [hero, a, b, relation, shortTimeline], full: [detailA, detailB, makeBlock("world"), makeBlock("narrative"), makeBlock("quote"), makeBlock("playlist")] },
    theme: { ...defaultTheme }, customFonts: [],
    musicPlayer: { enabled: false, url: "", title: "페어 테마곡", theme: "dark" },
  };
}

function normalizeProject(raw: unknown): PairProject {
  const fallback = createDefaultProject();
  if (!raw || typeof raw !== "object") return fallback;
  const value = raw as Partial<PairProject> & { version?: number };
  if (!value.pages || !Array.isArray(value.pages.summary) || !Array.isArray(value.pages.full)) return fallback;
  const normalizeBlock = (block: Partial<PairBlock>): PairBlock => {
    const base = makeBlock((block.type as BlockType) || "narrative");
    return { ...base, ...block, id: block.id || uid(), fontFamily: block.fontFamily || "inherit", settings: { ...base.settings, ...(block.settings ?? {}) } };
  };
  return {
    version: 2, name: value.name || "새 페어 프로젝트",
    pages: { summary: value.pages.summary.map(normalizeBlock), full: value.pages.full.map(normalizeBlock) },
    theme: { ...defaultTheme, ...(value.theme ?? {}) }, customFonts: Array.isArray(value.customFonts) ? value.customFonts : [],
    musicPlayer: { enabled: false, url: "", title: "페어 테마곡", theme: "dark", ...(value.musicPlayer ?? {}) },
    savedAt: value.savedAt,
  };
}

function escapeHtml(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function safeRawUrl(value: string) {
  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed) || /^data:image\//i.test(trimmed)) return trimmed;
  return "";
}

function safeUrl(value: string) { return escapeHtml(safeRawUrl(value)); }

function lines(value: string) { return value.split("\n").map((line) => line.trim()).filter(Boolean); }
function splitParts(value: string) { return value.split("|").map((part) => part.trim()); }
function getInitial(value: string) { return value.trim().slice(0, 1) || "?"; }

function extractFootnotes(value: string) {
  return Array.from(value.matchAll(/\[fn=([^\]]+)]([\s\S]*?)\[\/fn]/gi), (match) => match[1].trim()).filter(Boolean);
}

function blockFootnoteFields(block: PairBlock) {
  if (block.type === "profileDetail") return [block.body, sval(block, "profileInfo"), sval(block, "personality"), sval(block, "story")];
  if (block.type === "relation") return [block.body, sval(block, "relationChanges")];
  return [block.body];
}

function collectPageFootnotes(blocks: PairBlock[]) {
  return blocks.flatMap((block) => blockFootnoteFields(block).flatMap((value) => extractFootnotes(value).map((note) => ({ note, blockTitle: block.title || "제목 없는 블록" }))));
}

function richInline(value: string) {
  const notes: string[] = [];
  let html = escapeHtml(value);
  html = html.replace(/\[fn=([^\]]+)]([\s\S]*?)\[\/fn]/gi, (_, note, label) => {
    notes.push(note);
    return `<span class="pn-fn" tabindex="0">${label}<sup aria-hidden="true"></sup><span class="pn-fn-tip" role="tooltip">${note}</span></span>`;
  });
  html = html.replace(/\[color=(#[0-9a-fA-F]{3,8})]([\s\S]*?)\[\/color]/gi, '<span style="color:$1">$2</span>');
  html = html.replace(/\[size=(1[0-9]|2[0-9]|3[0-6])]([\s\S]*?)\[\/size]/gi, '<span style="font-size:$1px">$2</span>');
  html = html.replace(/\[b]([\s\S]*?)\[\/b]/gi, "<strong>$1</strong>");
  html = html.replace(/\[i]([\s\S]*?)\[\/i]/gi, "<em>$1</em>");
  html = html.replace(/\[s]([\s\S]*?)\[\/s]/gi, "<s>$1</s>");
  html = html.replace(/\[u]([\s\S]*?)\[\/u]/gi, "<u>$1</u>");
  return { html, notes };
}

function richParagraphs(value: string) {
  const parsed = richInline(value);
  const html = parsed.html.split(/\n\s*\n/).filter(Boolean).map((part) => `<p>${part.replaceAll("\n", "<br>")}</p>`).join("");
  return { html, notes: parsed.notes };
}

function RichText({ value, inline = false, className = "" }: { value: string; inline?: boolean; className?: string }) {
  const parsed = inline ? richInline(value) : richParagraphs(value);
  return <div className={className} dangerouslySetInnerHTML={{ __html: parsed.html }} />;
}

function PageFootnotes({ blocks }: { blocks: PairBlock[] }) {
  const notes = collectPageFootnotes(blocks);
  if (!notes.length) return null;
  return <details className="pair-footnote-archive pair-wide" aria-label="페이지 전체 각주"><summary><div><p className="pair-kicker">FOOTNOTES</p><h2>각주 모아보기</h2></div><span>{notes.length}개</span></summary><ol>{notes.map((item, index) => <li key={`${item.blockTitle}-${item.note}-${index}`}><span className="footnote-source">{item.blockTitle}</span><span>{item.note}</span></li>)}</ol></details>;
}

function fontValue(fontKey: string, project: PairProject) {
  if (fontKey.startsWith("custom:")) {
    const id = fontKey.slice(7); return project.customFonts.some((font) => font.id === id) ? `'PairCustom_${id}'` : "inherit";
  }
  if (fontKey === "sans") return "Pretendard, 'Noto Sans KR', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
  if (fontKey === "serif") return "Georgia, 'Noto Serif KR', serif";
  if (fontKey === "hand") return "'Comic Sans MS', 'Nanum Pen Script', cursive";
  if (fontKey === "mono") return "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
  return "inherit";
}

function customFontCss(project: PairProject) {
  return project.customFonts.map((font) => `@font-face{font-family:'PairCustom_${font.id}';src:url('${font.dataUrl}') format('${font.format}');font-display:swap}`).join("\n");
}

function hexToRgba(hex: string, alpha: number) {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((char) => char + char).join("") : clean.slice(0, 6);
  const number = Number.parseInt(full, 16); if (Number.isNaN(number)) return `rgba(0,0,0,${alpha})`;
  return `rgba(${(number >> 16) & 255},${(number >> 8) & 255},${number & 255},${alpha})`;
}

function imageStyle(block: PairBlock, prefix = "image"): CSSProperties {
  return { objectPosition: `${nval(block, `${prefix}X`, 50)}% ${nval(block, `${prefix}Y`, 50)}%`, transform: `scale(${nval(block, `${prefix}Scale`, 100) / 100})` };
}

function heroOverlay(block: PairBlock) {
  const color = sval(block, "overlayColor", "#101828"); const opacity = nval(block, "overlayOpacity", 68) / 100;
  const direction = sval(block, "overlayDirection", "left");
  if (direction === "full") return hexToRgba(color, opacity);
  const angle = direction === "right" ? "270deg" : "90deg";
  return `linear-gradient(${angle}, ${hexToRgba(color, opacity)} 0%, ${hexToRgba(color, opacity * .82)} 48%, ${hexToRgba(color, .08)} 100%)`;
}

function youtubeEmbed(value: string) {
  const raw = value.trim(); if (!raw) return "";
  try {
    const url = new URL(raw.includes("://") ? raw : `https://youtube.com/watch?v=${raw}`);
    const list = url.searchParams.get("list"); let video = url.searchParams.get("v") || "";
    if (url.hostname.includes("youtu.be")) video = url.pathname.split("/").filter(Boolean)[0] || "";
    if (url.pathname.includes("/embed/")) video = url.pathname.split("/embed/")[1]?.split("/")[0] || video;
    if (video) return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(video)}?enablejsapi=1${list ? `&list=${encodeURIComponent(list)}` : ""}`;
    if (list) return `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}`;
  } catch { return ""; }
  return "";
}

function readAsDataUrl(file: File) { return new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(reader.error); reader.readAsDataURL(file); }); }

function MarkupEditor({ value, onChange, rows = 7, hint = "" }: { value: string; onChange: (value: string) => void; rows?: number; hint?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null); const [color, setColor] = useState("#c43d62");
  const insert = (open: string, close: string, fallback = "텍스트") => {
    const field = ref.current; if (!field) return;
    const start = field.selectionStart; const end = field.selectionEnd; const selected = value.slice(start, end) || fallback;
    const next = `${value.slice(0, start)}${open}${selected}${close}${value.slice(end)}`; onChange(next);
    requestAnimationFrame(() => { field.focus(); field.setSelectionRange(start + open.length, start + open.length + selected.length); });
  };
  const addFootnote = () => { const note = window.prompt("각주 내용을 입력하세요."); if (note?.trim()) insert(`[fn=${note.trim()}]`, "[/fn]", "각주 표시 문구"); };
  return <div className="markup-editor">
    <div className="text-toolbar" aria-label="글씨 꾸밈 도구">
      <button type="button" onClick={() => insert("[b]", "[/b]")} title="굵게"><b>B</b></button>
      <button type="button" onClick={() => insert("[i]", "[/i]")} title="기울임"><i>I</i></button>
      <button type="button" onClick={() => insert("[s]", "[/s]")} title="취소선"><s>S</s></button>
      <button type="button" onClick={() => insert("[u]", "[/u]")} title="밑줄"><u>U</u></button>
      <select aria-label="글자 크기" defaultValue="" onChange={(event) => { if (event.target.value) insert(`[size=${event.target.value}]`, "[/size]"); event.target.value = ""; }}><option value="" disabled>크기</option><option value="12">작게</option><option value="16">보통</option><option value="20">크게</option><option value="28">매우 크게</option></select>
      <input type="color" aria-label="글자 색" value={color} onChange={(event) => setColor(event.target.value)} />
      <button type="button" onClick={() => insert(`[color=${color}]`, "[/color]")} title="선택 색상 적용">색</button>
      <button type="button" className="footnote-tool" onClick={addFootnote} title="각주 추가">주<sup>1</sup></button>
    </div>
    <textarea ref={ref} rows={rows} value={value} onChange={(event) => onChange(event.target.value)} />
    {hint && <small>{hint}</small>}
  </div>;
}

function ImageEditor({ label, value, onChange, block, prefix, onSetting, allowPosition = true }: { label: string; value: string; onChange: (value: string) => void; block: PairBlock; prefix: string; onSetting: (key: string, value: SettingValue) => void; allowPosition?: boolean }) {
  const upload = async (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) onChange(await readAsDataUrl(file)); };
  return <div className="image-editor">
    <label><span>{label}</span><input placeholder="이미지 URL 또는 파일 업로드" value={value} onChange={(event) => onChange(event.target.value)} /></label>
    <label className="file-button">이미지 파일 선택<input type="file" accept="image/*" onChange={upload} /></label>
    {allowPosition && <div className="range-grid">
      <label><span>가로 위치 {nval(block, `${prefix}X`, 50)}%</span><input type="range" min="0" max="100" value={nval(block, `${prefix}X`, 50)} onChange={(event) => onSetting(`${prefix}X`, Number(event.target.value))} /></label>
      <label><span>세로 위치 {nval(block, `${prefix}Y`, 50)}%</span><input type="range" min="0" max="100" value={nval(block, `${prefix}Y`, 50)} onChange={(event) => onSetting(`${prefix}Y`, Number(event.target.value))} /></label>
      <label><span>이미지 크기 {nval(block, `${prefix}Scale`, 100)}%</span><input type="range" min="60" max="180" value={nval(block, `${prefix}Scale`, 100)} onChange={(event) => onSetting(`${prefix}Scale`, Number(event.target.value))} /></label>
    </div>}
  </div>;
}

function BlockHeading({ block }: { block: PairBlock }) { return <>{block.subtitle && <p className="pair-kicker">{block.subtitle}</p>}{block.title && <h2>{block.title}</h2>}</>; }

function PreviewMusic({ project }: { project: PairProject }) {
  const src = youtubeEmbed(project.musicPlayer.url); if (!project.musicPlayer.enabled || !src) return null;
  return <details className={`music-player music-${project.musicPlayer.theme}`}><summary><span className="music-icon">▶</span><div><small>PAIR BGM</small><b>{project.musicPlayer.title || "페어 테마곡"}</b></div><span className="music-fold">⌃</span></summary><div className="music-frame"><iframe src={src} title={project.musicPlayer.title || "YouTube BGM 플레이어"} allow="autoplay; encrypted-media; picture-in-picture" /></div></details>;
}

function PreviewBlock({ block, project }: { block: PairBlock; project: PairProject }) {
  const tags = block.meta.split(",").map((item) => item.trim()).filter(Boolean);
  const blockStyle = { fontFamily: fontValue(block.fontFamily, project) } as CSSProperties;
  if (block.type === "hero") {
    const logo = safeRawUrl(sval(block, "logoUrl"));
    const tagStyle = { color: sval(block, "tagText", "#fff"), background: hexToRgba(sval(block, "tagBg", "#111827"), nval(block, "tagOpacity", 38) / 100), borderColor: sval(block, "tagBorder", "#fff") };
    return <section className="pair-card pair-hero" style={blockStyle}>
      {block.imageUrl && <img className="hero-photo" src={block.imageUrl} alt="" style={{ ...imageStyle(block), filter: `blur(${nval(block, "blur", 2)}px)` }} />}
      {block.imageUrl && <div className="hero-image-overlay" style={{ background: heroOverlay(block) }} />}
      <div className="hero-orbit" /><div className="hero-content"><p className="pair-kicker">{block.subtitle}</p>
        {logo ? <img className="pair-logo" src={logo} alt={block.title} style={{ width: `${nval(block, "logoScale", 72)}%` }} /> : <h1>{block.title}</h1>}
        <RichText value={block.body} className="pair-lead" />
        <div className="pair-tags hero-tags">{tags.map((tag) => <span style={tagStyle} key={tag}>{tag}</span>)}</div>
      </div></section>;
  }
  if (block.type === "profile") {
    return <section className="pair-card pair-profile" style={blockStyle}><div className="profile-top">
      {block.imageUrl ? <span className="profile-avatar image-shell"><img src={block.imageUrl} alt={block.title} style={imageStyle(block)} /></span> : <div className="profile-avatar avatar-fallback">{getInitial(block.title)}</div>}
      <div><p className="pair-kicker">{block.subtitle}</p><h2>{block.title}</h2></div></div><RichText value={block.body} className="pair-copy" /><div className="pair-tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div></section>;
  }
  if (block.type === "profileDetail") {
    const full = safeRawUrl(sval(block, "fullImage")); const head = safeRawUrl(sval(block, "headImage")); const info = lines(sval(block, "profileInfo"));
    return <section className="pair-card pair-wide detail-profile" style={blockStyle}><div className="detail-visual">
      <div className="full-image-shell">{full ? <img src={full} alt={`${block.title} 전신`} style={imageStyle(block, "full")} /> : <span>전신 이미지</span>}</div>
      <div className="head-image-shell">{head ? <img src={head} alt={`${block.title} 두상`} style={imageStyle(block, "head")} /> : <span>{getInitial(block.title)}</span>}</div>
    </div><div className="detail-content"><BlockHeading block={block} /><div className="pair-tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div><RichText value={block.body} className="pair-copy detail-intro" />
      <div className="detail-info">{info.map((row, index) => { const [key = "", value = ""] = splitParts(row); return <div key={index}><b>{key}</b><RichText value={value} inline /></div>; })}</div>
      <div className="detail-section"><h3>Personality</h3><RichText value={sval(block, "personality")} className="pair-copy" /></div>
      <div className="detail-section"><h3>Story</h3><RichText value={sval(block, "story")} className="pair-copy" /></div>
    </div></section>;
  }
  if (block.type === "relation") {
    const changes = lines(sval(block, "relationChanges"));
    return <section className="pair-card pair-wide relation-card" style={blockStyle}><BlockHeading block={block} />
      <div className="relation-summary"><div><span>RELATION SUMMARY</span><h3>관계성 요약</h3></div><RichText value={block.body} className="pair-copy" /></div>
      {tags.length > 0 && <div className="pair-tags">{tags.map((tag) => <span key={tag}>{tag}</span>)}</div>}
      <div className="relation-change"><div className="relation-change-head"><span>RELATION JOURNEY</span><h3>관계성의 변화</h3></div><div className="relation-steps">{changes.map((line, index) => { const [stage = "단계", period = "", ...rest] = splitParts(line); return <article key={index}><span className="relation-step-number">{String(index + 1).padStart(2, "0")}</span><div><b>{stage}</b>{period && <small>{period}</small>}<RichText value={rest.join(" | ")} className="pair-copy" /></div></article>; })}</div></div>
    </section>;
  }
  if (block.type === "timeline") return <section className="pair-card pair-wide" style={blockStyle}><BlockHeading block={block} /><div className="timeline-list">{lines(block.body).map((line, index) => { const [date = "", title = "", description = ""] = splitParts(line); return <div className="timeline-item" key={index}><span className="timeline-dot" /><RichText value={date} inline /><div><RichText value={title} inline className="row-title" /><RichText value={description} inline className="row-description" /></div></div>; })}</div></section>;
  if (block.type === "table") return <section className="pair-card pair-wide" style={blockStyle}><BlockHeading block={block} /><div className="info-table">{lines(block.body).map((line, index) => { const [key = "", ...rest] = splitParts(line); return <div className="info-row" key={index}><RichText value={key} inline /><RichText value={rest.join(" | ")} inline /></div>; })}</div></section>;
  if (block.type === "message") {
    const aName = sval(block, "personA", "캐릭터 A"), bName = sval(block, "personB", "캐릭터 B"); const aImage = safeRawUrl(sval(block, "personAImage")), bImage = safeRawUrl(sval(block, "personBImage"));
    return <section className={`pair-card pair-wide chat-card chat-${sval(block, "messageTheme", "kakao")}`} style={blockStyle}><BlockHeading block={block} /><div className="message-list">{lines(block.body).map((line, index) => { const [side = "A", ...rest] = splitParts(line); const right = side.toUpperCase() === "B"; const name = right ? bName : aName; const img = right ? bImage : aImage; return <div className={`message-row ${right ? "message-right" : ""}`} key={index}>{img ? <img src={img} alt={name} /> : <span className="message-avatar">{getInitial(name)}</span>}<div><b>{name}</b><RichText value={rest.join(" | ")} className="message-bubble" /></div></div>; })}</div></section>;
  }
  if (block.type === "keywords") { const items = block.body.split(/,|\n/).map((item) => item.trim()).filter(Boolean); return <section className="pair-card pair-wide" style={blockStyle}><BlockHeading block={block} /><div className="pair-tags pair-tags-large">{items.map((item, index) => <span key={index}><RichText value={item} inline /></span>)}</div></section>; }
  if (block.type === "gallery") return <section className="pair-card pair-wide" style={blockStyle}><BlockHeading block={block} /><div className="gallery-grid">{lines(block.body).map((line, index) => { const [url = "", caption = ""] = splitParts(line); const safe = safeRawUrl(url); return safe ? <figure key={index}><div className="gallery-image-shell"><img src={safe} alt={caption} style={imageStyle(block)} /></div><figcaption><RichText value={caption} inline /></figcaption></figure> : null; })}</div></section>;
  if (block.type === "playlist") return <section className="pair-card pair-wide playlist-card" style={blockStyle}><BlockHeading block={block} /><div className="track-list">{lines(block.body).map((line, index) => { const [title = "곡 제목", artist = "", link = "", excerpt = ""] = splitParts(line); const safe = safeRawUrl(link); return <article className="track" key={index}><span className="track-number">{String(index + 1).padStart(2, "0")}</span><div><RichText value={title} inline className="track-title" /><RichText value={artist} inline className="track-artist" />{excerpt && <RichText value={excerpt} className="track-excerpt" />}</div>{safe && <a href={safe} target="_blank" rel="noreferrer" aria-label={`${title} 음악 링크`}>↗</a>}</article>; })}</div></section>;
  if (block.type === "quote") return <figure className="pair-card pair-wide quote-card" style={blockStyle}><RichText value={block.body} className="quote-text" /><figcaption>{block.subtitle}</figcaption></figure>;
  if (block.type === "notice") return <aside className="pair-card pair-wide notice-card" style={blockStyle}><div className="notice-icon">!</div><div><BlockHeading block={block} /><RichText value={block.body} className="pair-copy" /></div></aside>;
  if (block.type === "divider") return <header className="pair-divider pair-wide" style={blockStyle}><span /><div><p className="pair-kicker">{block.subtitle}</p><h2>{block.title}</h2></div><span /></header>;
  return <section className={`pair-card pair-wide pair-${block.type}`} style={blockStyle}><BlockHeading block={block} />{block.meta && <p className="pair-meta">{block.meta}</p>}<RichText value={block.body} className="pair-copy" /></section>;
}

function exportFont(block: PairBlock, project: PairProject) { const value = fontValue(block.fontFamily, project); return value === "inherit" ? "" : ` style="font-family:${escapeHtml(value)}"`; }

function renderExportBlock(block: PairBlock, project: PairProject) {
  const title = escapeHtml(block.title), subtitle = escapeHtml(block.subtitle), image = safeUrl(block.imageUrl); const tags = block.meta.split(",").map((item) => item.trim()).filter(Boolean); const font = exportFont(block, project);
  const head = `${block.subtitle ? `<p class="pp-kicker">${subtitle}</p>` : ""}${block.title ? `<h2>${title}</h2>` : ""}`;
  const rich = richParagraphs(block.body);
  if (block.type === "hero") {
    const logo = safeUrl(sval(block, "logoUrl")); const tagStyle = `color:${sval(block, "tagText", "#fff")};background:${hexToRgba(sval(block, "tagBg", "#111827"), nval(block, "tagOpacity", 38) / 100)};border-color:${sval(block, "tagBorder", "#fff")}`;
    return `<section class="pp-block pp-hero"${font}>${image ? `<img class="pp-hero-image" src="${image}" alt="" style="object-position:${nval(block,"imageX",50)}% ${nval(block,"imageY",50)}%;transform:scale(${nval(block,"imageScale",100)/100});filter:blur(${nval(block,"blur",2)}px)"><div class="pp-hero-overlay" style="background:${heroOverlay(block)}"></div>` : ""}<div class="pp-hero-inner">${block.subtitle ? `<p class="pp-kicker">${subtitle}</p>` : ""}${logo ? `<img class="pp-logo" src="${logo}" alt="${title}" style="width:${nval(block,"logoScale",72)}%">` : `<h1>${title}</h1>`}<div class="pp-lead">${rich.html}</div><div class="pp-tags pp-hero-tags">${tags.map((tag) => `<span style="${tagStyle}">${escapeHtml(tag)}</span>`).join("")}</div></div></section>`;
  }
  if (block.type === "profile") return `<section class="pp-block pp-profile"${font}><div class="pp-profile-top">${image ? `<span class="pp-avatar pp-image-shell"><img src="${image}" alt="${title}" style="object-position:${nval(block,"imageX",50)}% ${nval(block,"imageY",50)}%;transform:scale(${nval(block,"imageScale",100)/100})"></span>` : `<div class="pp-avatar pp-avatar-fallback">${escapeHtml(getInitial(block.title))}</div>`}<div>${block.subtitle ? `<p class="pp-kicker">${subtitle}</p>` : ""}<h2>${title}</h2></div></div><div class="pp-copy">${rich.html}</div><div class="pp-tags">${tags.map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div></section>`;
  if (block.type === "profileDetail") {
    const full = safeUrl(sval(block,"fullImage")), headImage = safeUrl(sval(block,"headImage")); const info = lines(sval(block,"profileInfo")); const personality = richParagraphs(sval(block,"personality")), story = richParagraphs(sval(block,"story"));
    return `<section class="pp-block pp-wide pp-detail"${font}><div class="pp-detail-visual"><div class="pp-full-image">${full ? `<img src="${full}" alt="${title} 전신" style="object-position:${nval(block,"fullX",50)}% ${nval(block,"fullY",50)}%;transform:scale(${nval(block,"fullScale",100)/100})">` : "<span>전신 이미지</span>"}</div><div class="pp-head-image">${headImage ? `<img src="${headImage}" alt="${title} 두상" style="object-position:${nval(block,"headX",50)}% ${nval(block,"headY",50)}%;transform:scale(${nval(block,"headScale",100)/100})">` : `<span>${escapeHtml(getInitial(block.title))}</span>`}</div></div><div class="pp-detail-content">${head}<div class="pp-tags">${tags.map((tag)=>`<span>${escapeHtml(tag)}</span>`).join("")}</div><div class="pp-copy">${rich.html}</div><div class="pp-detail-info">${info.map((row)=>{const [key="",value=""]=splitParts(row);return `<div><b>${richInline(key).html}</b><span>${richInline(value).html}</span></div>`}).join("")}</div><div class="pp-detail-section"><h3>Personality</h3><div class="pp-copy">${personality.html}</div></div><div class="pp-detail-section"><h3>Story</h3><div class="pp-copy">${story.html}</div></div></div></section>`;
  }
  if (block.type === "relation") {
    const changes = lines(sval(block, "relationChanges"));
    return `<section class="pp-block pp-wide pp-relation"${font}>${head}<div class="pp-relation-summary"><div><span>RELATION SUMMARY</span><h3>관계성 요약</h3></div><div class="pp-copy">${rich.html}</div></div>${tags.length ? `<div class="pp-tags">${tags.map((tag)=>`<span>${escapeHtml(tag)}</span>`).join("")}</div>` : ""}<div class="pp-relation-change"><div class="pp-relation-change-head"><span>RELATION JOURNEY</span><h3>관계성의 변화</h3></div><div class="pp-relation-steps">${changes.map((line,index)=>{const [stage="단계",period="",...rest]=splitParts(line);return `<article><span>${String(index+1).padStart(2,"0")}</span><div><b>${richInline(stage).html}</b>${period?`<small>${richInline(period).html}</small>`:""}<div class="pp-copy">${richParagraphs(rest.join(" | ")).html}</div></div></article>`}).join("")}</div></div></section>`;
  }
  if (block.type === "timeline") return `<section class="pp-block pp-wide"${font}>${head}<div class="pp-timeline">${lines(block.body).map((line)=>{const [date="",itemTitle="",desc=""]=splitParts(line);return `<div class="pp-time-item"><div class="pp-time-date">${richInline(date).html}</div><div><h3>${richInline(itemTitle).html}</h3><p>${richInline(desc).html}</p></div></div>`}).join("")}</div></section>`;
  if (block.type === "table") return `<section class="pp-block pp-wide"${font}>${head}<div class="pp-table">${lines(block.body).map((line)=>{const [key="",...rest]=splitParts(line);return `<div class="pp-table-row"><strong>${richInline(key).html}</strong><span>${richInline(rest.join(" | ")).html}</span></div>`}).join("")}</div></section>`;
  if (block.type === "message") { const a=sval(block,"personA","캐릭터 A"),b=sval(block,"personB","캐릭터 B"),ai=safeUrl(sval(block,"personAImage")),bi=safeUrl(sval(block,"personBImage")); return `<section class="pp-block pp-wide pp-chat pp-chat-${sval(block,"messageTheme","kakao")}"${font}>${head}<div class="pp-messages">${lines(block.body).map((line)=>{const [side="A",...rest]=splitParts(line);const right=side.toUpperCase()==="B",name=right?b:a,img=right?bi:ai;return `<div class="pp-message-row ${right?"pp-message-right":""}">${img?`<img src="${img}" alt="${escapeHtml(name)}">`:`<span class="pp-message-avatar">${escapeHtml(getInitial(name))}</span>`}<div><b>${escapeHtml(name)}</b><div class="pp-message-bubble">${richParagraphs(rest.join(" | ")).html}</div></div></div>`}).join("")}</div></section>`; }
  if (block.type === "keywords") return `<section class="pp-block pp-wide"${font}>${head}<div class="pp-tags pp-tags-large">${block.body.split(/,|\n/).map((item)=>item.trim()).filter(Boolean).map((item)=>`<span>${richInline(item).html}</span>`).join("")}</div></section>`;
  if (block.type === "gallery") return `<section class="pp-block pp-wide"${font}>${head}<div class="pp-gallery">${lines(block.body).map((line)=>{const [url="",caption=""]=splitParts(line);const safe=safeUrl(url);return safe?`<figure><div class="pp-gallery-image"><img src="${safe}" alt="${escapeHtml(caption)}" style="object-position:${nval(block,"imageX",50)}% ${nval(block,"imageY",50)}%;transform:scale(${nval(block,"imageScale",100)/100})"></div><figcaption>${richInline(caption).html}</figcaption></figure>`:""}).join("")}</div></section>`;
  if (block.type === "playlist") return `<section class="pp-block pp-wide pp-playlist"${font}>${head}<div class="pp-tracks">${lines(block.body).map((line,index)=>{const [track="곡 제목",artist="",link="",excerpt=""]=splitParts(line);const safe=safeUrl(link);return `<article class="pp-track"><span>${String(index+1).padStart(2,"0")}</span><div><h3>${richInline(track).html}</h3><small>${richInline(artist).html}</small>${excerpt?`<div class="pp-track-excerpt">${richParagraphs(excerpt).html}</div>`:""}</div>${safe?`<a href="${safe}" target="_blank" rel="noopener">↗</a>`:""}</article>`}).join("")}</div></section>`;
  if (block.type === "quote") return `<figure class="pp-block pp-wide pp-quote"${font}><blockquote>${rich.html}</blockquote>${block.subtitle?`<figcaption>${subtitle}</figcaption>`:""}</figure>`;
  if (block.type === "notice") return `<aside class="pp-block pp-wide pp-notice"${font}><div class="pp-notice-mark">!</div><div>${head}<div class="pp-copy">${rich.html}</div></div></aside>`;
  if (block.type === "divider") return `<header class="pp-divider pp-wide"${font}><span></span><div>${block.subtitle?`<p class="pp-kicker">${subtitle}</p>`:""}<h2>${title}</h2></div><span></span></header>`;
  return `<section class="pp-block pp-wide pp-${block.type}"${font}>${head}${block.meta?`<p class="pp-meta">${escapeHtml(block.meta)}</p>`:""}<div class="pp-copy">${rich.html}</div></section>`;
}

function renderExportFootnotes(blocks: PairBlock[]) {
  const notes = collectPageFootnotes(blocks);
  if (!notes.length) return "";
  return `<details class="pp-footnote-archive pp-wide"><summary><div><p class="pp-kicker">FOOTNOTES</p><h2>각주 모아보기</h2></div><span>${notes.length}개</span></summary><ol>${notes.map((item) => `<li><span class="pp-footnote-source">${escapeHtml(item.blockTitle)}</span><span>${escapeHtml(item.note)}</span></li>`).join("")}</ol></details>`;
}

function buildTistoryHtml(project: PairProject) {
  const token = Math.random().toString(36).slice(2, 8), root = `pairnote-${token}`, t = project.theme;
  const font = t.font === "serif" ? "Georgia,'Noto Serif KR',serif" : "Pretendard,'Noto Sans KR',-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
  const background = t.gradient === "radial" ? `radial-gradient(circle at 12% 0%,${t.main}22,transparent 36%),radial-gradient(circle at 96% 12%,${t.point}2b,transparent 32%),${t.background}` : t.gradient === "diagonal" ? `linear-gradient(135deg,${t.main}1c,${t.background} 46%,${t.point}1f)` : `linear-gradient(160deg,${t.main}14 0%,${t.background} 38%,${t.point}16 100%)`;
  const css = `<style>${customFontCss(project)}
#${root}{--m:${t.main};--p:${t.point};--bg:${t.background};--card:${t.card};--text:${t.text};--muted:${t.muted};--line:${t.border};--radius:${t.radius}px;box-sizing:border-box;max-width:980px;margin:auto;padding:clamp(18px,4vw,46px);color:var(--text);font-family:${font};background:${background};border:1px solid var(--line);border-radius:calc(var(--radius) + 8px);line-height:1.75;word-break:keep-all}#${root} *{box-sizing:border-box}#${root} img{max-width:100%}#${root} .pp-radio{position:absolute;opacity:0;pointer-events:none}#${root} .pp-tabs{position:sticky;top:12px;z-index:8;display:flex;gap:6px;width:max-content;margin:0 auto 24px;padding:5px;border:1px solid var(--line);border-radius:999px;background:${t.card}ed;box-shadow:0 8px 24px ${t.main}12;backdrop-filter:blur(12px)}#${root} .pp-tabs label{min-width:92px;padding:8px 16px;border-radius:999px;color:var(--muted);font-size:13px;font-weight:700;text-align:center;cursor:pointer}#${root} .pp-pages>.pp-page{display:none}#${root}-summary:checked~.pp-tabs label[for="${root}-summary"],#${root}-full:checked~.pp-tabs label[for="${root}-full"]{color:#fff;background:linear-gradient(135deg,var(--m),color-mix(in srgb,var(--m),var(--p) 34%))}#${root}-summary:checked~.pp-pages>.pp-summary,#${root}-full:checked~.pp-pages>.pp-full{display:grid}
#${root} .pp-music{position:fixed;right:18px;bottom:18px;z-index:9999;width:min(310px,calc(100vw - 36px));overflow:hidden;border:1px solid var(--line);border-radius:16px;box-shadow:0 16px 40px #10182738;backdrop-filter:blur(14px)}#${root} .pp-music-dark{background:#101827ed;color:#fff}#${root} .pp-music-light{background:#fffffff2;color:var(--text)}#${root} .pp-music summary{display:flex;align-items:center;gap:10px;padding:10px 13px;cursor:pointer;list-style:none}#${root} .pp-music summary::-webkit-details-marker{display:none}#${root} .pp-music summary>span:first-child{display:grid;width:30px;height:30px;place-items:center;border-radius:50%;background:var(--p);color:#fff;font-size:11px}#${root} .pp-music summary div{flex:1;min-width:0}#${root} .pp-music small,#${root} .pp-music b{display:block}#${root} .pp-music small{opacity:.58;font-size:8px;letter-spacing:.12em}#${root} .pp-music b{overflow:hidden;font-size:12px;text-overflow:ellipsis;white-space:nowrap}#${root} .pp-music iframe{display:block;width:100%;height:128px;border:0}
#${root} .pp-page{counter-reset:pairnote-footnote;grid-template-columns:repeat(12,minmax(0,1fr));gap:16px}#${root} .pp-block{grid-column:span 6;position:relative;margin:0;padding:clamp(20px,3vw,32px);overflow:hidden;border:1px solid var(--line);border-radius:var(--radius);background:color-mix(in srgb,var(--card),transparent 3%);box-shadow:0 12px 34px ${t.main}0e}#${root} .pp-wide,#${root} .pp-hero,#${root} .pp-divider{grid-column:1/-1}#${root} h1,#${root} h2,#${root} h3,#${root} p{margin-top:0}#${root} h1{max-width:720px;margin-bottom:14px;font-size:clamp(32px,6vw,62px);line-height:1.08;letter-spacing:-.045em}#${root} h2{margin-bottom:14px;font-size:clamp(22px,3vw,30px);line-height:1.25}#${root} h3{margin:0 0 4px;font-size:16px}#${root} p:last-child{margin-bottom:0}#${root} .pp-kicker{margin-bottom:8px;color:var(--m);font-size:12px;font-weight:800;letter-spacing:.11em}#${root} .pp-meta{color:var(--p);font-size:13px;font-weight:700}#${root} .pp-lead{max-width:660px;margin-bottom:22px;color:#fff;font-size:17px}#${root} .pp-copy{color:var(--muted)}#${root} .pp-copy p{margin-bottom:13px}
#${root} .pp-hero{min-height:360px;display:flex;align-items:flex-end;padding:clamp(28px,6vw,62px);background:linear-gradient(135deg,${t.main},color-mix(in srgb,${t.main},${t.point} 35%));color:#fff}#${root} .pp-hero:after{content:"";position:absolute;right:-70px;top:-110px;width:290px;height:290px;border:1px solid #ffffff3b;border-radius:50%;box-shadow:0 0 0 42px #ffffff0d,0 0 0 84px #ffffff0a}#${root} .pp-hero-image{position:absolute;inset:-5%;width:110%;height:110%;object-fit:cover}#${root} .pp-hero-overlay{position:absolute;inset:0;z-index:1}#${root} .pp-hero-inner{position:relative;z-index:3;width:100%}#${root} .pp-hero .pp-kicker{color:#fff}#${root} .pp-logo{display:block;max-width:620px;max-height:150px;object-fit:contain;object-position:left center;margin:0 0 18px}#${root} .pp-tags{display:flex;flex-wrap:wrap;gap:7px;margin-top:18px}#${root} .pp-tags span{padding:5px 10px;border:1px solid ${t.main}25;border-radius:999px;background:${t.main}0c;color:var(--m);font-size:11px;font-weight:700}#${root} .pp-hero-tags span{border-width:1px;border-style:solid}#${root} .pp-tags-large span{padding:8px 14px;font-size:13px}
#${root} .pp-profile-top{display:flex;align-items:center;gap:15px;margin-bottom:20px}#${root} .pp-profile-top h2{margin:0}#${root} .pp-avatar{flex:0 0 70px;width:70px;height:70px;border:3px solid ${t.point}70;border-radius:24px;overflow:hidden}#${root} .pp-avatar img{width:100%;height:100%;object-fit:cover}#${root} .pp-avatar-fallback{display:grid;place-items:center;background:linear-gradient(135deg,var(--m),var(--p));color:#fff;font-size:28px;font-weight:800}
#${root} .pp-detail{display:grid;grid-template-columns:minmax(240px,.8fr) minmax(0,1.4fr);gap:30px}#${root} .pp-detail-visual{position:relative;min-height:500px}#${root} .pp-full-image{height:100%;display:grid;place-items:center;overflow:hidden;border-radius:calc(var(--radius) - 5px);background:linear-gradient(145deg,${t.main}12,${t.point}20)}#${root} .pp-full-image img{width:100%;height:100%;object-fit:contain}#${root} .pp-full-image>span{color:var(--muted);font-size:12px}#${root} .pp-head-image{position:absolute;right:-12px;top:18px;width:112px;height:112px;display:grid;place-items:center;overflow:hidden;border:5px solid var(--card);border-radius:34px;background:linear-gradient(135deg,var(--m),var(--p));color:#fff;font-size:30px;font-weight:800;box-shadow:0 15px 35px ${t.main}25}#${root} .pp-head-image img{width:100%;height:100%;object-fit:cover}#${root} .pp-detail-info{margin:22px 0;border-top:1px solid var(--line)}#${root} .pp-detail-info>div{display:grid;grid-template-columns:95px 1fr;padding:9px 0;border-bottom:1px solid var(--line);font-size:13px}#${root} .pp-detail-info b{color:var(--m)}#${root} .pp-detail-section{margin-top:22px}#${root} .pp-detail-section h3{color:var(--m);font-family:Georgia,serif;letter-spacing:.06em}
#${root} .pp-relation{background:linear-gradient(145deg,${t.main}0a,${t.point}10),var(--card)}#${root} .pp-relation-summary{display:grid;grid-template-columns:minmax(150px,.42fr) 1fr;gap:24px;margin-top:24px;padding:22px;border:1px solid var(--line);border-radius:calc(var(--radius) - 4px);background:color-mix(in srgb,var(--card),transparent 2%)}#${root} .pp-relation-summary span,#${root} .pp-relation-change-head span{display:block;margin-bottom:5px;color:var(--p);font-size:9px;font-weight:800;letter-spacing:.13em}#${root} .pp-relation-summary h3,#${root} .pp-relation-change-head h3{color:var(--m);font-size:18px}#${root} .pp-relation-change{margin-top:27px}#${root} .pp-relation-steps{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin-top:15px}#${root} .pp-relation-steps:before{content:"";position:absolute;left:9%;right:9%;top:20px;height:1px;background:linear-gradient(90deg,var(--m),var(--p))}#${root} .pp-relation-steps article{position:relative;padding:0 12px 14px}#${root} .pp-relation-steps article>span{position:relative;z-index:1;display:grid;width:40px;height:40px;place-items:center;margin-bottom:12px;border:5px solid var(--card);border-radius:50%;background:linear-gradient(135deg,var(--m),var(--p));color:#fff;font:700 12px Georgia,serif;box-shadow:0 0 0 1px var(--line)}#${root} .pp-relation-steps b,#${root} .pp-relation-steps small{display:block}#${root} .pp-relation-steps b{color:var(--m)}#${root} .pp-relation-steps small{margin:2px 0 7px;color:var(--p);font-size:10px;font-weight:700}
#${root} .pp-timeline{position:relative;margin-top:24px;padding-left:12px}#${root} .pp-timeline:before{content:"";position:absolute;left:18px;top:10px;bottom:10px;width:1px;background:var(--line)}#${root} .pp-time-item{position:relative;display:grid;grid-template-columns:110px 1fr;gap:20px;padding:0 0 24px 30px}#${root} .pp-time-item:before{content:"";position:absolute;left:0;top:7px;width:13px;height:13px;border:4px solid var(--card);border-radius:50%;background:var(--p);box-shadow:0 0 0 1px var(--line)}#${root} .pp-time-date{color:var(--m);font-size:13px;font-weight:800}#${root} .pp-time-item p{margin:0;color:var(--muted);font-size:14px}#${root} .pp-table{overflow:hidden;margin-top:20px;border:1px solid var(--line);border-radius:calc(var(--radius) - 5px)}#${root} .pp-table-row{display:grid;grid-template-columns:minmax(110px,1fr) 2.4fr;border-bottom:1px solid var(--line)}#${root} .pp-table-row:last-child{border:0}#${root} .pp-table-row>*{padding:12px 16px}#${root} .pp-table-row strong{background:${t.main}0b;color:var(--m)}#${root} .pp-table-row span{color:var(--muted)}
#${root} .pp-chat{background:color-mix(in srgb,var(--card),${t.point} 8%)}#${root} .pp-messages{display:flex;flex-direction:column;gap:12px;margin-top:22px}#${root} .pp-message-row{display:flex;align-items:flex-start;gap:9px;max-width:78%}#${root} .pp-message-row>img,#${root} .pp-message-avatar{flex:0 0 38px;width:38px;height:38px;display:grid;place-items:center;border-radius:13px;object-fit:cover;background:linear-gradient(135deg,var(--m),var(--p));color:#fff;font-weight:800}#${root} .pp-message-row b{display:block;margin:0 0 4px;color:var(--muted);font-size:11px}#${root} .pp-message-bubble{padding:9px 13px;border-radius:4px 16px 16px;background:#fff;box-shadow:0 4px 12px ${t.main}0d}#${root} .pp-message-bubble p{margin:0}#${root} .pp-message-right{align-self:flex-end;flex-direction:row-reverse;text-align:right}#${root} .pp-message-right .pp-message-bubble{border-radius:16px 4px 16px 16px;background:color-mix(in srgb,var(--p),#fff 68%)}
#${root} .pp-gallery{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin-top:20px}#${root} .pp-gallery figure{margin:0;overflow:hidden;border-radius:calc(var(--radius) - 5px);background:${t.main}0b}#${root} .pp-gallery-image{aspect-ratio:4/3;overflow:hidden}#${root} .pp-gallery img{width:100%;height:100%;object-fit:cover}#${root} .pp-gallery figcaption{padding:10px 12px;color:var(--muted);font-size:12px}#${root} .pp-track{display:grid;grid-template-columns:42px 1fr 34px;gap:12px;align-items:start;padding:17px 0;border-bottom:1px solid var(--line)}#${root} .pp-track>span{color:var(--p);font-family:Georgia,serif;font-size:20px}#${root} .pp-track h3{margin:0}#${root} .pp-track small{color:var(--muted)}#${root} .pp-track-excerpt{margin-top:10px;padding-left:12px;border-left:2px solid var(--p);color:var(--muted);font-size:13px}#${root} .pp-track>a{display:grid;width:30px;height:30px;place-items:center;border:1px solid var(--line);border-radius:50%;color:var(--m);text-decoration:none}
#${root} .pp-quote{padding:clamp(30px,6vw,58px);text-align:center;background:linear-gradient(135deg,${t.main}0d,${t.point}18),var(--card)}#${root} .pp-quote blockquote{max-width:720px;margin:0 auto 14px;font-size:clamp(22px,3.8vw,34px);font-weight:750}#${root} .pp-notice{display:flex;gap:16px;background:${t.point}14}#${root} .pp-notice-mark{display:grid;flex:0 0 36px;width:36px;height:36px;place-items:center;border-radius:12px;background:var(--p);color:#fff;font-weight:900}#${root} .pp-divider{display:flex;align-items:center;gap:18px;padding:20px 0;text-align:center}#${root} .pp-divider>span{height:1px;flex:1;background:linear-gradient(90deg,transparent,var(--line))}#${root} .pp-divider>span:last-child{transform:scaleX(-1)}#${root} .pn-fn{position:relative;border-bottom:1px dotted currentColor;cursor:help}#${root} .pn-fn sup:before{counter-increment:pairnote-footnote;content:counter(pairnote-footnote)}#${root} .pn-fn sup{margin-left:2px;color:var(--p);font-size:.65em}#${root} .pn-fn-tip{position:absolute;left:50%;bottom:calc(100% + 8px);z-index:20;width:max-content;max-width:260px;padding:8px 10px;border-radius:8px;background:#121827;color:#fff;font-size:11px;font-style:normal;font-weight:400;opacity:0;pointer-events:none;transform:translate(-50%,4px);transition:.15s}#${root} .pn-fn:hover .pn-fn-tip,#${root} .pn-fn:focus .pn-fn-tip{opacity:1;transform:translate(-50%,0)}#${root} .pp-footnote-archive{overflow:hidden;border:1px solid var(--line);border-radius:var(--radius);background:linear-gradient(145deg,${t.main}0b,${t.point}12),var(--card)}#${root} .pp-footnote-archive summary{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:clamp(20px,4vw,32px);list-style:none;cursor:pointer}#${root} .pp-footnote-archive summary::-webkit-details-marker{display:none}#${root} .pp-footnote-archive summary h2,#${root} .pp-footnote-archive summary p{margin-bottom:0}#${root} .pp-footnote-archive summary>span{display:flex;align-items:center;gap:10px;color:var(--m);font-size:11px;font-weight:800;white-space:nowrap}#${root} .pp-footnote-archive summary>span:after{content:"⌄";display:grid;width:26px;height:26px;place-items:center;border:1px solid var(--line);border-radius:50%;background:var(--card);transition:.18s}#${root} .pp-footnote-archive:not([open]) summary>span:after{transform:rotate(-90deg)}#${root} .pp-footnote-archive[open] summary{border-bottom:1px solid var(--line)}#${root} .pp-footnote-archive:not([open])>ol{display:none}#${root} .pp-footnote-archive ol{margin:0;padding:16px clamp(26px,5vw,44px) 20px clamp(48px,7vw,68px)}#${root} .pp-footnote-archive li{padding:9px 0 9px 6px;border-bottom:1px solid var(--line);color:var(--muted);font-size:13px}#${root} .pp-footnote-archive li:last-child{border:0}#${root} .pp-footnote-source{display:inline-block;margin-right:10px;color:var(--m);font-size:11px;font-weight:800}
@media(max-width:720px){#${root}{padding:14px;border-radius:18px}#${root} .pp-block{grid-column:1/-1;padding:20px}#${root} .pp-hero{min-height:310px;padding:28px 22px}#${root} .pp-detail{grid-template-columns:1fr}#${root} .pp-detail-visual{min-height:380px}#${root} .pp-relation-summary{grid-template-columns:1fr;gap:8px}#${root} .pp-relation-steps{grid-template-columns:1fr}#${root} .pp-relation-steps:before{top:10px;bottom:10px;left:31px;width:1px;height:auto}#${root} .pp-relation-steps article{display:grid;grid-template-columns:42px 1fr;gap:12px}#${root} .pp-time-item{grid-template-columns:1fr;gap:3px;padding-left:25px}#${root} .pp-table-row{grid-template-columns:1fr}#${root} .pp-gallery{grid-template-columns:1fr}#${root} .pp-message-row{max-width:90%}#${root} .pp-music{right:10px;bottom:10px;width:calc(100vw - 20px)}}
</style>`;
  const summary = project.pages.summary.map((block) => renderExportBlock(block, project)).join("\n") + renderExportFootnotes(project.pages.summary);
  const full = project.pages.full.map((block) => renderExportBlock(block, project)).join("\n") + renderExportFootnotes(project.pages.full);
  const embed = youtubeEmbed(project.musicPlayer.url); const player = project.musicPlayer.enabled && embed ? `<details class="pp-music pp-music-${project.musicPlayer.theme}"><summary><span>▶</span><div><small>PAIR BGM</small><b>${escapeHtml(project.musicPlayer.title || "페어 테마곡")}</b></div><span>⌃</span></summary><iframe src="${embed}" title="YouTube BGM 플레이어" allow="autoplay; encrypted-media; picture-in-picture"></iframe></details>` : "";
  return `<!-- Pairnote Builder: ${escapeHtml(project.name)} -->\n<div id="${root}">${css}${player}<input class="pp-radio" type="radio" name="${root}-page" id="${root}-summary" checked><input class="pp-radio" type="radio" name="${root}-page" id="${root}-full"><nav class="pp-tabs" aria-label="페이지 전환"><label for="${root}-summary">요약본</label><label for="${root}-full">확장본</label></nav><div class="pp-pages"><main class="pp-page pp-summary">${summary}</main><main class="pp-page pp-full">${full}</main></div></div>\n<!-- /Pairnote Builder -->`;
}

function buildStandaloneHtml(project: PairProject) {
  const content = buildTistoryHtml(project);
  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow, noarchive">
  <title>${escapeHtml(project.name || "Pairnote")}</title>
  <style>html{min-height:100%;background:#edf0f6}body{min-height:100%;margin:0;padding:clamp(12px,4vw,48px);font-family:system-ui,-apple-system,"Segoe UI",sans-serif}</style>
</head>
<body>
${content}
</body>
</html>`;
}

function downloadFile(name: string, content: string, type: string) { const blob = new Blob([content], { type }); const url = URL.createObjectURL(blob); const anchor = document.createElement("a"); anchor.href = url; anchor.download = name; anchor.click(); URL.revokeObjectURL(url); }

function fieldHint(type: BlockType) {
  const hints: Partial<Record<BlockType, string>> = { timeline: "한 줄에 ‘시기 | 사건명 | 설명’ 형식", table: "한 줄에 ‘항목 | 내용’ 형식", message: "한 줄에 ‘A 또는 B | 대사’ 형식", gallery: "한 줄에 ‘이미지 URL | 설명’ 형식", keywords: "쉼표로 키워드 구분", playlist: "한 줄에 ‘곡 제목 | 아티스트 | 링크 | 가사·발췌’ 형식" };
  return hints[type] ?? "빈 줄을 넣으면 새 문단으로 나뉩니다.";
}

export default function Home() {
  const [project, setProject] = useState<PairProject>(() => createDefaultProject()); const [page, setPage] = useState<PageKey>("summary"); const [device, setDevice] = useState<DeviceKey>("desktop");
  const [selectedId, setSelectedId] = useState(""); const [draggedId, setDraggedId] = useState<string | null>(null); const [hydrated, setHydrated] = useState(false); const [saveLabel, setSaveLabel] = useState("저장 준비 중");
  const [codeOpen, setCodeOpen] = useState(false); const [exportMode, setExportMode] = useState<"tistory" | "standalone">("tistory"); const [themeOpen, setThemeOpen] = useState(false); const [musicOpen, setMusicOpen] = useState(false); const [libraryOpen, setLibraryOpen] = useState(true); const [toast, setToast] = useState(""); const importRef = useRef<HTMLInputElement>(null);
  const [editorWidth, setEditorWidth] = useState(390); const [resizing, setResizing] = useState(false); const workspaceRef = useRef<HTMLDivElement>(null);

  useEffect(() => { const timer = window.setTimeout(() => { try { const stored = localStorage.getItem(STORAGE_KEY); if (stored) setProject(normalizeProject(JSON.parse(stored))); const storedWidth = Number(localStorage.getItem(EDITOR_WIDTH_KEY)); if (Number.isFinite(storedWidth) && storedWidth >= 300 && storedWidth <= 640) setEditorWidth(storedWidth); } catch { setToast("자동 저장본을 읽지 못해 새 프로젝트를 열었어요."); } finally { setHydrated(true); } }, 0); return () => window.clearTimeout(timer); }, []);
  useEffect(() => { if (!hydrated) return; const savingTimer = window.setTimeout(() => setSaveLabel("저장 중…"), 0); const timer = window.setTimeout(() => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...project, savedAt: new Date().toISOString() })); setSaveLabel("자동 저장됨"); } catch { setSaveLabel("저장 공간 부족 · 파일 저장 필요"); } }, 600); return () => { window.clearTimeout(savingTimer); window.clearTimeout(timer); }; }, [project, hydrated]);
  useEffect(() => { if (hydrated) localStorage.setItem(EDITOR_WIDTH_KEY, String(editorWidth)); }, [editorWidth, hydrated]);
  useEffect(() => { const list = project.pages[page]; if (list.some((block) => block.id === selectedId)) return; const timer = window.setTimeout(() => setSelectedId(list[0]?.id ?? ""), 0); return () => window.clearTimeout(timer); }, [page, project.pages, selectedId]);
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 2800); return () => window.clearTimeout(timer); }, [toast]);

  const blocks = project.pages[page], selected = blocks.find((block) => block.id === selectedId) ?? null; const tistoryCode = useMemo(() => buildTistoryHtml(project), [project]); const standaloneCode = useMemo(() => buildStandaloneHtml(project), [project]); const activeCode = exportMode === "tistory" ? tistoryCode : standaloneCode;
  const themeStyle = { "--pair-main": project.theme.main, "--pair-point": project.theme.point, "--pair-bg": project.theme.background, "--pair-card": project.theme.card, "--pair-text": project.theme.text, "--pair-muted": project.theme.muted, "--pair-border": project.theme.border, "--pair-radius": `${project.theme.radius}px`, "--pair-font": project.theme.font === "serif" ? "Georgia, 'Noto Serif KR', serif" : "Pretendard, 'Noto Sans KR', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" } as CSSProperties;
  const previewGradient = project.theme.gradient === "radial" ? `radial-gradient(circle at 12% 0%, ${project.theme.main}22, transparent 36%), radial-gradient(circle at 96% 12%, ${project.theme.point}2b, transparent 32%), ${project.theme.background}` : project.theme.gradient === "diagonal" ? `linear-gradient(135deg, ${project.theme.main}1c, ${project.theme.background} 46%, ${project.theme.point}1f)` : `linear-gradient(160deg, ${project.theme.main}14 0%, ${project.theme.background} 38%, ${project.theme.point}16 100%)`;
  const updateProject = (mutator: (current: PairProject) => PairProject) => setProject((current) => mutator(current));
  const updateSelected = (patch: Partial<PairBlock>) => { if (!selected) return; updateProject((current) => ({ ...current, pages: { ...current.pages, [page]: current.pages[page].map((block) => block.id === selected.id ? { ...block, ...patch } : block) } })); };
  const updateSetting = (key: string, value: SettingValue) => { if (selected) updateSelected({ settings: { ...selected.settings, [key]: value } }); };
  const addBlock = (type: BlockType) => { const block = makeBlock(type); updateProject((current) => ({ ...current, pages: { ...current.pages, [page]: [...current.pages[page], block] } })); setSelectedId(block.id); setToast(`${blockCatalog.find((item) => item.type === type)?.label} 블록을 추가했어요.`); };
  const duplicateBlock = (id: string) => { const index = blocks.findIndex((block) => block.id === id); if (index < 0) return; const copy = { ...blocks[index], id: uid(), title: `${blocks[index].title} 복사본`, settings: { ...blocks[index].settings } }; const next = [...blocks]; next.splice(index + 1, 0, copy); updateProject((current) => ({ ...current, pages: { ...current.pages, [page]: next } })); setSelectedId(copy.id); };
  const deleteBlock = (id: string) => { const target = blocks.find((block) => block.id === id); if (!target || !window.confirm(`‘${target.title || "이 블록"}’을 삭제할까요?`)) return; const next = blocks.filter((block) => block.id !== id); updateProject((current) => ({ ...current, pages: { ...current.pages, [page]: next } })); setSelectedId(next[0]?.id ?? ""); };
  const moveBlock = (id: string, direction: -1 | 1) => { const index = blocks.findIndex((block) => block.id === id), destination = index + direction; if (index < 0 || destination < 0 || destination >= blocks.length) return; const next = [...blocks]; [next[index], next[destination]] = [next[destination], next[index]]; updateProject((current) => ({ ...current, pages: { ...current.pages, [page]: next } })); };
  const dropBlock = (event: DragEvent<HTMLDivElement>, targetId: string) => { event.preventDefault(); if (!draggedId || draggedId === targetId) return; const from = blocks.findIndex((block) => block.id === draggedId), to = blocks.findIndex((block) => block.id === targetId); if (from < 0 || to < 0) return; const next = [...blocks], [moved] = next.splice(from, 1); next.splice(to, 0, moved); updateProject((current) => ({ ...current, pages: { ...current.pages, [page]: next } })); setDraggedId(null); };

  const resizeEditor = (clientX: number) => { const left = workspaceRef.current?.getBoundingClientRect().left ?? 0; const maximum = Math.min(640, window.innerWidth - 420); setEditorWidth(Math.max(300, Math.min(maximum, clientX - left))); };
  const onResizePointerDown = (event: PointerEvent<HTMLDivElement>) => { event.currentTarget.setPointerCapture(event.pointerId); setResizing(true); };
  const onResizePointerMove = (event: PointerEvent<HTMLDivElement>) => { if (resizing) resizeEditor(event.clientX); };
  const stopResize = (event: PointerEvent<HTMLDivElement>) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); setResizing(false); };
  const onResizeKeyDown = (event: KeyboardEvent<HTMLDivElement>) => { if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return; event.preventDefault(); setEditorWidth((value) => Math.max(300, Math.min(640, value + (event.key === "ArrowRight" ? 16 : -16)))); };

  const copyCode = async () => { try { await navigator.clipboard.writeText(activeCode); } catch { const area = document.createElement("textarea"); area.value = activeCode; document.body.appendChild(area); area.select(); document.execCommand("copy"); area.remove(); } setToast(exportMode === "tistory" ? "티스토리용 코드를 복사했어요." : "일반 사이트용 HTML을 복사했어요."); };
  const exportProject = () => { downloadFile(`${project.name.trim() || "pairnote"}.pairnote.json`, JSON.stringify({ ...project, savedAt: new Date().toISOString() }, null, 2), "application/json;charset=utf-8"); setToast("편집 파일을 저장했어요."); };
  const importProject = async (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; try { const parsed = normalizeProject(JSON.parse(await file.text())); setProject(parsed); setPage("summary"); setSelectedId(parsed.pages.summary[0]?.id ?? ""); setToast("편집 파일을 불러왔어요."); } catch { setToast("올바른 Pairnote 편집 파일이 아니에요."); } };
  const createNewProject = () => { if (!window.confirm("현재 편집 내용을 비우고 새 프로젝트를 만들까요? 편집 파일 저장을 권장해요.")) return; const fresh = createDefaultProject(); setProject(fresh); setPage("summary"); setSelectedId(fresh.pages.summary[0].id); };
  const applyPreset = (name: ThemePresetKey) => updateProject((current) => ({ ...current, theme: { ...themePresets[name] } }));
  const addCustomFont = async (event: ChangeEvent<HTMLInputElement>) => { const file = event.target.files?.[0]; event.target.value = ""; if (!file) return; const extension = file.name.split(".").pop()?.toLowerCase() || "woff2"; const format = extension === "ttf" ? "truetype" : extension === "otf" ? "opentype" : extension; const font: CustomFont = { id: uid("font").replaceAll("-", "_"), name: file.name.replace(/\.[^.]+$/, ""), dataUrl: await readAsDataUrl(file), format }; updateProject((current) => ({ ...current, customFonts: [...current.customFonts, font] })); setToast("사용자 글꼴을 추가했어요. 편집 파일 용량이 커질 수 있어요."); };

  const fontOptions = <><option value="inherit">페이지 기본 글꼴</option><option value="sans">고딕</option><option value="serif">명조</option><option value="hand">손글씨 느낌</option><option value="mono">모노스페이스</option>{project.customFonts.map((font) => <option key={font.id} value={`custom:${font.id}`}>{font.name}</option>)}</>;

  return <main className="app-shell">
    <style dangerouslySetInnerHTML={{ __html: customFontCss(project) }} />
    <header className="topbar"><div className="brand"><div className="brand-mark">P</div><div><strong>Pairnote</strong><span>페어 페이지 빌더</span></div></div><label className="project-name"><span className="sr-only">프로젝트 이름</span><input value={project.name} onChange={(event) => updateProject((current) => ({ ...current, name: event.target.value }))} /></label><div className="save-state"><span className={saveLabel.includes("부족") ? "status-dot error" : "status-dot"} />{saveLabel}</div><nav className="top-actions" aria-label="프로젝트 작업"><button className="ghost-button" onClick={createNewProject}>새로 만들기</button><button className="ghost-button" onClick={() => importRef.current?.click()}>불러오기</button><button className="ghost-button" onClick={exportProject}>편집 파일 저장</button><button className="primary-button" onClick={() => setCodeOpen(true)}>HTML 추출</button></nav><input ref={importRef} className="hidden-input" type="file" accept=".json,application/json" onChange={importProject} /></header>
    <div ref={workspaceRef} className={`workspace ${resizing ? "is-resizing" : ""}`} style={{ "--editor-width": `${editorWidth}px` } as CSSProperties}><aside className="editor-panel"><div className="page-tabs" role="tablist" aria-label="편집 페이지"><button className={page === "summary" ? "active" : ""} onClick={() => setPage("summary")}>요약본 <span>{project.pages.summary.length}</span></button><button className={page === "full" ? "active" : ""} onClick={() => setPage("full")}>확장본 <span>{project.pages.full.length}</span></button></div>
      <section className="panel-section"><button className="section-heading" onClick={() => setLibraryOpen((value) => !value)} aria-expanded={libraryOpen}><span><small>01</small> 블록 추가</span><b>{libraryOpen ? "−" : "+"}</b></button>{libraryOpen && <div className="block-library">{blockCatalog.filter((item) => !item.pages || item.pages.includes(page)).map((item) => <button key={item.type} onClick={() => addBlock(item.type)} title={item.description}><i>{item.glyph}</i><span><b>{item.label}</b><small>{item.description}</small></span></button>)}</div>}</section>
      <section className="panel-section"><div className="section-title"><span><small>02</small> 블록 순서</span><em>드래그로 이동</em></div><div className="block-list">{blocks.length === 0 && <div className="empty-state">위에서 블록을 추가해주세요.</div>}{blocks.map((block, index) => { const catalog = blockCatalog.find((item) => item.type === block.type) ?? blockCatalog[0]; return <div key={block.id} draggable onDragStart={() => setDraggedId(block.id)} onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropBlock(event, block.id)} className={`block-row ${selectedId === block.id ? "selected" : ""} ${draggedId === block.id ? "dragging" : ""}`} onClick={() => setSelectedId(block.id)}><button className="drag-handle" aria-label="블록 끌어서 이동">⠿</button><i>{catalog.glyph}</i><span><b>{block.title || catalog.label}</b><small>{catalog.label}</small></span><div className="row-actions"><button onClick={(event) => { event.stopPropagation(); moveBlock(block.id, -1); }} disabled={index === 0} aria-label="위로 이동">↑</button><button onClick={(event) => { event.stopPropagation(); moveBlock(block.id, 1); }} disabled={index === blocks.length - 1} aria-label="아래로 이동">↓</button></div></div>; })}</div></section>
      {selected && <section className="panel-section inspector"><div className="section-title"><span><small>03</small> 내용 편집</span><em>{blockCatalog.find((item) => item.type === selected.type)?.label}</em></div>
        <label><span>제목</span><input value={selected.title} onChange={(event) => updateSelected({ title: event.target.value })} /></label><label><span>보조 제목</span><input value={selected.subtitle} onChange={(event) => updateSelected({ subtitle: event.target.value })} /></label>
        <label><span>블록 글꼴</span><select value={selected.fontFamily} onChange={(event) => updateSelected({ fontFamily: event.target.value })}>{fontOptions}</select></label>
        <label><span>본문</span><MarkupEditor rows={selected.type === "narrative" || selected.type === "world" ? 11 : 7} value={selected.body} onChange={(body) => updateSelected({ body })} hint={fieldHint(selected.type)} /></label>
        {(selected.type === "hero" || selected.type === "profile") && <ImageEditor label={selected.type === "hero" ? "표지 배경 이미지" : "두상 이미지"} value={selected.imageUrl} onChange={(imageUrl) => updateSelected({ imageUrl })} block={selected} prefix="image" onSetting={updateSetting} />}
        {selected.type === "hero" && <div className="advanced-box"><h4>표지 가독성·로고</h4><ImageEditor label="페어 로고 이미지 · 입력 시 제목 대신 표시" value={sval(selected, "logoUrl")} onChange={(value) => updateSetting("logoUrl", value)} block={selected} prefix="logo" onSetting={updateSetting} allowPosition={false} /><label><span>로고 크기 {nval(selected, "logoScale", 72)}%</span><input type="range" min="25" max="100" value={nval(selected, "logoScale", 72)} onChange={(event) => updateSetting("logoScale", Number(event.target.value))} /></label><div className="range-grid"><label><span>이미지 흐림 {nval(selected,"blur",2)}px</span><input type="range" min="0" max="12" value={nval(selected,"blur",2)} onChange={(event)=>updateSetting("blur",Number(event.target.value))}/></label><label><span>그라데이션 농도 {nval(selected,"overlayOpacity",68)}%</span><input type="range" min="0" max="95" value={nval(selected,"overlayOpacity",68)} onChange={(event)=>updateSetting("overlayOpacity",Number(event.target.value))}/></label></div><label><span>글 영역 그라데이션</span><select value={sval(selected,"overlayDirection","left")} onChange={(event)=>updateSetting("overlayDirection",event.target.value)}><option value="left">왼쪽 글 영역</option><option value="right">오른쪽 글 영역</option><option value="full">전체 균일</option></select></label><div className="mini-color-grid">{[["overlayColor","그라데이션"],["tagText","태그 글자"],["tagBg","태그 배경"],["tagBorder","태그 테두리"]].map(([key,label])=><label key={key}><span>{label}</span><input type="color" value={sval(selected,key,key==="tagText"||key==="tagBorder"?"#ffffff":"#111827")} onChange={(event)=>updateSetting(key,event.target.value)}/></label>)}</div><label><span>태그 배경 농도 {nval(selected,"tagOpacity",38)}%</span><input type="range" min="0" max="100" value={nval(selected,"tagOpacity",38)} onChange={(event)=>updateSetting("tagOpacity",Number(event.target.value))}/></label></div>}
        {selected.type === "profileDetail" && <div className="advanced-box"><h4>상세 프로필</h4><ImageEditor label="전신 이미지" value={sval(selected,"fullImage")} onChange={(value)=>updateSetting("fullImage",value)} block={selected} prefix="full" onSetting={updateSetting}/><ImageEditor label="두상 이미지" value={sval(selected,"headImage")} onChange={(value)=>updateSetting("headImage",value)} block={selected} prefix="head" onSetting={updateSetting}/><label><span>프로필 표</span><MarkupEditor value={sval(selected,"profileInfo")} onChange={(value)=>updateSetting("profileInfo",value)} rows={6} hint="한 줄에 ‘항목 | 내용’ 형식"/></label><label><span>성격</span><MarkupEditor value={sval(selected,"personality")} onChange={(value)=>updateSetting("personality",value)} rows={7}/></label><label><span>개인 서사</span><MarkupEditor value={sval(selected,"story")} onChange={(value)=>updateSetting("story",value)} rows={9}/></label></div>}
        {selected.type === "relation" && <div className="advanced-box"><h4>관계성 변화</h4><label><span>단계별 변화</span><MarkupEditor value={sval(selected,"relationChanges")} onChange={(value)=>updateSetting("relationChanges",value)} rows={8} hint="한 줄에 ‘단계 | 시기 | 관계의 변화’ 형식"/></label><small className="advanced-help">위 본문은 관계성 요약으로, 이 칸은 관계가 달라진 흐름으로 표시됩니다.</small></div>}
        {selected.type === "message" && <div className="advanced-box"><h4>대화 참여자</h4><label><span>캐릭터 A 이름</span><input value={sval(selected,"personA")} onChange={(event)=>updateSetting("personA",event.target.value)}/></label><ImageEditor label="캐릭터 A 프로필" value={sval(selected,"personAImage")} onChange={(value)=>updateSetting("personAImage",value)} block={selected} prefix="personA" onSetting={updateSetting} allowPosition={false}/><label><span>캐릭터 B 이름</span><input value={sval(selected,"personB")} onChange={(event)=>updateSetting("personB",event.target.value)}/></label><ImageEditor label="캐릭터 B 프로필" value={sval(selected,"personBImage")} onChange={(value)=>updateSetting("personBImage",value)} block={selected} prefix="personB" onSetting={updateSetting} allowPosition={false}/><label><span>메시지 디자인</span><select value={sval(selected,"messageTheme","kakao")} onChange={(event)=>updateSetting("messageTheme",event.target.value)}><option value="kakao">카카오톡 느낌</option><option value="dm">DM 느낌</option></select></label></div>}
        {selected.type === "gallery" && <div className="advanced-box"><h4>갤러리 이미지 공통 조정</h4><div className="range-grid"><label><span>가로 위치</span><input type="range" min="0" max="100" value={nval(selected,"imageX",50)} onChange={(event)=>updateSetting("imageX",Number(event.target.value))}/></label><label><span>세로 위치</span><input type="range" min="0" max="100" value={nval(selected,"imageY",50)} onChange={(event)=>updateSetting("imageY",Number(event.target.value))}/></label><label><span>크기</span><input type="range" min="60" max="180" value={nval(selected,"imageScale",100)} onChange={(event)=>updateSetting("imageScale",Number(event.target.value))}/></label></div></div>}
        {(selected.type === "hero" || selected.type === "profile" || selected.type === "profileDetail" || selected.type === "relation" || selected.type === "world" || selected.type === "narrative") && <label><span>키워드·메모</span><input value={selected.meta} onChange={(event) => updateSelected({ meta: event.target.value })} /><small>키워드는 쉼표로 구분합니다.</small></label>}
        <div className="inspector-actions"><button onClick={() => duplicateBlock(selected.id)}>복제</button><button className="danger" onClick={() => deleteBlock(selected.id)}>삭제</button></div>
      </section>}
      <section className="panel-section"><button className="section-heading" onClick={() => setMusicOpen((value) => !value)} aria-expanded={musicOpen}><span><small>04</small> BGM 플레이어</span><b>{musicOpen ? "−" : "+"}</b></button>{musicOpen && <div className="theme-controls"><label className="toggle-row"><span>플레이어 사용</span><input type="checkbox" checked={project.musicPlayer.enabled} onChange={(event)=>updateProject((current)=>({...current,musicPlayer:{...current.musicPlayer,enabled:event.target.checked}}))}/></label><label><span>YouTube 동영상·재생목록 URL</span><input value={project.musicPlayer.url} onChange={(event)=>updateProject((current)=>({...current,musicPlayer:{...current.musicPlayer,url:event.target.value}}))} placeholder="https://youtube.com/watch?v=..."/><small>페이지 우측 하단의 작은 BGM 위젯으로 표시됩니다. 광고는 YouTube가 관리하며 자동 건너뛰기는 지원할 수 없습니다.</small></label><label><span>플레이어 제목</span><input value={project.musicPlayer.title} onChange={(event)=>updateProject((current)=>({...current,musicPlayer:{...current.musicPlayer,title:event.target.value}}))}/></label><label><span>색상</span><select value={project.musicPlayer.theme} onChange={(event)=>updateProject((current)=>({...current,musicPlayer:{...current.musicPlayer,theme:event.target.value as "light"|"dark"}}))}><option value="dark">어두운 플레이어</option><option value="light">밝은 플레이어</option></select></label></div>}</section>
      <section className="panel-section theme-section"><button className="section-heading" onClick={() => setThemeOpen((value) => !value)} aria-expanded={themeOpen}><span><small>05</small> 디자인 설정</span><b>{themeOpen ? "−" : "+"}</b></button>{themeOpen && <div className="theme-controls"><div className="preset-grid"><button onClick={() => applyPreset("navy")}><i className="preset navy" />남색</button><button onClick={() => applyPreset("rose")}><i className="preset rose" />로즈</button><button onClick={() => applyPreset("forest")}><i className="preset forest" />포레스트</button><button onClick={() => applyPreset("mono")}><i className="preset mono" />모노</button><button onClick={() => applyPreset("lavender")}><i className="preset lavender" />라벤더</button><button onClick={() => applyPreset("ocean")}><i className="preset ocean" />오션</button><button onClick={() => applyPreset("sunset")}><i className="preset sunset" />선셋</button><button onClick={() => applyPreset("cherry")}><i className="preset cherry" />체리</button><button onClick={() => applyPreset("mint")}><i className="preset mint" />민트</button><button onClick={() => applyPreset("midnight")}><i className="preset midnight" />미드나잇</button></div><div className="color-grid">{(["main","point","background","card","text","muted","border"] as const).map((key)=><label className="color-control" key={key}><span>{{main:"메인",point:"포인트",background:"배경",card:"카드",text:"글자",muted:"보조 글자",border:"테두리"}[key]}</span><div><input type="color" value={project.theme[key]} onChange={(event)=>updateProject((current)=>({...current,theme:{...current.theme,[key]:event.target.value}}))}/><input value={project.theme[key]} onChange={(event)=>updateProject((current)=>({...current,theme:{...current.theme,[key]:event.target.value}}))}/></div></label>)}</div><label><span>그라데이션</span><select value={project.theme.gradient} onChange={(event)=>updateProject((current)=>({...current,theme:{...current.theme,gradient:event.target.value as Theme["gradient"]}}))}><option value="soft">부드러운 세로형</option><option value="diagonal">대각선형</option><option value="radial">빛 번짐형</option></select></label><label><span>페이지 기본 글꼴</span><select value={project.theme.font} onChange={(event)=>updateProject((current)=>({...current,theme:{...current.theme,font:event.target.value as Theme["font"]}}))}><option value="sans">고딕</option><option value="serif">명조</option></select></label><label><span>모서리 둥글기 · {project.theme.radius}px</span><input type="range" min="4" max="30" value={project.theme.radius} onChange={(event)=>updateProject((current)=>({...current,theme:{...current.theme,radius:Number(event.target.value)}}))}/></label><div className="font-upload"><b>사용자 글꼴 파일</b><label className="file-button">글꼴 추가<input type="file" accept=".woff,.woff2,.ttf,.otf,font/woff,font/woff2,font/ttf,font/otf" onChange={addCustomFont}/></label>{project.customFonts.map((font)=><div className="custom-font-row" key={font.id}><span style={{fontFamily:`'PairCustom_${font.id}'`}}>{font.name}</span><button onClick={()=>updateProject((current)=>({...current,customFonts:current.customFonts.filter((item)=>item.id!==font.id)}))}>삭제</button></div>)}<small>업로드한 글꼴은 편집 파일과 HTML 코드에 포함되어 파일 크기가 커질 수 있습니다.</small></div></div>}</section>
    </aside>
    <div className="panel-resizer" role="separator" aria-orientation="vertical" aria-label="편집 영역 너비 조절" aria-valuemin={300} aria-valuemax={640} aria-valuenow={Math.round(editorWidth)} tabIndex={0} onPointerDown={onResizePointerDown} onPointerMove={onResizePointerMove} onPointerUp={stopResize} onPointerCancel={stopResize} onKeyDown={onResizeKeyDown}><span /></div>
    <section className="preview-stage"><div className="preview-toolbar"><div><span className="live-dot" />실시간 미리보기 <small>통합 HTML 기준</small></div><div className="preview-page-switch"><button className={page === "summary" ? "active" : ""} onClick={() => setPage("summary")}>요약본</button><button className={page === "full" ? "active" : ""} onClick={() => setPage("full")}>확장본</button></div><div className="device-switch" aria-label="미리보기 너비"><button className={device === "desktop" ? "active" : ""} onClick={() => setDevice("desktop")} title="PC">▰</button><button className={device === "tablet" ? "active" : ""} onClick={() => setDevice("tablet")} title="태블릿">▯</button><button className={device === "mobile" ? "active" : ""} onClick={() => setDevice("mobile")} title="모바일">▯</button></div></div><div className="preview-scroll"><div className={`preview-frame device-${device}`}><article className={`pair-preview gradient-${project.theme.gradient}`} style={{...themeStyle,background:previewGradient}}><div className="pair-page">{blocks.length?blocks.map((block)=><PreviewBlock block={block} project={project} key={block.id}/>):<div className="preview-empty">아직 이 페이지에 블록이 없어요.</div>}<PageFootnotes blocks={blocks}/></div><footer className="preview-credit">Made with Pairnote</footer><PreviewMusic project={project}/></article></div></div></section>
    </div>
    {codeOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event)=>{if(event.target===event.currentTarget)setCodeOpen(false)}}><section className="code-modal" role="dialog" aria-modal="true" aria-labelledby="code-title"><header><div><p>EXPORT HTML</p><h2 id="code-title">HTML 코드 추출</h2></div><button onClick={()=>setCodeOpen(false)} aria-label="닫기">×</button></header><div className="export-mode-tabs" role="tablist" aria-label="HTML 출력 방식"><button className={exportMode === "tistory" ? "active" : ""} onClick={()=>setExportMode("tistory")}>티스토리 붙여넣기</button><button className={exportMode === "standalone" ? "active" : ""} onClick={()=>setExportMode("standalone")}>일반 사이트 HTML</button></div>{exportMode === "tistory" ? <div className="export-guide"><span>1</span><p><b>티스토리 HTML 모드로 전환</b><small>정리글의 HTML 편집 화면을 열어주세요.</small></p><span>2</span><p><b>코드를 붙여넣고 발행</b><small>BGM·요약본·확장본·글꼴이 함께 포함됩니다.</small></p></div> : <div className="export-guide"><span>1</span><p><b>완성형 HTML 문서</b><small>별도의 티스토리 코드 없이 한 파일로 실행됩니다.</small></p><span>2</span><p><b>원하는 호스팅에 업로드</b><small>GitHub Pages, Cloudflare Pages, 개인 서버 등에서 사용할 수 있습니다.</small></p></div>}<textarea readOnly value={activeCode} aria-label={exportMode === "tistory" ? "티스토리용 HTML 코드" : "일반 사이트용 HTML 코드"}/><footer><p>{exportMode === "tistory" ? "티스토리 본문에 바로 붙여넣는 통합 코드예요." : "브라우저에서 바로 열 수 있는 전체 HTML 문서예요."}</p><div><button className="ghost-button" onClick={()=>downloadFile(`${project.name||"pairnote"}${exportMode === "tistory" ? "-tistory" : ""}.html`,activeCode,"text/html;charset=utf-8")}>HTML 파일 저장</button><button className="primary-button" onClick={copyCode}>코드 복사</button></div></footer></section></div>}
    {toast && <div className="toast" role="status">{toast}</div>}
  </main>;
}

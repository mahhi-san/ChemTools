import { useEffect, useRef, useState } from "react";

const REACTIO_ORIGIN = "https://paivel.github.io";
const REACTIO_URL = "https://paivel.github.io/reactio-draw/web/index.html";
const REQUEST_TIMEOUT_MS = 30000;

type Primitive = string | number | boolean;

interface ReactioMessage {
  reactio?: number;
  id?: number;
  event?: string;
  ok?: boolean;
  result?: unknown;
  error?: string;
  ops?: string[];
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timeout: number;
}

export interface StructureEditorApi {
  getSmiles(isExtended?: boolean): Promise<string>;
  calculate(): Promise<Record<string, Primitive>>;
  setMolecule(structure: string): Promise<void>;
  getMolfile?(format?: "v2000" | "v3000"): Promise<string>;
}

interface Props {
  onReady: (editor: StructureEditorApi) => void;
  onError?: (message: string) => void;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function normalizeKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function findField(
  value: unknown,
  aliases: string[],
  depth = 0
): unknown {
  if (depth > 5) return undefined;
  const record = asRecord(value);
  const wanted = new Set(aliases.map(normalizeKey));

  for (const [key, field] of Object.entries(record)) {
    if (wanted.has(normalizeKey(key)) && field !== null && field !== undefined) {
      return field;
    }
  }
  for (const field of Object.values(record)) {
    if (typeof field === "object" && field !== null) {
      const found = findField(field, aliases, depth + 1);
      if (found !== undefined) return found;
    }
  }
  return undefined;
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function flattenData(
  value: unknown,
  prefix = "",
  output: Record<string, Primitive> = {},
  depth = 0
): Record<string, Primitive> {
  if (depth > 4 || Object.keys(output).length >= 30) return output;
  const record = asRecord(value);
  for (const [key, item] of Object.entries(record)) {
    if (item === null || item === undefined) continue;
    const path = prefix ? `${prefix} · ${key}` : key;
    if (typeof item === "object") {
      if (Array.isArray(item) && item.every((entry) => typeof entry !== "object" || entry === null)) {
        output[`data:${path}`] = item.join(", ").slice(0, 500);
      } else {
        flattenData(item, path, output, depth + 1);
      }
    } else if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
      output[`data:${path}`] = typeof item === "string" ? item.slice(0, 500) : item;
    }
    if (Object.keys(output).length >= 30) break;
  }
  return output;
}

function makeFrameUrl(): string {
  const origin = typeof window === "undefined" ? "https://mahhi-san.github.io" : window.location.origin;
  return `${REACTIO_URL}?embed&origin=${encodeURIComponent(origin)}`;
}

export default function ChemStructureEditor({ onReady, onError }: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const pendingRef = useRef(new Map<number, PendingRequest>());
  const nextIdRef = useRef(0);
  const readyRef = useRef(false);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState("Reactio Drawを読み込んでいます...");

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    const frame = iframeRef.current;
    if (!frame) return;

    let disposed = false;
    let readyTimeout = 0;

    const request = (op: string, args: Record<string, unknown> = {}): Promise<unknown> => {
      if (!readyRef.current || !frame.contentWindow) {
        return Promise.reject(new Error("Reactio Drawの準備がまだ完了していません。"));
      }
      const id = ++nextIdRef.current;
      return new Promise((resolve, reject) => {
        const timeout = window.setTimeout(() => {
          pendingRef.current.delete(id);
          reject(new Error(`Reactio Drawの「${op}」処理がタイムアウトしました。`));
        }, REQUEST_TIMEOUT_MS);
        pendingRef.current.set(id, { resolve, reject, timeout });
        frame.contentWindow?.postMessage({ reactio: 1, id, op, args }, REACTIO_ORIGIN);
      });
    };

    const getSmiles = async (): Promise<string> => {
      const result = asRecord(await request("export", { format: "smiles" }));
      return typeof result.smiles === "string" ? result.smiles.trim() : "";
    };

    const calculate = async (): Promise<Record<string, Primitive>> => {
      const smiles = await getSmiles();
      if (!smiles) throw new Error("構造式が空です。");

      const [basicResult, analysisResult] = await Promise.all([
        request("calc", { smiles }).catch(() => ({})),
        request("analyze", { smiles }).catch(() => ({}))
      ]);
      const basic = asRecord(basicResult);
      const analysis = asRecord(analysisResult);
      const combined = { ...analysis, ...basic };

      const formula = findField(combined, ["formula", "molecularFormula", "gross"]);
      const mass = toFiniteNumber(findField(combined, [
        "mw", "molwt", "molecularWeight", "molecularMass", "molweight", "mwt"
      ]));
      const exactMass = toFiniteNumber(findField(combined, [
        "exactMass", "monoisotopicMass", "monoisotopic", "exact"
      ]));
      const charge = toFiniteNumber(findField(combined, ["charge", "formalCharge"]));
      const protonatedMass = toFiniteNumber(findField(combined, [
        "mPlusH", "mhPlus", "protonatedMass", "mOverZ"
      ]));

      if (typeof formula !== "string" || !formula.trim()) {
        throw new Error("Reactio Drawから分子式を取得できませんでした。構造式を確認してください。");
      }
      if (mass === null) {
        throw new Error("Reactio Drawから分子量を取得できませんでした。");
      }

      const properties: Record<string, Primitive> = {
        gross: formula.trim(),
        "molecular-weight": mass
      };
      if (exactMass !== null) {
        properties["exact-mass"] = exactMass;
        properties["monoisotopic-mass"] = exactMass;
      }
      if (charge !== null) properties.charge = charge;
      if (protonatedMass !== null) properties["[M+H]+"] = protonatedMass;

      const excluded = new Set([
        "formula", "molecularformula", "gross", "mw", "molwt", "molecularweight",
        "molecularmass", "molweight", "mwt", "exactmass", "monoisotopicmass",
        "monoisotopic", "exact", "charge", "formalcharge", "mplusH", "mhPlus",
        "protonatedMass", "mOverZ"
      ].map(normalizeKey));

      const dataOnly: Record<string, unknown> = {};
      for (const [key, value] of Object.entries(analysis)) {
        if (!excluded.has(normalizeKey(key))) dataOnly[key] = value;
      }
      Object.assign(properties, flattenData(dataOnly));
      return properties;
    };

    const handleMessage = (event: MessageEvent<ReactioMessage>) => {
      if (event.origin !== REACTIO_ORIGIN || event.source !== frame.contentWindow) return;
      const data = event.data;
      if (!data || data.reactio !== 1) return;

      if (data.event === "ready" && !readyRef.current) {
        readyRef.current = true;
        window.clearTimeout(readyTimeout);
        setReady(true);
        setStatus("Reactio Drawの準備が完了しました。");
        const api: StructureEditorApi = {
          getSmiles,
          calculate,
          async setMolecule(structure: string) {
            const value = structure.trim();
            if (!value) throw new Error("読み込むSMILESが空です。");
            await request("set", { text: value, format: "smiles" });
          },
          async getMolfile(format = "v2000") {
            const result = asRecord(await request("export", { format: "mol" }));
            if (typeof result.mol !== "string") throw new Error("MOLファイルを取得できませんでした。");
            if (format === "v3000" && !result.mol.includes("V3000")) {
              throw new Error("Reactio DrawからV3000形式を取得できませんでした。");
            }
            return result.mol;
          }
        };
        onReadyRef.current(api);
      }

      if (typeof data.id === "number") {
        const pending = pendingRef.current.get(data.id);
        if (!pending) return;
        window.clearTimeout(pending.timeout);
        pendingRef.current.delete(data.id);
        if (data.ok) pending.resolve(data.result);
        else pending.reject(new Error(data.error || "Reactio Drawで処理に失敗しました。"));
      }
    };

    const failPending = (message: string) => {
      for (const pending of pendingRef.current.values()) {
        window.clearTimeout(pending.timeout);
        pending.reject(new Error(message));
      }
      pendingRef.current.clear();
    };

    const handleFrameError = () => {
      if (disposed) return;
      setStatus("エディタを読み込めませんでした。");
      onErrorRef.current?.("Reactio Drawのページを読み込めませんでした。通信状態を確認してください。");
      failPending("Reactio Drawを読み込めませんでした。");
    };

    readyTimeout = window.setTimeout(() => {
      if (readyRef.current || disposed) return;
      setStatus("読み込みに時間がかかっています。");
      onErrorRef.current?.("Reactio Drawの初期化を確認できませんでした。ページを再読み込みしてください。");
    }, 60000);

    window.addEventListener("message", handleMessage);
    frame.addEventListener("error", handleFrameError);

    return () => {
      disposed = true;
      readyRef.current = false;
      window.clearTimeout(readyTimeout);
      window.removeEventListener("message", handleMessage);
      frame.removeEventListener("error", handleFrameError);
      failPending("エディタが閉じられました。");
    };
  }, []);

  return (
    <div className="structure-editor-shell reactio-editor-shell">
      <iframe
        ref={iframeRef}
        src={makeFrameUrl()}
        title="Reactio Draw 化学構造式エディタ"
        loading="eager"
        allow="clipboard-read; clipboard-write"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      {!ready && (
        <div className="reactio-editor-status" role="status">
          <span className="loading-spinner" />
          <b>{status}</b>
          <small>公式Web版を読み込んでいます。初回は少し時間がかかる場合があります。</small>
        </div>
      )}
    </div>
  );
}

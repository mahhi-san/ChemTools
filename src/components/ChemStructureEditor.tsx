import { useEffect, useId, useRef } from "react";
import { Molecule } from "openchemlib";
import { calculateMolarMass } from "../chemistry/formula";

interface JsmeApplet {
  smiles(): string;
  molFile(isV3000?: boolean): string;
  readGenericMolecularInput(structure: string): void;
  setUserInterfaceBackgroundColor?(color: string): void;
}

interface JsmeNamespace {
  JSME: new (
    elementId: string,
    width: string,
    height: string,
    parameters?: Record<string, string>
  ) => JsmeApplet;
}

declare global {
  interface Window {
    JSApplet?: JsmeNamespace;
    jsmeOnLoad?: () => void;
  }
}

export interface StructureEditorApi {
  getSmiles(isExtended?: boolean): Promise<string>;
  calculate(): Promise<Record<string, string | number | boolean>>;
  setMolecule(structure: string): Promise<void>;
  getMolfile?(format?: "v2000" | "v3000"): Promise<string>;
}

interface Props {
  onReady: (editor: StructureEditorApi) => void;
  onError?: (message: string) => void;
}

let jsmeLoadPromise: Promise<void> | null = null;

function loadJsme(): Promise<void> {
  if (window.JSApplet?.JSME) return Promise.resolve();
  if (jsmeLoadPromise) return jsmeLoadPromise;

  jsmeLoadPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.async = true;
    script.src = `${import.meta.env.BASE_URL}jsme/jsme.nocache.js`;

    const cleanup = () => {
      window.clearTimeout(timeoutId);
      if (window.jsmeOnLoad === handleReady) {
        window.jsmeOnLoad = undefined;
      }
    };

    const fail = (message: string) => {
      cleanup();
      script.remove();
      reject(new Error(message));
    };

    const handleReady = () => {
      cleanup();
      if (window.JSApplet?.JSME) {
        resolve();
      } else {
        fail("JSMEの初期化が完了しませんでした。ページを再読み込みしてください。");
      }
    };

    const timeoutId = window.setTimeout(() => {
      fail("JSMEの読み込みがタイムアウトしました。通信状態を確認して再試行してください。");
    }, 25000);

    window.jsmeOnLoad = handleReady;
    script.onerror = () => {
      fail("JSMEのファイルを読み込めませんでした。ページを再読み込みしてください。");
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    jsmeLoadPromise = null;
    throw error;
  });

  return jsmeLoadPromise;
}

export default function ChemStructureEditor({ onReady, onError }: Props) {
  const reactId = useId();
  const containerId = `chemtools-jsme-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const containerRef = useRef<HTMLDivElement>(null);
  const onReadyRef = useRef(onReady);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    onReadyRef.current = onReady;
  }, [onReady]);

  useEffect(() => {
    onErrorRef.current = onError;
  }, [onError]);

  useEffect(() => {
    let cancelled = false;

    void loadJsme().then(() => {
      if (cancelled || !containerRef.current || !window.JSApplet?.JSME) return;

      const applet = new window.JSApplet.JSME(
        containerId,
        "100%",
        "100%",
        {
          guicolor: "#E2ECF9",
          depictbg: "#FFFFFF"
        }
      );
      applet.setUserInterfaceBackgroundColor?.("#E2ECF9");

      const api: StructureEditorApi = {
        async getSmiles() {
          return applet.smiles().trim();
        },
        async calculate() {
          const smiles = applet.smiles().trim();
          if (!smiles) throw new Error("構造式が空です。");

          const molecule = Molecule.fromSmiles(smiles);
          const molecularFormula = molecule.getMolecularFormula();
          const formula = molecularFormula.formula;
          const molarMass = calculateMolarMass(formula).molarMass;

          return {
            gross: formula,
            "molecular-weight": molarMass,
            "monoisotopic-mass": molecularFormula.absoluteWeight
          };
        },
        async setMolecule(structure: string) {
          applet.readGenericMolecularInput(structure);
        },
        async getMolfile(format = "v2000") {
          return applet.molFile(format === "v3000");
        }
      };

      onReadyRef.current(api);
    }).catch((error: unknown) => {
      if (!cancelled) {
        onErrorRef.current?.(error instanceof Error ? error.message : "JSMEを読み込めませんでした。");
      }
    });

    return () => {
      cancelled = true;
      containerRef.current?.replaceChildren();
    };
  }, [containerId]);

  return (
    <div className="structure-editor-shell">
      <div id={containerId} ref={containerRef} className="jsme-host" />
    </div>
  );
}

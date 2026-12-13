import { lazy, Suspense, useCallback, useState } from "react";
import type { StructureEditorApi } from "./ChemStructureEditor";

const ChemStructureEditor = lazy(() => import("./ChemStructureEditor"));

export interface DrawnMolecule {
  formula: string;
  smiles: string;
  molecularWeight: number | null;
}

interface Props {
  title?: string;
  onApply: (molecule: DrawnMolecule) => void;
  initialSmiles?: string;
}

export default function MoleculeStructureInput({ title = "構造式を描く", onApply, initialSmiles }: Props) {
  const [editor, setEditor] = useState<StructureEditorApi | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const onReady = useCallback((instance: StructureEditorApi) => {
    setEditor(instance);
    if (initialSmiles) {
      void instance.setMolecule(initialSmiles).then(() => setEditorReady(true)).catch((cause: unknown) => {
        setError(cause instanceof Error ? cause.message : "構造式を読み込めませんでした。");
        setEditorReady(true);
      });
    } else {
      setEditorReady(true);
    }
  }, [initialSmiles]);
  const handleEditorError = useCallback((message: string) => {
    setError(message);
    setEditorReady(true);
  }, []);

  const apply = useCallback(async () => {
    if (!editor) return;
    setLoading(true);
    setError("");
    try {
      const properties = await editor.calculate();
      const formula = properties.gross;
      if (typeof formula !== "string" || !formula.trim()) {
        throw new Error("構造式から分子式を取得できませんでした。構造を確認してください。");
      }
      const smiles = (await editor.getSmiles()).trim();
      if (!smiles) throw new Error("構造式が空です。");
      const weightValue = properties["molecular-weight"];
      const molecularWeight = typeof weightValue === "number"
        ? weightValue
        : typeof weightValue === "string" ? Number(weightValue) : null;
      onApply({
        formula: formula.trim(),
        smiles,
        molecularWeight: molecularWeight !== null && Number.isFinite(molecularWeight) ? molecularWeight : null
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "構造式を処理できませんでした。");
    } finally {
      setLoading(false);
    }
  }, [editor, onApply]);

  return (
    <div className="molecule-input">
      <div className="molecule-input-heading">
        <b>{title}</b>
        <button className="primary-button" type="button" onClick={apply} disabled={!editor || loading}>
          {loading ? "変換中..." : "分子式を反映"}
        </button>
      </div>
      <Suspense fallback={<div className="molecule-editor-loading"><span className="loading-spinner" />JSMEを読み込んでいます...</div>}>
        <div className="molecule-editor-stage" aria-busy={!editorReady}>
          <ChemStructureEditor onReady={onReady} onError={handleEditorError} />
          {!editorReady && <div className="molecule-editor-progress" role="status">
            <span className="loading-spinner" />
            <b>JSMEを準備しています...</b>
            <small>初回はエディタ本体の読み込みに少し時間がかかります。</small>
          </div>}
        </div>
      </Suspense>
      {error && <p className="editor-error">{error}</p>}
      <p className="editor-status">作図した構造を分子式・SMILESへ変換します。中性分子を前提とした計算です。</p>
    </div>
  );
}

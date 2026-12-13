import { lazy, Suspense, useCallback, useState } from "react";
import type { StructureEditorApi } from "./ChemStructureEditor";

const ChemStructureEditor = lazy(() => import("./ChemStructureEditor"));

export interface DrawnMolecule {
  formula: string;
  smiles: string;
  molecularWeight: number | null;
  properties: Record<string, string | number | boolean>;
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
        molecularWeight: molecularWeight !== null && Number.isFinite(molecularWeight) ? molecularWeight : null,
        properties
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
        <button className="primary-button" type="button" onClick={apply} disabled={!editor || loading || !editorReady}>
          {loading ? "物質データを取得中..." : "分子式・物質データを反映"}
        </button>
      </div>
      <Suspense fallback={<div className="molecule-editor-loading"><span className="loading-spinner" />Reactio Drawを読み込んでいます...</div>}>
        <div className="molecule-editor-stage" aria-busy={!editorReady}>
          <ChemStructureEditor onReady={onReady} onError={handleEditorError} />
          {!editorReady && <div className="molecule-editor-progress" role="status">
            <span className="loading-spinner" />
            <b>Reactio Drawを準備しています...</b>
            <small>公式Web版エディタを読み込んでいます。</small>
          </div>}
        </div>
      </Suspense>
      {error && <p className="editor-error">{error}</p>}
      <p className="editor-status">描画した構造から分子式、分子量、精密質量、元素分析、物性値を取得します。外部エディタの解析値は計算方法・定義を確認して使用してください。</p>
      <p className="editor-status">構造式エディタ：<a href="https://github.com/Paivel/reactio-draw" target="_blank" rel="noreferrer">Reactio Draw（MPL-2.0）</a></p>
    </div>
  );
}

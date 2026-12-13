import { lazy, Suspense, useCallback, useState } from "react";
import type { StructureEditorApi } from "../components/ChemStructureEditor";
import { searchPubChemBySmiles, type PubChemCompound } from "../chemistry/pubchem";
import { saveCompounds } from "../chemistry/localDatabase";

const ChemStructureEditor = lazy(() => import("../components/ChemStructureEditor"));

const examples = [
  { label: "ベンゼン", smiles: "C1=CC=CC=C1" },
  { label: "アニリン", smiles: "C1=CC=C(C=C1)N" },
  { label: "アセトアミノフェン", smiles: "CC(=O)NC1=CC=C(O)C=C1" },
  { label: "アスピリン", smiles: "CC(=O)OC1=CC=CC=C1C(=O)O" }
];

function displayValue(value: string | number | undefined, unit = ""): string {
  if (value === undefined || value === null || value === "") return "—";
  return String(value) + unit;
}

export default function StructureLookupPage() {
  const [editor, setEditor] = useState<StructureEditorApi | null>(null);
  const [smiles, setSmiles] = useState("");
  const [localProperties, setLocalProperties] = useState<Record<string, string | number | boolean> | null>(null);
  const [compound, setCompound] = useState<PubChemCompound | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [editorReady, setEditorReady] = useState(false);
  const [savedMessage, setSavedMessage] = useState("");

  const onEditorReady = useCallback((instance: StructureEditorApi) => {
    setEditor(instance);
    setEditorReady(true);
  }, []);

  const searchStructure = useCallback(async () => {
    if (!editor) {
      setError("構造式エディタの初期化が完了していません。");
      return;
    }

    setLoading(true);
    setError("");
    setCompound(null);
    setLocalProperties(null);

    try {
      const exportedSmiles = (await editor.getSmiles()).trim();
      if (!exportedSmiles) {
        throw new Error("構造式が空です。エディタ上に分子を描いてください。");
      }

      setSmiles(exportedSmiles);

      try {
        const properties = await editor.calculate();
        setLocalProperties(properties);
      } catch {
        setLocalProperties(null);
      }

      const result = await searchPubChemBySmiles(exportedSmiles);
      setCompound(result);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "構造検索に失敗しました。");
    } finally {
      setLoading(false);
    }
  }, [editor]);

  const loadExample = useCallback(async (exampleSmiles: string) => {
    if (!editor) return;

    setError("");
    setCompound(null);
    setSmiles("");
    setLocalProperties(null);

    try {
      await editor.setMolecule(exampleSmiles);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "入力例を読み込めませんでした。");
    }
  }, [editor]);

  const registerCompound = useCallback(async () => {
    if (!compound) return;
    try {
      await saveCompounds([compound], "PubChem structure search");
      setSavedMessage("ローカルDBへ登録しました。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ローカルDBへの登録に失敗しました。");
    }
  }, [compound]);

  const properties = compound
    ? [
        { label: "分子式", value: displayValue(compound.MolecularFormula) },
        { label: "分子量", value: displayValue(compound.MolecularWeight, " g/mol") },
        { label: "厳密質量", value: displayValue(compound.ExactMass, " Da") },
        { label: "モノアイソトピック質量", value: displayValue(compound.MonoisotopicMass, " Da") },
        { label: "XLogP", value: displayValue(compound.XLogP) },
        { label: "TPSA", value: displayValue(compound.TPSA, " Å²") },
        { label: "水素結合供与体", value: displayValue(compound.HBondDonorCount) },
        { label: "水素結合受容体", value: displayValue(compound.HBondAcceptorCount) },
        { label: "回転可能結合", value: displayValue(compound.RotatableBondCount) },
        { label: "構造複雑度", value: displayValue(compound.Complexity) },
        { label: "形式電荷", value: displayValue(compound.Charge) }
      ]
    : [];

  return (
    <>
      <div className="page-heading">
        <label>LIBRARY / STRUCTURE SEARCH</label>
        <h1>構造式エディタ・物質検索</h1>
        <p>Reactio Drawで2D構造式を描き、分子データの確認とPubChem検索を行います。</p>
      </div>

      <div className="structure-page">
        <section className="panel structure-editor-panel">
          <div className="structure-toolbar">
            <div>
              <label>2D MOLECULE EDITOR</label>
              <h2>構造式を描く</h2>
              <p className="editor-status">
                原子・結合・環・テンプレート・立体化学などのツールを使って構造を描画してください。
                構造作図・変換と基本的な化学データの取得はブラウザ内で実行します。
              </p>
            </div>
            <button className="primary-button" onClick={searchStructure} disabled={!editorReady || loading}>
              {loading ? "検索中..." : "構造式からPubChemを検索"}
            </button>
          </div>

          <Suspense fallback={<div className="structure-editor-shell"><p className="editor-status">Reactio Drawを読み込んでいます...</p></div>}>
            <ChemStructureEditor onReady={onEditorReady} onError={setError} />
          </Suspense>

          <p className="editor-status">エディタ提供：<a href="https://github.com/Paivel/reactio-draw" target="_blank" rel="noreferrer">Reactio Draw（MPL-2.0）</a></p>
          <div className="structure-examples">
            <span className="editor-status">入力例：</span>
            {examples.map((example) => (
              <button
                key={example.label}
                onClick={() => loadExample(example.smiles)}
                disabled={!editorReady || loading}
              >
                {example.label}
              </button>
            ))}
          </div>
        </section>

        {error && <div className="editor-error">{error}</div>}

        {smiles !== "" && (
          <section className="panel">
            <label>EXPORTED STRUCTURE</label>
            <h2>SMILES</h2>
            <div className="structure-code">{smiles}</div>
            {localProperties && (
              <div className="property-grid">
                <div className="property-cell">
                  <small>エディタ内計算・分子式</small>
                  <b>{localProperties.gross ?? "—"}</b>
                </div>
                <div className="property-cell">
                  <small>エディタ内計算・分子量</small>
                  <b>{localProperties["molecular-weight"] ? localProperties["molecular-weight"] + " g/mol" : "—"}</b>
                </div>
                <div className="property-cell">
                  <small>モノアイソトピック質量</small>
                  <b>{localProperties["monoisotopic-mass"] ?? "—"}</b>
                </div>
              </div>
            )}
          </section>
        )}

        {compound && (
          <section className="panel">
            <div className="structure-result">
              <img
                src={"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/" + compound.CID + "/PNG?record_type=2d"}
                alt={"PubChem CID " + compound.CID + " の2D構造図"}
                loading="lazy"
              />
              <div>
                <label>PUBCHEM COMPOUND</label>
                <h2>{compound.IUPACName ?? compound.MolecularFormula ?? ("CID " + compound.CID)}</h2>
                <p className="editor-status">PubChem CID: {compound.CID}</p>
                <button className="primary-button" onClick={registerCompound}>ChemToolsのDBへ登録</button>
                {savedMessage && <p className="editor-status">{savedMessage}</p>}
                <a
                  href={"https://pubchem.ncbi.nlm.nih.gov/compound/" + compound.CID}
                  target="_blank"
                  rel="noreferrer"
                >
                  PubChemの化合物ページを開く ↗
                </a>
                <div className="synonym-list">
                  {compound.Synonyms.slice(0, 8).map((synonym) => (
                    <span key={synonym}>{synonym}</span>
                  ))}
                </div>
              </div>
            </div>

            <h3>化合物の基本情報・物性</h3>
            <div className="property-grid">
              {properties.map((property) => (
                <div className="property-cell" key={property.label}>
                  <small>{property.label}</small>
                  <b>{property.value}</b>
                </div>
              ))}
            </div>

            <h3>構造識別子</h3>
            <div className="property-cell">
              <small>InChIKey</small>
              <b>{compound.InChIKey ?? "—"}</b>
            </div>
            <div className="property-cell">
              <small>Canonical SMILES</small>
              <b>{compound.CanonicalSMILES ?? "—"}</b>
            </div>
            <div className="property-cell">
              <small>Isomeric SMILES</small>
              <b>{compound.IsomericSMILES ?? "—"}</b>
            </div>

            <div className="structure-examples">
              <a
                className="secondary-button"
                href={"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/" + compound.CID + "/SDF?record_type=2d"}
                target="_blank"
                rel="noreferrer"
              >
                SDFを取得 ↗
              </a>
              <a
                className="secondary-button"
                href={"https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/cid/" + compound.CID + "/PNG?record_type=2d"}
                target="_blank"
                rel="noreferrer"
              >
                構造画像を開く ↗
              </a>
            </div>

            <p className="note">
              データ出典：PubChem PUG REST。表示される物性値はPubChemに収録された計算値・登録値です。
              異性体、互変異性体、塩、立体化学の違いによって一致するCIDや値が異なる場合があります。
              反応条件・安全性・純度・入手性を示すものではありません。
            </p>
          </section>
        )}
      </div>
    </>
  );
}

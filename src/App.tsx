import { lazy, Suspense, useMemo, useState } from "react";
import { calculateMolarMass } from "./chemistry/formula";
import { balanceReaction, calculateReactionYield } from "./chemistry/reaction";
import { CONVERSION_CATEGORIES, CONVERSION_UNITS, convertUnits, type UnitCategory } from "./chemistry/units";
import { calculateDilution, calculateSolutionMix, type ConcentrationUnit, type VolumeUnit } from "./chemistry/solution";

const StructureLookupPage = lazy(() => import("./pages/StructureLookupPage"));
const MoleculeStructureInput = lazy(() => import("./components/MoleculeStructureInput"));
const CompoundDatabasePage = lazy(() => import("./pages/CompoundDatabasePage"));

function preloadChemStructureEditor(): void {
  void import("./components/ChemStructureEditor");
}

type Page = "home" | "molar" | "units" | "solution" | "reaction" | "structure" | "physical" | "database" | "notebook";

const nav: Array<{ id: Page; label: string; section: string; icon: string }> = [
  { id: "home", label: "ダッシュボード", section: "WORKSPACE", icon: "⌂" },
  { id: "molar", label: "分子量・物質量", section: "CALCULATORS", icon: "∑" },
  { id: "units", label: "単位換算", section: "CALCULATORS", icon: "⇄" },
  { id: "solution", label: "試薬・溶液調製", section: "CALCULATORS", icon: "⚗" },
  { id: "reaction", label: "反応仕込み", section: "CALCULATORS", icon: "⇌" },
  { id: "structure", label: "構造式・物質検索", section: "LIBRARY", icon: "⌬" },
  { id: "physical", label: "物理化学", section: "CALCULATORS", icon: "◇" },
  { id: "database", label: "物質データベース", section: "LIBRARY", icon: "▦" },
  { id: "notebook", label: "実験ノート", section: "LIBRARY", icon: "▤" }
];

function fmt(value: number, digits = 5): string {
  return new Intl.NumberFormat("ja-JP", { maximumFractionDigits: digits }).format(value);
}

function useFormula(formula: string) {
  return useMemo(() => {
    try {
      return { value: calculateMolarMass(formula), error: "" };
    } catch (error) {
      return { value: null, error: error instanceof Error ? error.message : "計算できませんでした。" };
    }
  }, [formula]);
}

export default function App() {
  const [page, setPage] = useState<Page>("home");
  const [search, setSearch] = useState("");
  const title = nav.find((item) => item.id === page)?.label ?? "ChemTools";
  const groups = ["WORKSPACE", "CALCULATORS", "LIBRARY"];

  return <div className="layout">
    <aside className="sidebar">
      <button className="brand" onClick={() => setPage("home")}>
        <span className="brand-icon">C<span>·</span></span>
        <span><b>ChemTools</b><small>CHEMISTRY WORKSPACE</small></span>
      </button>
      <div className="side-search"><span>⌕</span><input placeholder="機能を検索..." value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      <nav>
        {groups.map((group) => {
          const items = nav.filter((item) => item.section === group && item.label.toLowerCase().includes(search.toLowerCase()));
          return items.length ? <div className="nav-group" key={group}>
            <p>{group}</p>
            {items.map((item) => <button key={item.id} className={page === item.id ? "nav-link selected" : "nav-link"} onPointerEnter={() => { if (item.id === "molar" || item.id === "reaction" || item.id === "structure") preloadChemStructureEditor(); }} onFocus={() => { if (item.id === "molar" || item.id === "reaction" || item.id === "structure") preloadChemStructureEditor(); }} onClick={() => { if (item.id === "molar" || item.id === "reaction" || item.id === "structure") preloadChemStructureEditor(); setPage(item.id); }}>
              <span>{item.icon}</span>{item.label}
            </button>)}
          </div> : null;
        })}
        {!nav.some((item) => item.label.toLowerCase().includes(search.toLowerCase())) && <small className="muted">一致する機能がありません。</small>}
      </nav>
      <div className="side-bottom">
        <div className="local-status"><i /> <span><b>ローカル計算</b><small>処理はブラウザ内で実行</small></span></div>
        <a href="https://github.com/mahhi-san/ChemTools" target="_blank" rel="noreferrer">↗ GitHub リポジトリ</a>
        <small className="version">PREVIEW · v0.1.0</small>
      </div>
    </aside>

    <main className="main">
      <header className="topbar"><div>Workspace <span>/</span> <b>{title}</b></div><small><i /> DEVELOPMENT PREVIEW</small></header>
      <div className="content">
        {page === "home" && <Dashboard open={setPage} />}
        {page === "molar" && <MolarPage />}
        {page === "units" && <UnitsPage />}
        {page === "solution" && <SolutionPage />}
        {page === "reaction" && <ReactionPage />}
        {page === "structure" && <Suspense fallback={<div className="panel">構造式エディタを読み込んでいます...</div>}><StructureLookupPage /></Suspense>}
        {page === "physical" && <PlannedPage title="物理化学" items={["酸塩基平衡・pH","化学平衡・溶解平衡","熱力学","反応速度論・気体"]} />}
        {page === "database" && <Suspense fallback={<div className="panel">ローカル化合物データベースを読み込んでいます...</div>}><CompoundDatabasePage /></Suspense>}
        {page === "notebook" && <PlannedPage title="実験ノート" items={["反応仕込み記録","実験条件・観察事項","実収量・収率","履歴とデータ出力"]} />}
        <footer className="footer"><span>ChemTools · Research Chemistry Workspace</span><span>計算結果は入力値と前提条件に依存します。実験前に一次資料と照合してください。</span></footer>
      </div>
    </main>
  </div>;
}

function Dashboard({ open }: { open: (page: Page) => void }) {
  return <>
    <section className="hero">
      <div><label>RESEARCH & EXPERIMENTAL CHEMISTRY</label><h1>化学計算を、<em>ひとつの場所に。</em></h1><p>研究・実験に必要な計算とデータを整理して使えるワークスペース。</p></div>
      <div className="molecule-art"><span>O</span><b>C</b><span>N</span><i>H</i></div>
    </section>
    <div className="stats">
      <Stat label="利用可能な計算ツール" value="04" note="実装済みモジュール" />
      <Stat label="元素データ" value="118" note="全元素を収録" />
      <Stat label="実行環境" value="LOCAL" note="ブラウザ内で計算" />
    </div>
    <section className="section">
      <div className="section-title"><div><label>QUICK ACCESS</label><h2>計算ツール</h2></div></div>
      <div className="tool-grid">
        <ToolCard icon="M" title="分子量・物質量" detail="化学式からモル質量と組成を計算" onClick={() => open("molar")} />
        <ToolCard icon="⇄" title="単位換算" detail="質量・物質量・体積・圧力・温度など" onClick={() => open("units")} />
        <ToolCard icon="C" title="試薬・溶液調製" detail="試薬の秤量、溶液の希釈・混合" onClick={() => open("solution")} />
        <ToolCard icon="⇌" title="反応仕込み" detail="反応式、限界試薬、理論収量・実収率" onClick={() => open("reaction")} />
        <ToolCard icon="⌬" title="構造式・物質検索" detail="2D構造式を描いてPubChemから情報検索" onClick={() => open("structure")} />
        <ToolCard icon="◇" title="物理化学" detail="平衡、熱力学、反応速度論" onClick={() => open("physical")} muted />
      </div>
    </section>
    <section className="lower-grid">
      <div className="panel">
        <label>QUICK START</label><h2>入力は空欄から</h2>
        <p>各計算ページでは、化学式や条件を入力すると結果が表示されます。入力例は必要なときだけ選択できます。</p>
        <button className="text-button" onClick={() => open("molar")}>分子量・物質量計算を開く →</button>
      </div>
      <div className="panel">
        <label>ROADMAP</label><h2>開発状況</h2>
        <ul className="roadmap">
          <li className="done">化学式・分子量計算 <small>実装</small></li>
          <li className="done">溶液・試薬調製（基本） <small>実装</small></li>
          <li className="current">反応式係数合わせ・理論収量 <small>実装</small></li>
          <li>物理化学・実験ノート <small>予定</small></li>
        </ul>
        <p className="note">分析化学・電気化学は初期開発の対象外です。</p>
      </div>
    </section>
  </>;
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return <div className="stat"><small>{label}</small><strong>{value}</strong><span>{note}</span></div>;
}

function ToolCard({ icon, title, detail, onClick, muted = false }: { icon: string; title: string; detail: string; onClick: () => void; muted?: boolean }) {
  return <button className="tool-card" onClick={onClick}><span className="tool-icon">{icon}</span><span><b>{title}</b><small>{detail}</small></span><i>{muted ? "予定" : "↗"}</i></button>;
}

function PageHeader({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="page-heading"><label>{eyebrow}</label><h1>{title}</h1><p>{description}</p></div>;
}

function formatStructurePropertyLabel(key: string): string {
  const label = key.replace(/^data:/, "").replace(/ · /g, " / ");
  const labels: Record<string, string> = {
    "exact-mass": "精密質量",
    "monoisotopic-mass": "モノアイソトピック質量",
    "charge": "形式電荷",
    "[M+H]+": "[M+H]⁺",
    "data:elemental analysis": "元素分析（計算値）",
    "data:isotope pattern": "同位体パターン",
    "data:cLogP": "cLogP",
    "data:TPSA": "TPSA",
    "data:H-bond donors": "水素結合供与体",
    "data:H-bond acceptors": "水素結合受容体",
    "data:rotatable bonds": "回転可能結合",
    "data:rule of five": "LipinskiのRule of Five",
    "data:stereocentres": "立体中心",
    "data:stereo double bonds": "立体化学（二重結合）"
  };
  return labels[key] ?? label.replace(/([a-z])([A-Z])/g, "$1 $2");
}

function MolarPage() {
  const [formula, setFormula] = useState("");
  const [mass, setMass] = useState("");
  const [inputMode, setInputMode] = useState<"formula" | "structure">("formula");
  const [structureSmiles, setStructureSmiles] = useState("");
  const [structureWeight, setStructureWeight] = useState<number | null>(null);
  const [structureProperties, setStructureProperties] = useState<Record<string, string | number | boolean> | null>(null);
  const calculation = useFormula(formula);
  const result = calculation.value;
  const displayMolarMass = inputMode === "structure" && structureWeight !== null ? structureWeight : result?.molarMass ?? null;
  const massValue = Number(mass);
  const validMass = mass.trim() !== "" && Number.isFinite(massValue) && massValue >= 0;
  const amount = displayMolarMass !== null && validMass && displayMolarMass > 0
    ? massValue / displayMolarMass
    : null;

  function applyStructure(molecule: {
    formula: string;
    smiles: string;
    molecularWeight: number | null;
    properties: Record<string, string | number | boolean>;
  }) {
    setFormula(molecule.formula);
    setStructureSmiles(molecule.smiles);
    setStructureWeight(molecule.molecularWeight);
    setStructureProperties(molecule.properties);
  }

  function clearStructureData() {
    setStructureSmiles("");
    setStructureWeight(null);
    setStructureProperties(null);
  }

  const extraProperties = structureProperties
    ? Object.entries(structureProperties).filter(([key]) =>
        key === "exact-mass" || key === "monoisotopic-mass" ||
        key === "charge" || key === "[M+H]+" || key.startsWith("data:")
      )
    : [];

  return <>
    <PageHeader eyebrow="CALCULATORS / BASIC CHEMISTRY" title="分子量・物質量計算" description="化学式または2D構造式から分子量を求め、物質データ・元素組成・質量から物質量を計算します。" />
    <div className="calculator-grid">
      <section className="panel calculator">
        <label>MOLECULAR FORMULA / STRUCTURE</label><h2>化学式・構造式</h2>
        <div className="mode-switch">
          <button className={inputMode === "formula" ? "active" : ""} onClick={() => setInputMode("formula")}>化学式で入力</button>
          <button className={inputMode === "structure" ? "active" : ""} onPointerEnter={preloadChemStructureEditor} onFocus={preloadChemStructureEditor} onClick={() => { preloadChemStructureEditor(); setInputMode("structure"); }}>構造式で入力</button>
        </div>
        {inputMode === "formula" ? (
          <input className="large-input formula" value={formula} onChange={(event) => {
            setFormula(event.target.value);
            clearStructureData();
          }} placeholder="例: CuSO4·5H2O" spellCheck={false} />
        ) : (
          <Suspense fallback={<div className="molecule-editor-loading">Reactio Drawを読み込んでいます...</div>}>
            <MoleculeStructureInput onApply={applyStructure} initialSmiles={structureSmiles || undefined} />
          </Suspense>
        )}
        {calculation.error && formula.trim() !== "" && <p className="error">{calculation.error}</p>}
        {!result && formula.trim() === "" && <p className="muted">化学式を入力するか、構造式を描いて「分子式・物質データを反映」を押してください。</p>}
        {result && displayMolarMass !== null && <>
          <div className="answer">
            <small>MOLAR MASS / モル質量</small>
            <strong>{fmt(displayMolarMass, 6)} <span>g/mol</span></strong>
            <p>分子式：{result.formula} · 総原子数：{result.totalAtoms}</p>
            {structureWeight !== null && <p>構造式エンジンによる計算値を使用しています。</p>}
          </div>
          {structureSmiles && <div className="structure-source">
            <small>構造式から取得したSMILES</small>
            <code>{structureSmiles}</code>
          </div>}

          {extraProperties.length > 0 && (
            <>
              <h3>構造式から取得した物質データ</h3>
              <div className="property-grid molar-structure-data">
                {extraProperties.map(([key, value]) => (
                  <div className="property-cell" key={key}>
                    <small>{formatStructurePropertyLabel(key)}</small>
                    <b>{String(value)}</b>
                  </div>
                ))}
              </div>
              <p className="note">
                データ出典：Reactio Drawの構造解析。精密質量、元素分析、同位体パターン、cLogP、TPSAなどは
                構造モデルに基づく計算値です。実測値・純度・安全性を示すものではありません。
              </p>
            </>
          )}

          <h3>元素組成</h3>
          <div className="table">
            <div className="table-row table-head"><span>元素</span><span>原子数</span><span>質量寄与</span><span>質量比</span></div>
            {result.elements.map((element) => <div className="table-row" key={element.symbol}><b>{element.symbol} <small>{element.nameJa}</small></b><span>{element.count}</span><span>{fmt(element.massContribution, 4)}</span><span>{fmt(element.massPercent, 2)}%</span></div>)}
          </div>
          <div className="subcalc"><label>試料質量から物質量を計算</label><div className="input-with-unit"><input type="number" min="0" step="any" value={mass} onChange={(event) => setMass(event.target.value)} placeholder="試料質量" /><span>g</span></div>
            {validMass && amount !== null ? <div className="answer-inline"><div><small>物質量</small><b>{amount.toExponential(5)} mol</b></div><div><small>粒子数</small><b>{(amount * 6.02214076e23).toExponential(5)} 個</b></div></div> : <p className="muted">試料質量を入力すると物質量と粒子数を計算します。</p>}
          </div>
        </>}
      </section>
      <aside className="panel guide"><label>INPUT EXAMPLES</label><h2>入力例</h2>
        {["NaCl","Al2(SO4)3","K4[Fe(CN)6]","CuSO4·5H2O","(NH4)2SO4"].map((sample) => <button key={sample} onClick={() => {
          setFormula(sample);
          setInputMode("formula");
          clearStructureData();
        }}>{sample}<span>↗</span></button>)}
        <h3>対応する表記</h3><p>元素記号、原子数、丸括弧・角括弧、水和物の中点記号に対応します。構造式入力ではReactio Drawで分子式・分子量・物性データを取得します。</p>
        <div className="note">化学式入力ではChemToolsの元素データ、構造式入力ではReactio Drawの解析結果を使用します。イオン・同位体・塩などは表示された分子式と形式電荷を確認してください。</div>
      </aside>
    </div>
  </>;
}
function UnitsPage() {
  const [category, setCategory] = useState<UnitCategory>("mass");
  const [value, setValue] = useState("");
  const [fromSymbol, setFromSymbol] = useState("g");
  const [toSymbol, setToSymbol] = useState("mg");
  const units = CONVERSION_UNITS[category];
  const fromUnit = units.find((unit) => unit.symbol === fromSymbol) ?? units[0];
  const toUnit = units.find((unit) => unit.symbol === toSymbol) ?? units[1] ?? units[0];
  const convertedValue = useMemo(() => {
    if (value.trim() === "" || !Number.isFinite(Number(value))) return null;
    try {
      return convertUnits(Number(value), fromUnit.symbol, toUnit.symbol);
    } catch {
      return null;
    }
  }, [value, fromUnit.symbol, toUnit.symbol]);

  function selectCategory(nextCategory: UnitCategory) {
    const nextUnits = CONVERSION_UNITS[nextCategory];
    setCategory(nextCategory);
    setFromSymbol(nextUnits[0].symbol);
    setToSymbol(nextUnits[1]?.symbol ?? nextUnits[0].symbol);
  }

  return <>
    <PageHeader eyebrow="CALCULATORS / UNIT CONVERSION" title="単位換算" description="化学実験で使う質量、物質量、体積、圧力、温度などの単位を換算します。" />
    <div className="panel calculator">
      <label>UNIT CONVERTER</label><h2>単位の変換</h2>
      <div className="form-grid">
        <label>物理量
          <select className="large-input" value={category} onChange={(event) => selectCategory(event.target.value as UnitCategory)}>
            {CONVERSION_CATEGORIES.map((item) => <option value={item.value} key={item.value}>{item.label}</option>)}
          </select>
        </label>
        <label>変換元の単位
          <select className="large-input" value={fromUnit.symbol} onChange={(event) => setFromSymbol(event.target.value)}>
            {units.map((unit) => <option value={unit.symbol} key={unit.symbol}>{unit.symbol} — {unit.name}</option>)}
          </select>
        </label>
        <label>数値
          <input className="large-input" type="number" step="any" value={value} onChange={(event) => setValue(event.target.value)} placeholder="数値を入力" />
        </label>
        <label>変換先の単位
          <select className="large-input" value={toUnit.symbol} onChange={(event) => setToSymbol(event.target.value)}>
            {units.map((unit) => <option value={unit.symbol} key={unit.symbol}>{unit.symbol} — {unit.name}</option>)}
          </select>
        </label>
      </div>
      <button className="text-button unit-swap" onClick={() => {
        setFromSymbol(toUnit.symbol);
        setToSymbol(fromUnit.symbol);
      }}>⇄ 変換元と変換先を入れ替える</button>
      {value.trim() === "" ? <p className="muted">数値を入力すると換算結果を表示します。</p> :
        convertedValue !== null ? <div className="answer"><small>CONVERSION RESULT</small><strong>{fmt(convertedValue, 10)} <span>{toUnit.symbol}</span></strong><p>{fmt(Number(value), 10)} {fromUnit.symbol} = {fmt(convertedValue, 10)} {toUnit.symbol}</p></div> :
        <p className="error">数値または物理的に有効な範囲を確認してください。</p>}
      <p className="note">換算値は表示桁数の範囲で丸めて表示します。温度は摂氏とケルビンのオフセットを考慮します。エネルギーのcalは熱化学カロリー（1 cal = 4.184 J）として扱います。</p>
    </div>
  </>;
}

function SolutionPage() {
  const [mode, setMode] = useState<"prepare" | "dilute" | "mix">("prepare");

  const [formula, setFormula] = useState("");
  const [concentration, setConcentration] = useState("");
  const [volume, setVolume] = useState("");
  const [purity, setPurity] = useState("");
  const result = useFormula(formula);
  const c = Number(concentration);
  const v = Number(volume);
  const p = Number(purity);
  const valid = !!result.value && concentration.trim() !== "" && volume.trim() !== "" && purity.trim() !== "" &&
    Number.isFinite(c) && c > 0 && Number.isFinite(v) && v > 0 &&
    Number.isFinite(p) && p > 0 && p <= 100;
  const required = valid && result.value ? (c * v / 1000 * result.value.molarMass) / (p / 100) : null;

  const [concentrationUnit, setConcentrationUnit] = useState<ConcentrationUnit>("mol/L");
  const [volumeUnit, setVolumeUnit] = useState<VolumeUnit>("mL");

  const [stockConcentration, setStockConcentration] = useState("");
  const [targetConcentration, setTargetConcentration] = useState("");
  const [finalVolume, setFinalVolume] = useState("");

  const [firstConcentration, setFirstConcentration] = useState("");
  const [firstVolume, setFirstVolume] = useState("");
  const [secondConcentration, setSecondConcentration] = useState("");
  const [secondVolume, setSecondVolume] = useState("");

  let dilutionResult: ReturnType<typeof calculateDilution> | null = null;
  let dilutionError = "";
  if (stockConcentration.trim() && targetConcentration.trim() && finalVolume.trim()) {
    try {
      dilutionResult = calculateDilution({
        stockConcentration: Number(stockConcentration),
        targetConcentration: Number(targetConcentration),
        finalVolume: Number(finalVolume),
        concentrationUnit,
        volumeUnit
      });
    } catch (error) {
      dilutionError = error instanceof Error ? error.message : "希釈計算に失敗しました。";
    }
  }

  let mixResult: ReturnType<typeof calculateSolutionMix> | null = null;
  let mixError = "";
  if (firstConcentration.trim() && firstVolume.trim() && secondConcentration.trim() && secondVolume.trim()) {
    try {
      mixResult = calculateSolutionMix({
        firstConcentration: Number(firstConcentration),
        firstVolume: Number(firstVolume),
        secondConcentration: Number(secondConcentration),
        secondVolume: Number(secondVolume),
        concentrationUnit,
        volumeUnit
      });
    } catch (error) {
      mixError = error instanceof Error ? error.message : "混合計算に失敗しました。";
    }
  }

  return <>
    <PageHeader eyebrow="CALCULATORS / SOLUTION PREPARATION" title="試薬・溶液調製" description="試薬の秤量、溶液の希釈、異なる濃度の溶液の混合を計算します。" />
    <div className="panel calculator">
      <label>SOLUTION PREPARATION</label>
      <div className="mode-switch solution-modes" role="group" aria-label="溶液計算の種類">
        <button type="button" className={mode === "prepare" ? "active" : ""} aria-pressed={mode === "prepare"} onClick={() => setMode("prepare")}>秤量調製</button>
        <button type="button" className={mode === "dilute" ? "active" : ""} aria-pressed={mode === "dilute"} onClick={() => setMode("dilute")}>希釈計算</button>
        <button type="button" className={mode === "mix" ? "active" : ""} aria-pressed={mode === "mix"} onClick={() => setMode("mix")}>溶液混合</button>
      </div>

      {mode === "prepare" && <>
        <h2>溶液調製の必要秤量</h2>
        <div className="form-grid">
          <label>試薬の化学式<input className="large-input formula" value={formula} onChange={(event) => setFormula(event.target.value)} placeholder="例: NaCl" /></label>
          <label>目標濃度（mol/L）<input className="large-input" type="number" min="0" step="any" value={concentration} onChange={(event) => setConcentration(event.target.value)} placeholder="目標濃度を入力" /></label>
          <label>最終体積（mL）<input className="large-input" type="number" min="0" step="any" value={volume} onChange={(event) => setVolume(event.target.value)} placeholder="最終体積を入力" /></label>
          <label>試薬純度（%）<input className="large-input" type="number" min="0.001" max="100" step="any" value={purity} onChange={(event) => setPurity(event.target.value)} placeholder="例: 99.5" /></label>
        </div>
        {result.error && formula.trim() !== "" && <p className="error">{result.error}</p>}
        {valid && required !== null ? <div className="answer"><small>必要秤量</small><strong>{fmt(required, 5)} <span>g</span></strong><p>分子量 {fmt(result.value!.molarMass, 5)} g/mol · 純度補正済み</p></div> : <p className="muted">化学式、濃度、最終体積、純度を入力すると必要秤量を計算します。</p>}
        <p className="formula-note">計算式：秤量質量 = C × V × M / 純度（質量分率）</p>
        <p className="note">溶解や混合による体積変化、試薬の吸湿・分解、溶媒中の含量などは別途考慮してください。最終体積はメスフラスコ等で合わせる前提です。</p>
      </>}

      {mode === "dilute" && <>
        <h2>原液からの希釈</h2>
        <p className="muted">C₁V₁ = C₂V₂ を使い、指定濃度・最終体積にするための原液量と溶媒量の目安を計算します。</p>
        <div className="form-grid solution-unit-row">
          <label>濃度単位
            <select className="large-input" value={concentrationUnit} onChange={(event) => setConcentrationUnit(event.target.value as ConcentrationUnit)}>
              <option value="mol/L">mol/L</option>
              <option value="mmol/L">mmol/L</option>
              <option value="μmol/L">μmol/L</option>
            </select>
          </label>
          <label>体積単位
            <select className="large-input" value={volumeUnit} onChange={(event) => setVolumeUnit(event.target.value as VolumeUnit)}>
              <option value="L">L</option>
              <option value="mL">mL</option>
              <option value="μL">μL</option>
            </select>
          </label>
          <label>原液濃度（C₁）
            <input className="large-input" type="number" min="0" step="any" value={stockConcentration} onChange={(event) => setStockConcentration(event.target.value)} placeholder="原液濃度を入力" />
          </label>
          <label>目標濃度（C₂）
            <input className="large-input" type="number" min="0" step="any" value={targetConcentration} onChange={(event) => setTargetConcentration(event.target.value)} placeholder="濃度を入力" />
          </label>
          <label>調製後の最終体積（V₂）
            <input className="large-input" type="number" min="0" step="any" value={finalVolume} onChange={(event) => setFinalVolume(event.target.value)} placeholder="体積を入力" />
          </label>
        </div>
        {dilutionError && <p className="error">{dilutionError}</p>}
        {dilutionResult && <>
          <div className="solution-results">
            <div className="answer"><small>必要な原液量（V₁）</small><strong>{fmt(dilutionResult.requiredStockVolume, 6)} <span>{volumeUnit}</span></strong></div>
            <div className="answer"><small>加える溶媒量の目安</small><strong>{fmt(dilutionResult.diluentVolume, 6)} <span>{volumeUnit}</span></strong></div>
          </div>
          <div className="answer-inline solution-secondary-results">
            <div><small>調製後の物質量</small><b>{dilutionResult.amountOfSoluteMol.toExponential(5)} mol</b></div>
            <div><small>最終体積</small><b>{fmt(dilutionResult.finalVolume, 6)} {volumeUnit}</b></div>
          </div>
        </>}
        {!dilutionResult && !dilutionError && <p className="muted">原液濃度、目標濃度、最終体積を入力すると必要な原液量を計算します。</p>}
        <p className="formula-note">計算式：V₁ = C₂ × V₂ / C₁</p>
        <p className="note">溶媒量は「最終体積 − 原液量」の差分です。実際には原液と溶媒を混合後、メスフラスコ等で指定した最終体積まで合わせてください。体積収縮・膨張や温度による体積変化は計算に含みません。</p>
      </>}

      {mode === "mix" && <>
        <h2>2種類の溶液を混合</h2>
        <p className="muted">同じ溶質を含む2つの溶液を混合したときの濃度を計算します。</p>
        <div className="form-grid solution-unit-row">
          <label>濃度単位
            <select className="large-input" value={concentrationUnit} onChange={(event) => setConcentrationUnit(event.target.value as ConcentrationUnit)}>
              <option value="mol/L">mol/L</option>
              <option value="mmol/L">mmol/L</option>
              <option value="μmol/L">μmol/L</option>
            </select>
          </label>
          <label>体積単位
            <select className="large-input" value={volumeUnit} onChange={(event) => setVolumeUnit(event.target.value as VolumeUnit)}>
              <option value="L">L</option>
              <option value="mL">mL</option>
              <option value="μL">μL</option>
            </select>
          </label>
          <label>1液目の濃度
            <input className="large-input" type="number" min="0" step="any" value={firstConcentration} onChange={(event) => setFirstConcentration(event.target.value)} placeholder="例: 0.1" />
          </label>
          <label>1液目の体積
            <input className="large-input" type="number" min="0" step="any" value={firstVolume} onChange={(event) => setFirstVolume(event.target.value)} placeholder="例: 100" />
          </label>
          <label>2液目の濃度
            <input className="large-input" type="number" min="0" step="any" value={secondConcentration} onChange={(event) => setSecondConcentration(event.target.value)} placeholder="濃度を入力" />
          </label>
          <label>2液目の体積
            <input className="large-input" type="number" min="0" step="any" value={secondVolume} onChange={(event) => setSecondVolume(event.target.value)} placeholder="体積を入力" />
          </label>
        </div>
        {mixError && <p className="error">{mixError}</p>}
        {mixResult && <>
          <div className="answer"><small>混合後の濃度</small><strong>{fmt(mixResult.finalConcentration, 8)} <span>{concentrationUnit}</span></strong></div>
          <div className="answer-inline solution-secondary-results">
            <div><small>混合後の合計体積</small><b>{fmt(mixResult.totalVolume, 6)} {volumeUnit}</b></div>
            <div><small>溶質の合計物質量</small><b>{mixResult.totalAmountOfSoluteMol.toExponential(5)} mol</b></div>
          </div>
        </>}
        {!mixResult && !mixError && <p className="muted">2つの溶液の濃度と体積を入力すると混合後の濃度を計算します。</p>}
        <p className="formula-note">計算式：Cmix = (C₁V₁ + C₂V₂) / (V₁ + V₂)</p>
        <p className="note">同一の溶質を含み、混合中に反応・沈殿・揮発・吸着などによる物質量の変化がなく、体積が加算できることを仮定しています。溶媒や溶質が異なる場合には適用できません。</p>
      </>}
    </div>
  </>;
}
interface ReactionStructureTerm {
  id: string;
  formula: string;
  smiles: string;
}

function createStructureTerm(prefix: string): ReactionStructureTerm {
  return { id: prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7), formula: "", smiles: "" };
}

function ReactionPage() {
  const [inputMode, setInputMode] = useState<"formula" | "structure">("formula");
  const [equation, setEquation] = useState("");
  const [reactantAmounts, setReactantAmounts] = useState<string[]>([]);
  const [productIndex, setProductIndex] = useState("");
  const [actualProductMass, setActualProductMass] = useState("");
  const [structureReactants, setStructureReactants] = useState<ReactionStructureTerm[]>(() => [createStructureTerm("reactant")]);
  const [structureProducts, setStructureProducts] = useState<ReactionStructureTerm[]>(() => [createStructureTerm("product")]);
  const [activeStructureEditor, setActiveStructureEditor] = useState<string | null>(null);

  const reactionCalculation = useMemo(() => {
    if (equation.trim() === "") return { reaction: null, error: "" };
    try {
      return { reaction: balanceReaction(equation), error: "" };
    } catch (error) {
      return { reaction: null, error: error instanceof Error ? error.message : "反応式を処理できませんでした。" };
    }
  }, [equation]);
  const reaction = reactionCalculation.reaction;
  const selectedProductIndex = productIndex === "" ? -1 : Number(productIndex);
  const amountsReady = !!reaction && reactantAmounts.length === reaction.reactants.length &&
    reactantAmounts.every((value) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) > 0);
  const actualMassReady = actualProductMass.trim() === "" ||
    (Number.isFinite(Number(actualProductMass)) && Number(actualProductMass) >= 0);
  const yieldResult = useMemo(() => {
    if (!reaction || !amountsReady || selectedProductIndex < 0 || !actualMassReady) return null;
    try {
      return calculateReactionYield(
        reaction,
        reactantAmounts.map(Number),
        selectedProductIndex,
        actualProductMass.trim() === "" ? null : Number(actualProductMass)
      );
    } catch {
      return null;
    }
  }, [reaction, amountsReady, reactantAmounts, selectedProductIndex, actualMassReady, actualProductMass]);

  function changeEquation(value: string) {
    setEquation(value);
    setReactantAmounts([]);
    setProductIndex("");
    setActualProductMass("");
  }

  function applyStructure(side: "reactant" | "product", id: string, molecule: { formula: string; smiles: string }) {
    const update = (current: ReactionStructureTerm[]) => current.map((term) =>
      term.id === id ? { ...term, formula: molecule.formula, smiles: molecule.smiles } : term
    );
    if (side === "reactant") setStructureReactants(update);
    else setStructureProducts(update);
  }

  function balanceFromStructures() {
    if (structureReactants.some((term) => !term.formula) || structureProducts.some((term) => !term.formula)) {
      return;
    }
    const reactantSide = structureReactants.map((term) => term.formula).join(" + ");
    const productSide = structureProducts.map((term) => term.formula).join(" + ");
    changeEquation(reactantSide + " -> " + productSide);
  }

  return <>
    <PageHeader eyebrow="CALCULATORS / REACTION STOICHIOMETRY" title="反応式・仕込み・収率計算" description="化学式または構造式から反応式を作り、係数・限界試薬・理論収量・実収率を計算します。" />
    <div className="panel calculator">
      <label>REACTION INPUT</label><h2>反応物・生成物の入力</h2>
      <div className="mode-switch">
        <button className={inputMode === "formula" ? "active" : ""} onClick={() => setInputMode("formula")}>化学式で入力</button>
        <button className={inputMode === "structure" ? "active" : ""} onPointerEnter={preloadChemStructureEditor} onFocus={preloadChemStructureEditor} onClick={() => { preloadChemStructureEditor(); setInputMode("structure"); setActiveStructureEditor((current) => current ?? structureReactants[0]?.id ?? null); }}>構造式で入力</button>
      </div>

      {inputMode === "formula" ? (
        <>
          <input className="large-input formula" value={equation} onChange={(event) => changeEquation(event.target.value)} placeholder="例: H2 + O2 -> H2O" spellCheck={false} />
          {equation.trim() === "" && <p className="muted">反応物と生成物を「+」で区切り、「→」でつないで入力します。</p>}
        </>
      ) : (
        <div className="reaction-structure-grid">
          <section className="reaction-structure-side">
            <h3>反応物</h3>
            {structureReactants.map((term, index) => (
              <div className="reaction-structure-card" key={term.id}>
                <div className="reaction-structure-card-heading">
                  <b>反応物 {index + 1}{term.formula ? " · " + term.formula : ""}</b>
                  <button className="secondary-button" disabled={structureReactants.length <= 1} onClick={() => { if (activeStructureEditor === term.id) setActiveStructureEditor(null); setStructureReactants((items) => items.filter((item) => item.id !== term.id)); }}>削除</button>
                </div>
                {activeStructureEditor === term.id ? (
                  <Suspense fallback={<div className="molecule-editor-loading">構造式エディタを読み込んでいます...</div>}>
                    <MoleculeStructureInput title={"反応物 " + (index + 1)} initialSmiles={term.smiles || undefined} onApply={(molecule) => applyStructure("reactant", term.id, molecule)} />
                  </Suspense>
                ) : (
                  <div className="structure-editor-closed">
                    <p>{term.formula ? "分子式: " + term.formula : "構造式はまだ登録されていません。"}</p>
                    <button className="secondary-button" onPointerEnter={preloadChemStructureEditor} onClick={() => { preloadChemStructureEditor(); setActiveStructureEditor(term.id); }}>{term.smiles ? "この構造式を編集" : "構造式を描く"}</button>
                  </div>
                )}
              </div>
            ))}
            <button className="secondary-button" onClick={() => setStructureReactants((items) => [...items, createStructureTerm("reactant")])}>＋ 反応物を追加</button>
          </section>
          <section className="reaction-structure-side">
            <h3>生成物</h3>
            {structureProducts.map((term, index) => (
              <div className="reaction-structure-card" key={term.id}>
                <div className="reaction-structure-card-heading">
                  <b>生成物 {index + 1}{term.formula ? " · " + term.formula : ""}</b>
                  <button className="secondary-button" disabled={structureProducts.length <= 1} onClick={() => { if (activeStructureEditor === term.id) setActiveStructureEditor(null); setStructureProducts((items) => items.filter((item) => item.id !== term.id)); }}>削除</button>
                </div>
                {activeStructureEditor === term.id ? (
                  <Suspense fallback={<div className="molecule-editor-loading">構造式エディタを読み込んでいます...</div>}>
                    <MoleculeStructureInput title={"生成物 " + (index + 1)} initialSmiles={term.smiles || undefined} onApply={(molecule) => applyStructure("product", term.id, molecule)} />
                  </Suspense>
                ) : (
                  <div className="structure-editor-closed">
                    <p>{term.formula ? "分子式: " + term.formula : "構造式はまだ登録されていません。"}</p>
                    <button className="secondary-button" onPointerEnter={preloadChemStructureEditor} onClick={() => { preloadChemStructureEditor(); setActiveStructureEditor(term.id); }}>{term.smiles ? "この構造式を編集" : "構造式を描く"}</button>
                  </div>
                )}
              </div>
            ))}
            <button className="secondary-button" onClick={() => setStructureProducts((items) => [...items, createStructureTerm("product")])}>＋ 生成物を追加</button>
          </section>
          <div className="structure-balance-action">
            <button className="primary-button" onClick={balanceFromStructures} disabled={structureReactants.some((term) => !term.formula) || structureProducts.some((term) => !term.formula)}>構造式から反応式を作成・係数合わせ</button>
            <p className="editor-status">各構造式の「分子式を反映」を押してから実行してください。</p>
          </div>
        </div>
      )}

      {reactionCalculation.error && <p className="error">{reactionCalculation.error}</p>}
      {reaction && <>
        <div className="balanced-equation">
          <small>係数合わせ済み反応式</small>
          <strong>{reaction.equation}</strong>
        </div>
        <h3>反応物の初期物質量</h3>
        <p className="muted">各反応物の物質量をmmolで入力してください。係数比から限界試薬を判定します。</p>
        <div className="stoich-inputs">
          {reaction.reactants.map((term, index) => <label className="stoich-input" key={term.formula + "-" + index}>
            <span><b>{term.coefficient}</b> × {term.formula}</span>
            <div className="input-with-unit"><input type="number" min="0" step="any" value={reactantAmounts[index] ?? ""} onChange={(event) => setReactantAmounts((current) => {
              const next = current.slice();
              next[index] = event.target.value;
              return next;
            })} placeholder="物質量" /><span>mmol</span></div>
          </label>)}
        </div>
        <div className="form-grid">
          <label>理論収量を求める生成物
            <select className="large-input" value={productIndex} onChange={(event) => setProductIndex(event.target.value)}>
              <option value="">生成物を選択</option>
              {reaction.products.map((term, index) => <option value={String(index)} key={term.formula + "-" + index}>{term.coefficient} × {term.formula}</option>)}
            </select>
          </label>
          <label>実際に得られた生成物の質量（g・任意）
            <input className="large-input" type="number" min="0" step="any" value={actualProductMass} onChange={(event) => setActualProductMass(event.target.value)} placeholder="実測値を入力" />
          </label>
        </div>
        {yieldResult && <>
          <div className="yield-results">
            <div className="answer"><small>LIMITING REAGENT / 限界試薬</small><strong>{reaction.reactants[yieldResult.limitingReactantIndex].formula}</strong><p>反応進行量 {fmt(yieldResult.reactionExtentMmol, 6)} mmol</p></div>
            <div className="answer"><small>THEORETICAL PRODUCT / 理論生成量</small><strong>{fmt(yieldResult.productMmol, 6)} <span>mmol</span></strong><p>{fmt(yieldResult.theoreticalMassMg, 6)} mg（{fmt(yieldResult.theoreticalMassMg / 1000, 6)} g）</p></div>
          </div>
          {yieldResult.actualYieldPercent !== null && <div className="answer">
            <small>ACTUAL YIELD / 実収率</small>
            <strong>{fmt(yieldResult.actualYieldPercent, 4)} <span>%</span></strong>
            <p>実測質量 {fmt(Number(actualProductMass), 6)} g / 理論質量 {fmt(yieldResult.theoreticalMassMg / 1000, 6)} g</p>
            {yieldResult.actualYieldPercent > 100 && <p className="warning-text">実収率が100%を超えています。溶媒・水分・不純物の残留や入力値を確認してください。</p>}
          </div>}
        </>}
        {!yieldResult && <p className="muted">すべての反応物の物質量と生成物を指定すると、限界試薬と理論収量を計算します。</p>}
      </>}
      <p className="note">構造式から取得する分子式は元素組成に変換して係数合わせに使用します。位置異性体など同一分子式の異なる構造は元素収支だけでは区別できません。電荷を含むイオン反応式・半反応式は未対応です。実収率は単離物の純度を補正しない単純な質量比です。</p>
    </div>
  </>;
}

function PlannedPage({ title, items }: { title: string; items: string[] }) {
  return <>
    <PageHeader eyebrow="CHEMTOOLS / DEVELOPMENT ROADMAP" title={title} description="このカテゴリーは計算モデルと検証用データを整えながら追加します。" />
    <div className="panel planned"><label>PLANNED MODULES</label><h2>今後追加する機能</h2>{items.map((item, index) => <div className="planned-row" key={item}><span>{String(index + 1).padStart(2, "0")}</span><b>{item}</b><small>予定</small></div>)}</div>
  </>;
}

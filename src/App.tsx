import { useMemo, useState } from "react";
import { calculateMolarMass, formatFormula } from "./chemistry/formula";
import type { MolarMassResult } from "./chemistry/formula";

type Page = "home" | "molar" | "solution" | "reaction" | "physical" | "database" | "notebook";

const nav: Array<{ id: Page; label: string; section: string; icon: string }> = [
  { id: "home", label: "ダッシュボード", section: "WORKSPACE", icon: "⌂" },
  { id: "molar", label: "分子量・物質量", section: "CALCULATORS", icon: "∑" },
  { id: "solution", label: "試薬・溶液調製", section: "CALCULATORS", icon: "⚗" },
  { id: "reaction", label: "反応仕込み", section: "CALCULATORS", icon: "⇌" },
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
            {items.map((item) => <button key={item.id} className={page === item.id ? "nav-link selected" : "nav-link"} onClick={() => setPage(item.id)}>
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
        {page === "solution" && <SolutionPage />}
        {page === "reaction" && <ReactionPage />}
        {page === "physical" && <PlannedPage title="物理化学" items={["酸塩基平衡・pH","化学平衡・溶解平衡","熱力学","反応速度論・気体"]} />}
        {page === "database" && <PlannedPage title="物質データベース" items={["元素・化合物情報","試薬の純度・密度・形態","価格・在庫管理","物性値の出典・文献"]} />}
        {page === "notebook" && <PlannedPage title="実験ノート" items={["反応仕込み記録","実験条件・観察事項","実収量・収率","履歴とデータ出力"]} />}
        <footer className="footer"><span>ChemTools · Research Chemistry Workspace</span><span>計算結果は入力値と前提条件に依存します。実験前に一次資料と照合してください。</span></footer>
      </div>
    </main>
  </div>;
}

function Dashboard({ open }: { open: (page: Page) => void }) {
  const formula = "CuSO4·5H2O";
  const result = calculateMolarMass(formula);
  return <>
    <section className="hero">
      <div><label>RESEARCH & EXPERIMENTAL CHEMISTRY</label><h1>化学計算を、<em>ひとつの場所に。</em></h1><p>研究・実験に必要な計算とデータを整理して使えるワークスペース。</p></div>
      <div className="molecule-art"><span>O</span><b>C</b><span>N</span><i>H</i></div>
    </section>
    <div className="stats">
      <Stat label="利用可能な計算ツール" value="03" note="初期モジュール" />
      <Stat label="元素データ" value="118" note="全元素を収録" />
      <Stat label="実行環境" value="LOCAL" note="ブラウザ内で計算" />
    </div>
    <section className="section">
      <div className="section-title"><div><label>QUICK ACCESS</label><h2>計算ツール</h2></div></div>
      <div className="tool-grid">
        <ToolCard icon="M" title="分子量・物質量" detail="化学式からモル質量と組成を計算" onClick={() => open("molar")} />
        <ToolCard icon="C" title="試薬・溶液調製" detail="モル濃度、純度補正、必要秤量" onClick={() => open("solution")} />
        <ToolCard icon="⇌" title="反応仕込み" detail="当量、試薬量、理論仕込み量" onClick={() => open("reaction")} />
        <ToolCard icon="◇" title="物理化学" detail="平衡、熱力学、反応速度論" onClick={() => open("physical")} muted />
      </div>
    </section>
    <section className="lower-grid">
      <div className="panel">
        <label>QUICK CHECK</label><h2>分子量の計算例</h2>
        <p>硫酸銅五水和物の分子量</p>
        <div className="quick-result"><span>{formatFormula(formula)}</span><b>{fmt(result.molarMass, 4)} <small>g/mol</small></b></div>
        <button className="text-button" onClick={() => open("molar")}>分子量計算を開く →</button>
      </div>
      <div className="panel">
        <label>ROADMAP</label><h2>開発予定</h2>
        <ul className="roadmap">
          <li className="done">化学式・分子量計算 <small>実装</small></li>
          <li className="current">溶液・試薬調製 <small>実装</small></li>
          <li>反応仕込み・収率 <small>実装</small></li>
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

function MolarPage() {
  const [formula, setFormula] = useState("CuSO4·5H2O");
  const [mass, setMass] = useState("2.50");
  const calculation = useFormula(formula);
  const result = calculation.value;
  const massValue = Number(mass);
  const validMass = mass.trim() !== "" && Number.isFinite(massValue) && massValue >= 0;
  const amount = result && validMass ? massValue / result.molarMass : null;

  return <>
    <PageHeader eyebrow="CALCULATORS / BASIC CHEMISTRY" title="分子量・物質量計算" description="化学式を入力してモル質量、元素組成、質量からの物質量を計算します。" />
    <div className="calculator-grid">
      <section className="panel calculator">
        <label>CHEMICAL FORMULA</label><h2>化学式</h2>
        <input className="large-input formula" value={formula} onChange={(event) => setFormula(event.target.value)} placeholder="例: CuSO4·5H2O" spellCheck={false} />
        {calculation.error && <p className="error">{calculation.error}</p>}
        {result && <>
          <div className="answer"><small>MOLAR MASS</small><strong>{fmt(result.molarMass, 5)} <span>g/mol</span></strong><p>総原子数：{result.totalAtoms}</p></div>
          <h3>元素組成</h3>
          <div className="table">
            <div className="table-row table-head"><span>元素</span><span>原子数</span><span>質量寄与</span><span>質量比</span></div>
            {result.elements.map((element) => <div className="table-row" key={element.symbol}><b>{element.symbol} <small>{element.nameJa}</small></b><span>{element.count}</span><span>{fmt(element.massContribution, 4)}</span><span>{fmt(element.massPercent, 2)}%</span></div>)}
          </div>
          <div className="subcalc"><label>試料質量から物質量を計算</label><div className="input-with-unit"><input type="number" min="0" step="any" value={mass} onChange={(event) => setMass(event.target.value)} /><span>g</span></div>
            {validMass && amount !== null ? <div className="answer-inline"><div><small>物質量</small><b>{amount.toExponential(5)} mol</b></div><div><small>粒子数</small><b>{(amount * 6.02214076e23).toExponential(5)} 個</b></div></div> : <p className="muted">0以上の質量を入力してください。</p>}
          </div>
        </>}
      </section>
      <aside className="panel guide"><label>INPUT EXAMPLES</label><h2>入力例</h2>
        {["NaCl","Al2(SO4)3","K4[Fe(CN)6]","CuSO4·5H2O","(NH4)2SO4"].map((sample) => <button key={sample} onClick={() => setFormula(sample)}>{sample}<span>↗</span></button>)}
        <h3>対応する表記</h3><p>元素記号、原子数、丸括弧・角括弧、水和物の中点記号に対応します。</p>
        <div className="note">電荷、同位体指定、塩・溶媒和物の特殊表記は現在未対応です。</div>
      </aside>
    </div>
  </>;
}

function SolutionPage() {
  const [formula, setFormula] = useState("NaCl");
  const [concentration, setConcentration] = useState("0.1");
  const [volume, setVolume] = useState("100");
  const [purity, setPurity] = useState("99.5");
  const result = useFormula(formula);
  const c = Number(concentration);
  const v = Number(volume);
  const p = Number(purity);
  const valid = result.value && Number.isFinite(c) && c > 0 && Number.isFinite(v) && v > 0 && Number.isFinite(p) && p > 0 && p <= 100;
  const required = valid ? (c * v / 1000 * result.value.molarMass) / (p / 100) : null;

  return <>
    <PageHeader eyebrow="CALCULATORS / SOLUTION PREPARATION" title="試薬・溶液調製" description="目標モル濃度、調製体積、試薬純度から必要秤量を計算します。" />
    <div className="panel calculator">
      <label>SOLUTION PREPARATION</label><h2>溶液調製の必要秤量</h2>
      <div className="form-grid">
        <label>試薬の化学式<input className="large-input formula" value={formula} onChange={(event) => setFormula(event.target.value)} /></label>
        <label>目標濃度（mol/L）<input className="large-input" type="number" min="0" step="any" value={concentration} onChange={(event) => setConcentration(event.target.value)} /></label>
        <label>最終体積（mL）<input className="large-input" type="number" min="0" step="any" value={volume} onChange={(event) => setVolume(event.target.value)} /></label>
        <label>試薬純度（%）<input className="large-input" type="number" min="0.001" max="100" step="any" value={purity} onChange={(event) => setPurity(event.target.value)} /></label>
      </div>
      {result.error && <p className="error">{result.error}</p>}
      {valid && required !== null ? <div className="answer"><small>必要秤量</small><strong>{fmt(required, 5)} <span>g</span></strong><p>分子量 {fmt(result.value.molarMass, 5)} g/mol · 純度補正済み</p></div> : <p className="muted">正の濃度・体積と、0より大きく100以下の純度を入力してください。</p>}
      <p className="formula-note">計算式：秤量質量 = C × V × M / 純度（質量分率）</p>
      <p className="note">溶解や混合による体積変化、試薬の吸湿・分解、溶媒中の含量などは別途考慮してください。最終体積はメスフラスコ等で合わせる前提です。</p>
    </div>
  </>;
}

function ReactionPage() {
  const [reagent, setReagent] = useState("NaBH4");
  const [substrateMmol, setSubstrateMmol] = useState("2");
  const [equivalents, setEquivalents] = useState("1.5");
  const [purity, setPurity] = useState("98");
  const [density, setDensity] = useState("");
  const result = useFormula(reagent);
  const n = Number(substrateMmol);
  const eq = Number(equivalents);
  const p = Number(purity);
  const d = Number(density);
  const valid = result.value && Number.isFinite(n) && n > 0 && Number.isFinite(eq) && eq > 0 && Number.isFinite(p) && p > 0 && p <= 100;
  const mmol = valid ? n * eq : null;
  const massMg = valid && mmol !== null ? mmol * result.value.molarMass / (p / 100) : null;
  const volumeMl = massMg !== null && density.trim() !== "" && Number.isFinite(d) && d > 0 ? massMg / 1000 / d : null;

  return <>
    <PageHeader eyebrow="CALCULATORS / REACTION SETUP" title="反応仕込み計算" description="基質の物質量と当量から、試薬・触媒の必要量を見積もります。" />
    <div className="panel calculator">
      <label>REACTION REAGENT CALCULATOR</label><h2>試薬の必要量</h2>
      <div className="form-grid">
        <label>試薬の化学式<input className="large-input formula" value={reagent} onChange={(event) => setReagent(event.target.value)} /></label>
        <label>基質量（mmol）<input className="large-input" type="number" min="0" step="any" value={substrateMmol} onChange={(event) => setSubstrateMmol(event.target.value)} /></label>
        <label>試薬当量（eq）<input className="large-input" type="number" min="0" step="any" value={equivalents} onChange={(event) => setEquivalents(event.target.value)} /></label>
        <label>純度（%）<input className="large-input" type="number" min="0.001" max="100" step="any" value={purity} onChange={(event) => setPurity(event.target.value)} /></label>
        <label>密度（g/mL・任意）<input className="large-input" type="number" min="0" step="any" placeholder="液体試薬の場合" value={density} onChange={(event) => setDensity(event.target.value)} /></label>
      </div>
      {result.error && <p className="error">{result.error}</p>}
      {valid && massMg !== null && mmol !== null ? <div className="answer"><small>必要試薬量（純度補正済み）</small><strong>{fmt(massMg, 5)} <span>mg</span></strong><p>試薬量 {fmt(mmol, 5)} mmol · 分子量 {fmt(result.value.molarMass, 5)} g/mol</p>{volumeMl !== null && <p>密度換算体積：約 {fmt(volumeMl, 5)} mL</p>}</div> : <p className="muted">正の基質量・当量と、0より大きく100以下の純度を入力してください。</p>}
      <p className="note">この計算は指定された当量に基づく仕込み量の算出です。反応式の係数合わせ、限界反応物、反応完結性、液体の純度の定義は別途確認してください。密度換算は純試薬の質量と体積が加成的であるとみなす概算です。</p>
    </div>
  </>;
}

function PlannedPage({ title, items }: { title: string; items: string[] }) {
  return <>
    <PageHeader eyebrow="CHEMTOOLS / DEVELOPMENT ROADMAP" title={title} description="このカテゴリーは計算モデルと検証用データを整えながら追加します。" />
    <div className="panel planned"><label>PLANNED MODULES</label><h2>今後追加する機能</h2>{items.map((item, index) => <div className="planned-row" key={item}><span>{String(index + 1).padStart(2, "0")}</span><b>{item}</b><small>予定</small></div>)}</div>
  </>;
}
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  deleteSavedCompound,
  exportCompoundsCsv,
  getSavedCompounds,
  parseCompoundCsv,
  parseCompoundJsonLines,
  parseCompoundSdf,
  saveCompounds,
  type StoredCompound
} from "../chemistry/localDatabase";
import { searchPubChemByName, type PubChemCompound } from "../chemistry/pubchem";

function titleOf(record: Partial<PubChemCompound>): string {
  return record.IUPACName ?? record.MolecularFormula ?? (record.CID ? "PubChem CID " + record.CID : record.InChIKey ?? "名称未登録");
}

function display(value: string | number | undefined, unit = ""): string {
  return value === undefined || value === null || value === "" ? "—" : String(value) + unit;
}

export default function CompoundDatabasePage() {
  const [records, setRecords] = useState<StoredCompound[]>([]);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PubChemCompound[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    try {
      setRecords(await getSavedCompounds());
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ローカルDBを読み込めませんでした。");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const filteredRecords = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return records;
    return records.filter((record) =>
      [record.IUPACName, record.MolecularFormula, record.CID, record.InChIKey, ...(record.Synonyms ?? [])]
        .some((value) => String(value ?? "").toLowerCase().includes(term))
    );
  }, [records, query]);

  const searchDatabase = useCallback(async () => {
    setBusy(true);
    setError("");
    setStatus("");
    setResults([]);
    try {
      const found = await searchPubChemByName(query);
      setResults(found);
      if (found.length === 0) setStatus("一致する化合物が見つかりませんでした。");
      else setStatus(found.length + " 件の候補を取得しました。必要なものをローカルDBへ登録してください。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "PubChem検索に失敗しました。");
    } finally {
      setBusy(false);
    }
  }, [query]);

  const registerRecord = useCallback(async (record: Partial<PubChemCompound>) => {
    try {
      await saveCompounds([record], "PubChem name search");
      await refresh();
      setStatus(titleOf(record) + " をローカルDBへ登録しました。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "登録に失敗しました。");
    }
  }, [refresh]);

  const registerAllResults = useCallback(async () => {
    if (results.length === 0) return;
    setBusy(true);
    setError("");
    try {
      await saveCompounds(results, "PubChem name search");
      await refresh();
      setStatus(results.length + " 件をローカルDBへ登録しました。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "登録に失敗しました。");
    } finally {
      setBusy(false);
    }
  }, [results, refresh]);

  const importFile = useCallback(async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError("");
    setStatus("");
    try {
      const text = await file.text();
      const extension = file.name.toLowerCase().split(".").pop();
      let imported: Partial<PubChemCompound>[];
      if (extension === "csv") imported = parseCompoundCsv(text);
      else if (extension === "sdf" || extension === "sd") imported = parseCompoundSdf(text);
      else if (extension === "jsonl" || extension === "ndjson") imported = parseCompoundJsonLines(text);
      else throw new Error("対応形式はCSV、SDF/SD、JSONLです。gzip圧縮ファイルは解凍してから選択してください。");

      await saveCompounds(imported, "Imported: " + file.name);
      await refresh();
      setStatus(file.name + " から " + imported.length + " 件を登録しました。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "ファイルを取り込めませんでした。");
    } finally {
      setBusy(false);
    }
  }, [refresh]);

  const removeRecord = useCallback(async (record: StoredCompound) => {
    if (!window.confirm(titleOf(record) + " をローカルDBから削除しますか？")) return;
    try {
      await deleteSavedCompound(record.id);
      await refresh();
      setStatus(titleOf(record) + " を削除しました。");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "削除に失敗しました。");
    }
  }, [refresh]);

  const exportCsv = useCallback(() => {
    const blob = new Blob(["\uFEFF", exportCompoundsCsv(records)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "chemtools-compounds.csv";
    anchor.click();
    URL.revokeObjectURL(url);
  }, [records]);

  return <>
    <div className="page-heading">
      <label>LIBRARY / LOCAL COMPOUND DATABASE</label>
      <h1>物質データベース</h1>
      <p>PubChemから取得した化合物や、ダウンロードしたCSV・SDFをこのブラウザに登録して管理します。</p>
    </div>

    <div className="database-page">
      <section className="panel calculator">
        <label>PUBCHEM SEARCH</label>
        <h2>PubChemから化合物を検索</h2>
        <div className="database-search-row">
          <input
            className="large-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="化合物名・一般名・IUPAC名など"
            onKeyDown={(event) => { if (event.key === "Enter" && query.trim()) void searchDatabase(); }}
          />
          <button className="primary-button" onClick={searchDatabase} disabled={busy || !query.trim()}>
            {busy ? "検索中..." : "PubChem検索"}
          </button>
        </div>
        {status && <p className="database-status">{status}</p>}
        {error && <p className="editor-error">{error}</p>}

        {results.length > 0 && <>
          <div className="database-results-heading">
            <h3>検索候補</h3>
            <button className="secondary-button" onClick={registerAllResults} disabled={busy}>候補をすべて登録</button>
          </div>
          <div className="database-result-list">
            {results.map((record) => (
              <div className="database-result-row" key={record.CID}>
                <div className="database-result-main">
                  <b>{titleOf(record)}</b>
                  <small>CID {record.CID} · {record.MolecularFormula ?? "分子式なし"} · {record.MolecularWeight ?? "—"} g/mol</small>
                </div>
                <button className="secondary-button" onClick={() => registerRecord(record)}>登録</button>
              </div>
            ))}
          </div>
        </>}
      </section>

      <section className="panel calculator">
        <label>BULK IMPORT / EXPORT</label>
        <h2>外部データの取り込み・書き出し</h2>
        <div className="database-import-row">
          <label className="file-picker">
            <input type="file" accept=".csv,.sdf,.sd,.jsonl,.ndjson" disabled={busy} onChange={(event) => {
              const file = event.target.files?.[0];
              void importFile(file);
              event.target.value = "";
            }} />
            <span>CSV / SDF / JSONLを選択</span>
          </label>
          <button className="secondary-button" onClick={exportCsv} disabled={records.length === 0}>登録データをCSV出力</button>
          <a className="secondary-button" href="https://pubchem.ncbi.nlm.nih.gov/" target="_blank" rel="noreferrer">PubChemでデータを探す ↗</a>
        </div>
        <p className="editor-status">
          PubChemの検索結果ページで必要な項目を選びCSVまたはSDFでダウンロードし、この欄から取り込めます。
          対応形式はCSV・SDF/SD・JSONLです。
        </p>
        <div className="note">
          PubChem全件データは非常に大きいため、この静的サイトに全量を同梱しません。検索結果や必要なCIDだけを取り込む運用を想定しています。
          登録内容はIndexedDBに保存され、このブラウザ・この端末内でのみ利用できます。別の端末とは同期されません。
        </div>
      </section>

      <section className="panel calculator">
        <div className="database-results-heading">
          <div>
            <label>LOCAL INDEXEDDB</label>
            <h2>登録済み化合物 <span className="database-count">{records.length} 件</span></h2>
          </div>
          <button className="secondary-button" onClick={() => void refresh()}>再読み込み</button>
        </div>
        <div className="database-filter-row">
          <input className="large-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="登録済みDBを名前・分子式・CIDで絞り込み" />
        </div>
        {filteredRecords.length === 0 ? <p className="muted">登録データがありません。PubChem検索またはCSV/SDF取り込みから登録してください。</p> :
          <div className="database-record-list">
            {filteredRecords.map((record) => (
              <div className="database-result-row" key={record.id}>
                <div className="database-result-main">
                  <b>{titleOf(record)}</b>
                  <small>
                    {record.CID ? "CID " + record.CID + " · " : ""}
                    {display(record.MolecularFormula)} · {display(record.MolecularWeight, " g/mol")}
                  </small>
                  <small>出典: {record.source} · 登録: {new Date(record.storedAt).toLocaleDateString("ja-JP")}</small>
                </div>
                <button className="secondary-button" onClick={() => void removeRecord(record)}>削除</button>
              </div>
            ))}
          </div>
        }
      </section>
      <p className="note">PubChemのAPIは過度な連続アクセスを避ける必要があります。データの出典・ライセンスは各レコードの提供元情報も確認してください。</p>
    </div>
  </>;
}

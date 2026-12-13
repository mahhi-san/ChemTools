import { useMemo } from "react";
import { Editor } from "ketcher-react";
import { StandaloneStructServiceProvider } from "ketcher-standalone/dist/binaryWasm";
import "ketcher-react/dist/index.css";

export interface KetcherEditorApi {
  getSmiles(isExtended?: boolean): Promise<string>;
  calculate(): Promise<Record<string, string | number | boolean>>;
  setMolecule(structure: string): Promise<void>;
  getMolfile?(format?: "v2000" | "v3000"): Promise<string>;
}

interface Props {
  onReady: (editor: KetcherEditorApi) => void;
  onError?: (message: string) => void;
}

export default function ChemStructureEditor({ onReady, onError }: Props) {
  const provider = useMemo(() => new StandaloneStructServiceProvider(), []);

  return (
    <div className="structure-editor-shell">
      <Editor
        staticResourcesUrl={`${import.meta.env.BASE_URL}ketcher-assets`}
        structServiceProvider={provider}
        disableMacromoleculesEditor
        errorHandler={(message) => onError?.(message)}
        onInit={onReady}
      />
    </div>
  );
}

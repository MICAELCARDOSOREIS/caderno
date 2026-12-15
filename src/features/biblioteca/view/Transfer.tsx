"use client";

import styles from "../library.module.css";
import { useTransferViewModel } from "../viewmodel/useTransferViewModel";

export function Transfer() {
  const [vm, actions] = useTransferViewModel();

  return (
    <details className="text-sm">
      <summary className="cursor-pointer">Importar e exportar</summary>
      <p className="my-3">
        Catálogo JSON sem lixeira. Os anexos permanecem na conta de origem.
      </p>
      <div className={styles.tools}>
        <button onClick={actions.downloadCatalog}>Exportar</button>
        <label>
          Importar
          <input
            type="file"
            accept=".json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void actions.importCatalog(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <p role="status">{vm.notice}</p>
    </details>
  );
}

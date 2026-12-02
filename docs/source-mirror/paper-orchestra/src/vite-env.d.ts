/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SINGLEFILE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_KONTENT_MANAGEMENT_API_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

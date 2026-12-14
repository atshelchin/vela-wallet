// The core as a compiled WebAssembly.Module, for the server (see vite/wasm-module.ts).
// Imported only behind `import.meta.env.SSR`, so it never reaches the client bundle.
import module from './generated/wasm/elume_core_wasm_bg.wasm?module';

export default module;

// `?module` wasm imports, handled by vite/wasm-module.ts (server code only).
declare module '*.wasm?module' {
	const module: WebAssembly.Module;
	export default module;
}

#!/bin/sh
# Builds the browser transport into website/src/lib/pair/: the WebAssembly core (its own file, loaded on demand),
# its bindings, and the JavaScript driver.
set -eu
cd "$(dirname "$0")/.."
OUT=../website/src/lib/pair
cargo build -p sub3-pair-wasm --target wasm32-unknown-unknown --profile wasm
mkdir -p "$OUT/dist"
"${WASM_BINDGEN:-wasm-bindgen}" --target web --weak-refs --out-dir "$OUT/dist" --out-name pair \
  target/wasm32-unknown-unknown/wasm/sub3_pair_wasm.wasm
if command -v "${WASM_OPT:-wasm-opt}" >/dev/null 2>&1; then
  "${WASM_OPT:-wasm-opt}" -Os --enable-bulk-memory --enable-nontrapping-float-to-int --enable-sign-ext \
    --enable-mutable-globals --enable-reference-types --enable-multivalue \
    "$OUT/dist/pair_bg.wasm" -o "$OUT/dist/pair_bg.wasm"
fi
rm -f "$OUT/dist/module.js" "$OUT/dist/pair_bg.wasm.d.ts"
cp pair-wasm/js/index.js pair-wasm/js/index.d.ts "$OUT/"
# Generated JavaScript: its types come from the .d.ts files next to it.
for f in "$OUT/index.js" "$OUT/dist/pair.js"; do
  printf '// @ts-nocheck\n' | cat - "$f" > "$f.tmp" && mv "$f.tmp" "$f"
done
ls -l "$OUT" "$OUT/dist"

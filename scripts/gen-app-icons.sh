#!/usr/bin/env bash
# Render the marketing site's icons from the canonical vector source in
# docs/design/icon/. Run it after editing those SVGs, and commit the result:
#
#     ./scripts/gen-app-icons.sh
#
# Covers the marketing site (app-web/getvela.app). (The iOS, Android and
# desktop icon sets went with those apps, spec 111 D8/D9.)
#
# Favicons are drawn as-is, so they keep the rounded tile. The
# apple-touch-icon (a browser's home-screen bookmark) is opaque.
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
icon_src="$repo_root/docs/design/icon"
site_static="$repo_root/app-web/getvela.app/static"

tile_color="#f46d50"   # must match the <rect> fill in docs/design/icon/app-icon.svg
svg_px=68              # the SVGs' intrinsic size, for the density calculation

die() { echo "error: $*" >&2; exit 1; }
step() { echo "==> $*"; }

if command -v magick >/dev/null 2>&1; then im=(magick)
elif command -v convert >/dev/null 2>&1; then im=(convert)
else
  die "ImageMagick is required.
       Fedora: sudo dnf install ImageMagick
       Debian: sudo apt install imagemagick
       macOS:  brew install imagemagick"
fi

for f in app-icon app-mark app-mark-mono; do
  [[ -f "$icon_src/$f.svg" ]] || die "missing canonical source: $icon_src/$f.svg"
done

# ImageMagick rasterizes an SVG at its intrinsic size and then upscales unless
# the render density is raised to match the target; without this every icon
# above 68px is visibly soft.
density_for() { awk -v s="$1" -v n="$svg_px" 'BEGIN { printf "%.4f", 96 * s / n }'; }

# render <svg> <size> <out> - transparent, 8-bit RGBA, no date chunks.
# png:color-type=6 forces RGBA; without it a silhouette is written as
# greyscale+alpha, which is valid PNG but a surprise for anything downstream.
render() {
  "${im[@]}" -background none -density "$(density_for "$2")" "$icon_src/$1.svg" \
    -resize "${2}x${2}" -depth 8 -strip -define png:color-type=6 "$3"
}

# flat_square <size> <out> - the mark over an opaque full-bleed tile. Used
# wherever the platform masks corners itself (the apple-touch-icon).
flat_square() {
  "${im[@]}" -size "${1}x${1}" "xc:$tile_color" \
    \( -background none -density "$(density_for "$1")" "$icon_src/app-mark.svg" \
       -resize "${1}x${1}" \) \
    -composite -alpha remove -alpha off -depth 8 -strip -define png:color-type=2 "$2"
}

# -------------------------------------------------------------- getvela.app --

step "getvela.app: favicons, manifest icons and header logo"
render app-icon 96  "$site_static/favicon-96x96.png"
render app-icon 512 "$site_static/web-app-manifest-512x512.png"
render app-icon 192 "$site_static/web-app-manifest-192x192.png"
render app-icon 1254 "$site_static/icon.png"
render app-icon 1254 "$site_static/vela-logo.png"
# favicon-32 and apple-touch-icon are opaque: Safari draws the touch icon on a
# white sheet if it has alpha, which haloes the rounded corners.
"${im[@]}" -background "$tile_color" -density "$(density_for 32)" "$icon_src/app-icon.svg" \
  -resize 32x32 -alpha remove -alpha off -depth 8 -strip "$site_static/favicon-32.png"
flat_square 180 "$site_static/apple-touch-icon.png"
cp "$icon_src/app-icon.svg" "$site_static/favicon.svg"
"${im[@]}" -background none -density "$(density_for 256)" "$icon_src/app-icon.svg" \
  -resize 256x256 -define icon:auto-resize=48,32,16 "$site_static/favicon.ico"

# ---------------------------------------------------------------- summary --

echo
echo "Wrote:"
while IFS= read -r f; do
  [[ -f "$f" ]] || continue
  printf '  %-58s %s\n' "${f#"$repo_root"/}" \
    "$("${im[@]}" identify -format '%wx%h %[channels]' "${f}[0]" 2>/dev/null)"
done <<EOF
$site_static/favicon-96x96.png
$site_static/apple-touch-icon.png
$site_static/web-app-manifest-512x512.png
$site_static/vela-logo.png
EOF

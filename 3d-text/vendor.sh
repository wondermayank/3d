#!/bin/sh
# Optional: run inside the 3d-text folder with internet access (sh vendor.sh) to self-host all libraries and fonts.
set -e
V=https://cdn.jsdelivr.net/npm; T=three@0.160.0
mkdir -p vendor/three/build vendor/fonts
curl -fLo vendor/three/build/three.module.js $V/$T/build/three.module.js
for f in controls/OrbitControls loaders/SVGLoader exporters/GLTFExporter exporters/STLExporter exporters/OBJExporter environments/RoomEnvironment; do
  mkdir -p vendor/three/examples/jsm/$(dirname $f)
  curl -fLo vendor/three/examples/jsm/$f.js $V/$T/examples/jsm/$f.js
done
curl -fLo vendor/intro.min.js $V/intro.js@7.2.0/minified/intro.min.js
curl -fLo vendor/introjs.min.css $V/intro.js@7.2.0/minified/introjs.min.css
curl -fLo vendor/opentype.min.js $V/opentype.js@1.3.4/dist/opentype.min.js
for x in anton:400 bebas-neue:400 bungee:400 righteous:400 orbitron:700 roboto-slab:700 playfair-display:700 abril-fatface:400 pacifico:400 lobster:400 dancing-script:700 permanent-marker:400; do
  id=${x%:*}; w=${x#*:}; mkdir -p "vendor/fonts/$id@latest"
  curl -fLo "vendor/fonts/$id@latest/latin-$w-normal.woff" "https://cdn.jsdelivr.net/fontsource/fonts/$id@latest/latin-$w-normal.woff"
done
sed -i 's#https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js#./vendor/three/build/three.module.js#;s#https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/#./vendor/three/examples/jsm/#;s#https://cdn.jsdelivr.net/npm/intro.js@7.2.0/minified/#./vendor/#g;s#https://cdn.jsdelivr.net/npm/opentype.js@1.3.4/dist/#./vendor/#' *.html
sed -i 's#https://cdn.jsdelivr.net/fontsource/fonts/#./vendor/fonts/#' app.js
echo "Self-hosting complete."

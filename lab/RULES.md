# Anti-Gravity Science Lab — Project Rules

1. **Zero Gradients Anywhere**: Never use `linear-gradient`, `radial-gradient`, `conic-gradient`, `createLinearGradient`, or `createRadialGradient` in CSS, HTML, SVG, Canvas textures, or 3D skyboxes. Use flat solid colors only (`#FFFFFF`, `#F4F5F7`, `#111318`, `#573AFC` accent).
2. **Minimal UI**: Keep the 3D lab full-screen with compact icon buttons and context panels that appear only when needed.
3. **Scientific Integrity**: Every reaction in `data/reactions.json` must be real, balanced textbook chemistry with exact atom conservation, safe educational reagents only, and clear failure analysis when conditions are not met.
4. **Footer Credit**: Keep `"by wondermayank.in"` (`https://3d.wondermayank.in/lab`) fixed at the bottom center of every view above the canvas and clear of mobile touch controls.
5. **Static & Free**: Vanilla ES modules only, pinned CDN versions, zero build step, zero API keys in client code, works on desktop and mobile.

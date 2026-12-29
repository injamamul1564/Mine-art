# Mine Art — Overview & Changelog

## Summary of Changes

### 1. Brush System (Migrated to Procraft)
- Replaced all previous built-in brushes and old settings with **37 brush categories** and **394 brushes** extracted from `bearcraft-studios/procraft` (`stock_brushes.rs`).
- Stored catalog data in [src/data/procraftData.json](src/data/procraftData.json) and mapped into [src/data/brushCatalog.ts](src/data/brushCatalog.ts) (`spacing`, `jitter`, `stabilizer`, `taper`, `scatter`, `roundness`, `angle`, `texture/grain`, `wet edges`, `color mixing`, `pressure curve`, `tilt`, etc.).
- Bumped brush & favorites storage keys to `v2` (`procraft_brush_custom_v2`, `procraft_brush_favs_v2`) so old cached presets do not conflict.
- Improved texture rendering in [src/engine/textureGenerator.ts](src/engine/textureGenerator.ts) (`pow(lum, 2.1)` alpha gamma curve + cached `getProcessedTextureCanvas` for `contrast`, `brightness`, and `invertPattern`) and [src/engine/brushEngine.ts](src/engine/brushEngine.ts) (smart spacing for textured brushes, real-time `wetEdge` and `edgeBlend`).
- Added live **Render & Blend Settings** (`Blend Mode`, `Hardness`, `Flow`, `Color Mix`, `Wet Edge`, `Edge Blend` + Smudge controls) in the Blend popover.

### 2. Single-Color Simplification (Removed 2nd Color)
- Removed secondary color dot and swap button from [src/components/ToolRail.tsx](src/components/ToolRail.tsx).
- Removed `1st / Swap / 2nd` slot switcher, copy-to-other button, and mix strip from [src/components/ColorsPanel.tsx](src/components/ColorsPanel.tsx), keeping a clean single-color picker and HEX input.
- Removed `secondaryColorMix`, `pressureSecondaryColor`, and `shapeSecondaryColor` from [src/types/paint.ts](src/types/paint.ts), [src/engine/brushEngine.ts](src/engine/brushEngine.ts), and [src/components/BrushStudioModal.tsx](src/components/BrushStudioModal.tsx).

### 3. Reference Window (Fixed Upload & Touch Resizing)
- Added a direct quick-access **Reference Image** button in [src/components/TopBar.tsx](src/components/TopBar.tsx).
- Replaced hidden/label file triggers with direct transparent `<input type="file">` overlays and `FileReader` data URL preview in [src/components/ReferenceWindow.tsx](src/components/ReferenceWindow.tsx) so image selection works reliably on mobile/Android WebViews and desktop.
- Added drag & drop, `Ctrl+V` paste, clear/remove button, and IndexedDB persistence.
- Added a bottom-right **touch/mouse drag resize handle** (`168×120` up to `640×640`).
- Fixed gallery **Open Image** flow in [src/App.tsx](src/App.tsx) (`handleImportImageAsCanvas`) to create a properly sized new artwork instead of overwriting the previous canvas.

### 4. QR System & Brush File Import
- Removed the technical architecture/pipeline flowchart from [src/components/QrImportModal.tsx](src/components/QrImportModal.tsx).
- Upgraded [src/engine/qrBrushEngine.ts](src/engine/qrBrushEngine.ts) with multi-pass QR decoding (quiet-zone white padding, multi-resolution scaling, contrast stretch, binary thresholding, and inversion) and real scannable QR PNG generation (`qrcode`).
- Added live **Camera Scan** (`getUserMedia` + `jsQR` scan loop) inside the `Scan QR` tab.
- Replaced hidden file inputs with direct transparent overlays and removed the restrictive `accept` filter on the brush file picker so Android file managers allow selecting `.abr`, `.brushset`, `.brush`, `.ipbz`, and `.json`.

### 5. Auto-Save Memory System (IndexedDB)
- Added [src/engine/storage.ts](src/engine/storage.ts) to persist full-resolution layer pixels (lossless PNG blobs), layer metadata, canvas config, gallery index, and reference images in IndexedDB.
- Auto-saves (debounced) after every stroke, fill, lasso edit, layer edit, undo/redo, or background change, and flushes on `pagehide`/`beforeunload` or returning to Gallery.
- Added a live **Saved / Saving** indicator badge in [src/components/TopBar.tsx](src/components/TopBar.tsx).

### 6. Lasso Tool & Custom Icons
- Added custom SVG icons in [src/components/ToolIcons.tsx](src/components/ToolIcons.tsx) for **Lasso Select**, **Lasso Fill**, **Lasso Erase**, and **Eraser**.
- Fixed fast-stroke stale closure bug in [src/components/CanvasWorkspace.tsx](src/components/CanvasWorkspace.tsx) using `lassoPathRef`.
- Added dual-contrast animated marching ants ([src/index.css](src/index.css)), inverted selection preview, action bar (**Fill**, **Erase**, **Invert**, **Clear**), and live **clip-to-selection** when painting/erasing/smudging.

### 7. High-Quality Zoomed-Out Rendering
- Enabled `imageSmoothingEnabled = true` and `imageSmoothingQuality = 'high'` in [src/components/CanvasWorkspace.tsx](src/components/CanvasWorkspace.tsx) while keeping all offscreen layers at full native resolution.

## Verification
- `npm run lint` (`tsc --noEmit`): passed with 0 errors.
- `npm run build` (`vite build`): passed with 0 errors.

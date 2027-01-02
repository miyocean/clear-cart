# ClearCart — Architecture

## Two loops, decoupled

FAST LOOP (every ~250ms, on-device): YOLOv8n/SKU-110K detector (ONNX, onnxruntime-web) draws boxes on every facing → IoU tracker keeps stable identities across frames (minHits 2, lostMs 1200).

SLOW LOOP (one track at a time): identification cascade, cached per track —
  1. BARCODE (gold standard, when visible): ZXing (BarcodeDetector is absent on many Android builds — verified empirically). A barcode may only paint a box it is physically INSIDE. No-box reads render on the HUD.
  2. CLIP retrieval: crop → RN50 image encoder (fp16 ONNX, ~74MB) → cosine similarity against the catalog. Green requires BOTH top sim ≥ 0.87 AND margin ≥ 0.05 over the runner-up (two gates: absolute + relative).
  3. OCR brand-word verification (later): near-identical variants resolve via flavor words before earning green.
  4. Brand-block priors + aisle candidate narrowing (later): shrink the retrieval set; accuracy multiplier, not a green source.

ALL inference is serialized through one global queue (ortQueue): ORT-web allows only ONE run() in flight per page — "Session already started" is the documented collision error. Both loops route through queuedRun().

## Three-state chips

chipColor(): red if any enabled allergen is 'contains'; gray if any is not 'free' (unknown); green only if all enabled allergens are verified 'free'. States live in catalog.json, derived at bake time — never in the browser.

## Data pipeline (store-and-forward)

capture-queue.js → IndexedDB (survives offline) → flush() on boot/online → Supabase edge function (upload-captures) → validates (UUID store, ≤10/batch, ≤4MB images), writes to private `captures` bucket + `captures` table via service key. RLS deny-all on all tables; the anon key is public-by-design; the upload token is a junk filter, not security. Captures fire on: visual identification (≤3/track), barcode reads (1/barcode/min, deduped), and unknown tracks (1/track — cluster seeds). Store detection: GPS + stores.json (200m geofence, manual override chip). Aisle: manual picker for now; photo-
based aisle recognition (CLIP over aisle anchors) and product→shelf graphs grow from capture data later.

## Catalog pipeline

OFF is the source of truth for status. Bake: names → OFF search API (backfill_off.py, auto-accept ≥0.5 similarity, review.json for humans) → verified barcode + allergen states + front image → bake_catalog.py (RN50 embeddings, 1024-dim) → catalog.json. Kitchen-calibrated bands (RN50, screen tests): noise ~0.48 · lookalikes 0.82–0.84 · true matches 0.84–0.89. Real- packaging numbers pending the first aisle test. National scale (OFF US ~800k) requires quantized vectors + ANN search — the biggest remaining engineering item. Cataloging is name-first; barcodes are verification that may arrive later. The user's shelf photos + OFF populate the catalog BEFORE store visits; the store walk verifies, it does not populate.

## Platform notes

Android-first PWA on GitHub Pages (no build step). iOS degraded: no Background Sync, 7-day eviction in browsing mode. Service worker caches the shell + models (bump CACHE version when replacing .onnx files). Desktop Chrome is the dev/debug environment (F12, chrome://inspect for phones).

## Data pipeline: wired half and unwired half

**Front half — wired and proven.** Phone → on-device inference → consent-gated captures (crop + frame) → IndexedDB queue → authenticated upload (edge function: token + anon key) → private captures table + bucket. Survives offline (store-and-forward).

**Back half — planned, not yet built.** Captures → desk → catalog. Today the only code that touches the captures table is the edge function that writes it; the read path is manual SQL, and catalog entries from captures require a maintainer to hand-download crops and run the desk tools. Planned connection:

- `pull_captures.py` — service key (never committed; prompted or read from an untracked file) → fetch unprocessed captures →   download crops/frames → emit a review queue (id, store, barcode, skuGuess, local path)
- schema: `alter table captures add column processed boolean default false;` so the script knows what it has already pulled

The connection automates fetching and OCR — never verification. The human pass (review → names.txt → backfill_off.py → bake) stays in the loop. Photos identify; verified records decide, including ours: nothing reaches a user's shelf as green without the desk.

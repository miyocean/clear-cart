# ClearCart — Decision Log (with rationale)

Format: decision — why — revisit when.

1. THREE-STATE UI (green/red/gray), gray-never-guesses — a wrong green is the worst possible outcome; gray is always safe — never.
2. BARCODE IS A VERIFICATION PATH, NOT THE POPULATION MECHANISM — the dataset populates from product images + OFF cross-reference before store
   visits; the walk verifies — user correction after I let a repair path (19 bad barcodes) get promoted into "the next milestone."
3. RN50 fp16 CLIP ENCODER (74MB) over ViT-B/32 — GitHub's 100MB limit and phone download reality; ViT was 336MB with an orphaned .data sidecar —
   revisit when real-shelf numbers show RN50 can't separate lookalikes; ViT-B/32 fp16 (~150MB) would ship via GitHub Releases.
4. clipThresh 0.87 + marginGate 0.05 — measured kitchen bands, not guesses: KA pancake box → "BRM Pancake" at 0.82 (caught, grayed); cornmeal sibling
   confusion at 0.84 (caught); true almond flour 0.89 — revisit with aisle numbers; conservative direction always wins ties.
5. GLOBAL INFERENCE QUEUE — ORT-web's one-run-at-a-time limit; "Session already started" is documented, not hypothetical.
6. ZXing FALLBACK — BarcodeDetector is absent on our actual test phone (BD: false); silent absence was a design flaw — now the HUD shows which
   engine runs.
7. INSIDE-BOX-ONLY BARCODE PAINTING — the window incident: an uncapped "nearest box" fallback painted a window green; in-store, the nearest box
   to any barcode is the neighboring product — a false-green vector.
8. GPS STORE DETECT + stores.json — "enter your store" is v0 friction; matching is on-device; raw GPS never uploaded, only the matched store
   UUID rides with captures.
9. SUPABASE POSTURE — RLS deny-all, zero policies; service-key writes only through the edge function; anon key ships in-app (it's the public key;
   RLS is the real protection); upload token = junk filter, not security.
10. OFF AS STATUS SOURCE — ODbL-compatible; manufacturer-submitted data is high-trust for regulated facts (FALCPA/FASTER allergen labeling is law),
    low-trust for voluntary claims ("may contain"); provenance tiers; money never buys a green.
11. CAPTURE CONSENT OFF BY DEFAULT, two-track (open/commercial) — safety never depends on the dataset; feeding it is a deliberate choice.
12. SESAME CONSERVATISM — pre-FASTER-Act OFF entries under-report sesame; entry freshness tracked at bake; old "free" is softer than label "free."
13. DOCUMENTS OVER MEMORY — vision/architecture/decisions live in the repo; conversational memory compresses nuance, and drift gets caught against
    the log — motivated by the user catching plan drift late in a long project. Incidents ledger: KA false green (kitchen), window paint
    (kitchen), capture spam (barcode path) — all caught at home, all fixed structurally, all logged here.
14. SCOPE = FOOD ALLERGY/ANAPHYLAXIS ONLY — the constituency is defined by its accuracy requirement; diet-preference users have different accuracy
    tolerances and are served by separate licensed products, never by ClearCart features — user amendment; resolves the "neutral filter vs.
    allergy wedge" tension from turn one.
15. FREE FOREVER FOR THE ALLERGY COMMUNITY — they build the data; charging them is charging the workforce; monetization happens downstream via
    licensing/APIs/partnerships benefiting the foundation (Wikipedia's free-readers model, funded by licensing instead of donations).
16. INSTACART SHOPPERS DEMOTED from supply workforce to potential licensing CUSTOMER — coverage for launch geography comes from community passive
    capture + OFF backfill; nationwide coverage mechanisms are operational choices funded by licensing revenue; revisit if launch-geography
    coverage lags.



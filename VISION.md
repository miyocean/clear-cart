# ClearCart — Vision

Point a phone at a supermarket shelf. Every product gets a chip: green (free of your allergens), red (contains), gray (unverified). No scanning items one by one. No reading fine print. The shelf sorts itself as you look at it.

## The user we build for

ClearCart serves people affected by food allergies and anaphylaxis — the constituency for whom safety-critical accuracy is essential. This is a scope of necessity, not preference: every engineering standard in this project (gray-never-guesses, verified records only, conservative greens) is calibrated to users for whom a wrong answer is a medical event. ClearCart is FREE FOREVER to this community. Not freemium, not free-tier: free. They are not the market — they are the builders. Every scan, every label photo, every barcode read is dataset construction; charging the workforce to work is incoherent, and paywalling safety was already forbidden. The project is funded by what the community builds, not by the community itself.

## What ClearCart is not ClearCart is not a diet app. Keto, seed-oil-free, vegan, kosher, and other preference-based use cases are NOT ClearCart features — they are separate products and services that may be built on ClearCart's data through licensing, APIs, and partnerships that benefit the foundation. Preference users can tolerate a wrong chip; the allergy constituency cannot — so they get a different product, built to different accuracy standards, on licensed data. The foundation takes no position on diets; the allergen facts it maintains are objective.

## The magic — and the bar

Arthur C. Clarke: "Any sufficiently advanced technology is indistinguishable from magic."

The magic is NOT barcode scanning. Point-scan-verdict has existed for a decade (Yuka, Fig, Spinning-Barcode apps) — it is a commodity. The magic is the shelf lighting up as she pans: boxes appearing on every facing, chips resolving green/red/gray in real time, without touching a single product.

THE ACCEPTANCE TEST: a first-time user pans the granola bay at PCC View Ridge and watches the shelf sort itself in real time. If it does not feel like magic, it is not done. Barcode mode is a utility that ships INSIDE this experience — never a substitute for it, never the headline.

## The shift: from fear to discovery

Every grocery trip, an allergy family runs the same loop: read the label, find the danger, put it back. The shelf is a list of forbidden things. The parent becomes a full-time threat scanner, and the child learns that food — the thing everyone else browses with delight — is a hazard to be checked.

ClearCart inverts the polarity. The camera doesn't hunt for danger; it hunts for what's safe. Green means verified free of your allergens: welcome. The shelf stops being a wall of no's and becomes what it is for everyone else — a menu. A parent once driven by fear can share in the joy of discovery: "look — you can have that one." A child can point the phone themselves, find a green box, and ask to try something new
instead of assuming the answer is no. And it happens in the open, in the aisle: other shoppers witness a child discover something they thought they couldn't have. No advertisement can do what that moment does.

This is what the false-green rule is *for*. Fear is only replaced by joy if green is real. Every invariant in this project — gray never guesses, photos identify while verified records decide, money never influences a determination — exists to make the green trustworthy enough to relax in front of a shelf. The mission is not just safe food. It's the feeling of safety.

## Non-negotiable principles

1. ASSIST, NOT AUTHORIZE. The app is an aid to reading labels, not a replacement. Chips display the product name so the human can catch errors. The disclaimer is prominent, permanent, and honest.
2. FALSE GREENS ARE THE ONE UNFORGIVABLE ERROR. A wrong green is worse than no app. Every failure mode must fail toward gray. Gray is always safe.
3. ALLERGEN STATUS NEVER COMES FROM PHOTOS. Photos identify products Status comes only from verified records: OFF data, manufacturer charts,  label OCR resolved to a record, or barcode-resolved ground truth.
4. GREEN REQUIRES VERIFIED ABSENCE. Missing data renders gray/unknown —never inferred "probably fine."
5. OFFLINE-FIRST. Verdicts compute on-device against a local index. Poor in-store connectivity is a design constraint, not an edge case.
6. NEVER PAYWALL SAFETY. Safety-critical accuracy is free forever. Money never influences determinations (see DECISIONS.md).
7. OPEN SOURCE / OPEN DATA. Code open; derived index stays OdbL-compatible with OFF. Community presets for diets (vegan, kosher, etc.) are user-contributed — the project takes no position on diets. ClearCart is a neutral user-defined ingredient filter, not an advocacy app.

## Launch strategy (summary)

Seattle natural-grocer wedge: PCC (10+ stores, 125k members) first, View Ridge as the covered-store experience; Town & Country and Whole Foods as transfer proof. Concentrated launch so first-run users hit covered stores — the promise must match the first thirty seconds. Instacart shoppers (~600k nationally) are the coverage workforce: mapping stores is their income side-quest. Coverage transparency on first run: the app always says what's mapped.

## The flywheels
1. Allergy families scan → captures feed the dataset → next family's scan is better. Free forever, by design.
2. The dataset grows valuable beyond its builders → non-safety constituencies (diet products, service-worker platforms, retail) license the data/API → revenue funds the foundation → sustains free-forever for allergy users.
3. Manufacturers: absent products render gray = invisible to allergy shoppers; OFF's free producer platform makes representation a ten-minute fix. They may contribute data like anyone else; they can never buy or lobby a green.
4. Coverage comes from the community itself: passive capture on every shopping trip, OFF backfill before any visit, the manufacturer flywheel for gaps. Where coverage needs accelerating, the mechanism is an operational choice funded by licensing revenue — not a constitutional dependence on any third-party workforce.

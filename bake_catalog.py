# bake_catalog.py — RN50 fp16 catalog bake
# Input: backfilled-final.json (manifest with verified barcodes + states + image paths)
# Output: clip_image.onnx (fp16, self-contained) + catalog.json (1024-dim embeddings)
import base64, json, os, torch, open_clip
from open_clip import create_model_and_transforms

model, _, prep = create_model_and_transforms('RN50', pretrained='openai'); model.eval()

# ---- export the CLIP visual tower to ONNX (fp32 temp file → fp16 final) ----
torch.onnx.export(model.visual, torch.randn(1,3,224,224), 'clip_fp32.onnx',
    input_names=['pixel_values'], output_names=['emb'],
    dynamic_axes={'pixel_values':{0:'batch'},'emb':{0:'batch'}})

import onnx
from onnx.external_data_helper import convert_model_from_external_data
from onnxconverter_common import float16
m = onnx.load('clip_fp32.onnx')
convert_model_from_external_data(m)      # forces weights into the file itself
onnx.save_model(float16.convert_float_to_float16(m, keep_io_types=True), 'clip_image.onnx')

# ---- manifest ----
ITEMS = json.load(open('backfilled-final.json'))

# ---- fetch OFF front images (skips ones already on disk) ----
import requests
from PIL import Image as PILImage
from io import BytesIO

os.makedirs('images', exist_ok=True)
UA = {'User-Agent': 'ClearCart-catalog-bake/0.1 (open-source project)'}

for it in ITEMS:
    if os.path.exists(it['image']): continue
    bc = it['barcode']
    r = requests.get(f'https://world.openfoodfacts.org/api/v2/product/{bc}.json',
                     headers=UA, timeout=30)
    if r.status_code != 200 or r.json().get('status') != 1:
        print(f'✗ {it["id"]}: barcode {bc} not found in OFF'); continue
    p = r.json()['product']
    print(f'{it["id"]}: OFF says "{p.get("product_name","?")}" | expected "{it["name"]}"')
    url = p.get('image_front_url')
    if not url: print(f'✗ {it["id"]}: no front image'); continue
    img = PILImage.open(BytesIO(requests.get(url, headers=UA, timeout=30).content)).convert('RGB')
    img.save(it['image'], 'JPEG', quality=90)
    print(f'  → saved {it["image"]}')

# ---- bake: embed each image, drop missing ones cleanly ----
out = []
for it in ITEMS:
    if not os.path.exists(it['image']):
        print(f'skip {it["id"]} — dropped, no verified image'); continue
    x = prep(PILImage.open(it['image']).convert('RGB')).unsqueeze(0)
    with torch.no_grad(): e = model.encode_image(x)
    e = torch.nn.functional.normalize(e, dim=-1)[0]
    it['emb'] = base64.b64encode(e.cpu().numpy().tobytes()).decode()
    it.pop('image'); out.append(it)

dim = len(base64.b64decode(out[0]['emb'])) // 4
json.dump({"model":"RN50/openai-fp16","dim":dim,"items":out}, open('catalog.json','w'))
print('baked', len(out), 'SKUs')

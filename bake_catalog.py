# pip install open_clip_torch torch pillow
import base64, json, torch, open_clip
from PIL import Image
from open_clip import create_model_and_transforms

model, _, prep = create_model_and_transforms('ViT-B-32', pretrained='openai'); model.eval()

# browser-side encoder (must match bake exactly — same model, same normalization)
torch.onnx.export(model.visual, torch.randn(1,3,224,224), 'clip_image.onnx',
    input_names=['pixel_values'], output_names=['emb'],
    dynamic_axes={'pixel_values':{0:'batch'},'emb':{0:'batch'}})

ITEMS = [  # ← manifest: I'll emit the full View Ridge list next turn; format:
  {"id":"brm-almond-flour","name":"BRM Super-Fine Almond Flour","barcode":"039978053817",
   "states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},
   "image":"images/brm-almond-front.jpg"},
]

out=[]
for it in ITEMS:
    x = prep(Image.open(it['image']).convert('RGB')).unsqueeze(0)
    with torch.no_grad(): e = model.encode_image(x)
    e = torch.nn.functional.normalize(e, dim=-1)[0]
    it['emb'] = base64.b64encode(e.cpu().numpy().tobytes()).decode()
    it.pop('image'); out.append(it)
json.dump({"model":"ViT-B-32/openai","items":out}, open('catalog.json','w'))
print('baked', len(out), 'SKUs')

# pip install open_clip_torch torch pillow
import base64, json, os, torch, open_clip
from PIL import Image
from open_clip import create_model_and_transforms

model, _, prep = create_model_and_transforms('RN50', pretrained='openai'); model.eval()

# browser-side encoder (must match bake exactly — same model, same normalization)
torch.onnx.export(model.visual, torch.randn(1,3,224,224), 'clip_fp32.onnx',
    input_names=['pixel_values'], output_names=['emb'],
    dynamic_axes={'pixel_values':{0:'batch'},'emb':{0:'batch'}})

import onnx
from onnxconverter_common import float16
onnx.save_model(
    float16.convert_float_to_float16(onnx.load('clip_fp32.onnx'), keep_io_types=True),
    'clip_image.onnx')


ITEMS = [
 # ---- Bay 1: baking (photo 1) ----
 {"id":"brm-yeast","name":"BRM Active Dry Yeast","barcode":"039978025463","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-yeast.jpg"},
 {"id":"brm-flax-golden","name":"BRM Golden Flaxseed Meal","barcode":"039978049407","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-flax-golden.jpg"},
 {"id":"bb-classic","name":"Birch Benders Organic Classic Pancake","barcode":"0810001560980","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/bb-classic.jpg"},
 {"id":"bb-buttermilk","name":"Birch Benders Organic Buttermilk Pancake","barcode":"0500001560522","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/bb-buttermilk.jpg"},
 {"id":"pamelas-biscuit-scone","name":"Pamela's Biscuit & Scone Mix","barcode":"093709301608","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/pamelas-biscuit-scone.jpg"},
 {"id":"brm-yellow-cake","name":"BRM GF Vanilla Yellow Cake Mix","barcode":"039978114662","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-yellow-cake.jpg"},
 {"id":"brm-choc-cake","name":"BRM GF Chocolate Cake Mix","barcode":"039978114686","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-choc-cake.jpg"},
 {"id":"brm-brownie","name":"BRM GF Brownie Mix","barcode":"039978114648","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-brownie.jpg"},
 {"id":"brm-coffee-cake","name":"BRM Cinnamon Swirl Coffee Cake Mix","barcode":"039978005040","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-coffee-cake.jpg"},
 {"id":"brm-cookie","name":"BRM GF Choc Chip Cookie Mix","barcode":"039978114679","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-cookie.jpg"},
 {"id":"brm-cornstarch","name":"BRM Cornstarch","barcode":"039978031356","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-cornstarch.jpg"},
 {"id":"ottos-cassava","name":"Otto's Cassava Flour","barcode":"086000494652","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/ottos-cassava.jpg"},
 {"id":"brm-almond-flour","name":"BRM Super-Fine Almond Flour","barcode":"039978053817","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/brm-almond-flour.jpg"},
 {"id":"brm-gf-oat","name":"BRM GF Oat Flour","barcode":"039978113771","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-gf-oat.jpg"},
 {"id":"brm-chickpea","name":"BRM GF Chickpea Flour","barcode":"039978113320","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-chickpea.jpg"},
 {"id":"brm-buckwheat","name":"BRM Organic Buckwheat Flour","barcode":"039978113023","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-buckwheat.jpg"},
 {"id":"brm-oat-flour","name":"BRM Whole Grain Oat Flour","barcode":"039978113115","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-oat-flour.jpg"},
 {"id":"brm-cornmeal","name":"BRM Organic Medium Grind Cornmeal","barcode":"039978033062","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-cornmeal.jpg"},
 {"id":"jovial-einkorn","name":"Jovial Einkorn AP Flour","barcode":"0815421014051","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/jovial-einkorn.jpg"},
 {"id":"brm-unbleached-ap","name":"BRM Unbleached White Organic AP","barcode":"039978109910","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-unbleached-ap.jpg"},
 {"id":"ka-bread","name":"King Arthur Bread Flour","barcode":"071012041053","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/ka-bread.jpg"},
 {"id":"ka-ap","name":"King Arthur Unbleached AP","barcode":"071012010509","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/ka-ap.jpg"},
 {"id":"ka-cake","name":"King Arthur Cake Flour","barcode":"071012000043","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/ka-cake.jpg"},
 # ---- Bay 2: baking continued (photo 2) ----
 {"id":"brm-classic-pancake","name":"BRM Classic Pancake Mix","barcode":"039978114624","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-classic-pancake.jpg"},
 {"id":"ka-gf-yellow","name":"King Arthur GF Yellow Cake Mix","barcode":"071012075102","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/ka-gf-yellow.jpg"},
 {"id":"brm-artisan-bread","name":"BRM Artisan Bread Flour","barcode":"039978002365","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-artisan-bread.jpg"},
 {"id":"brm-gf-cornbread","name":"BRM GF Cornbread Mix","barcode":"039978114617","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-gf-cornbread.jpg"},
 {"id":"brm-ww","name":"BRM 100% Stone Ground Whole Wheat","barcode":"039978002805","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-ww.jpg"},
 # ---- Simple Mills line (tree nut: almond) ----
 {"id":"sm-almond-pancake","name":"Simple Mills Almond Flour Pancake","barcode":"0081700001014","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/sm-almond-pancake.jpg"},
 {"id":"sm-banana-muffin","name":"Simple Mills Banana Muffin Mix","barcode":"0081700001007","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/sm-banana-muffin.jpg"},
 {"id":"sm-artisan-bread","name":"Simple Mills Artisan Bread Mix","barcode":"0081700001098","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/sm-artisan-bread.jpg"},
 {"id":"sm-brownie","name":"Simple Mills Brownie Mix","barcode":"0081700001111","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/sm-brownie.jpg"},
 # ---- Bay 4: granola/grain-free (photo 1, granola set) ----
 {"id":"np-maple-pecan","name":"Nature's Path Flax Plus Maple Pecan","barcode":"0058449001127","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/np-maple-pecan.jpg"},
 {"id":"np-heritage","name":"Nature's Path Heritage Flakes","barcode":"0058449000039","states":{"peanut":"free","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/np-heritage.jpg"},
 {"id":"puffins-pb","name":"Barbara's Puffins Peanut Butter","barcode":"0019400083012","states":{"peanut":"contains","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/puffins-pb.jpg"},
 # ---- Purely Elizabeth wall ----
 {"id":"pe-cinnamon-pb","name":"Purely Elizabeth Cinnamon Peanut Butter","barcode":"0085435000615","states":{"peanut":"contains","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/pe-cinnamon-pb.jpg"},
 {"id":"pe-vanilla-almond","name":"Purely Elizabeth Vanilla Almond Butter","barcode":"0085435000639","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/pe-vanilla-almond.jpg"},
 {"id":"pe-coconut-cashew","name":"Purely Elizabeth Coconut Cashew","barcode":"0085435000646","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/pe-coconut-cashew.jpg"},
 {"id":"pe-maple-almond","name":"Purely Elizabeth Maple Almond Butter","barcode":"0085435000608","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/pe-maple-almond.jpg"},
 {"id":"pe-cranberry-pecan","name":"Purely Elizabeth Cranberry Pecan","barcode":"0085435000622","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/pe-cranberry-pecan.jpg"},
 {"id":"pe-choc-hazelnut","name":"Purely Elizabeth Chocolate Hazelnut","barcode":"0085435000653","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/pe-choc-hazelnut.jpg"},
 # ---- Love Crunch / BRM granola ----
 {"id":"lc-darkchoc-pb","name":"Love Crunch Dark Choc Peanut Butter","barcode":"0081428300187","states":{"peanut":"contains","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/lc-darkchoc-pb.jpg"},
 {"id":"lc-honey-almond","name":"Love Crunch Honey Almond","barcode":"0081428300156","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/lc-honey-almond.jpg"},
 {"id":"lc-darkchoc-hazelnut","name":"Love Crunch Dark Choc Hazelnut","barcode":"0081428300194","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/lc-darkchoc-hazelnut.jpg"},
 {"id":"brm-peanut-granola","name":"BRM Peanut Butter Granola","barcode":"039978006486","states":{"peanut":"contains","treeNut":"free","sesame":"free","shellfish":"free"},"image":"images/brm-peanut-granola.jpg"},
 {"id":"brm-cranberry-almond","name":"BRM Cranberry Almond Granola","barcode":"039978006530","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/brm-cranberry-almond.jpg"},
 {"id":"brm-coconut-granola","name":"BRM Coconut Granola","barcode":"039978006523","states":{"peanut":"free","treeNut":"contains","sesame":"free","shellfish":"free"},"image":"images/brm-coconut-granola.jpg"},
]

out=[]
for it in ITEMS:
    if not os.path.exists(it['image']):          # ← paste this as the first line
        print(f'skip {it["id"]} — dropped, no verified image'); continue
    x = prep(Image.open(it['image']).convert('RGB')).unsqueeze(0)
    with torch.no_grad(): e = model.encode_image(x)
    e = torch.nn.functional.normalize(e, dim=-1)[0]
    it['emb'] = base64.b64encode(e.cpu().numpy().tobytes()).decode()
    it.pop('image'); out.append(it)

dim = len(base64.b64decode(out[0]['emb'])) // 4
json.dump({"model":"RN50/openai-fp16","dim":dim,"items":out}, open('catalog.json','w'))
print('baked', len(out), 'SKUs')

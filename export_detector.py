# pip install ultralytics   (dataset config ships with it — see docs.ultralytics.com/datasets/detect/sku-110k)
from ultralytics import YOLO
model = YOLO('yolov8n.pt')
# Short adaptation gets you usable dense-shelf boxes this weekend.
# For the polished model: epochs=50+, and expect a few hours on a free Colab GPU.
model.train(data='SKU-110K.yaml', epochs=5, imgsz=640, batch=16)
path = model.export(format='onnx', imgsz=640, opset=12, simplify=True)
print('exported →', path)   # rename to detector.onnx, put beside scanner.html

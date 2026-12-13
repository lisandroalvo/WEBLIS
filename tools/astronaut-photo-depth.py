# Step 2: relative depth of the reference, from Depth Anything V2 Small (Apache-2.0, huggingface.co/depth-anything),
# run locally with PyTorch; the image never leaves the machine. Weights are downloaded to the Hugging Face cache, not kept here.
# usage: python3 tools/astronaut-photo-depth.py <reference.jpg> <out.npy>   (torch, transformers, pillow)
import sys, numpy as np, torch
from PIL import Image
from transformers import AutoImageProcessor, AutoModelForDepthEstimation
src, out = sys.argv[1:3]
name = 'depth-anything/Depth-Anything-V2-Small-hf'
proc = AutoImageProcessor.from_pretrained(name); model = AutoModelForDepthEstimation.from_pretrained(name).eval()
im = Image.open(src).convert('RGB')
res = []
for size in (518, 882):          # two scales: the coarse one holds the volumes, the fine one the folds
    inp = proc(images=im, return_tensors='pt', size={'height': size, 'width': size * 3 // 4 // 14 * 14})
    with torch.no_grad(): d = model(**inp).predicted_depth
    d = torch.nn.functional.interpolate(d[None], size=im.size[::-1], mode='bicubic', align_corners=False)[0, 0].numpy()
    res.append(d)
np.save(out, np.stack(res))
print('ok', [ (r.min(), r.max()) for r in res])

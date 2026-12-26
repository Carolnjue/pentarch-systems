# Renders each sheet of the screenshot variant through LibreOffice (PDF) and crops the pages into PNGs.
import subprocess, os, shutil, sys
from PIL import Image, ImageChops
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = sys.argv[1]; TMP = '/tmp/duka-shots'
shutil.rmtree(TMP, ignore_errors=True); os.makedirs(TMP)
subprocess.run([sys.executable, os.path.join(HERE, 'build_workbook.py'), f'{TMP}/shots.xlsx', '--shots'], check=True, capture_output=True)
subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', TMP, f'{TMP}/shots.xlsx'], check=True, capture_output=True, timeout=300)
subprocess.run(['pdftoppm', '-png', '-r', '150', f'{TMP}/shots.pdf', f'{TMP}/p'], check=True)
NAMES = ['start-here', 'items', 'stock-in', 'daily-sales', 'offers', 'loyalty', 'credit-customers', 'expenses', 'summary', 'dashboard']
pages = sorted(x for x in os.listdir(TMP) if x.startswith('p-') and x.endswith('.png'))
assert len(pages) == len(NAMES), pages
for name, pg in zip(NAMES, pages):
    im = Image.open(f'{TMP}/{pg}').convert('RGB'); w, h = im.size
    body = im
    diff = ImageChops.difference(body, Image.new('RGB', body.size, (255, 255, 255))); box = diff.getbbox()
    pad = 24; box = (max(0, box[0] - pad), max(0, box[1] - pad), min(w, box[2] + pad), min(body.size[1], box[3] + pad))
    out = body.crop(box)
    if out.size[0] > 1800: out = out.resize((1800, int(out.size[1] * 1800 / out.size[0])), Image.LANCZOS)
    out.save(f'{OUT}/{name}.png', optimize=True); print(name, out.size)

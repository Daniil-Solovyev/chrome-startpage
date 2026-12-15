"""Generate the extension's small geometric folder icons (Pillow)."""
from pathlib import Path
from PIL import Image, ImageDraw

target = Path(__file__).resolve().parents[1] / 'public' / 'icons'
target.mkdir(parents=True, exist_ok=True)
image = Image.new('RGBA', (512, 512))
draw = ImageDraw.Draw(image)
draw.rounded_rectangle((4, 4, 508, 508), radius=112, fill='#25395f')
draw.rounded_rectangle((96, 153, 260, 260), radius=25, fill='#b7caff')
draw.rounded_rectangle((96, 188, 418, 371), radius=26, fill='#80a4f1')
draw.rounded_rectangle((96, 222, 418, 380), radius=25, fill='#a4bcf5')
draw.line((116, 226, 398, 226), fill='#d5e1ff', width=5)
for size in (16, 48, 128):
    image.resize((size, size), Image.Resampling.LANCZOS).save(target / f'icon{size}.png')

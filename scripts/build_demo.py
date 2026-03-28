#!/usr/bin/env python3
import json
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / 'boxtape' / 'samples' / 'liteparse' / 'report.json'
OUT = ROOT / 'data' / 'demo.json'

source = json.loads(SOURCE.read_text())
page = source['pages'][0]
base_items = []
for idx, item in enumerate(page['textItems'][:180]):
    text = (item.get('text') or '').strip()
    if not text:
        continue
    base_items.append({
        'id': f'box-{idx}',
        'text': text,
        'x': round(item['x'], 2),
        'y': round(item['y'], 2),
        'width': round(item['width'], 2),
        'height': round(item['height'], 2),
    })

ref = deepcopy(base_items)

glm = []
for i, item in enumerate(base_items):
    clone = deepcopy(item)
    if 20 <= i <= 40:
        clone['x'] += 4.0
        clone['y'] += 2.0
    if i % 17 == 0:
        clone['text'] = clone['text'].replace('Executive', 'Exec.')
    if i % 29 == 0:
        clone['width'] += 6.0
    glm.append(clone)

glm = [item for i, item in enumerate(glm) if i not in {9, 10, 11, 44, 45}]

paddle = []
for i, item in enumerate(base_items):
    clone = deepcopy(item)
    if i % 13 == 0:
        clone['text'] = clone['text'].replace('The', 'Th3').replace('and', '&')
    if 70 <= i <= 95:
        clone['y'] += 3.5
    if i in {2, 3, 4}:
        clone['text'] = clone['text'].replace('Assessment', 'Assess-')
    paddle.append(clone)

paddle = [item for i, item in enumerate(paddle) if i not in {54, 55, 56, 101, 102, 103, 104}]

arena = {
    'page': {
        'width': page['width'],
        'height': page['height'],
        'sourceImage': '../../boxtape/samples/liteparse/page_1.png',
        'label': 'Container Damage Assessment report page 1'
    },
    'models': [
        {
            'id': 'liteparse-reference',
            'label': 'LiteParse reference',
            'tagline': 'Clean grounding baseline from the source fixture',
            'score': 95,
            'metrics': {'grounding': 97, 'readingOrder': 94, 'smallText': 93, 'structure': 96},
            'items': ref,
        },
        {
            'id': 'glm-ocr-sim',
            'label': 'GLM-OCR sim',
            'tagline': 'Looks good in text, drifts when you inspect regions',
            'score': 88,
            'metrics': {'grounding': 84, 'readingOrder': 91, 'smallText': 87, 'structure': 89},
            'items': glm,
        },
        {
            'id': 'paddleocr-vl-sim',
            'label': 'PaddleOCR-VL sim',
            'tagline': 'Strong overall, but fragments a few structural regions',
            'score': 86,
            'metrics': {'grounding': 89, 'readingOrder': 85, 'smallText': 83, 'structure': 86},
            'items': paddle,
        },
    ]
}

OUT.write_text(json.dumps(arena, indent=2))
print(f'wrote {OUT}')

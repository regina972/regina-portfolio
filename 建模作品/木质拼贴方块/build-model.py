"""Build a self-contained glTF 2.0 model of sixteen modular sticker cubes."""

import json
import math
import struct
from pathlib import Path


ROOT = Path(__file__).resolve().parent
OUTPUT = ROOT / '16个木质拼贴方块.glb'
SIDES = [
    ('front', (0, 0, 1), (1, 0, 0), (0, 1, 0), 'face-3.jpg'),
    ('back', (0, 0, -1), (-1, 0, 0), (0, 1, 0), 'face-4.jpg'),
    ('right', (1, 0, 0), (0, 0, -1), (0, 1, 0), 'face-1.jpg'),
    ('left', (-1, 0, 0), (0, 0, 1), (0, 1, 0), 'face-2.jpg'),
    ('top', (0, 1, 0), (1, 0, 0), (0, 0, -1), 'face-5.jpg'),
    ('bottom', (0, -1, 0), (1, 0, 0), (0, 0, 1), 'face-6.jpg'),
]

gltf = {
    'asset': {'version': '2.0', 'generator': 'Procedural sixteen-cube sticker model'},
    'scene': 0,
    'scenes': [{'name': '4 × 4 complete composition', 'nodes': list(range(16))}],
    'nodes': [], 'meshes': [], 'materials': [], 'samplers': [], 'textures': [],
    'images': [], 'buffers': [], 'bufferViews': [], 'accessors': []
}
binary = bytearray()


def view(data, target=None):
    while len(binary) % 4:
        binary.append(0)
    offset = len(binary)
    binary.extend(data)
    result = {'buffer': 0, 'byteOffset': offset, 'byteLength': len(data)}
    if target is not None:
        result['target'] = target
    gltf['bufferViews'].append(result)
    return len(gltf['bufferViews']) - 1


def accessor(values, component_type, kind, target, minimum=None, maximum=None):
    sizes = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    fmt = {5123: 'H', 5126: 'f'}[component_type]
    packed = struct.pack('<' + fmt * len(values), *values)
    result = {
        'bufferView': view(packed, target), 'componentType': component_type,
        'count': len(values) // sizes[kind], 'type': kind
    }
    if minimum is not None:
        result['min'] = minimum
        result['max'] = maximum
    gltf['accessors'].append(result)
    return len(gltf['accessors']) - 1


def position_accessor(values):
    triplets = list(zip(*(iter(values),) * 3))
    return accessor(values, 5126, 'VEC3', 34962,
                    [min(v[i] for v in triplets) for i in range(3)],
                    [max(v[i] for v in triplets) for i in range(3)])


def point(normal, right, up, u, v, depth):
    return [normal[i] * depth + right[i] * u + up[i] * v for i in range(3)]


# A subdivided, gently rounded wooden block. The same geometry is shared by all nodes.
wood_positions, wood_normals, wood_colors, wood_indices = [], [], [], []
segments, half, bevel = 12, .5, .045
for _, normal, right, up, _ in SIDES:
    first = len(wood_positions) // 3
    for row in range(segments + 1):
        v = -half + row / segments
        for column in range(segments + 1):
            u = -half + column / segments
            p = point(normal, right, up, u, v, half)
            q = [max(-half + bevel, min(half - bevel, coordinate)) for coordinate in p]
            delta = [p[i] - q[i] for i in range(3)]
            magnitude = math.sqrt(sum(value * value for value in delta))
            surface_normal = [value / magnitude for value in delta]
            rounded = [q[i] + surface_normal[i] * bevel for i in range(3)]
            wood_positions.extend(rounded)
            wood_normals.extend(surface_normal)
            grain = .91 + .07 * math.sin(u * 53 + 2.4 * math.sin(v * 13))
            wood_colors.extend([grain, grain * .96, grain * .89, 1])
    for row in range(segments):
        for column in range(segments):
            a = first + row * (segments + 1) + column
            b, c, d = a + 1, a + segments + 2, a + segments + 1
            wood_indices.extend([a, b, c, a, c, d])

wood_primitive = {
    'attributes': {
        'POSITION': position_accessor(wood_positions),
        'NORMAL': accessor(wood_normals, 5126, 'VEC3', 34962),
        'COLOR_0': accessor(wood_colors, 5126, 'VEC4', 34962)
    },
    'indices': accessor(wood_indices, 5123, 'SCALAR', 34963),
    'material': 0
}
gltf['materials'].append({
    'name': 'warm matte wood',
    'pbrMetallicRoughness': {
        'baseColorFactor': [.73, .52, .33, 1], 'metallicFactor': 0,
        'roughnessFactor': .9
    }
})
gltf['samplers'].append({'magFilter': 9729, 'minFilter': 9729, 'wrapS': 33071, 'wrapT': 33071})

sticker_geometry = []
sticker_indices = accessor([0, 1, 2, 0, 2, 3], 5123, 'SCALAR', 34963)
for side_index, (name, normal, right, up, image_name) in enumerate(SIDES):
    positions, normals = [], []
    for u, v in [(-.445, -.445), (.445, -.445), (.445, .445), (-.445, .445)]:
        positions.extend(point(normal, right, up, u, v, .503))
        normals.extend(normal)
    sticker_geometry.append((position_accessor(positions), accessor(normals, 5126, 'VEC3', 34962)))
    gltf['images'].append({'name': image_name, 'mimeType': 'image/jpeg', 'bufferView': view((ROOT / image_name).read_bytes())})
    gltf['textures'].append({'sampler': 0, 'source': side_index})
    gltf['materials'].append({
        'name': f'{name} sticker: {image_name}',
        'pbrMetallicRoughness': {
            'baseColorTexture': {'index': side_index},
            'metallicFactor': 0, 'roughnessFactor': .82
        }
    })

for row in range(4):
    for column in range(4):
        # glTF's texture origin is the upper left; each cube receives one grid cell.
        inset = .004
        u0, u1 = column / 4 + inset, (column + 1) / 4 - inset
        v0, v1 = row / 4 + inset, (row + 1) / 4 - inset
        uv = accessor([u0, v1, u1, v1, u1, v0, u0, v0], 5126, 'VEC2', 34962)
        primitives = [wood_primitive]
        for side_index, (positions, normals) in enumerate(sticker_geometry):
            primitives.append({
                'attributes': {'POSITION': positions, 'NORMAL': normals, 'TEXCOORD_0': uv},
                'indices': sticker_indices,
                'material': side_index + 1
            })
        gltf['meshes'].append({'name': f'block {row + 1}-{column + 1}', 'primitives': primitives})
        gltf['nodes'].append({
            'name': f'block {row + 1}-{column + 1} — rotate independently',
            'mesh': row * 4 + column,
            'translation': [(column - 1.5) * 1.035, (1.5 - row) * 1.035, 0]
        })

while len(binary) % 4:
    binary.append(0)
gltf['buffers'].append({'byteLength': len(binary)})
json_chunk = json.dumps(gltf, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
json_chunk += b' ' * (-len(json_chunk) % 4)
total_length = 12 + 8 + len(json_chunk) + 8 + len(binary)
with OUTPUT.open('wb') as output:
    output.write(struct.pack('<4sII', b'glTF', 2, total_length))
    output.write(struct.pack('<I4s', len(json_chunk), b'JSON'))
    output.write(json_chunk)
    output.write(struct.pack('<I4s', len(binary), b'BIN\0'))
    output.write(binary)
print(f'Built {OUTPUT.name}: {len(gltf["nodes"])} independently rotatable blocks, {len(binary):,} texture and geometry bytes')

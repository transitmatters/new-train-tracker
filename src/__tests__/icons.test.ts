import { readFileSync } from 'fs';
import { join } from 'path';

// index.html and manifest.json refer to icons by URL, so nothing in the build notices when a
// file they point at is moved or deleted. It just 404s in production.
const root = join(__dirname, '../..');

// A PNG's width and height are big-endian uint32s at byte offsets 16 and 20.
const pngSize = (url: string) => {
    const png = readFileSync(join(root, 'public', url));
    return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
};

describe('app icons', () => {
    test.each(['icon', 'apple-touch-icon'])('index.html rel="%s" points at a real file', (rel) => {
        const html = new DOMParser().parseFromString(
            readFileSync(join(root, 'index.html'), 'utf8'),
            'text/html'
        );
        const href = html.querySelector(`link[rel="${rel}"]`)?.getAttribute('href');

        expect(href).toBeTruthy();
        expect(pngSize(href!)).toBe('512x512');
    });

    test('manifest icons exist at their declared sizes, including those Chrome needs to install', () => {
        const { icons } = JSON.parse(readFileSync(join(root, 'public/manifest.json'), 'utf8'));
        const declared = icons.map((icon: { sizes: string }) => icon.sizes);

        expect(icons.map((icon: { src: string }) => pngSize(icon.src))).toEqual(declared);
        expect(declared).toEqual(expect.arrayContaining(['192x192', '512x512']));
    });
});

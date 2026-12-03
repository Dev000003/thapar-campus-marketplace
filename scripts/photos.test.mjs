import test from 'node:test';
import assert from 'node:assert/strict';
import {validatePhoto} from '../lib/photo-validation.mjs';
import {readFile} from 'node:fs/promises';
test('actual bundled WebP accepted; spoofed, empty, oversized and SVG rejected', async()=>{
 await validatePhoto(new File([await readFile('public/catalog/books.webp')], 'books.webp', {type:'image/webp'}));
 for (const f of [new File(['not an image payload'], 'a.png', {type:'image/png'}),new File([], 'a.jpg', {type:'image/jpeg'}),new File([new Uint8Array(5242881)], 'a.webp', {type:'image/webp'}),new File(['<svg></svg>'], 'a.svg', {type:'image/svg+xml'})]) await assert.rejects(validatePhoto(f));
});

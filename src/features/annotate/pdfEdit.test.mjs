// node src/features/annotate/pdfEdit.test.mjs  — checks index handling in applyEdits (rotate/delete/stamp)
import assert from 'node:assert/strict'
import { PDFDocument } from 'pdf-lib'
import { applyEdits } from './pdfEdit.js'

const src = await PDFDocument.create()
for (let i = 0; i < 3; i++) src.addPage([400, 600])
const bytes = await src.save()

const out = await applyEdits(bytes, {
  annotations: [
    { page: 0, type: 'text', text: 'hello', x: 50, y: 50, size: 12, color: '#ff0000' },
    { page: 2, type: 'pen', points: [[0, 0], [10, 10]], width: 2, color: '#00ff00' },
    { page: 2, type: 'highlight', x: 10, y: 10, w: 50, h: 20, color: '#ffff00', opacity: 0.5 },
  ],
  rotations: { 2: 90 },
  deleted: [1], // must not shift the page-2 rotation onto the wrong page
})

const res = await PDFDocument.load(out)
assert.equal(res.getPageCount(), 2, 'one page should have been removed')
assert.equal(res.getPage(0).getRotation().angle, 0, 'page 0 untouched')
assert.equal(res.getPage(1).getRotation().angle, 90, 'original page 2 keeps its rotation after the delete')
assert.deepEqual(res.getPage(1).getSize(), { width: 400, height: 600 })

await assert.rejects(() => applyEdits(bytes, { deleted: [0, 1, 2] }), /every page/)

console.log('ok')

# Edison 1-min — GitHub Actions render

Isi repo ini = proyek Remotion Edison (tanpa node_modules — di-install runner).

## Cara pakai
1. Buat repo GitHub baru (akun DXVZL), push isi folder ini ke branch main.
2. Buka tab Actions -> "Render Edison 1min" -> Run workflow.
3. 6 job paralel, tiap job render 300 frame (chunk 0-5).
4. Job `stitch` menggabungkan 6 chunk jadi `edison-1min.mp4` (artifact `edison-1min`).
5. Download artifact, kirim ke Administrator untuk QA + mux VO/subs.

## Catatan
- Render video saja (tanpa audio/subtitle — mux dikerjakan terpisah).
- `--gl=swangle` wajib (software GL, tanpa display).
- Estimasi tiap chunk: 300 frame di runner 2-core. Kalau timeout, kecilkan chunk (ubah matrix + rumus frame).
- Aset Kenney .glb TIDAK ikut repo (by design — `public/` kosong, dunia 100% prosedural, 404 di-catch).

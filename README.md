# TakarRAB v1.0

Penyusun RAB bahan SPPG dari takaran per porsi. © 2026 anton_tubagus

## Pasang di Netlify
Seret folder ini (atau file zip-nya) ke https://app.netlify.com/drop. Tidak perlu server; data tersimpan di browser perangkat.

## Cara kerja hitungan
- Tiap bahan punya **qty total** dan **takaran per porsi** (porsi besar & kecil). Isi salah satu, yang lain dihitung.
- Qty = (takaran besar × PM besar + takaran kecil × PM kecil) × (1 + cadangan) ÷ isi per satuan, dibulatkan ke atas.
- Saat PM berubah: bahan "Ikut PM" menyesuaikan qty; bahan "Tetap" menjaga qty dan takaran per porsinya yang berubah.
- Porsi kecil otomatis = standar porsi kecil ÷ standar porsi besar Juknis MBG 2026 (rata-rata tertimbang PM),
  1 pcs per PM untuk bahan per pcs, atau perbandingan anggaran (8.000 : 10.000) untuk bahan lain.
- Pagu = PM besar × anggaran porsi besar + PM kecil × anggaran porsi kecil.
- Cek standar porsi: berat bersih per porsi ÷ standar Juknis, dijumlah per kelompok pangan, toleransi ±10%.

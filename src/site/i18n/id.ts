// The site's Indonesian text, written from en.ts.

import type { Key, Strings } from "./types.ts";

export const strings: Strings = {
  // ---- document ----
  title: "SignThis — tanda tangani hanya yang Anda lihat",
  description:
    "SignThis adalah halaman penandatanganan untuk akun smart contract Ethereum yang penanda tangannya berupa kunci sandi. Halaman ini menampilkan setiap bagian dari apa yang ditandatangani, menyusun challenge sendiri, dan hanya menandatangani challenge itu.",
  skip: "Langsung ke konten",
  navDemo: "Demo",
  navSecurity: "Keamanan",
  navVersions: "Versi",
  navDevelopers: "Pengembang",
  navDocs: "Spesifikasi",
  language: "Bahasa",
  noscript: "Demo dan daftar versi memerlukan JavaScript. Bagian lain halaman ini tetap berfungsi tanpa JavaScript.",

  // ---- the homepage ----
  heroTitle: "Lihat apa yang Anda tanda tangani. **Tanda tangani itu saja.**",
  heroHint: "Coba ubah satu digit, sidik jarinya ikut berubah.",
  heroTry: "Coba menandatangani",
  heroDevelopers: "Untuk pengembang",
  slipLabel: "Contoh. Tidak menandatangani apa pun.",
  slipAction: "Kirim token",
  slipAmount: "Jumlah",
  slipLess: "Kurangi satu satuan",
  slipMore: "Tambah satu satuan",
  slipUnit: "dalam satuan terkecil token",
  slipTo: "Ke",
  slipFlip: "Ubah satu karakter",
  slipToken: "Token",
  slipClaim: "Kata pihak peminta: “{claim}”",
  slipUnchecked: "belum diperiksa",
  slipDiffers: "berbeda dari yang ditandatangani",
  slipFingerprint: "Sidik jari",
  slipWas: "sebelumnya {fingerprint}",
  slipReset: "Kembalikan",
  slipAnnounce: "Sidik jari baru: {fingerprint}",
  slipInvalid: "Tidak ada sidik jari: jumlahnya bukan bilangan bulat yang valid.",
  statement: "Halaman menampilkan setiap bagian, **menyusun sendiri byte-nya**, dan hanya menandatangani itu.",
  hashLine: "Dinamai dengan hash-nya sendiri, jadi dompet bisa memeriksanya sebelum membukanya.",
  hashHow: "Cara memeriksa",
  airLine: "AirKeys: ponsel yang tidak pernah online menandatangani lewat kamera, dengan kode seperti ini.",
  codeAlt: "Lumen Code yang membawa teks “{text}”",
  ownDemo: "demo",
  ownSite:
    "Ini bukan situs resmi SignThis. Ini penerapan milik {rpId} sendiri dan menandatangani dengan kunci sandi {rpId}. Situs resmi:",
  ownHere: "situs ini",
  ownHereLine:
    "Situs ini adalah penerapan milik {rpId} sendiri, jadi menandatangani di sini memakai kunci sandi {rpId}. Untuk menandatangani bagi domain lain:",
  ownLine:
    "Kunci sandi milik satu domain, yaitu `rpId`-nya, dan hanya halaman di domain itu yang bisa memintanya menandatangani. Untuk akun sungguhan, gunakan domain yang Anda kendalikan:",
  ownDeploy: "Domain Anda sendiri",
  ownDeployNote: ": pasang halaman di sana.",
  ownExtension: "Ekstensi Chrome",
  ownExtensionNote: " (dibangun dari repositori ini): secara bawaan memakai `getvela.app` milik Vela Wallet, dan menerima domain apa pun yang Anda kendalikan.",
  cardSpec: "Permintaan, resep, jawaban",
  cardChannels: "URL, postMessage, Lumen Code",
  cardDeploy: "Publikasi, integritas, ancaman",
  cardExamples: "Operasi dompet nyata",
  cardTokens: "Jaringan dan token yang dikenal halaman",
  cardVersions: "Setiap versi menurut hash-nya",

  // ---- the security page ----
  securityLead: "Apa yang ditampilkan halaman tanda tangan, apa yang dicegahnya dan apa yang tidak, dan cara memeriksa sebuah versi sendiri.",

  // ---- fact or claim ----
  factTitle: "Fakta dan klaim",
  factLead: "Setiap nama di layar diberi tanda asalnya. Klaim tidak termasuk dalam apa yang ditandatangani.",
  tagSigned: "ditandatangani",
  tagPage: "halaman",
  tagClaim: "klaim",
  factSignedTitle: "Fakta: bagian dari apa yang Anda tanda tangani",
  factSigned:
    "Nama tipe EIP-712, nama field, domain, dan setiap nilai masuk ke dalam hash yang membentuk challenge. Ubah satu saja, dan kontrak akan menolak tanda tangannya.",
  factPageTitle: "Fakta: dihitung oleh halaman",
  factPageExample: "Transfer {amount} ({base} dalam satuan dasar) token {token} ke alamat {to}",
  factPage:
    "Halaman menguraikan sendiri byte yang ditandatangani dan menjelaskan apa yang dilakukannya. Halaman mengenali panggilan dari strukturnya, dan menyebut nama token atau jaringan hanya dari tabel bawaan halaman, berdasarkan chain dan alamat yang ditandatangani.",
  factClaimTitle: "Klaim: kata pihak peminta",
  factClaim:
    "Apa pun yang dikatakan pihak peminta dengan kata-katanya sendiri, misalnya namanya sendiri atau “25 USDC”. Ditampilkan agar bisa Anda baca, tidak pernah diperiksa dan tidak pernah ditandatangani.",
  factOpaque:
    "Nilai yang bisa menyembunyikan isi, seperti literal `bytes` yang panjang, ditandai **tak terbaca** dan dihitung jumlahnya, dan menandatanganinya memerlukan satu konfirmasi lagi.",

  // ---- threats (DEPLOY.md §3) ----
  threatsTitle: "Apa yang dilindungi, dan apa yang tidak",
  threatsLead:
    "Ini adalah baris-baris tabel ancaman dalam [dokumen penerapan](doc:deploy). Sebuah halaman tidak bisa menunjukkan bahwa dirinya tidak diganti, jadi pemeriksaannya harus dilakukan dari luar halaman: lihat di bawah.",
  thThreat: "Ancaman",
  thDefence: "Pertahanan",
  thRemains: "Yang tersisa",
  none: "Tidak ada",
  t1: "Dependensi yang diracuni",
  d1: "Tidak ada dependensi saat runtime. Proses build hanya bergantung pada Bun.",
  r1: "Bun itu sendiri. Build yang dapat direproduksi dan build ulang secara independen dapat menemukannya.",
  t2: "File diganti di server",
  d2: "Versi yang dinamai menurut hash-nya, Subresource Integrity, dan pihak peminta sebaiknya memeriksa nilai `H` sebelum membuka halaman.",
  r2:
    "Browser mengambil halaman lagi setelah pemeriksaan itu, dan penerapan web tidak bisa mendeteksi penukaran di antaranya. Ekstensi browser, yang byte-nya tetap sejak dipasang, tidak terkena masalah ini.",
  t3: "Domain diambil alih",
  r3:
    "Pemilik baru bisa menyajikan halaman apa pun dan meminta kunci sandi untuk rpId tersebut menandatangani. Untuk akun bernilai tinggi, solusinya adalah rpId pada domain yang Anda kendalikan, lewat penerapan Anda sendiri atau ekstensi browser.",
  t4: "Yang ditampilkan bukan yang ditandatangani",
  d4: "Halaman menyusun challenge dari nilai yang persis sama dengan yang ditampilkannya.",
  t5: "Ditampilkan tetapi tidak dipahami",
  d5: "Penanda tak terbaca, dan bentuk yang dikenali dan dijelaskan oleh halaman.",
  r5:
    "Bentuk yang tidak dikenali ditampilkan utuh tetapi tidak dijelaskan, dan nilai tak terbaca hanya ditandai, tidak diuraikan. Anda bisa bertanya kepada layanan penjelas.",
  t6: "Situs phishing memakai halaman asli",
  d6: "Halaman menampilkan konten yang ditandatangani dan asal (origin) yang diverifikasi browser.",
  r6: "Seseorang tetap bisa menyetujui transaksi berbahaya yang sudah ditampilkan dengan jelas.",
  t7: "Aplikasi lain mendaftarkan skema `signthis-<app>` yang sama",
  d7: "Pihak peminta memverifikasi setiap jawaban.",
  r7: "Aplikasi itu bisa mencegat jawaban, sehingga pihak peminta menunggu sia-sia. Aplikasi itu tidak bisa memalsukan jawaban.",
  t8: "Halaman yang disisipi kode mengirim data keluar",
  d8: "Kebijakan halaman melarang setiap permintaan jaringan, dan kebijakan itu termasuk dalam byte yang dihitung hash-nya.",
  t9: "Halaman palsu meminta AirKeys menandatangani",
  d9: "Kunci tidak pernah menyentuh jaringan. Ponsel menampilkan rpId dan digit pertama dari hash.",
  r9: "AirKeys menandatangani hash yang tidak bisa dibacanya, jadi halaman yang berkomunikasi dengannya harus versi yang Anda percayai.",

  // ---- demo ----
  demoTitle: "Demo: situs ini berperan sebagai dompet dan membuka halaman penandatanganan yang asli",
  demoTransfer: "Tanda tangani transfer token",
  demoSignin: "Masuk",
  demoCreate: "Buat kunci sandi demo",
  demoNote: "Ini demo: tidak ada yang dikirim ke chain mana pun, dan kunci sandinya bukan untuk akun sungguhan.",
  demoNoteOwn:
    "Ini demo: tidak ada yang dikirim ke chain mana pun. Kunci sandi yang dibuat di sini adalah kunci sandi sungguhan milik {rpId}.",
  demoCreateNote: "Belum punya kunci sandi untuk {rpId}?",
  demoVersionLabel: "Halaman penandatanganan",
  demoChecking: "Mengambil {url} dan menghitung SHA-256…",
  demoHashOk: "Halaman tanda tangan sudah diperiksa: ini versi yang diterima demo ini.",
  demoHashBad: "SHA-256 dari halaman yang diambil adalah {got}, bukan `H`. Demo tidak akan membukanya.",
  demoHashError: "Tidak bisa mengambil halaman penandatanganan: {error}",
  demoNoVersion: "File `releases.json` tidak mencantumkan versi yang bisa menandatangani, jadi tidak ada yang bisa dibuka oleh demo.",
  demoStepRequest: "Permintaan",
  demoExpect: "Situs ini menghitung challenge sendiri dan mengirimkannya sebagai `expect`:",
  demoRequestJson: "JSON permintaan",
  demoStepPage: "Halaman penandatanganan",
  demoWaiting: "Halaman penandatanganan terbuka di jendelanya sendiri. Baca isinya, lalu tanda tangani atau tolak di sana.",
  demoBlocked: "Browser memblokir jendela itu. Izinkan pop-up untuk situs ini, lalu coba lagi.",
  demoClosed: "Jendela penandatanganan tertutup tanpa jawaban.",
  demoAnswered: "Halaman penandatanganan sudah menjawab, lalu situs ini menutup jendelanya.",
  demoStepAnswer: "Jawaban, dan apa yang diperiksa situs ini",
  demoAnswerJson: "JSON jawaban",
  demoSigned: "Ditandatangani.",
  demoCreated: "Kunci sandi telah dibuat: {id}",
  demoError: "Dijawab dengan kesalahan `{code}`.",
  demoAllPass: "Semua pemeriksaan lolos.",
  demoSomeFail: "Ada pemeriksaan yang gagal: dompet akan membuang jawaban ini.",
  pass: "lolos",
  fail: "gagal",
  skipped: "tidak diperiksa",
  chkVersion: "Jawaban adalah versi 1",
  chkId: "Nilai `id` milik permintaan yang tertunda",
  chkRequestHash: "Nilai `requestHash` adalah SHA-256 dari byte permintaan yang dikirim situs ini",
  chkChallenge: "Challenge yang ditandatangani adalah challenge yang dihitung situs ini",
  chkType: "Nilai `clientDataJSON.type` adalah {type}",
  chkOrigin: "Nilai `clientDataJSON.origin` adalah halaman penandatanganan yang diterima situs ini",
  chkRpId: "Nilai `authenticatorData` diawali SHA-256 dari rpId",
  chkUv: "Flag verifikasi pengguna aktif",
  chkSignature: "Tanda tangan terverifikasi dengan kunci publik milik kunci sandi",
  chkSignatureUnknown: "Situs ini tidak mengetahui kunci publik kunci sandi ini. Situs ini baru mengetahuinya saat Anda membuat kunci sandi di sini.",
  chkKey: "Kunci di dalam atestasi sama dengan `publicKey` pada jawaban",
  chkShape: "Jawaban memiliki bentuk yang ditetapkan spesifikasi",

  // ---- versions (DEPLOY.md §1.2) ----
  versionsTitle: "Versi",
  versionsLead:
    "Satu versi terdiri dari tiga file di bawah `b/<H>/`, dengan `H` adalah SHA-256 dari `sign.html`. Versi yang sudah dipublikasikan tidak pernah berubah. Tidak ada alamat untuk “terbaru”: dompet menyebutkan versi yang dibukanya.",
  versionsLoading: "Membaca `releases.json`…",
  versionsError: "Tidak bisa membaca `releases.json`: {error}",
  versionsEmpty: "Belum ada versi yang dipublikasikan.",
  colVersion: "Versi `H`",
  colDate: "Tanggal",
  colSource: "Commit sumber",
  colStatus: "Status",
  statusValid: "tidak dicabut",
  statusRevoked: "dicabut",
  dirty: "build berisi perubahan yang belum di-commit",
  unknown: "tidak diketahui",
  openVersion: "Buka",
  hashHere: "Hitung hash di sini",
  hashHereOk: "SHA-256 cocok dengan `H`",
  hashHereBad: "SHA-256 adalah {got}",
  verifyTitle: "Periksa sendiri sebuah versi",
  verifyLead: "Dari situs ini, Anda hanya memerlukan file-filenya.",
  verify1Title: "Hitung hash sign.html",
  verify1: "Unduh `b/<H>/sign.html` dan hitung SHA-256 file tersebut. Hasilnya harus sama dengan `H`.",
  verify2Title: "SRI mengunci sisanya",
  verify2:
    "File `sign.html` memuat satu-satunya skrip dan satu-satunya stylesheet miliknya dengan `integrity=\"sha256-…\"`. Browser tidak menjalankan apa pun yang hash-nya berbeda, dan kebijakan halaman itu sendiri melarang setiap permintaan jaringan.",
  verify3Title: "Build ulang dari sumber",
  verify3:
    "Build ini dapat direproduksi: commit sumber yang sama, di-build dengan `bun run build.ts` dan Bun {bun}, menghasilkan `H` yang sama di mesin mana pun. Kode sumbernya belum dipublikasikan; setelah dipublikasikan, build ulang menjadi pemeriksaan ketiga yang bisa dilakukan siapa pun.",
  verifyHere: "Tombol “Hitung hash di sini” menjalankan kode yang disajikan situs ini. Perintah di atas tidak.",
  siteNoThirdParty: "File yang disajikan situs ini tidak memuat apa pun dari server lain.",

  // ---- the developers page ----
  devTitle: "Integrasi",
  devLead:
    "Dompet Anda sudah menghitung challenge yang akan diperiksa kontraknya. Kirimkan ke halaman penandatanganan resep challenge tersebut dan nilai yang Anda harapkan.",
  devOwn:
    "signthis.dev adalah demonstrasi. Untuk akun sungguhan, [pasang halaman di domain Anda sendiri](doc:deploy), atau bangun ekstensi Chrome dari repositori ini lalu muat: secara bawaan memakai `getvela.app` milik Vela Wallet, dan menerima domain apa pun yang Anda kendalikan sebagai `rpId`. Kunci sandi hanya bisa dipakai oleh halaman di domain tempatnya terdaftar.",
  ruleLabel: "Aturannya",
  rule:
    "Permintaan menyebutkan dari apa challenge disusun. Halaman menampilkan setiap bagiannya, menyusun challenge sendiri, dan hanya menandatangani challenge itu.",
  devForTitle: "Untuk",
  devFor:
    "Dompet dan aplikasi dengan akun smart contract Ethereum yang ditandatangani menggunakan kunci sandi. Halaman ini tidak mengenal akun maupun algoritma tanda tangan apa pun: semuanya datang di dalam permintaan.",
  dev1Title: "Tulis permintaan",
  dev1:
    "Resep menyebutkan dari apa challenge disusun; `expect` adalah challenge yang Anda hitung. Contoh di sini adalah masuk dengan challenge berupa teks.",
  dev2Title: "Kirim",
  dev2:
    "Buka halaman dengan `#ch=post`, tunggu `ready`, lalu kirim permintaan sebagai string. Aplikasi native justru menaruhnya di alamat: `#r=<base64url(request)>`.",
  dev3Title: "Baca jawaban",
  dev3: "Jawaban membawa `id` permintaan, SHA-256 dari byte permintaan, dan output autentikator, tanpa diubah.",
  dev4Title: "Verifikasi",
  dev4: "Jawaban bisa dipalsukan atau diubah di perjalanan. Sebelum menggunakannya, periksa bahwa:",
  devCheck1: "`id` masih tertunda, dan `requestHash` cocok dengan permintaannya;",
  devCheck2: "`clientDataJSON.challenge` adalah challenge yang Anda hitung, dan `type` adalah `webauthn.get` atau `webauthn.create`;",
  devCheck3: "`authenticatorData` diawali SHA-256 dari rpId dan memiliki flag UV;",
  devCheck4: "`clientDataJSON.origin` adalah halaman penandatanganan yang Anda terima;",
  devCheck5: "tanda tangan terverifikasi untuk salah satu kunci akun.",
  docsTitle: "Spesifikasi",
  docsLanguages: "Dokumen ditulis dalam bahasa Inggris dan bahasa Tionghoa Sederhana; tautan membuka versi bahasa Inggris.",
  docSpecName: "Protokol",
  docChannelsName: "Kanal",
  docDeployName: "Penerapan",
  docExamplesName: "Contoh",
  docTokensName: "Token",


  // ---- footer and document pages ----
  footerDraft: "SignThis v1 masih berupa draf.",
  docContents: "Daftar isi",
};

/** Keys whose text is the same as the English on purpose. */
export const sameAsEnglish: readonly Key[] = ["ownDemo", "navDemo", "slipToken", "cardChannels", "colStatus"];

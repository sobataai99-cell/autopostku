import { createHash } from "crypto";
import type { Slot } from "./format";

/**
 * Generator konten Tahap 1 — template, BUKAN AI generatif.
 * Tiap slot (07/10/13/16/19) memakai varian hook + caption yang berbeda,
 * supaya 5 video dari 1 foto tidak identik (anti-duplikat).
 * Narasi teks disediakan; audio TTS belum ada di Tahap 1 — itu ditulis
 * jujur di QC video ("tanpa audio, narasi teks saja").
 */

const HOOKS: Record<Slot, string[]> = {
  "07:00": [
    "Pagi-pagi nemu ini, langsung pengen coba!",
    "Bangun tidur, dapur udah wangi duluan.",
    "Sarapan jadi lebih gampang gara-gara ini.",
  ],
  "10:00": [
    "Yang kemarin nanya ini apa — nih jawabannya.",
    "Cuma segini harganya, tapi kepake tiap hari.",
    "Jangan beli dulu sebelum lihat ini.",
  ],
  "13:00": [
    "Makan siang berasa beda sejak pakai ini.",
    "Rahasia dapur yang jarang orang tahu.",
    "Ini yang bikin masakan rumahan naik kelas.",
  ],
  "16:00": [
    "Sore-sore gini enaknya masak yang praktis.",
    "Stok di rumah tinggal segini — waktunya isi lagi.",
    "Buat yang suka masak tapi nggak mau ribet.",
  ],
  "19:00": [
    "Malam ini masak apa? Coba pakai ini deh.",
    "Yang paling sering habis di dapurku, ini dia.",
    "Sebelum tidur, cek dulu stok dapurmu.",
  ],
};

const CTAS = [
  "Cek keranjang kuning di bawah ya.",
  "Keranjang oranye di Shopee Video juga ada.",
  "Klik keranjangnya sebelum kehabisan.",
  "Harga dan detail lengkap ada di keranjang.",
];

const HASHTAG_SETS: string[][] = [
  ["#bumbu", "#dapur", "#masak", "#shopeehaul", "#tiktokshop"],
  ["#bumbudapur", "#masakanrumahan", "#racikan", "#affiliate", "#keranjangkuning"],
  ["#dapursimpel", "#masakpraktis", "#bumbuinstan", "#shopeevideo", "#keranjangoranye"],
];

export type GeneratedContent = {
  hook: string;
  script: string;
  narration: string;
  caption: string;
  hashtags: string;
  contentHash: string;
  variant: number;
};

export function generateContent(productName: string, price: number, slot: Slot, date: string, takenHashes: Set<string>): GeneratedContent {
  const hooks = HOOKS[slot];
  const priceText = "Rp" + price.toLocaleString("id-ID");
  // Coba varian hook 0..n sampai hash belum dipakai (anti-duplikat).
  for (let variant = 0; variant < hooks.length * CTAS.length; variant++) {
    const hook = hooks[variant % hooks.length];
    const cta = CTAS[Math.floor(variant / hooks.length) % CTAS.length];
    const tags = HASHTAG_SETS[variant % HASHTAG_SETS.length];
    const script = [
      `0-3 detik: ${hook}`,
      `3-7 detik: Ini ${productName}, harganya ${priceText}. Praktis, tinggal pakai, dan kepake tiap hari di dapur.`,
      `7-10 detik: ${cta}`,
    ].join("\n");
    const narration = `${hook} Ini ${productName}, harganya ${priceText}. Praktis dan kepake tiap hari. ${cta}`;
    const caption = `${hook}\n\n${productName} — ${priceText}.\n${cta}\n\n#AutoPostKu`;
    const hashtags = tags.join(" ");
    const contentHash = createHash("sha256")
      .update([productName, date, slot, hook, caption].join("|"))
      .digest("hex")
      .slice(0, 16);
    if (!takenHashes.has(contentHash)) {
      return { hook, script, narration, caption, hashtags, contentHash, variant };
    }
  }
  // Semua varian sudah dipakai hari itu — kembalikan varian 0 dengan penanda.
  const hook = hooks[0];
  const caption = `${hook}\n\n${productName} — ${priceText}.\n${CTAS[0]}\n\n#AutoPostKu`;
  return {
    hook,
    script: `0-3 detik: ${hook}\n3-10 detik: ${productName} ${priceText}.`,
    narration: `${hook} ${productName}, ${priceText}.`,
    caption,
    hashtags: HASHTAG_SETS[0].join(" "),
    contentHash: createHash("sha256").update([productName, date, slot, hook, caption, "habis"].join("|")).digest("hex").slice(0, 16),
    variant: -1,
  };
}

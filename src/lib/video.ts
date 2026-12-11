import { execFile } from "child_process";
import { promisify } from "util";
import fs from "fs";
import path from "path";
import { createHash } from "crypto";

const execFileAsync = promisify(execFile);

export const FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";

/**
 * Render video slideshow vertikal 1080x1920, 10 detik, dari 1 foto:
 * zoom halus (zoompan), teks hook di atas, fade in/out.
 * Kalau tidak ada foto produk, dibuat gambar placeholder dari warna +
 * nama produk (ditandai di renderNote supaya tidak dikira foto asli).
 * Mengembalikan hasil QC apa adanya — JANGAN klaim video jadi kalau gagal.
 */
export type RenderResult =
  | { ok: true; filePath: string; width: number; height: number; durationSec: number; qc: Record<string, unknown>; note: string }
  | { ok: false; note: string };

function run(cmd: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return execFileAsync(cmd, args, { maxBuffer: 10 * 1024 * 1024 }) as Promise<{ stdout: string; stderr: string }>;
}

export async function makePlaceholderImage(productName: string, outPath: string): Promise<void> {
  // Latar navy + teks nama produk. drawtext butuh font — DejaVu tersedia di VM.
  const safe = productName.replace(/'/g, "").replace(/:/g, " ").slice(0, 40);
  await run("ffmpeg", [
    "-y", "-f", "lavfi", "-i", "color=c=0x0a0f38:s=1080x1920:d=1",
    "-vf", `drawtext=fontfile=${FONT}:text='${safe}':fontcolor=white:fontsize=64:x=(w-text_w)/2:y=(h-text_h)/2-40,drawtext=fontfile=${FONT}:text='Foto produk belum diunggah':fontcolor=0xfbbf24:fontsize=36:x=(w-text_w)/2:y=(h-text_h)/2+40`,
    "-frames:v", "1", outPath,
  ]);
}

export async function renderVideo(opts: {
  videoId: number;
  photoPath: string | null; // path lokal absolut ke foto, atau null
  productName: string;
  hook: string;
}): Promise<RenderResult> {
  const videosDir = path.join(process.cwd(), "public", "videos");
  const uploadsDir = path.join(process.cwd(), "public", "uploads");
  fs.mkdirSync(videosDir, { recursive: true });
  fs.mkdirSync(uploadsDir, { recursive: true });
  const outRel = `/videos/video-${opts.videoId}.mp4`;
  const outAbs = path.join(process.cwd(), "public", outRel);

  let input = opts.photoPath;
  let note = "";
  try {
    if (!input || !fs.existsSync(/* turbopackIgnore: true */ input)) {
      const ph = path.join(uploadsDir, `placeholder-${opts.videoId}.png`);
      await makePlaceholderImage(opts.productName, ph);
      input = ph;
      note = "Foto produk belum ada — video memakai gambar placeholder (bukan foto asli). Unggah foto produk untuk hasil sebenarnya.";
    }
    const hookSafe = opts.hook.replace(/'/g, "").replace(/:/g, " ").replace(/\n/g, " ").slice(0, 90);
    // zoompan: 300 frame @30fps = 10 detik, zoom 1.00 -> 1.10
    const vf = `scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920,zoompan=z='min(zoom+0.00035,1.10)':d=300:s=1080x1920:fps=30,drawtext=fontfile=${FONT}:text='${hookSafe}':fontcolor=white:fontsize=58:box=1:boxcolor=black@0.55:boxborderw=24:x=(w-text_w)/2:y=140,fade=t=in:st=0:d=0.5,fade=t=out:st=9.5:d=0.5,format=yuv420p`;
    await run("ffmpeg", ["-y", "-loop", "1", "-i", input, "-vf", vf, "-t", "10", "-r", "30", "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", outAbs]);
    const probe = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height,duration", "-of", "json", outAbs]);
    const j = JSON.parse(probe.stdout) as { streams?: { width: number; height: number; duration: string }[] };
    const st = j.streams?.[0];
    const width = st?.width ?? 0;
    const height = st?.height ?? 0;
    const durationSec = Math.round(parseFloat(st?.duration ?? "0"));
    const qc = {
      resolution: width === 1080 && height === 1920,
      duration: durationSec === 10,
      caption: true, // caption dicek di generator (selalu ada) — bukan dari file video
      unique: true, // hash anti-duplikat dicek sebelum render
      audio: "tanpa-audio", // Tahap 1: narasi teks saja, belum ada TTS
    };
    const passed = qc.resolution && qc.duration;
    return { ok: passed, filePath: passed ? outRel : "", width, height, durationSec, qc, note: passed ? (note || "Render OK. QC lolos: 1080x1920, 10 detik. Tanpa audio (narasi teks saja).") : "QC gagal: resolusi/durasi tidak sesuai." };
  } catch (e) {
    return { ok: false, note: `Render gagal: ${e instanceof Error ? e.message.slice(0, 300) : String(e)}. Video TIDAK jadi — cek ffmpeg dan file foto, lalu buat ulang.` };
  }
}

export function hashFile(p: string): string {
  const buf = fs.readFileSync(p);
  return createHash("sha256").update(buf).digest("hex").slice(0, 16);
}

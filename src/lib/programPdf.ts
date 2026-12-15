import { jsPDF } from "jspdf";
import logoUrl from "@/assets/aiinrt2027-logo-horizontal.svg";
import { programDays, programNotice } from "@/data/program";
import { siteConfig } from "@/data/siteConfig";
import { fetchPublicSchedule } from "@/hooks/usePublicSchedule";
import { shiftedProgramme, countTalks } from "@/lib/proposeSchedule";

type RGB = [number, number, number];

const hslToRgb = (h: number, s: number, l: number): RGB => {
  s /= 100; l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
};

const token = (name: string, fallback: RGB): RGB => {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = v.match(/([\d.]+)\s+([\d.]+)%\s+([\d.]+)%/);
  return m ? hslToRgb(+m[1], +m[2], +m[3]) : fallback;
};

const loadImage = (src: string) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

const rasterLogo = async () => {
  const img = await loadImage(logoUrl);
  const c = document.createElement("canvas");
  c.width = 1263; c.height = 360;
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL("image/png");
};


export async function downloadProgramPdf() {
  const primary = token("--primary", [0, 61, 122]);
  const secondary = token("--secondary", [234, 109, 10]);
  const fg = token("--foreground", [18, 30, 43]);
  const muted = token("--muted-foreground", [87, 102, 117]);
  const border = token("--border", [215, 224, 232]);
  const mutedBg = token("--muted", [243, 246, 247]);

  const slots = await fetchPublicSchedule();
  const published = slots.length > 0;
  const notice = published ? "Final programme, including the accepted talks." : programNotice;
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const W = 210, H = 297, M = 15;
  let y = M;

  try {
    doc.addImage(await rasterLogo(), "PNG", M, y, 63, 18);
  } catch { /* logo optional */ }
  doc.setFont("helvetica", "bold").setFontSize(20).setTextColor(...fg);
  doc.text("Programme", W - M, y + 8, { align: "right" });
  doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...muted);
  doc.text(`${siteConfig.dates} · ${siteConfig.location}`, W - M, y + 14, { align: "right" });
  y += 24;
  doc.setDrawColor(...secondary).setLineWidth(0.8).line(M, y, W - M, y);
  y += 5;

  // notice
  const noticeLines = doc.setFontSize(9.5).splitTextToSize(notice, W - 2 * M - 8);
  const nh = noticeLines.length * 4.5 + 5;
  doc.setFillColor(...mutedBg).setDrawColor(...primary).setLineWidth(0.3);
  doc.roundedRect(M, y, W - 2 * M, nh, 2, 2, "FD");
  doc.setFont("helvetica", "bold").setTextColor(...primary);
  doc.text(noticeLines, M + 4, y + 5.5);
  y += nh + 4;

  const timeW = 26, contentX = M + timeW, contentW = W - M - contentX;

  const days = shiftedProgramme(programDays, countTalks(slots.filter((x) => x.kind === "oral").map((x) => ({ sessionId: x.session_id }))));
  for (const [di, day] of days.entries()) {
    if (di > 0) { doc.addPage(); y = M; }
    doc.setFont("helvetica", "bold").setFontSize(13).setTextColor(...primary);
    doc.text(`${day.label} — ${day.date}`, M, y + 5);
    y += 8;
    day.rows.forEach((r, i) => {
      if (r.kind !== "session") {
        if (r.kind === "item" && r.location) {
          if (i % 2 === 0) { doc.setFillColor(...mutedBg); doc.rect(M, y, W - 2 * M, 12.5, "F"); }
          doc.setFont("courier", "normal").setFontSize(8.5).setTextColor(...muted);
          doc.text(r.time, M + 2, y + 4.7);
          doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...fg);
          doc.text(r.label, contentX, y + 4.8);
          doc.setFont("helvetica", "italic").setFontSize(8.5).setTextColor(...primary);
          doc.text(`${r.location} — Stadhuisbrug 3, 3511 KP Utrecht`, contentX, y + 9.6);
          if (r.mapsUrl) {
            const locW = doc.setFontSize(8.5).getTextWidth(`${r.location} — Stadhuisbrug 3, 3511 KP Utrecht`);
            doc.textWithLink(" · Google Maps directions", contentX + locW, y + 9.6, { url: r.mapsUrl });
          }
          y += 12.5;
          return;
        }
        if (r.kind === "keynote") {
          const k = r.keynote;
          if (i % 2 === 0) { doc.setFillColor(...mutedBg); doc.rect(M, y, W - 2 * M, 12.5, "F"); }
          doc.setFont("courier", "normal").setFontSize(8.5).setTextColor(...muted);
          doc.text(r.time, M + 2, y + 4.7);
          doc.setFont("helvetica", "bold").setFontSize(10).setTextColor(...fg);
          const head = `${r.label}: `;
          doc.text(head, contentX, y + 4.8);
          const hw = doc.getTextWidth(head);
          doc.setFont("helvetica", "normal").setFontSize(9.5);
          doc.text(doc.splitTextToSize(k.title, contentW - hw)[0], contentX + hw, y + 4.8);
          doc.setFont("helvetica", "italic").setFontSize(8.5).setTextColor(...primary);
          doc.text(`${k.speaker} — ${k.affiliation}`, contentX, y + 9.6);
          y += 12.5;
          return;
        }
        if (i % 2 === 0) { doc.setFillColor(...mutedBg); doc.rect(M, y, W - 2 * M, 6.5, "F"); }
        doc.setFont("courier", "normal").setFontSize(8.5).setTextColor(...muted);
        doc.text(r.time, M + 2, y + 4.7);
        doc.setFont("helvetica", "normal").setFontSize(10).setTextColor(...fg);
        doc.text(r.label, contentX, y + 4.8);
        y += 6.5;
        return;
      }
      const tx = contentX + 26, tw = contentW - 28;
      const chairLines = doc.setFont("helvetica", "normal").setFontSize(7.5).splitTextToSize(
        `Chairs: ${r.chairs.map((chair) => `${chair.name} — ${chair.affiliation}`).join("; ")}`,
        contentW - 2,
      );
      const chairsH = chairLines.length * 3.2 + 1.2;
      const titleLines = doc.setFont("helvetica", "bold").setFontSize(9).splitTextToSize(r.talk.title, tw);
      const spk = r.talk.speaker;
      const spkW = doc.setFont("helvetica", "bold").setFontSize(8.5).getTextWidth(spk + "  ·  ");
      doc.setFont("helvetica", "normal");
      const affFirst = doc.splitTextToSize(r.talk.affiliation, tw - spkW);
      const affLines = affFirst.length > 1 ? [affFirst[0], ...doc.splitTextToSize(affFirst.slice(1).join(" "), tw)] : affFirst;
      const bh = 4.3 + titleLines.length * 4 + affLines.length * 3.6 + 0.6;
      const talks = slots.filter((x) => x.session_id === r.id && x.kind === "oral");
      const talkLines = talks.map((x) => doc.setFont("helvetica", "normal").setFontSize(8).splitTextToSize(`${x.title}${x.presenter ? " — " + x.presenter + (x.on_behalf_of ? " on behalf of " + x.on_behalf_of : "") : ""}`, contentW - 26));
      const talksH = talks.length ? talkLines.reduce((n, l) => n + l.length * 3.4 + 0.8, 1) : 0;
      const boxH = 7.5 + chairsH + bh + 5 + talksH;
      doc.setDrawColor(...border).setLineWidth(0.3).setFillColor(255, 255, 255);
      doc.roundedRect(M, y, W - 2 * M, boxH, 2, 2, "FD");
      doc.setFont("courier", "bold").setFontSize(8.5).setTextColor(...muted);
      doc.text(r.time, M + 2, y + 5.5);
      doc.setFont("helvetica", "bold").setFontSize(11).setTextColor(...primary);
      doc.text(`${r.id}  ${r.title}`, contentX, y + 5.5);
      doc.setFont("helvetica", "normal").setFontSize(7.5).setTextColor(...muted);
      doc.text(chairLines, contentX, y + 9.5);
      const by = y + 7.5 + chairsH;
      doc.setFillColor(235, 241, 248); doc.rect(contentX, by, contentW - 2, bh, "F");
      doc.setFillColor(...primary); doc.rect(contentX, by, 0.8, bh, "F");
      doc.setFillColor(...primary); doc.roundedRect(contentX + 3, by + 1.3, 21, 4.2, 0.8, 0.8, "F");
      doc.setFont("helvetica", "bold").setFontSize(6.5).setTextColor(255, 255, 255);
      doc.text("EXPERT TALK", contentX + 13.5, by + 4.3, { align: "center" });
      doc.setFont("helvetica", "bold").setFontSize(9).setTextColor(...primary);
      doc.text(titleLines, tx, by + 4.3);
      const sy = by + 4.3 + titleLines.length * 4;
      doc.setFont("helvetica", "bold").setFontSize(8.5).setTextColor(...fg);
      doc.text(spk, tx, sy);
      doc.setFont("helvetica", "normal").setTextColor(...muted);
      doc.text(affLines[0], tx + spkW, sy);
      affLines.slice(1).forEach((l: string, k: number) => doc.text(l, tx, sy + (k + 1) * 3.6));
      doc.setFont("helvetica", "italic").setFontSize(8).setTextColor(...muted);
      if (talks.length) {
        let ty = by + bh + 4;
        talks.forEach((x, k) => {
          doc.setFont("courier", "normal").setFontSize(7.5).setTextColor(...muted);
          doc.text(`${x.start_time}–${x.end_time}`, contentX, ty);
          doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...fg);
          doc.text(talkLines[k], contentX + 24, ty);
          ty += talkLines[k].length * 3.4 + 0.8;
        });
      } else {
        doc.text("+ 5 proffered papers (to be announced)", contentX, y + boxH - 1.5);
      }
      y += boxH + 1.5;
    });
    y += 6;
  }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...border).setLineWidth(0.3).line(M, H - 12, W - M, H - 12);
    doc.setFont("helvetica", "normal").setFontSize(8).setTextColor(...muted);
    doc.text("AIinRT2027 · aiinrt.org", M, H - 7);
    doc.text(`Page ${p} of ${pages}`, W - M, H - 7, { align: "right" });
  }
  doc.save("AIinRT2027-programme.pdf");
}

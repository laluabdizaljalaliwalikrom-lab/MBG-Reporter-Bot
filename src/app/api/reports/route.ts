import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { generatePoster, generatePosterPreview } from "@/lib/poster-service";

export const dynamic = "force-dynamic";

const hariIndonesia = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
const bulanIndonesia = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

function formatTanggal(dateStr: string): string {
  if (!dateStr) return "-";
  const d = new Date(dateStr + "T00:00:00");
  if (isNaN(d.getTime())) return dateStr;
  return `${hariIndonesia[d.getDay()]} ${d.getDate()} ${bulanIndonesia[d.getMonth()]} ${d.getFullYear()}`;
}

async function uploadPhotoToStorage(base64Data: string, reportId: string): Promise<string> {
  const isPngHeader = /^data:image\/png;base64,/i.test(base64Data);
  const cleanBase64 = base64Data.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
  const buffer = Buffer.from(cleanBase64, "base64");
  const isPngMagic =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isPng = isPngHeader || isPngMagic;
  const ext = isPng ? "png" : "jpg";
  const contentType = isPng ? "image/png" : "image/jpeg";
  const fileName = `photo-${reportId}-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from("posters")
    .upload(fileName, buffer, {
      contentType,
      cacheControl: "31536000",
      upsert: true
    });

  if (uploadError) {
    throw uploadError;
  }

  const {
    data: { publicUrl }
  } = supabase.storage.from("posters").getPublicUrl(fileName);

  return publicUrl;
}

const REPORT_LIST_COLUMNS =
  "id, created_at, extracted_data, status, tanggal, porsi_besar, porsi_kecil, menu, energi, protein, lemak, karbohidrat, serat, photo_url, poster_url";

export async function GET() {
  try {
    const { data, error } = await supabase
      .from("mbg_reports")
      .select(REPORT_LIST_COLUMNS)
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({
      status: "success",
      data: data || [],
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : (error as { message?: string })?.message || "Gagal memuat daftar laporan.";
    console.error("GET /api/reports error:", error);
    return NextResponse.json({ status: "error", message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      action = "preview",
      reportId,
      sppgName,
      tanggal,
      menu,
      porsiBesar = 0,
      porsiKecil = 0,
      balita = 0,
      bumil = 0,
      busui = 0,
      giziBesar = {},
      giziKecil = {},
      bufferImage,
      existingPhotoUrl,
      templateId = "1",
      targetNumber
    } = body;

    // --- ACTION: CANCEL ---
    if (action === "cancel") {
      if (!reportId) {
        return NextResponse.json({ status: "error", message: "Report ID wajib disertakan untuk pembatalan." }, { status: 400 });
      }
      await supabase
        .from("mbg_reports")
        .update({ status: "CANCELLED" })
        .eq("id", reportId);

      return NextResponse.json({ status: "success", message: "Laporan berhasil dibatalkan." });
    }

    // --- ACTION: CONFIRM (SAVE NEW OR UPDATE EXISTING REPORT & MARK AS SENT) ---
    if (action === "confirm") {
      // Case A: Confirming a brand-new or edited report directly from stateless preview
      if (tanggal && menu) {
        const extractedData = {
          sppg_name: sppgName,
          "Porsi Besar": giziBesar,
          "Porsi Kecil": giziKecil,
          B3: {
            Balita: Number(balita),
            Bumil: Number(bumil),
            Busui: Number(busui),
          },
        };

        let savedId = reportId as string | undefined;

        if (savedId) {
          const { error: updateError } = await supabase
            .from("mbg_reports")
            .update({
              tanggal,
              menu,
              porsi_besar: Number(porsiBesar),
              porsi_kecil: Number(porsiKecil),
              energi: Number(giziBesar.Energi || 0),
              protein: Number(giziBesar.Protein || 0),
              lemak: Number(giziBesar.Lemak || 0),
              karbohidrat: Number(giziBesar.Karbohidrat || 0),
              serat: Number(giziBesar.Serat || 0),
              extracted_data: extractedData,
              status: "SENT",
            })
            .eq("id", savedId);

          if (updateError) {
            console.error("Error updating confirmed report:", updateError);
            return NextResponse.json(
              { status: "error", message: "Gagal memperbarui laporan ke database." },
              { status: 500 }
            );
          }
        } else {
          const { data: newReport, error: insertError } = await supabase
            .from("mbg_reports")
            .insert({
              tanggal,
              menu,
              porsi_besar: Number(porsiBesar),
              porsi_kecil: Number(porsiKecil),
              energi: Number(giziBesar.Energi || 0),
              protein: Number(giziBesar.Protein || 0),
              lemak: Number(giziBesar.Lemak || 0),
              karbohidrat: Number(giziBesar.Karbohidrat || 0),
              serat: Number(giziBesar.Serat || 0),
              extracted_data: extractedData,
              whatsapp_from: targetNumber || "Dashboard",
              status: "SENT",
            })
            .select("id")
            .single();

          if (insertError || !newReport) {
            console.error("Error inserting confirmed report:", insertError);
            return NextResponse.json(
              { status: "error", message: "Gagal menyimpan laporan ke database." },
              { status: 500 }
            );
          }
          savedId = newReport.id;
        }

        if (bufferImage && savedId) {
          try {
            const uploadedPhotoUrl = await uploadPhotoToStorage(bufferImage, savedId);
            await supabase
              .from("mbg_reports")
              .update({ photo_url: uploadedPhotoUrl })
              .eq("id", savedId);
          } catch (err) {
            console.error("Photo upload failed on confirm:", err);
          }
        }

        let posterUrl = "";
        if (savedId) {
          try {
            posterUrl = await generatePoster(savedId, String(templateId || "1"));
          } catch (err) {
            console.error("Poster generation failed on confirm:", err);
          }
        }

        const totalPenerima =
          Number(porsiBesar) + Number(porsiKecil) + Number(balita) + Number(bumil) + Number(busui);

        const caption =
          `📢 *LAPORAN HARIAN MBG (MAKANAN BERGIZI GRATIS)*\n\n` +
          `🏫 *SPPG:* ${sppgName || "SPPG Wilayah"}\n` +
          `📅 *Tanggal:* ${formatTanggal(tanggal)}\n` +
          `🍴 *Menu:* ${menu || "-"}\n` +
          `👥 *Jumlah Penerima:* ${totalPenerima} Orang\n` +
          `   - Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik): ${porsiBesar} Orang\n` +
          `   - Porsi Kecil (PAUD-TK, SD Kelas 1-3): ${porsiKecil} Orang\n` +
          `   - PMT B3 Balita: ${balita} Anak\n` +
          `   - PMT B3 Bumil: ${bumil} Ibu\n` +
          `   - PMT B3 Busui: ${busui} Ibu\n\n` +
          `🍱 *Nilai Gizi Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik):*\n` +
          `   - Energi: ${giziBesar.Energi || 0} kcal\n` +
          `   - Protein: ${giziBesar.Protein || 0} g\n` +
          `   - Lemak: ${giziBesar.Lemak || 0} g\n` +
          `   - Karbohidrat: ${giziBesar.Karbohidrat || 0} g\n` +
          `   - Serat: ${giziBesar.Serat || 0} g\n\n` +
          `🍱 *Nilai Gizi Porsi Kecil (PAUD-TK, SD Kelas 1-3):*\n` +
          `   - Energi: ${giziKecil.Energi || 0} kcal\n` +
          `   - Protein: ${giziKecil.Protein || 0} g\n` +
          `   - Lemak: ${giziKecil.Lemak || 0} g\n` +
          `   - Karbohidrat: ${giziKecil.Karbohidrat || 0} g\n` +
          `   - Serat: ${giziKecil.Serat || 0} g\n\n` +
          `Dikirim dengan hormat untuk mewujudkan Generasi Emas Indonesia 2045.`;

        return NextResponse.json({
          status: "success",
          message: "Laporan berhasil disimpan ke database!",
          reportId: savedId,
          posterUrl,
          caption,
        });
      }

      // Case B: Backward-compatible confirm by existing reportId only
      if (!reportId) {
        return NextResponse.json({ status: "error", message: "Report ID wajib disertakan untuk konfirmasi." }, { status: 400 });
      }

      const { data: report, error: fetchError } = await supabase
        .from("mbg_reports")
        .select("*")
        .eq("id", reportId)
        .single();

      if (fetchError || !report) {
        return NextResponse.json({ status: "error", message: "Laporan tidak ditemukan." }, { status: 404 });
      }

      let posterUrl = report.poster_url;
      if (!posterUrl) {
        posterUrl = await generatePoster(report.id, String(templateId || "1"));
      }

      const ext = report.extracted_data || {};
      const besar = ext["Porsi Besar"] || {};
      const kecil = ext["Porsi Kecil"] || {};
      const b3 = ext["B3"] || {};
      const balitaVal = b3.Balita || 0;
      const bumilVal = b3.Bumil || 0;
      const busuiVal = b3.Busui || 0;
      const totalPenerima = (report.porsi_besar || 0) + (report.porsi_kecil || 0) + balitaVal + bumilVal + busuiVal;

      const caption =
        `📢 *LAPORAN HARIAN MBG (MAKANAN BERGIZI GRATIS)*\n\n` +
        `🏫 *SPPG:* ${ext.sppg_name || "SPPG Wilayah"}\n` +
        `📅 *Tanggal:* ${formatTanggal(report.tanggal)}\n` +
        `🍴 *Menu:* ${report.menu || "-"}\n` +
        `👥 *Jumlah Penerima:* ${totalPenerima} Orang\n` +
        `   - Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik): ${report.porsi_besar || 0} Orang\n` +
        `   - Porsi Kecil (PAUD-TK, SD Kelas 1-3): ${report.porsi_kecil || 0} Orang\n` +
        `   - PMT B3 Balita: ${balitaVal} Anak\n` +
        `   - PMT B3 Bumil: ${bumilVal} Ibu\n` +
        `   - PMT B3 Busui: ${busuiVal} Ibu\n\n` +
        `🍱 *Nilai Gizi Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik):*\n` +
        `   - Energi: ${besar.Energi || report.energi || 0} kcal\n` +
        `   - Protein: ${besar.Protein || report.protein || 0} g\n` +
        `   - Lemak: ${besar.Lemak || report.lemak || 0} g\n` +
        `   - Karbohidrat: ${besar.Karbohidrat || report.karbohidrat || 0} g\n` +
        `   - Serat: ${besar.Serat || report.serat || 0} g\n\n` +
        `🍱 *Nilai Gizi Porsi Kecil (PAUD-TK, SD Kelas 1-3):*\n` +
        `   - Energi: ${kecil.Energi || 0} kcal\n` +
        `   - Protein: ${kecil.Protein || 0} g\n` +
        `   - Lemak: ${kecil.Lemak || 0} g\n` +
        `   - Karbohidrat: ${kecil.Karbohidrat || 0} g\n` +
        `   - Serat: ${kecil.Serat || 0} g\n\n` +
        `Dikirim dengan hormat untuk mewujudkan Generasi Emas Indonesia 2045.`;

      await supabase
        .from("mbg_reports")
        .update({ status: "SENT" })
        .eq("id", report.id);

      return NextResponse.json({
        status: "success",
        message: "Laporan berhasil disetujui dan ditandai sebagai terkirim!",
        reportId: report.id,
        posterUrl,
        caption,
      });
    }

    // --- ACTION: PREVIEW (STATELESS — NO DATABASE INSERT OR STORAGE UPLOAD) ---
    if (!tanggal || !menu) {
      return NextResponse.json(
        { status: "error", message: "Tanggal dan Menu Makanan wajib diisi." },
        { status: 400 }
      );
    }

    const totalPenerima = Number(porsiBesar) + Number(porsiKecil) + Number(balita) + Number(bumil) + Number(busui);

    const extractedData = {
      sppg_name: sppgName,
      "Porsi Besar": giziBesar,
      "Porsi Kecil": giziKecil,
      B3: {
        Balita: Number(balita),
        Bumil: Number(bumil),
        Busui: Number(busui),
      },
    };

    let posterUrl = "";
    try {
      posterUrl = await generatePosterPreview(
        {
          tanggal,
          menu,
          porsi_besar: Number(porsiBesar),
          porsi_kecil: Number(porsiKecil),
          energi: Number(giziBesar.Energi || 0),
          protein: Number(giziBesar.Protein || 0),
          lemak: Number(giziBesar.Lemak || 0),
          karbohidrat: Number(giziBesar.Karbohidrat || 0),
          serat: Number(giziBesar.Serat || 0),
          photo_base64: bufferImage || null,
          photo_url: existingPhotoUrl || null,
          whatsapp_from: targetNumber || "Dashboard",
          extracted_data: extractedData,
        },
        String(templateId || "1")
      );
    } catch (err) {
      console.error("Poster preview generation failed:", err);
      return NextResponse.json(
        { status: "error", message: "Gagal membuat pratinjau poster laporan harian." },
        { status: 500 }
      );
    }

    const previewCaption =
      `📢 *LAPORAN HARIAN MBG (MAKANAN BERGIZI GRATIS)*\n\n` +
      `🏫 *SPPG:* ${sppgName || "SPPG Wilayah"}\n` +
      `📅 *Tanggal:* ${formatTanggal(tanggal)}\n` +
      `🍴 *Menu:* ${menu || "-"}\n` +
      `👥 *Jumlah Penerima:* ${totalPenerima} Orang\n` +
      `   - Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik): ${porsiBesar} Orang\n` +
      `   - Porsi Kecil (PAUD-TK, SD Kelas 1-3): ${porsiKecil} Orang\n` +
      `   - PMT B3 Balita: ${balita} Anak\n` +
      `   - PMT B3 Bumil: ${bumil} Ibu\n` +
      `   - PMT B3 Busui: ${busui} Ibu\n\n` +
      `🍱 *Nilai Gizi Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik):*\n` +
      `   - Energi: ${giziBesar.Energi || 0} kcal\n` +
      `   - Protein: ${giziBesar.Protein || 0} g\n` +
      `   - Lemak: ${giziBesar.Lemak || 0} g\n` +
      `   - Karbohidrat: ${giziBesar.Karbohidrat || 0} g\n` +
      `   - Serat: ${giziBesar.Serat || 0} g\n\n` +
      `🍱 *Nilai Gizi Porsi Kecil (PAUD-TK, SD Kelas 1-3):*\n` +
      `   - Energi: ${giziKecil.Energi || 0} kcal\n` +
      `   - Protein: ${giziKecil.Protein || 0} g\n` +
      `   - Lemak: ${giziKecil.Lemak || 0} g\n` +
      `   - Karbohidrat: ${giziKecil.Karbohidrat || 0} g\n` +
      `   - Serat: ${giziKecil.Serat || 0} g\n\n` +
      `Dikirim dengan hormat untuk mewujudkan Generasi Emas Indonesia 2045.`;

    return NextResponse.json({
      status: "success",
      action: "preview_ready",
      reportId: reportId || "preview",
      posterUrl,
      caption: previewCaption,
    });
  } catch (error: unknown) {
    console.error("Error processing dashboard report:", error);
    const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan internal server.";
    return NextResponse.json(
      { status: "error", message: errorMessage },
      { status: 500 }
    );
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const {
      reportId,
      sppgName,
      tanggal,
      menu,
      porsiBesar = 0,
      porsiKecil = 0,
      balita = 0,
      bumil = 0,
      busui = 0,
      giziBesar = {},
      giziKecil = {},
      bufferImage
    } = body;

    if (!reportId) {
      return NextResponse.json({ status: "error", message: "Report ID wajib disertakan untuk edit." }, { status: 400 });
    }

    if (!tanggal || !menu) {
      return NextResponse.json({ status: "error", message: "Tanggal dan Menu Makanan wajib diisi." }, { status: 400 });
    }

    const extractedData = {
      sppg_name: sppgName,
      "Porsi Besar": giziBesar,
      "Porsi Kecil": giziKecil,
      "B3": {
        Balita: Number(balita),
        Bumil: Number(bumil),
        Busui: Number(busui)
      }
    };

    const { data: updated, error: updateError } = await supabase
      .from("mbg_reports")
      .update({
        tanggal,
        menu,
        porsi_besar: Number(porsiBesar),
        porsi_kecil: Number(porsiKecil),
        energi: Number(giziBesar.Energi || 0),
        protein: Number(giziBesar.Protein || 0),
        lemak: Number(giziBesar.Lemak || 0),
        karbohidrat: Number(giziBesar.Karbohidrat || 0),
        serat: Number(giziBesar.Serat || 0),
        extracted_data: extractedData
      })
      .eq("id", reportId)
      .select()
      .single();

    if (updateError || !updated) {
      console.error("Error updating report:", updateError);
      return NextResponse.json({ status: "error", message: "Gagal memperbarui laporan." }, { status: 500 });
    }

    // Replace photo if a new one was uploaded (otherwise keep existing)
    if (bufferImage) {
      try {
        const uploadedPhotoUrl = await uploadPhotoToStorage(bufferImage, reportId);
        await supabase
          .from("mbg_reports")
          .update({ photo_url: uploadedPhotoUrl })
          .eq("id", reportId);
      } catch (err) {
        console.error("Photo upload failed during edit:", err);
      }
    }

    // Regenerate poster
    let posterUrl = updated.poster_url || "";
    try {
      posterUrl = await generatePoster(reportId);
      await supabase
        .from("mbg_reports")
        .update({ poster_url: posterUrl })
        .eq("id", reportId);
    } catch (err) {
      console.error("Poster regeneration failed:", err);
    }

    // Rebuild caption
    const ext = updated.extracted_data || {};
    const besar = ext["Porsi Besar"] || {};
    const kecil = ext["Porsi Kecil"] || {};
    const b3 = ext["B3"] || {};
    const totalPenerima = Number(porsiBesar) + Number(porsiKecil) + Number(balita) + Number(bumil) + Number(busui);

    const caption =
      `📢 *LAPORAN HARIAN MBG (MAKANAN BERGIZI GRATIS)*\n\n` +
      `🏫 *SPPG:* ${sppgName || "SPPG Wilayah"}\n` +
      `📅 *Tanggal:* ${formatTanggal(tanggal)}\n` +
      `🍴 *Menu:* ${menu || "-"}\n` +
      `👥 *Jumlah Penerima:* ${totalPenerima} Orang\n` +
      `   - Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik): ${porsiBesar} Orang\n` +
      `   - Porsi Kecil (PAUD-TK, SD Kelas 1-3): ${porsiKecil} Orang\n` +
      `   - PMT B3 Balita: ${b3.Balita || 0} Anak\n` +
      `   - PMT B3 Bumil: ${b3.Bumil || 0} Ibu\n` +
      `   - PMT B3 Busui: ${b3.Busui || 0} Ibu\n\n` +
      `🍱 *Nilai Gizi Porsi Besar (SD Kelas 4-6, SMP, SMA, Guru/Tendik):*\n` +
      `   - Energi: ${besar.Energi || 0} kcal\n` +
      `   - Protein: ${besar.Protein || 0} g\n` +
      `   - Lemak: ${besar.Lemak || 0} g\n` +
      `   - Karbohidrat: ${besar.Karbohidrat || 0} g\n` +
      `   - Serat: ${besar.Serat || 0} g\n\n` +
      `🍱 *Nilai Gizi Porsi Kecil (PAUD-TK, SD Kelas 1-3):*\n` +
      `   - Energi: ${kecil.Energi || 0} kcal\n` +
      `   - Protein: ${kecil.Protein || 0} g\n` +
      `   - Lemak: ${kecil.Lemak || 0} g\n` +
      `   - Karbohidrat: ${kecil.Karbohidrat || 0} g\n` +
      `   - Serat: ${kecil.Serat || 0} g\n\n` +
      `Dikirim dengan hormat untuk mewujudkan Generasi Emas Indonesia 2045.`;

    return NextResponse.json({
      status: "success",
      message: "Laporan berhasil diperbarui!",
      reportId: updated.id,
      posterUrl,
      caption
    });
  } catch (error: unknown) {
    console.error("Error updating report:", error);
    const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan internal server.";
    return NextResponse.json({ status: "error", message: errorMessage }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ status: "error", message: "Report ID wajib disertakan." }, { status: 400 });
    }

    // Fetch report to get storage file URLs
    const { data: report, error: fetchError } = await supabase
      .from("mbg_reports")
      .select("poster_url, photo_url")
      .eq("id", id)
      .maybeSingle();

    if (fetchError) {
      console.error("Error fetching report for delete:", fetchError);
    }

    // Cleanup storage files (non-fatal — DB delete must proceed even if storage fails)
    if (report) {
      const filesToDelete: string[] = [];
      if (report.poster_url) {
        const fileName = report.poster_url.split("/").pop();
        if (fileName) filesToDelete.push(fileName);
      }
      if (report.photo_url) {
        const fileName = report.photo_url.split("/").pop();
        if (fileName) filesToDelete.push(fileName);
      }
      if (filesToDelete.length > 0) {
        try {
          await supabase.storage.from("posters").remove(filesToDelete);
        } catch (storageErr) {
          console.error("Storage cleanup failed (non-fatal):", storageErr);
        }
      }
    }

    const { error: deleteError } = await supabase
      .from("mbg_reports")
      .delete()
      .eq("id", id);

    if (deleteError) throw deleteError;

    // Verify deletion by checking if row still exists
    const { data: remaining } = await supabase
      .from("mbg_reports")
      .select("id")
      .eq("id", id)
      .maybeSingle();

    if (remaining) {
      return NextResponse.json({
        status: "error",
        message: "Gagal menghapus: kemungkinan RLS (Row Level Security) aktif di tabel mbg_reports. Nonaktifkan RLS atau tambah policy DELETE untuk role anon di Supabase Dashboard."
      }, { status: 403 });
    }

    return NextResponse.json({ status: "success", message: "Laporan berhasil dihapus." });
  } catch (error: unknown) {
    console.error("Error deleting report:", error);
    const errorMessage = error instanceof Error ? error.message : "Terjadi kesalahan internal server.";
    return NextResponse.json({ status: "error", message: errorMessage }, { status: 500 });
  }
}

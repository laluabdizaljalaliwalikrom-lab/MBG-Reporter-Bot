import React from "react";
import { Document, Page, View, Text, Image, StyleSheet } from "@react-pdf/renderer";
import type { PurchaseOrder } from "@/types/po";

interface PurchaseOrderPDFProps {
  po: PurchaseOrder;
}

function getLogoSrc(): string {
  if (typeof window !== "undefined") {
    return `${window.location.origin}/images/logo-bgn.png`;
  }
  return "/images/logo-bgn.png";
}

function formatRupiahSimple(val: number): string {
  if (isNaN(val)) return "Rp0";
  return "Rp" + Math.round(val).toLocaleString("id-ID");
}

const styles = StyleSheet.create({
  page: {
    paddingTop: 32,
    paddingBottom: 34,
    paddingHorizontal: 38,
    fontSize: 9,
    fontFamily: "Helvetica",
    color: "#000000",
    justifyContent: "space-between",
  },
  // KOP SURAT FORMAL
  headerContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
    position: "relative",
  },
  logo: {
    width: 58,
    height: 58,
    position: "absolute",
    left: 0,
    top: 0,
  },
  headerTextContainer: {
    flex: 1,
    textAlign: "center",
    paddingHorizontal: 62,
  },
  headerBgn: {
    fontSize: 8.5,
    fontFamily: "Times-Bold",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    color: "#1f2937",
    marginBottom: 1,
  },
  headerTitleBold: {
    fontSize: 10.5,
    fontFamily: "Times-Bold",
    textTransform: "uppercase",
    lineHeight: 1.25,
  },
  headerSubtitleBold: {
    fontSize: 9.5,
    fontFamily: "Times-Bold",
    textTransform: "uppercase",
    lineHeight: 1.25,
  },
  headerAddress: {
    fontSize: 7.2,
    marginTop: 2,
    lineHeight: 1.25,
    color: "#374151",
    fontFamily: "Helvetica",
  },
  headerLine: {
    borderBottomWidth: 2,
    borderBottomColor: "#000000",
    marginBottom: 2,
  },
  headerLineThin: {
    borderBottomWidth: 0.75,
    borderBottomColor: "#000000",
    marginBottom: 14,
  },
  // TITLE
  titleContainer: {
    textAlign: "center",
    marginBottom: 14,
  },
  titleText: {
    fontSize: 11.5,
    fontFamily: "Times-Bold",
    textDecoration: "underline",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  titleNumber: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    marginTop: 3,
    color: "#1f2937",
  },
  // METADATA 2 KOLOM
  metaBox: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: "#d1d5db",
    backgroundColor: "#f9fafb",
    borderRadius: 3,
    padding: 8,
    marginBottom: 14,
    gap: 12,
  },
  metaCol: {
    flex: 1,
  },
  metaRow: {
    flexDirection: "row",
    marginBottom: 2.5,
    fontSize: 8.2,
  },
  metaLabel: {
    width: 68,
    fontFamily: "Helvetica-Bold",
    color: "#1f2937",
  },
  metaColon: {
    width: 10,
    textAlign: "center",
  },
  metaValue: {
    flex: 1,
    fontFamily: "Helvetica",
  },
  metaValueBold: {
    flex: 1,
    fontFamily: "Helvetica-Bold",
  },
  // TABLE
  table: {
    width: "100%",
    borderWidth: 1,
    borderColor: "#000000",
    marginBottom: 16,
  },
  tableHeaderRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#000000",
    backgroundColor: "#f3f4f6",
    minHeight: 22,
    alignItems: "center",
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 0.75,
    borderBottomColor: "#9ca3af",
    minHeight: 18,
    alignItems: "center",
  },
  tableTotalRow: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#000000",
    backgroundColor: "#f3f4f6",
    minHeight: 22,
    alignItems: "center",
  },
  tableHeaderCell: {
    fontFamily: "Helvetica-Bold",
    fontSize: 7.8,
    textAlign: "center",
    textTransform: "uppercase",
    paddingHorizontal: 3,
    paddingVertical: 4,
  },
  cellNo: {
    width: "6%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontSize: 8,
    paddingVertical: 3,
  },
  cellTanggal: {
    width: "13%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontSize: 8,
    paddingVertical: 3,
  },
  cellUraian: {
    width: "37%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "left",
    paddingLeft: 5,
    paddingRight: 3,
    fontSize: 8,
    paddingVertical: 3,
  },
  cellBanyaknya: {
    width: "10%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    paddingVertical: 3,
  },
  cellSatuan: {
    width: "10%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontSize: 8,
    paddingVertical: 3,
  },
  cellHarga: {
    width: "12%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "right",
    paddingRight: 5,
    fontSize: 8,
    paddingVertical: 3,
  },
  cellJumlah: {
    width: "12%",
    textAlign: "right",
    paddingRight: 5,
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    paddingVertical: 3,
  },
  totalMergedCell: {
    width: "88%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "right",
    paddingRight: 8,
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    paddingVertical: 4,
  },
  totalValueCell: {
    width: "12%",
    textAlign: "right",
    paddingRight: 5,
    fontFamily: "Helvetica-Bold",
    fontSize: 8.5,
    paddingVertical: 4,
  },
  // FOOTER & SIGNATURE
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    marginTop: 12,
    gap: 16,
  },
  noteBox: {
    flex: 1,
    fontSize: 7.8,
    color: "#4b5563",
  },
  signatureBox: {
    width: 210,
    textAlign: "center",
  },
  signatureCityDate: {
    fontSize: 8.5,
    marginBottom: 2,
  },
  signatureRole: {
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
    marginBottom: 52,
  },
  signatureName: {
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
    textDecoration: "underline",
    textTransform: "uppercase",
  },
  // RECEIPT SPECIFIC
  recCellNo: {
    width: "5%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontSize: 8,
    paddingVertical: 4,
  },
  recCellUraian: {
    width: "31%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "left",
    paddingHorizontal: 5,
    fontSize: 8,
    paddingVertical: 4,
  },
  recCellQtyPo: {
    width: "10%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontFamily: "Helvetica-Bold",
    fontSize: 8,
    paddingVertical: 4,
  },
  recCellSatuan: {
    width: "9%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontSize: 8,
    paddingVertical: 4,
  },
  recCellQtyRcv: {
    width: "13%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontSize: 8,
    color: "#9ca3af",
    paddingVertical: 4,
  },
  recCellKondisi: {
    width: "16%",
    borderRightWidth: 1,
    borderRightColor: "#000000",
    textAlign: "center",
    fontSize: 7.2,
    color: "#4b5563",
    paddingVertical: 4,
  },
  recCellKet: {
    width: "16%",
    textAlign: "center",
    fontSize: 8,
    paddingVertical: 4,
  },
  twoSigRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  twoSigBox: {
    width: "45%",
    textAlign: "center",
  },
});

function PdfKopSurat({ po }: { po: PurchaseOrder }) {
  return (
    <>
      <View style={styles.headerContainer}>
        {/* eslint-disable-next-line jsx-a11y/alt-text */}
        <Image style={styles.logo} src={getLogoSrc()} />
        <View style={styles.headerTextContainer}>
          <Text style={styles.headerBgn}>BADAN GIZI NASIONAL</Text>
          <Text style={styles.headerTitleBold}>SATUAN PELAYANAN PEMENUHAN GIZI (SPPG)</Text>
          <Text style={styles.headerTitleBold}>{po.sppg_nama || "LOMBOK TIMUR SIKUR SIKUR 2"}</Text>
          {po.nama_yayasan ? <Text style={styles.headerSubtitleBold}>{po.nama_yayasan}</Text> : null}
          <Text style={styles.headerAddress}>
            {po.alamat_sppg ||
              "JL. HAJI SINARAH IBRAHIM, SIKUR, KECAMATAN SIKUR, KABUPATEN LOMBOK TIMUR, NTB - 83662"}
          </Text>
        </View>
      </View>
      <View style={styles.headerLine} />
      <View style={styles.headerLineThin} />
    </>
  );
}

export default function PurchaseOrderPDF({ po }: PurchaseOrderPDFProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View>
          <PdfKopSurat po={po} />

          <View style={styles.titleContainer}>
            <Text style={styles.titleText}>NOTA PESANAN BAHAN MAKANAN</Text>
            <Text style={styles.titleNumber}>Nomor : {po.nomor_po || "001/NP-BGN/SPPG/XII/2026"}</Text>
          </View>

          <View style={styles.metaBox}>
            <View style={styles.metaCol}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Unit SPPG</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValueBold}>{po.sppg_nama || "-"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Kode SPPG</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValueBold}>{po.id_sppg || "-"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Tanggal Nota</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValue}>{po.tanggal_po || "-"}</Text>
              </View>
            </View>
            <View style={styles.metaCol}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Kepada Yth.</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValueBold}>{po.kepada || "Tanpa Supplier"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Alamat</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValue}>{po.alamat_tujuan || "Ditempat"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Jadwal Drop</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValueBold}>{po.waktu_drop || "-"}</Text>
              </View>
            </View>
          </View>

          <View style={styles.table}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.cellNo, styles.tableHeaderCell]}>NO</Text>
              <Text style={[styles.cellTanggal, styles.tableHeaderCell]}>TANGGAL</Text>
              <Text style={[styles.cellUraian, styles.tableHeaderCell, { textAlign: "left", paddingLeft: 5 }]}>
                URAIAN JENIS BAHAN MAKANAN
              </Text>
              <Text style={[styles.cellBanyaknya, styles.tableHeaderCell]}>QTY</Text>
              <Text style={[styles.cellSatuan, styles.tableHeaderCell]}>SATUAN</Text>
              <Text style={[styles.cellHarga, styles.tableHeaderCell, { textAlign: "right", paddingRight: 5 }]}>
                HARGA SATUAN
              </Text>
              <Text style={[styles.cellJumlah, styles.tableHeaderCell, { textAlign: "right", paddingRight: 5 }]}>
                JUMLAH
              </Text>
            </View>

            {po.items.map((item, idx) => (
              <View key={idx} style={styles.tableRow}>
                <Text style={styles.cellNo}>{item.no || idx + 1}</Text>
                <Text style={styles.cellTanggal}>{item.tanggal || "-"}</Text>
                <Text style={styles.cellUraian}>{item.uraian}</Text>
                <Text style={styles.cellBanyaknya}>{item.banyaknya}</Text>
                <Text style={styles.cellSatuan}>{item.satuan}</Text>
                <Text style={styles.cellHarga}>{formatRupiahSimple(item.harga_satuan)}</Text>
                <Text style={styles.cellJumlah}>{formatRupiahSimple(item.jumlah)}</Text>
              </View>
            ))}

            <View style={styles.tableTotalRow}>
              <Text style={styles.totalMergedCell}>GRAND TOTAL</Text>
              <Text style={styles.totalValueCell}>{formatRupiahSimple(po.total)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.footerRow}>
          <View style={styles.noteBox}>
            <Text style={{ fontStyle: "italic" }}>
              {po.catatan
                ? `Catatan: ${po.catatan}`
                : "* Barang harap dikirim dalam kondisi segar, higienis, dan sesuai spesifikasi standar BGN."}
            </Text>
          </View>
          <View style={styles.signatureBox}>
            <Text style={styles.signatureCityDate}>{po.kota_tanggal || "Lombok Timur, ..."}</Text>
            <Text style={styles.signatureRole}>
              {po.jabatan_penandatangan || "Perwakilan Yayasan / Pemilik Fasilitas"}
            </Text>
            <Text style={styles.signatureName}>{po.nama_penandatangan || "Zulpakarudin, S.H"}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
}

export function PurchaseOrderReceiptPDF({ po }: PurchaseOrderPDFProps) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <View>
          <PdfKopSurat po={po} />

          <View style={styles.titleContainer}>
            <Text style={styles.titleText}>FORMULIR PENERIMAAN BAHAN MAKANAN (LPBP)</Text>
            <Text style={styles.titleNumber}>Referensi Nota PO : {po.nomor_po || "-"}</Text>
          </View>

          <View style={styles.metaBox}>
            <View style={styles.metaCol}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Unit SPPG</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValueBold}>{po.sppg_nama || "-"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Kode SPPG</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValueBold}>{po.id_sppg || "-"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Tanggal Terima</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValue}>___________________________</Text>
              </View>
            </View>
            <View style={styles.metaCol}>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Supplier</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValueBold}>{po.kepada || "Tanpa Supplier"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Jadwal Drop</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValue}>{po.waktu_drop || "-"}</Text>
              </View>
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Petugas</Text>
                <Text style={styles.metaColon}>:</Text>
                <Text style={styles.metaValue}>___________________________</Text>
              </View>
            </View>
          </View>

          <View style={styles.table}>
            <View style={styles.tableHeaderRow}>
              <Text style={[styles.recCellNo, styles.tableHeaderCell]}>NO</Text>
              <Text style={[styles.recCellUraian, styles.tableHeaderCell, { textAlign: "left", paddingLeft: 5 }]}>
                URAIAN BAHAN MAKANAN
              </Text>
              <Text style={[styles.recCellQtyPo, styles.tableHeaderCell]}>QTY PO</Text>
              <Text style={[styles.recCellSatuan, styles.tableHeaderCell]}>SATUAN</Text>
              <Text style={[styles.recCellQtyRcv, styles.tableHeaderCell, { color: "#000000" }]}>QTY DITERIMA</Text>
              <Text style={[styles.recCellKondisi, styles.tableHeaderCell, { color: "#000000" }]}>KONDISI</Text>
              <Text style={[styles.recCellKet, styles.tableHeaderCell]}>KET / PARAF</Text>
            </View>

            {po.items.map((item, idx) => (
              <View key={idx} style={styles.tableRow}>
                <Text style={styles.recCellNo}>{item.no || idx + 1}</Text>
                <Text style={styles.recCellUraian}>{item.uraian}</Text>
                <Text style={styles.recCellQtyPo}>{item.banyaknya}</Text>
                <Text style={styles.recCellSatuan}>{item.satuan}</Text>
                <Text style={styles.recCellQtyRcv}>...........</Text>
                <Text style={styles.recCellKondisi}>[ ] Baik  [ ] Kurang</Text>
                <Text style={styles.recCellKet}> </Text>
              </View>
            ))}
          </View>
        </View>

        <View>
          <View style={styles.twoSigRow}>
            <View style={styles.twoSigBox}>
              <Text style={styles.signatureCityDate}>Diserahkan oleh,</Text>
              <Text style={styles.signatureRole}>Pengirim / Supplier</Text>
              <Text style={styles.signatureName}>(........................................)</Text>
            </View>
            <View style={styles.twoSigBox}>
              <Text style={styles.signatureCityDate}>{po.kota_tanggal || "Lombok Timur, ..."}</Text>
              <Text style={styles.signatureRole}>Penerima / Petugas Gudang SPPG</Text>
              <Text style={styles.signatureName}>(........................................)</Text>
            </View>
          </View>
          <Text style={{ fontSize: 7.5, color: "#6b7280", fontStyle: "italic", textAlign: "center", marginTop: 14 }}>
            * Checklist kesesuaian berat, jumlah, dan mutu bahan saat penerimaan sebelum dimasukkan ke ruang penyimpanan / pengolahan.
          </Text>
        </View>
      </Page>
    </Document>
  );
}

import { NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { hashPassword } from "@/lib/auth";
import {
  DAPUR_ONLINE_PERIODS,
  DAPUR_ONLINE_POSITIONS,
  DAPUR_ONLINE_ROLES,
  DAPUR_ONLINE_SPPG_PROFILE,
  DAPUR_ONLINE_USERS,
} from "@/data/dapur_online_sistem_seed";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    // 1. Get or update SPPG
    const { data: sppgRows } = await supabase.from("sppg_data").select("*").limit(1);
    const sppgId: string | null = sppgRows?.[0]?.id || null;

    if (sppgId) {
      await supabase
        .from("sppg_data")
        .update({
          nama_sppg: DAPUR_ONLINE_SPPG_PROFILE.nama_sppg,
          kepala_sppg: DAPUR_ONLINE_SPPG_PROFILE.kepala_sppg,
          pengawas_gizi: DAPUR_ONLINE_SPPG_PROFILE.pengawas_gizi,
        })
        .eq("id", sppgId);

      // Update extended profile in system_settings if used
      await supabase.from("system_settings").upsert(
        {
          key: `sppg_profile_${sppgId}`,
          value: JSON.stringify(DAPUR_ONLINE_SPPG_PROFILE),
        },
        { onConflict: "key" }
      );
    }

    // 2. Sync Positions
    const { data: existingPos } = await supabase.from("mbg_positions").select("*");
    const posMap = new Map<string, string>();
    for (const p of existingPos || []) {
      posMap.set(String(p.nama_jabatan).toLowerCase().trim(), p.id);
    }
    let posAdded = 0;
    for (const pos of DAPUR_ONLINE_POSITIONS) {
      const key = pos.nama_jabatan.toLowerCase().trim();
      if (!posMap.has(key)) {
        const { data: ins } = await supabase
          .from("mbg_positions")
          .insert({
            sppg_id: sppgId,
            nama_jabatan: pos.nama_jabatan,
            tarif_harian: pos.tarif_harian,
            kategori: pos.kategori,
          })
          .select("id")
          .single();
        if (ins?.id) {
          posMap.set(key, ins.id);
          posAdded++;
        }
      }
    }

    // 3. Sync Roles
    const { data: existingRoles } = await supabase.from("mbg_roles").select("*");
    const roleMap = new Map<string, string>();
    for (const r of existingRoles || []) {
      roleMap.set(String(r.nama_role).toLowerCase().trim(), r.id);
    }
    let rolesAdded = 0;
    for (const role of DAPUR_ONLINE_ROLES) {
      const key = role.nama_role.toLowerCase().trim();
      if (!roleMap.has(key)) {
        const { data: ins } = await supabase
          .from("mbg_roles")
          .insert({
            nama_role: role.nama_role,
            deskripsi: role.deskripsi,
            permissions: role.permissions,
          })
          .select("id")
          .single();
        if (ins?.id) {
          roleMap.set(key, ins.id);
          rolesAdded++;
        }
      }
    }

    // 4. Sync Users & Relawan (49 accounts)
    const { data: existingUsers } = await supabase.from("mbg_users").select("id, email");
    const emailSet = new Set(
      (existingUsers || []).map((u) => String(u.email).toLowerCase().trim())
    );
    const defaultHash = hashPassword("Makansiang11");
    let usersAdded = 0;

    for (const u of DAPUR_ONLINE_USERS) {
      const emailKey = u.email.toLowerCase().trim();
      if (emailSet.has(emailKey)) continue;

      const posId = u.posisi ? posMap.get(u.posisi.toLowerCase().trim()) || null : null;
      const roleId = roleMap.get(u.role_name.toLowerCase().trim()) || null;

      const { error: usrErr } = await supabase.from("mbg_users").insert({
        sppg_id: sppgId,
        position_id: posId,
        role_id: roleId,
        nama_lengkap: u.nama_lengkap,
        email: emailKey,
        password_hash: defaultHash,
        role_name: u.role_name,
        status: u.status,
      });
      if (!usrErr) {
        emailSet.add(emailKey);
        usersAdded++;
      }
    }

    // 5. Sync Periods (16 periods)
    const { data: existingPeriods } = await supabase.from("mbg_periods").select("name");
    const periodSet = new Set(
      (existingPeriods || []).map((p) => String(p.name).toLowerCase().trim())
    );
    let periodsAdded = 0;

    for (const per of DAPUR_ONLINE_PERIODS) {
      const key = per.name.toLowerCase().trim();
      if (periodSet.has(key)) continue;

      const { error: perErr } = await supabase.from("mbg_periods").insert({
        sppg_id: sppgId,
        name: per.name,
        start_date: per.start_date,
        end_date: per.end_date,
        status: per.status,
      });
      if (!perErr) {
        periodSet.add(key);
        periodsAdded++;
      }
    }

    return NextResponse.json({
      status: "success",
      message: `Sinkronisasi Dapur Online selesai: +${posAdded} posisi, +${rolesAdded} role, +${usersAdded} pengguna/relawan, +${periodsAdded} periode.`,
      summary: { posAdded, rolesAdded, usersAdded, periodsAdded },
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Gagal menyinkronkan data Dapur Online.";
    return NextResponse.json({ status: "error", message: msg }, { status: 500 });
  }
}

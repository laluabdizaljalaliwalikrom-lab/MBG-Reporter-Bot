export interface SettingResponse {
  key: string;
  value: string | null;
  error?: string;
}

export async function getSettingApi(key: string): Promise<string | null> {
  try {
    const res = await fetch(`/api/settings?key=${encodeURIComponent(key)}`);
    const json = await res.json();
    if (res.ok && json.value !== undefined) {
      return json.value;
    }
    return null;
  } catch (err) {
    console.error(`getSettingApi ${key} error:`, err);
    return null;
  }
}

export async function saveSettingApi(key: string, value: string): Promise<{ success: boolean; message?: string }> {
  try {
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key, value }),
    });
    const json = await res.json();
    if (res.ok && !json.error) {
      return { success: true };
    }
    return { success: false, message: json.error || "Gagal menyimpan pengaturan." };
  } catch (err) {
    console.error(`saveSettingApi ${key} error:`, err);
    return { success: false, message: "Terjadi kesalahan jaringan." };
  }
}

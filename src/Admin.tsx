import { useEffect, useState } from "react";
import { ArrowLeft, Loader2, Shirt, Trash2, Upload, X } from "lucide-react";
import { fonts, leagues, leagueName, type Font } from "./content";
import { supabase } from "./supabaseClient";
import { Jersey } from "./Jersey";

type JerseyRow = {
  id: string;
  font_id: number;
  club: string;
  season: string;
  image_path: string;
};

function publicUrl(path: string) {
  const { data } = supabase.storage.from("jerseys").getPublicUrl(path);
  return data.publicUrl;
}

async function loadJerseys(): Promise<JerseyRow[]> {
  const { data, error } = await supabase.from("jerseys").select("*");
  if (error) throw error;
  return data ?? [];
}

export function JerseyAdmin({ back }: { back: () => void }) {
  const [rows, setRows] = useState<JerseyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState<number | string | null>(null);

  const refresh = () => {
    setLoading(true);
    loadJerseys()
      .then((d) => {
        setRows(d);
        setError("");
      })
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(refresh, []);

  const replace = async (f: Font, club: string, season: string, file: File) => {
    if (typeof f.id !== "number") return;
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size > 5*1024*1024) { setError("Choose a JPG, PNG or WebP image up to 5 MB."); return; }
    setSaving(f.id);setError("");
    const path = "font-"+f.id+"-"+crypto.randomUUID()+"."+file.name.split(".").pop()?.toLowerCase();
    let uploaded=false, committed=false;
    try {
      const up=await supabase.storage.from("jerseys").upload(path,file,{upsert:false});
      if(up.error) throw up.error;
      uploaded=true;
      const old=rows.find(r=>r.font_id===f.id);
      const values={font_id:f.id,club,season,image_path:path};
      const res=old?await supabase.from("jerseys").update(values).eq("id",old.id).select("id").single():await supabase.from("jerseys").insert(values).select("id").single();
      if(res.error) throw res.error;
      committed=true;
      if(old) await supabase.storage.from("jerseys").remove([old.image_path]);
      refresh();
    }catch(e){if(uploaded&&!committed)await supabase.storage.from("jerseys").remove([path]);setError(e instanceof Error?e.message:"Upload failed.");}
    finally{setSaving(null);}
  };
  const remove = async(row:JerseyRow)=>{
    if(!confirm("Remove this jersey photo?"))return;
    setSaving(row.font_id);setError("");
    try{
      const del=await supabase.from("jerseys").delete().eq("id",row.id).select("id").single();
      if(del.error)throw del.error;
      await supabase.storage.from("jerseys").remove([row.image_path]);
      refresh();
    }catch(e){setError(e instanceof Error?e.message:"Delete failed.");}finally{setSaving(null);}
  };

  return (
    <section className="page admin">
      <a
        className="back"
        href="#fonts"
        onClick={(e) => {
          e.preventDefault();
          back();
        }}
      >
        <ArrowLeft /> Back to store
      </a>
      <h1>Admin dashboard</h1>
      <p className="lede">
        Upload the latest jersey photo for each club. The font stays the same —
        only the shirt behind COLE 27 changes. Photos appear on the store
        immediately.
      </p>
      {error && (
        <p className="demo error" role="alert">
          <X size={16} /> {error}
        </p>
      )}
      {loading ? (
        <p className="row loading">
          <Loader2 className="spin" /> Loading jerseys…
        </p>
      ) : (
        <div className="admin-grid">
          {fonts.map((f) => (
            <AdminCard
              f={f}
              row={rows.find((r) => r.font_id === f.id)}
              onSave={replace}
              onRemove={remove}
              saving={saving === f.id}
              key={f.id}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function AdminCard({
  f,
  row,
  onSave,
  onRemove,
  saving,
}: {
  f: Font;
  row?: JerseyRow;
  onSave: (f: Font, club: string, season: string, file: File) => void;
  onRemove: (row: JerseyRow) => void;
  saving: boolean;
}) {
  const [club, setClub] = useState(row?.club ?? f.jersey.club);
  const [season, setSeason] = useState(row?.season ?? f.jersey.season);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState(
    row ? publicUrl(row.image_path) : "",
  );
  useEffect(() => {
    setClub(row?.club ?? f.jersey.club);
    setSeason(row?.season ?? f.jersey.season);
    setPreview(row ? publicUrl(row.image_path) : "");
  }, [row]);

  const pick = (fl: File | null) => {
    setFile(fl);
    setPreview(fl ? URL.createObjectURL(fl) : row ? publicUrl(row.image_path) : "");
  };

  return (
    <article className="admin-card">
      <div className="admin-preview">
        {preview ? (
          <img src={preview} alt={club + " jersey"} />
        ) : (
          <Jersey f={f} small />
        )}
        <span className="admin-league">{leagueName(f.league)}</span>
      </div>
      <h3>{f.name}</h3>
      <label>
        Club
        <input
          value={club}
          onChange={(e) => setClub(e.target.value)}
          placeholder="Club name"
        />
      </label>
      <label>
        Season
        <input
          value={season}
          onChange={(e) => setSeason(e.target.value)}
          placeholder="e.g. 2026/27 home kit"
        />
      </label>
      <label className="file-label">
        Jersey photo
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => pick(e.target.files?.[0] ?? null)}
        />
      </label>
      <div className="admin-actions">
        <button
          className="cta"
          disabled={!file || saving || !club.trim() || !season.trim()}
          onClick={() => file && onSave(f, club.trim(), season.trim(), file)}
        >
          {saving ? <Loader2 className="spin" /> : <Upload size={17} />}
          {row ? "Replace jersey" : "Upload jersey"}
        </button>
        {row && (
          <button
            className="under"
            disabled={saving}
            onClick={() => onRemove(row)}
          >
            <Trash2 size={15} /> Remove
          </button>
        )}
      </div>
    </article>
  );
}

export type { JerseyRow };
export { publicUrl, loadJerseys };

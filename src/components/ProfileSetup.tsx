import { FormEvent, useState } from "react";
import { motion } from "framer-motion";
import { Loader2 } from "lucide-react";
import { BrandLogo } from "./Bits";
import LeafMascot from "./LeafMascot";
import { supabase } from "../lib/supabase";
import { useAuth } from "../context/AuthContext";

// Shown once after signup (and to existing customers with an incomplete profile).
// Writes only to the signed-in user's own profile row.
export default function ProfileSetup({ onDone }: { onDone: () => void }) {
  const { user, setName } = useAuth();
  const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setErr("");
    const f = new FormData(e.currentTarget);
    const first = String(f.get("first")).trim(), last = String(f.get("last")).trim(), loc = String(f.get("loc")).trim(), country = String(f.get("country")).trim();
    const ageRaw = String(f.get("age")).trim();
    if (first.length < 2) return setErr("Please enter your first name.");
    const age = ageRaw ? Number(ageRaw) : null;
    if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) return setErr("Please enter a valid age (or leave it empty).");
    if (!loc) return setErr("Please enter your city.");
    if (!country) return setErr("Please enter your country.");
    setBusy(true);
    try {
      const { error } = await supabase.from("profiles").update({
        first_name: first, last_name: last, age, location: loc, country, onboarded: true,
        full_name: [first, last].filter(Boolean).join(" "),
      }).eq("id", user!.id);
      if (error) setErr("Couldn't save your profile. Please try again.");
      else { setName([first, last].filter(Boolean).join(" ")); onDone(); }
    } finally { setBusy(false); }
  };
  return (
    <main className="flex min-h-screen items-center justify-center bg-mint p-4">
      <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="card w-full max-w-md space-y-4 bg-cream p-6 shadow-[5px_5px_0_#202020]">
        <div className="flex justify-center"><BrandLogo /></div>
        <div className="flex justify-center"><LeafMascot size={100} /></div>
        <div className="text-center">
          <h1 className="text-xl font-extrabold">Welcome to your Little Leaf!</h1>
          <p className="mt-1 text-sm font-semibold text-text/70">Complete your profile to get started.</p>
        </div>
        <form onSubmit={submit} className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <input name="first" className="input" placeholder="First name" autoComplete="given-name" required />
            <input name="last" className="input" placeholder="Surname (optional)" autoComplete="family-name" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input name="age" className="input" type="number" min="1" max="120" placeholder="Age (optional)" />
            <input name="loc" className="input" placeholder="City / Location" autoComplete="address-level2" required />
          </div>
          <input name="country" className="input" placeholder="Country" autoComplete="country-name" required />
          {err && <p role="alert" className="text-sm font-bold text-[#B3261E]">{err}</p>}
          <button disabled={busy} className="btn-primary w-full disabled:opacity-60">{busy && <Loader2 size={16} className="animate-spin" />}{busy ? "Saving…" : "Save and Continue"}</button>
        </form>
      </motion.div>
    </main>);
}

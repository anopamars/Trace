import React, { useState, useEffect, useMemo, useCallback, useRef } from "react";
declare global { interface Window { L?: any } }
import { supabase } from "./lib/supabase";
import {
  Clock, Route as RouteIcon, BarChart3, Search,
  Compass, ChevronRight, X, Pencil, Trash2, Home,
  Navigation, Sparkles, Settings as SettingsIcon, Sun, Moon,
  CalendarDays, Play, Pause, RefreshCw, MapPinned, TrendingUp, Map as MapIcon,
  Camera, ShieldCheck, ChevronLeft, User, Plus, LogOut, AlertTriangle,
} from "lucide-react";

// ---------- accent palette (fixed across themes) ----------
const ACCENT = { purple: "#a855f7", green: "#22c55e", red: "#ef4444", blue: "#3b82f6" };
const ACCENT_LIST = [ACCENT.purple, ACCENT.green, ACCENT.red, ACCENT.blue];
const CATEGORY_ORDER = ["Coffee", "Grocery", "Gym", "Restaurant", "Friend", "Office", "Park", "Bookstore", "Pharmacy", "Bar", "Museum", "Other"];
function categoryColor(cat) {
  const idx = CATEGORY_ORDER.indexOf(cat);
  return ACCENT_LIST[(idx < 0 ? 0 : idx) % 4];
}
const CATEGORY_ICONS = {
  Coffee: "☕", Grocery: "🥬", Gym: "🏋", Restaurant: "🍜",
  Friend: "🏠", Office: "🏢", Park: "🌳", Bookstore: "📚",
  Pharmacy: "⚕", Bar: "🍸", Museum: "🖼", Other: "📍",
};

// ---------- theme tokens ----------
function useThemeTokens(theme) {
  return useMemo(() => {
    if (theme === "light") {
      return {
        bg: "#ffffff", text: "#000000",
        pageBg: "bg-white", pageText: "text-black",
        card: "bg-white", cardAlt: "bg-neutral-50",
        border: "border-neutral-300", borderSoft: "border-neutral-200",
        muted: "text-neutral-500", dim: "text-neutral-600",
        hover: "hover:bg-neutral-100", inputBg: "bg-white",
        invertBtn: "bg-black text-white", invertBtnHover: "hover:bg-neutral-800",
        placeholder: "placeholder-neutral-400",
        mapBg: "#ffffff", mapGrid: "#e6e6e6", mapText: "#000000", mapDim: "#8a8a8a",
      };
    }
    return {
      bg: "#000000", text: "#ffffff",
      pageBg: "bg-black", pageText: "text-white",
      card: "bg-black", cardAlt: "bg-neutral-950",
      border: "border-neutral-800", borderSoft: "border-neutral-900",
      muted: "text-neutral-500", dim: "text-neutral-400",
      hover: "hover:bg-neutral-900", inputBg: "bg-black",
      invertBtn: "bg-white text-black", invertBtnHover: "hover:bg-neutral-200",
      placeholder: "placeholder-neutral-600",
      mapBg: "#000000", mapGrid: "#1a1a1a", mapText: "#ffffff", mapDim: "#666666",
    };
  }, [theme]);
}

// ---------- deterministic pseudo-random helpers (for map layout only) ----------
function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) { h = (h << 5) - h + str.charCodeAt(i); h |= 0; }
  return Math.abs(h);
}
function seededPoint(seed, cx, cy, spread) {
  const h = hash(seed);
  const angle = (h % 360) * (Math.PI / 180);
  const dist = 40 + (h % 100) * (spread / 100);
  return { x: cx + Math.cos(angle) * dist, y: cy + Math.sin(angle) * dist };
}

// ---------- initial (empty) state — no mock data ----------
function buildInitialState() {
  return {
    trips: [],
    visits: [],
    profile: { name: "", email: "", avatar: "" },
    settings: { theme: "dark" },
    onboarded: false,
  };
}

// ---------- Supabase persistence ----------
async function loadCloudState() {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [{ data: profile }, { data: trips }, { data: visits }] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, avatar_url, theme").eq("id", user.id).maybeSingle(),
    supabase.from("trips").select("id, name, start_date, end_date").eq("user_id", user.id).order("start_date", { ascending: false }),
    supabase.from("visits").select("id, trip_id, place_name, address, category, arrived_at, departed_at, duration_minutes, notes, latitude, longitude, place_id, source").eq("user_id", user.id).order("arrived_at", { ascending: false })
  ]);
  return {
    trips: (trips || []).map(tr => ({ id: tr.id, date: tr.start_date, label: tr.name || dateLabel(tr.start_date) })),
    visits: (visits || []).map(v => ({ id:v.id, trip_id:v.trip_id, place_name:v.place_name, address:v.address||"", category:v.category||"Other", date:v.arrived_at.slice(0,10), arrival_time:new Date(v.arrived_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hour12:false}), departure_time:v.departed_at?new Date(v.departed_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit",hour12:false}):"", duration_min:v.duration_minutes??0, notes:v.notes||"", latitude:v.latitude, longitude:v.longitude, place_id:v.place_id, source:v.source })) ,
    profile:{id:user.id,name:profile?.full_name||user.user_metadata?.full_name||"",email:profile?.email||user.email||"",avatar:profile?.avatar_url||""},
    settings:{theme:profile?.theme||"dark"}, onboarded:true
  };
}
function isoFromDateTime(date,time){ return new Date(`${date}T${time||"00:00"}:00`).toISOString(); }

function formatDuration(min) {
  const h = Math.floor(min / 60), m = min % 60;
  return h === 0 ? `${m}m` : `${h}h ${m}m`;
}
function dateLabel(dateStr) {
  return new Date(dateStr + "T00:00:00").toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" });
}
function timeToMinutes(t) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}

// ---------- Pill ----------
function Pill({ children, color, t }) {
  return (
    <span
      style={{ fontFamily: "'IBM Plex Mono', monospace", fontSize: "10px", letterSpacing: "0.08em", borderColor: color || undefined, color: color || undefined }}
      className={`uppercase px-2 py-1 rounded-full border ${color ? "" : `${t.border} ${t.dim}`}`}
    >
      {children}
    </span>
  );
}

// ---------- Empty state ----------
function EmptyState({ icon: Icon, title, body, actionLabel, onAction, t }) {
  return (
    <div className={`flex flex-col items-center text-center gap-3 py-16 border ${t.borderSoft} rounded-lg ${t.cardAlt}`}>
      <div className={`w-12 h-12 rounded-full border ${t.border} flex items-center justify-center`}>
        <Icon size={20} className={t.muted} />
      </div>
      <div>
        <h3 style={{ fontFamily: "'Fraunces', serif" }} className={`${t.pageText} text-base`}>{title}</h3>
        <p className={`${t.muted} text-sm mt-1 max-w-xs`} style={{ fontFamily: "'Inter', sans-serif" }}>{body}</p>
      </div>
      {actionLabel && (
        <button onClick={onAction} className={`mt-1 flex items-center gap-1.5 text-sm px-4 py-2 rounded-md ${t.invertBtn} ${t.invertBtnHover}`} style={{ fontFamily: "'Inter', sans-serif" }}>
          <Plus size={14} /> {actionLabel}
        </button>
      )}
    </div>
  );
}

// ---------- Authentication ----------
function AuthScreen({ mode, onModeChange, onAuthenticated, t }) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const isSignUp = mode === "signup";

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!email.trim() || !email.includes("@")) return setError("Enter a valid email address.");
    if (password.length < 6) return setError("Use at least 6 characters for your password.");
    if (isSignUp && !name.trim()) return setError("Enter your name to continue.");

    setBusy(true);
    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: name.trim() } },
        });
        if (error) throw error;
        if (!data.session) {
          setConfirmationSent(true);
          return;
        }
        await onAuthenticated();
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        if (!data.session) throw new Error("We couldn't create a session. Please try again.");
        await onAuthenticated();
      }
    } catch (err) {
      const message = err?.message || "Something went wrong. Please try again.";
      if (/email not confirmed/i.test(message)) {
        setError("Your email hasn't been confirmed yet. Check your inbox or resend the confirmation email below.");
      } else if (/invalid login credentials/i.test(message)) {
        setError("Email or password is incorrect.");
      } else if (/already registered|user already exists/i.test(message)) {
        setError("An account with this email already exists. Sign in instead.");
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation() {
    if (!email.trim()) return setError("Enter your email first.");
    setBusy(true);
    setError("");
    try {
      const { error } = await supabase.auth.resend({ type: "signup", email: email.trim() });
      if (error) throw error;
      setConfirmationSent(true);
    } catch (err) {
      setError(err?.message || "Couldn't resend the confirmation email.");
    } finally {
      setBusy(false);
    }
  }

  async function sendReset() {
    if (!email.trim() || !email.includes("@")) return setError("Enter your account email first.");
    setBusy(true);
    setError("");
    try {
      const redirectTo = typeof window !== "undefined" ? window.location.origin : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (error) throw error;
      setResetSent(true);
    } catch (err) {
      setError(err?.message || "Couldn't send the password reset email.");
    } finally {
      setBusy(false);
    }
  }

  if (confirmationSent) {
    return (
      <div className={`min-h-screen w-full flex items-center justify-center px-5 ${t.pageBg}`} style={{ background: t.bg, color: t.text }}>
        <div className="w-full max-w-sm flex flex-col gap-6 text-center">
          <div className={`mx-auto w-12 h-12 rounded-full border ${t.border} flex items-center justify-center`}><ShieldCheck size={22} /></div>
          <div>
            <h1 style={{ fontFamily: "'Fraunces', serif" }} className={`text-2xl ${t.pageText}`}>Check your email</h1>
            <p className={`text-sm ${t.muted} mt-2`} style={{ fontFamily: "'Inter', sans-serif" }}>
              We sent a confirmation link to <strong className={t.pageText}>{email}</strong>. Confirm it, then return here and sign in.
            </p>
          </div>
          {error && <p className="text-xs text-red-500">{error}</p>}
          <button disabled={busy} onClick={resendConfirmation} className={`w-full py-3 rounded-lg text-sm ${t.invertBtn} ${t.invertBtnHover} disabled:opacity-50`}>
            {busy ? "Sending…" : "Resend confirmation email"}
          </button>
          <button onClick={() => { setConfirmationSent(false); onModeChange("signin"); }} className={`text-sm ${t.muted} ${t.hover} py-2 rounded-md`}>
            Back to sign in
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen w-full flex items-center justify-center px-5 ${t.pageBg}`} style={{ background: t.bg, color: t.text }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,500&family=Inter:wght@400;500&family=IBM+Plex+Mono:wght@400;500&display=swap');`}</style>
      <form onSubmit={submit} className="w-full max-w-sm flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <div className={`w-12 h-12 rounded-full border ${t.border} flex items-center justify-center`}><Compass size={22} /></div>
          <div>
            <h1 style={{ fontFamily: "'Fraunces', serif" }} className={`text-2xl ${t.pageText}`}>{isSignUp ? "Welcome to Trace" : "Welcome back"}</h1>
            <p className={`text-sm ${t.muted} mt-1`} style={{ fontFamily: "'Inter', sans-serif" }}>
              {isSignUp ? "Create your account to start your visit log." : "Sign in to continue your personal visit history."}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          {isSignUp && <label className="flex flex-col gap-1"><span className={`text-[10px] uppercase tracking-widest ${t.muted}`}>Name</span><input value={name} onChange={e => setName(e.target.value)} placeholder="Jordan Rivera" className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2.5 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`} autoComplete="name" /></label>}
          <label className="flex flex-col gap-1"><span className={`text-[10px] uppercase tracking-widest ${t.muted}`}>Email</span><input value={email} onChange={e => { setEmail(e.target.value); setError(""); }} placeholder="jordan@example.com" type="email" className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2.5 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`} autoComplete="email" /></label>
          <label className="flex flex-col gap-1"><span className={`text-[10px] uppercase tracking-widest ${t.muted}`}>Password</span><input value={password} onChange={e => { setPassword(e.target.value); setError(""); }} type="password" placeholder="At least 6 characters" className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2.5 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`} autoComplete={isSignUp ? "new-password" : "current-password"} /></label>
          {!isSignUp && <button type="button" onClick={sendReset} className={`self-end text-xs ${t.muted} hover:underline`}>Forgot password?</button>}
          {error && <p className="text-xs text-red-500">{error}</p>}
          {resetSent && <p className="text-xs text-green-500">Password reset email sent. Check your inbox.</p>}
        </div>

        <button disabled={busy} type="submit" className={`w-full py-3 rounded-lg font-medium text-sm ${t.invertBtn} ${t.invertBtnHover} disabled:opacity-50`}>{busy ? "Please wait…" : isSignUp ? "Create account" : "Sign in"}</button>
        <button type="button" onClick={() => { setError(""); setResetSent(false); onModeChange(isSignUp ? "signin" : "signup"); }} className={`text-sm ${t.muted} hover:underline`}>
          {isSignUp ? "Already have an account? Sign in" : "New to Trace? Create an account"}
        </button>
        <p className={`text-xs ${t.muted} text-center`}>Your session stays securely signed in on this device until you sign out.</p>
      </form>
    </div>
  );
}

// ---------- Add visit modal ----------
function AddVisitModal({ onClose, onSave, t }) {
  const today = new Date().toISOString().slice(0, 10);
  const [placeName, setPlaceName] = useState("");
  const [address, setAddress] = useState("");
  const [category, setCategory] = useState(CATEGORY_ORDER[0]);
  const [date, setDate] = useState(today);
  const [arrival, setArrival] = useState("");
  const [departure, setDeparture] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");

  function submit() {
    if (!placeName.trim()) { setError("Add a place name."); return; }
    if (!arrival || !departure) { setError("Add both an arrival and departure time."); return; }
    let mins = timeToMinutes(departure) - timeToMinutes(arrival);
    if (mins <= 0) mins += 24 * 60;
    onSave({
      place_name: placeName.trim(),
      address: address.trim(),
      category,
      date,
      arrival_time: arrival,
      departure_time: departure,
      duration_min: mins,
      notes: notes.trim(),
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className={`relative w-full sm:max-w-md sm:rounded-xl rounded-t-xl border ${t.border} ${t.pageBg} max-h-[90vh] flex flex-col`}>
        <div className={`flex items-center justify-between px-5 py-4 border-b ${t.borderSoft}`}>
          <h2 style={{ fontFamily: "'Fraunces', serif" }} className={`text-lg ${t.pageText}`}>Log a visit</h2>
          <button onClick={onClose} className={`p-1 rounded-md ${t.hover} ${t.muted}`} aria-label="Close"><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Place name</span>
            <input value={placeName} onChange={(e) => { setPlaceName(e.target.value); setError(""); }} placeholder="Tandem Coffee Roasters"
              className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`} style={{ fontFamily: "'Inter', sans-serif" }} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Address</span>
            <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="88 Congress St"
              className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`} style={{ fontFamily: "'Inter', sans-serif" }} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Category</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} focus:outline-none`} style={{ fontFamily: "'Inter', sans-serif" }}>
              {CATEGORY_ORDER.map((c) => <option key={c} value={c}>{CATEGORY_ICONS[c]} {c}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} focus:outline-none`} style={{ fontFamily: "'Inter', sans-serif" }} />
          </label>
          <div className="flex gap-3">
            <label className="flex flex-col gap-1 flex-1">
              <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Arrival</span>
              <input type="time" value={arrival} onChange={(e) => { setArrival(e.target.value); setError(""); }}
                className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} focus:outline-none`} style={{ fontFamily: "'Inter', sans-serif" }} />
            </label>
            <label className="flex flex-col gap-1 flex-1">
              <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Departure</span>
              <input type="time" value={departure} onChange={(e) => { setDeparture(e.target.value); setError(""); }}
                className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} focus:outline-none`} style={{ fontFamily: "'Inter', sans-serif" }} />
            </label>
          </div>
          <label className="flex flex-col gap-1">
            <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Notes (optional)</span>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2}
              className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} ${t.placeholder} focus:outline-none resize-none`} style={{ fontFamily: "'Inter', sans-serif" }} />
          </label>
          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
        <div className={`px-5 py-4 border-t ${t.borderSoft} flex gap-2 justify-end`}>
          <button onClick={onClose} className={`text-sm px-4 py-2 rounded-md ${t.dim} ${t.hover}`}>Cancel</button>
          <button onClick={submit} className={`text-sm px-4 py-2 rounded-md ${t.invertBtn} ${t.invertBtnHover} font-medium`}>Save visit</button>
        </div>
      </div>
    </div>
  );
}

// ---------- Real location + map infrastructure ----------
function loadLeaflet() {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("Map is only available in the browser."));
    if (window.L) return resolve(window.L);
    const existing = document.querySelector('script[data-trace-leaflet="1"]');
    const finish = () => window.L ? resolve(window.L) : reject(new Error("Map library failed to load."));
    if (existing) { existing.addEventListener("load", finish, { once: true }); existing.addEventListener("error", () => reject(new Error("Map library failed to load.")), { once: true }); return; }
    if (!document.querySelector('link[data-trace-leaflet-css="1"]')) {
      const link = document.createElement("link"); link.rel = "stylesheet"; link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"; link.dataset.traceLeafletCss = "1"; document.head.appendChild(link);
    }
    const script = document.createElement("script"); script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"; script.async = true; script.dataset.traceLeaflet = "1"; script.onload = finish; script.onerror = () => reject(new Error("Map library failed to load.")); document.body.appendChild(script);
  });
}

async function finalizeStopCandidate(userId, candidateId) {
  const { data: candidate, error } = await supabase.from("place_candidates").select("*").eq("id", candidateId).eq("user_id", userId).single();
  if (error || !candidate || candidate.status !== "candidate" || !candidate.departed_at || Number(candidate.duration_minutes) < 10) return;
  try {
    const response = await fetch(`/api/reverse-geocode?lat=${encodeURIComponent(candidate.latitude)}&lon=${encodeURIComponent(candidate.longitude)}`);
    if (!response.ok) return;
    const place = await response.json();
    const { data: trip } = await supabase.from("trips").select("id,start_date,name").eq("user_id", userId).eq("start_date", candidate.arrived_at.slice(0,10)).maybeSingle();
    let tripId = trip?.id;
    if (!tripId) {
      const { data: created } = await supabase.from("trips").insert({ user_id: userId, name: dateLabel(candidate.arrived_at.slice(0,10)), start_date: candidate.arrived_at.slice(0,10), end_date: candidate.departed_at.slice(0,10) }).select("id").single();
      tripId = created?.id;
    }
    const { data: visit } = await supabase.from("visits").insert({
      user_id: userId, trip_id: tripId || null, place_name: place.place_name || "Unknown place", address: place.address || null,
      place_id: place.place_id || null, category: place.category || "Other", latitude: candidate.latitude, longitude: candidate.longitude,
      location_accuracy_m: candidate.radius_m, arrived_at: candidate.arrived_at, departed_at: candidate.departed_at, notes: null, source: "automatic"
    }).select("id").single();
    await supabase.from("place_candidates").update({ status: "converted", visit_id: visit?.id || null, place_id: place.place_id || null, place_name: place.place_name || null, address: place.address || null, category: place.category || null, confidence: 0.85 }).eq("id", candidateId);
  } catch (_) { /* A failed place lookup leaves the candidate intact for retry. */ }
}

function useLocationTracker(enabled) {
  const [position, setPosition] = useState(null);
  const [permission, setPermission] = useState("unknown");
  const [error, setError] = useState("");
  const lastSaved = useRef(0);
  const lastPoint = useRef(null);

  useEffect(() => {
    if (!enabled || typeof navigator === "undefined" || !navigator.geolocation) return;
    setError("");
    const watchId = navigator.geolocation.watchPosition(async (pos) => {
      setPermission("granted");
      const coords = pos.coords;
      const next = { latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy, speed: coords.speed, heading: coords.heading };
      setPosition(next);
      const now = Date.now();
      const prev = lastPoint.current;
      const movedEnough = !prev || haversineMeters(prev.latitude, prev.longitude, next.latitude, next.longitude) >= 50;
      if (now - lastSaved.current >= 60000 || movedEnough) {
        const { data: { user } } = await supabase.auth.getUser();
        if (user) {
          await supabase.from("location_events").insert({ user_id: user.id, latitude: next.latitude, longitude: next.longitude, accuracy_m: next.accuracy, speed_mps: next.speed, heading_deg: next.heading, captured_at: new Date(pos.timestamp).toISOString(), source: "browser" });
          const { data: stop } = await supabase.rpc("process_location_event", {
            p_user_id: user.id, p_latitude: next.latitude, p_longitude: next.longitude,
            p_accuracy_m: next.accuracy || 50, p_at: new Date(pos.timestamp).toISOString()
          });
          const closed = Array.isArray(stop) ? stop[0] : stop;
          if (closed?.closed_candidate_id && Number(closed.closed_duration_minutes) >= 10) {
            await finalizeStopCandidate(user.id, closed.closed_candidate_id);
          }
          lastSaved.current = now; lastPoint.current = next;
        }
      }
    }, (err) => {
      if (err.code === 1) setPermission("denied");
      setError(err.message || "Location access failed.");
    }, { enableHighAccuracy: true, maximumAge: 15000, timeout: 20000 });
    return () => navigator.geolocation.clearWatch(watchId);
  }, [enabled]);

  return { position, permission, error };
}

function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat/2)**2 + Math.cos(lat1*rad) * Math.cos(lat2*rad) * Math.sin(dLon/2)**2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function RealMap({ visits, currentPosition, selectedVisit, t }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !ref.current || mapRef.current) return;
      const map = L.map(ref.current, { zoomControl: false, attributionControl: true }).setView([-17.8252, 31.0335], 12);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      mapRef.current = map;
      setTimeout(() => map.invalidateSize(), 100);
    }).catch(() => {});
    return () => { cancelled = true; if (mapRef.current) { mapRef.current.remove(); mapRef.current = null; } };
  }, []);

  useEffect(() => {
    const L = window.L;
    const map = mapRef.current;
    if (!L || !map) return;
    markersRef.current.forEach((m) => m.remove()); markersRef.current = [];
    const points = visits.filter(v => Number.isFinite(v.latitude) && Number.isFinite(v.longitude));
    points.forEach(v => {
      const marker = L.marker([v.latitude, v.longitude]).addTo(map).bindPopup(`<strong>${escapeHtml(v.place_name)}</strong><br/>${escapeHtml(v.address || v.category || "Visit")}`);
      markersRef.current.push(marker);
    });
    if (currentPosition) {
      const accuracy = currentPosition.accuracy || 30;
      const marker = L.circleMarker([currentPosition.latitude, currentPosition.longitude], { radius: 8, color: "#22c55e", fillColor: "#22c55e", fillOpacity: 1, weight: 3 }).addTo(map).bindPopup("Your current location");
      const circle = L.circle([currentPosition.latitude, currentPosition.longitude], { radius: accuracy, color: "#22c55e", fillColor: "#22c55e", fillOpacity: 0.08, weight: 1 }).addTo(map);
      markersRef.current.push(marker, circle);
      if (selectedVisit === "current") map.setView([currentPosition.latitude, currentPosition.longitude], Math.max(map.getZoom(), 15));
    }
    if (selectedVisit && selectedVisit !== "current") map.setView([selectedVisit.latitude, selectedVisit.longitude], 16);
    else if (!currentPosition && points.length) map.fitBounds(points.map(v => [v.latitude, v.longitude]), { padding: [30, 30], maxZoom: 15 });
  }, [visits, currentPosition, selectedVisit]);
  return <div ref={ref} className="w-full h-[460px]" aria-label="Interactive Trace map" />;
}
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c])); }

// ---------- Map view ----------
function MapView({ trips, visits, t, onAdd }) {
  const [selectedTrip, setSelectedTrip] = useState(trips[0]?.id ?? null);
  const [tracking, setTracking] = useState(false);
  const [selectedVisit, setSelectedVisit] = useState(null);
  const { position, permission, error } = useLocationTracker(tracking);

  useEffect(() => {
    if (trips.length && !trips.find((tr) => tr.id === selectedTrip)) setSelectedTrip(trips[0].id);
    if (!trips.length) setSelectedTrip(null);
  }, [trips, selectedTrip]);

  const tripVisits = visits.filter((v) => v.trip_id === selectedTrip && Number.isFinite(v.latitude) && Number.isFinite(v.longitude));
  const selectedTripAllVisits = visits.filter((v) => v.trip_id === selectedTrip);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          {trips.map((tr) => <button key={tr.id} onClick={() => setSelectedTrip(tr.id)} style={{fontFamily:"'IBM Plex Mono', monospace"}} className={`text-xs px-3 py-1.5 rounded-full border ${selectedTrip === tr.id ? t.invertBtn + " border-transparent" : `${t.border} ${t.dim} ${t.hover}`}`}>{tr.date}</button>)}
          {!trips.length && <span className={`text-xs ${t.muted}`}>No trips yet</span>}
        </div>
        <button onClick={() => setTracking(v => !v)} className={`text-xs px-3 py-2 rounded-md border flex items-center gap-2 ${tracking ? "border-green-500 text-green-500" : `${t.border} ${t.dim} ${t.hover}`}`}>
          <span className={`w-2 h-2 rounded-full ${tracking ? "bg-green-500 animate-pulse" : "bg-neutral-500"}`} /> {tracking ? "Location active" : "Enable location"}
        </button>
      </div>

      {error && <div className="text-xs text-red-500 border border-red-500/30 rounded-md p-3">{error} {permission === "denied" ? "Allow location access in your browser settings to use current location." : ""}</div>}
      {permission === "granted" && position && <div className={`text-xs ${t.dim}`} style={{fontFamily:"'IBM Plex Mono', monospace"}}>GPS ±{Math.round(position.accuracy || 0)}m · {position.latitude.toFixed(5)}, {position.longitude.toFixed(5)}</div>}

      <div className={`relative rounded-lg border ${t.border} overflow-hidden bg-neutral-100`}>
        <RealMap visits={tripVisits} currentPosition={position} selectedVisit={selectedVisit} t={t} />
        <div className="absolute top-3 left-3 z-[1000] bg-white/90 backdrop-blur rounded-md px-3 py-2 text-xs text-black shadow-sm">{tracking ? "Tracking is on" : "Map ready"}</div>
      </div>

      <div className={`flex gap-2 flex-wrap text-xs ${t.dim}`} style={{fontFamily:"'IBM Plex Mono', monospace"}}>
        <span>● green = current</span><span>● visit = saved place</span><span>{tripVisits.length} mapped stop{tripVisits.length !== 1 ? "s" : ""}</span><span>© OpenStreetMap contributors</span>
      </div>

      {selectedTrip && selectedTripAllVisits.some(v => !Number.isFinite(v.latitude) || !Number.isFinite(v.longitude)) && (
        <div className={`border ${t.borderSoft} rounded-lg p-4 ${t.cardAlt}`}>
          <p className={`text-xs ${t.muted}`}>Some visits do not have coordinates yet. New manual visits can be upgraded with GPS coordinates, and future automatic stops will always store coordinates.</p>
        </div>
      )}
    </div>
  );
}
// ---------- Timeline view ----------
function TimelineView({ trips, visits, onUpdateNotes, onDelete, onAdd, t }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [editingId, setEditingId] = useState(null);
  const [draftNote, setDraftNote] = useState("");

  const categories = useMemo(() => ["All", ...Array.from(new Set(visits.map((v) => v.category)))], [visits]);

  const filtered = visits
    .filter((v) => category === "All" || v.category === category)
    .filter((v) => query.trim() === "" || v.place_name.toLowerCase().includes(query.toLowerCase()) || v.address.toLowerCase().includes(query.toLowerCase()))
    .sort((a, b) => {
      const ta = trips.find((tr) => tr.id === a.trip_id)?.date ?? "";
      const tb = trips.find((tr) => tr.id === b.trip_id)?.date ?? "";
      if (ta !== tb) return tb.localeCompare(ta);
      return b.arrival_time.localeCompare(a.arrival_time);
    });

  const grouped = {};
  filtered.forEach((v) => {
    const date = trips.find((tr) => tr.id === v.trip_id)?.date ?? "Unknown";
    grouped[date] = grouped[date] || [];
    grouped[date].push(v);
  });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className={`absolute left-3 top-1/2 -translate-y-1/2 ${t.muted}`} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by place or address…"
            style={{ fontFamily: "'IBM Plex Mono', monospace" }}
            className={`w-full ${t.inputBg} border ${t.border} rounded-md pl-9 pr-3 py-2 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`}
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          style={{ fontFamily: "'IBM Plex Mono', monospace" }}
          className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} focus:outline-none`}
        >
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <button onClick={onAdd} className={`flex items-center justify-center gap-1.5 text-sm px-4 py-2 rounded-md ${t.invertBtn} ${t.invertBtnHover} shrink-0`} style={{ fontFamily: "'Inter', sans-serif" }}>
          <Plus size={15} /> Log visit
        </button>
      </div>

      {visits.length === 0 && (
        <EmptyState
          icon={Clock}
          title="Your log is empty"
          body="Trace hasn't recorded any visits yet. Log your first stop to start building your history."
          actionLabel="Log your first visit"
          onAction={onAdd}
          t={t}
        />
      )}

      {visits.length > 0 && Object.keys(grouped).length === 0 && (
        <div className={`${t.muted} text-sm py-10 text-center`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
          No visits match. Try clearing the search.
        </div>
      )}

      {Object.entries(grouped).map(([date, dayVisits]) => (
        <div key={date}>
          <div className={`${t.dim} text-xs uppercase tracking-widest mb-2 pb-1 border-b ${t.borderSoft}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
            {dateLabel(date)}
          </div>
          <div className={`relative pl-5 border-l ${t.borderSoft} flex flex-col gap-4`}>
            {dayVisits.map((v) => {
              const color = categoryColor(v.category);
              return (
                <div key={v.id} className="relative">
                  <div className="absolute -left-[26px] top-1.5 w-2.5 h-2.5 rounded-full border-2" style={{ background: color, borderColor: t.bg }} />
                  <div className={`${t.cardAlt} border ${t.borderSoft} rounded-lg p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-lg leading-none">{CATEGORY_ICONS[v.category] || "📍"}</span>
                          <h3 style={{ fontFamily: "'Fraunces', serif" }} className={`${t.pageText} text-base font-medium`}>{v.place_name}</h3>
                        </div>
                        {v.address && <p className={`${t.muted} text-xs mt-1`}>{v.address}</p>}
                      </div>
                      <div className="flex gap-1.5 shrink-0">
                        <button onClick={() => { setEditingId(v.id); setDraftNote(v.notes); }} className={`p-1.5 rounded-md ${t.muted} ${t.hover}`} aria-label="Edit note">
                          <Pencil size={14} />
                        </button>
                        <button onClick={() => onDelete(v.id)} className={`p-1.5 rounded-md ${t.muted} hover:text-red-500 ${t.hover}`} aria-label="Delete visit">
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className={`flex items-center gap-4 mt-3 text-xs ${t.dim}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
                      <span className="flex items-center gap-1"><Clock size={12} />{v.arrival_time}–{v.departure_time}</span>
                      <span>{formatDuration(v.duration_min)}</span>
                      <Pill color={color} t={t}>{v.category}</Pill>
                    </div>

                    {editingId === v.id ? (
                      <div className="mt-3 flex flex-col gap-2">
                        <textarea
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder="Add a note…"
                          rows={2}
                          style={{ fontFamily: "'Inter', sans-serif" }}
                          className={`w-full ${t.inputBg} border ${t.border} rounded-md p-2 text-sm ${t.pageText} ${t.placeholder} focus:outline-none resize-none`}
                        />
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => setEditingId(null)} className={`text-xs px-3 py-1.5 rounded-md ${t.dim} ${t.hover}`}>Cancel</button>
                          <button onClick={() => { onUpdateNotes(v.id, draftNote); setEditingId(null); }} className={`text-xs px-3 py-1.5 rounded-md ${t.invertBtn} font-medium`}>Save note</button>
                        </div>
                      </div>
                    ) : v.notes ? (
                      <p style={{ fontFamily: "'Inter', sans-serif" }} className={`mt-3 text-sm ${t.dim} italic`}>"{v.notes}"</p>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------- Stats view ----------
function StatsView({ trips, visits, t, onAdd }) {
  if (visits.length === 0) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No stats yet"
        body="Once you've logged a few visits, your exploration score and patterns will show up here."
        actionLabel="Log a visit"
        onAction={onAdd}
        t={t}
      />
    );
  }

  const totalVisits = visits.length;
  const totalMinutes = visits.reduce((s, v) => s + v.duration_min, 0);

  const byPlace = {};
  const placeCategory = {};
  visits.forEach((v) => { byPlace[v.place_name] = (byPlace[v.place_name] || 0) + 1; placeCategory[v.place_name] = v.category; });
  const mostVisited = Object.entries(byPlace).sort((a, b) => b[1] - a[1]).slice(0, 5);

  const byCategory = {};
  visits.forEach((v) => { byCategory[v.category] = (byCategory[v.category] || 0) + 1; });
  const maxCat = Math.max(...Object.values(byCategory), 1);

  const explorationScore = Math.min(100, Math.round((Object.keys(byPlace).length / Math.max(totalVisits, 1)) * 100));

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Visits logged", value: totalVisits },
          { label: "Time out", value: `${Math.round(totalMinutes / 60)}h ${totalMinutes % 60}m` },
          { label: "Places found", value: Object.keys(byPlace).length },
          { label: "Trips", value: trips.length },
        ].map((s) => (
          <div key={s.label} className={`border ${t.borderSoft} rounded-lg p-4 ${t.cardAlt}`}>
            <div style={{ fontFamily: "'Fraunces', serif" }} className={`text-2xl ${t.pageText}`}>{s.value}</div>
            <div style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-[10px] uppercase tracking-widest ${t.muted} mt-1`}>{s.label}</div>
          </div>
        ))}
      </div>

      <div className={`border ${t.borderSoft} rounded-lg p-5 ${t.cardAlt}`}>
        <div className="flex items-center justify-between mb-1">
          <h3 style={{ fontFamily: "'Fraunces', serif" }} className={`${t.pageText} text-lg flex items-center gap-2`}>
            <Sparkles size={16} /> Exploration score
          </h3>
          <span style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`${t.dim} text-sm`}>{explorationScore}/100</span>
        </div>
        <p className={`${t.muted} text-xs mb-3`}>Share of visits that were to a new place, not a repeat.</p>
        <div className={`h-2 rounded-full ${t.borderSoft} border overflow-hidden`}>
          <div className="h-full" style={{ width: `${explorationScore}%`, background: t.text }} />
        </div>
      </div>

      <div className={`border ${t.borderSoft} rounded-lg p-5 ${t.cardAlt}`}>
        <h3 style={{ fontFamily: "'Fraunces', serif" }} className={`${t.pageText} text-lg mb-3`}>Most visited</h3>
        <div className="flex flex-col gap-2.5">
          {mostVisited.map(([place, count]) => (
            <div key={place} className="flex items-center gap-3">
              <span className={`text-sm ${t.dim} w-40 truncate`} style={{ fontFamily: "'Inter', sans-serif" }}>{place}</span>
              <div className={`flex-1 h-1.5 rounded-full ${t.borderSoft} border overflow-hidden`}>
                <div className="h-full" style={{ width: `${(count / mostVisited[0][1]) * 100}%`, background: categoryColor(placeCategory[place]) }} />
              </div>
              <span style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-xs ${t.muted} w-4 text-right`}>{count}</span>
            </div>
          ))}
        </div>
      </div>

      <div className={`border ${t.borderSoft} rounded-lg p-5 ${t.cardAlt}`}>
        <h3 style={{ fontFamily: "'Fraunces', serif" }} className={`${t.pageText} text-lg mb-3`}>By category</h3>
        <div className="flex flex-col gap-2.5">
          {Object.entries(byCategory).sort((a, b) => b[1] - a[1]).map(([cat, count]) => (
            <div key={cat} className="flex items-center gap-3">
              <span className={`text-sm ${t.dim} w-32 truncate flex items-center gap-1.5`}>
                <span>{CATEGORY_ICONS[cat] || "📍"}</span>{cat}
              </span>
              <div className={`flex-1 h-1.5 rounded-full ${t.borderSoft} border overflow-hidden`}>
                <div className="h-full" style={{ width: `${(count / maxCat) * 100}%`, background: categoryColor(cat) }} />
              </div>
              <span style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-xs ${t.muted} w-4 text-right`}>{count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Trips view ----------
function TripsView({ trips, visits, onSelectMap, onAdd, t }) {
  if (trips.length === 0) {
    return (
      <EmptyState
        icon={Navigation}
        title="No trips yet"
        body="Visits logged on the same day are grouped into a trip automatically."
        actionLabel="Log a visit"
        onAction={onAdd}
        t={t}
      />
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {trips.map((tr) => {
        const tv = visits.filter((v) => v.trip_id === tr.id);
        const start = tv.reduce((a, b) => (a.arrival_time < b.arrival_time ? a : b), tv[0]);
        const end = tv.reduce((a, b) => (a.departure_time > b.departure_time ? a : b), tv[0]);
        return (
          <div key={tr.id} className={`border ${t.borderSoft} rounded-lg p-4 ${t.cardAlt} flex items-center justify-between gap-4`}>
            <div>
              <div style={{ fontFamily: "'Fraunces', serif" }} className={`${t.pageText} text-base`}>{tr.label}</div>
              <div style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-xs ${t.muted} mt-1`}>
                {tr.date} · {tv.length} stop{tv.length !== 1 ? "s" : ""} · {start?.arrival_time}–{end?.departure_time}
              </div>
              <div className="flex gap-2 mt-2 flex-wrap">
                {tv.map((v) => (
                  <span key={v.id} className={`text-xs ${t.dim} flex items-center gap-1`}>
                    <span style={{ color: categoryColor(v.category) }}>{CATEGORY_ICONS[v.category] || "📍"}</span> {v.place_name}
                  </span>
                ))}
              </div>
            </div>
            <button onClick={() => onSelectMap(tr.id)} className={`p-2 rounded-md border ${t.border} ${t.dim} shrink-0`} aria-label="View on map">
              <ChevronRight size={16} />
            </button>
          </div>
        );
      })}
    </div>
  );
}


// ---------- Historical movement + analytics ----------
function HistoricalMovementMap({ points, t }) {
  const mapRef = useRef(null);
  const layerRef = useRef(null);
  useEffect(() => {
    let mounted = true;
    loadLeaflet().then((L) => {
      if (!mounted || !mapRef.current) return;
      if (layerRef.current) { layerRef.current.remove(); layerRef.current = null; }
      const map = L.map(mapRef.current, { zoomControl: true });
      const valid = points.filter(p => Number.isFinite(p.latitude) && Number.isFinite(p.longitude));
      if (!valid.length) { map.setView([-17.8252,31.0335], 12); }
      else {
        const coords = valid.map(p => [p.latitude,p.longitude]);
        const line = L.polyline(coords, { weight: 4, opacity: .85 }).addTo(map);
        L.circleMarker(coords[0], { radius: 6, color: '#22c55e', fillOpacity: 1 }).bindTooltip('Start').addTo(map);
        L.circleMarker(coords[coords.length-1], { radius: 6, color: '#ef4444', fillOpacity: 1 }).bindTooltip('End').addTo(map);
        map.fitBounds(line.getBounds(), { padding: [30,30] });
      }
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      layerRef.current = map;
      setTimeout(() => map.invalidateSize(), 50);
    }).catch(() => {});
    return () => { mounted = false; if (layerRef.current) { layerRef.current.remove(); layerRef.current = null; } };
  }, [points]);
  return <div ref={mapRef} className="w-full h-[420px]" />;
}

function AnalyticsView({ visits, trips, suggestions, t, onRefreshTrips, onAcceptTrip }) {
  const [period, setPeriod] = useState('30');
  const since = Date.now() - Number(period) * 86400000;
  const recent = visits.filter(v => new Date(`${v.date}T${v.arrival_time}`).getTime() >= since);
  const places = new Map();
  recent.forEach(v => places.set(v.place_name, (places.get(v.place_name)||0)+1));
  const ranked = [...places.entries()].sort((a,b)=>b[1]-a[1]).slice(0,6);
  const minutes = recent.reduce((n,v)=>n+(Number(v.duration_min)||0),0);
  const uniqueDays = new Set(recent.map(v=>v.date)).size;
  const distanceKm = recent.reduce((sum,v,i)=>{
    const prev = recent[i-1];
    if (!prev || !Number.isFinite(prev.latitude) || !Number.isFinite(prev.longitude) || !Number.isFinite(v.latitude) || !Number.isFinite(v.longitude)) return sum;
    return sum + haversineMeters(prev.latitude,prev.longitude,v.latitude,v.longitude)/1000;
  },0);
  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div><h2 style={{fontFamily:"'Fraunces', serif"}} className="text-xl">Location analytics</h2><p className={`text-xs ${t.muted}`}>Patterns from your saved visits.</p></div>
        <select value={period} onChange={e=>setPeriod(e.target.value)} className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-xs ${t.pageText}`}><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="365">Last year</option></select>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          ['Visits',recent.length],['Unique places',new Set(recent.map(v=>v.place_name)).size],['Time there',formatDuration(minutes)],['Distance',`${distanceKm.toFixed(1)} km`]
        ].map(([label,value])=><div key={label} className={`border ${t.borderSoft} rounded-lg p-4 ${t.cardAlt}`}><div style={{fontFamily:"'Fraunces', serif"}} className="text-2xl">{value}</div><div className={`text-[10px] uppercase tracking-widest ${t.muted} mt-1`} style={{fontFamily:"'IBM Plex Mono', monospace"}}>{label}</div></div>)}
      </div>
      <div className={`border ${t.borderSoft} rounded-lg p-5 ${t.cardAlt}`}>
        <div className="flex items-center gap-2 mb-4"><TrendingUp size={16}/><h3 style={{fontFamily:"'Fraunces', serif"}} className="text-lg">Most visited</h3></div>
        <div className="flex flex-col gap-3">{ranked.length ? ranked.map(([name,count])=><div key={name} className="flex items-center gap-3"><span className="text-sm w-36 truncate">{name}</span><div className={`flex-1 h-2 rounded-full ${t.borderSoft} border overflow-hidden`}><div className="h-full" style={{width:`${count/ranked[0][1]*100}%`}}/></div><span className={`text-xs ${t.muted}`}>{count}</span></div>) : <span className={`text-sm ${t.muted}`}>No data for this period.</span>}</div>
      </div>
      <div className={`border ${t.borderSoft} rounded-lg p-5 ${t.cardAlt}`}>
        <div className="flex items-center justify-between gap-3"><div><h3 style={{fontFamily:"'Fraunces', serif"}} className="text-lg">Trip intelligence</h3><p className={`text-xs ${t.muted}`}>Trace groups separated journeys into suggestions.</p></div><button onClick={onRefreshTrips} className={`p-2 border ${t.border} rounded-md ${t.hover}`} aria-label="Refresh trip detection"><RefreshCw size={14}/></button></div>
        <div className="mt-4 flex flex-col gap-3">{suggestions.length ? suggestions.map(s=><div key={s.id} className={`border ${t.borderSoft} rounded-md p-3 flex items-center justify-between gap-3`}><div><div className="text-sm">{s.suggested_name}</div><div className={`text-xs ${t.muted}`}>{s.visit_count} stops · {Number(s.distance_km||0).toFixed(1)} km · {new Date(s.start_at).toLocaleDateString()}</div></div><button onClick={()=>onAcceptTrip(s)} className={`text-xs px-3 py-1.5 rounded-md ${t.invertBtn}`}>Accept</button></div>) : <span className={`text-sm ${t.muted}`}>No trip suggestions yet. Add more visits or refresh detection.</span>}</div>
      </div>
      <div className={`border ${t.borderSoft} rounded-lg p-5 ${t.cardAlt}`}><div className="flex items-center gap-2 mb-2"><CalendarDays size={15}/><h3 style={{fontFamily:"'Fraunces', serif"}} className="text-lg">Active days</h3></div><div className="text-3xl" style={{fontFamily:"'Fraunces', serif"}}>{uniqueDays}</div><p className={`text-xs ${t.muted} mt-1`}>Days with at least one recorded visit in this period.</p></div>
    </div>
  );
}

function HistoryView({ userId, t }) {
  const [days,setDays]=useState(7); const [points,setPoints]=useState([]); const [loading,setLoading]=useState(false); const [playing,setPlaying]=useState(false); const [cursor,setCursor]=useState(0);
  const load=useCallback(async()=>{ setLoading(true); const end=new Date(); const start=new Date(Date.now()-days*86400000); const {data,error}=await supabase.rpc('get_location_history',{p_user_id:userId,p_start:start.toISOString(),p_end:end.toISOString()}); if(!error) {setPoints(data||[]);setCursor(0);} setLoading(false); },[days,userId]);
  useEffect(()=>{load();},[load]);
  useEffect(()=>{ if(!playing || !points.length)return; const id=setInterval(()=>setCursor(c=>{if(c>=points.length-1){setPlaying(false);return c;}return c+1;}),180); return()=>clearInterval(id);},[playing,points.length]);
  const visible=points.slice(0,Math.max(cursor+1,1));
  return <div className="flex flex-col gap-4"><div className="flex items-center justify-between gap-3 flex-wrap"><div><h2 style={{fontFamily:"'Fraunces', serif"}} className="text-xl">Movement history</h2><p className={`text-xs ${t.muted}`}>{points.length} location samples.</p></div><div className="flex gap-2"><select value={days} onChange={e=>setDays(Number(e.target.value))} className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-xs`}><option value="1">Today</option><option value="7">7 days</option><option value="30">30 days</option></select><button onClick={()=>setPlaying(v=>!v)} disabled={!points.length} className={`px-3 py-2 rounded-md ${t.invertBtn} flex items-center gap-2 text-xs`}><>{playing?<Pause size={13}/>:<Play size={13}/>}</> {playing?'Pause':'Play'}</button></div></div><div className={`border ${t.border} rounded-lg overflow-hidden`}><HistoricalMovementMap points={visible} t={t}/></div><input type="range" min="0" max={Math.max(points.length-1,0)} value={Math.min(cursor,Math.max(points.length-1,0))} onChange={e=>{setPlaying(false);setCursor(Number(e.target.value));}} disabled={!points.length} className="w-full"/>{loading&&<div className={`text-xs ${t.muted}`}>Loading movement history…</div>}{!loading&&!points.length&&<div className={`text-sm ${t.muted} text-center py-8`}>No location history for this period.</div>}<div className={`text-xs ${t.muted}`} style={{fontFamily:"'IBM Plex Mono', monospace"}}>{visible.length ? new Date(visible[visible.length-1].captured_at).toLocaleString() : 'No playback position'}</div></div>;
}

// ---------- Privacy Policy ----------
const PRIVACY_SECTIONS = [
  {
    heading: "What Trace collects",
    body: "Trace records the places you log — a place name, address, arrival and departure time, and a rough route between stops. Nothing is collected in the background beyond what you or your device's stop-detection add to your log.",
  },
  {
    heading: "Where your data lives",
    body: "Everything Trace logs, along with your account profile, is stored only on this device by default. Nothing is uploaded anywhere unless you turn on cloud sync yourself.",
  },
  {
    heading: "Your account record",
    body: "The name, email, and photo you provide when you sign up are stored locally as your account record and used only to personalize the app. They are never sold, shared with third parties, or used for advertising.",
  },
  {
    heading: "Your control over the log",
    body: "You can view, edit, or delete any visit or trip at any time from the Timeline. You can also clear your entire account record from Settings, which permanently removes your profile and visit history from this device.",
  },
  {
    heading: "Location and place lookups",
    body: "In a full deployment, Trace would use your operating system's low-power geofencing to detect stops, then send only the coordinates of a confirmed stop to a places-lookup service to retrieve its name and address — never a continuous location trail.",
  },
];

function PrivacyPolicyModal({ onClose, t }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className={`relative w-full sm:max-w-lg sm:rounded-xl rounded-t-xl border ${t.border} ${t.pageBg} max-h-[85vh] flex flex-col`}>
        <div className={`flex items-center justify-between px-5 py-4 border-b ${t.borderSoft}`}>
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} />
            <h2 style={{ fontFamily: "'Fraunces', serif" }} className={`text-lg ${t.pageText}`}>Privacy policy</h2>
          </div>
          <button onClick={onClose} className={`p-1 rounded-md ${t.hover} ${t.muted}`} aria-label="Close privacy policy">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4 flex flex-col gap-4">
          <p className={`text-xs ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Last updated August 14, 2026</p>
          {PRIVACY_SECTIONS.map((s) => (
            <div key={s.heading}>
              <h3 style={{ fontFamily: "'Fraunces', serif" }} className={`text-sm ${t.pageText} mb-1`}>{s.heading}</h3>
              <p className={`text-sm ${t.dim} leading-relaxed`} style={{ fontFamily: "'Inter', sans-serif" }}>{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------- Settings panel ----------
function SettingsPanel({ open, onClose, profile, onProfileChange, theme, onThemeChange, onClearAccount, onSignOut, t }) {
  const [draft, setDraft] = useState(profile);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => { setDraft(profile); }, [profile, open]);
  useEffect(() => { if (!open) setConfirmingClear(false); }, [open]);

  function handleAvatarPick(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setDraft((d) => ({ ...d, avatar: reader.result }));
    reader.readAsDataURL(file);
  }

  function save() {
    onProfileChange(draft);
    onClose();
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className={`relative w-full max-w-sm h-full ${t.pageBg} border-l ${t.border} overflow-y-auto`}>
        <div className={`flex items-center justify-between px-5 py-4 border-b ${t.borderSoft} sticky top-0 ${t.pageBg}`}>
          <div className="flex items-center gap-2">
            <button onClick={onClose} className={`p-1 -ml-1 rounded-md ${t.hover} ${t.muted}`} aria-label="Back">
              <ChevronLeft size={18} />
            </button>
            <h2 style={{ fontFamily: "'Fraunces', serif" }} className={`text-lg ${t.pageText}`}>Settings</h2>
          </div>
        </div>

        <div className="px-5 py-5 flex flex-col gap-8">
          {/* Profile */}
          <section>
            <h3 style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-[10px] uppercase tracking-widest ${t.muted} mb-3`}>Profile</h3>
            <div className="flex items-center gap-4 mb-4">
              <button
                onClick={() => fileInputRef.current?.click()}
                className={`relative w-16 h-16 rounded-full border ${t.border} overflow-hidden flex items-center justify-center ${t.cardAlt}`}
                aria-label="Change profile picture"
              >
                {draft.avatar ? (
                  <img src={draft.avatar} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User size={24} className={t.muted} />
                )}
                <span className="absolute bottom-0 right-0 w-5 h-5 rounded-full bg-black text-white flex items-center justify-center border-2" style={{ borderColor: t.bg }}>
                  <Camera size={10} />
                </span>
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleAvatarPick} />
              <div className="flex-1">
                <p className={`text-sm ${t.pageText} font-medium`} style={{ fontFamily: "'Fraunces', serif" }}>
                  {draft.name || "Add your name"}
                </p>
                <p className={`text-xs ${t.muted}`}>{draft.email || "Add your email"}</p>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <label className="flex flex-col gap-1">
                <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Name</span>
                <input
                  value={draft.name}
                  onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
                  placeholder="Jordan Rivera"
                  className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`}
                  style={{ fontFamily: "'Inter', sans-serif" }}
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className={`text-[10px] uppercase tracking-widest ${t.muted}`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>Email</span>
                <input
                  value={draft.email}
                  onChange={(e) => setDraft((d) => ({ ...d, email: e.target.value }))}
                  placeholder="jordan@example.com"
                  type="email"
                  className={`${t.inputBg} border ${t.border} rounded-md px-3 py-2 text-sm ${t.pageText} ${t.placeholder} focus:outline-none`}
                  style={{ fontFamily: "'Inter', sans-serif" }}
                />
              </label>
            </div>
          </section>

          {/* Appearance */}
          <section>
            <h3 style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-[10px] uppercase tracking-widest ${t.muted} mb-3`}>Appearance</h3>
            <div className={`flex rounded-lg border ${t.border} overflow-hidden`}>
              <button
                onClick={() => onThemeChange("dark")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm transition-colors ${
                  theme === "dark" ? "bg-black text-white" : `${t.pageBg} ${t.dim} ${t.hover}`
                }`}
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <Moon size={14} /> Dark
              </button>
              <button
                onClick={() => onThemeChange("light")}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-sm transition-colors border-l ${t.border} ${
                  theme === "light" ? "bg-white text-black" : `${t.pageBg} ${t.dim} ${t.hover}`
                }`}
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <Sun size={14} /> Light
              </button>
            </div>
            <p className={`text-xs ${t.muted} mt-2`}>Applies across Trace immediately.</p>
          </section>

          {/* Privacy */}
          <section>
            <h3 style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-[10px] uppercase tracking-widest ${t.muted} mb-3`}>Privacy</h3>
            <button
              onClick={() => setShowPrivacy(true)}
              className={`w-full flex items-center justify-between border ${t.border} rounded-lg px-4 py-3 text-sm ${t.pageText} ${t.hover}`}
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              <span className="flex items-center gap-2"><ShieldCheck size={15} /> Privacy policy</span>
              <ChevronRight size={15} className={t.muted} />
            </button>
            <p className={`text-xs ${t.muted} mt-2`}>Your profile and visit history are securely synced to your Trace account.</p>
          </section>

          <button
            onClick={save}
            className={`w-full py-3 rounded-lg font-medium text-sm ${t.invertBtn} ${t.invertBtnHover}`}
            style={{ fontFamily: "'Inter', sans-serif" }}
          >
            Save changes
          </button>

          {/* Account / danger zone */}
          <section className={`border-t ${t.borderSoft} pt-6`}>
            <h3 style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-[10px] uppercase tracking-widest ${t.muted} mb-3`}>Account</h3>
            <button
              onClick={onSignOut}
              className={`w-full flex items-center justify-center gap-2 border ${t.border} rounded-lg px-4 py-3 text-sm ${t.pageText} ${t.hover}`}
              style={{ fontFamily: "'Inter', sans-serif" }}
            >
              <LogOut size={15} /> Sign out
            </button>
            {!confirmingClear ? (
              <button
                onClick={() => setConfirmingClear(true)}
                className={`w-full flex items-center justify-center gap-2 border border-red-500/40 rounded-lg px-4 py-3 text-sm text-red-500 ${t.hover}`}
                style={{ fontFamily: "'Inter', sans-serif" }}
              >
                <Trash2 size={15} /> Delete account &amp; erase data
              </button>
            ) : (
              <div className={`border border-red-500/40 rounded-lg p-4 flex flex-col gap-3`}>
                <p className="text-xs text-red-500 flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                  This permanently deletes your profile and every logged visit from this device. This can't be undone.
                </p>
                <div className="flex gap-2">
                  <button onClick={() => setConfirmingClear(false)} className={`flex-1 text-xs px-3 py-2 rounded-md ${t.dim} ${t.hover} border ${t.border}`}>Cancel</button>
                  <button onClick={onClearAccount} className="flex-1 text-xs px-3 py-2 rounded-md bg-red-500 text-white font-medium">Confirm &amp; erase</button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {showPrivacy && <PrivacyPolicyModal onClose={() => setShowPrivacy(false)} t={t} />}
    </div>
  );
}

// ---------- App shell ----------
export default function TraceApp() {
  const [state, setState] = useState(null);
  const [authMode, setAuthMode] = useState("signin");
  const [tab, setTab] = useState("timeline");
  const [loaded, setLoaded] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [tripSuggestions, setTripSuggestions] = useState([]);

  const hydrateFromSession = useCallback(async (session) => {
    if (!session?.user) {
      setState(buildInitialState());
      return;
    }
    const cloud = await loadCloudState();
    setState(cloud || buildInitialState());
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (mounted) await hydrateFromSession(session);
      if (mounted) setLoaded(true);
    })();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === "SIGNED_OUT") {
        setState(buildInitialState());
        return;
      }
      // Defer database reads until after the auth callback returns.
      setTimeout(() => { if (mounted) hydrateFromSession(session); }, 0);
    });

    return () => { mounted = false; subscription.unsubscribe(); };
  }, [hydrateFromSession]);

  const refreshTripSuggestions = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    await supabase.rpc("suggest_trips", { p_user_id: user.id, p_gap_hours: 8 });
    const { data } = await supabase.from("trip_suggestions").select("id,suggested_name,start_at,end_at,visit_count,distance_km,status").eq("user_id", user.id).eq("status", "suggested").order("start_at", { ascending: false });
    setTripSuggestions(data || []);
  }, []);

  useEffect(() => { if (state?.onboarded) refreshTripSuggestions(); }, [state?.onboarded, state?.visits?.length, refreshTripSuggestions]);

  const acceptTripSuggestion = async (s) => {
    const { data: { user } } = await supabase.auth.getUser(); if (!user) return;
    const start = new Date(s.start_at).toISOString().slice(0,10); const end = new Date(s.end_at).toISOString().slice(0,10);
    const { data: trip, error } = await supabase.from("trips").insert({ user_id:user.id, name:s.suggested_name, start_date:start, end_date:end }).select().single();
    if (error) { alert(error.message); return; }
    await supabase.from("trip_suggestions").update({ status:"accepted", trip_id:trip.id }).eq("id",s.id);
    await refreshTripSuggestions(); setState(await loadCloudState());
  };

  const completeSignUp = async () => {
    const { data: { session } } = await supabase.auth.getSession();
    if (session) await hydrateFromSession(session);
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) alert(error.message);
    else { setSettingsOpen(false); setState(buildInitialState()); }
  };

  const updateNotes = async (id,notes) => { const {error}=await supabase.from("visits").update({notes}).eq("id",id); if(error){alert(error.message);return;} setState(s=>s?{...s,visits:s.visits.map(v=>v.id===id?{...v,notes}:v)}:s); };
  const deleteVisit = async (id) => { const {error}=await supabase.from("visits").delete().eq("id",id); if(error){alert(error.message);return;} setState(s=>s?{...s,visits:s.visits.filter(v=>v.id!==id)}:s); };
  const updateProfile = async (profile) => { const {data:{user}}=await supabase.auth.getUser(); if(!user)return; const {error}=await supabase.from("profiles").update({full_name:profile.name,email:profile.email,avatar_url:profile.avatar||null,updated_at:new Date().toISOString()}).eq("id",user.id); if(error){alert(error.message);return;} setState(s=>s?{...s,profile}:s); };
  const updateTheme = async (theme) => { const {data:{user}}=await supabase.auth.getUser(); if(!user)return; const {error}=await supabase.from("profiles").update({theme}).eq("id",user.id); if(error){alert(error.message);return;} setState(s=>s?{...s,settings:{...s.settings,theme}}:s); };
  const addVisit = async ({date,...visitData}) => {
    const {data:{user}}=await supabase.auth.getUser(); if(!user)return;
    let trip=state?.trips.find(tr=>tr.date===date);
    if(!trip){ const {data,error}=await supabase.from("trips").insert({user_id:user.id,name:dateLabel(date),start_date:date,end_date:date}).select().single(); if(error){alert(error.message);return;} trip={id:data.id,date:data.start_date,label:data.name||dateLabel(data.start_date)}; }
    let coords = { latitude: null, longitude: null, accuracy: null };
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      try {
        const pos = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }));
        coords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, accuracy: pos.coords.accuracy };
      } catch (_) {}
    }
    const {error}=await supabase.from("visits").insert({user_id:user.id,trip_id:trip.id,place_name:visitData.place_name,address:visitData.address||null,category:visitData.category,arrived_at:isoFromDateTime(date,visitData.arrival_time),departed_at:isoFromDateTime(date,visitData.departure_time),notes:visitData.notes||null,source:"manual",latitude:coords.latitude,longitude:coords.longitude,location_accuracy_m:coords.accuracy});
    if(error){alert(error.message);return;} setState(await loadCloudState()); setAddOpen(false);
  };
  const clearAccount = async () => { const {data:{user}}=await supabase.auth.getUser(); if(user){await supabase.from("visits").delete().eq("user_id",user.id);await supabase.from("trips").delete().eq("user_id",user.id);await supabase.from("profiles").delete().eq("id",user.id);await supabase.auth.signOut();} setState(buildInitialState());setSettingsOpen(false); };
  const theme = state?.settings?.theme || "dark";
  const t = useThemeTokens(theme);

  if (!loaded || !state) {
    return (
      <div className="min-h-screen w-full flex items-center justify-center bg-black text-neutral-500 text-sm" style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
        loading…
      </div>
    );
  }

  if (!state.onboarded) {
    return <AuthScreen mode={authMode} onModeChange={setAuthMode} onAuthenticated={completeSignUp} t={t} />;
  }

  const navItems = [
    { id: "timeline", label: "Timeline", icon: Clock },
    { id: "map", label: "Map", icon: RouteIcon },
    { id: "trips", label: "Trips", icon: Navigation },
    { id: "stats", label: "Stats", icon: BarChart3 },
    { id: "analytics", label: "Analytics", icon: TrendingUp },
    { id: "history", label: "History", icon: MapIcon },
  ];

  return (
    <div className={`min-h-screen w-full ${t.pageBg} ${t.pageText}`} style={{ background: t.bg, color: t.text }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;0,9..144,500;0,9..144,600;1,9..144,500&family=Inter:wght@400;500&family=IBM+Plex+Mono:wght@400;500&display=swap');
      `}</style>

      <div className="max-w-3xl mx-auto px-4 py-6">
        <header className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2.5">
            <div className={`w-8 h-8 rounded-full border ${t.border} flex items-center justify-center`}>
              <Compass size={16} className={t.pageText} />
            </div>
            <div>
              <h1 style={{ fontFamily: "'Fraunces', serif" }} className={`text-xl ${t.pageText} leading-none`}>Trace</h1>
              <p style={{ fontFamily: "'IBM Plex Mono', monospace" }} className={`text-[10px] ${t.muted} tracking-widest uppercase mt-0.5`}>
                {state.profile.name ? `hi, ${state.profile.name.split(" ")[0]}` : "visit log"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={`hidden sm:flex items-center gap-1.5 ${t.muted} text-xs`} style={{ fontFamily: "'IBM Plex Mono', monospace" }}>
              <Navigation size={12} /> map + GPS ready
            </div>
            <button
              onClick={() => setSettingsOpen(true)}
              className={`w-8 h-8 rounded-full border ${t.border} flex items-center justify-center overflow-hidden ${t.hover}`}
              aria-label="Open settings"
            >
              {state.profile.avatar ? (
                <img src={state.profile.avatar} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <SettingsIcon size={15} className={t.pageText} />
              )}
            </button>
          </div>
        </header>

        <nav className={`flex gap-1 mb-6 border-b ${t.borderSoft}`}>
          {navItems.map((n) => {
            const Icon = n.icon;
            const active = tab === n.id;
            return (
              <button
                key={n.id}
                onClick={() => setTab(n.id)}
                style={{ fontFamily: "'IBM Plex Mono', monospace", borderBottomColor: active ? t.text : "transparent" }}
                className={`flex items-center gap-1.5 text-xs px-3 py-2.5 border-b-2 transition-colors ${
                  active ? t.pageText : `border-transparent ${t.muted}`
                }`}
              >
                <Icon size={13} /> {n.label}
              </button>
            );
          })}
        </nav>

        {tab === "timeline" && (
          <TimelineView trips={state.trips} visits={state.visits} onUpdateNotes={updateNotes} onDelete={deleteVisit} onAdd={() => setAddOpen(true)} t={t} />
        )}
        {tab === "map" && <MapView trips={state.trips} visits={state.visits} onAdd={() => setAddOpen(true)} t={t} />}
        {tab === "trips" && <TripsView trips={state.trips} visits={state.visits} onSelectMap={() => setTab("map")} onAdd={() => setAddOpen(true)} t={t} />}
        {tab === "stats" && <StatsView trips={state.trips} visits={state.visits} onAdd={() => setAddOpen(true)} t={t} />}
        {tab === "analytics" && <AnalyticsView trips={state.trips} visits={state.visits} suggestions={tripSuggestions} onRefreshTrips={refreshTripSuggestions} onAcceptTrip={acceptTripSuggestion} t={t} />}
        {tab === "history" && <HistoryView userId={state.profile?.id || undefined} t={t} />}
      </div>

      <SettingsPanel
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={state.profile}
        onProfileChange={updateProfile}
        theme={theme}
        onThemeChange={updateTheme}
        onClearAccount={clearAccount}
        onSignOut={signOut}
        t={t}
      />

      {addOpen && <AddVisitModal onClose={() => setAddOpen(false)} onSave={addVisit} t={t} />}
    </div>
  );
}

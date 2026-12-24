import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import {
  Scissors, Calendar, Clock, User, Phone, Settings, Home, Users,
  Plus, Trash2, Pencil, Check, X, ChevronRight, ChevronLeft,
  AlertTriangle, RotateCcw, Activity, Bell, ShieldCheck, MessageCircle,
  TrendingUp, Server, DatabaseBackup, Loader2, ChevronDown, Link as LinkIcon,
  CircleDollarSign, CalendarClock, History, StickyNote, Lock,
  Wallet, Receipt, TrendingDown, Crown, BookOpen,
  Search, Download, CalendarDays, Timer, Image as ImageIcon, List,
  CheckCheck, Zap, ScanFace, Banknote, Undo2, Maximize2
} from "lucide-react";

import { usePersistentList, useSetting } from "../lib/usePersistentState";
import { supabase, isSupabaseConfigured } from "../lib/supabase";

/* ---- privacy-aware server writes ----
   In client mode the app deliberately does NOT load other people's data
   (names/phones). These helpers perform the few targeted writes/lookups a
   client needs, directly against the server. No-ops in the prototype. */
async function remoteInsertRow(table, item) {
  if (!(isSupabaseConfigured && supabase)) return { ok: true };
  try {
    const { error } = await supabase.from(table).upsert({ id: item.id, data: item });
    if (error) console.error(`save failed on ${table}:`, error);
    // 23505 = unique violation -> the slot is already taken by another row
    if (error && (error.code === "23505" || /duplicate|unique/i.test(error.message || ""))) {
      return { ok: false, reason: "השעה הזו כבר תפוסה על ידי תור אחר" };
    }
    return error ? { ok: false, reason: error.message || "שגיאת שרת" } : { ok: true };
  } catch (e) {
    return { ok: false, reason: e?.message || "אין חיבור לרשת" };
  }
}

async function remoteSetAppointmentStatus(id, status) {
  if (!(isSupabaseConfigured && supabase)) return true;
  try {
    const { data } = await supabase.from("appointments").select("data").eq("id", id).maybeSingle();
    if (data?.data) await supabase.from("appointments").upsert({ id, data: { ...data.data, status } });
    return true;
  } catch (e) { return false; }
}

/* Secure server functions (supabase/security-step1.sql).
   Returns { missing: true } when the function isn't installed yet, so the app
   can fall back to the old direct writes until the SQL step has been run. */
async function remoteRpc(fn, args) {
  if (!(isSupabaseConfigured && supabase)) return { missing: true };
  try {
    const { data, error } = await supabase.rpc(fn, args);
    if (error) {
      const notInstalled = error.code === "PGRST202" || error.code === "42883" || /could not find the function|does not exist/i.test(error.message || "");
      return notInstalled ? { missing: true } : { ok: false, reason: error.message || "שגיאת שרת" };
    }
    return data || { ok: false, reason: "שגיאת שרת" };
  } catch (e) {
    return { ok: false, reason: e?.message || "אין חיבור לרשת" };
  }
}

async function remoteFindClientByPhone(phone) {
  if (!(isSupabaseConfigured && supabase) || !phone) return null;
  try {
    const { data } = await supabase.from("clients").select("data").eq("data->>phone", phone).maybeSingle();
    return data?.data || null;
  } catch (e) { return null; }
}

/* ============================================================================
   DESIGN TOKENS — Dark Luxury System
   ============================================================================ */
const CSS = `
.bb-root {
  --bg: #0B0A0D;
  --bg-elevated: #17151A;
  --bg-card: #1D1A21;
  --bg-hover: #242028;
  --border: #2E2A32;
  --border-light: #3A353F;
  --gold: #C6A15B;
  --gold-bright: #E3C480;
  --gold-dim: #8A7442;
  --gold-wash: rgba(198, 161, 91, 0.1);
  --cream: #F3EDE1;
  --muted: #A69C8D;
  --muted-dim: #8C8274;
  --on-gold: #1a1509;
  --accent-2: #5AA9E6;
  --on-accent-2: #0B0A0D;
  --series-1: #3987e5; --series-2: #d95926; --series-3: #199e70;
  --series-4: #c98500; --series-5: #d55181; --series-6: #0ca30c; --series-7: #9085e9;
  --exp-1: #E5675B; --exp-2: #B9473D; --exp-3: #F29A8F; --exp-4: #8E352E; --exp-5: #F6C3BC; --exp-6: #D4846F;
  --topbar-bg: rgba(11,10,13,0.92);
  --r-sm: 10px;
  --r-md: 12px;
  --r-lg: 16px;
  --tap: 40px;
  --success: #6FAE8B;
  --success-wash: rgba(111, 174, 139, 0.12);
  --danger: #C4695A;
  --danger-wash: rgba(196, 105, 90, 0.12);
  --warning: #E08F4A;
  --warning-wash: rgba(224, 143, 74, 0.13);

  /* digits come from the first face, Hebrew from the second */
  --fd: 'Barlow Condensed', 'Karantina', 'Assistant', sans-serif;
  --fb: 'Assistant', 'Heebo', sans-serif;
  --head: var(--bg-elevated); --head-ink: var(--cream); --head-muted: var(--muted);
  --p1: var(--gold); --p2: var(--cream); --p3: var(--gold-dim);

  font-family: var(--fb);
  background: var(--bg);
  color: var(--cream);
  min-height: 100vh;
  direction: rtl;
  position: relative;
  font-display: swap;
}
.bb-root * { box-sizing: border-box; }
.bb-serif { font-family: var(--fd); font-weight: 700 !important; line-height: 1; font-synthesis: none; }

/* ---------- layout shells ---------- */
.bb-app { max-width: 480px; margin: 0 auto; min-height: 100vh; background: var(--bg); position: relative; display: flex; flex-direction: column; }
.bb-admin-app { max-width: 900px; margin: 0 auto; min-height: 100vh; background: var(--bg); }
.bb-scroll { flex: 1; overflow-y: auto; padding-bottom: 96px; }
.bb-topbar { display: flex; align-items: center; justify-content: space-between; padding: calc(18px + env(safe-area-inset-top)) 20px 18px; border-bottom: 1px solid var(--border); position: sticky; top: 0; background: var(--topbar-bg); backdrop-filter: blur(10px); z-index: 30; }
.bb-view-toggle { display: flex; gap: 4px; background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--r-md); padding: 4px; }
.bb-view-toggle button { border: none; background: transparent; color: var(--muted); font-family: var(--fb); font-size: 13.5px; padding: 8px 14px; min-height: 36px; border-radius: var(--r-sm); cursor: pointer; transition: all .15s; }
.bb-view-toggle button.active { background: var(--gold); color: var(--on-gold); font-weight: 600; }

/* ---------- buttons ---------- */
.bb-btn { font-family: var(--fb); font-weight: 600; font-size: 15px; border-radius: var(--r-md); min-height: 44px; padding: 14px 20px; border: none; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 8px; transition: transform .12s, opacity .12s, background .15s; }
.bb-btn:active { transform: scale(0.97); }
.bb-btn:disabled { opacity: 0.5; cursor: not-allowed; }
.bb-btn-primary { background: var(--gold); color: var(--on-gold); }
.bb-btn-primary:hover:not(:disabled) { filter: brightness(1.08); }
.bb-btn-ghost { background: var(--bg-card); color: var(--cream); border: 1px solid var(--border-light); }
.bb-btn-ghost:hover { background: var(--bg-hover); }
.bb-btn-danger { background: var(--danger-wash); color: var(--danger); border: 1px solid rgba(196,105,90,0.3); }
.bb-btn-sm { padding: 8px 14px; font-size: 13.5px; border-radius: var(--r-sm); min-height: var(--tap); }
.bb-icon-btn { background: transparent; border: none; color: var(--muted); cursor: pointer; padding: 6px; border-radius: var(--r-sm); min-width: var(--tap); min-height: var(--tap); display: flex; align-items: center; justify-content: center; transition: all .15s; }
.bb-icon-btn:hover { background: var(--bg-hover); color: var(--cream); }

/* ---------- sticky CTA bar (mobile booking flow) ---------- */
.bb-sticky-cta { position: sticky; bottom: 0; left: 0; right: 0; padding: 14px 20px calc(14px + env(safe-area-inset-bottom)); background: linear-gradient(to top, var(--bg) 60%, transparent); border-top: 1px solid var(--border); backdrop-filter: blur(8px); z-index: 20; }

/* ---------- cards & lists ---------- */
.bb-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--r-lg); padding: 16px; }
.bb-service-card { background: var(--bg-card); border: 1.5px solid var(--border); border-radius: var(--r-lg); padding: 16px; cursor: pointer; transition: all .15s; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
.bb-service-card:hover { border-color: var(--border-light); }
.bb-service-card.selected { border-color: var(--gold); background: var(--gold-wash); }

/* ---------- skeletons ---------- */
@keyframes bb-shimmer { 0% { background-position: -200px 0; } 100% { background-position: calc(200px + 100%) 0; } }
.bb-skel { background: linear-gradient(90deg, var(--bg-card) 0%, var(--bg-hover) 50%, var(--bg-card) 100%); background-size: 200px 100%; animation: bb-shimmer 1.4s ease-in-out infinite; border-radius: 10px; }

/* ---------- empty states ---------- */
.bb-empty { display: flex; flex-direction: column; align-items: center; text-align: center; padding: 48px 24px; color: var(--muted); gap: 10px; }
.bb-empty svg { color: var(--gold-dim); margin-bottom: 6px; }
.bb-empty h4 { color: var(--cream); font-family: var(--fd); font-size: 28px; line-height: 1; margin: 0; }
.bb-empty p { font-size: 13px; margin: 0; max-width: 260px; line-height: 1.6; }

/* ---------- time slot grid ---------- */
.bb-slot-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.bb-slot { border-radius: var(--r-md); padding: 12px 6px; text-align: center; font-size: 14px; font-weight: 500; border: 1.5px solid var(--border); background: var(--bg-card); color: var(--cream); cursor: pointer; position: relative; transition: all .15s; }
.bb-slot.past { color: var(--muted-dim); text-decoration: line-through; cursor: not-allowed; opacity: 0.4; border-color: var(--border); }
.bb-slot.booked { color: var(--muted-dim); text-decoration: line-through; cursor: not-allowed; background: transparent; border-style: dashed; }
.bb-slot.recommended { border-color: var(--gold); box-shadow: 0 0 0 1px var(--gold) inset; }
.bb-slot.recommended::after { content: 'הכי קרוב'; position: absolute; top: -9px; right: 50%; transform: translateX(50%); background: var(--gold); color: var(--on-gold); font-size: 9px; padding: 2px 6px; border-radius: 6px; font-weight: 700; white-space: nowrap; }
.bb-slot.selected { background: var(--gold); border-color: var(--gold); color: var(--on-gold); font-weight: 700; }

/* ---------- date strip ---------- */
.bb-date-strip { display: flex; gap: 8px; overflow-x: auto; padding: 4px 2px 12px; scrollbar-width: none; }
.bb-date-strip::-webkit-scrollbar { display: none; }
.bb-date-chip { min-width: 58px; flex-shrink: 0; text-align: center; padding: 10px 4px; border-radius: var(--r-md); border: 1.5px solid var(--border); background: var(--bg-card); cursor: pointer; transition: all .15s; }
.bb-date-chip .dow { font-size: 12px; color: var(--muted); }
.bb-date-chip .dnum { font-family: var(--fd); font-size: 24px; line-height: 1; font-weight: 700; margin-top: 2px; }
.bb-date-chip.selected { background: var(--gold); border-color: var(--gold); }
.bb-date-chip.selected .dow, .bb-date-chip.selected .dnum { color: var(--on-gold); }

/* ---------- form fields ---------- */
.bb-field { margin-bottom: 16px; }
.bb-field label { display: block; font-size: 13.5px; color: var(--muted); margin-bottom: 6px; }
.bb-field input, .bb-field textarea { width: 100%; background: var(--bg-card); border: 1.5px solid var(--border); border-radius: var(--r-md); padding: 12px 14px; color: var(--cream); font-family: var(--fb); font-size: 16px; transition: border-color .15s; }
.bb-field input:focus, .bb-field textarea:focus { outline: none; border-color: var(--gold); }
.bb-field.error input { border-color: var(--danger); }
.bb-field input[type="date"] { min-width: 0; max-width: 100%; -webkit-appearance: none; appearance: none; }

.bb-modal.bb-qb { padding: 12px 14px calc(12px + env(safe-area-inset-bottom)); max-height: 94dvh; display: flex; flex-direction: column; gap: 10px; }
.bb-modal h3 { margin: 0; }
.bb-qb-head { display: flex; justify-content: space-between; align-items: center; }
.bb-qb-name { margin: 0; position: relative; }
.bb-qb-clear { position: absolute; left: 0; top: 0; height: 100%; width: 44px; background: none; border: none; color: var(--muted); display: grid; place-items: center; cursor: pointer; }
.bb-qb-clients { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
.bb-qb-days { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; }
.bb-qb-slots { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 5px; }
.bb-qb-chip, .bb-qb-slot { background: var(--bg-card); border: 1.5px solid var(--border); border-radius: var(--r-sm); color: var(--cream); font-family: var(--fb); cursor: pointer; padding: 0 4px; }
.bb-qb-chip { min-height: 38px; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bb-qb-chip.day { min-height: 46px; display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative; line-height: 1.25; }
.bb-qb-chip.day span { font-size: 12px; opacity: 0.8; }
.bb-qb-chip.day input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; font-size: 16px; }
.bb-qb-slot { min-height: 46px; font-family: var(--fd); font-size: clamp(17px, 5.3vw, 22px); padding: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
.bb-qb-slot:disabled { opacity: 0.35; text-decoration: line-through; cursor: default; }
.bb-qb-chip.on, .bb-qb-slot.on { background: var(--gold); border-color: var(--gold); color: var(--on-gold); }
.bb-qb-extra { display: flex; align-items: center; gap: 12px; min-height: 40px; }
.bb-qb-extra label { display: flex; align-items: center; gap: 6px; font-size: 13px; color: var(--muted); }
.bb-qb-extra label input { width: 54px; background: var(--bg-card); border: 1.5px solid var(--border); border-radius: var(--r-sm); color: var(--cream); font-family: var(--fb); font-size: 16px; padding: 7px 4px; text-align: center; }
.bb-qb-extra > :first-child { margin-inline-end: auto; }
.bb-qb-link { background: none; border: none; color: var(--gold-bright); font-family: var(--fb); font-size: 14px; text-decoration: underline; text-underline-offset: 3px; padding: 10px 0; cursor: pointer; }
.bb-fin-lock { max-width: 300px; margin: 24px auto 0; text-align: center; }
.bb-fin-lock-icon { width: 60px; height: 60px; border-radius: 50%; background: var(--gold-wash); display: grid; place-items: center; margin: 0 auto 12px; }
.bb-fin-lock h3 { font-size: 34px; margin: 0 0 4px; }
.bb-fin-lock p { font-size: 14px; color: var(--muted); margin: 0 0 18px; }
.bb-fin-dots { display: flex; justify-content: center; gap: 14px; margin-bottom: 22px; }
.bb-fin-dots i { width: 14px; height: 14px; border-radius: 50%; border: 1.5px solid var(--gold); }
.bb-fin-dots i.on { background: var(--gold); }
.bb-fin-dots.shake { animation: bb-fin-shake .4s; }
@keyframes bb-fin-shake { 0%,100% { transform: translateX(0); } 25%,75% { transform: translateX(-8px); } 50% { transform: translateX(8px); } }
.bb-fin-keys { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.bb-fin-keys button { height: 60px; border-radius: var(--r-md); background: var(--bg-card); border: 1.5px solid var(--border); color: var(--cream); font-family: var(--fb); font-size: 22px; font-weight: 600; cursor: pointer; }
.bb-fin-keys button:active { background: var(--gold-wash); }
.bb-fin-keys button:disabled { opacity: 0.4; }
.bb-fin-keys button.del { font-size: 14px; font-weight: 500; background: none; border-color: transparent; color: var(--muted); }
.bb-qb-foot { position: sticky; bottom: 0; background: var(--bg-elevated); }

.bb-field .err-msg { color: var(--danger); font-size: 12px; margin-top: 5px; display: flex; align-items: center; gap: 4px; }
.bb-honeypot { position: absolute; left: -9999px; opacity: 0; height: 0; width: 0; pointer-events: none; }

/* ---------- toasts ---------- */
.bb-toast-wrap { position: fixed; bottom: calc(96px + env(safe-area-inset-bottom)); left: 50%; transform: translateX(-50%); z-index: 100; display: flex; flex-direction: column; gap: 8px; width: calc(100% - 40px); max-width: 440px; }
@keyframes bb-toast-in { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }
.bb-toast { animation: bb-toast-in .25s ease; background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 12px; padding: 12px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.4); }
.bb-toast.success { border-color: rgba(111,174,139,0.35); }
.bb-toast.danger { border-color: rgba(196,105,90,0.35); }
.bb-toast span.msg { font-size: 13.5px; }
.bb-toast button.undo { color: var(--gold-bright); background: none; border: none; font-weight: 700; font-size: 13px; cursor: pointer; white-space: nowrap; }

/* ---------- success animation ---------- */
.bb-success-circle { width: 84px; height: 84px; border-radius: 50%; background: var(--success-wash); display: flex; align-items: center; justify-content: center; margin: 0 auto 20px; animation: bb-pop .4s cubic-bezier(.34,1.56,.64,1); }
@keyframes bb-pop { 0% { transform: scale(0.5); opacity: 0; } 100% { transform: scale(1); opacity: 1; } }
.bb-success-circle svg { color: var(--success); }
@keyframes bb-shine { 0% { box-shadow: 0 0 0 0 rgba(198,161,91,0.4); } 100% { box-shadow: 0 0 0 26px rgba(198,161,91,0); } }
.bb-shine-ring { position: absolute; inset: 0; border-radius: 50%; animation: bb-shine 1.2s ease-out; }

/* ---------- admin shell: a color field on top (what is happening now), navigation under the thumb ---------- */
.bb-head { background: var(--head); color: var(--head-ink); padding: calc(16px + env(safe-area-inset-top)) 18px 18px; }
.bb-head-row { display: flex; align-items: flex-end; gap: 12px; }
.bb-head h1 { font-size: 60px; margin: 0; line-height: .9; }
.bb-head h1.long { font-size: 48px; }
.bb-head .sub { flex: 1; font-size: 15.5px; color: var(--head-muted); padding-bottom: 3px; min-width: 0; }
.bb-head .bb-icon-btn { color: var(--head-ink); align-self: flex-start; min-width: 44px; min-height: 44px; }
.bb-head .bb-icon-btn:hover { background: rgba(127,127,127,.2); color: var(--head-ink); }
.bb-now { margin-top: 18px; }
.bb-now-who { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; }
.bb-now-who > :first-child { font-size: 44px; line-height: .95; background: none; border: none; color: inherit; padding: 0; text-align: start; min-width: 0; }
.bb-now-who span.left { font-size: 15px; color: var(--head-muted); white-space: nowrap; padding-bottom: 3px; }
.bb-now p { margin: 10px 0 0; font-size: 16px; }
.bb-now .bb-btn { width: 100%; margin-top: 14px; min-height: 54px; font-size: 18px; }
.bb-pole { height: 14px; border-radius: 7px; margin-top: 12px; overflow: hidden; background: rgba(127,127,127,.35); }
.bb-pole i { display: block; height: 100%; min-width: 14px; border-radius: 7px; background: repeating-linear-gradient(-55deg, var(--p1) 0 9px, var(--p2) 9px 18px, var(--p3) 18px 27px, var(--p2) 27px 36px); background-size: 43.95px 100%; animation: bb-pole 2.4s linear infinite; }
@keyframes bb-pole { to { background-position: 43.95px 0; } }

.bb-nav { position: fixed; bottom: 0; left: 0; right: 0; z-index: 40; background: var(--bg-elevated); border-top: 1px solid var(--border); }
.bb-nav > div { max-width: 560px; margin: 0 auto; display: grid; grid-template-columns: repeat(5, 1fr) 68px; align-items: center; padding: 6px 4px calc(6px + env(safe-area-inset-bottom)); }
.bb-nav button { position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; min-height: 52px; padding: 0; background: none; border: none; color: var(--muted); font-family: var(--fb); font-size: 13px; font-weight: 600; cursor: pointer; }
.bb-nav button.on { color: var(--gold-bright); }
.bb-nav button.add { width: 54px; height: 54px; margin: 0 auto; border-radius: 16px; background: var(--gold); color: var(--on-gold); }
.bb-nav button.add:active { transform: scale(.94); }
.bb-nav .bb-tab-count { position: absolute; top: 0; left: 50%; margin-left: -24px; }

.bb-day { padding: 0 18px; }
.bb-day-row { display: grid; grid-template-columns: 82px 1fr auto; gap: 10px; align-items: center; padding: 11px 0; border-bottom: 1px solid var(--border); }
.bb-day-row .t { font-family: var(--fd); font-weight: 700; font-size: 35px; line-height: 1; font-variant-numeric: tabular-nums; }
.bb-day-row .who { background: none; border: none; padding: 0; color: inherit; font-family: var(--fb); text-align: start; min-width: 0; min-height: 44px; cursor: pointer; }
.bb-day-row .who b { display: block; font-size: 18px; line-height: 1.25; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bb-day-row .who small { display: block; font-size: 14px; color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bb-day-row.done .t, .bb-day-row.done b { color: var(--muted); font-weight: 600; }
.bb-day-row .tag { font-size: 14px; font-weight: 600; color: var(--success); }
.bb-day-row .tag.owe { color: var(--warning); }
.bb-round { width: 46px; height: 46px; border-radius: 50%; border: 1.5px solid var(--border-light); background: var(--bg-card); color: var(--cream); display: grid; place-items: center; cursor: pointer; }
.bb-round:active { background: var(--gold); color: var(--on-gold); }
.bb-free { display: flex; width: 100%; align-items: center; justify-content: space-between; margin: 10px 0; padding: 0 14px; min-height: 46px; background: var(--bg-card); border: 1.5px dashed var(--border-light); border-radius: var(--r-sm); font-family: var(--fb); font-size: 15px; color: var(--muted); cursor: pointer; }
.bb-free b { color: var(--gold-bright); }

.bb-more button { display: flex; width: 100%; align-items: center; gap: 14px; min-height: 60px; background: none; border: none; border-bottom: 1px solid var(--border); color: var(--cream); font-family: var(--fb); font-size: 18px; font-weight: 600; text-align: start; padding: 0; cursor: pointer; }
.bb-more button svg { color: var(--muted); }
.bb-more button small { margin-inline-start: auto; font-size: 15px; font-weight: 400; color: var(--muted); }

.bb-facts { display: flex; gap: 24px; padding: 14px 0; margin: 14px 0; border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
.bb-facts b { display: block; font-family: var(--fd); font-size: 36px; line-height: 1; }
.bb-facts span { font-size: 14px; color: var(--muted); }
.bb-pays { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
.bb-pays button { min-height: 84px; border-radius: var(--r-md); border: 1.5px solid var(--border); background: var(--bg-card); color: var(--cream); font-family: var(--fb); font-weight: 700; font-size: 18px; cursor: pointer; }
.bb-pays button:active { background: var(--gold); color: var(--on-gold); }
.bb-sum { display: flex; align-items: center; gap: 4px; font-family: var(--fd); font-size: 56px; font-weight: 700; line-height: 1; }
.bb-sum input { background: none; border: none; border-bottom: 2px dashed var(--border-light); border-radius: 0; color: inherit; font: inherit; padding: 0; text-align: start; direction: ltr; }
.bb-textlink { background: none; border: none; color: var(--muted); font-family: var(--fb); font-size: 15px; font-weight: 600; min-height: 44px; padding: 0 6px; cursor: pointer; }

/* ---------- admin nav ---------- */
.bb-admin-tabs { display: flex; gap: 4px; padding: 10px 16px; overflow-x: auto; border-bottom: 1px solid var(--border); scrollbar-width: none; position: sticky; top: 0; background: var(--bg); z-index: 20; }
.bb-admin-tabs::-webkit-scrollbar { display: none; }
.bb-admin-tab { display: flex; align-items: center; gap: 6px; padding: 8px 14px; min-height: var(--tap); border-radius: var(--r-sm); background: transparent; border: none; color: var(--muted); font-family: var(--fb); font-size: 14.5px; cursor: pointer; white-space: nowrap; transition: all .15s; }
.bb-admin-tab.active { background: var(--gold-wash); color: var(--gold-bright); font-weight: 600; }
.bb-wk-col { container-type: inline-size; }
@container (max-width: 74px) { .bb-wk-time { display: none; } }
.bb-admin-tab.accent { color: var(--accent-2); font-weight: 700; box-shadow: inset 0 0 0 1.5px var(--accent-2); margin: 0 2px; }
.bb-admin-tab.accent.active { background: var(--accent-2); color: var(--on-accent-2); box-shadow: none; }
.bb-tab-count { background: var(--warning); color: var(--on-gold); border-radius: 10px; font-size: 11.5px; font-weight: 800; min-width: 20px; height: 20px; padding: 0 6px; display: inline-flex; align-items: center; justify-content: center; }
.bb-pay-row { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid var(--border); min-height: 68px; }
.bb-pay-row:last-child { border-bottom: none; }
.bb-pay-amount { display: flex; align-items: center; gap: 2px; background: var(--bg-elevated); border: 1.5px solid var(--border); border-radius: var(--r-sm); padding: 0 8px; height: 44px; }
.bb-pay-amount:focus-within { border-color: var(--gold); }
.bb-pay-amount input { width: 56px; background: transparent; border: none; outline: none; color: var(--cream); font-family: var(--fb); font-size: 17px; font-weight: 700; text-align: center; direction: ltr; }
.bb-pay-v { width: 48px; height: 44px; border-radius: var(--r-sm); border: none; background: var(--success); color: #fff; display: inline-flex; align-items: center; justify-content: center; cursor: pointer; flex-shrink: 0; transition: transform .1s; }
.bb-pay-v:active { transform: scale(0.92); }
.bb-admin-tab:hover:not(.active) { background: var(--bg-card); color: var(--cream); }

/* ---------- dashboard summary cards ---------- */
.bb-summary-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; padding: 16px; }
.bb-summary-card { background: var(--bg-card); border: 1px solid var(--border); border-radius: var(--r-lg); padding: 16px 12px; }
.bb-summary-card .label { font-size: 12.5px; color: var(--muted); margin-bottom: 6px; }
.bb-summary-card .value { font-family: var(--fd); font-size: 32px; line-height: 1; font-weight: 700; color: var(--cream); }

/* ---------- generic table-ish rows ---------- */
.bb-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid var(--border); gap: 12px; min-height: 64px; }
@media (max-width: 440px) {
  .bb-client-row { gap: 6px; padding: 12px 10px 12px 6px; }
  .bb-client-row .bb-avatar { display: none; }
  .bb-client-row .bb-icon-btn { min-width: 34px; }
  .bb-row[class*="st-"] { gap: 8px; padding: 12px 12px 12px 8px; }
  .bb-row[class*="st-"] .bb-avatar { display: none; }
  .bb-row[class*="st-"] .bb-icon-btn { min-width: 36px; }
}
.bb-row.st-confirmed { box-shadow: inset -3px 0 0 var(--success); }
.bb-row.st-pending { box-shadow: inset -3px 0 0 var(--warning); }
.bb-row.st-done { box-shadow: inset -3px 0 0 var(--done, var(--gold)); }
.bb-row.st-cancelled { box-shadow: inset -3px 0 0 var(--danger); opacity: 0.6; }
.bb-status-select { background: var(--bg-card); border: 1.5px solid var(--border); border-radius: var(--r-sm); color: var(--cream); font-family: var(--fb); font-size: 13px; font-weight: 600; padding: 8px 10px; min-height: var(--tap); }
.bb-status-select.st-confirmed { color: var(--success); border-color: var(--success-wash); background: var(--success-wash); }
.bb-status-select.st-pending { color: var(--warning); border-color: var(--warning-wash); background: var(--warning-wash); }
.bb-status-select.st-done { color: var(--done, var(--gold-bright)); border-color: var(--gold-wash); background: var(--done-wash, var(--gold-wash)); }
.bb-status-select.st-cancelled { color: var(--danger); border-color: var(--danger-wash); background: var(--danger-wash); }
.bb-row:last-child { border-bottom: none; }
.bb-avatar { width: 38px; height: 38px; border-radius: 50%; background: var(--gold-wash); color: var(--gold-bright); display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 14px; flex-shrink: 0; }

.bb-badge { font-size: 12px; padding: 4px 10px; border-radius: 20px; font-weight: 600; display: inline-flex; align-items: center; gap: 5px; }
.bb-badge::before { content: ""; width: 6px; height: 6px; border-radius: 50%; background: currentColor; }
.bb-badge.confirmed { background: var(--success-wash); color: var(--success); }
.bb-badge.pending { background: var(--warning-wash); color: var(--warning); }
.bb-badge.cancelled { background: var(--danger-wash); color: var(--danger); }
.bb-badge.done { background: var(--done-wash, var(--gold-wash)); color: var(--done, var(--gold-bright)); }
.bb-badge.sent { background: var(--success-wash); color: var(--success); }
.bb-badge.failed { background: var(--danger-wash); color: var(--danger); }
.bb-badge.retrying { background: var(--warning-wash); color: var(--warning); }

.bb-pulse-dot { width: 7px; height: 7px; border-radius: 50%; display: inline-block; }
.bb-pulse-dot.ok { background: var(--success); box-shadow: 0 0 0 0 rgba(111,174,139,0.5); animation: bb-pulse 2s infinite; }
.bb-pulse-dot.warn { background: var(--warning); }
@keyframes bb-pulse { 0% { box-shadow: 0 0 0 0 rgba(111,174,139,0.5); } 70% { box-shadow: 0 0 0 6px rgba(111,174,139,0); } 100% { box-shadow: 0 0 0 0 rgba(111,174,139,0); } }

.bb-modal-backdrop { position: fixed; inset: 0; background: rgba(0,0,0,0.6); backdrop-filter: blur(2px); z-index: 90; display: flex; align-items: flex-end; justify-content: center; }
.bb-modal { background: var(--bg-elevated); border: 1px solid var(--border-light); border-radius: 20px 20px 0 0; padding: 22px 20px calc(22px + env(safe-area-inset-bottom)); width: 100%; max-width: 480px; max-height: 85vh; overflow-y: auto; animation: bb-modal-up .25s ease; }
@keyframes bb-modal-up { from { transform: translateY(30px); opacity: 0; } to { transform: translateY(0); opacity: 1; } }

.bb-rtl-flip { transform: scaleX(-1); }
.bb-root :focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
.bb-root button:focus:not(:focus-visible) { outline: none; }
.bb-mono-num { font-variant-numeric: tabular-nums; }

/* ---------- looks: themes that also change the shape of the "today" screen ---------- */
@font-face { font-family: 'BB Secular'; font-weight: 400 900; font-display: swap; size-adjust: 68%; src: url(/fonts/secular-one-latin-400-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
@font-face { font-family: 'BB Secular'; font-weight: 400 900; font-display: swap; size-adjust: 68%; src: url(/fonts/secular-one-hebrew-400-normal.woff2) format('woff2'); unicode-range: U+0590-05FF, U+20AA, U+FB1D-FB4F; }
@font-face { font-family: 'BB Suez'; font-weight: 400 900; font-display: swap; size-adjust: 70%; src: url(/fonts/suez-one-latin-400-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
@font-face { font-family: 'BB Suez'; font-weight: 400 900; font-display: swap; size-adjust: 70%; src: url(/fonts/suez-one-hebrew-400-normal.woff2) format('woff2'); unicode-range: U+0590-05FF, U+20AA, U+FB1D-FB4F; }
@font-face { font-family: 'BB Levin'; font-weight: 400 900; font-display: swap; size-adjust: 92%; src: url(/fonts/gveret-levin-latin-400-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
@font-face { font-family: 'BB Levin'; font-weight: 400 900; font-display: swap; size-adjust: 92%; src: url(/fonts/gveret-levin-hebrew-400-normal.woff2) format('woff2'); unicode-range: U+0590-05FF, U+20AA, U+FB1D-FB4F; }
@font-face { font-family: 'BB Rubik'; font-weight: 400 900; font-display: swap; size-adjust: 60%; src: url(/fonts/rubik-latin-800-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
@font-face { font-family: 'BB Rubik'; font-weight: 400 900; font-display: swap; size-adjust: 60%; src: url(/fonts/rubik-hebrew-800-normal.woff2) format('woff2'); unicode-range: U+0590-05FF, U+20AA, U+FB1D-FB4F; }
@font-face { font-family: 'BB Rubik Text'; font-weight: 400 500; font-display: swap; size-adjust: 94%; src: url(/fonts/rubik-latin-400-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
@font-face { font-family: 'BB Rubik Text'; font-weight: 400 500; font-display: swap; size-adjust: 94%; src: url(/fonts/rubik-hebrew-400-normal.woff2) format('woff2'); unicode-range: U+0590-05FF, U+20AA, U+FB1D-FB4F; }
@font-face { font-family: 'BB Rubik Text'; font-weight: 600 800; font-display: swap; size-adjust: 94%; src: url(/fonts/rubik-latin-700-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
@font-face { font-family: 'BB Rubik Text'; font-weight: 600 800; font-display: swap; size-adjust: 94%; src: url(/fonts/rubik-hebrew-700-normal.woff2) format('woff2'); unicode-range: U+0590-05FF, U+20AA, U+FB1D-FB4F; }

.bb-root::before { content: ""; position: fixed; top: 0; left: 0; right: 0; height: env(safe-area-inset-top); background: var(--status-bg, var(--head)); z-index: 45; }
.bb-nav { background: var(--nav-bg, var(--bg-elevated)); border-top-color: var(--nav-line, var(--border)); }
.bb-nav button { color: var(--nav-ink, var(--muted)); }
.bb-nav button.on { color: var(--nav-on, var(--gold-bright)); }
.bb-nav button.add { background: var(--nav-add, var(--gold)); color: var(--nav-add-ink, var(--on-gold)); }

@font-face { font-family: 'BB Num'; font-weight: 400 900; font-display: swap; size-adjust: 74%; src: url(/fonts/rubik-latin-700-normal.woff2) format('woff2'); unicode-range: U+0000-00FF, U+2000-206F; }
/* tickets */
.look-tickets .bb-day { padding: 0 16px; }
.look-tickets .bb-day-row, .look-tickets .bb-now.ticket {
  background: #fff; border: 0; border-radius: 12px; position: relative; --stub: 104px;
  -webkit-mask: radial-gradient(circle 9px at calc(100% - var(--stub)) 0, #0000 97%, #000) 0 0/100% 51% no-repeat, radial-gradient(circle 9px at calc(100% - var(--stub)) 100%, #0000 97%, #000) 0 100%/100% 51% no-repeat;
  mask: radial-gradient(circle 9px at calc(100% - var(--stub)) 0, #0000 97%, #000) 0 0/100% 51% no-repeat, radial-gradient(circle 9px at calc(100% - var(--stub)) 100%, #0000 97%, #000) 0 100%/100% 51% no-repeat;
}
.look-tickets .bb-day-row { grid-template-columns: 88px 1fr auto; gap: 24px; padding: 12px 8px 12px 16px; margin: 10px 0; min-height: 80px; }
.look-tickets .bb-day-row .t { text-align: center; }
.look-tickets .bb-day-row::after, .look-tickets .bb-now.ticket::after { content: ""; position: absolute; top: 12px; bottom: 12px; right: 103px; border-right: 2px dashed #CDBD93; }
.look-tickets .bb-day-row .tag.paid { border: 3px solid #C92C17; color: #C92C17; border-radius: 8px; padding: 1px 9px; font-weight: 700; font-size: 17px; transform: rotate(-8deg); }
.look-tickets .bb-now.ticket { display: grid; grid-template-columns: 104px 1fr; margin: 6px 16px 14px; }
.look-tickets .bb-now .stub { background: #C92C17; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 14px 6px; font-weight: 600; line-height: 1.25; }
.look-tickets .bb-now .stub b { font-family: var(--fd); font-size: 58px; line-height: 1; }
.look-tickets .bb-now .stub b.time { font-size: 42px; }
.look-tickets .bb-now .in { padding: 18px 20px; min-width: 0; }
.bb-now .name { display: block; font-family: var(--fd); font-weight: 700; font-size: 50px; line-height: 1; background: none; border: 0; padding: 0; color: inherit; text-align: start; max-width: 100%; overflow-wrap: anywhere; }
.look-tickets .bb-free { background: transparent; border-color: #8A6500; color: var(--cream); }
.look-tickets .bb-warn, .look-notebook .bb-warn { background: #FFF4C2 !important; }

/* mirror */
.bb-mirror { display: block; width: 100%; max-width: 350px; margin: 4px auto 0; }
.bb-mirror circle.bulb { transition: fill .6s, stroke .6s; }
.look-mirror .bb-now .bb-btn { border-radius: 27px; margin-top: 8px; }
.look-mirror .bb-now { margin-top: 6px; }
.look-mirror .bb-now button.hit { all: unset; cursor: pointer; display: block; width: 100%; }
.look-mirror .bb-now button.hit:focus-visible { outline: 2px solid var(--gold); border-radius: 50%; }

/* color blocks */
.look-blocks .bb-day { padding: 0 !important; }
.look-blocks .bb-day > :not(.bb-day-row):not(.bb-free) { margin-left: 18px !important; margin-right: 18px !important; }
.look-blocks .bb-day > .bb-prompt { width: calc(100% - 36px); }
.look-blocks .bb-day-row { grid-template-columns: 96px 1fr auto; padding: 14px 20px; border: 0; background: #2A3FE5; color: #fff; min-height: 78px; }
.look-blocks .bb-day-row.alt { background: #1B2BB4; }
.look-blocks .bb-day-row .who b { font-family: var(--fd); font-size: 33px; line-height: 1.05; }
.look-blocks .bb-day-row .who small { color: #D9DEFF; }
.look-blocks .bb-day-row .t { font-size: 40px; }
.look-blocks .bb-day-row .bb-round { background: rgba(255,255,255,.16); border-color: rgba(255,255,255,.6); color: #fff; }
.look-blocks .bb-day-row.done { background: #E4E6F2; min-height: 58px; padding: 8px 20px; }
.look-blocks .bb-day-row.done.alt { background: #D6DAEE; }
.look-blocks .bb-day-row.done b { color: #434969; font-size: 27px; }
.look-blocks .bb-day-row.done small, .look-blocks .bb-day-row.done .t { color: #434969; }
.look-blocks .bb-free { margin: 0; border: 0; border-radius: 0; background: #fff; padding: 0 20px; min-height: 58px; }
.look-blocks .bb-free b { color: #2A3FE5; }
.look-blocks .bb-head.today { background: #fff; color: #10163A; --head-ink: #10163A; --head-muted: #555B80; padding-bottom: 12px; }
.look-blocks .bb-now.block { margin: 0; background: linear-gradient(270deg, #FF7D5F 0 60%, #FF5C39 60%); color: #250800; padding: 20px; }
.look-blocks .bb-now.block .bb-btn { background: #250800; color: #fff; border-radius: 8px; }
.look-blocks .bb-now.block .line { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
.look-blocks .bb-now.block .num { flex: none; text-align: end; font-size: 16px; font-weight: 600; }
.look-blocks .bb-now.block .num b { font-family: 'Barlow Condensed', sans-serif; font-size: 84px; line-height: .82; display: block; }
.look-blocks .bb-now.block .num b.time { font-size: 48px; line-height: 1; }

/* notebook */
.look-notebook .bb-paper { position: relative; }
.look-notebook .bb-paper::before { content: ""; position: absolute; top: 0; bottom: 0; right: 100px; width: 2px; background: #E58A8A; }
.look-notebook .bb-paper > * { position: relative; }
.look-notebook .bb-day { padding: 0; }
.look-notebook .bb-day > :not(.bb-day-row):not(.bb-free) { margin-left: 18px !important; margin-right: 18px !important; }
.look-notebook .bb-day > .bb-prompt { width: calc(100% - 36px); }
.look-notebook .bb-day-row { grid-template-columns: 80px 1fr auto; gap: 14px; padding: 2px 18px; min-height: 60px; border-color: #B9CDE8; }
.look-notebook .bb-day-row .t { font-size: 32px; text-align: start; }
.look-notebook .bb-day-row .who b { font-family: var(--fd); font-size: 34px; line-height: 1.1; padding-inline-end: 6px; }
.look-notebook .bb-day-row .who small { font-family: var(--fd); font-size: 22px; line-height: 1.1; }
.look-notebook .bb-day-row.done b { text-decoration: line-through; text-decoration-thickness: 2px; }
.look-notebook .bb-day-row.done small { display: none; }
.look-notebook .bb-day-row .tag { font-family: var(--fd); font-size: 25px; }
.look-notebook .bb-free { margin: 0; border: 0; border-bottom: 1px solid #B9CDE8; border-radius: 0; background: none; min-height: 56px; padding: 0 114px 0 18px; font-family: var(--fd); font-size: 24px; }
.look-notebook .bb-free b { text-decoration: underline; text-underline-offset: 4px; }
.look-notebook .bb-now.note { margin: 0; padding: 14px 114px 16px 18px; border-bottom: 1px solid #B9CDE8; }
.look-notebook .bb-now.note .name { display: inline; background: linear-gradient(#0000 30%, #FFE45C 30% 88%, #0000 88%); padding: 0 6px; }
.look-notebook .bb-now.note p { font-family: var(--fd); font-size: 25px; line-height: 1.15; color: var(--muted); }
.look-notebook .bb-now.note .bb-btn { font-family: var(--fd); font-size: 28px; }

/* ---------- day tabs, floating bar, big mode, glance, letter rail ---------- */
.bb-daytabs { display: flex; border-bottom: 1px solid var(--border); background: var(--bg); }
.bb-daytabs button { flex: 1; min-width: 0; min-height: 48px; padding: 0 2px; background: none; border: 0; border-bottom: 4px solid transparent; color: var(--muted); font-family: var(--fb); font-size: 15.5px; font-weight: 600; white-space: nowrap; cursor: pointer; }
.bb-daytabs button.on { color: var(--gold-bright); border-bottom-color: var(--gold); }
.bb-floatbar { position: fixed; top: 0; left: 0; right: 0; z-index: 44; background: var(--head); color: var(--head-ink); padding-top: env(safe-area-inset-top); box-shadow: 0 4px 14px rgba(0,0,0,.22); transform: translateY(-110%); visibility: hidden; transition: transform .18s ease-out, visibility .18s; }
.bb-floatbar.on { transform: none; visibility: visible; }
.bb-floatbar .line { display: flex; align-items: center; gap: 12px; padding: 9px 16px; min-height: 62px; }
.bb-floatbar .nm { flex: 1; min-width: 0; font-family: var(--fd); font-weight: 700; font-size: 31px; line-height: 1.1; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.bb-floatbar .lf { font-family: var(--fd); font-weight: 700; font-size: 31px; line-height: 1; white-space: nowrap; }
.bb-floatbar .bb-btn { min-height: 46px; width: auto; padding: 0 16px; }
.look-blocks .bb-floatbar .bb-btn { background: #FF5C39; color: #250800; }

.bb-big { position: fixed; inset: 0; z-index: 80; background: var(--head); color: var(--head-ink); display: flex; flex-direction: column; justify-content: space-between; gap: 14px; padding: calc(18px + env(safe-area-inset-top)) 22px calc(20px + env(safe-area-inset-bottom)); overflow: hidden; }
.bb-big .close { position: absolute; left: 10px; top: calc(12px + env(safe-area-inset-top)); color: inherit; min-width: 52px; min-height: 52px; z-index: 1; }
.bb-big .body { flex: 1; min-height: 0; display: flex; flex-direction: column; justify-content: center; gap: 3vmin; }
.bb-big .who { font-family: var(--fd); font-weight: 700; font-size: min(27vw, 17vh); line-height: .92; overflow-wrap: anywhere; padding-inline-end: 34px; }
.bb-big .num { font-family: var(--fd); font-weight: 700; font-size: min(62vw, 34vh); line-height: .84; font-variant-numeric: tabular-nums; }
.bb-big .unit { font-size: min(8.4vw, 5vh); font-weight: 700; margin-top: 1.5vh; }
.bb-big .bb-pole { height: 24px; border-radius: 12px; }
.bb-big .bb-pole i { border-radius: 12px; }
.bb-big .next { font-size: min(7vw, 4.4vh); font-weight: 600; line-height: 1.25; }
.bb-big .bb-btn { min-height: min(96px, 18vh); font-size: 30px; border-radius: 20px; width: 100%; }
.bb-big.over .num, .bb-big.over .unit { animation: bb-over 1.6s ease-in-out infinite; }
@keyframes bb-over { 50% { opacity: .45; } }
@media (orientation: landscape) { .bb-big .body { display: grid; grid-template-columns: 1fr auto; column-gap: 5vw; row-gap: 1vh; align-content: center; align-items: center; padding-left: 60px; } .bb-big .who { font-size: min(13vw, 28vh); padding: 0; } .bb-big .num { font-size: 40vh; } .bb-big .unit { font-size: 6.5vh; } .bb-big .bb-pole { height: 16px; } .bb-big .next { font-size: 7vh; grid-column: 1 / -1; } .bb-big .bb-btn { min-height: 17vh; } }
.look-blocks .bb-big { background: #FF5C39; color: #250800; }
.look-blocks .bb-big .bb-btn { background: #250800; color: #fff; }

.bb-glance { padding: 12px 0 14px; border-bottom: 1px solid var(--border); }
.bb-glance .top { display: flex; justify-content: space-between; align-items: flex-end; margin-bottom: 9px; }
.bb-glance h3 { margin: 0; font-size: 31px; }
.bb-glance .top b { font-size: 16px; }
.bb-glance .cells { display: grid; grid-template-columns: repeat(auto-fill, minmax(50px, 1fr)); gap: 5px; }
.bb-glance .cells button { min-height: 44px; min-width: 0; padding: 0 2px; border-radius: 8px; border: 1.5px solid var(--border-light); background: var(--bg-elevated); color: var(--cream); font-family: var(--fb); font-size: 14px; font-weight: 600; font-variant-numeric: tabular-nums; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bb-glance .cells button.taken { background: var(--glance, var(--gold)); border-color: var(--glance, var(--gold)); color: var(--glance-ink, var(--on-gold)); font-size: 13px; }
.bb-glance .cells button:disabled { opacity: .35; cursor: default; }

.bb-rail { position: fixed; left: 2px; top: calc(96px + env(safe-area-inset-top)); bottom: calc(90px + env(safe-area-inset-bottom)); width: 32px; z-index: 30; display: flex; flex-direction: column; background: var(--bg-hover); border-radius: 16px; padding: 6px 0; touch-action: none; user-select: none; -webkit-user-select: none; cursor: pointer; }
.bb-rail span { flex: 1; min-height: 0; display: grid; place-items: center; font-size: 13.5px; font-weight: 700; line-height: 1; color: var(--cream); }
.bb-rail span.none { opacity: .32; }
.bb-rail span.on { color: var(--gold-bright); }
.bb-rail-bubble { position: fixed; left: 46px; width: 84px; height: 84px; z-index: 31; border-radius: 50% 50% 50% 10px; background: var(--gold); color: var(--on-gold); display: grid; place-items: center; font-family: var(--fd); font-weight: 700; font-size: 58px; line-height: 1; pointer-events: none; }
.bb-letter { padding: 14px 16px 4px; font-family: var(--fd); font-weight: 700; font-size: 34px; line-height: 1; color: var(--gold-bright); scroll-margin-top: calc(8px + env(safe-area-inset-top)); }

.bb-say { background: var(--head); color: var(--head-ink); border: 1px solid var(--border-light); border-radius: 14px; padding: 12px 16px; }
.bb-say b { display: block; font-family: var(--fd); font-size: 34px; line-height: 1.05; }
.bb-say span { display: block; font-size: 14.5px; color: var(--head-muted); margin-top: 3px; }
.bb-view-toggle button { white-space: nowrap; }

.bb-looks { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-bottom: 18px; }
.bb-looks button { padding: 0; border: 2px solid var(--border); border-radius: 14px; overflow: hidden; background: var(--bg-elevated); color: var(--cream); font-family: var(--fb); font-weight: 700; font-size: 15px; cursor: pointer; }
.bb-looks button.on { border-color: var(--gold); box-shadow: 0 0 0 3px var(--gold-wash); }
.bb-looks svg { display: block; width: 100%; height: auto; }
.bb-looks span { display: block; padding: 9px 6px; }

.bb-list-row { display: flex; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid var(--border); }
.bb-list-row .n { flex: 1; min-width: 0; background: none; border: 0; padding: 0; color: inherit; font-family: var(--fb); text-align: start; cursor: pointer; }
.bb-list-row .n b { display: block; font-size: 18px; line-height: 1.25; }
.bb-list-row .n span { display: block; font-size: 14.5px; color: var(--muted); }
.bb-list-row .t { font-family: var(--fd); font-weight: 700; font-size: 33px; line-height: 1; width: 76px; flex: none; }
.bb-wa { background: #1B7A4E; color: #fff; text-decoration: none; }
.bb-prompt { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; min-height: 52px; margin: 10px 0; padding: 0 16px; border: 1.5px solid var(--border-light); border-radius: var(--r-md); background: var(--bg-card); color: var(--cream); font-family: var(--fb); font-size: 16px; font-weight: 700; cursor: pointer; text-align: start; }
.bb-prompt b { color: var(--gold-bright); white-space: nowrap; }
.bb-bubble { background: #E3F4DA; color: #12301F; border-radius: 14px 2px 14px 14px; padding: 12px 14px; font-size: 16px; white-space: pre-wrap; }
.bb-meth { display: grid; grid-template-columns: 70px 1fr auto; gap: 10px; align-items: center; min-height: 38px; font-size: 16px; }
.bb-meth i { display: block; height: 14px; border-radius: 7px; background: var(--gold); min-width: 4px; }

@media (prefers-reduced-motion: reduce) {
  .bb-toast, .bb-success-circle, .bb-modal, .bb-skel, .bb-pulse-dot.ok, .bb-pole i { animation: none !important; }
}
`;

/* ============================================================================
   HELPERS
   ============================================================================ */
const uid = () => Math.random().toString(36).slice(2, 10);

const DOW_HE = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
const DOW_FULL_HE = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"];

function fmtDateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// default date for a new admin-created appointment:
// Sat/Sun/Mon -> upcoming Tuesday; Tue/Wed/Thu/Fri -> upcoming Friday
function defaultWorkDate() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0=Sun ... 5=Fri, 6=Sat
  const target = day === 6 || day === 0 || day === 1 ? 2 : 5;
  d.setDate(d.getDate() + ((target - day + 7) % 7));
  return d;
}

function nextNDays(n) {
  const out = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 0; i < n; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    out.push(d);
  }
  return out;
}

const SLOT_MINUTES = 20; // booking grid for clients — every 20 minutes

function genSlots(openStr, closeStr) {
  if (!openStr || !closeStr) return [];
  const [oh, om] = openStr.split(":").map(Number);
  const [ch, cm] = closeStr.split(":").map(Number);
  const slots = [];
  let cur = oh * 60 + om;
  const end = ch * 60 + cm;
  while (cur < end) {
    const h = Math.floor(cur / 60);
    const m = cur % 60;
    slots.push(`${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`);
    cur += SLOT_MINUTES;
  }
  return slots;
}

function validatePhone(v) {
  return /^0(5\d|[2-4,8-9]|7[0-9])\d{7}$/.test(v.replace(/[\s-]/g, ""));
}

function initials(name) {
  return (name || "").trim().split(" ").map((p) => p[0]).slice(0, 2).join("");
}

/* subtle haptic tap on supporting mobile devices — silently no-ops elsewhere */
function vibrate(pattern = 18) {
  try { if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern); } catch (e) { /* noop */ }
}

/* minutes since midnight from "HH:MM" */
function timeToMinutes(t) {
  const [h, m] = (t || "0:0").split(":").map(Number);
  return h * 60 + m;
}

/* appointment datetime as a JS Date */
function apptDateTime(appt) {
  const [y, mo, d] = appt.date.split("-").map(Number);
  const [h, mi] = appt.time.split(":").map(Number);
  return new Date(y, mo - 1, d, h, mi, 0, 0);
}

/* the Sunday that starts the week containing `offsetWeeks` from now */
function weekStart(offsetWeeks = 0) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - d.getDay() + offsetWeeks * 7);
  return d;
}

/* .ics calendar file content for an appointment — lets clients add the
   booking to their Google/Apple calendar with one tap */
function buildICS(appt, businessName) {
  const start = apptDateTime(appt);
  const end = new Date(start.getTime() + (appt.duration || DEFAULT_APPT_DURATION) * 60000);
  const fmt = (dt) =>
    `${dt.getFullYear()}${String(dt.getMonth() + 1).padStart(2, "0")}${String(dt.getDate()).padStart(2, "0")}T${String(dt.getHours()).padStart(2, "0")}${String(dt.getMinutes()).padStart(2, "0")}00`;
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//BarberApp//HE",
    "BEGIN:VEVENT",
    `UID:${appt.id}@barberapp`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${appt.serviceName} - ${businessName}`,
    `DESCRIPTION:תור ל${appt.serviceName}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

function downloadICS(appt, businessName) {
  const blob = new Blob([buildICS(appt, businessName)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "appointment.ics";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ============================================================================
   MOCK INITIAL DATA
   ============================================================================ */
const INITIAL_SERVICES = [
  { id: uid(), name: "תספורת גבר", duration: 30, price: 90 },
  { id: uid(), name: "תספורת + זקן", duration: 45, price: 130 },
  { id: uid(), name: "עיצוב זקן", duration: 20, price: 60 },
  { id: uid(), name: "תספורת ילד", duration: 25, price: 70 },
];

const INITIAL_HOURS = {
  0: { closed: true, open: "09:00", close: "20:00" },
  1: { closed: false, open: "09:00", close: "20:00" },
  2: { closed: false, open: "09:00", close: "20:00" },
  3: { closed: false, open: "09:00", close: "20:00" },
  4: { closed: false, open: "09:00", close: "21:00" },
  5: { closed: false, open: "08:00", close: "15:00" },
  6: { closed: true, open: "09:00", close: "20:00" },
};

const DEFAULT_APPT_DURATION = 20; // minutes — factory default until admin customizes per client/appointment

/* ============================================================================
   SMALL REUSABLE COMPONENTS
   ============================================================================ */
function Skeleton({ w = "100%", h = 16, style = {} }) {
  return <div className="bb-skel" style={{ width: w, height: h, ...style }} />;
}

function EmptyState({ icon: Icon, title, subtitle, action }) {
  return (
    <div className="bb-empty">
      <Icon size={38} strokeWidth={1.3} />
      <h4>{title}</h4>
      <p>{subtitle}</p>
      {action}
    </div>
  );
}

function ToastContainer({ toasts, onUndo, onDismiss }) {
  useEffect(() => {
    const timers = toasts.map((t) =>
      setTimeout(() => onDismiss(t.id), t.duration || 4500)
    );
    return () => timers.forEach(clearTimeout);
  }, [toasts]);

  if (!toasts.length) return null;
  return (
    <div className="bb-toast-wrap">
      {toasts.map((t) => (
        <div key={t.id} className={`bb-toast ${t.type || ""}`}>
          <span className="msg">{t.message}</span>
          {t.undoable && (
            <button className="undo" onClick={() => onUndo(t.id)}>
              <RotateCcw size={13} style={{ marginLeft: 4, display: "inline", verticalAlign: "-2px" }} />
              בטל
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

function FieldError({ msg }) {
  if (!msg) return null;
  return (
    <div className="err-msg">
      <AlertTriangle size={12} />
      {msg}
    </div>
  );
}

/* 24-hour time picker (00:00–23:59) — avoids native <input type="time"> which
   renders AM/PM on some browsers/locales; Israel uses the 24-hour clock. */
const TIME24_HOURS = Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0"));
const TIME24_MINUTES = ["00", "05", "10", "15", "20", "25", "30", "35", "40", "45", "50", "55"];
const timeSelectStyle = { background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--cream)", padding: "8px 6px", fontSize: 13, fontFamily: "var(--fb)" };

function Time24Input({ value, onChange }) {
  const [h, m] = (value || "00:00").split(":");
  // dir="ltr" pins the layout like a real digital clock: hours on the LEFT,
  // minutes on the RIGHT — regardless of the surrounding RTL page direction
  return (
    <div dir="ltr" style={{ display: "inline-flex", gap: 4, alignItems: "center" }}>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
        <select value={h || "00"} onChange={(e) => onChange(`${e.target.value}:${m || "00"}`)} style={timeSelectStyle}>
          {TIME24_HOURS.map((hh) => <option key={hh} value={hh}>{hh}</option>)}
        </select>
        <span style={{ fontSize: 12, color: "var(--muted-dim)" }}>שעות</span>
      </div>
      <span style={{ color: "var(--muted)", marginBottom: 14 }}>:</span>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2 }}>
        <select value={m || "00"} onChange={(e) => onChange(`${h || "00"}:${e.target.value}`)} style={timeSelectStyle}>
          {TIME24_MINUTES.map((mm) => <option key={mm} value={mm}>{mm}</option>)}
        </select>
        <span style={{ fontSize: 12, color: "var(--muted-dim)" }}>דקות</span>
      </div>
    </div>
  );
}

/* ============================================================================
   VALIDATION (shared-schema pattern — same rules used client add / edit,
   mirrors what the real API route validates server-side with Zod)
   ============================================================================ */
function validateClient(data, opts = {}) {
  const requirePhone = opts.requirePhone !== false;
  const errors = {};
  if (!data.name || data.name.trim().length < 2) errors.name = "יש להזין שם מלא (2 תווים לפחות)";
  if (requirePhone) {
    if (!data.phone || !validatePhone(data.phone)) errors.phone = "מספר טלפון לא תקין (לדוגמה 0521234567)";
  } else if (data.phone && !validatePhone(data.phone)) {
    errors.phone = "מספר טלפון לא תקין (לדוגמה 0521234567)";
  }
  if (data.defaultDuration !== undefined && data.defaultDuration !== "") {
    const d = Number(data.defaultDuration);
    if (!d || d <= 0 || d > 240) errors.defaultDuration = "אורך תור לא תקין (בדקות)";
  }
  return errors;
}

function validateService(data) {
  const errors = {};
  if (!data.name || data.name.trim().length < 2) errors.name = "יש להזין שם שירות";
  const dur = Number(data.duration);
  if (!dur || dur <= 0 || dur > 300) errors.duration = "משך זמן לא תקין (בדקות)";
  const price = Number(data.price);
  if (price === undefined || price === null || isNaN(price) || price < 0) errors.price = "מחיר לא תקין";
  return errors;
}

function validateAppointment(data) {
  const errors = {};
  if (!data.clientName || data.clientName.trim().length < 2) errors.clientName = "יש להזין שם מלא";
  if (data.phone && !validatePhone(data.phone)) errors.phone = "מספר טלפון לא תקין";
  if (!data.date) errors.date = "יש לבחור תאריך";
  if (!data.time) errors.time = "יש לבחור שעה";
  const dur = Number(data.duration);
  if (!dur || dur <= 0 || dur > 240) errors.duration = "אורך תור לא תקין (בדקות)";
  const price = Number(data.price);
  if (price === undefined || price === null || isNaN(price) || price < 0) errors.price = "מחיר לא תקין";
  return errors;
}

function validateJournalEntry(data) {
  const errors = {};
  if (!data.clientName || data.clientName.trim().length < 2) errors.clientName = "יש להזין שם מלא";
  if (data.phone && !validatePhone(data.phone)) errors.phone = "מספר טלפון לא תקין";
  if (!data.date) errors.date = "יש לבחור תאריך";
  if (!data.time) errors.time = "יש לבחור שעה";
  const dur = Number(data.duration);
  if (!dur || dur <= 0 || dur > 240) errors.duration = "אורך תור לא תקין (בדקות)";
  return errors;
}

const EXPENSE_CATEGORIES = ["שכירות", "מלאי ומוצרים", "ציוד", "שיווק ופרסום", "משכורות", "אחר"];

function validateExpense(data) {
  const errors = {};
  if (!data.description || data.description.trim().length < 2) errors.description = "יש להזין תיאור הוצאה";
  const amount = Number(data.amount);
  if (!amount || amount <= 0) errors.amount = "סכום לא תקין";
  if (!data.date) errors.date = "יש לבחור תאריך";
  return errors;
}

/* RFM-style per-client financial profile — revenue counted from completed
   ("done") + confirmed appointments; frequency from the full non-cancelled
   history; segment gives the marketing read on who needs attention. */
function computeClientStats(clientId, appointments) {
  const history = appointments
    .filter((a) => a.clientId === clientId && a.status !== "cancelled")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const revenueGenerating = history.filter((a) => a.status === "done" || a.status === "confirmed");
  const totalSpent = revenueGenerating.reduce((sum, a) => sum + (a.price ?? 0), 0);
  const visits = history.length;
  const avgTicket = revenueGenerating.length ? Math.round(totalSpent / revenueGenerating.length) : 0;

  let avgIntervalDays = null;
  if (history.length >= 2) {
    const dates = history.map((a) => new Date(a.date).getTime());
    let totalGap = 0;
    for (let i = 1; i < dates.length; i++) totalGap += (dates[i] - dates[i - 1]) / 86400000;
    avgIntervalDays = Math.round(totalGap / (dates.length - 1));
  }

  const lastDate = history.length ? history[history.length - 1].date : null;
  const daysSinceLast = lastDate ? Math.round((Date.now() - new Date(lastDate).getTime()) / 86400000) : null;

  let segment = null;
  if (visits === 0) segment = null;
  else if (daysSinceLast !== null && daysSinceLast > 45) segment = "at_risk";
  else if (totalSpent >= 400 || visits >= 5) segment = "vip";
  else if (visits === 1) segment = "new";
  else segment = "regular";

  return { visits, totalSpent, avgTicket, avgIntervalDays, lastDate, daysSinceLast, segment };
}

const SEGMENT_META = {
  vip: { label: "VIP", color: "var(--gold-bright)", bg: "var(--gold-wash)" },
  regular: { label: "לקוח קבוע", color: "var(--success)", bg: "var(--success-wash)" },
  new: { label: "לקוח חדש", color: "var(--muted)", bg: "var(--bg-hover)" },
  at_risk: { label: "בסיכון נטישה", color: "var(--danger)", bg: "var(--danger-wash)" },
};

/* ============================================================================
   THEMES — five dark palettes, same structural system, different accent + tint
   ============================================================================ */
const THEMES = {
  gold: {
    label: "זהב שמפניה",
    swatch: "#C6A15B",
    vars: {
      "--bg": "#0B0A0D", "--bg-elevated": "#17151A", "--bg-card": "#1D1A21",
      "--border": "#2E2A32", "--border-light": "#3A353F",
      "--gold": "#C6A15B", "--gold-bright": "#E3C480", "--gold-dim": "#8A7442",
      "--gold-wash": "rgba(198, 161, 91, 0.1)", "--cream": "#F3EDE1",
    },
  },
  emerald: {
    label: "אמרלד וברונזה",
    swatch: "#5FA37D",
    vars: {
      "--bg": "#0A0D0B", "--bg-elevated": "#141813", "--bg-card": "#1A201C",
      "--border": "#28302A", "--border-light": "#374038",
      "--gold": "#5FA37D", "--gold-bright": "#7FC79E", "--gold-dim": "#3E6B54",
      "--gold-wash": "rgba(95, 163, 125, 0.12)", "--cream": "#EDEFE7",
    },
  },
  burgundy: {
    label: "בורדו ורוז גולד",
    swatch: "#B8748A",
    vars: {
      "--bg": "#0D0A0B", "--bg-elevated": "#181214", "--bg-card": "#20171A",
      "--border": "#332226", "--border-light": "#402B30",
      "--gold": "#B8748A", "--gold-bright": "#DDA0B4", "--gold-dim": "#7A4A58",
      "--gold-wash": "rgba(184, 116, 138, 0.12)", "--cream": "#F2E9EA",
    },
  },
  sapphire: {
    label: "ספיר וכסף",
    swatch: "#7B98C4",
    vars: {
      "--bg": "#0A0B0D", "--bg-elevated": "#141519", "--bg-card": "#1A1C21",
      "--border": "#282B32", "--border-light": "#363A42",
      "--gold": "#7B98C4", "--gold-bright": "#A3BEE0", "--gold-dim": "#4F6690",
      "--gold-wash": "rgba(123, 152, 196, 0.12)", "--cream": "#E9EDF2",
    },
  },
  marble: {
    label: "שיש ופליז (בהיר)",
    swatch: "linear-gradient(135deg, #F4F0E8 50%, #9A7330 50%)",
    vars: {
      "--status-bg": "#1E1A14", "--bg": "#F4F0E8", "--bg-elevated": "#FBF9F4", "--bg-card": "#FFFFFF", "--bg-hover": "#EFE9DE",
      "--border": "#E2DACB", "--border-light": "#D3C8B4",
      "--gold": "#9A7330", "--gold-bright": "#7A5A1C", "--gold-dim": "#C2A56B",
      "--gold-wash": "rgba(154, 115, 48, 0.1)", "--cream": "#1E1A14",
      "--muted": "#635A4D", "--muted-dim": "#7A7062",
      "--success": "#2E7A52", "--success-wash": "rgba(46, 122, 82, 0.1)",
      "--danger": "#B0463A", "--danger-wash": "rgba(176, 70, 58, 0.09)",
      "--warning": "#A85A14", "--warning-wash": "rgba(168, 90, 20, 0.1)",
      "--on-gold": "#FFFFFF", "--topbar-bg": "rgba(244, 240, 232, 0.92)",
      "--accent-2": "#1F6FB2", "--on-accent-2": "#FFFFFF",
      "--series-1": "#2a78d6", "--series-2": "#eb6834", "--series-3": "#1baf7a",
      "--series-4": "#eda100", "--series-5": "#e87ba4", "--series-6": "#008300", "--series-7": "#6250d6",
      "--exp-1": "#C8443A", "--exp-2": "#8F2C25", "--exp-3": "#E58A80", "--exp-4": "#6B211C", "--exp-5": "#F0B4AC", "--exp-6": "#B8644F",
    },
  },
  copper: {
    label: "נחושת ופחם",
    swatch: "#C87F51",
    vars: {
      "--bg": "#0C0B0A", "--bg-elevated": "#171412", "--bg-card": "#1F1B18",
      "--border": "#332C27", "--border-light": "#413830",
      "--gold": "#C87F51", "--gold-bright": "#E3A278", "--gold-dim": "#8C5535",
      "--gold-wash": "rgba(200, 127, 81, 0.12)", "--cream": "#F0E7DE",
    },
  },
  forest: {
    label: "ירוק יער וקרם",
    swatch: "linear-gradient(135deg, #173026 50%, #C9A25A 50%)",
    vars: {
      "--bg": "#0F211A", "--bg-elevated": "#142A21", "--bg-card": "#173026", "--bg-hover": "#1D3A2E",
      "--border": "#244236", "--border-light": "#2F5143",
      "--gold": "#C9A25A", "--gold-bright": "#E4C688", "--gold-dim": "#8C7340",
      "--gold-wash": "rgba(201, 162, 90, 0.12)", "--cream": "#EFE7D6",
      "--muted": "#A9B5A6", "--muted-dim": "#87958A",
      "--on-gold": "#1A1509", "--topbar-bg": "rgba(15, 33, 26, 0.92)",
      "--head": "#1D4233", "--head-muted": "#B4C6B8", "--p3": "#3E7A60",
    },
  },
  barber: {
    label: "ברבר קלאסי (בהיר)",
    swatch: "linear-gradient(135deg, #FFFFFF 33%, #C4232B 33% 66%, #17284A 66%)",
    vars: {
      "--bg": "#FFFFFF", "--bg-elevated": "#FFFFFF", "--bg-card": "#F5F7F9", "--bg-hover": "#E6EAEF",
      "--border": "#DDE2E9", "--border-light": "#C3CCD7",
      "--gold": "#C4232B", "--gold-bright": "#B31D25", "--gold-dim": "#C98085",
      "--gold-wash": "rgba(196, 35, 43, 0.08)", "--cream": "#131A26",
      "--muted": "#586273", "--muted-dim": "#677181",
      "--success": "#1B7A4E", "--success-wash": "rgba(27, 122, 78, 0.1)",
      "--danger": "#B3261E", "--danger-wash": "rgba(179, 38, 30, 0.08)",
      "--warning": "#9A5B00", "--warning-wash": "rgba(154, 91, 0, 0.1)",
      "--on-gold": "#FFFFFF", "--topbar-bg": "rgba(255, 255, 255, 0.94)",
      "--accent-2": "#17284A", "--on-accent-2": "#FFFFFF", "--done": "#2B4A86", "--glance": "#17284A", "--glance-ink": "#FFFFFF", "--done-wash": "rgba(43, 74, 134, 0.12)",
      "--head": "#17284A", "--head-ink": "#FFFFFF", "--head-muted": "#B9C4D9",
      "--p1": "#C4232B", "--p2": "#FFFFFF", "--p3": "#4F74B8",
      "--series-1": "#2a78d6", "--series-2": "#eb6834", "--series-3": "#1baf7a",
      "--series-4": "#eda100", "--series-5": "#e87ba4", "--series-6": "#008300", "--series-7": "#6250d6",
      "--exp-1": "#C8443A", "--exp-2": "#8F2C25", "--exp-3": "#E58A80", "--exp-4": "#6B211C", "--exp-5": "#F0B4AC", "--exp-6": "#B8644F",
    },
  },
  leather: {
    label: "עור וקוניאק",
    swatch: "linear-gradient(135deg, #241911 50%, #C9782F 50%)",
    vars: {
      "--bg": "#17100B", "--bg-elevated": "#1E150E", "--bg-card": "#241911", "--bg-hover": "#2E2016",
      "--border": "#35261A", "--border-light": "#453222",
      "--gold": "#C9782F", "--gold-bright": "#E6A05C", "--gold-dim": "#8A5222",
      "--gold-wash": "rgba(201, 120, 47, 0.12)", "--cream": "#F4E9DC",
      "--muted": "#B9A491", "--muted-dim": "#94806E",
      "--on-gold": "#1A0E05", "--topbar-bg": "rgba(23, 16, 11, 0.92)",
      "--head": "#40240F", "--head-muted": "#D5B99D", "--p3": "#7D4A22",
    },
  },
  tickets: {
    label: "כרטיסים", look: "tickets",
    swatch: "linear-gradient(135deg, #F5B916 50%, #C92C17 50%)",
    vars: {
      "--bg": "#F5B916", "--bg-elevated": "#FFFFFF", "--bg-card": "#FFFFFF", "--bg-hover": "#FFF1C4",
      "--border": "#E3CB85", "--border-light": "#B78F1E",
      "--gold": "#1B1407", "--gold-bright": "#8F1D0E", "--gold-dim": "#8A6A1C",
      "--gold-wash": "rgba(27, 20, 7, 0.08)", "--cream": "#1B1407",
      "--muted": "#54451F", "--muted-dim": "#5F5029",
      "--success": "#14532F", "--success-wash": "rgba(20, 83, 47, 0.12)",
      "--danger": "#A3200F", "--danger-wash": "rgba(163, 32, 15, 0.1)",
      "--warning": "#6E3F00", "--warning-wash": "#FFF1C4",
      "--on-gold": "#FFFFFF", "--topbar-bg": "rgba(245, 185, 22, 0.95)",
      "--accent-2": "#1B1407", "--on-accent-2": "#FFFFFF", "--done": "#5A4A20", "--done-wash": "rgba(90, 74, 32, 0.14)",
      "--head": "#F5B916", "--head-ink": "#1B1407", "--head-muted": "#4A3B12", "--status-bg": "#1B1407",
      "--nav-bg": "#1B1407", "--nav-line": "#1B1407", "--nav-ink": "#CDBF9F", "--nav-on": "#F5B916", "--nav-add": "#F5B916", "--nav-add-ink": "#1B1407",
      "--fd": "'BB Num', 'BB Suez', serif", "--fb": "'BB Rubik Text', 'Assistant', sans-serif",
      "--series-1": "#2a78d6", "--series-2": "#eb6834", "--series-3": "#1baf7a", "--series-4": "#8a5a00", "--series-5": "#c2407a", "--series-6": "#008300", "--series-7": "#6250d6",
      "--exp-1": "#C8443A", "--exp-2": "#8F2C25", "--exp-3": "#E58A80", "--exp-4": "#6B211C", "--exp-5": "#F0B4AC", "--exp-6": "#B8644F",
    },
  },
  mirror: {
    label: "מראה עם נורות", look: "mirror",
    swatch: "linear-gradient(135deg, #4A0F22 50%, #FFCF6B 50%)",
    vars: {
      "--bg": "#4A0F22", "--bg-elevated": "#541529", "--bg-card": "#5D1B31", "--bg-hover": "#6E2740",
      "--border": "#73304A", "--border-light": "#935068",
      "--gold": "#FFCF6B", "--gold-bright": "#FFD98A", "--gold-dim": "#B8874A",
      "--gold-wash": "rgba(255, 207, 107, 0.14)", "--cream": "#FCEBDD",
      "--muted": "#DFB9B5", "--muted-dim": "#D2A5A4",
      "--success": "#97E0B0", "--success-wash": "rgba(151, 224, 176, 0.14)",
      "--danger": "#FFA598", "--danger-wash": "rgba(255, 165, 152, 0.14)",
      "--warning": "#FFBE73", "--warning-wash": "rgba(255, 190, 115, 0.12)",
      "--on-gold": "#3A0A19", "--topbar-bg": "rgba(74, 15, 34, 0.94)",
      "--head": "#4A0F22", "--head-muted": "#DFB9B5",
      "--nav-bg": "#380917", "--nav-line": "#5D1B31", "--nav-ink": "#DFB9B5", "--nav-on": "#FFCF6B",
      "--fd": "'BB Secular', sans-serif",
    },
  },
  blocks: {
    label: "פסי צבע", look: "blocks",
    swatch: "linear-gradient(135deg, #2A3FE5 50%, #FF5C39 50%)",
    vars: {
      "--bg": "#FFFFFF", "--bg-elevated": "#FFFFFF", "--bg-card": "#F1F3FB", "--bg-hover": "#E1E5F6",
      "--border": "#D9DDEF", "--border-light": "#B7BEE0",
      "--gold": "#2A3FE5", "--gold-bright": "#2235CC", "--gold-dim": "#8E99EE",
      "--gold-wash": "rgba(42, 63, 229, 0.08)", "--cream": "#10163A",
      "--muted": "#555B80", "--muted-dim": "#5F658A",
      "--success": "#1B7A4E", "--success-wash": "rgba(27, 122, 78, 0.1)",
      "--danger": "#B8280E", "--danger-wash": "rgba(184, 40, 14, 0.08)",
      "--warning": "#9A5200", "--warning-wash": "rgba(154, 82, 0, 0.09)",
      "--on-gold": "#FFFFFF", "--topbar-bg": "rgba(255, 255, 255, 0.95)",
      "--accent-2": "#10163A", "--on-accent-2": "#FFFFFF", "--done": "#5A618A", "--done-wash": "rgba(90, 97, 138, 0.14)",
      "--head": "#2A3FE5", "--head-ink": "#FFFFFF", "--head-muted": "#D9DEFF", "--status-bg": "#10163A",
      "--nav-bg": "#10163A", "--nav-line": "#10163A", "--nav-ink": "#B9BFE2", "--nav-on": "#FFFFFF", "--nav-add": "#FF5C39", "--nav-add-ink": "#250800",
      "--fd": "'Barlow Condensed', 'BB Rubik', sans-serif", "--fb": "'BB Rubik Text', 'Assistant', sans-serif",
      "--series-1": "#2a78d6", "--series-2": "#eb6834", "--series-3": "#1baf7a", "--series-4": "#eda100", "--series-5": "#e87ba4", "--series-6": "#008300", "--series-7": "#6250d6",
      "--exp-1": "#C8443A", "--exp-2": "#8F2C25", "--exp-3": "#E58A80", "--exp-4": "#6B211C", "--exp-5": "#F0B4AC", "--exp-6": "#B8644F",
    },
  },
  notebook: {
    label: "מחברת תורים", look: "notebook",
    swatch: "linear-gradient(135deg, #1F5B4A 50%, #FFE45C 50%)",
    vars: {
      "--bg": "#FCFCF7", "--bg-elevated": "#FFFFFF", "--bg-card": "#F3F5EC", "--bg-hover": "#E8ECDD",
      "--border": "#CBD8E6", "--border-light": "#A9BDD6",
      "--gold": "#C4362B", "--gold-bright": "#AE2A20", "--gold-dim": "#D08A84",
      "--gold-wash": "rgba(196, 54, 43, 0.08)", "--cream": "#1C2F6B",
      "--muted": "#4F5F94", "--muted-dim": "#5A699B",
      "--success": "#1B7A4E", "--success-wash": "rgba(27, 122, 78, 0.1)",
      "--danger": "#AE2A20", "--danger-wash": "rgba(174, 42, 32, 0.08)",
      "--warning": "#945500", "--warning-wash": "rgba(255, 228, 92, 0.35)",
      "--on-gold": "#FFFFFF", "--topbar-bg": "rgba(252, 252, 247, 0.95)",
      "--accent-2": "#1C2F6B", "--on-accent-2": "#FFFFFF", "--done": "#4F5F94", "--done-wash": "rgba(79, 95, 148, 0.14)",
      "--head": "#1F5B4A", "--head-ink": "#F7F3E3", "--head-muted": "#C9DCD0",
      "--nav-bg": "#1F5B4A", "--nav-line": "#1F5B4A", "--nav-ink": "#C9DCD0", "--nav-on": "#FFFFFF", "--nav-add": "#F7F3E3", "--nav-add-ink": "#1F5B4A",
      "--fd": "'BB Levin', cursive",
      "--series-1": "#2a78d6", "--series-2": "#eb6834", "--series-3": "#1baf7a", "--series-4": "#eda100", "--series-5": "#e87ba4", "--series-6": "#008300", "--series-7": "#6250d6",
      "--exp-1": "#C8443A", "--exp-2": "#8F2C25", "--exp-3": "#E58A80", "--exp-4": "#6B211C", "--exp-5": "#F0B4AC", "--exp-6": "#B8644F",
    },
  },
};

/* ============================================================================
   MAIN APP
   ============================================================================ */
/* ============================================================================
   ERROR BOUNDARY — friendly styled fallback instead of a blank white screen
   ============================================================================ */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 32, textAlign: "center", background: "#0B0A0D", color: "#F3EDE1", fontFamily: "Heebo, sans-serif", direction: "rtl" }}>
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(196,105,90,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <AlertTriangle size={28} color="#C4695A" />
          </div>
          <h2 style={{ fontFamily: "'Frank Ruhl Libre', serif", fontSize: 22, margin: 0 }}>אופס, משהו השתבש</h2>
          <p style={{ color: "#A69C8D", fontSize: 14, maxWidth: 280, lineHeight: 1.7, margin: 0 }}>
            קרתה תקלה לא צפויה. רעננו את הדף כדי לחזור לאפליקציה — הנתונים שלכם לא נפגעו.
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            style={{ marginTop: 8, background: "linear-gradient(135deg, #E3C480, #C6A15B)", color: "var(--on-gold)", border: "none", borderRadius: 12, padding: "13px 28px", fontWeight: 700, fontSize: 15, cursor: "pointer", fontFamily: "Heebo" }}
          >
            נסו שוב
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

/* ---------- Trusted phone ----------
   After one successful admin login on a phone, the app opens straight into the admin side.
   Ends on "התנתקות", after 30 days without use, or when the code changes. Computers always ask. */
const TRUST_KEY = "bb_admin_trusted_phone";
const TRUST_MS = 30 * 24 * 60 * 60 * 1000;

function isPhone() {
  try { return window.matchMedia("(pointer: coarse)").matches; } catch (e) { return false; }
}
function isTrustedPhone() {
  try {
    const t = JSON.parse(window.localStorage.getItem(TRUST_KEY) || "null");
    return !!t && isPhone() && t.code === ADMIN_PIN_HASH.slice(0, 12) && Date.now() - t.lastUsed < TRUST_MS;
  } catch (e) { return false; }
}
function trustPhone() {
  if (!isPhone()) return;
  try { window.localStorage.setItem(TRUST_KEY, JSON.stringify({ code: ADMIN_PIN_HASH.slice(0, 12), lastUsed: Date.now() })); } catch (e) {}
}
function untrustPhone() {
  try { window.localStorage.removeItem(TRUST_KEY); } catch (e) {}
}

// last theme seen on this device, so the app opens in it instead of flashing the default one
const THEME_CACHE_KEY = "bb_theme";
function cachedTheme() {
  try { const t = window.localStorage.getItem(THEME_CACHE_KEY); return THEMES[t] ? t : "gold"; } catch (e) { return "gold"; }
}

export default function BarberApp() {
  const ADMIN_EMAIL_DEFAULT = ""; // set in Settings (stored in the database), never hard-coded in the public code
  const [trustedStart] = useState(isTrustedPhone); // this phone already logged in as admin
  const [view, setView] = useState(trustedStart ? "admin" : "landing"); // landing | client | admin
  const [adminUnlocked, setAdminUnlocked] = useState(trustedStart);
  const [googleSignInOpen, setGoogleSignInOpen] = useState(false);
  /* ---- persisted state, privacy-tiered ----
     public (everyone): services, settings, and a SANITIZED slots view of
     appointments — date/time/status only, never names or phones.
     admin-only (loaded only after PIN unlock): clients, full appointments,
     logs, expenses, journal, notifications. */
  const APPT_PUBLIC_FIELDS = "id, date:data->>date, time:data->>time, status:data->>status, duration:data->>duration, serviceName:data->>serviceName, price:data->>price";
  const [adminEmail, setAdminEmail] = useSetting("admin_email", ADMIN_EMAIL_DEFAULT);
  const [themeId, setThemeId] = useSetting("theme", cachedTheme());
  const [businessName, setBusinessName] = useSetting("business_name", "בארבר שופ | TEL AVIV");
  const [logo, setLogo] = useSetting("logo", null);
  const [services, setServices] = usePersistentList("services", INITIAL_SERVICES);
  const [clients, setClients] = usePersistentList("clients", [], { enabled: adminUnlocked });
  const [appointments, setAppointments] = usePersistentList("appointments", [], adminUnlocked ? {} : {
    publicFields: "id,date,time,status,duration,serviceName,price",
    source: "appointment_slots",           // secure view: no names / phones
    fallbackFields: APPT_PUBLIC_FIELDS,    // until security-step1.sql is run
  });
  const [weeklyHours, setWeeklyHours] = useSetting("weekly_hours", INITIAL_HOURS);
  const [activityLog, setActivityLog] = usePersistentList("activity_log", [], { enabled: adminUnlocked });
  const [notificationLog, setNotificationLog] = usePersistentList("notification_log", [], { enabled: adminUnlocked });
  const [expenses, setExpenses] = usePersistentList("expenses", [], { enabled: adminUnlocked });
  const [journalEntries, setJournalEntries] = usePersistentList("journal_entries", [], { enabled: adminUnlocked });
  const [adminNotifications, setAdminNotifications] = usePersistentList("admin_notifications", [], { enabled: adminUnlocked });
  const [toasts, setToasts] = useState([]);
  const undoStash = useRef({});

  /* ---------- toast helpers ---------- */
  const pushToast = useCallback((message, opts = {}) => {
    const id = uid();
    setToasts((t) => [...t, { id, message, ...opts }]);
    return id;
  }, []);
  const dismissToast = useCallback((id) => setToasts((t) => t.filter((x) => x.id !== id)), []);
  const undoToast = useCallback((id) => {
    const fn = undoStash.current[id];
    if (fn) fn();
    delete undoStash.current[id];
    dismissToast(id);
  }, [dismissToast]);

  /* ---------- activity log ---------- */
  const adminRef = useRef(trustedStart);
  const logActivity = useCallback((action, opts = {}) => {
    const entry = { id: uid(), ts: Date.now(), action };
    setActivityLog((log) => [entry, ...log].slice(0, 50));
    if (adminRef.current || opts.forceRemote) remoteInsertRow("activity_log", entry);
  }, []);

  /* pushes an event into the admin's Facebook-style notification feed */
  const notifyAdmin = useCallback((type, payload = {}, opts = {}) => {
    const notif = { id: uid(), ts: Date.now(), type, read: false, handled: false, ...payload };
    setAdminNotifications((ns) => [notif, ...ns].slice(0, 100));
    if (adminRef.current || opts.forceRemote) remoteInsertRow("admin_notifications", notif); // reaches the admin's device via realtime
  }, []);

  function requestAdminAccess() {
    setGoogleSignInOpen(true);
  }

  const [serverLoginOpen, setServerLoginOpen] = useState(false);

  function finishAdminUnlock() {
    adminRef.current = true;
    trustPhone();
    setAdminUnlocked(true);
    setGoogleSignInOpen(false);
    setServerLoginOpen(false);
    setView("admin");
    logActivity("מנהל נכנס");
  }

  // after the PIN / Face ID: make sure there is a real server session
  // (stays saved on this phone, so the password is needed only once)
  // returns "ok" | "login" | "unknown" (no connection, so nothing could be checked)
  async function checkServerSession() {
    if (!(isSupabaseConfigured && supabase)) return "ok";
    try {
      const { data } = await supabase.auth.getSession();
      if (data?.session) return "ok";
      // security SQL not installed yet -> keep the old PIN-only entry working
      const { error } = await supabase.rpc("is_admin");
      if (!error) return "login";
      if (error.code === "PGRST202" || error.code === "42883" || /could not find the function|does not exist/i.test(error.message || "")) return "ok";
      return error.code ? "login" : "unknown";
    } catch (e) { return "unknown"; }
  }

  async function handleGoogleSuccess() {
    if ((await checkServerSession()) === "ok") { finishAdminUnlock(); return; }
    setGoogleSignInOpen(false);
    setServerLoginOpen(true);
  }

  // trusted phone: already inside, so only step out if the server really needs a login
  useEffect(() => {
    if (!trustedStart) return;
    trustPhone();
    checkServerSession().then((res) => {
      if (res !== "login" || !adminRef.current) return;
      closeAdmin();
      setServerLoginOpen(true);
    });
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible" || !adminRef.current || !isPhone()) return;
      if (isTrustedPhone()) trustPhone();
      else lockAdmin();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  function closeAdmin() {
    adminRef.current = false;
    setAdminUnlocked(false);
    setView("landing");
  }

  function lockAdmin() {
    untrustPhone();
    closeAdmin();
  }

  const themeVars = THEMES[themeId]?.vars || THEMES.gold.vars;
  // the strip behind the phone's clock and the overscroll area follow the theme
  useEffect(() => {
    document.body.style.background = themeVars["--bg"];
    try { window.localStorage.setItem(THEME_CACHE_KEY, themeId); } catch (e) {}
  }, [themeId]);

  return (
    <ErrorBoundary>
    <div className={`bb-root ${THEMES[themeId]?.look ? `look-${THEMES[themeId].look}` : ""}`} style={themeVars}>
      <style>{CSS}</style>

      {view === "landing" && (
        <LandingScreen
          businessName={businessName}
          logo={logo}
          onChooseClient={() => setView("client")}
          onChooseAdmin={requestAdminAccess}
        />
      )}

      {view === "client" && (
        <ClientView
          businessName={businessName}
          logo={logo}
          services={services}
          appointments={appointments}
          weeklyHours={weeklyHours}
          setAppointments={setAppointments}
          setClients={setClients}
          clients={clients}
          pushToast={pushToast}
          logActivity={logActivity}
          setNotificationLog={setNotificationLog}
          onBackToLanding={() => setView("landing")}
          notifyAdmin={notifyAdmin}
        />
      )}

      {view === "admin" && adminUnlocked && (
        <AdminView
          businessName={businessName}
          setBusinessName={setBusinessName}
          services={services}
          setServices={setServices}
          clients={clients}
          setClients={setClients}
          appointments={appointments}
          setAppointments={setAppointments}
          weeklyHours={weeklyHours}
          setWeeklyHours={setWeeklyHours}
          activityLog={activityLog}
          notificationLog={notificationLog}
          expenses={expenses}
          setExpenses={setExpenses}
          journalEntries={journalEntries}
          setJournalEntries={setJournalEntries}
          adminNotifications={adminNotifications}
          setAdminNotifications={setAdminNotifications}
          pushToast={pushToast}
          undoStash={undoStash}
          logActivity={logActivity}
          adminEmail={adminEmail}
          setAdminEmail={setAdminEmail}
          themeId={themeId}
          setThemeId={setThemeId}
          logo={logo}
          setLogo={setLogo}
          onLock={lockAdmin}
        />
      )}

      {googleSignInOpen && (
        <PinGate onSuccess={handleGoogleSuccess} onClose={() => setGoogleSignInOpen(false)} />
      )}
      {serverLoginOpen && (
        <AdminServerLogin defaultEmail={adminEmail} onSuccess={finishAdminUnlock} onClose={() => setServerLoginOpen(false)} />
      )}

      <ToastContainer toasts={toasts} onUndo={undoToast} onDismiss={dismissToast} />
    </div>
    </ErrorBoundary>
  );
}

/* ============================================================================
   OPENING SCREEN — the app's front door: client or admin
   ============================================================================ */
function LandingScreen({ businessName, logo, onChooseClient, onChooseAdmin }) {
  return (
    <div className="bb-app" style={{ justifyContent: "center", padding: "0 28px" }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", gap: 6 }}>
        {logo ? (
          <img src={logo} alt="לוגו העסק" style={{ width: 84, height: 84, borderRadius: "50%", objectFit: "cover", border: "2px solid var(--gold-dim)", marginBottom: 18 }} />
        ) : (
          <div style={{ width: 64, height: 64, borderRadius: "50%", background: "var(--gold-wash)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: 18 }}>
            <Scissors size={28} color="var(--gold-bright)" />
          </div>
        )}
        <h1 className="bb-serif" style={{ fontSize: 42, fontWeight: 700, color: "var(--gold-bright)", margin: 0 }}>{businessName}</h1>
        <p style={{ color: "var(--muted)", fontSize: 13.5, marginBottom: 40 }}>ברוכים הבאים</p>

        <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%", maxWidth: 300 }}>
          <button className="bb-btn bb-btn-primary" style={{ padding: "16px 20px", fontSize: 16 }} onClick={onChooseClient}>
            <User size={18} /> כניסה כלקוח
          </button>
          <button className="bb-btn bb-btn-ghost" style={{ padding: "16px 20px", fontSize: 16 }} onClick={onChooseAdmin}>
            <ShieldCheck size={18} /> כניסה כמנהל
          </button>
        </div>
      </div>
    </div>
  );
}

/* ============================================================================
   ADMIN ACCESS — PIN gate.
   The PIN itself is NOT stored anywhere in the code or database; only its
   SHA-256 fingerprint is kept, and the entered value is hashed and compared.
   ============================================================================ */
const ADMIN_PIN_HASH = "e68adee72e4d3c421f15cc33523be1c38208e4489b91d5e426503d99c5a7d790";

async function sha256Hex(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

/* ---------- Face ID / fingerprint unlock (WebAuthn passkey on this device) ----------
   Uses the phone's own biometric check (Face ID on iPhone, fingerprint/face on Android).
   Nothing biometric ever leaves the phone; we only keep the passkey's id on this device.
   The 4-digit code always keeps working as the fallback. */
const BIO_KEY = "bb_admin_passkey_id";

function b64urlFromBuf(buf) {
  return btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function bufFromB64url(str) {
  const b64 = str.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((str.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}
function getSavedPasskey() {
  try { return window.localStorage.getItem(BIO_KEY); } catch (e) { return null; }
}
async function biometricSupported() {
  try {
    return !!(window.PublicKeyCredential && window.isSecureContext &&
      (await window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()));
  } catch (e) { return false; }
}
async function registerBiometric() {
  const cred = await navigator.credentials.create({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "Barber Admin", id: window.location.hostname },
      user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "admin", displayName: "מנהל המספרה" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
      timeout: 60000,
    },
  });
  if (!cred) throw new Error("no credential");
  try { window.localStorage.setItem(BIO_KEY, b64urlFromBuf(cred.rawId)); } catch (e) {}
  return true;
}
async function verifyBiometric() {
  const id = getSavedPasskey();
  if (!id) return false;
  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      allowCredentials: [{ type: "public-key", id: bufFromB64url(id) }],
      userVerification: "required",
      timeout: 60000,
    },
  });
  // the authenticator sets the "user verified" flag only after Face ID / fingerprint passed
  const flags = new Uint8Array(assertion.response.authenticatorData)[32];
  return !!(flags & 0x04);
}

/* One-time server login (Supabase Auth). The database only opens its
   private tables to this signed-in admin — the PIN/Face ID alone can't. */
function AdminServerLogin({ defaultEmail, onSuccess, onClose }) {
  const [email, setEmail] = useState(defaultEmail || "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e) {
    e && e.preventDefault();
    if (!email.trim() || !password) { setErr("נא למלא מייל וסיסמה"); return; }
    setBusy(true); setErr("");
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setErr(/invalid/i.test(error.message) ? "מייל או סיסמה שגויים" : error.message);
        setBusy(false);
        return;
      }
      const chk = await supabase.rpc("is_admin");
      if (!chk.error && chk.data === false) {
        await supabase.auth.signOut();
        setErr("המשתמש הזה לא מוגדר כמנהל");
        setBusy(false);
        return;
      }
      vibrate(15);
      onSuccess();
    } catch (e2) {
      setErr("אין חיבור לשרת");
      setBusy(false);
    }
  }

  return (
    <div className="bb-modal-backdrop" style={{ alignItems: "center" }} onClick={onClose}>
      <form className="bb-modal" style={{ borderRadius: 20, maxWidth: 360 }} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", background: "var(--gold-wash)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Lock size={22} color="var(--gold-bright)" />
          </div>
        </div>
        <h3 className="bb-serif" style={{ fontSize: 27, marginBottom: 4, textAlign: "center" }}>חיבור מאובטח לשרת</h3>
        <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 18, textAlign: "center", lineHeight: 1.6 }}>
          פעם אחת בכל טלפון. אחרי זה מספיק הקוד או זיהוי הפנים.
        </p>
        <div className="bb-field">
          <label>מייל</label>
          <input type="email" dir="ltr" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="bb-field">
          <label>סיסמה</label>
          <input type="password" dir="ltr" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
        </div>
        {err && <div style={{ color: "var(--danger)", fontSize: 13, marginBottom: 12, textAlign: "center" }}>{err}</div>}
        <button type="submit" className="bb-btn bb-btn-primary" style={{ width: "100%", marginBottom: 8 }} disabled={busy}>
          {busy ? "מתחבר..." : "כניסה"}
        </button>
        <button type="button" className="bb-btn bb-btn-ghost" style={{ width: "100%" }} onClick={onClose}>ביטול</button>
      </form>
    </div>
  );
}

function PinGate({ onSuccess, onClose }) {
  const [entered, setEntered] = useState("");
  const [shake, setShake] = useState(false);
  const [checking, setChecking] = useState(false);
  const [bioAvailable, setBioAvailable] = useState(false);
  const [bioSaved, setBioSaved] = useState(false);
  const [offerBio, setOfferBio] = useState(false); // after a correct code: "use Face ID next time?"
  const [bioError, setBioError] = useState("");

  useEffect(() => {
    let alive = true;
    biometricSupported().then((ok) => { if (alive) { setBioAvailable(ok); setBioSaved(ok && !!getSavedPasskey()); } });
    return () => { alive = false; };
  }, []);

  // the saved Face ID may be gone (other browser, cleared, new phone):
  // forget it, so after the code the app offers to set it up again
  function forgetBiometric(msg) {
    try { window.localStorage.removeItem(BIO_KEY); } catch (e) {}
    setBioSaved(false);
    setBioError(msg);
  }

  async function tryBiometric() {
    setBioError("");
    try {
      if (await verifyBiometric()) { vibrate(15); onSuccess(); return; }
      forgetBiometric("הזיהוי לא הצליח. הכניסו את הקוד, ונפעיל זיהוי פנים מחדש");
    } catch (e) {
      forgetBiometric("זיהוי הפנים לא נמצא בטלפון הזה. הכניסו את הקוד, ונפעיל אותו מחדש");
    }
  }

  async function enableBiometric() {
    setBioError("");
    try {
      await registerBiometric();
      vibrate(15);
      onSuccess();
    } catch (e) {
      setBioError("לא הצלחנו להפעיל זיהוי — נכנסים עם הקוד");
      setTimeout(onSuccess, 1200);
    }
  }

  async function tryVerify(pin) {
    setChecking(true);
    let hex = "";
    try { hex = await sha256Hex(pin); } catch (e) { /* non-secure context */ }
    setChecking(false);
    if (hex === ADMIN_PIN_HASH) {
      vibrate(15);
      // a phone stays logged in, so Face ID is offered there only when asked to set it up again
      if (bioAvailable && !bioSaved && (!isPhone() || bioError)) { setOfferBio(true); return; }
      onSuccess();
    } else {
      vibrate([30, 40, 30]);
      setShake(true);
      setTimeout(() => { setShake(false); setEntered(""); }, 450);
    }
  }

  function press(d) {
    if (checking || entered.length >= 4) return;
    const next = entered + d;
    setEntered(next);
    if (next.length === 4) tryVerify(next);
  }

  return (
    <div className="bb-modal-backdrop" style={{ alignItems: "center" }} onClick={onClose}>
      <div
        className="bb-modal"
        style={{ borderRadius: 20, maxWidth: 340, textAlign: "center", animation: shake ? "bb-shake .45s" : undefined }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: "flex", justifyContent: "center", marginBottom: 6 }}>
          <div style={{ width: 52, height: 52, borderRadius: "50%", background: "var(--gold-wash)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ShieldCheck size={24} color="var(--gold-bright)" />
          </div>
        </div>
        {offerBio ? (
          <>
            <h3 className="bb-serif" style={{ fontSize: 27, marginBottom: 6 }}>להיכנס בפעם הבאה עם זיהוי פנים?</h3>
            <p style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 18, lineHeight: 1.6 }}>
              Face ID באייפון, או טביעת אצבע / זיהוי פנים באנדרואיד.<br />הקוד ימשיך לעבוד תמיד.
            </p>
            <button className="bb-btn bb-btn-primary" style={{ width: "100%", marginBottom: 8 }} onClick={enableBiometric}>
              <ScanFace size={18} /> כן, הפעל זיהוי
            </button>
            <button className="bb-btn bb-btn-ghost" style={{ width: "100%" }} onClick={onSuccess}>לא עכשיו</button>
            {bioError && <div style={{ fontSize: 12, color: "var(--danger)", marginTop: 10 }}>{bioError}</div>}
          </>
        ) : (
        <>
        <h3 className="bb-serif" style={{ fontSize: 27, marginBottom: 4 }}>כניסת מנהל</h3>
        <p style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: bioSaved ? 12 : 20 }}>הזינו את קוד הגישה</p>

        {bioSaved && (
          <>
            <button className="bb-btn bb-btn-primary" style={{ width: "100%", marginBottom: 6 }} onClick={tryBiometric}>
              <ScanFace size={18} /> כניסה עם זיהוי פנים
            </button>
            <button className="bb-btn bb-btn-ghost bb-btn-sm" style={{ width: "100%", marginBottom: 12, fontSize: 12.5 }}
              onClick={() => forgetBiometric("הכניסו את הקוד, ונפעיל זיהוי פנים מחדש בטלפון הזה")}>
              זיהוי הפנים לא עובד? הפעלה מחדש
            </button>
          </>
        )}
        {bioError && <div style={{ fontSize: 12, color: "var(--danger)", marginTop: -8, marginBottom: 12 }}>{bioError}</div>}

        <div style={{ display: "flex", justifyContent: "center", gap: 12, marginBottom: 24 }}>
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              style={{
                width: 14, height: 14, borderRadius: "50%",
                border: "1.5px solid var(--gold-dim)",
                background: i < entered.length ? "var(--gold)" : "transparent",
                transition: "background .12s",
              }}
            />
          ))}
        </div>

        <div dir="ltr" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10, marginBottom: 8 }}>
          {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
            <button key={d} className="bb-btn bb-btn-ghost" style={{ fontSize: 18, padding: "14px 0" }} onClick={() => press(d)}>
              {d}
            </button>
          ))}
          <button className="bb-btn bb-btn-ghost" style={{ fontSize: 13, padding: "14px 0", opacity: 0.6 }} onClick={onClose}>ביטול</button>
          <button className="bb-btn bb-btn-ghost" style={{ fontSize: 18, padding: "14px 0" }} onClick={() => press("0")}>0</button>
          <button className="bb-btn bb-btn-ghost" style={{ fontSize: 13, padding: "14px 0" }} onClick={() => setEntered((e) => e.slice(0, -1))}>מחק</button>
        </div>
        </>
        )}
      </div>
      <style>{`@keyframes bb-shake { 0%,100% { transform: translateX(0); } 20%,60% { transform: translateX(-8px); } 40%,80% { transform: translateX(8px); } }`}</style>
    </div>
  );
}

/* ============================================================================
   CLIENT BOOKING FLOW
   ============================================================================ */
function ClientView({ businessName, logo, services, appointments, weeklyHours, setAppointments, clients, setClients, pushToast, logActivity, setNotificationLog, onBackToLanding, notifyAdmin }) {
  const [myBookingIds, setMyBookingIds] = useState([]); // appointments booked in this session — powers "התור שלי"
  const [cancelTokens, setCancelTokens] = useState({});
  const [bookedDebt, setBookedDebt] = useState(null); // { amount, count } returned by the server after booking // id -> secret token, lets this client (only) cancel their own booking
  const [myApptsOpen, setMyApptsOpen] = useState(false);
  const [step, setStep] = useState(2); // service step skipped: 2 datetime, 3 details, 4 confirm, 5 success
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [lastSubmitAt, setLastSubmitAt] = useState(0);
  const [bookedAppt, setBookedAppt] = useState(null);

  // only days the shop is open (closed days are hidden, not greyed out)
  const days = useMemo(
    () => nextNDays(28).filter((d) => !weeklyHours?.[d.getDay()]?.closed).slice(0, 10),
    [weeklyHours]
  );

  // the only service clients book is "תספורת גבר" — picked automatically
  const defaultService = useMemo(
    () => services.find((s) => (s.name || "").trim() === "תספורת גבר") || services[0] || null,
    [services]
  );
  useEffect(() => {
    if (!selectedService && defaultService) setSelectedService(defaultService);
  }, [defaultService, selectedService]);

  // simulate a brief network fetch when entering the date/time step (skeleton demo)
  useEffect(() => {
    if (step === 2) {
      setLoadingSlots(true);
      const t = setTimeout(() => setLoadingSlots(false), 500);
      return () => clearTimeout(t);
    }
  }, [step, selectedDate]);

  const dayHours = selectedDate ? weeklyHours[selectedDate.getDay()] : null;
  const slotsForDay = useMemo(() => {
    if (!dayHours || dayHours.closed) return [];
    return genSlots(dayHours.open, dayHours.close);
  }, [dayHours]);

  const bookedTimesForDay = useMemo(() => {
    if (!selectedDate) return new Set();
    const key = fmtDateKey(selectedDate);
    const dayAppts = appointments.filter((a) => a.date === key && a.status !== "cancelled");
    const taken = new Set(dayAppts.map((a) => a.time));
    slotsForDay.forEach((slot) => {
      const sMin = timeToMinutes(slot);
      const eMin = sMin + SLOT_MINUTES;
      if (dayAppts.some((a) => {
        const aStart = timeToMinutes(a.time);
        const aEnd = aStart + (a.duration || DEFAULT_APPT_DURATION);
        return aStart < eMin && aEnd > sMin;
      })) taken.add(slot);
    });
    return taken;
  }, [appointments, selectedDate, slotsForDay]);

  const now = new Date();
  const isToday = selectedDate && fmtDateKey(selectedDate) === fmtDateKey(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const firstAvailable = useMemo(() => {
    for (const s of slotsForDay) {
      const [h, m] = s.split(":").map(Number);
      const mins = h * 60 + m;
      if (isToday && mins <= nowMinutes) continue;
      if (bookedTimesForDay.has(s)) continue;
      return s;
    }
    return null;
  }, [slotsForDay, bookedTimesForDay, isToday, nowMinutes]);

  function goStep(n) {
    setConflict(null);
    setStep(n);
  }

  // earliest free 20-min slot across the upcoming working days
  const nearestFree = useMemo(() => {
    const nowD = new Date();
    const nowKey = fmtDateKey(nowD);
    const nowMin = nowD.getHours() * 60 + nowD.getMinutes();
    for (const d of days) {
      const h = weeklyHours?.[d.getDay()];
      if (!h || h.closed) continue;
      const key = fmtDateKey(d);
      const dayAppts = appointments.filter((a) => a.date === key && a.status !== "cancelled");
      for (const slot of genSlots(h.open, h.close)) {
        const sMin = timeToMinutes(slot);
        if (key === nowKey && sMin <= nowMin) continue;
        const taken = dayAppts.some((a) => {
          const aStart = timeToMinutes(a.time);
          return aStart < sMin + SLOT_MINUTES && aStart + (a.duration || DEFAULT_APPT_DURATION) > sMin;
        });
        if (!taken) return { date: d, time: slot };
      }
    }
    return null;
  }, [days, weeklyHours, appointments]);

  function handleConfirmSubmit() {
    // honeypot check — silently drop bot submissions
    if (honeypot) return;

    // simple throttle — idempotency guard against rapid double taps
    const nowTs = Date.now();
    if (nowTs - lastSubmitAt < 1200) return;
    setLastSubmitAt(nowTs);

    const v = validateClient({ name, phone }, { requirePhone: false });
    setErrors(v);
    if (Object.keys(v).length) return;

    setSubmitting(true);
    setConflict(null);

    // server round-trip
    setTimeout(async () => {
      const dateKey = fmtDateKey(selectedDate);
      // race-condition guard: re-check slot wasn't just taken by someone else
      const selMin = timeToMinutes(selectedTime);
      const clash = appointments.some((a) => {
        if (a.date !== dateKey || a.status === "cancelled") return false;
        const aStart = timeToMinutes(a.time);
        const aEnd = aStart + (a.duration || DEFAULT_APPT_DURATION);
        return aStart < selMin + SLOT_MINUTES && aEnd > selMin;
      });
      if (clash) {
        setSubmitting(false);
        setConflict("התור הזה נתפס הרגע על ידי לקוח אחר. בחרו שעה פנויה אחרת.");
        return;
      }

      // secure path: one closed server function validates, checks overlaps,
      // creates the client + appointment and notifies the admin
      const rpc = await remoteRpc("request_booking", {
        p_name: name, p_phone: phone || "", p_date: dateKey, p_time: selectedTime, p_service_id: selectedService.id,
      });
      if (!rpc.missing) {
        if (!rpc.ok) {
          setSubmitting(false);
          setConflict(rpc.reason === "taken" ? "התור הזה נתפס הרגע על ידי לקוח אחר. בחרו שעה פנויה אחרת." : rpc.reason);
          return;
        }
        const appt = rpc.appointment;
        setAppointments((a) => [...a, appt]);
        setMyBookingIds((ids) => [...ids, appt.id]);
        setCancelTokens((t) => ({ ...t, [appt.id]: appt.cancelToken }));
        setBookedDebt(rpc.debt && Number(rpc.debt.amount) > 0 ? { amount: Number(rpc.debt.amount), count: Number(rpc.debt.count) || 0 } : null);
        vibrate([16, 40, 24]);
        setBookedAppt(appt);
        setSubmitting(false);
        setStep(5);
        return;
      }

      // legacy path (until security-step1.sql is run)
      // match a returning client by phone: local list first (admin/prototype),
      // otherwise a targeted server lookup — never by downloading everyone's data
      let client = phone ? clients.find((c) => c.phone === phone) : null;
      if (!client && phone) client = await remoteFindClientByPhone(phone);
      if (!client) {
        client = { id: uid(), name, phone: phone || "", note: "", defaultDuration: DEFAULT_APPT_DURATION };
        setClients((cs) => [client, ...cs]);
        remoteInsertRow("clients", client);
      }

      const appt = {
        id: uid(),
        clientId: client.id,
        clientName: name,
        phone: phone || "",
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        date: dateKey,
        time: selectedTime,
        duration: client.defaultDuration || DEFAULT_APPT_DURATION,
        price: selectedService.price,
        status: "pending", // every client request awaits the barber's one-tap approval
        createdAt: Date.now(),
      };
      setAppointments((a) => [...a, appt]);
      remoteInsertRow("appointments", appt);
      logActivity(`התקבלה בקשת תור: ${name} · ${selectedService.name} · ${dateKey} ${selectedTime}`, { forceRemote: true });
      notifyAdmin && notifyAdmin("new_booking", {
        apptId: appt.id,
        clientName: name,
        serviceName: selectedService.name,
        date: dateKey,
        time: selectedTime,
        phone: phone || "",
      }, { forceRemote: true });
      setMyBookingIds((ids) => [...ids, appt.id]);
      vibrate([16, 40, 24]); // subtle success pattern on mobile
      setBookedAppt(appt);
      setSubmitting(false);
      setStep(5);
    }, 650);
  }

  function resetFlow() {
    setBookedDebt(null);
    setStep(2);
    setSelectedService(defaultService);
    setSelectedDate(null);
    setSelectedTime(null);
    setName("");
    setPhone("");
    setErrors({});
    setBookedAppt(null);
  }

  const myAppts = appointments.filter((a) => myBookingIds.includes(a.id));
  const myActiveCount = myAppts.filter((a) => a.status !== "cancelled").length;

  return (
    <div className="bb-app">
      <div className="bb-topbar">
        {step === 2 && (
          <button className="bb-icon-btn" onClick={onBackToLanding} title="חזרה למסך הפתיחה">
            <ChevronRight size={20} className="bb-rtl-flip" />
          </button>
        )}
        <div
          className="bb-serif"
          style={{ fontSize: 17, fontWeight: 700, color: "var(--gold-bright)", flex: 1, textAlign: step === 2 ? "center" : "start", display: "flex", alignItems: "center", justifyContent: step === 2 ? "center" : "flex-start", gap: 8 }}
        >
          {logo && <img src={logo} alt="" style={{ width: 26, height: 26, borderRadius: "50%", objectFit: "cover" }} />}
          {businessName}
        </div>
        {step > 2 && step < 5 && (
          <button className="bb-icon-btn" onClick={() => goStep(step - 1)}>
            <ChevronRight size={20} className="bb-rtl-flip" />
          </button>
        )}
        {step === 2 && (
          <button className="bb-icon-btn" onClick={() => setMyApptsOpen(true)} title="התור שלי" style={{ position: "relative" }}>
            <CalendarClock size={19} />
            {myActiveCount > 0 && (
              <span style={{ position: "absolute", top: 0, left: 0, background: "var(--gold)", color: "var(--on-gold)", fontSize: 12, fontWeight: 700, borderRadius: 10, minWidth: 15, height: 15, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 3px" }}>
                {myActiveCount}
              </span>
            )}
          </button>
        )}
      </div>

      <div className="bb-scroll" style={{ padding: "18px 20px" }}>
        {/* progress dots */}
        {step < 5 && (
          <div style={{ display: "flex", gap: 6, marginBottom: 22 }}>
            {[2, 3, 4].map((n) => (
              <div key={n} style={{ height: 3, flex: 1, borderRadius: 2, background: n <= step ? "var(--gold)" : "var(--border)" }} />
            ))}
          </div>
        )}

        {step === 1 && (
          <>
            <h2 className="bb-serif" style={{ fontSize: 35, marginBottom: 4 }}>בחרו שירות</h2>
            <p style={{ color: "var(--muted)", fontSize: 13.5, marginBottom: 18 }}>כל השירותים שלנו, במחיר קבוע וזמן מדויק</p>
            {services.length === 0 ? (
              <EmptyState icon={Scissors} title="אין שירותים זמינים" subtitle="נראה שעדיין לא הוגדרו שירותים להזמנה. נסו שוב מאוחר יותר." />
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {services.map((s) => (
                  <div
                    key={s.id}
                    className={`bb-service-card ${selectedService?.id === s.id ? "selected" : ""}`}
                    onClick={() => setSelectedService(s)}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 15.5 }}>{s.name}</div>
                      <div style={{ color: "var(--muted)", fontSize: 12.5, marginTop: 3, display: "flex", alignItems: "center", gap: 4 }}>
                        <Clock size={12} /> {s.duration} דק׳
                      </div>
                    </div>
                    <div className="bb-serif" style={{ color: "var(--gold-bright)", fontSize: 27, fontWeight: 700 }}>
                      ₪{s.price}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="bb-serif" style={{ fontSize: 35, marginBottom: 4 }}>בחרו תאריך ושעה</h2>
            <p style={{ color: "var(--muted)", fontSize: 13.5, marginBottom: 14 }}>{selectedService?.name}</p>

            {nearestFree && (
              <button
                className="bb-card"
                onClick={() => { setSelectedDate(nearestFree.date); setSelectedTime(nearestFree.time); goStep(3); }}
                style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, marginBottom: 16, border: "1.5px solid var(--gold)", background: "var(--gold-wash)", cursor: "pointer", textAlign: "start", font: "inherit", color: "inherit" }}
              >
                <Zap size={20} color="var(--gold-bright)" />
                <span style={{ flex: 1 }}>
                  <span style={{ display: "block", fontSize: 12, color: "var(--gold-bright)", fontWeight: 600 }}>התור הפנוי הקרוב</span>
                  <span style={{ display: "block", fontWeight: 700, fontSize: 15.5 }}>
                    {DOW_FULL_HE[nearestFree.date.getDay()]} {nearestFree.date.getDate()}/{nearestFree.date.getMonth() + 1} · <span className="bb-mono-num">{nearestFree.time}</span>
                  </span>
                </span>
                <ChevronLeft size={18} className="bb-rtl-flip" color="var(--gold-bright)" />
              </button>
            )}

            <div className="bb-date-strip">
              {days.map((d) => {
                const closed = weeklyHours[d.getDay()]?.closed;
                const sel = selectedDate && fmtDateKey(selectedDate) === fmtDateKey(d);
                return (
                  <div
                    key={fmtDateKey(d)}
                    className={`bb-date-chip ${sel ? "selected" : ""}`}
                    style={{ opacity: closed ? 0.35 : 1, cursor: closed ? "not-allowed" : "pointer" }}
                    onClick={() => { if (!closed) { setSelectedDate(d); setSelectedTime(null); } }}
                  >
                    <div className="dow">{DOW_HE[d.getDay()]}</div>
                    <div className="dnum">{d.getDate()}</div>
                  </div>
                );
              })}
            </div>

            {!selectedDate ? (
              <EmptyState icon={Calendar} title="בחרו תאריך" subtitle="בחרו יום מהרשימה למעלה כדי לראות שעות פנויות" />
            ) : loadingSlots ? (
              <div className="bb-slot-grid">
                {Array.from({ length: 9 }).map((_, i) => <Skeleton key={i} h={44} />)}
              </div>
            ) : dayHours?.closed || slotsForDay.length === 0 ? (
              <EmptyState icon={Clock} title="סגור ביום זה" subtitle="בחרו יום אחר מהרשימה למעלה" />
            ) : (
              <div className="bb-slot-grid">
                {slotsForDay.map((s) => {
                  const [h, m] = s.split(":").map(Number);
                  const mins = h * 60 + m;
                  const isPast = isToday && mins <= nowMinutes;
                  const isBooked = bookedTimesForDay.has(s);
                  const isRecommended = s === firstAvailable && !isPast && !isBooked;
                  const isSelected = selectedTime === s;
                  const disabled = isPast || isBooked;
                  return (
                    <div
                      key={s}
                      title={isBooked ? "תפוס" : undefined}
                      className={`bb-slot ${isPast ? "past" : ""} ${isBooked ? "booked" : ""} ${isRecommended ? "recommended" : ""} ${isSelected ? "selected" : ""}`}
                      onClick={() => !disabled && setSelectedTime(s)}
                    >
                      {s}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {step === 3 && (
          <>
            <h2 className="bb-serif" style={{ fontSize: 35, marginBottom: 4 }}>פרטים אישיים</h2>
            <p style={{ color: "var(--muted)", fontSize: 13.5, marginBottom: 18 }}>
              {selectedService?.name} · {DOW_FULL_HE[selectedDate?.getDay()]} {selectedDate?.getDate()}/{selectedDate?.getMonth() + 1} · {selectedTime}
            </p>

            {/* honeypot — invisible to real users, catches bots */}
            <input
              className="bb-honeypot"
              tabIndex={-1}
              autoComplete="off"
              value={honeypot}
              onChange={(e) => setHoneypot(e.target.value)}
            />

            <div className={`bb-field ${errors.name ? "error" : ""}`}>
              <label>שם מלא</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="ישראל ישראלי" />
              <FieldError msg={errors.name} />
            </div>
            <div className={`bb-field ${errors.phone ? "error" : ""}`}>
              <label>טלפון נייד (רשות)</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="050-1234567" inputMode="tel" />
              <FieldError msg={errors.phone} />
              {!errors.phone && (
                <div style={{ fontSize: 12.5, color: "var(--muted-dim)", marginTop: 5 }}>
                  ללא טלפון המספרה לא תוכל ליצור איתכם קשר לגבי התור
                </div>
              )}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h2 className="bb-serif" style={{ fontSize: 35, marginBottom: 16 }}>אישור הזמנה</h2>
            <div className="bb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <SummaryRow icon={Scissors} label="שירות" value={`${selectedService?.name} · ₪${selectedService?.price}`} />
              <SummaryRow icon={Calendar} label="תאריך" value={`${DOW_FULL_HE[selectedDate?.getDay()]}, ${selectedDate?.getDate()}/${selectedDate?.getMonth() + 1}`} />
              <SummaryRow icon={Clock} label="שעה" value={selectedTime} />
              <SummaryRow icon={User} label="שם" value={name} />
              <SummaryRow icon={Phone} label="טלפון" value={phone} />
            </div>

            {conflict && (
              <div style={{ marginTop: 14, background: "var(--danger-wash)", border: "1px solid rgba(196,105,90,0.3)", borderRadius: 12, padding: 12, display: "flex", gap: 8, alignItems: "flex-start" }}>
                <AlertTriangle size={16} color="var(--danger)" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: 13, color: "var(--danger)" }}>{conflict}</div>
              </div>
            )}

            <p style={{ color: "var(--muted-dim)", fontSize: 12, marginTop: 14, lineHeight: 1.7 }}>
              ניתן לבטל עד שעתיים לפני מועד התור.
            </p>
          </>
        )}

        {step === 5 && bookedAppt && (
          <div style={{ textAlign: "center", paddingTop: 30 }}>
            <div style={{ position: "relative", width: 84, height: 84, margin: "0 auto" }}>
              <div className="bb-shine-ring" />
              <div className="bb-success-circle" style={{ margin: 0 }}>
                <Check size={40} strokeWidth={2.5} />
              </div>
            </div>
            <h2 className="bb-serif" style={{ fontSize: 37, marginTop: 22, marginBottom: 6 }}>הבקשה נשלחה!</h2>
            <p style={{ color: "var(--muted)", fontSize: 14, marginBottom: 12 }}>
              {selectedService?.name} · {DOW_FULL_HE[selectedDate?.getDay()]} {selectedDate?.getDate()}/{selectedDate?.getMonth() + 1} בשעה {selectedTime}
            </p>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 7, background: "var(--warning-wash)", border: "1px solid var(--warning-wash)", borderRadius: 20, padding: "6px 14px", marginBottom: 20 }}>
              <Clock size={13} color="var(--warning)" />
              <span style={{ fontSize: 12.5, color: "var(--warning)", fontWeight: 600 }}>ממתין לאישור המספרה</span>
            </div>
            <p style={{ color: "var(--muted-dim)", fontSize: 12, marginBottom: 18, lineHeight: 1.7 }}>
              המספרה תאשר את התור בהקדם. ניתן לעקוב אחרי הסטטוס ב"התור שלי".
            </p>

            {bookedDebt && (
              <div className="bb-card" style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14, background: "var(--warning-wash)", borderColor: "var(--warning)", textAlign: "start" }}>
                <Banknote size={22} color="var(--warning)" style={{ flexShrink: 0 }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 15 }}>
                    יתרה לתשלום: <span className="bb-mono-num">₪{bookedDebt.amount.toLocaleString("he-IL")}</span>
                  </div>
                  <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>
                    {bookedDebt.count === 1 ? "מתור קודם אחד" : `מ-${bookedDebt.count} תורים קודמים`} · אפשר להסדיר בתור הבא
                  </div>
                </div>
              </div>
            )}

            <button
              className="bb-btn bb-btn-primary"
              style={{ width: "100%", marginBottom: 10 }}
              onClick={() => downloadICS(bookedAppt, businessName)}
            >
              <Download size={17} /> הוספה ליומן שלי
            </button>
            <button className="bb-btn bb-btn-ghost" style={{ width: "100%", marginBottom: 10 }} onClick={() => setMyApptsOpen(true)}>
              <CalendarClock size={17} /> התור שלי
            </button>
            <button className="bb-btn bb-btn-ghost" style={{ width: "100%" }} onClick={resetFlow}>
              קביעת תור נוסף
            </button>
          </div>
        )}
      </div>

      {step < 5 && (
        <div className="bb-sticky-cta">
          {step === 1 && (
            <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} disabled={!selectedService} onClick={() => goStep(2)}>
              המשך <ChevronLeft size={18} className="bb-rtl-flip" />
            </button>
          )}
          {step === 2 && (
            <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} disabled={!selectedTime || !selectedService} onClick={() => goStep(3)}>
              המשך <ChevronLeft size={18} className="bb-rtl-flip" />
            </button>
          )}
          {step === 3 && (
            <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={() => {
              const v = validateClient({ name, phone }, { requirePhone: false });
              setErrors(v);
              if (!Object.keys(v).length) goStep(4);
            }}>
              המשך לאישור <ChevronLeft size={18} className="bb-rtl-flip" />
            </button>
          )}
          {step === 4 && (
            <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} disabled={submitting} onClick={handleConfirmSubmit}>
              {submitting ? <><Loader2 size={17} className="bb-spin" style={{ animation: "spin 0.8s linear infinite" }} /> קובע תור...</> : "אישור וקביעת תור"}
            </button>
          )}
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {myApptsOpen && (
        <MyAppointmentsModal
          appts={myAppts}
          businessName={businessName}
          onCancel={async (appt) => {
            const msUntil = apptDateTime(appt).getTime() - Date.now();
            if (msUntil < 2 * 60 * 60 * 1000) {
              pushToast("לא ניתן לבטל פחות משעתיים לפני התור — צרו קשר עם המספרה", { type: "danger" });
              return;
            }
            const rpc = await remoteRpc("cancel_my_appointment", { p_id: appt.id, p_token: cancelTokens[appt.id] || "" });
            if (!rpc.missing) {
              if (!rpc.ok) { pushToast(rpc.reason || "הביטול נכשל", { type: "danger" }); return; }
              setAppointments((appts) => appts.map((a) => (a.id === appt.id ? { ...a, status: "cancelled" } : a)));
              vibrate(12);
              pushToast("התור בוטל בהצלחה", { type: "success" });
              return;
            }
            setAppointments((appts) => appts.map((a) => (a.id === appt.id ? { ...a, status: "cancelled" } : a)));
            remoteSetAppointmentStatus(appt.id, "cancelled");
            logActivity(`לקוח ביטל תור: ${appt.clientName || "לקוח"} · ${appt.date} ${appt.time}`, { forceRemote: true });
            notifyAdmin && notifyAdmin("client_cancelled", {
              apptId: appt.id,
              clientName: appt.clientName,
              serviceName: appt.serviceName,
              date: appt.date,
              time: appt.time,
            }, { forceRemote: true });
            vibrate(12);
            pushToast("התור בוטל בהצלחה", { type: "success" });
          }}
          onClose={() => setMyApptsOpen(false)}
        />
      )}
    </div>
  );
}

/* client-side self-service: view the appointments booked in this session and
   cancel them, subject to the 2-hour cancellation cutoff */
function MyAppointmentsModal({ appts, businessName, onCancel, onClose }) {
  const upcoming = [...appts].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  return (
    <Modal title="התור שלי" onClose={onClose}>
      {upcoming.length === 0 ? (
        <EmptyState icon={CalendarClock} title="אין תורים" subtitle="תורים שתקבעו יופיעו כאן, עם אפשרות ביטול עד שעתיים לפני" />
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {upcoming.map((a) => {
            const cancelled = a.status === "cancelled";
            const past = apptDateTime(a).getTime() < Date.now();
            return (
              <div key={a.id} className="bb-card" style={{ opacity: cancelled || past ? 0.55 : 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
                  <span style={{ fontWeight: 700, fontSize: 15 }}>{a.serviceName}</span>
                  <span className={`bb-badge ${a.status}`}>
                    {{ confirmed: "מאושר", pending: "ממתין", cancelled: "בוטל", done: "הושלם" }[a.status]}
                  </span>
                </div>
                <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 12 }}>
                  {a.date} · {a.time} · {a.duration} דק׳ · ₪{a.price ?? 0}
                </div>
                {!cancelled && !past && (
                  <div style={{ display: "flex", gap: 8 }}>
                    <button className="bb-btn bb-btn-ghost bb-btn-sm" style={{ flex: 1 }} onClick={() => downloadICS(a, businessName)}>
                      <Download size={14} /> ליומן שלי
                    </button>
                    <button className="bb-btn bb-btn-danger bb-btn-sm" style={{ flex: 1 }} onClick={() => onCancel(a)}>
                      ביטול תור
                    </button>
                  </div>
                )}
              </div>
            );
          })}
          <p style={{ fontSize: 12.5, color: "var(--muted-dim)", textAlign: "center", margin: "4px 0 0" }}>
            ביטול אפשרי עד שעתיים לפני מועד התור
          </p>
        </div>
      )}
    </Modal>
  );
}

function SummaryRow({ icon: Icon, label, value }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, color: "var(--muted)", fontSize: 13.5 }}>
        <Icon size={15} /> {label}
      </div>
      <div style={{ fontWeight: 600, fontSize: 14.5 }}>{value}</div>
    </div>
  );
}

/* ============================================================================
   ADMIN VIEW
   ============================================================================ */
const ADMIN_TABS = [
  { id: "dashboard", label: "היום", icon: Home, main: true },
  { id: "appointments", label: "תורים", icon: CalendarDays, main: true },
  { id: "unpaid", label: "לתשלום", icon: Banknote, main: true },
  { id: "finance", label: "כספים", icon: Wallet, main: true },
  { id: "more", label: "עוד", icon: List, main: true },
  { id: "reminders", label: "תזכורות", icon: MessageCircle },
  { id: "winback", label: "מי צריך לחזור", icon: RotateCcw },
  { id: "dayclose", label: "סגירת יום", icon: CheckCheck },
  { id: "year", label: "סיכום השנה", icon: Crown },
  { id: "clients", label: "לקוחות", icon: Users },
  { id: "journal", label: "יומן", icon: BookOpen },
  { id: "services", label: "שירותים", icon: Scissors },
  { id: "hours", label: "שעות פעילות", icon: Clock },
  { id: "activity", label: "פעילות", icon: Activity },
  { id: "settings", label: "הגדרות וגיבוי", icon: Settings },
];

/* Extra code before the money screens. Same 4 digits as the admin login. */
const FINANCE_RELOCK_MS = 60 * 1000; // away from the app for a minute -> ask again

function FinanceLock({ title = "הכספים נעולים", onUnlock }) {
  const [entered, setEntered] = useState("");
  const [wrong, setWrong] = useState(0);
  const [shake, setShake] = useState(false);
  const [blocked, setBlocked] = useState(false);

  async function press(d) {
    if (shake || blocked || entered.length >= 4) return;
    const next = entered + d;
    setEntered(next);
    if (next.length < 4) return;
    let hex = "";
    try { hex = await sha256Hex(next); } catch (e) { /* non-secure context */ }
    if (hex === ADMIN_PIN_HASH) { vibrate(15); onUnlock(); return; }
    vibrate([30, 40, 30]);
    setShake(true);
    setTimeout(() => { setShake(false); setEntered(""); }, 450);
    if (wrong + 1 >= 5) {
      setBlocked(true);
      setWrong(0);
      setTimeout(() => setBlocked(false), 30000);
    } else setWrong(wrong + 1);
  }

  return (
    <div className="bb-fin-lock">
      <div className="bb-fin-lock-icon"><Lock size={24} color="var(--gold-bright)" /></div>
      <h3 className="bb-serif">{title}</h3>
      <p>{blocked ? "יותר מדי ניסיונות. נסו שוב בעוד חצי דקה" : wrong ? "קוד שגוי, נסו שוב" : "הקישו את קוד הכניסה שלכם"}</p>
      <div className={`bb-fin-dots ${shake ? "shake" : ""}`}>
        {[0, 1, 2, 3].map((i) => <i key={i} className={i < entered.length ? "on" : ""} />)}
      </div>
      <div className="bb-fin-keys" dir="ltr">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <button key={d} disabled={blocked} onClick={() => press(d)}>{d}</button>)}
        <span />
        <button disabled={blocked} onClick={() => press("0")}>0</button>
        <button className="del" onClick={() => setEntered((e) => e.slice(0, -1))}>מחק</button>
      </div>
    </div>
  );
}

function AdminView(props) {
  const { businessName, setBusinessName, appointments, setAppointments, clients, setClients, services, activityLog, notificationLog, adminNotifications, setAdminNotifications, pushToast, logActivity, onLock } = props;
  const overdue = appointments.filter((a) => isUnpaid(a) && (a.servedAt || apptDateTime(a).getTime() <= Date.now()));
  const [tab, setTab] = useState("dashboard");
  const [financeOpen, setFinanceOpen] = useState(false);
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === "hidden") hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= FINANCE_RELOCK_MS) setFinanceOpen(false);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(businessName);
  const [booking, setBooking] = useState(null); // null | {} | { date, time, client }
  const [sheet, setSheet] = useState(null); // client card: { client?, name, appt? }
  const [editingAppt, setEditingAppt] = useState(null);
  const [recurring, setRecurring] = useState(null); // { client, name }
  const [bellOpen, setBellOpen] = useState(false);
  const [popupNotif, setPopupNotif] = useState(null);
  const prevTopNotifId = useRef(adminNotifications?.[0]?.id ?? null);

  const unreadCount = (adminNotifications || []).filter((n) => !n.read).length;

  /* Facebook-style corner popup whenever a new notification lands while the
     admin panel is open (arrives live via Realtime in the deployed build) */
  useEffect(() => {
    const top = adminNotifications?.[0];
    if (top && top.id !== prevTopNotifId.current) {
      prevTopNotifId.current = top.id;
      if (!top.read && !top.handled) {
        setPopupNotif(top);
        vibrate(20);
        const t = setTimeout(() => setPopupNotif(null), 8000);
        return () => clearTimeout(t);
      }
    } else if (top) {
      prevTopNotifId.current = top.id;
    }
  }, [adminNotifications]);

  /* one-tap approve / decline for a booking request */
  function decideAppointment(apptId, decision, notifId) {
    setAppointments((as) => as.map((a) => (a.id === apptId ? { ...a, status: decision } : a)));
    remoteSetAppointmentStatus(apptId, decision);
    if (notifId) {
      setAdminNotifications((ns) => ns.map((n) => (n.id === notifId ? { ...n, handled: true, read: true } : n)));
    } else {
      // approve via dashboard quick-action: mark the matching notification handled too
      setAdminNotifications((ns) => ns.map((n) => (n.apptId === apptId ? { ...n, handled: true, read: true } : n)));
    }
    const appt = appointments.find((a) => a.id === apptId);
    if (decision === "confirmed") {
      logActivity(`התור של ${appt?.clientName || ""} אושר`);
      pushToast && pushToast("התור אושר ✓", { type: "success" });
    } else {
      logActivity(`בקשת התור של ${appt?.clientName || ""} נדחתה`);
      pushToast && pushToast("הבקשה נדחתה", { type: "danger" });
    }
    setPopupNotif(null);
  }

  function openBell() {
    setBellOpen((o) => !o);
    // opening the panel marks everything as read (badge clears)
    setAdminNotifications((ns) => ns.map((n) => (n.read ? n : { ...n, read: true })));
  }

  useEffect(() => { window.scrollTo(0, 0); }, [tab]);

  function writeAppt(updated) {
    setAppointments((as) => as.map((a) => (a.id === updated.id ? updated : a)));
    remoteInsertRow("appointments", updated).then((res) => {
      if (!res.ok) pushToast && pushToast(`⚠️ השמירה נכשלה: ${res.reason}`, { type: "danger", duration: 10000 });
    });
  }

  // admin-initiated booking — creates the appointment and, if needed, a
  // matching client record (existing client picked, matched by phone, or new)
  function createAppt(data) {
    const { existingClientId, ...apptFields } = data;
    let clientId = existingClientId || null;

    if (!clientId && apptFields.phone) {
      const existing = clients.find((c) => c.phone === apptFields.phone);
      if (existing) clientId = existing.id;
    }
    const clash = appointments.some(
      (a) => a.date === apptFields.date && a.time === apptFields.time && a.status !== "cancelled"
    );
    if (clash) {
      pushToast && pushToast("קיים כבר תור בשעה הזו — בחרו שעה אחרת", { type: "danger" });
      return;
    }

    if (!clientId) {
      clientId = uid();
      setClients((cs) => [
        { id: clientId, name: apptFields.clientName, phone: apptFields.phone || "", note: "", defaultDuration: apptFields.duration || DEFAULT_APPT_DURATION },
        ...cs,
      ]);
    }

    const newAppt = { id: uid(), clientId, ...apptFields, createdAt: Date.now() };
    setAppointments((appts) => [...appts, newAppt]);
    // verified server write — loud failure instead of silent data loss
    remoteInsertRow("appointments", newAppt).then((res) => {
      if (!res.ok) pushToast && pushToast(`⚠️ השמירה נכשלה: ${res.reason}`, { type: "danger", duration: 10000 });
    });
    logActivity(`תור נקבע ידנית עבור ${apptFields.clientName} · ${apptFields.date} ${apptFields.time}`);
    setBooking(null);
  }

  function deleteAppt(appt) {
    setAppointments((as) => as.filter((a) => a.id !== appt.id));
    logActivity(`נמחק תור לצמיתות: ${appt.clientName} · ${appt.date} ${appt.time}`);
    const toastId = pushToast(`התור של ${appt.clientName} נמחק`, { type: "danger", undoable: true });
    if (props.undoStash) props.undoStash.current[toastId] = () => setAppointments((as) => [...as, appt]);
  }

  // the client behind an appointment (older rows may carry only a name)
  function openClient(appt) {
    const client = clients.find((c) => c.id === appt.clientId) || clients.find((c) => normName(c.name) === normName(appt.clientName));
    setSheet({ clientId: client?.id || null, name: client?.name || appt.clientName, apptId: appt.id });
  }

  function saveName() {
    if (nameDraft.trim()) {
      setBusinessName(nameDraft.trim());
      logActivity(`שם העסק עודכן ל"${nameDraft.trim()}"`);
    }
    setEditingName(false);
  }

  const tabInfo = ADMIN_TABS.find((t) => t.id === tab);
  const winbackCount = useMemo(() => (tab === "more" ? overdueClients(clients, appointments).length : 0), [tab, clients, appointments]);

  function createSeries(slots, base) {
    let clientId = base.clientId;
    if (!clientId) {
      clientId = uid();
      setClients((cs) => [{ id: clientId, name: base.clientName, phone: base.phone || "", note: "", defaultDuration: base.duration }, ...cs]);
    }
    const seriesId = uid();
    const made = slots.map((x) => ({ ...base, ...x, id: uid(), clientId, seriesId, createdAt: Date.now() }));
    setAppointments((as) => [...as, ...made]);
    Promise.all(made.map((a) => remoteInsertRow("appointments", a))).then((res) => {
      const bad = res.filter((x) => !x.ok);
      if (bad.length) pushToast && pushToast(`⚠️ ${bad.length} מהתורים לא נשמרו: ${bad[0].reason}`, { type: "danger", duration: 10000 });
    });
    logActivity(`נקבע תור קבוע ל${base.clientName}: ${made.length} תורים מ־${made[0].date}`);
    vibrate(15);
    setRecurring(null);
  }
  const thisMonth = fmtDateKey(new Date()).slice(0, 7);
  const head = (() => {
    if (tab === "unpaid") {
      const sum = overdue.reduce((n, a) => n + apptPrice(a, services), 0);
      return overdue.length
        ? { title: `₪${sum.toLocaleString("he-IL")} לגבות`, sub: overdue.length === 1 ? "תור אחד" : `${overdue.length} תורים` }
        : { title: "כולם שילמו", sub: "" };
    }
    if (tab === "finance" && financeOpen) {
      const sum = appointments.filter((a) => a.status === "done" && monthKeyOf(a.date) === thisMonth).reduce((n, a) => n + (Number(a.price) || 0), 0);
      return { title: `₪${sum.toLocaleString("he-IL")}`, sub: `הכנסות ב${MONTHS_HE_FULL[new Date().getMonth()]}` };
    }
    return { title: tabInfo.label, sub: "" };
  })();

  const bell = (
    <div style={{ position: "relative", alignSelf: "flex-start" }}>
      <button className="bb-icon-btn" onClick={openBell} aria-label="התראות" style={{ position: "relative" }}>
        <Bell size={23} />
        {unreadCount > 0 && (
          <span style={{ position: "absolute", top: 2, left: 2, background: "var(--danger)", color: "#fff", fontSize: 12, fontWeight: 700, borderRadius: 10, minWidth: 18, height: 18, display: "flex", alignItems: "center", justifyContent: "center", padding: "0 4px" }}>
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>
      {bellOpen && (
        <div style={{ color: "var(--cream)" }}>
          <NotificationPanel notifications={adminNotifications} appointments={appointments} onDecide={decideAppointment} onClose={() => setBellOpen(false)} />
        </div>
      )}
    </div>
  );

  return (
    <div className="bb-admin-app">
      {tab === "dashboard" ? (
        <TodayTab
          {...props}
          bell={bell}
          writeAppt={writeAppt}
          onGo={setTab}
          onBook={setBooking}
          onOpenClient={openClient}
          showMoney={financeOpen}
          onShowMoney={() => setTab("finance")}
          onOpenBackup={() => setTab("settings")}
        />
      ) : (
        <>
          <div className="bb-head">
            <div className="bb-head-row">
              {!tabInfo.main && (
                <button className="bb-icon-btn" onClick={() => setTab("more")} aria-label="חזרה"><ChevronRight size={26} /></button>
              )}
              <h1 className={`bb-serif ${head.title.length > 9 ? "long" : ""}`}>{head.title}</h1>
              <span className="sub">{head.sub}</span>
              {bell}
            </div>
          </div>
          <div style={{ padding: "16px 0 0" }}>
            {tab === "finance" && (financeOpen ? <FinanceTab {...props} /> : <FinanceLock onUnlock={() => setFinanceOpen(true)} />)}
            {tab === "appointments" && <AppointmentsTab {...props} onBook={setBooking} onOpenClient={openClient} />}
            {tab === "unpaid" && <UnpaidTab {...props} onOpenClient={openClient} />}
            {tab === "reminders" && <RemindersTab appointments={appointments} clients={clients} writeAppt={writeAppt} onOpenClient={openClient} />}
            {tab === "year" && <YearTab appointments={appointments} businessName={businessName} />}
            {tab === "winback" && <WinbackTab clients={clients} setClients={setClients} appointments={appointments} onOpenClientCard={(c) => setSheet({ clientId: c.id, name: c.name })} />}
            {tab === "dayclose" && (financeOpen
              ? <DayCloseTab appointments={appointments} clients={clients} services={services} writeAppt={writeAppt} logActivity={logActivity} pushToast={pushToast} undoStash={props.undoStash} onOpenClient={openClient} />
              : <FinanceLock title="קוד לסיכום היום" onUnlock={() => setFinanceOpen(true)} />)}
            {tab === "journal" && <JournalTab {...props} />}
            {tab === "clients" && <ClientsTab {...props} />}
            {tab === "services" && <ServicesTab {...props} />}
            {tab === "hours" && <HoursTab {...props} />}
            {tab === "activity" && <ActivityTab {...props} />}
            {tab === "settings" && <SettingsTab {...props} financeOpen={financeOpen} onUnlockFinance={() => setFinanceOpen(true)} />}
            {tab === "more" && (
              <div className="bb-more" style={{ padding: "0 18px" }}>
                {ADMIN_TABS.filter((t) => !t.main).map((t) => (
                  <button key={t.id} onClick={() => setTab(t.id)}>
                    <t.icon size={22} /> {t.label}{t.id === "clients" && <small>{clients.length}</small>}{t.id === "winback" && winbackCount > 0 && <small>{winbackCount}</small>}
                  </button>
                ))}
                {editingName ? (
                  <div className="bb-field" style={{ display: "flex", gap: 8, margin: "12px 0" }}>
                    <input autoFocus value={nameDraft} aria-label="שם העסק" onChange={(e) => setNameDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && saveName()} />
                    <button className="bb-btn bb-btn-primary bb-btn-sm" style={{ width: "auto", minHeight: 48 }} onClick={saveName}>שמירה</button>
                  </div>
                ) : (
                  <button onClick={() => { setNameDraft(businessName); setEditingName(true); }}><Pencil size={22} /> שם העסק<small>{businessName}</small></button>
                )}
                <button onClick={onLock}><Lock size={22} /> התנתקות</button>
              </div>
            )}
          </div>
        </>
      )}
      <div style={{ height: "calc(110px + env(safe-area-inset-bottom))" }} />

      {popupNotif && (
        <NotificationPopup
          notif={popupNotif}
          onDecide={decideAppointment}
          onClose={() => setPopupNotif(null)}
        />
      )}

      <nav className="bb-nav">
        <div>
          {ADMIN_TABS.filter((t) => t.main).map((t) => {
            const on = tab === t.id || (t.id === "more" && !tabInfo.main);
            return (
              <button key={t.id} className={on ? "on" : ""} aria-current={on ? "page" : undefined} onClick={() => { setTab(t.id); window.scrollTo(0, 0); }}>
                <t.icon size={23} />{t.label}
                {t.id === "unpaid" && overdue.length > 0 && <span className="bb-tab-count">{overdue.length}</span>}
              </button>
            );
          })}
          <button className="add" onClick={() => { vibrate(10); setBooking({}); }} aria-label="תור חדש"><Plus size={30} strokeWidth={2.6} /></button>
        </div>
      </nav>

      {sheet && (
        <ClientSheet
          key={sheet.clientId || sheet.name}
          name={sheet.name}
          client={clients.find((c) => c.id === sheet.clientId) || null}
          appt={appointments.find((a) => a.id === sheet.apptId) || null}
          appointments={appointments}
          services={services}
          onSaveClient={(patch) => { setClients((cs) => cs.map((c) => (c.id === sheet.clientId ? { ...c, ...patch } : c))); logActivity(`פרטי הלקוח ${sheet.name} עודכנו`); }}
          onBook={(client) => { setSheet(null); setBooking({ client }); }}
          onRecurring={(client) => { setSheet(null); setRecurring({ client, name: sheet.name }); }}
          onEditAppt={(a) => { setSheet(null); setEditingAppt(a); }}
          onDeleteAppt={(a) => { setSheet(null); deleteAppt(a); }}
          onClose={() => setSheet(null)}
        />
      )}
      {recurring && <RecurringSheet client={recurring.client} name={recurring.name} appointments={appointments} services={services} onCreate={createSeries} onClose={() => setRecurring(null)} />}
      {editingAppt && (
        <EditAppointmentModal
          appt={editingAppt}
          services={services}
          clients={clients}
          onSave={(u) => { writeAppt(u); logActivity(`התור של ${u.clientName} עודכן ידנית`); setEditingAppt(null); }}
          onClose={() => setEditingAppt(null)}
        />
      )}
      {booking && <QuickBookModal initial={booking} services={services} clients={clients} appointments={appointments} onSave={createAppt} onClose={() => setBooking(null)} />}
    </div>
  );
}

/* ---------- ADMIN NOTIFICATIONS — bell panel + Facebook-style corner popup ---------- */
function notifTexts(n) {
  if (n.type === "new_booking") {
    return {
      title: "בקשת תור חדשה",
      body: `${n.clientName} מבקש/ת תור: ${n.serviceName} · ${n.date} בשעה ${n.time}`,
    };
  }
  if (n.type === "client_cancelled") {
    return {
      title: "לקוח ביטל תור",
      body: `${n.clientName} ביטל/ה את התור: ${n.serviceName} · ${n.date} בשעה ${n.time}`,
    };
  }
  return { title: "עדכון", body: "" };
}

function NotificationPanel({ notifications, appointments, onDecide, onClose }) {
  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 60 }} onClick={onClose} />
      <div style={{ position: "absolute", top: "calc(100% + 8px)", left: 0, width: 330, maxHeight: 420, overflowY: "auto", background: "var(--bg-elevated)", border: "1px solid var(--border-light)", borderRadius: 14, boxShadow: "0 12px 32px rgba(0,0,0,0.5)", zIndex: 70 }}>
        <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)", fontWeight: 700, fontSize: 14 }}>התראות</div>
        {(!notifications || notifications.length === 0) ? (
          <div style={{ padding: "28px 16px", textAlign: "center", color: "var(--muted-dim)", fontSize: 13 }}>
            אין התראות עדיין — בקשות תור חדשות יופיעו כאן
          </div>
        ) : (
          notifications.map((n) => {
            const t = notifTexts(n);
            const appt = appointments.find((a) => a.id === n.apptId);
            const stillPending = n.type === "new_booking" && !n.handled && appt?.status === "pending";
            return (
              <div key={n.id} style={{ padding: "12px 16px", borderBottom: "1px solid var(--border)", background: n.read ? "transparent" : "var(--gold-wash)" }}>
                <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 3, display: "flex", alignItems: "center", gap: 6 }}>
                  {n.type === "new_booking" ? <CalendarClock size={13} color="var(--gold-bright)" /> : <X size={13} color="var(--danger)" />}
                  {t.title}
                </div>
                <div style={{ fontSize: 12.5, color: "var(--muted)", lineHeight: 1.6 }}>{t.body}</div>
                <div style={{ fontSize: 12, color: "var(--muted-dim)", marginTop: 4 }}>
                  {new Date(n.ts).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </div>
                {stillPending && (
                  <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                    <button className="bb-btn bb-btn-primary bb-btn-sm" style={{ flex: 1 }} onClick={() => onDecide(n.apptId, "confirmed", n.id)}>
                      <Check size={14} /> אישור
                    </button>
                    <button className="bb-btn bb-btn-danger bb-btn-sm" style={{ flex: 1 }} onClick={() => onDecide(n.apptId, "cancelled", n.id)}>
                      <X size={14} /> דחייה
                    </button>
                  </div>
                )}
                {n.type === "new_booking" && n.handled && (
                  <div style={{ fontSize: 12, color: appt?.status === "confirmed" ? "var(--success)" : "var(--danger)", marginTop: 6, fontWeight: 600 }}>
                    {appt?.status === "confirmed" ? "✓ אושר" : "✗ נדחה"}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </>
  );
}

function NotificationPopup({ notif, onDecide, onClose }) {
  const t = notifTexts(notif);
  const isBooking = notif.type === "new_booking" && !notif.handled;
  return (
    <div style={{ position: "fixed", bottom: 20, left: 16, zIndex: 95, width: 300, background: "var(--bg-elevated)", border: "1.5px solid var(--gold)", borderRadius: 14, padding: 14, boxShadow: "0 12px 36px rgba(0,0,0,0.55)", animation: "bb-note-in .3s ease" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 700, fontSize: 13.5, color: "var(--gold-bright)" }}>
          <Bell size={15} /> {t.title}
        </div>
        <button className="bb-icon-btn" style={{ padding: 2 }} onClick={onClose}><X size={15} /></button>
      </div>
      <div style={{ fontSize: 13, color: "var(--cream)", margin: "8px 0 4px", lineHeight: 1.6 }}>{t.body}</div>
      {isBooking && (
        <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
          <button className="bb-btn bb-btn-primary bb-btn-sm" style={{ flex: 1 }} onClick={() => onDecide(notif.apptId, "confirmed", notif.id)}>
            <Check size={14} /> אישור
          </button>
          <button className="bb-btn bb-btn-danger bb-btn-sm" style={{ flex: 1 }} onClick={() => onDecide(notif.apptId, "cancelled", notif.id)}>
            <X size={14} /> דחייה
          </button>
        </div>
      )}
      <style>{`@keyframes bb-note-in { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }`}</style>
    </div>
  );
}

/* ---------- DASHBOARD ---------- */
function apptPrice(a, services) {
  if (a.price != null && a.price !== "") return Number(a.price) || 0;
  return Number(services.find((x) => x.id === a.serviceId || x.name === a.serviceName)?.price) || 0;
}
const minutesToTime = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const apptEnd = (a) => timeToMinutes(a.time) + (Number(a.duration) || DEFAULT_APPT_DURATION);

// one day as a list: its appointments, and the free stretches between them that can still be booked
function dayTimeline(dateKey, appts, fromMinute) {
  const hours = quickHours(new Date(`${dateKey}T00:00:00`).getDay());
  const items = appts.map((a) => ({ at: timeToMinutes(a.time), appt: a }));
  const grid = (m) => Math.ceil(m / SLOT_MINUTES) * SLOT_MINUTES;
  let cursor = Math.max(timeToMinutes(hours.open), fromMinute);
  const close = timeToMinutes(hours.close);
  const addFree = (from, to) => { if (to - grid(from) >= SLOT_MINUTES) items.push({ at: grid(from), free: [grid(from), to] }); };
  appts.forEach((a) => {
    addFree(cursor, Math.min(timeToMinutes(a.time), close));
    cursor = Math.max(cursor, apptEnd(a));
  });
  addFree(cursor, close);
  return items.sort((x, y) => x.at - y.at);
}

/* ---------- TODAY — who is in the chair, who is next, and one tap to finish and get paid ---------- */
/* the next working days, plus any other day that already has appointments */
function upcomingDays(appointments, howMany, span = 16) {
  const booked = new Set(appointments.filter((a) => a.status !== "cancelled").map((a) => a.date));
  return nextNDays(span).filter((d) => WORK_DAYS.includes(d.getDay()) || booked.has(fmtDateKey(d))).map(fmtDateKey).slice(0, howMany);
}

function DayTabs({ days, value, onPick }) {
  const today = fmtDateKey(new Date());
  return (
    <div className="bb-daytabs" role="tablist" aria-label="ימים">
      {days.map((k) => {
        const d = new Date(`${k}T00:00:00`);
        return (
          <button key={k} role="tab" aria-selected={k === value} className={k === value ? "on" : ""} onClick={() => onPick(k)}>
            {k === today ? "היום" : `${DOW_FULL_HE[d.getDay()]} ${d.getDate()}`}
          </button>
        );
      })}
    </div>
  );
}

/* ---------- BIG MODE — the phone on the shelf, readable from the chair ---------- */
function BigMode({ current, next, left, elapsed, length, onFinish, onSeat, onClose }) {
  // keep the screen on while this is open (ignored where the phone doesn't support it)
  useEffect(() => {
    let lock = null, alive = true;
    const ask = () => {
      if (document.visibilityState !== "visible" || !navigator.wakeLock) return;
      navigator.wakeLock.request("screen").then((l) => { if (alive) lock = l; else l.release(); }).catch(() => {});
    };
    ask();
    document.addEventListener("visibilitychange", ask);
    return () => { alive = false; document.removeEventListener("visibilitychange", ask); if (lock) lock.release().catch(() => {}); };
  }, []);
  const first = (a) => firstName(a.clientName) || "לקוח";
  return (
    <div className={`bb-big ${current && left <= 0 ? "over" : ""}`} role="dialog" aria-label="מצב ענק">
      <button className="bb-icon-btn close" onClick={onClose} aria-label="יציאה ממצב ענק"><X size={30} /></button>
      <div className="body">
        <div className="who">{current ? current.clientName : next ? "הכיסא פנוי" : "אין עוד תורים היום"}</div>
        {current && (
          <div>
            <div className="num">{Math.abs(left)}</div>
            <div className="unit">{left < 0 ? "דקות חריגה" : left === 1 ? "דקה נשארה" : "דקות נשארו"}</div>
            <div className="bb-pole"><i style={{ width: `${Math.max(4, Math.min(100, (elapsed / length) * 100))}%` }} /></div>
          </div>
        )}
        {next && <div className="next">{current ? "אחריו" : "הבא"}: {next.clientName}, {next.time}</div>}
      </div>
      {current
        ? <button className="bb-btn bb-btn-primary" onClick={onFinish}>סיימתי</button>
        : next ? <button className="bb-btn bb-btn-primary" onClick={onSeat}>{first(next)} התיישב</button> : null}
    </div>
  );
}

/* ---------- TWO WEEKS AT A GLANCE ---------- */
function GlanceView({ appointments, onBook, onOpenClient }) {
  const now = new Date();
  const today = fmtDateKey(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  return (
    <div>
      {upcomingDays(appointments, 8).map((key) => {
        const d = new Date(`${key}T00:00:00`);
        const list = appointments.filter((a) => a.date === key && a.status !== "cancelled");
        const h = quickHours(d.getDay());
        const slots = genSlots(h.open, h.close).map((t) => {
          const from = timeToMinutes(t);
          return { t, appt: list.find((a) => timeToMinutes(a.time) < from + SLOT_MINUTES && apptEnd(a) > from), past: key === today && from + SLOT_MINUTES <= nowMin };
        });
        const free = slots.filter((x) => !x.appt && !x.past).length;
        const outside = list.filter((a) => !slots.some((x) => x.appt === a));
        return (
          <div key={key} className="bb-glance">
            <div className="top">
              <h3 className="bb-serif">{key === today ? "היום" : DOW_FULL_HE[d.getDay()]} {shortDate(key)}</h3>
              <b style={{ color: free === 0 ? "var(--danger)" : free <= 3 ? "var(--warning)" : "var(--success)" }}>{free === 0 ? (key === today && slots.every((x) => x.past) ? "נגמר" : "מלא") : free === 1 ? "מקום אחד" : `${free} פנויים`}</b>
            </div>
            <div className="cells">
              {slots.map(({ t, appt, past }) => appt
                ? <button key={t} className="taken" onClick={() => onOpenClient(appt)} aria-label={`${t}, ${appt.clientName}`}>{firstName(appt.clientName)}</button>
                : <button key={t} disabled={past} onClick={() => onBook({ date: key, time: t })} aria-label={`${t} פנוי, קביעת תור`}>{t}</button>)}
            </div>
            {outside.length > 0 && <div style={{ fontSize: 14, color: "var(--muted)", marginTop: 6 }}>מחוץ לשעות: {outside.map((a) => `${firstName(a.clientName)} ${a.time}`).join(", ")}</div>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- LETTER RAIL — slide a thumb over it to jump through the clients ---------- */
const HE_LETTERS = "אבגדהוזחטיכלמנסעפצקרשת".split("");
const letterOf = (name) => { const ch = (name || "").trim()[0] || ""; return HE_LETTERS.includes(ch) ? ch : "#"; };

function LetterRail({ letters, target }) {
  const [active, setActive] = useState(null);
  const ref = useRef(null);
  const all = letters.includes("#") ? [...HE_LETTERS, "#"] : HE_LETTERS;
  function go(e) {
    const box = ref.current.getBoundingClientRect();
    const i = Math.max(0, Math.min(all.length - 1, Math.floor(((e.clientY - box.top) / box.height) * all.length)));
    // a letter nobody has jumps to the next one that exists
    const hit = all.slice(i).find((l) => letters.includes(l)) || [...all].reverse().find((l) => letters.includes(l));
    if (!hit) return;
    if (hit !== active?.letter) { vibrate(5); document.getElementById(target(hit))?.scrollIntoView({ block: "start" }); }
    setActive({ letter: hit, y: e.clientY });
  }
  return (
    <>
      <div ref={ref} className="bb-rail" aria-hidden="true"
        onPointerDown={(e) => { try { e.currentTarget.setPointerCapture(e.pointerId); } catch (err) {} go(e); }}
        onPointerMove={(e) => { if (active) go(e); }}
        onPointerUp={() => setActive(null)} onPointerCancel={() => setActive(null)}>
        {all.map((l) => <span key={l} className={active?.letter === l ? "on" : letters.includes(l) ? "" : "none"}>{l}</span>)}
      </div>
      {active && <div className="bb-rail-bubble" style={{ top: active.y - 42 }}>{active.letter}</div>}
    </>
  );
}

function TodayTab({ themeId, onGo, bell, writeAppt, onBook, onOpenClient, showMoney, onShowMoney, onOpenBackup, appointments, clients, services, setAppointments, setAdminNotifications, logActivity, pushToast }) {
  const [paying, setPaying] = useState(null); // appointment being finished
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 15000);
    return () => clearInterval(t);
  }, []);

  const pendingRequests = appointments
    .filter((a) => a.status === "pending")
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  function decide(list, decision) {
    const ids = list.map((a) => a.id);
    setAppointments((as) => as.map((a) => (ids.includes(a.id) ? { ...a, status: decision } : a)));
    ids.forEach((id) => remoteSetAppointmentStatus(id, decision));
    setAdminNotifications && setAdminNotifications((ns) => ns.map((n) => (ids.includes(n.apptId) ? { ...n, handled: true, read: true } : n)));
    logActivity(list.length > 1 ? `אושרו ${ids.length} בקשות תור בבת אחת` : decision === "confirmed" ? `התור של ${list[0].clientName || ""} אושר` : `בקשת התור של ${list[0].clientName || ""} נדחתה`);
    vibrate(15);
  }

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todayKey = fmtDateKey(now);
  const active = appointments.filter((a) => a.status !== "cancelled").sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const today = active.filter((a) => a.date === todayKey);
  const open = today.filter((a) => a.status === "confirmed" && !a.servedAt);

  // in the chair: whoever was marked as seated, otherwise whoever's slot it is right now
  const seated = open.filter((a) => a.startedAt).sort((a, b) => b.startedAt - a.startedAt)[0];
  const current = seated || open.find((a) => nowMin >= timeToMinutes(a.time) && nowMin < apptEnd(a)) || null;
  const length = current ? Number(current.duration) || DEFAULT_APPT_DURATION : 0;
  const elapsed = !current ? 0 : current.startedAt ? Math.max(0, Math.floor((Date.now() - current.startedAt) / 60000)) : nowMin - timeToMinutes(current.time);
  const left = length - elapsed;
  const next = open.find((a) => a !== current && apptEnd(a) > nowMin);

  // no work today: show the next day that has appointments
  const autoKey = today.length ? todayKey : active.find((a) => a.date > todayKey)?.date || todayKey;
  const [pickedDay, setPickedDay] = useState(null);
  const shownKey = pickedDay && pickedDay >= todayKey ? pickedDay : autoKey;
  const isToday = shownKey === todayKey;
  const tabDays = [...new Set([...(today.length ? [todayKey] : []), ...upcomingDays(appointments, 4), shownKey])].sort().slice(0, 5);
  const shown = active.filter((a) => a.date === shownKey);
  const items = shown.length || !isToday ? dayTimeline(shownKey, shown, isToday ? nowMin : 0) : [];

  // the panel on top scrolled away -> a thin bar takes its place
  const panelRef = useRef(null);
  const [scrolledPast, setScrolledPast] = useState(false);
  useEffect(() => {
    if (!panelRef.current || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setScrolledPast(!e.isIntersecting && e.boundingClientRect.bottom < 80), { rootMargin: "-60px 0px 0px 0px" });
    io.observe(panelRef.current);
    return () => io.disconnect();
  }, []);
  const [big, setBig] = useState(false);
  const touch = useRef(null);
  function swipe(e) {
    if (!touch.current) return;
    const dx = e.changedTouches[0].clientX - touch.current.x;
    const dy = e.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    const to = tabDays[tabDays.indexOf(shownKey) + (dx < 0 ? 1 : -1)]; // same direction as the day view
    if (to) { setPickedDay(to); vibrate(6); }
  }
  const seat = (a) => { writeAppt({ ...a, startedAt: Date.now() }); vibrate(12); };

  const noteOf = (a) => (clients.find((c) => c.id === a.clientId)?.note || "").trim();
  const first = (a) => (a.clientName || "לקוח").trim().split(/\s+/)[0];
  const revenue = today.reduce((n, a) => n + apptPrice(a, services), 0);

  function finish(a, amount, method) {
    payAppt(a, amount, method, writeAppt, logActivity);
    setPaying(null);
  }

  const look = THEMES[themeId]?.look || "";
  /* the "in the chair" panel, one version per look */
  const title = current ? current.clientName : next ? "הכיסא פנוי" : today.length ? "סיימת להיום" : "אין תורים היום";
  const leftText = left > 1 ? `נשארו ${left} דקות` : left === 1 ? "נשארה דקה" : left === 0 ? "הזמן נגמר" : `חריגה של ${-left} דק׳`;
  const note = current ? noteOf(current) : "";
  const action = current
    ? <button className="bb-btn bb-btn-primary" onClick={() => setPaying(current)}>סיימתי עם {first(current)}</button>
    : next
      ? <button className="bb-btn bb-btn-primary" onClick={() => seat(next)}>{first(next)} התיישב</button>
      : null;
  const nameTag = current ? <button className="name" onClick={() => onOpenClient(current)}>{title}</button> : <div className="name">{title}</div>;
  const unit = left < 0 ? "דק׳ חריגה" : left === 1 ? "דקה נשארה" : "דקות נשארו";

  const panel = look === "tickets" ? (
    <div className="bb-now ticket">
      <div className="stub">
        {current ? <><b>{Math.abs(left)}</b>{unit}</> : next ? <>הבא<b className="time">{next.time}</b></> : <Scissors size={34} />}
      </div>
      <div className="in">{nameTag}{note && <p>{note}</p>}{action}</div>
    </div>
  ) : look === "mirror" ? (
    <div className="bb-now">
      <MirrorTimer total={length} left={current ? left : 0} title={title} sub={current ? leftText : next ? `הבא ב־${next.time}` : ""} note={note} onClick={current ? () => onOpenClient(current) : null} />
      {action}
    </div>
  ) : look === "blocks" ? (
    <div className="bb-now block">
      <div className="line">
        {nameTag}
        {current ? <div className="num"><b>{Math.abs(left)}</b>{unit}</div> : next ? <div className="num"><b className="time">{next.time}</b>הבא בתור</div> : null}
      </div>
      {note && <p>{note}</p>}
      {action}
    </div>
  ) : look === "notebook" ? (
    <div className="bb-now note">
      {nameTag}
      {(current || next) && <p>{current ? leftText : `הבא ב־${next.time}`}{note ? `. ${note}` : ""}</p>}
      {action}
    </div>
  ) : (
    <div className="bb-now">
      <div className="bb-now-who">
        {current ? <button className="bb-serif" onClick={() => onOpenClient(current)}>{title}</button> : <div className="bb-serif">{title}</div>}
        {current ? <span className="left">{leftText}</span> : next ? <span className="left">הבא ב־{next.time}</span> : null}
      </div>
      {current && <div className="bb-pole"><i style={{ width: `${Math.max(4, Math.min(100, (elapsed / length) * 100))}%` }} /></div>}
      {note && <p>{note}</p>}
      {action}
    </div>
  );
  const panelInHead = !look || look === "mirror";


  const reminders = nextReminderDay(appointments);
  const toRemind = reminders.key && dayDiff(todayKey, reminders.key) === 1 ? reminders.list.filter((a) => !a.remindedAt).length : 0;

  // shown only when something needs attention
  const [dbOk, setDbOk] = useState(true);
  useEffect(() => {
    if (!isSupabaseConfigured) { setDbOk(false); return; }
    let alive = true;
    supabase.from("services").select("id").limit(1).then(({ error }) => { if (alive) setDbOk(!error); }, () => { if (alive) setDbOk(false); });
    return () => { alive = false; };
  }, []);
  const lastBackup = getLastBackup();
  const backupDue = !lastBackup || Date.now() - lastBackup > 14 * 24 * 60 * 60 * 1000;

  return (
    <>
      <div className="bb-head today">
        <div className="bb-head-row">
          <h1 className="bb-serif">{DOW_FULL_HE[now.getDay()]}</h1>
          <span className="sub">
            {now.getDate()} ב{MONTHS_HE_FULL[now.getMonth()]}{today.length ? `, ${today.length === 1 ? "תור אחד" : `${today.length} תורים`}` : ""}
          </span>
          <button className="bb-icon-btn" onClick={() => setBig(true)} aria-label="מצב ענק"><Maximize2 size={21} /></button>
          {bell}
        </div>
        {panelInHead && <div ref={panelRef}>{panel}</div>}
      </div>
      <div className={`bb-floatbar ${scrolledPast ? "on" : ""}`} aria-hidden={!scrolledPast}>
        {(current || next) && (
          <div className="line">
            <span className="nm">{current ? current.clientName : `${next.time} ${next.clientName}`}</span>
            {current && <span className="lf">{left < 0 ? `${-left}+` : left} דק׳</span>}
            {current
              ? <button className="bb-btn bb-btn-primary" onClick={() => setPaying(current)}>סיימתי</button>
              : <button className="bb-btn bb-btn-primary" onClick={() => seat(next)}>התיישב</button>}
          </div>
        )}
        <DayTabs days={tabDays} value={shownKey} onPick={setPickedDay} />
      </div>
      <div className="bb-paper">
      {!panelInHead && <div ref={panelRef}>{panel}</div>}
      <DayTabs days={tabDays} value={shownKey} onPick={setPickedDay} />
      <div className="bb-day" style={{ paddingTop: 10, minHeight: "50vh" }}
        onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
        onTouchEnd={swipe}>
        {!dbOk && <div className="bb-card" style={{ margin: "8px 0", color: "var(--danger)", background: "var(--danger-wash)" }}>אין חיבור לשרת כרגע. שינויים עלולים לא להישמר.</div>}

        {pendingRequests.length > 0 && (
          <div className="bb-card bb-warn" style={{ border: "1.5px solid var(--warning)", background: "var(--warning-wash)", margin: "8px 0 12px", padding: "12px 14px 4px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 36 }}>
              <b style={{ fontSize: 16, color: "var(--warning)", flex: 1 }}>{pendingRequests.length === 1 ? "בקשה לתור מחכה לך" : `${pendingRequests.length} בקשות לתור מחכות לך`}</b>
              {pendingRequests.length > 1 && <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={() => decide(pendingRequests, "confirmed")}>אישור הכול</button>}
            </div>
            {pendingRequests.map((a) => {
              const d = new Date(`${a.date}T00:00:00`);
              return (
                <div key={a.id} style={{ display: "flex", alignItems: "center", gap: 8, padding: "10px 0", borderTop: "1px solid var(--border)" }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 16 }}>{a.clientName}</div>
                    <div style={{ fontSize: 14, color: "var(--muted)" }}>{DOW_FULL_HE[d.getDay()]} {d.getDate()}/{d.getMonth() + 1} ב־{a.time}</div>
                  </div>
                  <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={() => decide([a], "confirmed")}>אישור</button>
                  <button className="bb-btn bb-btn-danger bb-btn-sm" onClick={() => decide([a], "cancelled")}>דחייה</button>
                </div>
              );
            })}
          </div>
        )}

        {toRemind > 0 && <button className="bb-prompt" onClick={() => onGo("reminders")}><span>{toRemind === 1 ? "לקוח אחד מחר עוד לא קיבל תזכורת" : `${toRemind} לקוחות מחר עוד לא קיבלו תזכורת`}</span><b>לתזכורות</b></button>}
        {today.length > 0 && !current && !next && <button className="bb-prompt" onClick={() => onGo("dayclose")}><span>היום נגמר</span><b>סגירת יום</b></button>}
        {items.map((it, idx) => {
          if (it.free) {
            const [from, to] = it.free;
            return (
              <button key={`f${from}`} className="bb-free" onClick={() => onBook({ date: shownKey, time: minutesToTime(from) })}>
                <span>פנוי מ־{minutesToTime(from)} עד {minutesToTime(to)}</span><b>קביעת תור</b>
              </button>
            );
          }
          const a = it.appt;
          if (a === current) return null; // already on top
          const done = a.status === "done";
          const owes = !done && a.servedAt;
          return (
            <div key={a.id} className={`bb-day-row ${done || owes ? "done" : ""} ${idx % 2 ? "alt" : ""}`}>
              <span className="t">{a.time}</span>
              <button className="who" onClick={() => onOpenClient(a)}>
                <b>{a.clientName}</b>
                <small>{done ? (look === "tickets" ? `₪${apptPrice(a, services)}${a.paymentMethod ? ` ${payLabel(a.paymentMethod)}` : ""}` : "הסתיים") : owes ? "הסתפר" : a.status === "pending" ? "מחכה לאישור שלך" : noteOf(a) || a.serviceName}</small>
              </button>
              {done ? (
                look === "tickets" ? <span className="tag paid">שולם</span> : <span className="tag">₪{apptPrice(a, services)}{a.paymentMethod ? ` ${payLabel(a.paymentMethod)}` : ""}</span>
              ) : owes ? (
                <button className="bb-textlink" style={{ color: "var(--warning)" }} onClick={() => setPaying(a)}>עוד לא שילם</button>
              ) : a.status === "confirmed" && isToday ? (
                <button className="bb-round" onClick={() => setPaying(a)} aria-label={`סיום התור של ${a.clientName}`}><Check size={22} /></button>
              ) : null}
            </div>
          );
        })}
        {!shown.length && isToday && <EmptyState icon={CalendarClock} title="אין תורים היום" subtitle="לחיצה על הפלוס למטה תקבע תור חדש" />}

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "0 16px", marginTop: 14 }}>
          {today.length > 0 && (
            <button className="bb-textlink" onClick={showMoney ? undefined : onShowMoney}>
              {showMoney ? `הכנסה משוערת היום: ₪${revenue.toLocaleString("he-IL")}` : <><Lock size={13} style={{ verticalAlign: "-1px" }} /> הכנסה משוערת היום</>}
            </button>
          )}
          {backupDue && <button className="bb-textlink" onClick={onOpenBackup}>{lastBackup ? "עברו שבועיים מהגיבוי האחרון" : "עוד לא נעשה גיבוי"}</button>}
        </div>
      </div>

      </div>
      {big && <BigMode current={current} next={next} left={left} elapsed={elapsed} length={length} onFinish={() => setPaying(current)} onSeat={() => seat(next)} onClose={() => setBig(false)} />}
      {paying && <PaySheet appt={paying} price={apptPrice(paying, services)} onPay={(amount, method) => finish(paying, amount, method)} onClose={() => setPaying(null)} />}
    </>
  );
}

/* barber's mirror: a bulb per minute, going out as the time passes */
function MirrorTimer({ total, left, title, sub, note, onClick }) {
  const bulbs = total > 0 && total <= 30 ? total : 20;
  const lit = total > 0 ? Math.max(0, Math.min(bulbs, Math.ceil((left / total) * bulbs))) : 0;
  const over = total > 0 && left <= 0;
  const long = title.length > 10;
  const art = (
    <svg className="bb-mirror" viewBox="0 0 360 344" role="img" aria-label={`${title}. ${sub}`}>
      <defs><radialGradient id="bbGlow"><stop offset="0" stopColor="#FFCF6B" stopOpacity=".75" /><stop offset="1" stopColor="#FFCF6B" stopOpacity="0" /></radialGradient></defs>
      <circle cx="180" cy="172" r="167" fill="#5D172D" />
      <circle cx="180" cy="172" r="128" fill={over ? "#93263B" : "#74233C"} />
      {Array.from({ length: bulbs }, (_, i) => {
        const a = ((i * 360) / bulbs - 90) * (Math.PI / 180);
        const x = 180 + 148 * Math.cos(a), y = 172 + 148 * Math.sin(a);
        const on = i >= bulbs - lit;
        return (
          <g key={i}>
            {on && <circle cx={x} cy={y} r="24" fill="url(#bbGlow)" />}
            <circle className="bulb" cx={x} cy={y} r={bulbs > 24 ? 8 : 10.5} fill={on ? "#FFF1C9" : "#6A2438"} stroke={on ? "#FFCF6B" : "#7F3249"} strokeWidth="2.5" />
          </g>
        );
      })}
      <foreignObject x="68" y="82" width="224" height="180">
        <div style={{ height: 180, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center", color: "#FCEBDD", gap: 8 }}>
          <div style={{ fontFamily: "var(--fd)", fontSize: long ? 44 : 56, lineHeight: 1 }}>{title}</div>
          {sub && <div style={{ fontSize: 19 }}>{sub}</div>}
          {note && <div style={{ fontSize: 15, lineHeight: 1.3, color: "#EBCBC5", maxHeight: 40, overflow: "hidden" }}>{note}</div>}
        </div>
      </foreignObject>
    </svg>
  );
  return onClick ? <button className="hit" onClick={onClick}>{art}</button> : art;
}

/* ---------- messages to clients: always opened in WhatsApp, never sent by the app ---------- */
function waLink(phone, text) {
  const d = normPhone(phone);
  if (d.length < 9) return null;
  return `https://wa.me/972${d.replace(/^0/, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
const firstName = (n) => (n || "").trim().split(/\s+/)[0] || "";
const dayDiff = (fromKey, toKey) => Math.round((new Date(`${toKey}T12:00:00`) - new Date(`${fromKey}T12:00:00`)) / 86400000);
const shortDate = (key) => { const d = new Date(`${key}T00:00:00`); return `${d.getDate()}/${d.getMonth() + 1}`; };
const dayWord = (key) => {
  const diff = dayDiff(fmtDateKey(new Date()), key);
  return diff === 0 ? "היום" : diff === 1 ? "מחר" : `ביום ${DOW_FULL_HE[new Date(`${key}T00:00:00`).getDay()]} ${shortDate(key)}`;
};
const findClient = (clients, a) => clients.find((c) => c.id === a.clientId) || clients.find((c) => normName(c.name) === normName(a.clientName)) || null;

const REMINDER_DEFAULT = "היי {שם}, מזכיר שיש לך תור {יום} ב־{שעה}. נתראה!";
const fillReminder = (tpl, a) => tpl.replaceAll("{שם}", firstName(a.clientName)).replaceAll("{יום}", dayWord(a.date)).replaceAll("{שעה}", a.time);

// the next day that has confirmed appointments still ahead
function nextReminderDay(appointments) {
  const today = fmtDateKey(new Date());
  const ahead = appointments.filter((a) => a.status === "confirmed" && a.date > today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const key = ahead[0]?.date || null;
  return { key, list: ahead.filter((a) => a.date === key) };
}

function RemindersTab({ appointments, clients, writeAppt, onOpenClient }) {
  const [template, setTemplate] = useSetting("reminder_template", REMINDER_DEFAULT);
  const [draft, setDraft] = useState(null); // null = not editing
  const { key, list } = nextReminderDay(appointments);
  if (!list.length) return <EmptyState icon={MessageCircle} title="אין למי להזכיר" subtitle="כשיהיו תורים ביום הבא, הלקוחות יופיעו כאן עם הודעה מוכנה" />;
  const sent = list.filter((a) => a.remindedAt).length;
  return (
    <div style={{ padding: "0 18px" }}>
      <h2 className="bb-serif" style={{ fontSize: 34, margin: "0 0 4px" }}>{DOW_FULL_HE[new Date(`${key}T00:00:00`).getDay()]} {shortDate(key)}</h2>
      <p style={{ margin: "0 0 12px", color: "var(--muted)" }}>{sent === list.length ? "עברת על כולם" : `${list.length} תורים, עברת על ${sent}`}</p>
      {draft === null ? (
        <>
          <div className="bb-bubble">{fillReminder(template || REMINDER_DEFAULT, list[0])}</div>
          <button className="bb-textlink" style={{ paddingInlineStart: 0 }} onClick={() => setDraft(template || REMINDER_DEFAULT)}>שינוי הנוסח</button>
        </>
      ) : (
        <div className="bb-field">
          <label htmlFor="bb-tpl">הנוסח. המילים בסוגריים מתחלפות לבד</label>
          <textarea id="bb-tpl" rows={3} value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={() => { setTemplate(draft.trim() || REMINDER_DEFAULT); setDraft(null); }}>שמירה</button>
            <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => setDraft(null)}>ביטול</button>
          </div>
        </div>
      )}
      {list.map((a) => {
        const link = waLink(a.phone || findClient(clients, a)?.phone, fillReminder(template || REMINDER_DEFAULT, a));
        return (
          <div key={a.id} className="bb-list-row">
            <span className="t">{a.time}</span>
            <button className="n" onClick={() => onOpenClient(a)}><b>{a.clientName}</b><span>{!link ? "אין מספר טלפון" : a.remindedAt ? "ההודעה נפתחה בוואטסאפ" : "עוד לא קיבל"}</span></button>
            {link
              ? <a className={`bb-btn bb-btn-sm ${a.remindedAt ? "bb-btn-ghost" : "bb-wa"}`} style={{ textDecoration: "none" }} href={link} target="_blank" rel="noreferrer" onClick={() => writeAppt({ ...a, remindedAt: Date.now() })}>{a.remindedAt ? "שוב" : "וואטסאפ"}</a>
              : <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => onOpenClient(a)}>הוספת טלפון</button>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- WHO SHOULD COME BACK — each client against his own rhythm ---------- */
function overdueClients(clients, appointments) {
  const today = fmtDateKey(new Date());
  return clients.map((c) => {
    const mine = appointments.filter((a) => a.status !== "cancelled" && (a.clientId === c.id || (!a.clientId && normName(a.clientName) === normName(c.name))));
    if (mine.some((a) => a.date >= today)) return null;
    const days = [...new Set(mine.map((a) => a.date))].sort();
    if (days.length < 2) return null;
    const gaps = days.slice(1).map((d, i) => dayDiff(days[i], d)).sort((a, b) => a - b);
    const every = Math.max(5, gaps[Math.floor(gaps.length / 2)]);
    const since = dayDiff(days[days.length - 1], today);
    return since > Math.max(every * 1.25, every + 4) && since <= 270 ? { client: c, every, since, visits: days.length } : null;
  }).filter(Boolean).sort((a, b) => b.visits - a.visits || b.since / b.every - a.since / a.every);
}

const spanText = (days) => {
  if (days < 11) return `${days} ימים`;
  if (days < 60) { const w = Math.round(days / 7); return w === 2 ? "שבועיים" : `${w} שבועות`; }
  const m = Math.round(days / 30);
  return m === 2 ? "חודשיים" : `${m} חודשים`;
};

// the first upcoming working day that still has room, with up to two times to offer
function nextOpening(appointments) {
  const now = new Date();
  const today = fmtDateKey(now);
  for (const d of nextNDays(22).filter((x) => WORK_DAYS.includes(x.getDay()))) {
    const key = fmtDateKey(d);
    const taken = appointments.filter((a) => a.date === key && a.status !== "cancelled").sort((a, b) => a.time.localeCompare(b.time));
    const starts = dayTimeline(key, taken, key === today ? now.getHours() * 60 + now.getMinutes() : 0)
      .filter((x) => x.free)
      .flatMap(({ free: [from, to] }) => { const out = []; for (let m = from; m + SLOT_MINUTES <= to; m += SLOT_MINUTES) out.push(minutesToTime(m)); return out; });
    if (starts.length) return { key, count: starts.length, times: starts.length > 1 ? [starts[0], starts[Math.floor(starts.length / 2)]] : starts };
  }
  return null;
}

function WinbackTab({ clients, setClients, appointments, onOpenClientCard }) {
  const list = useMemo(() => overdueClients(clients, appointments), [clients, appointments]);
  const opening = nextOpening(appointments);
  if (!list.length) return <EmptyState icon={RotateCcw} title="כולם בקצב" subtitle="לקוח שיעבור לו הזמן הרגיל בין תספורות יופיע כאן" />;
  const RECENT = 14 * 86400000;
  const invited = (c) => c.invitedAt && Date.now() - c.invitedAt < RECENT;
  const text = (c) => `היי ${firstName(c.name)}, מה קורה? ${opening ? `יש לי מקום ${dayWord(opening.key)} ב־${opening.times.join(" או ב־")}. לשמור לך?` : "עבר זמן מהתספורת האחרונה. לקבוע לך תור?"}`;
  const sorted = [...list].sort((a, b) => (invited(a.client) ? 1 : 0) - (invited(b.client) ? 1 : 0));
  return (
    <div style={{ padding: "0 18px" }}>
      <p style={{ margin: "0 0 12px", fontSize: 16, color: "var(--muted)" }}>
        {opening ? `${dayWord(opening.key)} יש ${opening.count === 1 ? "מקום אחד פנוי" : `${opening.count} מקומות פנויים`}.` : ""} ההודעה שתיפתח:
      </p>
      <div className="bb-bubble">{text(sorted[0].client)}</div>
      <div style={{ height: 8 }} />
      {sorted.map(({ client: c, every, since }) => {
        const link = waLink(c.phone, text(c));
        return (
          <div key={c.id} className="bb-list-row">
            <button className="n" onClick={() => onOpenClientCard(c)}>
              <b>{c.name}</b>
              <span>{invited(c) ? `כתבת לו ${dayDiff(fmtDateKey(new Date(c.invitedAt)), fmtDateKey(new Date())) === 0 ? "היום" : `לפני ${spanText(dayDiff(fmtDateKey(new Date(c.invitedAt)), fmtDateKey(new Date())))}`}` : `בא כל ${spanText(every)}, עברו ${spanText(since)}`}</span>
            </button>
            {link
              ? <a className={`bb-btn bb-btn-sm ${invited(c) ? "bb-btn-ghost" : "bb-wa"}`} style={{ textDecoration: "none" }} href={link} target="_blank" rel="noreferrer" onClick={() => setClients((cs) => cs.map((x) => (x.id === c.id ? { ...x, invitedAt: Date.now() } : x)))}>{invited(c) ? "שוב" : "וואטסאפ"}</a>
              : <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => onOpenClientCard(c)}>הוספת טלפון</button>}
          </div>
        );
      })}
    </div>
  );
}

/* ---------- END OF DAY ---------- */
function payAppt(a, amount, method, writeAppt, logActivity) {
  const { startedAt, ...rest } = a;
  if (method) {
    writeAppt({ ...rest, status: "done", price: amount, paidAt: Date.now(), paymentMethod: method, servedAt: Date.now() });
    logActivity(`תשלום אושר: ${a.clientName} · ₪${amount} · ${payLabel(method)} · ${a.date} ${a.time}`);
  } else {
    writeAppt({ ...rest, price: amount, servedAt: Date.now() });
    logActivity(`${a.clientName} הסתפר וישלם אחר כך · ₪${amount}`);
  }
  vibrate(15);
}

function DayCloseTab({ appointments, clients, services, writeAppt, logActivity, pushToast, undoStash, onOpenClient }) {
  const today = fmtDateKey(new Date());
  const active = appointments.filter((a) => a.status !== "cancelled");
  const days = [...new Set(active.filter((a) => a.date <= today).map((a) => a.date))].sort();
  const [picked, setPicked] = useState(null);
  const [paying, setPaying] = useState(null);
  const key = picked || days[days.length - 1];
  if (!key) return <EmptyState icon={CheckCheck} title="אין עדיין ימים לסכם" subtitle="אחרי יום העבודה הראשון הסיכום יופיע כאן" />;
  const at = days.indexOf(key);
  const list = active.filter((a) => a.date === key).sort((a, b) => a.time.localeCompare(b.time));
  const done = list.filter((a) => a.status === "done");
  const sumOf = (xs) => xs.reduce((n, a) => n + apptPrice(a, services), 0);
  const total = sumOf(done);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();
  const open = list.filter((a) => isUnpaid(a) && (key < today || a.servedAt || apptEnd(a) <= nowMin));
  const still = list.filter((a) => isUnpaid(a) && !open.includes(a));
  const dow = new Date(`${key}T00:00:00`).getDay();
  const prevKey = [...days].reverse().find((k) => k < key && new Date(`${k}T00:00:00`).getDay() === dow && active.some((a) => a.date === k && a.status === "done"));
  const diff = prevKey ? total - sumOf(active.filter((a) => a.date === prevKey && a.status === "done")) : null;
  const rows = [...PAY_METHODS, { id: null, label: "לא צוין" }]
    .map((m) => ({ label: m.label, sum: sumOf(done.filter((a) => (m.id ? a.paymentMethod === m.id : !PAY_METHODS.some((x) => x.id === a.paymentMethod)))) }))
    .filter((x) => x.sum > 0).sort((a, b) => b.sum - a.sum);
  const nextKey = active.filter((a) => a.date > today).map((a) => a.date).sort()[0];
  const nextList = active.filter((a) => a.date === nextKey).sort((a, b) => a.time.localeCompare(b.time));

  function noShow(a) {
    const { startedAt, ...rest } = a;
    writeAppt({ ...rest, status: "cancelled", noShow: true });
    logActivity(`${a.clientName} לא הגיע לתור · ${a.date} ${a.time}`);
    const id = pushToast(`${a.clientName} סומן שלא הגיע`, { type: "danger", undoable: true });
    if (undoStash) undoStash.current[id] = () => writeAppt(a);
  }

  return (
    <div style={{ padding: "0 18px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <button className="bb-icon-btn" disabled={at <= 0} style={{ opacity: at <= 0 ? 0.3 : 1, minWidth: 44, minHeight: 44 }} onClick={() => setPicked(days[at - 1])} aria-label="יום קודם"><ChevronRight size={24} /></button>
        <h2 className="bb-serif" style={{ fontSize: 32, margin: 0 }}>{key === today ? "היום" : DOW_FULL_HE[dow]} {shortDate(key)}</h2>
        <button className="bb-icon-btn" disabled={at >= days.length - 1} style={{ opacity: at >= days.length - 1 ? 0.3 : 1, minWidth: 44, minHeight: 44 }} onClick={() => setPicked(days[at + 1])} aria-label="יום הבא"><ChevronLeft size={24} /></button>
      </div>
      <div style={{ textAlign: "center", margin: "10px 0 18px" }}>
        <div style={{ fontFamily: "var(--fd)", fontWeight: 700, fontSize: 84, lineHeight: 1 }}>₪{total.toLocaleString("he-IL")}</div>
        <div style={{ color: "var(--muted)", fontSize: 16 }}>
          {done.length === 1 ? "לקוח אחד שילם" : `${done.length} לקוחות שילמו`}
          {diff !== null && diff !== 0 && key !== today ? `, ₪${Math.abs(diff).toLocaleString("he-IL")} ${diff > 0 ? "יותר" : "פחות"} מיום ${DOW_FULL_HE[dow]} הקודם` : ""}
        </div>
      </div>
      {rows.map((m) => <div key={m.label} className="bb-meth"><span>{m.label}</span><i style={{ width: `${(m.sum / rows[0].sum) * 100}%` }} /><b>₪{m.sum.toLocaleString("he-IL")}</b></div>)}

      {open.length > 0 && <SectionTitle title={open.length === 1 ? "תור אחד עוד פתוח" : `${open.length} תורים עוד פתוחים`} />}
      {open.map((a) => (
        <div key={a.id} className="bb-list-row">
          <button className="n" onClick={() => onOpenClient(a)}><b>{a.clientName}</b><span>{a.time}, ₪{apptPrice(a, services)}</span></button>
          {!a.servedAt && <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => noShow(a)}>לא הגיע</button>}
          <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={() => setPaying(a)}>שילם</button>
        </div>
      ))}
      {done.length > 0 && open.length === 0 && still.length === 0 && <p style={{ margin: "18px 0 0", fontSize: 16, color: "var(--success)", fontWeight: 600 }}>היום סגור. אין תשלומים פתוחים.</p>}
      {still.length > 0 && <p style={{ margin: "18px 0 0", color: "var(--muted)" }}>{still.length === 1 ? "נשאר עוד תור אחד היום" : `נשארו עוד ${still.length} תורים היום`}</p>}

      {nextList.length > 0 && (
        <>
          <SectionTitle title="יום העבודה הבא" />
          <p style={{ margin: 0, fontSize: 16 }}>{DOW_FULL_HE[new Date(`${nextKey}T00:00:00`).getDay()]} {shortDate(nextKey)}, מתחיל ב־{nextList[0].time} עם {nextList[0].clientName}{nextList.length > 1 ? (nextList.length === 2 ? ", ועוד תור אחד" : `, ועוד ${nextList.length - 1} תורים`) : ""}</p>
        </>
      )}
      {paying && <PaySheet appt={paying} price={apptPrice(paying, services)} onPay={(amount, method) => { payAppt(paying, amount, method, writeAppt, logActivity); setPaying(null); }} onClose={() => setPaying(null)} />}
    </div>
  );
}

/* ---------- STANDING APPOINTMENT ---------- */
const addDays = (key, n) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + n); return fmtDateKey(d); };

function RecurringSheet({ client, name, appointments, services, onCreate, onClose }) {
  const today = fmtDateKey(new Date());
  const svc = services.find((x) => (x.name || "").trim() === "תספורת גבר") || services[0];
  const mine = appointments
    .filter((a) => a.status !== "cancelled" && (client ? a.clientId === client.id : normName(a.clientName) === normName(name)))
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const base = mine[mine.length - 1] || null; // the furthest one: continue from it
  const duration = Number(client?.defaultDuration) || DEFAULT_APPT_DURATION;
  const [weeks, setWeeks] = useState(2);
  const [count, setCount] = useState(4);
  const [ownStart, setOwnStart] = useState("");
  const [time, setTime] = useState(base?.time || (quickHours(defaultQuickDate().getDay()).open));
  const [removed, setRemoved] = useState([]);

  const autoStart = (() => {
    if (!base) return fmtDateKey(defaultQuickDate());
    let k = addDays(base.date, weeks * 7);
    while (k <= today) k = addDays(k, 7);
    return k;
  })();
  const start = ownStart || autoStart;

  const free = (date, t) => {
    const from = timeToMinutes(t);
    return !appointments.some((a) => a.date === date && a.status !== "cancelled" && timeToMinutes(a.time) < from + duration && apptEnd(a) > from);
  };
  const rows = Array.from({ length: count }, (_, i) => {
    const date = addDays(start, i * weeks * 7);
    if (free(date, time)) return { date, time };
    const h = quickHours(new Date(`${date}T00:00:00`).getDay());
    const alt = genSlots(h.open, h.close).filter((t) => free(date, t)).sort((a, b) => Math.abs(timeToMinutes(a) - timeToMinutes(time)) - Math.abs(timeToMinutes(b) - timeToMinutes(time)))[0];
    return { date, time: alt || null, moved: true };
  });
  const chosen = rows.filter((x) => x.time && !removed.includes(x.date));
  const fmt = (k) => { const d = new Date(`${k}T00:00:00`); return `${DOW_FULL_HE[d.getDay()]}, ${d.getDate()} ב${MONTHS_HE_FULL[d.getMonth()]}`; };
  const chip = (on) => `bb-qb-chip ${on ? "on" : ""}`;

  return (
    <div className="bb-modal-backdrop" onClick={onClose}>
      <div className="bb-modal" role="dialog" aria-label={`תור קבוע ל${name}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
          <div><h3 className="bb-serif" style={{ fontSize: 40 }}>תור קבוע</h3><div style={{ color: "var(--muted)", marginTop: 4 }}>{name}</div></div>
          <button className="bb-icon-btn" onClick={onClose} aria-label="סגירה"><X size={22} /></button>
        </div>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>כל כמה זמן?</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 12 }}>
          {[[1, "שבוע"], [2, "שבועיים"], [3, "3 שבועות"], [4, "4 שבועות"]].map(([w, label]) => <button key={w} className={chip(weeks === w)} aria-pressed={weeks === w} style={{ minHeight: 44 }} onClick={() => { setWeeks(w); setRemoved([]); }}>{label}</button>)}
        </div>
        <div style={{ fontWeight: 700, marginBottom: 6 }}>כמה תורים?</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6, marginBottom: 12 }}>
          {[4, 6, 8, 12].map((n) => <button key={n} className={chip(count === n)} aria-pressed={count === n} style={{ minHeight: 44 }} onClick={() => setCount(n)}>{n}</button>)}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div className="bb-field"><label htmlFor="bb-rs">מתחיל ב־</label><input id="bb-rs" type="date" min={today} value={start} onChange={(e) => { setOwnStart(e.target.value > today ? e.target.value : ""); setRemoved([]); }} /></div>
          <div className="bb-field"><label>שעה</label><Time24Input value={time} onChange={setTime} /></div>
        </div>
        {rows.map((x) => {
          const off = !x.time || removed.includes(x.date);
          return (
            <div key={x.date} className="bb-list-row" style={{ padding: "8px 0", opacity: off ? 0.55 : 1 }}>
              <div style={{ flex: 1 }}>
                <b style={{ fontSize: 16.5 }}>{fmt(x.date)}</b>
                <div style={{ fontSize: 14.5, color: x.moved ? "var(--warning)" : "var(--muted)" }}>{!x.time ? "היום הזה מלא, התור לא ייקבע" : x.moved ? `${time} תפוס, במקום זה ${x.time}` : x.time}</div>
              </div>
              {x.time && <button className="bb-textlink" onClick={() => setRemoved((r) => (off ? r.filter((d) => d !== x.date) : [...r, x.date]))}>{off ? "החזרה" : "בלי זה"}</button>}
            </div>
          );
        })}
        <button className="bb-btn bb-btn-primary" style={{ width: "100%", marginTop: 14 }} disabled={!chosen.length}
          onClick={() => onCreate(chosen.map(({ date, time: t }) => ({ date, time: t })), { clientName: name, phone: client?.phone || "", clientId: client?.id || null, serviceId: svc?.id || "", serviceName: svc?.name || "", duration, price: Number(svc?.price) || 0, status: "confirmed" })}>
          {chosen.length === 1 ? "קביעת תור אחד" : `קביעת ${chosen.length} תורים`}
        </button>
      </div>
    </div>
  );
}

/* ---------- THE YEAR IN ONE PICTURE — made to be shared, so it never shows money ---------- */
const YEAR_COLORS = [
  { id: "red", label: "אדום", bg: "#C4232B", ink: "#FFFFFF", soft: "#FFDAD8", pole: ["#17284A", "#FFFFFF", "#4F74B8", "#FFFFFF"] },
  { id: "navy", label: "כחול", bg: "#17284A", ink: "#FFFFFF", soft: "#C5D0E6", pole: ["#C4232B", "#FFFFFF", "#4F74B8", "#FFFFFF"] },
  { id: "yellow", label: "צהוב", bg: "#F5B916", ink: "#1B1407", soft: "#4A3B12", pole: ["#C92C17", "#FFFFFF", "#1B1407", "#FFFFFF"] },
];

function yearStats(appointments, year) {
  const list = appointments.filter((a) => (a.status === "done" || (a.servedAt && a.status !== "cancelled")) && (a.date || "").startsWith(String(year)));
  if (!list.length) return null;
  const best = (keyOf) => {
    const m = new Map();
    list.forEach((a) => { const k = keyOf(a); if (k) m.set(k, (m.get(k) || 0) + 1); });
    return [...m.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  };
  const clientKey = (a) => a.clientId || normName(a.clientName);
  const top = best(clientKey);
  const busy = best((a) => a.time && `${new Date(`${a.date}T00:00:00`).getDay()}|${a.time.slice(0, 2)}`);
  const minutes = list.reduce((n, a) => n + (Number(a.duration) || DEFAULT_APPT_DURATION), 0);
  const firstMonth = Math.min(...list.map((a) => Number(a.date.slice(5, 7)))) - 1;
  return {
    count: list.length,
    clients: new Set(list.map(clientKey)).size,
    topCount: top?.[1] || 0,
    topName: top ? firstName(list.find((a) => clientKey(a) === top[0]).clientName) : "",
    busy: busy ? `${DOW_FULL_HE[Number(busy[0].split("|")[0])]} ב־${busy[0].split("|")[1]}:00` : "",
    hours: Math.round(minutes / 60),
    since: firstMonth > 0 ? MONTHS_HE_FULL[firstMonth] : "",
  };
}

function drawYear(canvas, { stats, year, businessName, color, showName }) {
  const W = 1080, H = 1920, POLE = 130, R = W - 80, MAXW = R - POLE - 60;
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  const display = (px) => `700 ${px}px "Barlow Condensed", "Karantina", "Assistant", sans-serif`;
  const body = (px) => `600 ${px}px "Assistant", "Heebo", sans-serif`;
  c.fillStyle = color.bg;
  c.fillRect(0, 0, W, H);
  // the pole
  c.save();
  c.beginPath(); c.rect(0, 0, POLE, H); c.clip();
  const band = 74;
  for (let i = -3, y = -3 * band; y < H + band * 3; y += band, i++) {
    c.fillStyle = color.pole[((i % 4) + 4) % 4];
    c.beginPath(); c.moveTo(0, y + 95); c.lineTo(POLE, y); c.lineTo(POLE, y + band + 1); c.lineTo(0, y + band + 96); c.fill();
  }
  c.restore();
  c.direction = "rtl";
  c.textAlign = "right";
  c.textBaseline = "alphabetic";
  const text = (t, y, font, px, fill) => { // shrinks long text to fit the width
    let size = px;
    c.font = font(size);
    while (c.measureText(t).width > MAXW && size > 24) { size -= 2; c.font = font(size); }
    c.fillStyle = fill;
    c.fillText(t, R, y);
  };
  text(`${year} בכיסא`, 200, display, 150, color.ink);
  text(stats.since ? `${businessName}, מאז ${stats.since}` : businessName, 268, body, 42, color.soft);
  text(stats.count.toLocaleString("he-IL"), 750, display, 540, color.ink);
  text(stats.count === 1 ? "תספורת" : "תספורות", 840, body, 66, color.ink);
  const rows = [
    ["לקוחות שונים ישבו כאן", String(stats.clients)],
    ["הלקוח הכי נאמן הגיע", `${showName && stats.topName ? `${stats.topName}, ` : ""}${stats.topCount === 1 ? "פעם אחת" : `${stats.topCount} פעמים`}`],
    ["השעה הכי עמוסה", stats.busy],
    ["זמן ליד הכיסא", stats.hours === 1 ? "שעה אחת" : `${stats.hours.toLocaleString("he-IL")} שעות`],
  ];
  rows.forEach(([label, value], i) => {
    const y = 930 + i * 225;
    c.globalAlpha = 0.45; c.fillStyle = color.ink; c.fillRect(POLE + 60, y, R - POLE - 60, 4); c.globalAlpha = 1;
    text(label, y + 68, body, 44, color.soft);
    text(value, y + 176, display, 116, color.ink);
  });
  text("תודה לכל מי שישב כאן", 1870, body, 44, color.ink);
}

function YearTab({ appointments, businessName }) {
  const thisYear = new Date().getFullYear();
  const [all, setAll] = useState(null); // every appointment, read page by page (a normal load stops at 1,000)
  const [colorId, setColorId] = useState("red");
  const [showName, setShowName] = useState(false);
  const [year, setYear] = useState(null);
  const [blob, setBlob] = useState(null);
  const [msg, setMsg] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    let alive = true;
    if (!isSupabaseConfigured) { setAll(appointments); return; }
    readWholeTable("appointments")
      .then((rows) => { if (alive) setAll(rows.map((r) => r.data).filter(Boolean)); })
      .catch(() => { if (alive) { setAll(appointments); if (appointments.length >= 1000) setMsg("לא הצלחתי לקרוא את כל התורים, אז המספרים חלקיים"); } });
    return () => { alive = false; };
  }, []);

  const years = useMemo(() => [...new Set((all || []).map((a) => (a.date || "").slice(0, 4)))].map(Number).filter((y) => y && y <= thisYear && yearStats(all, y)).sort((a, b) => b - a), [all]);
  // in January people still want last year's picture
  const shown = year || (new Date().getMonth() === 0 && years.includes(thisYear - 1) ? thisYear - 1 : years[0]);
  const stats = useMemo(() => (all && shown ? yearStats(all, shown) : null), [all, shown]);
  const color = YEAR_COLORS.find((x) => x.id === colorId);

  useEffect(() => {
    if (!stats || !ref.current) return;
    let alive = true;
    setBlob(null);
    const draw = () => {
      if (!alive || !ref.current) return;
      drawYear(ref.current, { stats, year: shown, businessName, color, showName });
      ref.current.toBlob((b) => { if (alive) setBlob(b); }, "image/png");
    };
    Promise.all([
      document.fonts.load('700 100px "Karantina"', "אבג"),
      document.fonts.load('700 100px "Barlow Condensed"', "123"),
      document.fonts.load('600 40px "Assistant"', "אבג 123"),
    ]).then(draw, draw);
    return () => { alive = false; };
  }, [stats, shown, colorId, showName, businessName]);

  async function share() {
    const name = `barber-${shown}.png`;
    const file = new File([blob], name, { type: "image/png" });
    if (isPhone() && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file] }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  if (!all) return <p style={{ padding: "0 18px", color: "var(--muted)" }}>אוסף את התורים של השנה...</p>;
  if (!stats) return <EmptyState icon={Crown} title="עוד אין מה לסכם" subtitle="אחרי שתסמן תורים שהסתיימו, הסיכום ייבנה כאן לבד" />;
  return (
    <div style={{ padding: "0 18px" }}>
      {years.length > 1 && (
        <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
          {years.map((y) => <button key={y} className={`bb-qb-chip ${shown === y ? "on" : ""}`} style={{ minHeight: 44, padding: "0 18px" }} aria-pressed={shown === y} onClick={() => setYear(y)}>{y}</button>)}
        </div>
      )}
      <canvas ref={ref} role="img" aria-label={`סיכום ${shown}: ${stats.count} תספורות, ${stats.clients} לקוחות, ${stats.hours} שעות`} style={{ display: "block", width: "min(100%, 31dvh)", aspectRatio: "1080 / 1920", margin: "0 auto", borderRadius: 16 }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 14 }}>
        {YEAR_COLORS.map((x) => (
          <button key={x.id} aria-label={x.label} aria-pressed={colorId === x.id} onClick={() => setColorId(x.id)} style={{ width: 48, height: 48, padding: 5, borderRadius: "50%", background: "none", border: `2.5px solid ${colorId === x.id ? "var(--cream)" : "transparent"}`, cursor: "pointer" }}>
            <span style={{ display: "block", width: "100%", height: "100%", borderRadius: "50%", background: x.bg, border: "1px solid var(--border-light)" }} />
          </button>
        ))}
      </div>
      <label style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 48, fontSize: 16, cursor: "pointer" }}>
        <input type="checkbox" checked={showName} onChange={(e) => setShowName(e.target.checked)} style={{ width: 20, height: 20 }} />
        להראות את השם הפרטי של הלקוח הנאמן
      </label>
      <button className="bb-btn bb-btn-primary" style={{ width: "100%", minHeight: 54, fontSize: 18 }} disabled={!blob} onClick={share}>שיתוף התמונה</button>
      <p style={{ margin: "10px 0 0", fontSize: 14.5, color: "var(--muted)", textAlign: "center" }}>{msg || "אין בתמונה סכומי כסף. נספרים רק תורים שסומנו כהסתיימו."}</p>
    </div>
  );
}

function PaySheet({ appt, price, onPay, onClose }) {
  const [amount, setAmount] = useState(String(price));
  const value = Math.max(0, Math.round(Number(amount) || 0));
  return (
    <div className="bb-modal-backdrop" onClick={onClose}>
      <div className="bb-modal" role="dialog" aria-label={`תשלום של ${appt.clientName}`} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <label className="bb-sum"><input value={amount} style={{ width: `${Math.max(2, amount.length) * 0.52 + 0.1}em` }} inputMode="numeric" aria-label="סכום" onFocus={(e) => e.target.select()} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ""))} />₪</label>
          <button className="bb-icon-btn" onClick={onClose} aria-label="סגירה"><X size={22} /></button>
        </div>
        <p style={{ margin: "8px 0 16px", fontSize: 16, color: "var(--muted)" }}>איך {appt.clientName} שילם?</p>
        <div className="bb-pays">
          {PAY_METHODS.map((m) => <button key={m.id} onClick={() => onPay(value, m.id)}>{m.label}</button>)}
        </div>
        {!appt.servedAt && <button className="bb-textlink" style={{ display: "block", margin: "12px auto 0" }} onClick={() => onPay(value, null)}>ישלם אחר כך</button>}
      </div>
    </div>
  );
}

/* ---------- CLIENT CARD — opens from any name ---------- */
function ClientSheet({ name, client, appt, appointments, services, onSaveClient, onBook, onRecurring, onEditAppt, onDeleteAppt, onClose }) {
  const [note, setNote] = useState(client?.note || "");
  const [phone, setPhone] = useState("");
  const [addingPhone, setAddingPhone] = useState(false);
  const [phoneError, setPhoneError] = useState("");
  const mine = appointments
    .filter((a) => a.status !== "cancelled" && (client ? a.clientId === client.id || (!a.clientId && normName(a.clientName) === normName(name)) : normName(a.clientName) === normName(name)))
    .sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const past = mine.filter((a) => a.status === "done" || a.servedAt);
  const paid = mine.filter((a) => a.status === "done").reduce((n, a) => n + apptPrice(a, services), 0);
  const debt = mine.filter((a) => isUnpaid(a) && (a.servedAt || apptDateTime(a).getTime() + (Number(a.duration) || DEFAULT_APPT_DURATION) * 60000 <= Date.now())).reduce((n, a) => n + apptPrice(a, services), 0);
  const days = [...new Set(past.map((a) => a.date))];
  const every = days.length > 1 ? Math.round((new Date(days[0]) - new Date(days[days.length - 1])) / 86400000 / (days.length - 1)) : null;
  const dm = (k) => { const d = new Date(`${k}T00:00:00`); return `${d.getDate()}/${d.getMonth() + 1}`; };
  const digits = normPhone(client?.phone);
  const wa = digits.length >= 9 ? `https://wa.me/${digits.startsWith("972") ? digits : `972${digits.replace(/^0/, "")}`}` : null;
  const noteChanged = note.trim() !== (client?.note || "").trim();

  function savePhone() {
    const bad = validatePhone(phone);
    if (!phone.trim() || (typeof bad === "string" && bad) || bad === false) { setPhoneError("מספר טלפון לא תקין"); return; }
    onSaveClient({ phone: phone.trim() });
    setAddingPhone(false);
  }

  return (
    <div className="bb-modal-backdrop" onClick={onClose}>
      <div className="bb-modal" role="dialog" aria-label={name} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h3 className="bb-serif" style={{ fontSize: 46, margin: 0 }}>{name}</h3>
            <div style={{ fontSize: 15.5, color: "var(--muted)", marginTop: 4 }}>
              {every ? (every < 11 ? `מגיע בערך כל ${every} ימים` : `מגיע בערך כל ${Math.round(every / 7) === 2 ? "שבועיים" : `${Math.round(every / 7)} שבועות`}`) : past.length ? "ביקר פעם אחת" : "עוד לא ביקר"}{client?.phone ? `, ${client.phone}` : ""}
            </div>
          </div>
          <button className="bb-icon-btn" onClick={onClose} aria-label="סגירה"><X size={22} /></button>
        </div>
        <div className="bb-facts">
          <div><b>{past.length}</b><span>ביקורים</span></div>
          <div><b>₪{paid.toLocaleString("he-IL")}</b><span>שילם עד היום</span></div>
          <div><b style={debt ? { color: "var(--danger)" } : undefined}>₪{debt.toLocaleString("he-IL")}</b><span>חוב</span></div>
        </div>
        {client && (
          <div className="bb-field" style={{ marginBottom: 14 }}>
            <label htmlFor="bb-likes">איך הוא אוהב להסתפר</label>
            <textarea id="bb-likes" rows={2} value={note} placeholder="למשל: מספר 2 בצדדים, מספריים למעלה" onChange={(e) => setNote(e.target.value)} />
            {noteChanged && <button className="bb-btn bb-btn-primary bb-btn-sm" style={{ marginTop: 8, width: "100%" }} onClick={() => onSaveClient({ note: note.trim() })}>שמירת ההערה</button>}
          </div>
        )}
        {past.slice(0, 3).map((a) => (
          <div key={a.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 15, padding: "7px 0", borderBottom: "1px solid var(--border)" }}>
            <span>{dm(a.date)} <span style={{ color: "var(--muted)" }}>{a.serviceName}</span></span>
            <span>₪{apptPrice(a, services)} {a.status === "done" ? (a.paymentMethod ? payLabel(a.paymentMethod) : "") : "לא שילם"}</span>
          </div>
        ))}
        {addingPhone && (
          <div className={`bb-field ${phoneError ? "error" : ""}`} style={{ margin: "14px 0 0" }}>
            <div style={{ display: "flex", gap: 8 }}>
              <input autoFocus value={phone} inputMode="tel" placeholder="050-1234567" aria-label="טלפון" onChange={(e) => { setPhone(e.target.value); setPhoneError(""); }} />
              <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={savePhone}>שמירה</button>
            </div>
            <FieldError msg={phoneError} />
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: client ? "1fr 1fr" : "1fr", gap: 8, marginTop: 16 }}>
          {client && (wa
            ? <a className="bb-btn bb-btn-ghost" style={{ textDecoration: "none" }} href={wa} target="_blank" rel="noreferrer">וואטסאפ</a>
            : <button className="bb-btn bb-btn-ghost" onClick={() => setAddingPhone(true)}>הוספת טלפון</button>)}
          <button className="bb-btn bb-btn-primary" onClick={() => onBook(client || { name })}>תור חדש</button>
        </div>
        <button className="bb-btn bb-btn-ghost" style={{ width: "100%", marginTop: 8 }} onClick={() => onRecurring(client)}>תור קבוע</button>
        {appt && (
          <div style={{ display: "flex", justifyContent: "center", gap: 20, marginTop: 8 }}>
            <button className="bb-textlink" onClick={() => onEditAppt(appt)}>עריכת התור מ־{dm(appt.date)}</button>
            <button className="bb-textlink" style={{ color: "var(--danger)" }} onClick={() => onDeleteAppt(appt)}>מחיקת התור</button>
          </div>
        )}
      </div>
    </div>
  );
}

function SectionTitle({ title, style }) {
  return <h3 className="bb-serif" style={{ fontSize: 27, margin: "24px 0 10px", ...style }}>{title}</h3>;
}

function FinanceStat({ label, value, highlight }) {
  return (
    <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 10, padding: "9px 11px" }}>
      <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 3 }}>{label}</div>
      <div className="bb-mono-num" style={{ fontSize: 14, fontWeight: 700, color: highlight ? "var(--gold-bright)" : "var(--cream)" }}>{value}</div>
    </div>
  );
}

/* ---------- payment methods ---------- */
const PAY_METHODS = [
  { id: "cash", label: "מזומן", color: "var(--series-3)" },
  { id: "bit", label: "ביט", color: "var(--series-1)" },
  { id: "paybox", label: "פייבוקס", color: "var(--series-4)" },
];
const payLabel = (id) => PAY_METHODS.find((m) => m.id === id)?.label || "";

function PayMethodButtons({ value, onPick, size = "md" }) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, width: "100%" }}>
      {PAY_METHODS.map((m) => (
        <button key={m.id} type="button" onClick={() => onPick(m.id)} className="bb-btn"
          style={{
            minHeight: size === "sm" ? 44 : 52, padding: "6px 4px", fontSize: size === "sm" ? 14.5 : 16, fontWeight: 700,
            background: value === m.id ? "var(--gold)" : "var(--bg-elevated)",
            color: value === m.id ? "var(--on-gold)" : "var(--cream)",
            border: `1.5px solid ${value === m.id ? "var(--gold)" : "var(--border-light)"}`,
          }}>
          {m.label}
        </button>
      ))}
    </div>
  );
}

/* small "how was it paid?" window — used when an appointment is set to "הושלם" */
function PayMethodModal({ appt, onPick, onClose }) {
  return (
    <div className="bb-modal-backdrop" style={{ alignItems: "center", zIndex: 9700 }} onClick={onClose}>
      <div className="bb-modal" style={{ borderRadius: 20, maxWidth: 360 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ textAlign: "center", marginBottom: 14 }}>
          <div className="bb-serif" style={{ fontSize: 29, fontWeight: 700 }}>איך שולם?</div>
          <div style={{ fontSize: 13.5, color: "var(--muted)", marginTop: 4 }}>
            {appt.clientName} · <span className="bb-mono-num">₪{Number(appt.price) || 0}</span>
          </div>
        </div>
        <PayMethodButtons onPick={onPick} />
        <button className="bb-btn bb-btn-ghost" style={{ width: "100%", marginTop: 10 }} onClick={onClose}>ביטול</button>
      </div>
    </div>
  );
}

/* ---------- UNPAID — every booked appointment whose payment wasn't confirmed yet ----------
   "Paid" in this app = status "done" with the final price (that's what Finance counts as revenue). */
function isUnpaid(a) {
  return a.status === "confirmed" || a.status === "pending";
}

function UnpaidTab({ onOpenClient, appointments, setAppointments, services, pushToast, logActivity }) {
  const [amounts, setAmounts] = useState({}); // id -> edited amount (string)
  const [showFuture, setShowFuture] = useState(false);
  const [justPaid, setJustPaid] = useState([]); // [{ appt (before), amount }] — this session, for undo
  const [removing, setRemoving] = useState(null); // id of the row showing cancel/delete choices
  const [paying, setPaying] = useState(null); // id of the row asking "how was it paid?"
  const [removed, setRemoved] = useState([]); // [{ appt (before), kind: "cancel" | "delete" }] — for undo

  const nowTs = Date.now();
  const todayKey = fmtDateKey(new Date());
  const unpaid = appointments
    .filter(isUnpaid)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const overdue = unpaid.filter((a) => a.servedAt || apptDateTime(a).getTime() <= nowTs);
  const laterToday = unpaid.filter((a) => !a.servedAt && a.date === todayKey && apptDateTime(a).getTime() > nowTs);
  const future = unpaid.filter((a) => a.date > todayKey);

  function defaultAmount(a) {
    if (a.price != null && a.price !== "") return Number(a.price);
    const svc = services.find((s) => s.id === a.serviceId || s.name === a.serviceName);
    return svc?.price ?? 0;
  }
  function amountOf(a) {
    const v = amounts[a.id];
    return v === undefined ? String(defaultAmount(a)) : v;
  }

  function save(updated) {
    setAppointments((as) => as.map((x) => (x.id === updated.id ? updated : x)));
    remoteInsertRow("appointments", updated).then((res) => {
      if (!res.ok) pushToast && pushToast(`⚠️ השמירה נכשלה: ${res.reason}`, { type: "danger", duration: 10000 });
    });
  }

  function markPaid(a, method) {
    const amount = Math.max(0, Math.round(Number(amountOf(a)) || 0));
    save({ ...a, status: "done", price: amount, paidAt: Date.now(), paymentMethod: method });
    setJustPaid((list) => [{ appt: a, amount, method }, ...list].slice(0, 20));
    setAmounts((m) => { const n = { ...m }; delete n[a.id]; return n; });
    setPaying(null);
    logActivity(`תשלום אושר: ${a.clientName} · ₪${amount} · ${payLabel(method)} · ${a.date} ${a.time}`);
    vibrate(15);
  }

  function cancelAppt(a) {
    save({ ...a, status: "cancelled" });
    setRemoved((list) => [{ appt: a, kind: "cancel" }, ...list].slice(0, 20));
    setRemoving(null);
    logActivity(`תור בוטל מטאב לתשלום: ${a.clientName} · ${a.date} ${a.time}`);
    vibrate(12);
  }

  function deleteApptForever(a) {
    setAppointments((as) => as.filter((x) => x.id !== a.id));
    setRemoved((list) => [{ appt: a, kind: "delete" }, ...list].slice(0, 20));
    setRemoving(null);
    logActivity(`נמחק תור לצמיתות: ${a.clientName} · ${a.date} ${a.time}`);
    vibrate(12);
  }

  function undoRemove(entry) {
    if (entry.kind === "delete") {
      setAppointments((as) => [...as, entry.appt]);
      remoteInsertRow("appointments", entry.appt);
    } else {
      save(entry.appt);
    }
    setRemoved((list) => list.filter((e) => e !== entry));
    logActivity(`שוחזר תור: ${entry.appt.clientName} · ${entry.appt.date} ${entry.appt.time}`);
    vibrate(10);
  }

  function undoPaid(entry) {
    const { paidAt, paymentMethod, ...rest } = entry.appt;
    save({ ...rest });
    setJustPaid((list) => list.filter((e) => e !== entry));
    logActivity(`בוטל אישור תשלום: ${entry.appt.clientName} · ${entry.appt.date} ${entry.appt.time}`);
    vibrate(10);
  }

  function renderRow(a) {
    const d = new Date(a.date + "T12:00");
    if (paying === a.id) {
      return (
        <div className="bb-pay-row" key={a.id} style={{ background: "var(--success-wash)", flexWrap: "wrap", gap: 8 }}>
          <div style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>
            איך {a.clientName} שילם? <span className="bb-mono-num" style={{ color: "var(--muted)", fontWeight: 600 }}>₪{amountOf(a)}</span>
          </div>
          <button className="bb-icon-btn" onClick={() => setPaying(null)} aria-label="חזרה"><X size={18} /></button>
          <PayMethodButtons size="sm" onPick={(method) => markPaid(a, method)} />
        </div>
      );
    }
    if (removing === a.id) {
      return (
        <div className="bb-pay-row" key={a.id} style={{ background: "var(--danger-wash)", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 100%", fontSize: 14, fontWeight: 600 }}>
            מה לעשות עם התור של {a.clientName}?
          </div>
          <button className="bb-btn bb-btn-sm" style={{ flex: 1, background: "var(--bg-card)", border: "1.5px solid var(--danger)", color: "var(--danger)" }} onClick={() => cancelAppt(a)}>
            <X size={15} /> ביטול תור
          </button>
          <button className="bb-btn bb-btn-sm" style={{ flex: 1, background: "var(--danger)", color: "#fff", border: "none" }} onClick={() => deleteApptForever(a)}>
            <Trash2 size={15} /> מחיקה
          </button>
          <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => setRemoving(null)}>חזרה</button>
        </div>
      );
    }
    return (
      <div className="bb-pay-row" key={a.id}>
        <div style={{ flex: 1, minWidth: 0, cursor: "pointer" }} role="button" tabIndex={0} onClick={() => onOpenClient(a)} onKeyDown={(e) => e.key === "Enter" && onOpenClient(a)}>
          <div style={{ fontWeight: 700, fontSize: 17, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
            {a.clientName || "לקוח"}
            {a.status === "pending" && <span className="bb-badge pending" style={{ marginInlineStart: 6, fontSize: 11 }}>לא אושר</span>}
          </div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2, whiteSpace: "nowrap" }}>
            {a.date === todayKey ? "היום" : `${DOW_HE[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`} · <span className="bb-mono-num" style={{ color: "var(--cream)", fontWeight: 600 }}>{a.time}</span>
          </div>
        </div>
        <label className="bb-pay-amount" title="סכום — אפשר לשנות">
          <span style={{ color: "var(--muted)", fontSize: 15 }}>₪</span>
          <input
            type="number"
            inputMode="numeric"
            min="0"
            value={amountOf(a)}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setAmounts((m) => ({ ...m, [a.id]: e.target.value }))}
            onKeyDown={(e) => e.key === "Enter" && setPaying(a.id)}
            aria-label={`סכום לתשלום של ${a.clientName}`}
          />
        </label>
        <button className="bb-pay-v" onClick={() => { setRemoving(null); setPaying(a.id); }} aria-label={`אשר תשלום של ${a.clientName}`} title="אשר תשלום">
          <Check size={24} strokeWidth={3} />
        </button>
        <button className="bb-icon-btn" onClick={() => setRemoving(a.id)} aria-label={`ביטול או מחיקה של התור של ${a.clientName}`} title="ביטול / מחיקה">
          <X size={18} />
        </button>
      </div>
    );
  }

  function renderSection(title, items, tone) {
    if (!items.length) return null;
    return (
      <div style={{ marginBottom: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "0 4px 8px" }}>
          <span style={{ fontWeight: 700, fontSize: 14, color: tone || "var(--cream)" }}>{title}</span>
          <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{items.length}</span>
        </div>
        <div className="bb-card" style={{ padding: 0, overflow: "hidden" }}>
          {items.map((a) => renderRow(a))}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "0 16px" }}>
      {overdue.length === 0 && <p style={{ margin: "0 0 18px", fontSize: 16, color: "var(--muted)" }}>אין תשלומים פתוחים. תור שיסתיים בלי תשלום יופיע כאן.</p>}

      {renderSection("עברו — ממתינים לאישור תשלום", overdue, "var(--warning)")}
      {renderSection("בהמשך היום", laterToday)}

      {future.length > 0 && (
        showFuture ? (
          renderSection("תורים עתידיים", future)
        ) : (
          <button className="bb-btn bb-btn-ghost" style={{ width: "100%", marginBottom: 16 }} onClick={() => setShowFuture(true)}>
            הצג גם תורים עתידיים ({future.length})
          </button>
        )
      )}

      {justPaid.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "var(--success)", padding: "0 4px 8px" }}>שולמו עכשיו</div>
          <div className="bb-card" style={{ padding: 0, overflow: "hidden" }}>
            {justPaid.map((e, i) => (
              <div key={e.appt.id + i} className="bb-pay-row" style={{ minHeight: 52, opacity: 0.85 }}>
                <Check size={18} color="var(--success)" />
                <div style={{ flex: 1, minWidth: 0, fontSize: 14 }}>
                  <b>{e.appt.clientName}</b> · <span className="bb-mono-num">₪{e.amount}</span>{e.method ? ` · ${payLabel(e.method)}` : ""}
                  <span style={{ color: "var(--muted)", fontSize: 12.5 }}> · {e.appt.time}</span>
                </div>
                <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => undoPaid(e)}>
                  <Undo2 size={14} /> ביטול
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {removed.length > 0 && (
        <div style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "var(--danger)", padding: "0 4px 8px" }}>הוסרו עכשיו</div>
          <div className="bb-card" style={{ padding: 0, overflow: "hidden" }}>
            {removed.map((e, i) => (
              <div key={e.appt.id + "r" + i} className="bb-pay-row" style={{ minHeight: 52, opacity: 0.85 }}>
                {e.kind === "delete" ? <Trash2 size={16} color="var(--danger)" /> : <X size={16} color="var(--danger)" />}
                <div style={{ flex: 1, minWidth: 0, fontSize: 14 }}>
                  <b>{e.appt.clientName}</b>
                  <span style={{ color: "var(--muted)", fontSize: 12.5 }}> · {e.kind === "delete" ? "נמחק" : "בוטל"} · {e.appt.time}</span>
                </div>
                <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => undoRemove(e)}>
                  <Undo2 size={14} /> שחזור
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!unpaid.length && !justPaid.length && !removed.length && (
        <EmptyState icon={Banknote} title="אין תורים שממתינים לתשלום" subtitle="כל תור שנקבע יופיע כאן עד שתאשר את התשלום שלו" />
      )}
    </div>
  );
}

/* ---------- FINANCE — revenue, expenses, and where the money actually comes from ---------- */
const MONTHS_HE_SHORT = ["ינו׳", "פבר׳", "מרץ", "אפר׳", "מאי", "יוני", "יולי", "אוג׳", "ספט׳", "אוק׳", "נוב׳", "דצמ׳"];
const MONTHS_HE_FULL = ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"];
// colour follows the category (fixed order), never its rank
const EXPENSE_COLORS = ["var(--exp-1)", "var(--exp-2)", "var(--exp-3)", "var(--exp-4)", "var(--exp-5)", "var(--exp-6)"];
const fmtILS = (n) => `₪${Math.round(n).toLocaleString("he-IL")}`;
function monthKeyOf(dateStr) { return (dateStr || "").slice(0, 7); } // "YYYY-MM"
function monthLabel(key, full) {
  const [y, m] = key.split("-").map(Number);
  return full ? `${MONTHS_HE_FULL[m - 1]} ${y}` : MONTHS_HE_SHORT[m - 1];
}

/* grouped bars: revenue vs expenses per month.
   Tap / hover a bar -> small window with the amount. Tap the month name -> filter the tab to that month. */
function MonthlyBars({ months, selected, onSelect }) {
  const [tip, setTip] = useState(null); // { key, kind: "revenue" | "expenses" }
  const W = 340, H = 170, padB = 24, padT = 10, padX = 4, padL = 40; // left gutter holds the ₪ axis labels
  const max = Math.max(1, ...months.map((m) => Math.max(m.revenue, m.expenses)));
  const nice = (() => { const p = Math.pow(10, Math.floor(Math.log10(max))); return Math.ceil(max / p) * p; })();
  const plotH = H - padB - padT;
  const slot = (W - padL - padX) / months.length;
  const barW = Math.min(18, (slot - 14) / 2);
  const y = (v) => padT + plotH - (v / nice) * plotH;
  const barPath = (x, v) => {
    const h = (v / nice) * plotH;
    if (h <= 0) return null;
    const r = Math.min(4, h);
    const top = padT + plotH - h, base = padT + plotH;
    return `M${x},${base} L${x},${top + r} Q${x},${top} ${x + r},${top} L${x + barW - r},${top} Q${x + barW},${top} ${x + barW},${top + r} L${x + barW},${base} Z`;
  };
  const tipMonth = tip && months.find((m) => m.key === tip.key);
  let tipPos = null;
  if (tipMonth) {
    const i = months.indexOf(tipMonth);
    const cx = padL + slot * i + slot / 2;
    const x = tip.kind === "revenue" ? cx - barW / 2 - 1 : cx + barW / 2 + 1;
    const v = tip.kind === "revenue" ? tipMonth.revenue : tipMonth.expenses;
    tipPos = { left: (x / W) * 100, top: (Math.min(y(v), padT + plotH - 4) / H) * 100, v };
  }
  return (
    <div style={{ position: "relative" }} onPointerLeave={(e) => { if (e.pointerType === "mouse") setTip(null); }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", direction: "ltr", touchAction: "manipulation" }} role="img" aria-label="הכנסות והוצאות לפי חודש"
        onClick={() => setTip(null)}>
        {[0.5, 1].map((f) => (
          <g key={f}>
            <line x1={padL} x2={W - padX} y1={y(nice * f)} y2={y(nice * f)} stroke="var(--border)" strokeDasharray="3 4" />
            <text x={padL - 5} y={y(nice * f) + 3.5} textAnchor="end" fontSize="9.5" fill="var(--muted-dim)" fontFamily="var(--fb)">{fmtILS(nice * f)}</text>
          </g>
        ))}
        <line x1={padL} x2={W - padX} y1={padT + plotH} y2={padT + plotH} stroke="var(--border-light)" />
        {months.map((m, i) => {
          const cx = padL + slot * i + slot / 2;
          const dim = selected && selected !== m.key;
          const isSel = selected === m.key;
          const kinds = [
            { kind: "revenue", x: cx - barW - 1, v: m.revenue, color: "var(--success)" },
            { kind: "expenses", x: cx + 1, v: m.expenses, color: "var(--danger)" },
          ];
          return (
            <g key={m.key} className="bb-bar-month">
              <rect x={padL + slot * i} y={0} width={slot} height={H} fill={isSel ? "var(--gold-wash)" : "transparent"} rx="6" />
              {kinds.map((k) => {
                const d = barPath(k.x, k.v);
                const active = tip && tip.key === m.key && tip.kind === k.kind;
                return (
                  <g key={k.kind}
                    onPointerEnter={(e) => { if (e.pointerType === "mouse") setTip({ key: m.key, kind: k.kind }); }}
                    onClick={(e) => { e.stopPropagation(); setTip({ key: m.key, kind: k.kind }); }}
                    style={{ cursor: "pointer" }}>
                    {/* invisible hit area — wider and taller than the bar, easy to tap */}
                    <rect x={k.x - 3} y={padT} width={barW + 6} height={plotH} fill="transparent" />
                    {d && <path d={d} fill={k.color} opacity={dim && !active ? 0.35 : 1} stroke={active ? "var(--cream)" : "none"} strokeWidth="1.5" />}
                  </g>
                );
              })}
              <text x={cx} y={H - 7} textAnchor="middle" fontSize="11" fontFamily="var(--fb)" fontWeight={isSel ? 700 : 400}
                fill={isSel ? "var(--cream)" : "var(--muted)"} style={{ cursor: "pointer" }}
                onClick={(e) => { e.stopPropagation(); setTip(null); onSelect(isSel ? null : m.key); }}>{monthLabel(m.key)}</text>
            </g>
          );
        })}
      </svg>
      {tipMonth && tipPos && (
        <div role="status" style={{
          position: "absolute", left: `${tipPos.left}%`, top: `${tipPos.top}%`, transform: "translate(-50%, calc(-100% - 8px))",
          background: "var(--bg-elevated)", border: `1.5px solid ${tip.kind === "revenue" ? "var(--success)" : "var(--danger)"}`,
          borderRadius: 10, padding: "7px 10px", boxShadow: "0 6px 20px rgba(0,0,0,0.35)", pointerEvents: "none",
          whiteSpace: "nowrap", zIndex: 5, textAlign: "center",
        }}>
          <div style={{ fontSize: 11.5, color: "var(--muted)" }}>{monthLabel(tipMonth.key, true)} · {tip.kind === "revenue" ? "הכנסות" : "הוצאות"}</div>
          <div className="bb-mono-num" style={{ fontSize: 17, fontWeight: 800, color: "var(--cream)" }}>{fmtILS(tipPos.v)}</div>
          <div style={{ fontSize: 11.5, color: "var(--muted)" }}>
            {tip.kind === "revenue" ? `${tipMonth.revenueCount} תורים ששולמו` : `${tipMonth.expenseCount} הוצאות`}
          </div>
          {tip.kind === "revenue" && tipMonth.byMethod?.length > 0 && (
            <div style={{ fontSize: 11.5, color: "var(--cream)", marginTop: 3, borderTop: "1px solid var(--border)", paddingTop: 3 }}>
              {tipMonth.byMethod.map((x) => `${x.label} ${fmtILS(x.amount)}`).join(" · ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* donut: expenses by category, with a legend that always shows amount + % */
function ExpenseDonut({ rows, total, centerLabel = "סה״כ הוצאות", centerValue = null }) {
  const [hover, setHover] = useState(null);
  const R = 62, T = 20, C = 2 * Math.PI * R;
  let acc = 0;
  const shown = hover ? rows.find((r) => r.cat === hover) : null;
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", justifyContent: "center" }}>
      <svg viewBox="0 0 160 160" width="150" height="150" role="img" aria-label="פילוח הוצאות לפי קטגוריה" style={{ flexShrink: 0 }}>
        <g transform="rotate(-90 80 80)">
          {rows.map((r) => {
            const len = (r.amount / total) * C;
            const gap = rows.length > 1 ? 2 : 0; // 2px surface gap between slices
            const el = (
              <circle key={r.cat} cx="80" cy="80" r={R} fill="none" stroke={r.color} strokeWidth={hover === r.cat ? T + 4 : T}
                strokeDasharray={`${Math.max(0, len - gap)} ${C - Math.max(0, len - gap)}`} strokeDashoffset={-acc}
                onMouseEnter={() => setHover(r.cat)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === r.cat ? null : r.cat)}
                style={{ cursor: "pointer", transition: "stroke-width .15s" }}>
                <title>{`${r.cat} · ${fmtILS(r.amount)} · ${Math.round((r.amount / total) * 100)}%`}</title>
              </circle>
            );
            acc += len;
            return el;
          })}
        </g>
        <text x="80" y="76" textAnchor="middle" fontSize="11" fill="var(--muted)" fontFamily="var(--fb)">{shown ? shown.cat : centerLabel}</text>
        <text x="80" y="96" textAnchor="middle" fontSize="17" fontWeight="800" fill="var(--cream)" fontFamily="var(--fb)">{shown ? fmtILS(shown.amount) : (centerValue !== null ? (centerValue < 0 ? "-" : "") + fmtILS(Math.abs(centerValue)) : fmtILS(total))}</text>
      </svg>
      <div style={{ flex: "1 1 160px", display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
        {rows.map((r) => (
          <div key={r.cat} onMouseEnter={() => setHover(r.cat)} onMouseLeave={() => setHover(null)} onClick={() => setHover(hover === r.cat ? null : r.cat)}
            style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, cursor: "pointer", opacity: hover && hover !== r.cat ? 0.5 : 1 }}>
            <span style={{ width: 10, height: 10, borderRadius: 3, background: r.color, flexShrink: 0 }} />
            <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.cat}</span>
            <span className="bb-mono-num" style={{ fontWeight: 700 }}>{fmtILS(r.amount)}</span>
            <span className="bb-mono-num" style={{ color: "var(--muted)", width: 36, textAlign: "left" }}>{Math.round((r.amount / total) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function FinanceTab({ appointments, clients, services, expenses, setExpenses, pushToast, undoStash, logActivity }) {
  const [modal, setModal] = useState(null); // null | 'add' | expense obj (edit)
  const [form, setForm] = useState({ description: "", category: EXPENSE_CATEGORIES[0], amount: "", date: fmtDateKey(new Date()) });
  const [errors, setErrors] = useState({});
  const [month, setMonth] = useState(null); // "YYYY-MM" or null = all time

  // last 6 months (incl. current) for the bar chart
  const monthly = useMemo(() => {
    const now = new Date();
    const keys = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - 5 + i, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    });
    return keys.map((key) => {
      const done = appointments.filter((a) => a.status === "done" && monthKeyOf(a.date) === key);
      const exps = expenses.filter((e) => monthKeyOf(e.date) === key);
      return {
        key,
        revenue: done.reduce((s2, a) => s2 + (Number(a.price) || 0), 0),
        revenueCount: done.length,
        byMethod: PAY_METHODS.map((pm) => ({ ...pm, amount: done.filter((a) => a.paymentMethod === pm.id).reduce((s2, a) => s2 + (Number(a.price) || 0), 0) })).filter((x) => x.amount > 0),
        expenses: exps.reduce((s2, e) => s2 + (Number(e.amount) || 0), 0),
        expenseCount: exps.length,
      };
    });
  }, [appointments, expenses]);

  const inMonth = (dateStr) => !month || monthKeyOf(dateStr) === month;
  const realized = appointments.filter((a) => a.status === "done" && inMonth(a.date));
  const pipeline = appointments.filter((a) => (a.status === "confirmed" || a.status === "pending") && inMonth(a.date));
  const periodExpenses = expenses.filter((e) => inMonth(e.date));
  const totalRevenue = realized.reduce((sum, a) => sum + (a.price ?? 0), 0);
  const methodRows = [
    ...PAY_METHODS.map((pm) => {
      const list = realized.filter((a) => a.paymentMethod === pm.id);
      return { ...pm, count: list.length, amount: list.reduce((s2, a) => s2 + (Number(a.price) || 0), 0) };
    }),
    (() => {
      const list = realized.filter((a) => !PAY_METHODS.some((pm) => pm.id === a.paymentMethod));
      return { id: "none", label: "לא צוין", color: "var(--muted-dim)", count: list.length, amount: list.reduce((s2, a) => s2 + (Number(a.price) || 0), 0) };
    })(),
  ].filter((r) => r.count > 0);
  const pipelineRevenue = pipeline.reduce((sum, a) => sum + (a.price ?? 0), 0);
  const totalExpenses = periodExpenses.reduce((sum, e) => sum + (e.amount ?? 0), 0);
  const expenseRows = EXPENSE_CATEGORIES
    .map((cat, i) => ({ cat, color: EXPENSE_COLORS[i] || "var(--muted)", amount: periodExpenses.filter((e) => (EXPENSE_CATEGORIES.includes(e.category) ? e.category : "אחר") === cat).reduce((s2, e) => s2 + (Number(e.amount) || 0), 0) }))
    .filter((r) => r.amount > 0);
  const netProfit = totalRevenue - totalExpenses;
  const avgTicket = realized.length ? Math.round(totalRevenue / realized.length) : 0;

  const byService = useMemo(() => {
    const map = {};
    realized.forEach((a) => {
      const key = a.serviceName || "אחר";
      map[key] = (map[key] || 0) + (a.price ?? 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [realized]);
  const maxServiceRevenue = byService.length ? byService[0][1] : 1;

  const topClients = useMemo(() => {
    return clients
      .map((c) => ({ client: c, stats: computeClientStats(c.id, appointments) }))
      .filter((x) => x.stats.totalSpent > 0)
      .sort((a, b) => b.stats.totalSpent - a.stats.totalSpent)
      .slice(0, 5);
  }, [clients, appointments]);

  function openAdd() { setForm({ description: "", category: EXPENSE_CATEGORIES[0], amount: "", date: fmtDateKey(new Date()) }); setErrors({}); setModal("add"); }
  function openEdit(e) { setForm({ description: e.description, category: e.category, amount: String(e.amount), date: e.date }); setErrors({}); setModal(e); }

  function save() {
    const v = validateExpense(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    const payload = { description: form.description.trim(), category: form.category, amount: Number(form.amount), date: form.date };
    if (modal === "add") {
      setExpenses((es) => [{ id: uid(), ...payload }, ...es]);
      logActivity(`נוספה הוצאה: ${payload.description} (₪${payload.amount})`);
      pushToast("ההוצאה נוספה בהצלחה", { type: "success" });
    } else {
      setExpenses((es) => es.map((x) => (x.id === modal.id ? { ...x, ...payload } : x)));
      logActivity(`הוצאה עודכנה: ${payload.description}`);
      pushToast("ההוצאה עודכנה", { type: "success" });
    }
    setModal(null);
  }

  function del(expense) {
    setExpenses((es) => es.filter((x) => x.id !== expense.id));
    logActivity(`נמחקה הוצאה: ${expense.description}`);
    const toastId = pushToast(`"${expense.description}" נמחקה`, { type: "danger", undoable: true });
    undoStash.current[toastId] = () => setExpenses((es) => [expense, ...es]);
  }

  return (
    <div>
      <div style={{ padding: "12px 16px 0" }}>
        <div className="bb-card">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 8 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>{month ? monthLabel(month, true) : "6 חודשים אחרונים"}</div>
            {month ? (
              <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => setMonth(null)}>כל התקופה</button>
            ) : (
              <span style={{ fontSize: 12, color: "var(--muted)" }}>לחיצה על חודש = פירוט שלו</span>
            )}
          </div>
          <div style={{ display: "flex", gap: 14, fontSize: 12.5, color: "var(--muted)", marginBottom: 4 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--success)" }} /> הכנסות</span>
            <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: "var(--danger)" }} /> הוצאות</span>
          </div>
          <MonthlyBars months={monthly} selected={month} onSelect={setMonth} />
        </div>
      </div>

      <div className="bb-summary-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)", padding: "12px 16px 6px" }}>
        <div className="bb-summary-card">
          <div className="label">הכנסות בפועל</div>
          <div className="value bb-mono-num" style={{ color: "var(--success)" }}>₪{totalRevenue.toLocaleString("he-IL")}</div>
        </div>
        <div className="bb-summary-card">
          <div className="label">הוצאות</div>
          <div className="value bb-mono-num" style={{ color: "var(--danger)" }}>₪{totalExpenses.toLocaleString("he-IL")}</div>
        </div>
        <div className="bb-summary-card">
          <div className="label">רווח נקי</div>
          <div className="value bb-mono-num" style={{ color: netProfit >= 0 ? "var(--cream)" : "var(--danger)" }}>₪{netProfit.toLocaleString("he-IL")}</div>
        </div>
        <div className="bb-summary-card">
          <div className="label">כרטיס ממוצע</div>
          <div className="value bb-mono-num">₪{avgTicket.toLocaleString("he-IL")}</div>
        </div>
      </div>

      <div style={{ padding: "0 16px" }}>
        <div className="bb-card" style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 4 }}>
          <TrendingUp size={16} color="var(--muted)" />
          <span style={{ fontSize: 12.5, color: "var(--muted)" }}>
            הכנסות צפויות מתורים עתידיים (טרם בוצעו): <b style={{ color: "var(--cream)" }}>₪{pipelineRevenue.toLocaleString("he-IL")}</b>
          </span>
        </div>

        <SectionTitle title={`הכנסות מול הוצאות${month ? " · " + monthLabel(month, true) : ""}`} />
        {totalRevenue + totalExpenses === 0 ? (
          <EmptyState icon={CircleDollarSign} title="אין עדיין נתונים לתקופה הזו" subtitle="תורים ששולמו והוצאות שתוסיפו יופיעו כאן" />
        ) : (
          <div className="bb-card">
            <ExpenseDonut
              rows={[
                { cat: "הכנסות", color: "var(--success)", amount: totalRevenue },
                { cat: "הוצאות", color: "var(--danger)", amount: totalExpenses },
              ].filter((r) => r.amount > 0)}
              total={totalRevenue + totalExpenses}
              centerLabel={netProfit >= 0 ? "רווח" : "הפסד"}
              centerValue={netProfit}
            />
          </div>
        )}

        <SectionTitle title={`הכנסות לפי אמצעי תשלום${month ? " · " + monthLabel(month, true) : ""}`} />
        {methodRows.length === 0 ? (
          <EmptyState icon={Banknote} title="אין תשלומים בתקופה הזו" subtitle="כל תשלום שתאשרו יסומן כמזומן, ביט או פייבוקס ויופיע כאן" />
        ) : (
          <div className="bb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {methodRows.map((r) => {
              const pct = totalRevenue > 0 ? Math.round((r.amount / totalRevenue) * 100) : 0;
              return (
                <div key={r.id}>
                  <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 5 }}>
                    <span style={{ width: 10, height: 10, borderRadius: 3, background: r.color, flexShrink: 0, alignSelf: "center" }} />
                    <span style={{ fontWeight: 700, fontSize: 14.5, flex: 1 }}>{r.label}</span>
                    <span style={{ fontSize: 12.5, color: "var(--muted)" }}>{r.count === 1 ? "תשלום אחד" : `${r.count} תשלומים`}</span>
                    <span className="bb-mono-num" style={{ fontWeight: 800, fontSize: 15 }}>{fmtILS(r.amount)}</span>
                    <span className="bb-mono-num" style={{ fontSize: 12.5, color: "var(--muted)", width: 34, textAlign: "left" }}>{pct}%</span>
                  </div>
                  <div style={{ height: 8, borderRadius: 4, background: "var(--bg-hover)", overflow: "hidden" }}>
                    <div style={{ width: `${pct}%`, height: "100%", background: r.color, borderRadius: 4 }} />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <SectionTitle title={`פילוח הוצאות${month ? " · " + monthLabel(month, true) : ""}`} />
        {expenseRows.length === 0 ? (
          <EmptyState icon={Receipt} title="אין הוצאות בתקופה הזו" subtitle="הוצאות שתוסיפו למטה יתחלקו כאן לפי קטגוריה" />
        ) : (
          <div className="bb-card"><ExpenseDonut rows={expenseRows} total={totalExpenses} /></div>
        )}

        <SectionTitle title="הכנסות לפי שירות" />
        {byService.length === 0 ? (
          <EmptyState icon={CircleDollarSign} title="אין עדיין הכנסות מוכרות" subtitle="ברגע שתורים יסומנו כ״הושלם״, ההכנסה תיזקף כאן לפי שירות" />
        ) : (
          <div className="bb-card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {byService.map(([name, amount]) => (
              <div key={name}>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 5 }}>
                  <span>{name}</span>
                  <span className="bb-mono-num" style={{ color: "var(--gold-bright)", fontWeight: 600 }}>₪{amount}</span>
                </div>
                <div style={{ height: 6, borderRadius: 4, background: "var(--bg-hover)", overflow: "hidden" }}>
                  <div style={{ height: "100%", width: `${(amount / maxServiceRevenue) * 100}%`, background: "linear-gradient(90deg, var(--gold-dim), var(--gold))", borderRadius: 4 }} />
                </div>
              </div>
            ))}
          </div>
        )}

        <SectionTitle title="לקוחות מובילים (לפי הכנסה)" />
        {topClients.length === 0 ? (
          <EmptyState icon={Crown} title="אין עדיין נתונים" subtitle="לקוחות מובילים לפי סך ההכנסה יופיעו כאן" />
        ) : (
          <div className="bb-card" style={{ padding: 0 }}>
            {topClients.map(({ client, stats }, i) => (
              <div key={client.id} className="bb-row">
                <div style={{ width: 20, textAlign: "center", color: "var(--muted-dim)", fontSize: 12, fontWeight: 700 }}>{i + 1}</div>
                <div className="bb-avatar">{initials(client.name)}</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{client.name}</div>
                  <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{stats.visits} ביקורים · ₪{stats.avgTicket} ממוצע</div>
                </div>
                <div className="bb-serif" style={{ color: "var(--gold-bright)", fontWeight: 700 }}>₪{stats.totalSpent.toLocaleString("he-IL")}</div>
              </div>
            ))}
          </div>
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 26, marginBottom: 10 }}>
          <SectionTitle title="הוצאות" style={{ margin: 0 }} />
          <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={openAdd}><Plus size={15} /> הוצאה חדשה</button>
        </div>
        {periodExpenses.length === 0 ? (
          <EmptyState icon={Receipt} title={month ? "אין הוצאות בחודש הזה" : "אין הוצאות רשומות"} subtitle="הוסיפו הוצאות עסקיות (שכירות, מוצרים, ציוד) כדי לראות רווח נקי אמיתי" />
        ) : (
          <div className="bb-card" style={{ padding: 0 }}>
            {[...periodExpenses].sort((a, b) => b.date.localeCompare(a.date)).map((e) => (
              <div key={e.id} className="bb-row">
                <div style={{ width: 34, height: 34, borderRadius: 10, background: "var(--danger-wash)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <TrendingDown size={15} color="var(--danger)" />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 14 }}>{e.description}</div>
                  <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2 }}>{e.category} · {e.date}</div>
                </div>
                <div style={{ fontWeight: 700, color: "var(--danger)" }}>₪{e.amount}</div>
                <button className="bb-icon-btn" onClick={() => openEdit(e)}><Pencil size={14} /></button>
                <button className="bb-icon-btn" onClick={() => del(e)}><Trash2 size={14} color="var(--danger)" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {modal && (
        <Modal onClose={() => setModal(null)} title={modal === "add" ? "הוצאה חדשה" : "עריכת הוצאה"}>
          <div className={`bb-field ${errors.description ? "error" : ""}`}>
            <label>תיאור</label>
            <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            <FieldError msg={errors.description} />
          </div>
          <div className="bb-field">
            <label>קטגוריה</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              style={{ width: "100%", background: "var(--bg-card)", border: "1.5px solid var(--border)", borderRadius: 10, padding: "12px 14px", color: "var(--cream)", fontFamily: "var(--fb)", fontSize: 15 }}
            >
              {EXPENSE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <div className={`bb-field ${errors.amount ? "error" : ""}`} style={{ flex: 1 }}>
              <label>סכום (₪)</label>
              <input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value.replace(/[^\d.]/g, "") })} inputMode="numeric" />
              <FieldError msg={errors.amount} />
            </div>
            <div className={`bb-field ${errors.date ? "error" : ""}`} style={{ flex: 1 }}>
              <label>תאריך</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              <FieldError msg={errors.date} />
            </div>
          </div>
          <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={save}>שמירה</button>
        </Modal>
      )}
    </div>
  );
}

/* ---------- APPOINTMENTS ---------- */
function AppointmentRow({ appt, compact, onStatusChange, onEdit, onDelete }) {
  const statusLabels = { confirmed: "מאושר", pending: "ממתין", cancelled: "בוטל", done: "הושלם" };
  return (
    <div className={`bb-row st-${appt.status}`}>
      <div className="bb-avatar">{initials(appt.clientName)}</div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontWeight: 700, fontSize: 15.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{appt.clientName}</div>
        <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          <span className="bb-mono-num" style={{ color: "var(--cream)", fontWeight: 600 }}>{appt.time}</span>
          {!compact && (() => { const d = new Date(appt.date + "T12:00"); return ` · ${DOW_HE[d.getDay()]} ${d.getDate()}/${d.getMonth() + 1}`; })()}
          {(appt.duration ?? DEFAULT_APPT_DURATION) !== DEFAULT_APPT_DURATION ? ` · ${appt.duration} דק׳` : ""}
          {appt.status === "done" && appt.paymentMethod ? ` · ${payLabel(appt.paymentMethod)}` : ""}
        </div>
        <div style={{ fontSize: 12.5, color: "var(--muted-dim)", marginTop: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{appt.serviceName}</div>
      </div>
      {onStatusChange ? (
        <select
          value={appt.status}
          onChange={(e) => onStatusChange(appt.id, e.target.value)}
          className={`bb-status-select st-${appt.status}`}
        >
          <option value="pending">ממתין</option>
          <option value="confirmed">מאושר</option>
          <option value="done">הושלם</option>
          <option value="cancelled">בוטל</option>
        </select>
      ) : (
        <span className={`bb-badge ${appt.status}`}>{statusLabels[appt.status]}</span>
      )}
      {onEdit && (
        <button className="bb-icon-btn" onClick={onEdit} title="עריכה מלאה">
          <Pencil size={15} />
        </button>
      )}
      {onDelete && (
        <button className="bb-icon-btn" onClick={onDelete} title="מחיקה לצמיתות">
          <Trash2 size={15} color="var(--danger)" />
        </button>
      )}
    </div>
  );
}

function AppointmentsTab({ onBook, onOpenClient, appointments, setAppointments, services, clients, setClients, weeklyHours, logActivity, pushToast, undoStash }) {
  const [filter, setFilter] = useState("all");
  const [viewMode, setViewMode] = useState("week"); // 'week' (visual calendar) | 'list'
  const [weekOffset, setWeekOffset] = useState(0);
  const [editingAppt, setEditingAppt] = useState(null);
  const sorted = [...appointments].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const filtered = filter === "all" ? sorted : sorted.filter((a) => a.status === filter);

  const [askPay, setAskPay] = useState(null); // appointment waiting for "how was it paid?"

  function updateStatus(id, status) {
    const a = appointments.find((x) => x.id === id);
    if (status === "done" && a && a.status !== "done") { setAskPay(a); return; }
    setAppointments((appts) => appts.map((x) => {
      if (x.id !== id) return x;
      const next = { ...x, status };
      if (status !== "done") delete next.paymentMethod;
      return next;
    }));
    remoteSetAppointmentStatus(id, status);
    logActivity(`סטטוס התור של ${a?.clientName} עודכן ל"${status}"`);
  }

  function confirmPaid(a, method) {
    const updated = { ...a, status: "done", paymentMethod: method, paidAt: Date.now() };
    setAppointments((appts) => appts.map((x) => (x.id === a.id ? updated : x)));
    remoteInsertRow("appointments", updated);
    logActivity(`תשלום אושר: ${a.clientName} · ₪${Number(a.price) || 0} · ${payLabel(method)}`);
    setAskPay(null);
    vibrate(15);
  }

  function saveAppt(updated) {
    setAppointments((appts) => appts.map((a) => (a.id === updated.id ? updated : a)));
    remoteInsertRow("appointments", updated).then((res) => {
      if (!res.ok) pushToast && pushToast(`⚠️ השמירה נכשלה: ${res.reason}`, { type: "danger", duration: 10000 });
    });
    logActivity(`התור של ${updated.clientName} עודכן ידנית (עריכה מלאה)`);
    setEditingAppt(null);
  }

  function deleteAppt(appt) {
    setAppointments((appts) => appts.filter((a) => a.id !== appt.id));
    logActivity(`נמחק תור לצמיתות: ${appt.clientName} · ${appt.date} ${appt.time}`);
    const toastId = pushToast(`התור של ${appt.clientName} נמחק`, { type: "danger", undoable: true });
    if (undoStash) undoStash.current[toastId] = () => setAppointments((appts) => [...appts, appt]);
  }

  return (
    <div style={{ padding: "0 16px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14, gap: 10 }}>
        <div className="bb-view-toggle">
          <button className={viewMode === "week" ? "active" : ""} onClick={() => setViewMode("week")}>
            <CalendarDays size={13} style={{ display: "inline", verticalAlign: "-2px", marginLeft: 4 }} />יומן
          </button>
          <button className={viewMode === "day" ? "active" : ""} onClick={() => setViewMode("day")}>
            <CalendarClock size={13} style={{ display: "inline", verticalAlign: "-2px", marginLeft: 4 }} />יום
          </button>
          <button className={viewMode === "list" ? "active" : ""} onClick={() => setViewMode("list")}>
            <List size={13} style={{ display: "inline", verticalAlign: "-2px", marginLeft: 4 }} />רשימה
          </button>
          <button className={viewMode === "glance" ? "active" : ""} onClick={() => setViewMode("glance")}>
            <Search size={13} style={{ display: "inline", verticalAlign: "-2px", marginLeft: 4 }} />איפה פנוי
          </button>
        </div>
      </div>

      {viewMode === "glance" ? (
        <GlanceView appointments={appointments} onBook={onBook} onOpenClient={onOpenClient} />
      ) : viewMode === "day" ? (
        <DayView
          appointments={appointments}
          weeklyHours={weeklyHours}
          onSelect={(a) => setEditingAppt(a)}
          onCreateAt={(date, time) => onBook({ date, time })}
        />
      ) : viewMode === "week" ? (
        <WeekCalendar
          appointments={appointments}
          weeklyHours={weeklyHours}
          weekOffset={weekOffset}
          setWeekOffset={setWeekOffset}
          onSelect={(a) => setEditingAppt(a)}
          onCreateAt={(date, time) => onBook({ date, time })}
        />
      ) : (
        <>
          <div style={{ display: "flex", gap: 6, marginBottom: 14, overflowX: "auto" }}>
            {["all", "pending", "confirmed", "done", "cancelled"].map((f) => (
              <button
                key={f}
                className={`bb-admin-tab ${filter === f ? "active" : ""}`}
                style={{ border: "1px solid var(--border)" }}
                onClick={() => setFilter(f)}
              >
                {{ all: "הכל", pending: "ממתינים", confirmed: "מאושרים", done: "הושלמו", cancelled: "בוטלו" }[f]}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <EmptyState icon={CalendarClock} title="אין תורים להצגה" subtitle="נסו לשנות את הסינון או קבעו תור חדש ללקוח" />
          ) : (
            <div className="bb-card" style={{ padding: 0 }}>
              {filtered.map((a) => (
                <AppointmentRow key={a.id} appt={a} onStatusChange={updateStatus} onEdit={() => setEditingAppt(a)} onDelete={() => deleteAppt(a)} />
              ))}
            </div>
          )}
        </>
      )}

      {editingAppt && (
        <EditAppointmentModal appt={editingAppt} services={services} clients={clients} onSave={saveAppt} onClose={() => setEditingAppt(null)} />
      )}
      {askPay && <PayMethodModal appt={askPay} onPick={(m) => confirmPaid(askPay, m)} onClose={() => setAskPay(null)} />}
    </div>
  );
}

/* ---------- WEEKLY VISUAL CALENDAR — days across, hours down, appointment
   blocks positioned to scale. The at-a-glance view of the barber's week. ---------- */
const WEEK_STATUS_COLORS = {
  confirmed: { bg: "var(--success-wash)", border: "var(--success)", text: "var(--success)" },
  pending: { bg: "var(--warning-wash)", border: "var(--warning)", text: "var(--warning)" },
  done: { bg: "var(--done-wash, var(--gold-wash))", border: "var(--done, var(--gold))", text: "var(--done, var(--gold-bright))" },
  cancelled: { bg: "var(--danger-wash)", border: "var(--danger)", text: "var(--danger)" },
};

function WeekCalendar({ appointments, weeklyHours, weekOffset, setWeekOffset, onSelect, onCreateAt }) {
  const start = weekStart(weekOffset);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d;
  });
  const weekKeys = days.map(fmtDateKey);
  const weekAppts = appointments.filter((a) => weekKeys.includes(a.date) && a.status !== "cancelled");

  // visible hour range: only the hours this week actually uses (1h margin each side),
  // so 20-min appointments get real height. An empty week falls back to opening hours.
  let minHour = 24, maxHour = 0;
  weekAppts.forEach((a) => {
    const s = timeToMinutes(a.time);
    const e = s + (Number(a.duration) || DEFAULT_APPT_DURATION);
    minHour = Math.min(minHour, Math.floor(s / 60) - 1);
    maxHour = Math.max(maxHour, Math.ceil(e / 60) + 1);
  });
  if (!weekAppts.length) {
    Object.values(weeklyHours || {}).forEach((h) => {
      if (h && !h.closed) {
        minHour = Math.min(minHour, Math.floor(timeToMinutes(h.open) / 60));
        maxHour = Math.max(maxHour, Math.ceil(timeToMinutes(h.close) / 60));
      }
    });
  }
  if (minHour >= maxHour) { minHour = 8; maxHour = 21; }
  minHour = Math.max(0, minHour);
  maxHour = Math.min(24, Math.max(maxHour, minHour + 4)); // at least 4 hours visible
  const hours = Array.from({ length: maxHour - minHour }, (_, i) => minHour + i);
  const gridStartMin = minHour * 60;

  // fit the whole week on one screen: hour height is computed from the space
  // left below the grid's top edge, so nothing needs scrolling on a phone
  const gridRef = useRef(null);
  const [hourPx, setHourPx] = useState(40);
  useEffect(() => {
    function fit() {
      const el = gridRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const avail = window.innerHeight - top - 44 - 34; // day header row + legend/margin
      const px = Math.floor(avail / Math.max(hours.length, 1));
      // 60px/hour = 20px per 20-min appointment: enough for one clear line.
      // If the week is too long to fit, the grid scrolls a bit instead of stacking names.
      setHourPx(Math.max(60, Math.min(80, px)));
    }
    fit();
    window.addEventListener("resize", fit);
    window.addEventListener("orientationchange", fit);
    return () => { window.removeEventListener("resize", fit); window.removeEventListener("orientationchange", fit); };
  }, [hours.length]);
  const HOUR_PX = hourPx;

  const todayKey = fmtDateKey(new Date());
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowInRange = nowMin >= gridStartMin && nowMin <= maxHour * 60;

  const rangeLabel = `${days[0].getDate()}/${days[0].getMonth() + 1} – ${days[6].getDate()}/${days[6].getMonth() + 1}`;

  // closed days with no appointments shrink to a thin strip so working days get the width
  const isNarrow = (d) => weeklyHours[d.getDay()]?.closed && !weekAppts.some((a) => a.date === fmtDateKey(d));
  const cols = "30px " + days.map((d) => (isNarrow(d) ? "18px" : "minmax(0, 1fr)")).join(" ");

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
        <button className="bb-icon-btn" onClick={() => setWeekOffset(weekOffset + 1)} title="שבוע הבא">
          <ChevronLeft size={18} className="bb-rtl-flip" />
        </button>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 14.5, fontWeight: 700 }}>{rangeLabel}</span>
          <span style={{ fontSize: 11.5, color: "var(--muted)" }}>{weekAppts.length} תורים</span>
          {weekOffset !== 0 && (
            <button className="bb-btn bb-btn-ghost bb-btn-sm" style={{ padding: "4px 10px", fontSize: 11.5 }} onClick={() => setWeekOffset(0)}>
              היום
            </button>
          )}
        </div>
        <button className="bb-icon-btn" onClick={() => setWeekOffset(weekOffset - 1)} title="שבוע קודם">
          <ChevronRight size={18} className="bb-rtl-flip" />
        </button>
      </div>

      <div className="bb-card" style={{ padding: 0, overflow: "hidden" }}>
        <div style={{ display: "grid", gridTemplateColumns: cols }}>
          {/* header row */}
          <div style={{ borderBottom: "1px solid var(--border)" }} />
          {days.map((d) => {
            const isToday = fmtDateKey(d) === todayKey;
            const closed = weeklyHours[d.getDay()]?.closed;
            const narrow = isNarrow(d);
            return (
              <div key={fmtDateKey(d)} style={{ textAlign: "center", padding: "6px 0", borderBottom: "1px solid var(--border)", borderRight: "1px solid var(--border)", background: isToday ? "var(--gold-wash)" : "transparent", opacity: closed ? 0.45 : 1, minWidth: 0 }}>
                <div style={{ fontSize: narrow ? 9 : 10.5, color: isToday ? "var(--gold-bright)" : "var(--muted)" }}>{narrow ? DOW_HE[d.getDay()].slice(0, 1) : DOW_HE[d.getDay()]}</div>
                {!narrow && <div style={{ fontSize: 14, fontWeight: 700, color: isToday ? "var(--gold-bright)" : "var(--cream)" }}>{d.getDate()}</div>}
              </div>
            );
          })}

          {/* time gutter */}
          <div ref={gridRef} style={{ position: "relative", height: hours.length * HOUR_PX }}>
            {hours.map((h, i) => (
              <div key={h} className="bb-mono-num" style={{ position: "absolute", top: i * HOUR_PX - (i === 0 ? 0 : 6), left: 0, right: 3, textAlign: "left", fontSize: 9.5, color: "var(--muted-dim)", direction: "ltr" }}>
                {String(h).padStart(2, "0")}
              </div>
            ))}
          </div>

          {/* day columns */}
          {days.map((d) => {
            const key = fmtDateKey(d);
            const isToday = key === todayKey;
            const closed = weeklyHours[d.getDay()]?.closed;
            const dayAppts = weekAppts.filter((a) => a.date === key);
            return (
              <div key={key}
                onClick={(e) => {
                  if (!onCreateAt) return;
                  const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                  let mins = gridStartMin + Math.floor(((y / HOUR_PX) * 60) / SLOT_MINUTES) * SLOT_MINUTES;
                  mins = Math.max(gridStartMin, Math.min(mins, maxHour * 60 - SLOT_MINUTES));
                  const t = `${String(Math.floor(mins / 60)).padStart(2, "0")}:${String(mins % 60).padStart(2, "0")}`;
                  vibrate(10);
                  onCreateAt(key, t);
                }}
                className="bb-wk-col"
                style={{ position: "relative", minWidth: 0, height: hours.length * HOUR_PX, borderRight: "1px solid var(--border)", cursor: onCreateAt ? "copy" : "default", background: closed ? "repeating-linear-gradient(45deg, transparent, transparent 6px, var(--bg-elevated) 6px, var(--bg-elevated) 8px)" : isToday ? "rgba(198,161,91,0.03)" : "transparent" }}>
                {hours.map((h, i) => (
                  <div key={h} style={{ position: "absolute", top: i * HOUR_PX, left: 0, right: 0, borderTop: "1px solid var(--border)", opacity: 0.5 }} />
                ))}
                {isToday && nowInRange && (
                  <div style={{ position: "absolute", top: ((nowMin - gridStartMin) / 60) * HOUR_PX, left: 0, right: 0, height: 1.5, background: "var(--danger)", zIndex: 3 }}>
                    <div style={{ position: "absolute", right: -3, top: -2.5, width: 6, height: 6, borderRadius: "50%", background: "var(--danger)" }} />
                  </div>
                )}
                {dayAppts.map((a) => {
                  const startMin = timeToMinutes(a.time);
                  const dur = Number(a.duration) || DEFAULT_APPT_DURATION;
                  const top = ((startMin - gridStartMin) / 60) * HOUR_PX + 1;
                  const height = Math.max((dur / 60) * HOUR_PX - 2, 14); // 2px gap: back-to-back appointments never touch
                  const c = WEEK_STATUS_COLORS[a.status] || WEEK_STATUS_COLORS.confirmed;
                  return (
                    <div
                      key={a.id}
                      onClick={(e) => { e.stopPropagation(); onSelect(a); }}
                      title={`${a.clientName} · ${a.serviceName} · ${a.time}`}
                      style={{
                        position: "absolute", top, right: 1, left: 1, height,
                        background: c.bg, borderRight: `3px solid ${c.border}`, borderRadius: 5,
                        padding: "0 4px", cursor: "pointer", overflow: "hidden", zIndex: 2,
                        display: "flex", alignItems: "center", gap: 4, whiteSpace: "nowrap",
                      }}
                    >
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: c.text, overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
                        {(a.clientName || "").trim().split(/\s+/)[0]}
                      </span>
                      <span className="bb-mono-num bb-wk-time" style={{ fontSize: 10.5, color: "var(--muted)", flexShrink: 0, marginInlineStart: "auto" }}>
                        {a.time}
                      </span>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {onCreateAt && (
        <div style={{ textAlign: "center", fontSize: 11, color: "var(--muted-dim)", marginTop: 6 }}>לחיצה על מקום ריק ביומן = תור חדש באותה שעה</div>
      )}
      <div style={{ display: "flex", gap: 14, marginTop: 6, flexWrap: "wrap", justifyContent: "center" }}>
        {Object.entries({ confirmed: "מאושר", pending: "ממתין", done: "הושלם" }).map(([s, label]) => (
          <span key={s} style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 11, color: "var(--muted)" }}>
            <span style={{ width: 9, height: 9, borderRadius: 3, background: WEEK_STATUS_COLORS[s].border }} /> {label}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ---------- DAY VIEW — one day, big hour rail, tappable free slots, swipe between days ---------- */
function DayView({ appointments, weeklyHours, onSelect, onCreateAt }) {
  const isOpen = (d) => !weeklyHours?.[d.getDay()]?.closed;
  const startDay = (() => {
    const d = new Date(); d.setHours(0, 0, 0, 0);
    for (let i = 0; i < 14; i++) { if (isOpen(d)) return d; d.setDate(d.getDate() + 1); }
    return new Date();
  })();
  const [day, setDay] = useState(startDay);
  const touch = useRef(null);
  const [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 60000); return () => clearInterval(t); }, []);

  const key = fmtDateKey(day);
  const todayKey = fmtDateKey(new Date());
  const hours = weeklyHours?.[day.getDay()] || { open: "09:00", close: "20:00", closed: false };
  const dayAppts = appointments
    .filter((a) => a.date === key && a.status !== "cancelled")
    .sort((a, b) => a.time.localeCompare(b.time));
  const expected = dayAppts.reduce((s2, a) => s2 + (Number(a.price) || 0), 0);

  // step to the previous / next open day
  function step(dir) {
    const d = new Date(day);
    for (let i = 0; i < 14; i++) {
      d.setDate(d.getDate() + dir);
      if (isOpen(d) || appointments.some((a) => a.date === fmtDateKey(d) && a.status !== "cancelled")) { setDay(new Date(d)); vibrate(8); return; }
    }
  }

  // week strip (Sun..Sat) around the selected day
  const weekStart = new Date(day); weekStart.setDate(day.getDate() - day.getDay());
  const strip = Array.from({ length: 7 }, (_, i) => { const d = new Date(weekStart); d.setDate(weekStart.getDate() + i); return d; });

  // timeline: opening hours, widened to any appointment outside them
  let startMin = hours.closed ? 9 * 60 : timeToMinutes(hours.open);
  let endMin = hours.closed ? 20 * 60 : timeToMinutes(hours.close);
  dayAppts.forEach((a) => {
    const s0 = timeToMinutes(a.time);
    startMin = Math.min(startMin, Math.floor(s0 / SLOT_MINUTES) * SLOT_MINUTES);
    endMin = Math.max(endMin, s0 + (Number(a.duration) || DEFAULT_APPT_DURATION));
  });
  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const isToday = key === todayKey;
  const isPastDay = key < todayKey;

  // build the rows: appointment cards + free 20-min slots (future only)
  const items = [];
  let t = startMin;
  while (t < endMin) {
    const appt = dayAppts.find((a) => { const s0 = timeToMinutes(a.time); return s0 >= t && s0 < t + SLOT_MINUTES; });
    if (appt) {
      const s0 = timeToMinutes(appt.time);
      items.push({ kind: "appt", at: s0, appt });
      t = Math.max(t + SLOT_MINUTES, Math.ceil((s0 + (Number(appt.duration) || DEFAULT_APPT_DURATION)) / SLOT_MINUTES) * SLOT_MINUTES);
      continue;
    }
    const covered = dayAppts.some((a) => { const s0 = timeToMinutes(a.time); return s0 < t && s0 + (Number(a.duration) || DEFAULT_APPT_DURATION) > t; });
    if (!covered && !hours.closed && !isPastDay && !(isToday && t + SLOT_MINUTES <= nowMin)) items.push({ kind: "free", at: t });
    t += SLOT_MINUTES;
  }
  const byHour = {};
  items.forEach((it) => { const h = Math.floor(it.at / 60); (byHour[h] = byHour[h] || []).push(it); });
  const hourKeys = Object.keys(byHour).map(Number).sort((a, b) => a - b);
  const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const ST = WEEK_STATUS_COLORS;
  const stLabel = { pending: "ממתין", confirmed: "מאושר", done: "הושלם" };

  return (
    <div
      onTouchStart={(e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        touch.current = null;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1); // swipe left = next day
      }}
    >
      {/* header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
        <button className="bb-icon-btn" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }} onClick={() => step(-1)} aria-label="יום קודם">
          <ChevronRight size={18} />
        </button>
        <div style={{ textAlign: "center" }}>
          <div style={{ fontSize: 18, fontWeight: 800 }}>
            {isToday ? "היום · " : ""}יום {DOW_FULL_HE[day.getDay()]}, {day.getDate()}/{day.getMonth() + 1}
          </div>
          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
            {hours.closed && !dayAppts.length ? "המספרה סגורה" : `${dayAppts.length} תורים · ₪${expected.toLocaleString("he-IL")} צפוי`}
          </div>
        </div>
        <button className="bb-icon-btn" style={{ background: "var(--bg-card)", border: "1px solid var(--border)" }} onClick={() => step(1)} aria-label="יום הבא">
          <ChevronLeft size={18} />
        </button>
      </div>

      {/* week strip */}
      <div style={{ display: "flex", gap: 4, marginBottom: 14 }}>
        {strip.map((d) => {
          const k = fmtDateKey(d);
          const on = k === key;
          const open = isOpen(d);
          const has = appointments.some((a) => a.date === k && a.status !== "cancelled");
          return (
            <button key={k} onClick={() => setDay(new Date(d))}
              style={{
                flex: 1, border: "none", cursor: "pointer", borderRadius: 12, padding: "7px 0", fontFamily: "var(--fb)",
                background: on ? "var(--gold)" : "transparent", color: on ? "var(--on-gold)" : "var(--muted)",
                opacity: !open && !has && !on ? 0.4 : 1,
              }}>
              <div style={{ fontSize: 12 }}>{DOW_HE[d.getDay()]}</div>
              <div style={{ fontSize: 16, fontWeight: 800, color: on ? "var(--on-gold)" : k === todayKey ? "var(--accent-2)" : "var(--cream)" }}>{d.getDate()}</div>
              <div style={{ width: 5, height: 5, borderRadius: "50%", margin: "2px auto 0", background: has ? (on ? "var(--on-gold)" : "var(--gold)") : "transparent" }} />
            </button>
          );
        })}
      </div>

      {/* timeline */}
      {hourKeys.length === 0 ? (
        <EmptyState icon={CalendarDays} title={hours.closed ? "המספרה סגורה ביום הזה" : "אין תורים ואין שעות פנויות"} subtitle="החליקו או לחצו על החצים כדי לעבור יום" />
      ) : (
        <div>
          {hourKeys.map((h) => (
            <div key={h} style={{ display: "flex", gap: 10, minHeight: 44 }}>
              <div className="bb-mono-num" style={{ width: 42, fontSize: 12.5, fontWeight: 700, color: "var(--muted-dim)", paddingTop: 6, direction: "ltr", textAlign: "center", flexShrink: 0 }}>
                {String(h).padStart(2, "0")}:00
              </div>
              <div style={{ flex: 1, minWidth: 0, borderTop: "1px solid var(--border)", padding: "5px 0", display: "flex", flexDirection: "column", gap: 5 }}>
                {byHour[h].map((it, idx) => {
                  const showNow = isToday && nowMin >= it.at && (idx === byHour[h].length - 1 || nowMin < byHour[h][idx + 1].at) && Math.floor(nowMin / 60) === h;
                  const nowLine = showNow ? (
                    <div key={"now" + it.at} style={{ height: 2, background: "var(--danger)", position: "relative", margin: "1px 0" }}>
                      <span style={{ position: "absolute", right: -5, top: -4, width: 10, height: 10, borderRadius: "50%", background: "var(--danger)" }} />
                    </div>
                  ) : null;
                  if (it.kind === "free") {
                    return (
                      <React.Fragment key={"f" + it.at}>
                        <button onClick={() => { vibrate(10); onCreateAt(key, hhmm(it.at)); }}
                          style={{ border: "1.5px dashed var(--border-light)", background: "transparent", borderRadius: 12, padding: "9px 12px", fontFamily: "var(--fb)", fontSize: 13.5, fontWeight: 600, color: "var(--muted)", textAlign: "start", cursor: "pointer", display: "flex", alignItems: "center", gap: 6 }}>
                          <Plus size={15} /> <span className="bb-mono-num">{hhmm(it.at)}</span> פנוי
                        </button>
                        {nowLine}
                      </React.Fragment>
                    );
                  }
                  const a = it.appt;
                  const c = ST[a.status] || ST.confirmed;
                  const dur = Number(a.duration) || DEFAULT_APPT_DURATION;
                  return (
                    <React.Fragment key={a.id}>
                      <div onClick={() => onSelect(a)}
                        style={{ background: c.bg, borderInlineStart: `4px solid ${c.border}`, borderRadius: 12, padding: "9px 12px", cursor: "pointer", display: "flex", alignItems: "center", gap: 10, minHeight: 50 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.clientName}</div>
                          <div style={{ fontSize: 12.5, color: "var(--muted)" }}>
                            <span className="bb-mono-num">{a.time}</span>
                            {dur !== DEFAULT_APPT_DURATION ? ` · ${dur} דק׳` : ""}
                            {a.status === "done" && a.paymentMethod ? ` · ${payLabel(a.paymentMethod)} ✓` : ""}
                          </div>
                        </div>
                        <span className={`bb-badge ${a.status}`} style={{ flexShrink: 0 }}>{stLabel[a.status] || a.status}</span>
                      </div>
                      {nowLine}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      <div style={{ textAlign: "center", fontSize: 12, color: "var(--muted-dim)", marginTop: 10 }}>החלקה לצדדים = יום קודם / הבא · לחיצה על "פנוי" = תור חדש</div>
    </div>
  );
}

/* ---------- FULL MANUAL EDIT — every field on an appointment, one button away ---------- */
function EditAppointmentModal({ appt, initial = null, services, clients = [], onSave, onClose }) {
  const isCreate = !appt;
  const [selectedClientId, setSelectedClientId] = useState("");
  const defaultSvc = services.find((s) => (s.name || "").trim() === "תספורת גבר") || services[0];
  const [form, setForm] = useState({
    clientName: appt?.clientName || "",
    phone: appt?.phone || "",
    serviceId: appt?.serviceId || defaultSvc?.id || "",
    date: appt?.date || initial?.date || fmtDateKey(defaultWorkDate()),
    time: appt?.time || initial?.time || "10:00",
    duration: appt?.duration ?? DEFAULT_APPT_DURATION,
    price: appt?.price ?? (defaultSvc?.price ?? 0),
    status: appt?.status || "confirmed",
    paymentMethod: appt?.paymentMethod || "",
  });
  const [errors, setErrors] = useState({});
  const [showSuggest, setShowSuggest] = useState(false);

  // autocomplete: clients whose first name (or any later word) starts with what was typed
  const nameQuery = form.clientName.trim();
  const nameSuggestions = isCreate && nameQuery
    ? clients
        .map((c) => {
          const n = (c.name || "").trim();
          const rank = n.startsWith(nameQuery) ? 0 : n.split(/\s+/).some((w) => w.startsWith(nameQuery)) ? 1 : -1;
          return { c, rank };
        })
        .filter((x) => x.rank >= 0 && x.c.name.trim() !== nameQuery)
        .sort((a, b) => a.rank - b.rank || a.c.name.localeCompare(b.c.name, "he"))
        .map((x) => x.c)
    : [];

  function pickExistingClient(id) {
    setSelectedClientId(id);
    const c = clients.find((x) => x.id === id);
    if (c) setForm((f) => ({ ...f, clientName: c.name, phone: c.phone || "", duration: c.defaultDuration || DEFAULT_APPT_DURATION }));
  }

  function save() {
    const v = validateAppointment(form);
    if (form.status === "done" && !form.paymentMethod) v.paymentMethod = "בחרו איך שולם";
    setErrors(v);
    if (Object.keys(v).length) return;
    const service = services.find((s) => s.id === form.serviceId) || services.find((s) => s.id === appt?.serviceId);
    const payload = {
      clientName: form.clientName.trim(),
      phone: form.phone.trim(),
      serviceId: form.serviceId,
      serviceName: service?.name || appt?.serviceName || "",
      date: form.date,
      time: form.time,
      duration: Number(form.duration),
      price: Number(form.price),
      status: form.status,
    };
    if (form.status === "done") {
      payload.paymentMethod = form.paymentMethod;
      if (appt?.status !== "done" || !appt?.paidAt) payload.paidAt = Date.now();
    }
    const base = isCreate ? { ...payload, existingClientId: selectedClientId || null } : { ...appt, ...payload };
    if (form.status !== "done") { delete base.paymentMethod; delete base.paidAt; }
    onSave(base);
  }

  return (
    <Modal title={isCreate ? "קביעת תור ללקוח" : "עריכת תור — גישה מלאה"} onClose={onClose}>
      {isCreate && clients.length > 0 && (
        <div className="bb-field">
          <label>בחירת לקוח קיים (אופציונלי)</label>
          <select
            value={selectedClientId}
            onChange={(e) => pickExistingClient(e.target.value)}
            style={{ width: "100%", background: "var(--bg-card)", border: "1.5px solid var(--border)", borderRadius: 10, padding: "12px 14px", color: "var(--cream)", fontFamily: "var(--fb)", fontSize: 15 }}
          >
            <option value="">— לקוח חדש —</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : " · ללא טלפון"}</option>)}
          </select>
        </div>
      )}
      <div className={`bb-field ${errors.clientName ? "error" : ""}`}>
        <label>שם הלקוח</label>
        <input
          value={form.clientName}
          autoComplete="off"
          onChange={(e) => {
            setForm({ ...form, clientName: e.target.value });
            if (isCreate) { setSelectedClientId(""); setShowSuggest(true); }
          }}
          onFocus={() => isCreate && setShowSuggest(true)}
          onBlur={() => setTimeout(() => setShowSuggest(false), 150)}
        />
        {showSuggest && nameSuggestions.length > 0 && (
          <div style={{ marginTop: 6, background: "var(--bg-card)", border: "1.5px solid var(--border)", borderRadius: 10, maxHeight: 220, overflowY: "auto", WebkitOverflowScrolling: "touch" }}>
            <div style={{ fontSize: 12, color: "var(--muted)", padding: "6px 12px 2px" }}>{nameSuggestions.length} לקוחות נמצאו</div>
            {nameSuggestions.map((c) => (
              <div
                key={c.id}
                onMouseDown={(e) => { e.preventDefault(); pickExistingClient(c.id); setShowSuggest(false); }}
                style={{ padding: "10px 12px", cursor: "pointer", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "space-between", gap: 8 }}
              >
                <span style={{ fontWeight: 700, color: "var(--cream)" }}>{c.name}</span>
                {c.phone && <span style={{ fontSize: 12, color: "var(--muted)", direction: "ltr" }}>{c.phone}</span>}
              </div>
            ))}
          </div>
        )}
        <FieldError msg={errors.clientName} />
      </div>
      <div className={`bb-field ${errors.phone ? "error" : ""}`}>
        <label>טלפון (רשות)</label>
        <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" />
        <FieldError msg={errors.phone} />
      </div>
      <div className="bb-field">
        <label>שירות</label>
        <select
          value={form.serviceId}
          onChange={(e) => {
            const svc = services.find((s) => s.id === e.target.value);
            setForm({ ...form, serviceId: e.target.value, price: isCreate ? (svc?.price ?? form.price) : form.price });
          }}
          style={{ width: "100%", background: "var(--bg-card)", border: "1.5px solid var(--border)", borderRadius: 10, padding: "12px 14px", color: "var(--cream)", fontFamily: "var(--fb)", fontSize: 15 }}
        >
          {services.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <div className={`bb-field ${errors.date ? "error" : ""}`} style={{ flex: 1 }}>
          <label>תאריך</label>
          <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          <FieldError msg={errors.date} />
        </div>
        <div className={`bb-field ${errors.time ? "error" : ""}`} style={{ flex: 1 }}>
          <label>שעה (24 שעות)</label>
          <Time24Input value={form.time} onChange={(v) => setForm({ ...form, time: v })} />
          <FieldError msg={errors.time} />
        </div>
      </div>
      <div style={{ display: "flex", gap: 10 }}>
        <div className={`bb-field ${errors.duration ? "error" : ""}`} style={{ flex: 1 }}>
          <label>אורך תור (דק׳)</label>
          <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value.replace(/\D/g, "") })} inputMode="numeric" />
          <FieldError msg={errors.duration} />
        </div>
        <div className={`bb-field ${errors.price ? "error" : ""}`} style={{ flex: 1 }}>
          <label>תשלום (₪)</label>
          <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value.replace(/[^\d.]/g, "") })} inputMode="numeric" />
          <FieldError msg={errors.price} />
        </div>
      </div>
      <div className="bb-field">
        <label>סטטוס</label>
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
          style={{ width: "100%", background: "var(--bg-card)", border: "1.5px solid var(--border)", borderRadius: 10, padding: "12px 14px", color: "var(--cream)", fontFamily: "var(--fb)", fontSize: 15 }}
        >
          <option value="pending">ממתין</option>
          <option value="confirmed">מאושר</option>
          <option value="done">הושלם</option>
          <option value="cancelled">בוטל</option>
        </select>
      </div>
      {form.status === "done" && (
        <div className="bb-field" style={{ background: "var(--success-wash)", borderRadius: 12, padding: 12 }}>
          <label style={{ fontWeight: 700 }}>איך שולם?</label>
          <PayMethodButtons size="sm" value={form.paymentMethod} onPick={(m) => setForm({ ...form, paymentMethod: m })} />
          <FieldError msg={errors.paymentMethod} />
        </div>
      )}
      <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={save}>{isCreate ? "קביעת תור" : "שמירת שינויים"}</button>
    </Modal>
  );
}

/* ---------- QUICK BOOKING — one screen, no scrolling: client, day, time, done.
   Service, status and phone keep their defaults; the full form is still there when editing. ---------- */
const WORK_DAYS = [2, 5]; // Tuesday, Friday
// hours offered in the quick booking screen only (clients still see the hours from the "hours" tab)
const quickHours = (dow) => (dow === 5 ? { open: "10:00", close: "15:00" } : { open: "17:00", close: "21:00" });

function defaultQuickDate() {
  const d = defaultWorkDate();
  const now = new Date();
  const dayIsOver = fmtDateKey(d) === fmtDateKey(now)
    && now.getHours() * 60 + now.getMinutes() >= timeToMinutes(quickHours(d.getDay()).close);
  if (dayIsOver) do { d.setDate(d.getDate() + 1); } while (!WORK_DAYS.includes(d.getDay()));
  return d;
}

/* ---------- BOOKING IN ONE SENTENCE — "דני שישי 12", "תור ליוסי מחר בחמש וחצי" ---------- */
const DAY_WORDS = { "ראשון": 0, "שני": 1, "שלישי": 2, "רביעי": 3, "חמישי": 4, "שישי": 5, "שבת": 6, "א'": 0, "ב'": 1, "ג'": 2, "ד'": 3, "ה'": 4, "ו'": 5 };
const HOUR_WORDS = { "אחת": 1, "שתיים": 2, "שתים": 2, "שלוש": 3, "ארבע": 4, "חמש": 5, "שש": 6, "שבע": 7, "שמונה": 8, "תשע": 9, "עשר": 10 };
const MINUTE_WORDS = { "וחצי": 30, "ורבע": 15, "ועשרה": 10, "ועשרים": 20, "וארבעים": 40, "וחמישים": 50 };

// returns { name, date, minutes } with nulls for whatever the text doesn't say
function parseBooking(text, now) {
  const words = text.replace(/[׳`’]/g, "'").replace(/[,?!]/g, " ").replace(/־|–/g, "-").trim().split(/\s+/).filter(Boolean);
  const used = new Set();
  const bare = (w) => w.replace(/^[בל]-?(?=.)/, ""); // "בשישי", "ל-12"
  const day0 = new Date(now); day0.setHours(12, 0, 0, 0);
  const plus = (n) => { const d = new Date(day0); d.setDate(d.getDate() + n); return d; };
  let date = null, weekday = false, hour = null, mins = 0, period = "";

  // dates: 25/12, 25/12/26
  words.forEach((w, i) => {
    const m = bare(w).match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
    if (date || !m || +m[1] < 1 || +m[1] > 31 || +m[2] < 1 || +m[2] > 12) return;
    const y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : now.getFullYear();
    let d = new Date(y, +m[2] - 1, +m[1], 12);
    if (!m[3] && d < plus(-1)) d = new Date(y + 1, +m[2] - 1, +m[1], 12);
    if (d.getDate() !== +m[1]) return;
    date = d; used.add(i);
  });
  // today / tomorrow / weekdays. the last weekday wins, so a first name like "שני" survives
  if (!date) for (let i = words.length - 1; i >= 0 && !date; i--) {
    const w = bare(words[i]);
    const n = { "היום": 0, "מחר": 1, "מחרתיים": 2 }[words[i]] ?? { "היום": 0, "מחר": 1, "מחרתיים": 2 }[w];
    if (n !== undefined) { date = plus(n); used.add(i); break; }
    if (DAY_WORDS[w] !== undefined && (i > 0 || w !== words[i])) {
      date = plus((DAY_WORDS[w] - now.getDay() + 7) % 7); weekday = true; used.add(i);
      if (i > 0 && /^(ביום|יום|ליום)$/.test(words[i - 1])) used.add(i - 1);
      if (/^(הבא|הבאה)$/.test(words[i + 1] || "")) { date.setDate(date.getDate() + 7); used.add(i + 1); }
    }
  }
  if (date) words.forEach((w, i) => { // "עוד שבוע", "בעוד שבועיים"
    if (used.has(i) || !/^ב?עוד$/.test(w)) return;
    const n = { "שבוע": 7, "שבועיים": 14 }[words[i + 1]];
    if (n) { date.setDate(date.getDate() + n); used.add(i); used.add(i + 1); }
  });
  else words.forEach((w, i) => {
    const n = /^ב?עוד$/.test(w) ? { "שבוע": 7, "שבועיים": 14 }[words[i + 1]] : 0;
    if (!date && n) { date = plus(n); used.add(i); used.add(i + 1); }
  });

  words.forEach((w, i) => { if (/^ב?(בוקר|צהריים|צהרים|ערב|לילה)$/.test(w) && w.startsWith("ב")) { period = w; used.add(i); } });

  // the hour: 12:20, 12.20, 1220, 12, or a word
  for (let i = 0; i < words.length && hour === null; i++) {
    if (used.has(i)) continue;
    const w = bare(words[i]);
    const m = w.match(/^(\d{1,2})[:.](\d{2})$/) || w.match(/^(\d{1,2})(\d{2})$/);
    if (m && +m[1] < 24 && +m[2] < 60) { hour = +m[1]; mins = +m[2]; used.add(i); }
    else if (/^\d{1,2}$/.test(w) && +w >= 1 && +w <= 23) { hour = +w; used.add(i); }
    else if (HOUR_WORDS[w] !== undefined && (date || w !== words[i])) {
      hour = HOUR_WORDS[w]; used.add(i);
      if (/^עשרה$/.test(words[i + 1] || "") && hour <= 2) { hour += 10; used.add(i + 1); }
    } else continue;
    if (/^בשעה$/.test(words[i - 1] || "")) used.add(i - 1);
    let j = i + 1;
    while (used.has(j)) j++;
    const mw = words[j] || "";
    if (MINUTE_WORDS[mw] !== undefined) { mins = MINUTE_WORDS[mw]; used.add(j); }
    else if (/^ו-?\d{1,2}$/.test(mw) && +mw.replace(/\D/g, "") < 60) { mins = +mw.replace(/\D/g, ""); used.add(j); }
  }

  if (!date && hour === null) return null;
  const rest = words.filter((_, i) => !used.has(i)).filter((w, i) => !(i === 0 && /^(תור|תקבע|תקבעי|קבע|לקבוע|תרשום|לרשום)$/.test(w)));
  if (rest[0] === "תור") rest.shift();
  while (rest.length && /^(ביום|יום|בשעה|ב|ל|-)$/.test(rest[rest.length - 1])) rest.pop();

  let minutes = null;
  if (hour !== null) {
    const dow = (date || now).getDay();
    if (/בוקר/.test(period)) { /* as said */ }
    else if (/ערב|לילה|צהר/.test(period)) { if (hour < 12 && !(/צהר/.test(period) && hour > 9)) hour += 12; }
    else if (hour < 8 || (hour < 10 && date && dow !== 5)) hour += 12; // "5" is the afternoon, "8" is morning only on Friday
    minutes = hour * 60 + mins;
  }
  if (weekday && date && date.toDateString() === now.toDateString() && minutes !== null && minutes <= now.getHours() * 60 + now.getMinutes()) date.setDate(date.getDate() + 7);
  return { name: rest.join(" "), date, minutes };
}

function QuickBookModal({ initial = null, services, clients = [], appointments = [], onSave, onClose }) {
  const svc = services.find((s) => (s.name || "").trim() === "תספורת גבר") || services[0];
  const [name, setName] = useState(initial?.client?.name || "");
  const [clientId, setClientId] = useState(initial?.client?.id || "");
  const [date, setDate] = useState(initial?.date || fmtDateKey(defaultQuickDate()));
  const [pickedTime, setPickedTime] = useState(initial?.time || ""); // "" = first free slot of the day
  const [customTime, setCustomTime] = useState(false);
  const [duration, setDuration] = useState(initial?.client?.defaultDuration || DEFAULT_APPT_DURATION);
  const [price, setPrice] = useState(svc?.price ?? 0);
  const [errors, setErrors] = useState({});
  const nameRef = useRef(null);

  const dayName = (key) => {
    const d = new Date(`${key}T00:00:00`);
    return { dow: key === fmtDateKey(new Date()) ? "היום" : DOW_HE[d.getDay()], dm: `${d.getDate()}/${d.getMonth() + 1}` };
  };
  const quickDays = nextNDays(15).filter((d) => WORK_DAYS.includes(d.getDay())).slice(0, 4).map(fmtDateKey);
  const isOtherDay = !quickDays.includes(date);
  const [note, setNote] = useState(""); // why the time isn't exactly what was asked

  // free slots of the chosen day, long enough for this appointment
  const dayAppts = appointments.filter((a) => a.date === date && a.status !== "cancelled");
  const dur = Number(duration) || DEFAULT_APPT_DURATION;
  const isTaken = (t, list = dayAppts) => {
    const from = timeToMinutes(t);
    return list.some((a) => {
      const s0 = timeToMinutes(a.time);
      return s0 < from + dur && s0 + (Number(a.duration) || DEFAULT_APPT_DURATION) > from;
    });
  };
  const now = new Date();
  const slotsOf = (key) => {
    const h = quickHours(new Date(`${key}T00:00:00`).getDay());
    return genSlots(h.open, h.close).filter((t) => key !== fmtDateKey(now) || timeToMinutes(t) + SLOT_MINUTES > now.getHours() * 60 + now.getMinutes());
  };
  const slots = slotsOf(date);
  const time = pickedTime || slots.find((t) => !isTaken(t)) || "";
  const showCustom = customTime || (pickedTime && !slots.includes(pickedTime));

  // one-tap chips: the most frequent clients, or whoever matches what was typed
  // the name field also understands a whole sentence: "דני שישי 12"
  const typed = normName(name);
  const isKnownName = !!typed && clients.some((c) => normName(c.name).startsWith(typed));
  const said = !clientId && typed && !isKnownName ? parseBooking(name, now) : null;
  const matches = (c, x) => { const n = (c.name || "").trim(); return n.startsWith(x) ? 0 : n.split(/\s+/).some((w) => w.startsWith(x)) ? 1 : -1; };
  let q = said ? said.name : name.trim();
  if (said && q.length > 1 && q[0] === "ל" && !clients.some((c) => matches(c, q) >= 0)) q = q.slice(1); // "תור לדני"
  const visits = {};
  appointments.forEach((a) => { if (a.clientId && a.status !== "cancelled") visits[a.clientId] = (visits[a.clientId] || 0) + 1; });
  const byVisits = (a, b) => (visits[b.id] || 0) - (visits[a.id] || 0) || (a.name || "").localeCompare(b.name || "", "he");
  const matchRank = (c) => matches(c, q);
  const found = said && q ? clients.filter((c) => matchRank(c) >= 0) : [];
  const exact = found.filter((c) => normName(c.name) === normName(q));
  const whole = found.filter((c) => normName(c.name).split(" ").includes(normName(q))); // "דני" is דני כהן, not דניאל
  const saidClient = exact.length === 1 ? exact[0] : whole.length === 1 ? whole[0] : found.length === 1 ? found[0] : null;

  // day and time out of the sentence; a busy or off-grid time moves to the closest free one
  function onType(text) {
    setName(text);
    setClientId("");
    setErrors({});
    const t = normName(text);
    const p = t && !clients.some((c) => normName(c.name).startsWith(t)) ? parseBooking(text, now) : null;
    if (!p) { if (note) setNote(""); return; }
    const inHours = (key, m) => { const h = quickHours(new Date(`${key}T00:00:00`).getDay()); return m >= timeToMinutes(h.open) && m < timeToMinutes(h.close); };
    let key = p.date ? fmtDateKey(p.date) : date;
    if (!p.date && p.minutes !== null && !inHours(key, p.minutes)) key = quickDays.find((k) => inHours(k, p.minutes)) || key;
    if (p.date && key < fmtDateKey(now)) { setNote("התאריך הזה כבר עבר"); return; }
    setDate(key);
    setCustomTime(false);
    if (p.minutes === null) { setPickedTime(""); setNote(""); return; }
    const want = minutesToTime(p.minutes);
    const list = appointments.filter((a) => a.date === key && a.status !== "cancelled");
    if (!inHours(key, p.minutes)) { setPickedTime(want); setNote("מחוץ לשעות הרגילות שלך"); return; }
    const open = slotsOf(key).filter((x) => !isTaken(x, list)).sort((a, b) => Math.abs(timeToMinutes(a) - p.minutes) - Math.abs(timeToMinutes(b) - p.minutes));
    if (open[0] === want) { setPickedTime(want); setNote(""); return; }
    setPickedTime(open[0] || "");
    const onGrid = slotsOf(key).includes(want);
    setNote(!open.length ? "אין שעה פנויה ביום הזה" : `${want} ${onGrid ? "תפוס" : "לא על הלוח"}, הכי קרוב ${open[0]}`);
  }
  const chips = clientId || saidClient
    ? []
    : q
      ? clients.filter((c) => matchRank(c) >= 0).sort((a, b) => matchRank(a) - matchRank(b) || byVisits(a, b)).slice(0, 8)
      : clients.filter((c) => (c.name || "").trim() && !dayAppts.some((a) => a.clientId === c.id)).sort(byVisits).slice(0, 8);

  const d = dayName(date);

  function pick(c) {
    setClientId(c.id);
    setName(c.name);
    setDuration(c.defaultDuration || DEFAULT_APPT_DURATION);
    setErrors({});
    nameRef.current?.blur();
  }

  function save() {
    const v = validateAppointment({ clientName: saidClient?.name || q, date, time, duration, price });
    if (!v.time && isTaken(time)) v.time = "השעה הזו תפוסה, בחרו שעה אחרת";
    if (!v.clientName && said && !saidClient && found.length > 1) v.clientName = `יש כמה לקוחות בשם ${q}, בחרו אחד מהם`;
    setErrors(v);
    if (Object.keys(v).length) return;
    // a full name typed by hand still lands on the existing client, not on a duplicate
    const same = clients.filter((c) => (c.name || "").trim() === q);
    const client = clients.find((c) => c.id === clientId) || saidClient || (same.length === 1 ? same[0] : null);
    onSave({
      existingClientId: client?.id || null,
      clientName: client?.name || q,
      phone: (client?.phone || "").trim(),
      serviceId: svc?.id || "",
      serviceName: svc?.name || "",
      date, time,
      duration: Number(duration),
      price: Number(price),
      status: "confirmed",
    });
  }

  const firstError = Object.values(errors)[0];
  return (
    <div className="bb-modal-backdrop" onClick={onClose}>
      <div className="bb-modal bb-qb" onClick={(e) => e.stopPropagation()}>
        <div className="bb-qb-head">
          <h3 className="bb-serif" style={{ fontSize: 29 }}>תור חדש</h3>
          <button className="bb-icon-btn" onClick={onClose} aria-label="סגירה"><X size={20} /></button>
        </div>

        <div className={`bb-field bb-qb-name ${errors.clientName ? "error" : ""}`}>
          <input
            ref={nameRef}
            value={name}
            placeholder="שם, או משפט: דני שישי 12"
            aria-label="שם הלקוח, או משפט עם יום ושעה"
            autoComplete="off"
            enterKeyHint="done"
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
          />
          {name && <button className="bb-qb-clear" onClick={() => { setName(""); setClientId(""); setNote(""); nameRef.current?.focus(); }} aria-label="ניקוי השם"><X size={16} /></button>}
        </div>
        {said && (
          <div className="bb-say" role="status">
            <b>{saidClient?.name || q || "מי הלקוח?"}</b>
            <b>{DOW_FULL_HE[new Date(`${date}T00:00:00`).getDay()]} {d.dm}{time ? ` ב־${time}` : ""}</b>
            {(note || (q && !found.length)) && <span>{[note, q && !found.length ? "לקוח חדש" : ""].filter(Boolean).join(". ")}</span>}
          </div>
        )}
        {chips.length > 0 && (
          <div className="bb-qb-clients">
            {chips.map((c) => (
              <button key={c.id} className="bb-qb-chip" onMouseDown={(e) => e.preventDefault()} onClick={() => pick(c)}>{c.name}</button>
            ))}
          </div>
        )}

        <div className="bb-qb-days">
          {quickDays.map((key) => {
            const x = dayName(key);
            return (
              <button key={key} className={`bb-qb-chip day ${date === key ? "on" : ""}`} aria-pressed={date === key} onClick={() => { setDate(key); setPickedTime(""); setCustomTime(false); }}>
                <b>{x.dow}</b><span>{x.dm}</span>
              </button>
            );
          })}
          <label className={`bb-qb-chip day ${isOtherDay ? "on" : ""}`}>
            {isOtherDay ? <><b>{d.dow}</b><span>{d.dm}</span></> : <><CalendarDays size={16} /><span>אחר</span></>}
            <input type="date" value={date} aria-label="תאריך אחר" onChange={(e) => { if (e.target.value) { setDate(e.target.value); setPickedTime(""); setCustomTime(false); } }} />
          </label>
        </div>

        <div className="bb-qb-slots">
          {slots.map((t) => {
            const taken = isTaken(t);
            return (
              <button key={t} disabled={taken} className={`bb-qb-slot ${!taken && time === t ? "on" : ""}`} aria-pressed={time === t} onClick={() => { setPickedTime(t); setCustomTime(false); setErrors({}); }}>{t}</button>
            );
          })}
        </div>

        <div className="bb-qb-extra">
          {showCustom ? (
            <Time24Input value={time || "10:00"} onChange={(t) => { setPickedTime(t); setErrors({}); }} />
          ) : (
            <button className="bb-qb-link" onClick={() => { setCustomTime(true); setPickedTime(time || "10:00"); }}>שעה אחרת</button>
          )}
          <label>דק׳<input value={duration} onChange={(e) => setDuration(e.target.value.replace(/\D/g, ""))} inputMode="numeric" /></label>
          <label>₪<input value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ""))} inputMode="decimal" /></label>
        </div>

        <div className="bb-qb-foot">
          {firstError && <div className="bb-field error" style={{ margin: "0 0 6px" }}><FieldError msg={firstError} /></div>}
          <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={save}>
            {time ? <>קביעה · {d.dow} {d.dm} · {time}</> : "אין שעה פנויה ביום הזה"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- JOURNAL ("יומן") — a lightweight calendar index, separate from
   priced appointments: quick name/phone/duration/date/time/note entries,
   typically logged straight from the client form. Full manual CRUD. ---------- */
function JournalTab({ journalEntries, setJournalEntries, pushToast, undoStash, logActivity }) {
  const [modal, setModal] = useState(null); // null | 'add' | entry obj (edit)
  const [form, setForm] = useState({ clientName: "", phone: "", duration: String(DEFAULT_APPT_DURATION), date: fmtDateKey(new Date()), time: "10:00", note: "" });
  const [errors, setErrors] = useState({});

  function openAdd() { setForm({ clientName: "", phone: "", duration: String(DEFAULT_APPT_DURATION), date: fmtDateKey(new Date()), time: "10:00", note: "" }); setErrors({}); setModal("add"); }
  function openEdit(e) { setForm({ clientName: e.clientName, phone: e.phone || "", duration: String(e.duration), date: e.date, time: e.time, note: e.note || "" }); setErrors({}); setModal(e); }

  function save() {
    const v = validateJournalEntry(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    const payload = { clientName: form.clientName.trim(), phone: form.phone.trim(), duration: Number(form.duration), date: form.date, time: form.time, note: form.note.trim() };
    if (modal === "add") {
      setJournalEntries((js) => [{ id: uid(), ...payload, createdAt: Date.now() }, ...js]);
      logActivity(`נוספה רשומת יומן: ${payload.clientName} · ${payload.date} ${payload.time}`);
      pushToast("הרשומה נוספה ליומן", { type: "success" });
    } else {
      setJournalEntries((js) => js.map((x) => (x.id === modal.id ? { ...x, ...payload } : x)));
      logActivity(`רשומת יומן עודכנה: ${payload.clientName}`);
      pushToast("הרשומה עודכנה", { type: "success" });
    }
    setModal(null);
  }

  function del(entry) {
    setJournalEntries((js) => js.filter((x) => x.id !== entry.id));
    logActivity(`נמחקה רשומת יומן: ${entry.clientName}`);
    const toastId = pushToast(`הרשומה של ${entry.clientName} נמחקה`, { type: "danger", undoable: true });
    undoStash.current[toastId] = () => setJournalEntries((js) => [entry, ...js]);
  }

  const sorted = [...journalEntries].sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  return (
    <div style={{ padding: "0 16px" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
        <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={openAdd}><Plus size={15} /> רשומה חדשה</button>
      </div>

      {sorted.length === 0 ? (
        <EmptyState icon={BookOpen} title="היומן ריק" subtitle="רשומות שנוספות כאן, או דרך הוספת לקוח עם תאריך ושעה, יופיעו ברשימה" />
      ) : (
        <div className="bb-card" style={{ padding: 0 }}>
          {sorted.map((e) => (
            <div key={e.id} className="bb-row">
              <div className="bb-avatar">{initials(e.clientName)}</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14.5 }}>{e.clientName}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                  {e.date} · {e.time} · {e.duration} דק׳{e.phone ? ` · ${e.phone}` : ""}
                </div>
                {e.note && <div style={{ fontSize: 12.5, color: "var(--muted-dim)", marginTop: 3 }}>{e.note}</div>}
              </div>
              <button className="bb-icon-btn" onClick={() => openEdit(e)}><Pencil size={15} /></button>
              <button className="bb-icon-btn" onClick={() => del(e)}><Trash2 size={15} color="var(--danger)" /></button>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal onClose={() => setModal(null)} title={modal === "add" ? "רשומה חדשה ביומן" : "עריכת רשומה"}>
          <div className={`bb-field ${errors.clientName ? "error" : ""}`}>
            <label>שם מלא</label>
            <input value={form.clientName} onChange={(e) => setForm({ ...form, clientName: e.target.value })} />
            <FieldError msg={errors.clientName} />
          </div>
          <div className={`bb-field ${errors.phone ? "error" : ""}`}>
            <label>טלפון (לא חובה)</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" />
            <FieldError msg={errors.phone} />
          </div>
          <div className={`bb-field ${errors.duration ? "error" : ""}`}>
            <label>אורך תור כברירת מחדל (דק׳)</label>
            <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value.replace(/\D/g, "") })} inputMode="numeric" />
            <FieldError msg={errors.duration} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <div className={`bb-field ${errors.date ? "error" : ""}`} style={{ flex: 1 }}>
              <label>תאריך</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              <FieldError msg={errors.date} />
            </div>
            <div className={`bb-field ${errors.time ? "error" : ""}`} style={{ flex: 1 }}>
              <label>שעה</label>
              <Time24Input value={form.time} onChange={(v) => setForm({ ...form, time: v })} />
              <FieldError msg={errors.time} />
            </div>
          </div>
          <div className="bb-field">
            <label>הערה (אופציונלי)</label>
            <textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={save}>שמירה</button>
        </Modal>
      )}
    </div>
  );
}

/* ---------- CLIENTS ---------- */
function MergeClientsModal({ group, appointments, onConfirm, onClose }) {
  // default: keep the record with the most history
  const ranked = [...group].sort((a, b) => computeClientStats(b.id, appointments).visits - computeClientStats(a.id, appointments).visits);
  const [keepId, setKeepId] = useState(ranked[0]?.id);
  const [name, setName] = useState(ranked[0]?.name || "");
  const phones = Object.values(
    group.reduce((m, c) => { const k = normPhone(c.phone); if (k && !m[k]) m[k] = c.phone.trim(); return m; }, {})
  ); // same number written differently counts once
  const [phone, setPhone] = useState(ranked.find((c) => c.phone)?.phone || "");
  const combined = group.reduce(
    (acc, c) => { const st = computeClientStats(c.id, appointments); return { visits: acc.visits + st.visits, spent: acc.spent + st.totalSpent }; },
    { visits: 0, spent: 0 }
  );
  if (!group.length) return null;
  return (
    <Modal title="מיזוג לקוחות" onClose={onClose}>
      <div style={{ fontSize: 13.5, color: "var(--muted)", marginBottom: 14, lineHeight: 1.6 }}>
        {group.length} רשומות יהפכו ללקוח אחד. כל התורים והתשלומים עוברים אליו:
        <b style={{ color: "var(--cream)" }}> {combined.visits} ביקורים · ₪{combined.spent.toLocaleString("he-IL")}</b>
      </div>

      <div className="bb-field">
        <label>השם שיישאר</label>
        <div style={{ display: "flex", flexDirection: "column", gap: 6, marginBottom: 8 }}>
          {group.map((c) => (
            <button key={c.id} type="button" onClick={() => { setKeepId(c.id); setName(c.name); }}
              className="bb-btn bb-btn-sm" style={{ justifyContent: "space-between", background: name === c.name ? "var(--gold-wash)" : "var(--bg-elevated)", border: `1.5px solid ${name === c.name ? "var(--gold)" : "var(--border)"}`, color: "var(--cream)" }}>
              <span style={{ fontWeight: 700 }}>{c.name}</span>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>{computeClientStats(c.id, appointments).visits} ביקורים</span>
            </button>
          ))}
        </div>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="או הקלידו שם אחר" />
      </div>

      {phones.length > 1 && (
        <div className="bb-field">
          <label>הטלפון שיישאר</label>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {phones.map((p) => (
              <button key={p} type="button" onClick={() => setPhone(p)} className="bb-btn bb-btn-sm"
                style={{ direction: "ltr", background: phone === p ? "var(--gold-wash)" : "var(--bg-elevated)", border: `1.5px solid ${phone === p ? "var(--gold)" : "var(--border)"}`, color: "var(--cream)" }}>{p}</button>
            ))}
          </div>
        </div>
      )}

      <button className="bb-btn bb-btn-primary" style={{ width: "100%", marginTop: 6 }} disabled={name.trim().length < 2}
        onClick={() => onConfirm({ keepId, name, phone })}>
        <CheckCheck size={17} /> מזג ל"{name.trim() || "..."}"
      </button>
    </Modal>
  );
}

const normPhone = (p) => (p || "").replace(/[^0-9]/g, "").replace(/^972/, "0");
const normName = (n) => (n || "").trim().replace(/\s+/g, " ").toLowerCase();

function ClientsTab({ clients, setClients, appointments, setAppointments, journalEntries, setJournalEntries, pushToast, undoStash, logActivity }) {
  const [modal, setModal] = useState(null); // null | 'add' | client obj (edit)
  const [mergeMode, setMergeMode] = useState(false);
  const [mergeSel, setMergeSel] = useState([]); // client ids picked for merging
  const [mergeOpen, setMergeOpen] = useState(false);
  const [lastMerge, setLastMerge] = useState(null); // snapshot for undo

  // likely duplicates: same phone, or exactly the same name
  const dupGroups = useMemo(() => {
    const groups = [];
    const seen = new Set();
    const by = (keyFn) => {
      const map = {};
      clients.forEach((c) => { const k = keyFn(c); if (k) (map[k] = map[k] || []).push(c); });
      Object.values(map).forEach((g) => {
        if (g.length < 2) return;
        const sig = g.map((c) => c.id).sort().join("|");
        if (!seen.has(sig)) { seen.add(sig); groups.push(g); }
      });
    };
    by((c) => (normPhone(c.phone).length >= 9 ? normPhone(c.phone) : null));
    by((c) => normName(c.name) || null);
    return groups;
  }, [clients]);

  function startMerge(ids) {
    setMergeSel(ids);
    setMergeOpen(true);
  }

  function applyMerge({ keepId, name, phone }) {
    const group = clients.filter((c) => mergeSel.includes(c.id));
    const keep = group.find((c) => c.id === keepId) || group[0];
    const others = group.filter((c) => c.id !== keep.id);
    const otherIds = new Set(others.map((c) => c.id));
    const allNames = new Set(group.map((c) => normName(c.name)));
    const notes = [...new Set(group.map((c) => (c.note || "").trim()).filter(Boolean))].join(" · ");
    const merged = { ...keep, name: name.trim(), phone: phone || "", note: notes };

    // appointments: by client id, plus old rows that only carried the name
    const touches = (a) => otherIds.has(a.clientId) || a.clientId === keep.id || (!a.clientId && allNames.has(normName(a.clientName)));
    const prevAppts = appointments.filter(touches);
    const prevJournal = (journalEntries || []).filter((j) => allNames.has(normName(j.clientName)));

    setAppointments((as) => as.map((a) => (touches(a) ? { ...a, clientId: keep.id, clientName: merged.name, phone: a.phone || merged.phone } : a)));
    if (setJournalEntries) setJournalEntries((js) => js.map((j) => (allNames.has(normName(j.clientName)) ? { ...j, clientName: merged.name } : j)));
    setClients((cs) => cs.filter((c) => !otherIds.has(c.id)).map((c) => (c.id === keep.id ? merged : c)));

    setLastMerge({ group, prevAppts, prevJournal, name: merged.name, count: group.length });
    logActivity(`מוזגו ${group.length} לקוחות לשם אחד: ${merged.name} (${group.map((c) => c.name).join(", ")})`);
    setMergeOpen(false);
    setMergeMode(false);
    setMergeSel([]);
    vibrate(15);
  }

  function undoMerge() {
    if (!lastMerge) return;
    const { group, prevAppts, prevJournal } = lastMerge;
    const apptById = new Map(prevAppts.map((a) => [a.id, a]));
    const jById = new Map(prevJournal.map((j) => [j.id, j]));
    const ids = new Set(group.map((c) => c.id));
    setAppointments((as) => as.map((a) => apptById.get(a.id) || a));
    if (setJournalEntries) setJournalEntries((js) => js.map((j) => jById.get(j.id) || j));
    setClients((cs) => [...group, ...cs.filter((c) => !ids.has(c.id))]);
    logActivity(`בוטל מיזוג: ${lastMerge.name}`);
    setLastMerge(null);
    vibrate(10);
  }
  const [expanded, setExpanded] = useState(null);
  const [search, setSearch] = useState("");
  const blankForm = { name: "", phone: "", defaultDuration: String(DEFAULT_APPT_DURATION), date: "", time: "", note: "" };
  const [form, setForm] = useState(blankForm);
  const [errors, setErrors] = useState({});

  const q = search.trim().toLowerCase();
  const visibleClients = q
    ? clients.filter((c) => (c.name || "").toLowerCase().includes(q) || (c.phone || "").includes(q))
    : [...clients].sort((a, b) => (letterOf(a.name) === "#") - (letterOf(b.name) === "#") || (a.name || "").trim().localeCompare((b.name || "").trim(), "he"));
  const byLetter = !q && clients.length >= 12; // a short list needs no index
  const letters = byLetter ? [...new Set(visibleClients.map((c) => letterOf(c.name)))] : [];

  const segCounts = useMemo(() => {
    const m = {};
    clients.forEach((c) => { const sg = computeClientStats(c.id, appointments).segment; if (sg) m[sg] = (m[sg] || 0) + 1; });
    return m;
  }, [clients, appointments]);

  function openAdd() { setForm(blankForm); setErrors({}); setModal("add"); }
  function openEdit(c) { setForm({ name: c.name, phone: c.phone || "", defaultDuration: String(c.defaultDuration ?? DEFAULT_APPT_DURATION), date: "", time: "", note: c.note || "" }); setErrors({}); setModal(c); }

  function save() {
    const v = validateClient(form, { requirePhone: false });
    setErrors(v);
    if (Object.keys(v).length) return;
    const payload = { name: form.name, phone: form.phone, note: form.note, defaultDuration: Number(form.defaultDuration) || DEFAULT_APPT_DURATION };

    if (modal === "add") {
      const newClient = { id: uid(), ...payload };
      setClients((cs) => [newClient, ...cs]); // optimistic — appears instantly
      logActivity(`נוסף לקוח חדש: ${form.name}`);
      pushToast("הלקוח נוסף בהצלחה", { type: "success" });

      // if a date + time were given, log it straight into the יומן index too
      if (form.date && form.time) {
        setJournalEntries((js) => [
          { id: uid(), clientName: form.name, phone: form.phone, duration: Number(form.defaultDuration) || DEFAULT_APPT_DURATION, date: form.date, time: form.time, note: form.note, createdAt: Date.now() },
          ...js,
        ]);
        logActivity(`נוספה רשומת יומן ללקוח החדש: ${form.name} · ${form.date} ${form.time}`);
      }
    } else {
      setClients((cs) => cs.map((c) => (c.id === modal.id ? { ...c, ...payload } : c)));
      logActivity(`עודכנו פרטי הלקוח: ${form.name}`);
      pushToast("הפרטים עודכנו", { type: "success" });
    }
    setModal(null);
  }

  function del(client) {
    setClients((cs) => cs.filter((c) => c.id !== client.id));
    logActivity(`נמחק לקוח: ${client.name}`);
    const toastId = pushToast(`${client.name} נמחק`, { type: "danger", undoable: true });
    undoStash.current[toastId] = () => setClients((cs) => [client, ...cs]);
  }

  return (
    <div style={{ padding: byLetter ? "0 16px 0 40px" : "0 16px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
        <div style={{ flex: "1 1 100%", minWidth: 0, marginBottom: 4 }}>
          <div style={{ display: "flex", alignItems: "baseline", gap: 6 }}>
            <span className="bb-mono-num" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1 }}>
              {q ? `${visibleClients.length}/${clients.length}` : clients.length}
            </span>
            <span style={{ fontSize: 14, color: "var(--muted)" }}>{q ? "תואמים לחיפוש" : "לקוחות בסה״כ"}</span>
          </div>
          {!q && Object.keys(segCounts).length > 0 && (
            <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 4 }}>
              {["vip", "regular", "new", "at_risk"].filter((k) => segCounts[k]).map((k) => `${segCounts[k]} ${{ vip: "VIP", regular: "קבועים", new: "חדשים", at_risk: "בסיכון נטישה" }[k]}`).join(" · ")}
            </div>
          )}
        </div>
        <div style={{ flex: 1 }} />
        {clients.length > 1 && (
          <button className={`bb-btn bb-btn-sm ${mergeMode ? "bb-btn-primary" : "bb-btn-ghost"}`} onClick={() => { setMergeMode(!mergeMode); setMergeSel([]); }}>
            <Users size={15} /> {mergeMode ? "סיום מיזוג" : "מיזוג לקוחות"}
          </button>
        )}
        <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={openAdd}><Plus size={15} /> לקוח חדש</button>
      </div>

      {lastMerge && (
        <div className="bb-card" style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14, background: "var(--success-wash)", borderColor: "transparent" }}>
          <CheckCheck size={18} color="var(--success)" />
          <div style={{ flex: 1, fontSize: 14 }}>{lastMerge.count} לקוחות מוזגו ל<b>{lastMerge.name}</b></div>
          <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={undoMerge}><Undo2 size={14} /> ביטול</button>
        </div>
      )}

      {mergeMode && (
        <div className="bb-card" style={{ marginBottom: 14, background: "var(--gold-wash)", borderColor: "transparent", fontSize: 13.5, lineHeight: 1.6 }}>
          סמנו את כל הרשומות של אותו אדם (2 או יותר) ולחצו <b>מזג</b>. כל התורים והתשלומים יעברו לשם אחד.
        </div>
      )}

      {!mergeMode && dupGroups.length > 0 && (
        <div className="bb-card" style={{ marginBottom: 14, padding: 0, overflow: "hidden" }}>
          <div style={{ padding: "12px 14px 6px", fontWeight: 700, fontSize: 14, display: "flex", alignItems: "center", gap: 6 }}>
            <AlertTriangle size={15} color="var(--warning)" /> נראה כמו אותו לקוח ({dupGroups.length})
          </div>
          {dupGroups.slice(0, 5).map((g) => (
            <div key={g.map((c) => c.id).join("|")} className="bb-row" style={{ minHeight: 52 }}>
              <div style={{ flex: 1, minWidth: 0, fontSize: 13.5 }}>
                {g.map((c) => c.name).join(" · ")}
                <div style={{ fontSize: 12, color: "var(--muted)" }}>{normPhone(g[0].phone) && g.every((c) => normPhone(c.phone) === normPhone(g[0].phone)) ? `אותו טלפון: ${g[0].phone}` : "אותו שם"}</div>
              </div>
              <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={() => startMerge(g.map((c) => c.id))}>מזג</button>
            </div>
          ))}
        </div>
      )}

      {clients.length > 0 && (
        <div style={{ position: "relative", marginBottom: 14 }}>
          <Search size={15} color="var(--muted-dim)" style={{ position: "absolute", right: 13, top: "50%", transform: "translateY(-50%)" }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חיפוש לפי שם או טלפון..."
            style={{ width: "100%", background: "var(--bg-card)", border: "1.5px solid var(--border)", borderRadius: 12, padding: "11px 38px 11px 14px", color: "var(--cream)", fontFamily: "var(--fb)", fontSize: 14 }}
          />
          {search && (
            <button className="bb-icon-btn" style={{ position: "absolute", left: 6, top: "50%", transform: "translateY(-50%)" }} onClick={() => setSearch("")}>
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {clients.length === 0 ? (
        <EmptyState icon={Users} title="אין עדיין לקוחות" subtitle="לקוחות שיזמינו תור יתווספו כאן אוטומטית, או הוסיפו ידנית" />
      ) : visibleClients.length === 0 ? (
        <EmptyState icon={Search} title="לא נמצאו תוצאות" subtitle={`אין לקוח שתואם ל"${search}"`} />
      ) : (
        <div className="bb-card" style={{ padding: 0 }}>
          {byLetter && <LetterRail letters={letters} target={(l) => `bb-l-${l === "#" ? "x" : l.charCodeAt(0)}`} />}
          {visibleClients.map((c, ci) => {
            const letter = letterOf(c.name);
            const opens = byLetter && (ci === 0 || letterOf(visibleClients[ci - 1].name) !== letter);
            const history = appointments.filter((a) => a.clientId === c.id).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
            const isOpen = expanded === c.id;
            const stats = computeClientStats(c.id, appointments);
            const seg = stats.segment ? SEGMENT_META[stats.segment] : null;
            return (
              <div key={c.id} style={{ borderBottom: "1px solid var(--border)" }}>
                {opens && <div className="bb-letter" id={`bb-l-${letter === "#" ? "x" : letter.charCodeAt(0)}`}>{letter === "#" ? "אחר" : letter}</div>}
                <div className="bb-row bb-client-row" style={{ borderBottom: "none", cursor: "pointer", background: mergeMode && mergeSel.includes(c.id) ? "var(--gold-wash)" : undefined }}
                  onClick={() => (mergeMode ? setMergeSel((sel) => (sel.includes(c.id) ? sel.filter((x) => x !== c.id) : [...sel, c.id])) : setExpanded(isOpen ? null : c.id))}>
                  {mergeMode ? (
                    <div aria-hidden style={{ width: 26, height: 26, borderRadius: 7, border: `2px solid ${mergeSel.includes(c.id) ? "var(--gold)" : "var(--border-light)"}`, background: mergeSel.includes(c.id) ? "var(--gold)" : "transparent", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      {mergeSel.includes(c.id) && <Check size={16} color="var(--on-gold)" strokeWidth={3} />}
                    </div>
                  ) : (
                    <div className="bb-avatar">{initials(c.name)}</div>
                  )}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
                      <span style={{ fontWeight: 700, fontSize: 15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>{c.name}</span>
                      {seg && (
                        <span className="bb-badge" style={{ background: seg.bg, color: seg.color, display: "inline-flex", alignItems: "center", gap: 3, whiteSpace: "nowrap", flexShrink: 0 }}>
                          {stats.segment === "vip" && <Crown size={10} />} {seg.label}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12.5, color: "var(--muted)", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      <span style={{ direction: "ltr", unicodeBidi: "isolate" }}>{c.phone || "ללא טלפון"}</span>
                      {(c.defaultDuration ?? DEFAULT_APPT_DURATION) !== DEFAULT_APPT_DURATION ? ` · ${c.defaultDuration} דק׳` : ""}
                    </div>
                  </div>
                  {!mergeMode && (
                    <>
                      <button className="bb-icon-btn" onClick={(e) => { e.stopPropagation(); openEdit(c); }}><Pencil size={15} /></button>
                      <button className="bb-icon-btn" onClick={(e) => { e.stopPropagation(); del(c); }}><Trash2 size={15} color="var(--danger)" /></button>
                      <ChevronDown size={16} color="var(--muted)" style={{ transform: isOpen ? "rotate(180deg)" : "none", transition: "transform .15s" }} />
                    </>
                  )}
                </div>
                {isOpen && (
                  <div style={{ padding: "0 16px 16px 16px", background: "var(--bg-elevated)" }}>
                    {c.note && (
                      <div style={{ display: "flex", gap: 6, fontSize: 12.5, color: "var(--muted)", marginBottom: 12, alignItems: "flex-start" }}>
                        <StickyNote size={13} style={{ marginTop: 2, flexShrink: 0 }} /> {c.note}
                      </div>
                    )}

                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8, marginBottom: 14 }}>
                      <FinanceStat label="סה״כ הכנסה מהלקוח" value={`₪${stats.totalSpent}`} highlight />
                      <FinanceStat label="ממוצע לביקור" value={`₪${stats.avgTicket}`} />
                      <FinanceStat label="תדירות ממוצעת" value={stats.avgIntervalDays ? `כל ${stats.avgIntervalDays} ימים` : "—"} />
                      <FinanceStat label="ביקור אחרון" value={stats.daysSinceLast !== null ? `לפני ${stats.daysSinceLast} ימים` : "—"} />
                    </div>

                    <div style={{ fontSize: 12, color: "var(--muted-dim)", marginBottom: 6, display: "flex", alignItems: "center", gap: 5 }}>
                      <History size={12} /> היסטוריית תורים ({history.length})
                    </div>
                    {history.length === 0 ? (
                      <div style={{ fontSize: 12.5, color: "var(--muted-dim)" }}>אין תורים קודמים</div>
                    ) : (
                      history.map((a) => (
                        <div key={a.id} style={{ display: "flex", justifyContent: "space-between", fontSize: 12.5, padding: "6px 0", borderTop: "1px solid var(--border)" }}>
                          <span>{a.serviceName}</span>
                          <span style={{ color: "var(--muted)" }}>{a.date} · {a.time} · ₪{a.price ?? 0}</span>
                          <span className={`bb-badge ${a.status}`}>{{ confirmed: "מאושר", pending: "ממתין", cancelled: "בוטל", done: "הושלם" }[a.status]}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {mergeMode && mergeSel.length >= 2 && (
        <div style={{ position: "sticky", bottom: 12, zIndex: 20, marginTop: 12 }}>
          <button className="bb-btn bb-btn-primary" style={{ width: "100%", boxShadow: "0 8px 24px rgba(0,0,0,0.35)" }} onClick={() => setMergeOpen(true)}>
            <Users size={17} /> מזג {mergeSel.length} לקוחות לשם אחד
          </button>
        </div>
      )}

      {mergeOpen && (
        <MergeClientsModal
          group={clients.filter((c) => mergeSel.includes(c.id))}
          appointments={appointments}
          onConfirm={applyMerge}
          onClose={() => { setMergeOpen(false); if (!mergeMode) setMergeSel([]); }}
        />
      )}

      {modal && (
        <Modal onClose={() => setModal(null)} title={modal === "add" ? "לקוח חדש" : "עריכת לקוח"}>
          <div className={`bb-field ${errors.name ? "error" : ""}`}>
            <label>שם מלא</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <FieldError msg={errors.name} />
          </div>
          <div className={`bb-field ${errors.phone ? "error" : ""}`}>
            <label>טלפון (לא חובה)</label>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="tel" />
            <FieldError msg={errors.phone} />
          </div>
          <div className={`bb-field ${errors.defaultDuration ? "error" : ""}`}>
            <label>אורך תור כברירת מחדל (דק׳)</label>
            <input value={form.defaultDuration} onChange={(e) => setForm({ ...form, defaultDuration: e.target.value.replace(/\D/g, "") })} inputMode="numeric" />
            <FieldError msg={errors.defaultDuration} />
          </div>
          {modal === "add" && (
            <div style={{ display: "flex", gap: 10 }}>
              <div className="bb-field" style={{ flex: 1 }}>
                <label>תאריך (לא חובה)</label>
                <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="bb-field" style={{ flex: 1 }}>
                <label>שעה</label>
                <Time24Input value={form.time || "10:00"} onChange={(v) => setForm({ ...form, time: v })} />
              </div>
            </div>
          )}
          {modal === "add" && form.date && (
            <div style={{ fontSize: 12.5, color: "var(--muted-dim)", marginTop: -8, marginBottom: 14 }}>
              רשומה תיווצר גם ביומן עבור המועד הזה
            </div>
          )}
          <div className="bb-field">
            <label>הערה (אופציונלי)</label>
            <textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={save}>שמירה</button>
        </Modal>
      )}
    </div>
  );
}

/* ---------- SERVICES ---------- */
function ServicesTab({ services, setServices, pushToast, undoStash, logActivity }) {
  const [modal, setModal] = useState(null); // null | 'add' | service obj (edit)
  const [form, setForm] = useState({ name: "", duration: "", price: "" });
  const [errors, setErrors] = useState({});
  const [editingPriceId, setEditingPriceId] = useState(null);
  const [priceDraft, setPriceDraft] = useState("");

  function openAdd() { setForm({ name: "", duration: "", price: "" }); setErrors({}); setModal("add"); }
  function openEdit(s) { setForm({ name: s.name, duration: String(s.duration), price: String(s.price) }); setErrors({}); setModal(s); }

  function save() {
    const v = validateService(form);
    setErrors(v);
    if (Object.keys(v).length) return;
    const payload = { name: form.name, duration: Number(form.duration), price: Number(form.price) };

    if (modal === "add") {
      setServices((s) => [...s, { id: uid(), ...payload }]);
      logActivity(`נוסף שירות חדש: ${form.name}`);
      pushToast("השירות נוסף בהצלחה", { type: "success" });
    } else {
      setServices((s) => s.map((x) => (x.id === modal.id ? { ...x, ...payload } : x)));
      logActivity(`השירות "${form.name}" עודכן`);
      pushToast("השירות עודכן בהצלחה", { type: "success" });
    }
    setModal(null);
  }

  function del(service) {
    setServices((s) => s.filter((x) => x.id !== service.id));
    logActivity(`נמחק שירות: ${service.name}`);
    const toastId = pushToast(`${service.name} נמחק`, { type: "danger", undoable: true });
    undoStash.current[toastId] = () => setServices((s) => [...s, service]);
  }

  function commitPrice(id) {
    const val = Number(priceDraft);
    if (!isNaN(val) && val >= 0) {
      setServices((s) => s.map((x) => (x.id === id ? { ...x, price: val } : x)));
      logActivity(`מחיר שירות עודכן`);
    }
    setEditingPriceId(null);
  }

  return (
    <div style={{ padding: "0 16px" }}>
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 14 }}>
        <button className="bb-btn bb-btn-primary bb-btn-sm" onClick={openAdd}><Plus size={15} /> שירות חדש</button>
      </div>

      {services.length === 0 ? (
        <EmptyState icon={Scissors} title="אין שירותים מוגדרים" subtitle="הוסיפו את השירות הראשון כדי שלקוחות יוכלו להזמין תור" />
      ) : (
        <div className="bb-card" style={{ padding: 0 }}>
          {services.map((s) => (
            <div key={s.id} className="bb-row">
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 600, fontSize: 14.5 }}>{s.name}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{s.duration} דק׳</div>
              </div>
              {editingPriceId === s.id ? (
                <input
                  autoFocus
                  value={priceDraft}
                  onChange={(e) => setPriceDraft(e.target.value)}
                  onBlur={() => commitPrice(s.id)}
                  onKeyDown={(e) => e.key === "Enter" && commitPrice(s.id)}
                  style={{ width: 70, background: "var(--bg-card)", border: "1.5px solid var(--gold)", borderRadius: 8, padding: "6px 8px", color: "var(--cream)", textAlign: "center" }}
                />
              ) : (
                <div
                  className="bb-serif"
                  style={{ color: "var(--gold-bright)", fontWeight: 700, cursor: "pointer" }}
                  onClick={() => { setEditingPriceId(s.id); setPriceDraft(String(s.price)); }}
                  title="לחצו לעריכה"
                >
                  ₪{s.price}
                </div>
              )}
              <button className="bb-icon-btn" onClick={() => openEdit(s)}><Pencil size={15} /></button>
              <button className="bb-icon-btn" onClick={() => del(s)}><Trash2 size={15} color="var(--danger)" /></button>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <Modal onClose={() => setModal(null)} title={modal === "add" ? "שירות חדש" : "עריכת שירות"}>
          <div className={`bb-field ${errors.name ? "error" : ""}`}>
            <label>שם השירות</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <FieldError msg={errors.name} />
          </div>
          <div className={`bb-field ${errors.duration ? "error" : ""}`}>
            <label>משך זמן (דקות)</label>
            <input value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })} inputMode="numeric" />
            <FieldError msg={errors.duration} />
          </div>
          <div className={`bb-field ${errors.price ? "error" : ""}`}>
            <label>מחיר (₪)</label>
            <input value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} inputMode="numeric" />
            <FieldError msg={errors.price} />
          </div>
          <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={save}>שמירה</button>
        </Modal>
      )}
    </div>
  );
}

/* ---------- HOURS (with conflict validation against booked appointments) ---------- */
function HoursTab({ weeklyHours, setWeeklyHours, appointments, pushToast, logActivity }) {
  const [draft, setDraft] = useState(weeklyHours);
  const [conflictModal, setConflictModal] = useState(null); // { day, conflicts, apply }

  function update(day, patch) {
    setDraft((d) => ({ ...d, [day]: { ...d[day], ...patch } }));
  }

  function findConflicts(day, newHours) {
    // find any upcoming appointment on this weekday that would fall outside the new hours
    const today = new Date();
    const conflicts = [];
    for (const a of appointments) {
      const [y, m, dd] = a.date.split("-").map(Number);
      const apptDate = new Date(y, m - 1, dd);
      if (apptDate < today) continue;
      if (apptDate.getDay() !== Number(day)) continue;
      if (a.status === "cancelled") continue;
      if (newHours.closed) { conflicts.push(a); continue; }
      if (a.time < newHours.open || a.time >= newHours.close) conflicts.push(a);
    }
    return conflicts;
  }

  function saveDay(day) {
    const conflicts = findConflicts(day, draft[day]);
    if (conflicts.length > 0) {
      setConflictModal({ day, conflicts });
      return;
    }
    commitDay(day);
  }

  function commitDay(day) {
    setWeeklyHours((h) => ({ ...h, [day]: draft[day] }));
    logActivity(`שעות הפעילות של יום ${DOW_FULL_HE[day]} עודכנו`);
    pushToast("שעות הפעילות נשמרו", { type: "success" });
    setConflictModal(null);
  }

  return (
    <div style={{ padding: "0 16px" }}>
      <div className="bb-card" style={{ display: "flex", flexDirection: "column", gap: 14, padding: "6px 16px" }}>
        {[0, 1, 2, 3, 4, 5, 6].map((day) => {
          const dh = draft[day];
          return (
            <div key={day} style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, padding: "12px 0", borderBottom: day < 6 ? "1px solid var(--border)" : "none" }}>
              <div style={{ width: 62, fontWeight: 700, fontSize: 16 }}>{DOW_FULL_HE[day]}</div>
              <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--muted)" }}>
                <input type="checkbox" checked={!dh.closed} onChange={(e) => update(day, { closed: !e.target.checked })} />
                פתוח
              </label>
              <div style={{ flex: 1 }} />
              <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => saveDay(day)}>שמירה</button>
              {!dh.closed && (
                <div style={{ display: "flex", alignItems: "center", gap: 10, flex: "1 1 100%" }}>
                  <Time24Input value={dh.open} onChange={(v) => update(day, { open: v })} />
                  <span style={{ color: "var(--muted)" }}>—</span>
                  <Time24Input value={dh.close} onChange={(v) => update(day, { close: v })} />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {conflictModal && (
        <Modal onClose={() => setConflictModal(null)} title="התנגשות עם תורים קיימים">
          <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "var(--warning-wash)", border: "1px solid var(--warning-wash)", borderRadius: 12, padding: 12, marginBottom: 14 }}>
            <AlertTriangle size={16} color="var(--warning)" style={{ flexShrink: 0, marginTop: 2 }} />
            <div style={{ fontSize: 13, color: "var(--warning)" }}>
              יש {conflictModal.conflicts.length} תורים קיימים ביום {DOW_FULL_HE[conflictModal.day]} שיוצאים מחוץ לשעות החדשות. יש לטפל בהם לפני השינוי.
            </div>
          </div>
          <div className="bb-card" style={{ padding: 0, marginBottom: 16 }}>
            {conflictModal.conflicts.map((a) => (
              <div key={a.id} className="bb-row">
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>{a.clientName}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{a.date} · {a.time}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button className="bb-btn bb-btn-ghost" style={{ flex: 1 }} onClick={() => setConflictModal(null)}>ביטול השינוי</button>
            <button className="bb-btn bb-btn-danger" style={{ flex: 1 }} onClick={() => commitDay(conflictModal.day)}>שמירה בכל זאת</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

/* ---------- ACTIVITY LOG (audit trail) ---------- */
function ActivityTab({ activityLog }) {
  return (
    <div style={{ padding: "0 16px" }}>
      {activityLog.length === 0 ? (
        <EmptyState icon={Activity} title="אין פעילות עדיין" subtitle="כל שינוי שתבצעו במערכת יתועד כאן, כולל תאריך ושעה" />
      ) : (
        <div className="bb-card" style={{ padding: 0 }}>
          {activityLog.map((a) => (
            <div key={a.id} className="bb-row">
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--gold-dim)", flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 13.5 }}>{a.action}</div>
                <div style={{ fontSize: 12.5, color: "var(--muted-dim)", marginTop: 2 }}>
                  {new Date(a.ts).toLocaleString("he-IL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------- SETTINGS ---------- */
function LookThumb({ look }) {
  const row = (y, h, fill, x = 8, w = 124, rx = 3) => <rect key={`${x}${y}`} x={x} y={y} width={w} height={h} rx={rx} fill={fill} />;
  return (
    <svg viewBox="0 0 140 96" aria-hidden="true">
      {look === "tickets" && <><rect width="140" height="96" fill="#F5B916" />{row(8, 34, "#fff")}{row(8, 34, "#C92C17", 100, 32)}{[48, 72].map((y) => <g key={y}>{row(y, 19, "#fff")}<path d={`M100 ${y + 2}v15`} stroke="#CDBD93" strokeWidth="1.5" strokeDasharray="3 2" /><rect x="106" y={y + 6} width="20" height="7" fill="#1B1407" /></g>)}</>}
      {look === "mirror" && <><rect width="140" height="96" fill="#4A0F22" /><circle cx="70" cy="48" r="42" fill="#5D172D" /><circle cx="70" cy="48" r="29" fill="#74233C" />{Array.from({ length: 16 }, (_, i) => { const a = (i * 22.5 - 90) * Math.PI / 180; return <circle key={i} cx={70 + 35.5 * Math.cos(a)} cy={48 + 35.5 * Math.sin(a)} r="3.6" fill={i > 8 ? "#FFE3A1" : "#8A4058"} />; })}</>}
      {look === "blocks" && <><rect width="140" height="96" fill="#fff" />{row(12, 10, "#D6DAEE", 0, 140, 0)}{row(22, 32, "#FF5C39", 0, 140, 0)}{row(54, 16, "#2A3FE5", 0, 140, 0)}{row(70, 16, "#1B2BB4", 0, 140, 0)}{row(86, 10, "#10163A", 0, 140, 0)}</>}
      {look === "notebook" && <><rect width="140" height="96" fill="#FCFCF7" />{row(0, 18, "#1F5B4A", 0, 140, 0)}{[34, 50, 66, 82].map((y) => <path key={y} d={`M0 ${y}H140`} stroke="#B9CDE8" />)}<path d="M104 18V96" stroke="#E58A8A" strokeWidth="1.5" />{row(39, 9, "#FFE45C", 50, 48, 0)}{[28, 44, 60, 76].map((y) => <path key={`w${y}`} d={`M96 ${y}q-6 -5 -11 0t-11 0t-11 0`} fill="none" stroke="#1C2F6B" strokeWidth="1.8" />)}</>}
    </svg>
  );
}

function SettingsTab({ financeOpen, onUnlockFinance, adminEmail, setAdminEmail, themeId, setThemeId, logo, setLogo, pushToast, logActivity }) {
  const [copied, setCopied] = useState(false);
  const bookingLink = window.location.origin;
  const logoInputRef = useRef(null);

  function handleLogoUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      pushToast && pushToast("יש לבחור קובץ תמונה", { type: "danger" });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setLogo(reader.result);
      logActivity("לוגו העסק עודכן");
      pushToast && pushToast("הלוגו הועלה בהצלחה", { type: "success" });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  const [editingEmail, setEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState(adminEmail);
  const [emailError, setEmailError] = useState("");

  async function copyLink() {
    try { await navigator.clipboard.writeText(bookingLink); }
    catch (e) { pushToast && pushToast(`ההעתקה לא הצליחה. הקישור: ${bookingLink}`, { type: "danger" }); return; }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  function saveEmail() {
    const v = emailInput.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
      setEmailError("כתובת אימייל לא תקינה");
      return;
    }
    setAdminEmail(v);
    logActivity("חשבון ה-Google המורשה לניהול עודכן");
    pushToast && pushToast("חשבון המנהל עודכן בהצלחה", { type: "success" });
    setEditingEmail(false);
    setEmailError("");
  }

  return (
    <div style={{ padding: "0 16px" }}>
      <SectionTitle title="גיבוי" style={{ marginTop: 0 }} />
      <BackupCard unlocked={financeOpen} onUnlock={onUnlockFinance} logActivity={logActivity} />

      <SectionTitle title="מייל מנהל מורשה" />
      <div className="bb-card">
        {!editingEmail ? (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <ShieldCheck size={16} color="var(--gold)" />
            <span style={{ fontSize: 13, flex: 1, color: "var(--muted)" }}>
              הכניסה לפאנל הניהול מוגנת בקוד גישה אישי (לא שמור בשום מקום). המייל <b style={{ color: "var(--cream)" }}>{adminEmail}</b> משמש לעדכונים עתידיים.
            </span>
            <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => { setEmailInput(adminEmail); setEditingEmail(true); }}>שינוי</button>
          </div>
        ) : (
          <div>
            <div className={`bb-field ${emailError ? "error" : ""}`}>
              <label>כתובת האימייל המורשית</label>
              <input value={emailInput} onChange={(e) => setEmailInput(e.target.value)} inputMode="email" dir="ltr" style={{ textAlign: "left" }} />
              <FieldError msg={emailError} />
            </div>
            <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
              <button className="bb-btn bb-btn-ghost" style={{ flex: 1 }} onClick={() => { setEditingEmail(false); setEmailError(""); }}>ביטול</button>
              <button className="bb-btn bb-btn-primary" style={{ flex: 1 }} onClick={saveEmail}>שמירה</button>
            </div>
          </div>
        )}
      </div>

      <SectionTitle title="לוגו העסק" />
      <div className="bb-card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {logo ? (
          <img src={logo} alt="לוגו" style={{ width: 46, height: 46, borderRadius: "50%", objectFit: "cover", border: "1.5px solid var(--gold-dim)" }} />
        ) : (
          <div style={{ width: 46, height: 46, borderRadius: "50%", background: "var(--gold-wash)", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <ImageIcon size={19} color="var(--gold-dim)" />
          </div>
        )}
        <span style={{ fontSize: 12.5, color: "var(--muted)", flex: 1 }}>
          הלוגו מוצג במסך הפתיחה ובראש מסך הלקוח
        </span>
        <input ref={logoInputRef} type="file" accept="image/*" onChange={handleLogoUpload} style={{ display: "none" }} />
        <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={() => logoInputRef.current?.click()}>
          {logo ? "החלפה" : "העלאה"}
        </button>
        {logo && (
          <button className="bb-icon-btn" onClick={() => { setLogo(null); logActivity("לוגו העסק הוסר"); }} title="הסרת לוגו">
            <Trash2 size={15} color="var(--danger)" />
          </button>
        )}
      </div>

      <SectionTitle title="עיצוב" />
      <div className="bb-card">
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>עיצובים מיוחדים</div>
        <div className="bb-looks">
          {Object.entries(THEMES).filter(([, t]) => t.look).map(([id, t]) => (
            <button key={id} className={themeId === id ? "on" : ""} aria-pressed={themeId === id} onClick={() => { setThemeId(id); logActivity(`ערכת העיצוב שונתה ל"${t.label}"`); }}>
              <LookThumb look={t.look} /><span>{t.label}</span>
            </button>
          ))}
        </div>
        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>העיצוב הרגיל, בצבעים שונים</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
          {Object.entries(THEMES).filter(([, t]) => !t.look).map(([id, t]) => (
            <button
              key={id}
              onClick={() => { setThemeId(id); logActivity(`ערכת העיצוב שונתה ל"${t.label}"`); }}
              style={{
                display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                background: "var(--bg-elevated)", border: themeId === id ? "1.5px solid var(--gold)" : "1.5px solid var(--border)",
                borderRadius: 12, padding: "12px 6px", cursor: "pointer",
              }}
            >
              <div style={{ width: 28, height: 28, borderRadius: "50%", background: t.swatch, boxShadow: themeId === id ? "0 0 0 3px var(--gold-wash)" : "none" }} />
              <span style={{ fontSize: 12, color: themeId === id ? "var(--gold-bright)" : "var(--muted)", textAlign: "center" }}>{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      <SectionTitle title="קישור הזמנה משותף" />
      <div className="bb-card" style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <LinkIcon size={16} color="var(--gold)" />
        <span style={{ fontSize: 13, flex: 1, color: "var(--muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{bookingLink}</span>
        <button className="bb-btn bb-btn-ghost bb-btn-sm" onClick={copyLink}>{copied ? "הועתק ✓" : "העתקה"}</button>
      </div>

      <SectionTitle title="מדיניות ביטול" />
      <div className="bb-card" style={{ fontSize: 13.5, color: "var(--muted)" }}>
        ביטול תור אפשרי עד <b style={{ color: "var(--cream)" }}>שעתיים</b> לפני מועד התור. לאחר מכן הביטול ידרוש אישור ידני.
      </div>

    </div>
  );
}

/* ---------- BACKUP — a full copy of the business data as a file the owner keeps ---------- */
const BACKUP_KEY = "bb_last_backup";
const BACKUP_TABLES = ["clients", "appointments", "expenses", "journal_entries", "services", "activity_log", "settings"];

function getLastBackup() {
  try { return Number(window.localStorage.getItem(BACKUP_KEY)) || 0; } catch (e) { return 0; }
}

// reads straight from the server, page by page, so nothing is cut at the 1,000-row limit
async function readWholeTable(table) {
  const key = table === "settings" ? "key" : "id";
  const rows = [];
  for (;;) {
    const { data, error } = await supabase.from(table).select("*").order(key).range(rows.length, rows.length + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    if (!data?.length) return rows;
    rows.push(...data);
  }
}

function BackupCard({ unlocked, onUnlock, logActivity }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [file, setFile] = useState(null); // ready to be saved
  const [msg, setMsg] = useState(null); // { ok, text }
  const [last, setLast] = useState(getLastBackup());

  async function prepare() {
    setBusy(true);
    setMsg(null);
    try {
      if (!isSupabaseConfigured) throw new Error("no database");
      const tables = {};
      for (const t of BACKUP_TABLES) tables[t] = await readWholeTable(t);
      if (!tables.clients.length && !tables.appointments.length) throw new Error("empty");
      const body = JSON.stringify({ app: "eyal-barber", version: 1, createdAt: new Date().toISOString(), tables });
      setFile({
        name: `barber-backup-${fmtDateKey(new Date())}`,
        body,
        summary: `${tables.clients.length} לקוחות, ${tables.appointments.length} תורים, ${tables.expenses.length} הוצאות`,
      });
    } catch (e) {
      setMsg({ ok: false, text: e.message === "empty" ? "לא התקבלו נתונים מהשרת, ולכן לא נוצר גיבוי" : "הגיבוי לא הצליח. בדקו את החיבור ונסו שוב" });
    }
    setBusy(false);
  }

  function done() {
    const now = Date.now();
    try { window.localStorage.setItem(BACKUP_KEY, String(now)); } catch (e) {}
    setLast(now);
    setMsg({ ok: true, text: `הגיבוי מוכן: ${file.summary}` });
    logActivity("נוצר גיבוי של הנתונים");
    setFile(null);
  }

  async function saveFile() {
    // phones: the share sheet ("Save to Files", mail...). Computers: a normal download
    if (isPhone() && navigator.canShare) {
      const options = [
        new File([file.body], `${file.name}.json`, { type: "application/json" }),
        new File([file.body], `${file.name}.txt`, { type: "text/plain" }),
      ];
      const f = options.find((x) => navigator.canShare({ files: [x] }));
      if (f) {
        try { await navigator.share({ files: [f] }); done(); return; }
        catch (e) { if (e.name === "AbortError") return; } // closed the sheet: the file stays ready
      }
    }
    const url = URL.createObjectURL(new Blob([file.body], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${file.name}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    done();
  }

  if (asking && !unlocked) {
    return (
      <div className="bb-card">
        <FinanceLock title="קוד לפני גיבוי" onUnlock={() => { onUnlock(); setAsking(false); prepare(); }} />
        <button className="bb-btn bb-btn-ghost bb-btn-sm" style={{ margin: "14px auto 0", display: "flex" }} onClick={() => setAsking(false)}>ביטול</button>
      </div>
    );
  }
  return (
    <div className="bb-card">
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}>
        <DatabaseBackup size={22} color="var(--gold-bright)" style={{ flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{last ? `גיבוי אחרון: ${new Date(last).toLocaleDateString("he-IL")}` : "עוד לא נעשה גיבוי מהמכשיר הזה"}</div>
          <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 2 }}>{file ? `מוכן לשמירה: ${file.summary}` : "קובץ אחד עם כל הלקוחות, התורים והכספים"}</div>
        </div>
      </div>
      {file ? (
        <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} onClick={saveFile}><Download size={17} /> שמירת הקובץ</button>
      ) : (
        <button className="bb-btn bb-btn-primary" style={{ width: "100%" }} disabled={busy} onClick={() => (unlocked ? prepare() : setAsking(true))}>
          {busy ? "אוסף את הנתונים..." : "גיבוי עכשיו"}
        </button>
      )}
      {msg && <div role="status" style={{ fontSize: 13, marginTop: 10, color: msg.ok ? "var(--success)" : "var(--danger)" }}>{msg.text}</div>}
    </div>
  );
}

/* ---------- MODAL ---------- */
function Modal({ title, children, onClose }) {
  return (
    <div className="bb-modal-backdrop" onClick={onClose}>
      <div className="bb-modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h3 className="bb-serif" style={{ fontSize: 29 }}>{title}</h3>
          <button className="bb-icon-btn" onClick={onClose}><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

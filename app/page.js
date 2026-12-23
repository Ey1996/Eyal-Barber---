"use client";
import dynamic from "next/dynamic";
import AutoUpdate from "../components/AutoUpdate";

// ssr:false — the app uses browser APIs (vibration, file download, realtime)
const BarberApp = dynamic(() => import("../components/BarberApp"), { ssr: false });

export default function Page() {
  return (
    <>
      <AutoUpdate />
      <BarberApp />
    </>
  );
}

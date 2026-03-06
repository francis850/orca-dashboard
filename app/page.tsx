"use client";

import dynamic from "next/dynamic";
import PopulationTracker from "./components/PopulationTracker";
import SalmonRuns from "./components/SalmonRuns";
import HydrophonePanel from "./components/HydrophonePanel";
import VesselTraffic from "./components/VesselTraffic";
import SightingsFeed from "./components/SightingsFeed";
import WaterQuality from "./components/WaterQuality";
import WeatherBuoys from "./components/WeatherBuoys";
import NewsFeed from "./components/NewsFeed";
import ThreatMatrix from "./components/ThreatMatrix";

const OrcaMap = dynamic(() => import("./components/OrcaMap"), { ssr: false });

export default function Home() {
  return (
    <div className="min-h-screen bg-black text-white">
      {/* Header */}
      <header className="border-b border-zinc-800 px-4 py-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-3">
            <h1 className="text-lg font-bold text-white tracking-tight">PNW Orca Watch</h1>
            <span className="text-[9px] text-zinc-600 font-mono">SALISH SEA MONITORING DASHBOARD</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-[9px] text-zinc-500">Southern Residents:</span>
              <span className="text-sm font-bold font-mono text-purple-400">73</span>
              <span className="text-[8px] text-zinc-600">/ 84 target</span>
            </div>
            <div className="h-4 w-px bg-zinc-800" />
            <div className="flex items-center gap-1">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 animate-pulse" />
              <span className="text-[8px] text-zinc-500">LIVE</span>
            </div>
          </div>
        </div>
      </header>

      {/* Main grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2 p-2">
        {/* Left column - Map */}
        <div className="md:col-span-8 h-[500px] md:h-[calc(100vh-120px)] bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
          <OrcaMap />
        </div>

        {/* Right column - Data panels */}
        <div className="md:col-span-4 space-y-2 md:max-h-[calc(100vh-120px)] md:overflow-y-auto">
          <SightingsFeed />
          <PopulationTracker />
          <HydrophonePanel />
          <SalmonRuns />
        </div>

        {/* Bottom row - Secondary panels */}
        <div className="md:col-span-4">
          <VesselTraffic />
        </div>
        <div className="md:col-span-4">
          <div className="space-y-2">
            <WaterQuality />
            <WeatherBuoys />
          </div>
        </div>
        <div className="md:col-span-4">
          <div className="space-y-2">
            <NewsFeed />
            <ThreatMatrix />
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-zinc-800 px-4 py-2 text-center">
        <div className="text-[8px] text-zinc-700">
          PNW Orca Watch | Orcasound | Center for Whale Research | NOAA | WDFW | Orca Network | PNW Orca Facebook Groups | GDELT | NDBC
        </div>
        <div className="text-[7px] text-zinc-800 mt-0.5">
          Not affiliated with any government agency. Data for educational purposes. Report sightings: 1-866-ORCAS-11
        </div>
      </footer>
    </div>
  );
}

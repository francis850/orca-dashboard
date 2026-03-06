"use client";

import dynamic from "next/dynamic";
import TensionPanel from "./components/TensionPanel";
import PredictionMarkets from "./components/PredictionMarkets";
import StrikeTimeline from "./components/StrikeTimeline";
import OrefAlerts from "./components/OrefAlerts";
import FlightTracker from "./components/FlightTracker";
import SatelliteMonitor from "./components/SatelliteMonitor";
import HormuzMonitor from "./components/HormuzMonitor";
import ThreatAnalysis from "./components/ThreatAnalysis";
import LiveFeed from "./components/LiveFeed";
import KurdishRhetoric from "./components/KurdishRhetoric";
import ThermalIntel from "./components/ThermalIntel";
import CorrelationTimeline from "./components/CorrelationTimeline";
import CasualtyTracker from "./components/CasualtyTracker";
import OilPriceTicker from "./components/OilPriceTicker";
import TurkishMedia from "./components/TurkishMedia";
import NOTAMs from "./components/NOTAMs";
import ShipTracker from "./components/ShipTracker";
import SentimentChart from "./components/SentimentChart";
import AlertsPanel from "./components/AlertsPanel";
import HistoricalComparison from "./components/HistoricalComparison";
import WarEconomy from "./components/WarEconomy";
import FlightDeviations from "./components/FlightDeviations";
import TelegramFeed from "./components/TelegramFeed";
import CongressTracker from "./components/CongressTracker";
import CurrencyStress from "./components/CurrencyStress";

// Leaflet must be client-only (no SSR)
const StrikeMap = dynamic(() => import("./components/StrikeMap"), { ssr: false });

export default function Dashboard() {
  return (
    <div className="min-h-screen xl:h-screen flex flex-col bg-black">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-2 border-b border-zinc-800 bg-zinc-950 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          <h1 className="text-sm font-bold text-white tracking-wide">OSINT DASHBOARD</h1>
          <span className="text-[10px] text-zinc-600 font-mono hidden md:inline">Iran Conflict Monitor</span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-zinc-600 font-mono">
          <OilPriceTicker />
          <span className="text-zinc-700 hidden lg:inline">|</span>
          <span className="hidden lg:inline">Live + Telegram + War Economy + 24 Sources</span>
          <span className="text-zinc-700">|</span>
          <span>v7.0</span>
          <span className="text-zinc-700 hidden sm:inline">|</span>
          <span className="hidden sm:inline">{new Date().toISOString().slice(0, 16)}Z</span>
        </div>
      </header>

      {/* OREF Alert Banner */}
      <div className="px-2 pt-1 shrink-0">
        <OrefAlerts />
      </div>

      {/* Main grid — responsive */}
      <div className="flex-1 grid grid-cols-1 md:grid-cols-12 gap-0 min-h-0">
        {/* Left sidebar */}
        <div className="md:col-span-4 xl:col-span-2 md:border-r border-zinc-800 flex flex-col gap-0 overflow-y-auto">
          <div className="p-2">
            <AlertsPanel />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <ThreatAnalysis />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <WarEconomy />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <HistoricalComparison />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <FlightTracker />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <FlightDeviations />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <TensionPanel />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <CasualtyTracker />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <CurrencyStress />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <SentimentChart />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <CorrelationTimeline />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <StrikeTimeline />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <KurdishRhetoric />
          </div>
          <div className="p-2 border-t border-zinc-800">
            <CongressTracker />
          </div>
        </div>

        {/* Center: Map */}
        <div className="md:col-span-8 xl:col-span-7 relative min-h-[300px] md:min-h-0">
          <StrikeMap />
        </div>

        {/* Right sidebar */}
        <div className="md:col-span-4 xl:col-span-3 md:border-l border-zinc-800 flex flex-col gap-0 overflow-y-auto xl:overflow-hidden">
          {/* Live Feed + Telegram take top half */}
          <div className="xl:flex-[3] xl:min-h-0">
            <LiveFeed />
          </div>
          {/* Intel panels below */}
          <div className="xl:flex-[3] border-t border-zinc-800 overflow-y-auto">
            <div className="p-2">
              <TelegramFeed />
            </div>
            <div className="p-2 border-t border-zinc-800">
              <ThermalIntel />
            </div>
            <div className="p-2 border-t border-zinc-800">
              <ShipTracker />
            </div>
            <div className="p-2 border-t border-zinc-800">
              <HormuzMonitor />
            </div>
            <div className="p-2 border-t border-zinc-800">
              <TurkishMedia />
            </div>
            <div className="p-2 border-t border-zinc-800">
              <NOTAMs />
            </div>
            <div className="p-2 border-t border-zinc-800">
              <SatelliteMonitor />
            </div>
            <div className="p-2 border-t border-zinc-800">
              <PredictionMarkets />
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="flex items-center justify-between px-4 py-1.5 border-t border-zinc-800 bg-zinc-950 text-[10px] text-zinc-600 font-mono shrink-0">
        <div className="flex items-center gap-4">
          <span className="hidden md:inline">FIRMS | GDELT | X/Twitter | Telegram | OREF | OpenSky | Sentinel-1 | Manifold | Polymarket | Yahoo Finance | Congress.gov | Nominatim | RSS</span>
          <span className="md:hidden">24 Sources Active</span>
        </div>
        <div className="flex items-center gap-4">
          <span className="hidden lg:inline">Live 2m | Telegram 3m | Flights 30s | OREF 10s | Alerts 30s | Economy 5m | Currency 10m</span>
          <span className="lg:hidden">Auto-refresh active</span>
        </div>
      </footer>
    </div>
  );
}

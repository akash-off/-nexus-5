"use client";

/**
 * page.tsx — Nexus 5G Slicer Dashboard  (v2)
 * Main dashboard page assembling all components in the 12-col grid layout.
 * WebSocket hook bootstrapped here; all child components read from Zustand store.
 *
 * Layout:
 *   Row 0 — Scenario banner (full width)
 *   Row 1 — 4× KPI Gauges
 *   Row 2 — ComparisonChart (8fr) | SliceTopology (4fr)
 *   Row 3 — BandwidthHeatmap (4fr) | RewardCurveChart (8fr)    ← NEW
 *   Row 4 — RLConsole (8fr) | ScenarioPanel (4fr)
 *   Row 5 — EdgeExportModal trigger (full width)
 *   Row 6 — Footer
 */

import React, { useEffect, useState } from "react";
import { useWebSocket } from "../../lib/useWebSocket";
import { useNexusStore } from "../../lib/store";
import TopNav from "../../components/TopNav";
import KPIGauge from "../../components/KPIGauge";
import ComparisonChart from "../../components/ComparisonChart";
import RLConsole from "../../components/RLConsole";
import ScenarioPanel from "../../components/ScenarioPanel";
import SliceTopology from "../../components/SliceTopology";
import EdgeExportModal from "../../components/EdgeExportModal";
import SLABreachAlert from "../../components/SLABreachAlert";
import RewardCurveChart from "../../components/RewardCurveChart";
import BandwidthHeatmap from "../../components/BandwidthHeatmap";

/* ────────────────────────────────────────────────────────── */
/* Bootstrap WebSocket inside top-level client component     */
/* ────────────────────────────────────────────────────────── */
function WSBootstrap() {
  useWebSocket();
  return null;
}

/* Live clock */
function LiveClock() {
  const [mounted, setMounted] = useState(false);
  const [time, setTime] = useState("");
  
  useEffect(() => {
    setMounted(true);
    setTime(new Date().toLocaleTimeString("en-GB", { hour12: false }));
    const id = setInterval(() => {
      setTime(new Date().toLocaleTimeString("en-GB", { hour12: false }));
    }, 1000);
    return () => clearInterval(id);
  }, []);
  
  if (!mounted) return <>--:--:--</>;
  return <>{time}</>;
}

export default function DashboardPage() {
  const kpi            = useNexusStore((s) => s.kpi);
  const activeScenario = useNexusStore((s) => s.activeScenario);

  const SCENARIO_LABEL: Record<string, string> = {
    normal:        "Normal Operations",
    city_marathon: "City Marathon",
    smart_factory: "Smart Factory",
  };

  const SCENARIO_COLOR: Record<string, string> = {
    normal:        "var(--accent-cyan)",
    city_marathon: "var(--accent-amber)",
    smart_factory: "var(--accent-magenta)",
  };

  return (
    <>
      {/* Background layers */}
      <div className="nexus-bg" aria-hidden="true" />
      <div className="grid-overlay" aria-hidden="true" />

      {/* WebSocket bootstrap (client-only) */}
      <WSBootstrap />

      {/* Top navigation */}
      <TopNav />

      {/* SLA Breach Alert toasts */}
      <SLABreachAlert />

      {/* Main scroll container */}
      <main
        style={{
          position: "relative",
          zIndex: 1,
          maxWidth: 1600,
          margin: "0 auto",
          padding: "20px 24px 40px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        {/* ── Scenario banner ── */}
        <div style={{
          display: "flex", alignItems: "center", gap: 10,
          padding: "8px 16px",
          background: `${SCENARIO_COLOR[activeScenario]}06`,
          border: `1px solid ${SCENARIO_COLOR[activeScenario]}18`,
          borderRadius: 10,
          flexWrap: "wrap",
          transition: "background 0.4s ease, border-color 0.4s ease",
        }}>
          <span
            className="dot-pulse cyan"
            style={{
              background: SCENARIO_COLOR[activeScenario],
              boxShadow: `0 0 8px ${SCENARIO_COLOR[activeScenario]}`,
            }}
          />
          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            Active scenario:
          </span>
          <span style={{ fontSize: 13, fontWeight: 700, color: SCENARIO_COLOR[activeScenario], transition: "color 0.4s ease" }}>
            {SCENARIO_LABEL[activeScenario]}
          </span>
          <span style={{ fontSize: 11, color: "var(--text-dim)", marginLeft: "auto" }}>
            System time:{" "}<span style={{ fontFamily: "var(--font-mono)" }}><LiveClock /></span>
          </span>
          <span className="badge badge-green" style={{ fontSize: 10 }}>
            RL Active ✓
          </span>
          <span className="badge badge-purple" style={{ fontSize: 10 }}>
            Simulation Mode ✓
          </span>
        </div>

        {/* ══════════════════════════════════════════════
            ROW 1 — KPI Gauges (4 × span-3 on 12-col)
            ══════════════════════════════════════════════ */}
        <section aria-label="Key Performance Indicators">
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            gap: 12,
          }}>
            <KPIGauge
              label="SLA Compliance"
              value={kpi.sla_compliance_pct}
              max={100}
              unit="%"
              color="green"
              threshold={{ warn: 95, crit: 90, direction: "below" }}
              subtitle="eMBB + URLLC + mMTC combined SLA score"
            />
            <KPIGauge
              label="Resource Efficiency"
              value={kpi.efficiency_pct}
              max={100}
              unit="%"
              color="cyan"
              threshold={{ warn: 80, crit: 70, direction: "below" }}
              subtitle={`+${Math.max(0, kpi.efficiency_pct - 62).toFixed(1)}% vs static baseline`}
            />
            <KPIGauge
              label="Inference Latency"
              value={kpi.inference_latency_ms}
              max={20}
              unit="ms"
              color="amber"
              threshold={{ warn: 10, crit: 15, direction: "above" }}
              subtitle="RL agent decision time (target < 10ms)"
              mono
            />
            <KPIGauge
              label="Agent Convergence"
              value={Math.round(kpi.agent_convergence * 100)}
              max={100}
              unit="%"
              color="cyan"
              subtitle={`Policy: ${kpi.agent_convergence > 0.9 ? "CONVERGED ✓" : "TRAINING…"}`}
            />
          </div>
        </section>

        {/* ══════════════════════════════════════════════
            ROW 2 — Comparison Charts (span-8) + Topology (span-4)
            ══════════════════════════════════════════════ */}
        <section
          aria-label="RL vs Baseline comparison and slice topology"
          style={{ display: "grid", gridTemplateColumns: "8fr 4fr", gap: 12 }}
        >
          <div style={{ minHeight: 360 }}>
            <ComparisonChart />
          </div>
          <div style={{ minHeight: 360 }}>
            <SliceTopology />
          </div>
        </section>

        {/* ══════════════════════════════════════════════
            ROW 3 — Bandwidth Heatmap (4fr) + Reward Curve (8fr)   NEW
            ══════════════════════════════════════════════ */}
        <section
          aria-label="Bandwidth heatmap and reward convergence"
          style={{ display: "grid", gridTemplateColumns: "5fr 7fr", gap: 12 }}
        >
          <div style={{ minHeight: 320 }}>
            <BandwidthHeatmap />
          </div>
          <div style={{ minHeight: 320 }}>
            <RewardCurveChart />
          </div>
        </section>

        {/* ══════════════════════════════════════════════
            ROW 4 — RL Console (span-8) + Scenario (span-4)
            ══════════════════════════════════════════════ */}
        <section
          aria-label="RL decision log and traffic scenario controls"
          style={{ display: "grid", gridTemplateColumns: "8fr 4fr", gap: 12 }}
        >
          <div style={{ minHeight: 380 }}>
            <RLConsole />
          </div>
          <div style={{ minHeight: 380 }}>
            <ScenarioPanel />
          </div>
        </section>

        {/* ══════════════════════════════════════════════
            ROW 5 — Edge Export (full width)
            ══════════════════════════════════════════════ */}
        <section aria-label="Edge deployment simulator">
          <EdgeExportModal />
        </section>

        {/* ── Footer ── */}
        <footer style={{
          textAlign: "center",
          padding: "16px 0 0",
          borderTop: "1px solid var(--border-subtle)",
          color: "var(--text-dim)",
          fontSize: 11,
          fontFamily: "var(--font-mono)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          flexWrap: "wrap",
        }}>
          <span>Nexus 5G Slicer — Phase 2 Dashboard</span>
          <span>·</span>
          <span>3GPP TS 23.501 compliant slicing architecture</span>
          <span>·</span>
          <span>FastAPI + Next.js 15 + Zustand + Recharts</span>
          <span>·</span>
          <span>PPO · Stable-Baselines3 · ONNX Export</span>
          <span>·</span>
          <span style={{ color: "var(--accent-cyan)" }}>Simulation Mode Active</span>
        </footer>
      </main>
    </>
  );
}

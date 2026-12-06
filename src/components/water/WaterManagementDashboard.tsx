'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Droplets,
  MapPin,
  TrendingUp,
  Users,
  Wrench,
  Clock,
  CheckCircle2,
  XCircle,
  AlertOctagon,
  FileText,
  Camera,
  Navigation,
  Activity,
  Shield,
  Zap,
} from 'lucide-react';

/**
 * Water Infrastructure Management Dashboard
 * Integrates complaint tracking, risk assessment, load simulation, and operational tools
 */

type DashboardTab = 
  | 'overview'
  | 'complaints'
  | 'sewage-proximity'
  | 'load-simulation'
  | 'valve-planning'
  | 'sinkhole-risk'
  | 'critical-customers'
  | 'contractor-damage'
  | 'dig-once'
  | 'crew-repairs'
  | 'citizen-reports';

export function WaterManagementDashboard() {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  const tabs: Array<{ id: DashboardTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Overview', icon: <Activity className="w-4 h-4" /> },
    { id: 'complaints', label: 'Complaints', icon: <AlertTriangle className="w-4 h-4" />, badge: 23 },
    { id: 'sewage-proximity', label: 'Sewage Proximity', icon: <AlertOctagon className="w-4 h-4" />, badge: 3 },
    { id: 'load-simulation', label: 'Load Simulator', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'valve-planning', label: 'Valve Planning', icon: <Zap className="w-4 h-4" /> },
    { id: 'sinkhole-risk', label: 'Sinkhole Risk', icon: <Shield className="w-4 h-4" />, badge: 2 },
    { id: 'critical-customers', label: 'Critical Customers', icon: <Users className="w-4 h-4" /> },
    { id: 'contractor-damage', label: 'Contractor Damage', icon: <FileText className="w-4 h-4" /> },
    { id: 'dig-once', label: 'Dig Once Calendar', icon: <MapPin className="w-4 h-4" /> },
    { id: 'crew-repairs', label: 'Crew Repairs', icon: <Wrench className="w-4 h-4" /> },
    { id: 'citizen-reports', label: 'Citizen Reports', icon: <Camera className="w-4 h-4" />, badge: 15 },
  ];

  return (
    <div className="fixed inset-0 bg-gradient-to-br from-[#020612] via-[#071124] to-[#0A1833] flex">
      {/* Left Sidebar Navigation */}
      <div className="w-64 border-r border-cyan-500/20 bg-[#050D1E]/90 backdrop-blur-sm flex flex-col">
        <div className="p-4 border-b border-cyan-500/20">
          <div className="flex items-center gap-2 mb-1">
            <Droplets className="w-6 h-6 text-cyan-400" />
            <h1 className="text-lg font-bold text-cyan-50">Water Management</h1>
          </div>
          <p className="text-[10px] text-slate-400 font-mono">Infrastructure Operations Center</p>
        </div>

        <nav className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-[3px] text-left transition-all text-[11px] font-medium ${
                activeTab === tab.id
                  ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/50'
                  : 'text-slate-300 hover:bg-cyan-500/10 hover:text-cyan-200 border border-transparent'
              }`}
            >
              <div className="flex items-center gap-2">
                {tab.icon}
                <span>{tab.label}</span>
              </div>
              {tab.badge !== undefined && (
                <span className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold ${
                  activeTab === tab.id 
                    ? 'bg-cyan-400 text-cyan-950' 
                    : 'bg-red-500/80 text-white'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-cyan-500/20 text-[10px] text-slate-400 font-mono">
          <div className="flex items-center justify-between mb-1">
            <span>System Status</span>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              Online
            </span>
          </div>
          <div className="text-[9px] text-slate-500">Last sync: 2 min ago</div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto">
        <div className="p-6">
          {activeTab === 'overview' && <OverviewPanel />}
          {activeTab === 'complaints' && <ComplaintsPanel />}
          {activeTab === 'sewage-proximity' && <SewageProximityPanel />}
          {activeTab === 'load-simulation' && <LoadSimulationPanel />}
          {activeTab === 'valve-planning' && <ValvePlanningPanel />}
          {activeTab === 'sinkhole-risk' && <SinkholeRiskPanel />}
          {activeTab === 'critical-customers' && <CriticalCustomersPanel />}
          {activeTab === 'contractor-damage' && <ContractorDamagePanel />}
          {activeTab === 'dig-once' && <DigOncePanel />}
          {activeTab === 'crew-repairs' && <CrewRepairsPanel />}
          {activeTab === 'citizen-reports' && <CitizenReportsPanel />}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// PANEL COMPONENTS (Placeholders - will be fully implemented)
// ============================================================================

function OverviewPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Infrastructure Operations Overview</h2>
        <p className="text-sm text-slate-400">Real-time monitoring and risk assessment for Bhopal water distribution network</p>
      </div>

      {/* Critical Alerts Row */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <AlertCard
          title="Open Complaints"
          value="23"
          trend="+5 today"
          status="warning"
          icon={<AlertTriangle className="w-5 h-5" />}
        />
        <AlertCard
          title="Escalated Issues"
          value="8"
          trend="Avg 12.4 days open"
          status="critical"
          icon={<Clock className="w-5 h-5" />}
        />
        <AlertCard
          title="Sewage Proximity Alerts"
          value="3"
          trend="2 critical"
          status="critical"
          icon={<AlertOctagon className="w-5 h-5" />}
        />
        <AlertCard
          title="Sinkhole Risk Segments"
          value="2"
          trend="1 urgent inspection"
          status="warning"
          icon={<Shield className="w-5 h-5" />}
        />
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <StatCard label="Critical Customers" value="18" subtext="Hospitals, Schools, Dialysis" icon={<Users className="w-4 h-4" />} />
        <StatCard label="Active Repairs" value="12" subtext="6 by crew, 6 scheduled" icon={<Wrench className="w-4 h-4" />} />
        <StatCard label="Citizen Reports (24h)" value="15" subtext="12 verified, 3 pending" icon={<Camera className="w-4 h-4" />} />
      </div>

      {/* Recent Activity Timeline */}
      <div className="border border-cyan-500/20 rounded-[4px] bg-[#0A1833]/60 p-4">
        <h3 className="text-sm font-bold text-cyan-300 uppercase tracking-wide mb-3">Recent Activity</h3>
        <div className="space-y-2 text-[11px]">
          <ActivityItem time="12 min ago" text="Crew Team Delta-5 completed repair REP-2026-1458" status="success" />
          <ActivityItem time="1 hour ago" text="Complaint CMP-2026-1247 escalated to Chief Engineer" status="warning" />
          <ActivityItem time="2 hours ago" text="New citizen report CIT-2026-3421 verified and assigned" status="info" />
          <ActivityItem time="3 hours ago" text="Sewage proximity alert SPA-001 flagged for urgent action" status="critical" />
        </div>
      </div>
    </div>
  );
}

function ComplaintsPanel() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-cyan-50 mb-1">Complaint Tracker & Escalation</h2>
          <p className="text-sm text-slate-400">Groups complaints by location, flags clusters open too long</p>
        </div>
        <button className="px-4 py-2 bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 rounded-[3px] text-cyan-100 text-sm font-medium transition-colors">
          + New Complaint
        </button>
      </div>

      <div className="text-sm text-cyan-50 p-4 border border-cyan-500/20 rounded-[4px] bg-[#0A1833]/60">
        <p className="font-semibold mb-2">🔴 Escalation Triggered: 2 Clusters</p>
        <ul className="text-[11px] text-slate-300 space-y-1 ml-4">
          <li>• Ward 42 (Malviya Nagar): 6 complaints averaging 12.4 days open</li>
          <li>• Ward 43 (TT Nagar): 4 complaints averaging 8.1 days open</li>
        </ul>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Full complaint tracking interface will display complaint clusters on map, individual complaint cards with photos, escalation workflows, and assignment tools.
      </div>
    </div>
  );
}

function SewageProximityPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Sewage-Source Proximity Alerts</h2>
        <p className="text-sm text-slate-400">Toilets, septic pits, and sewer lines near drinking water mains</p>
      </div>

      <div className="border border-red-500/40 rounded-[4px] bg-red-950/20 p-4">
        <div className="flex items-start gap-3">
          <AlertOctagon className="w-6 h-6 text-red-400 shrink-0" />
          <div className="text-sm">
            <p className="font-bold text-red-200 mb-1">CRITICAL: W-TRK-23 within 0.85m of poor-condition sewer line</p>
            <ul className="text-[11px] text-red-300/90 space-y-0.5 ml-4">
              <li>• Distance violates 1.0 m minimum separation standard</li>
              <li>• Water main age 28 years, approaching end of service life</li>
              <li>• Historical leak in this segment (2023-07)</li>
            </ul>
            <p className="text-[10px] text-red-200 font-semibold mt-2">→ URGENT: Pressure test within 7 days + water quality sampling</p>
          </div>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Full interface will show ranked list of proximity alerts with risk scores, map visualization, and inspection scheduling tools.
      </div>
    </div>
  );
}

function LoadSimulationPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">What-If Load Simulator</h2>
        <p className="text-sm text-slate-400">"If we add 15 tanks or raise supply by 4 MGD, which old mains get overstressed?"</p>
      </div>

      <div className="border border-cyan-500/30 rounded-[4px] bg-cyan-950/20 p-4">
        <h3 className="font-bold text-cyan-200 mb-2">Scenario: Kolar Zone Expansion</h3>
        <div className="text-[11px] text-cyan-100 space-y-1">
          <p>• Add 15 elevated tanks (50 KL each)</p>
          <p>• Increase supply by 4.0 MGD from Kolar WTP</p>
          <p>• Projected 1,850 new connections</p>
        </div>
        <div className="mt-3 pt-3 border-t border-cyan-500/20">
          <p className="text-sm font-semibold text-amber-300">⚠️ 2 mains overstressed {`(>rated pressure)`}:</p>
          <ul className="text-[11px] text-amber-200/90 space-y-0.5 ml-4 mt-1">
            <li>• W-TRK-23 (1998, 300mm DI): 5.6 bar projected vs 4.2 rated → <span className="font-bold">REPLACE BEFORE COMMISSIONING</span></li>
            <li>• W-DST-042-07 (2006, 200mm PVC): 4.3 bar projected vs 3.6 rated → Install PRV at tank outlet</li>
          </ul>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Full simulator will allow parameter input, run hydraulic models, display overstress zones on map, and generate recommendation reports.
      </div>
    </div>
  );
}

function ValvePlanningPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Valve & Shutoff Planner</h2>
        <p className="text-sm text-slate-400">When a pipe bursts, shows which valves to close, impact, and fastest isolation strategy</p>
      </div>

      <div className="border border-cyan-500/30 rounded-[4px] bg-[#0A1833]/60 p-4">
        <h3 className="font-bold text-cyan-200 mb-2">Example: Lok Bhavan Burst (36-hour leak)</h3>
        <div className="text-[11px] text-slate-300 space-y-2">
          <p><span className="font-semibold">Valves to close:</span> VAL-043-12 (downstream) → VAL-043-08 (upstream)</p>
          <p><span className="font-semibold">Estimated isolation:</span> 25 minutes</p>
          <p><span className="font-semibold">Affected:</span> 2,850 households, 142 businesses</p>
          <p className="text-red-300">🏥 Critical: Hamidia Hospital Emergency + Carmel School</p>
          <p><span className="font-semibold">Tanker routes:</span> Kolar WTP → Hospital (10 KL), Bag Sewania → School (5 KL)</p>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Full tool will auto-generate shutoff plans from burst reports, display valve network on map, and calculate impact zones in real-time.
      </div>
    </div>
  );
}

function SinkholeRiskPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Sinkhole & Road-Collapse Risk</h2>
        <p className="text-sm text-slate-400">Combines leak likelihood, soil type, and traffic to flag high-risk road segments</p>
      </div>

      <div className="border border-red-500/40 rounded-[4px] bg-red-950/20 p-4">
        <div className="flex items-start gap-3">
          <Shield className="w-6 h-6 text-red-400 shrink-0" />
          <div className="text-sm">
            <p className="font-bold text-red-200 mb-1">CRITICAL RISK: W-TRK-23 Arterial Road Segment (Score: 85/100)</p>
            <div className="grid grid-cols-3 gap-2 text-[10px] text-red-300/90 my-2">
              <div><span className="font-semibold">Pipe Age:</span> 28 years</div>
              <div><span className="font-semibold">Soil:</span> Expansive Clay (High erosion)</div>
              <div><span className="font-semibold">Traffic:</span> 18,500 avg daily (22% heavy)</div>
            </div>
            <p className="text-[10px] text-red-200 font-semibold">→ URGENT: GPR survey to detect voids + emergency replacement within 60 days</p>
          </div>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Full interface will rank all risk segments, show risk heat map overlay, and prioritize inspection schedules.
      </div>
    </div>
  );
}

function CriticalCustomersPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Critical-Customer Layer</h2>
        <p className="text-sm text-slate-400">Hospitals, schools, dialysis centers marked for priority repairs and tanker routing</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <CustomerCard
          name="Chirayu Medical College"
          type="🏥 Hospital"
          beds={350}
          backup="36 hours"
          priority={1}
          status="normal"
        />
        <CustomerCard
          name="Carmel Convent School"
          type="🏫 School"
          beds={1850}
          backup="12 hours"
          priority={2}
          status="normal"
        />
        <CustomerCard
          name="Apollo Dialysis Center"
          type="💉 Dialysis"
          beds={24}
          backup="8 hours"
          priority={1}
          status="normal"
        />
      </div>

      <div className="text-slate-400 text-sm">
        📊 Map view will display all critical customers, their supply lines, backup status, and generate priority-based tanker routes during outages.
      </div>
    </div>
  );
}

function ContractorDamagePanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Contractor Damage Log</h2>
        <p className="text-sm text-slate-400">Auto-records who was digging, where, when - with photo evidence for fines</p>
      </div>

      <div className="border border-amber-500/40 rounded-[4px] bg-amber-950/20 p-4">
        <div className="flex items-start justify-between mb-2">
          <div>
            <p className="font-bold text-amber-200">DMG-2026-089: NH-46 Widening Project</p>
            <p className="text-[11px] text-amber-300/80">Sharma Construction Pvt Ltd • NHAI</p>
          </div>
          <span className="px-2 py-0.5 rounded-[2px] bg-red-500/20 border border-red-400/50 text-red-200 text-[9px] font-bold">
            FINE ISSUED
          </span>
        </div>
        <p className="text-sm text-amber-100 mb-2">JCB struck 300mm DI main during trench excavation. High-pressure burst, 2.8 ML water loss.</p>
        <div className="flex items-center justify-between text-[11px] text-amber-200">
          <span>Repair Cost: ₹19,49,000</span>
          <span>Fine Status: Issued</span>
          <span>3 photos attached</span>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Full log will track all incidents, generate fine documents automatically, and analyze damage patterns by contractor/location.
      </div>
    </div>
  );
}

function DigOncePanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">"Dig Once" Project Calendar</h2>
        <p className="text-sm text-slate-400">Planned road, pipe, cable works across departments to share trenches</p>
      </div>

      <div className="border border-green-500/40 rounded-[4px] bg-green-950/20 p-4">
        <div className="flex items-center gap-2 mb-2">
          <CheckCircle2 className="w-5 h-5 text-green-400" />
          <p className="font-bold text-green-200">Shared Trench Opportunity: Malviya Nagar Main Road</p>
        </div>
        <div className="text-[11px] text-green-100 space-y-1 ml-7">
          <p>• <span className="font-semibold">Water Dept:</span> 300→400mm main replacement (Jan 15 - Feb 28)</p>
          <p>• <span className="font-semibold">BSNL Telecom:</span> 144F fiber cable installation (Jan 20 - Feb 10)</p>
          <p>• <span className="font-semibold">Coordination:</span> Approved - shared trench 1.25 km</p>
          <p className="text-green-300 font-semibold">💰 Estimated savings: ₹8.4 lakh (avoided re-excavation + pavement)</p>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Calendar view will show all planned projects on timeline, highlight coordination opportunities, and track permit approvals.
      </div>
    </div>
  );
}

function CrewRepairsPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Crew Repair App Logs</h2>
        <p className="text-sm text-slate-400">Crews log location, pipe material, cause, photo in 30 seconds - builds repair history database</p>
      </div>

      <div className="border border-cyan-500/30 rounded-[4px] bg-[#0A1833]/60 p-4">
        <div className="flex items-start justify-between mb-2">
          <div>
            <p className="font-bold text-cyan-200">REP-2026-1458 • Completed Nov 28</p>
            <p className="text-[11px] text-slate-300">Crew Lead: Ramesh Yadav (CREW-042-05)</p>
          </div>
          <span className="px-2 py-0.5 rounded-[2px] bg-green-500/20 border border-green-400/50 text-green-200 text-[9px] font-bold">
            LOGGED
          </span>
        </div>
        <div className="text-[11px] text-slate-300 space-y-1">
          <p><span className="font-semibold">Asset:</span> W-DST-042-12 (200mm PVC, 14 years old)</p>
          <p><span className="font-semibold">Cause:</span> Joint failure - rubber gasket deterioration</p>
          <p><span className="font-semibold">Repair:</span> Joint seal (85 min, 3-person crew)</p>
          <p className="text-amber-300 italic">💡 Lesson: PVC joints failing in expansive clay areas during monsoon - recommend flexible joints</p>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Mobile app interface for field crews + analytics dashboard showing failure patterns, repeat locations, and predictive maintenance insights.
      </div>
    </div>
  );
}

function CitizenReportsPanel() {
  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold text-cyan-50 mb-1">Citizen Reporting & Ward Status</h2>
        <p className="text-sm text-slate-400">Photo + location reporting with public ward pages showing supply status and repairs</p>
      </div>

      <div className="border border-blue-500/40 rounded-[4px] bg-blue-950/20 p-4">
        <div className="flex items-start gap-3">
          <Camera className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <div className="flex items-start justify-between mb-1">
              <div>
                <p className="font-bold text-blue-200">CIT-2026-3421 • Priya Sharma</p>
                <p className="text-[10px] text-blue-300/80">Arera Colony E-Block • Dec 2, 08:15 AM</p>
              </div>
              <span className="px-2 py-0.5 rounded-[2px] bg-green-500/20 border border-green-400/50 text-green-200 text-[9px] font-bold">
                VERIFIED
              </span>
            </div>
            <p className="text-sm text-blue-100 mb-1">Small leak from pipe joint, water pooling on footpath</p>
            <div className="flex items-center gap-2 text-[10px] text-blue-200">
              <span>✓ Verified</span>
              <span>•</span>
              <span>Assigned to crew</span>
              <span>•</span>
              <span>1 photo</span>
              <span>•</span>
              <span>12m GPS accuracy</span>
            </div>
          </div>
        </div>
      </div>

      <div className="text-slate-400 text-sm">
        📊 Public-facing ward dashboard shows supply hours, active repairs, water quality status. Citizen app allows photo upload with GPS tagging and complaint tracking.
      </div>
    </div>
  );
}

// ============================================================================
// SHARED UI COMPONENTS
// ============================================================================

function AlertCard({ title, value, trend, status, icon }: {
  title: string;
  value: string;
  trend: string;
  status: 'critical' | 'warning' | 'info';
  icon: React.ReactNode;
}) {
  const colors = {
    critical: 'border-red-500/50 bg-red-950/30 text-red-200',
    warning: 'border-amber-500/50 bg-amber-950/30 text-amber-200',
    info: 'border-cyan-500/50 bg-cyan-950/30 text-cyan-200',
  };

  return (
    <div className={`p-3 rounded-[4px] border ${colors[status]}`}>
      <div className="flex items-start justify-between mb-2">
        <div className="text-[11px] font-medium opacity-90">{title}</div>
        <div className="opacity-75">{icon}</div>
      </div>
      <div className="text-2xl font-bold mb-0.5">{value}</div>
      <div className="text-[10px] opacity-75">{trend}</div>
    </div>
  );
}

function StatCard({ label, value, subtext, icon }: {
  label: string;
  value: string;
  subtext: string;
  icon: React.ReactNode;
}) {
  return (
    <div className="p-3 rounded-[4px] border border-cyan-500/30 bg-[#0A1833]/60">
      <div className="flex items-center gap-2 mb-2 text-cyan-300">
        <div className="w-4 h-4">{icon}</div>
        <div className="text-[11px] font-medium">{label}</div>
      </div>
      <div className="text-xl font-bold text-cyan-50">{value}</div>
      <div className="text-[10px] text-slate-400">{subtext}</div>
    </div>
  );
}

function ActivityItem({ time, text, status }: {
  time: string;
  text: string;
  status: 'success' | 'warning' | 'info' | 'critical';
}) {
  const colors = {
    success: 'text-emerald-400',
    warning: 'text-amber-400',
    info: 'text-cyan-400',
    critical: 'text-red-400',
  };

  return (
    <div className="flex items-start gap-2">
      <span className={`inline-block w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${colors[status]}`}></span>
      <div className="flex-1">
        <div className="text-slate-200">{text}</div>
        <div className="text-[10px] text-slate-500">{time}</div>
      </div>
    </div>
  );
}

function CustomerCard({ name, type, beds, backup, priority, status }: {
  name: string;
  type: string;
  beds: number;
  backup: string;
  priority: number;
  status: string;
}) {
  return (
    <div className="p-3 rounded-[4px] border border-cyan-500/30 bg-[#0A1833]/60">
      <div className="flex items-start justify-between mb-2">
        <div className="text-sm font-bold text-cyan-100">{type}</div>
        <span className={`px-1.5 py-0.5 rounded-[2px] text-[8px] font-bold ${
          priority === 1 ? 'bg-red-500/20 border border-red-400/50 text-red-200' : 'bg-amber-500/20 border border-amber-400/50 text-amber-200'
        }`}>
          P{priority}
        </span>
      </div>
      <div className="text-xs text-cyan-50 font-medium mb-2">{name}</div>
      <div className="text-[10px] text-slate-300 space-y-0.5">
        <div>Capacity: {beds}</div>
        <div>Backup: {backup}</div>
        <div className="flex items-center gap-1">
          <span className={`w-1.5 h-1.5 rounded-full ${status === 'normal' ? 'bg-emerald-400' : 'bg-red-400'}`}></span>
          <span className={status === 'normal' ? 'text-emerald-400' : 'text-red-400'}>
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </span>
        </div>
      </div>
    </div>
  );
}

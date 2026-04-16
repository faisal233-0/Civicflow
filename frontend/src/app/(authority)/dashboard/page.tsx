"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { LayoutDashboard, Map as MapIcon, Clock, AlertTriangle, CheckCircle2, ShieldCheck } from "lucide-react";
import dynamic from "next/dynamic";

const Map = dynamic(() => import("@/components/Map"), { ssr: false });

// Simple distance function (Haversine)
function getDistance(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371e3;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export default function AuthorityDashboard() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [issues, setIssues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("queue");
  const [resolutionModalOpen, setResolutionModalOpen] = useState(false);
  const [selectedIssue, setSelectedIssue] = useState<any>(null);
  const [resolutionFile, setResolutionFile] = useState<File | null>(null);
  const [resolutionPreview, setResolutionPreview] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [verificationError, setVerificationError] = useState<string | null>(null);
  const [officerLocation, setOfficerLocation] = useState<{lat: number, lng: number} | null>(null);

  useEffect(() => {
    const fetchIssues = () => {
      fetch("http://localhost:8000/issues")
        .then((res) => res.json())
        .then((data) => {
          if (data.status === "success") {
            setIssues(data.issues);
          }
          setLoading(false);
        })
        .catch((err) => {
          console.error(err);
          setLoading(false);
        });
    };

    fetchIssues(); // Initial load

    // Auto-refresh the dashboard every 5 seconds for the presentation
    const interval = setInterval(fetchIssues, 5000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  const handleUpdateStatus = async (issueId: string, newStatus: string) => {
    if (newStatus === "Resolved") {
      const issue = issues.find(i => i.id === issueId);
      setSelectedIssue(issue);
      setResolutionModalOpen(true);
      return;
    }

    setUpdating(issueId);
    try {
      const res = await fetch(`http://localhost:8000/issues/${issueId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        setIssues(issues.map(i => i.id === issueId ? { ...i, status: newStatus } : i));
      }
    } catch (e) {
      alert("Failed to update status");
    } finally {
      setUpdating(null);
    }
  };

  const submitResolution = async () => {
    if (!resolutionFile || !selectedIssue) return;
    setIsVerifying(true);
    setVerificationError(null);

    // 1. Get current location for verification (Simulating metadata check)
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude, longitude } = pos.coords;
      const distance = getDistance(latitude, longitude, selectedIssue.lat, selectedIssue.lng);

      if (distance > 50) {
        setVerificationError(`Location mismatch detected (${Math.round(distance)}m). Please upload photo from the actual site.`);
        setIsVerifying(false);
        return;
      }

      // 2. Upload photo to Supabase
      try {
        const { createClient } = await import("@supabase/supabase-js");
        const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
        
        const fileExt = resolutionFile.name.split('.').pop();
        const fileName = `resolutions/${Date.now()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('photos').upload(fileName, resolutionFile);

        if (uploadError) throw uploadError;

        const { data: { publicUrl } } = supabase.storage.from('photos').getPublicUrl(fileName);

        // 3. Update status in backend
        const res = await fetch(`http://localhost:8000/issues/${selectedIssue.id}/status`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            status: "Resolved",
            resolution_photo_url: publicUrl,
            resolution_lat: latitude,
            resolution_lng: longitude
          })
        });

        if (res.ok) {
          setIssues(issues.map(i => i.id === selectedIssue.id ? { ...i, status: "Resolved", resolution_photo_url: publicUrl } : i));
          setResolutionModalOpen(false);
          setResolutionFile(null);
          setResolutionPreview(null);
        } else {
          setVerificationError("Failed to update status on server.");
        }
      } catch (e: any) {
        setVerificationError("Upload failed: " + e.message);
      } finally {
        setIsVerifying(false);
      }
    }, () => {
      setVerificationError("Unable to verify location. Geographic check required for resolution.");
      setIsVerifying(false);
    });
  };

  const openIssues = issues.filter(i => i.status !== "Resolved");
  const highSeverityCount = openIssues.filter(i => i.severity === "high").length;

  // SLA Breaches are now calculated securely in the backend
  const breachedIssues = openIssues.filter(issue => issue.is_breached);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center p-4 selection:bg-indigo-500/30 relative overflow-hidden">
        <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/10 blur-[120px] pointer-events-none" />

        <div className="w-full max-w-md animate-in fade-in zoom-in-95 duration-500 relative z-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center bg-indigo-500/20 text-indigo-400 w-16 h-16 rounded-2xl shadow-inner border border-indigo-500/30 mb-4">
              <ShieldCheck className="h-8 w-8" />
            </div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Authority Portal</h1>
            <p className="text-slate-400 mt-2 font-medium">Secure municipal access required</p>
          </div>

          <Card className="bg-slate-900/80 backdrop-blur-xl border-slate-800 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden">
            <CardContent className="space-y-6 pt-8 px-8 pb-8">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Official Email</label>
                <input type="email" value="priya@municipality.gov" readOnly className="w-full bg-slate-950 border border-slate-800 rounded-xl h-12 px-4 text-slate-300 focus:outline-none opacity-70 cursor-not-allowed shadow-inner" />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Secure Passphrase</label>
                <input type="password" value="**********" readOnly className="w-full bg-slate-950 border border-slate-800 rounded-xl h-12 px-4 text-slate-500 focus:outline-none opacity-70 cursor-not-allowed shadow-inner text-2xl tracking-[0.4em]" />
              </div>

              <Button onClick={() => setIsAuthenticated(true)} className="w-full h-14 bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-400 text-white font-black tracking-wide text-lg rounded-xl shadow-[0_0_30px_-5px_rgba(79,70,229,0.4)] hover:shadow-[0_0_40px_-5px_rgba(79,70,229,0.6)] transition-all mt-4 border border-indigo-500/50">
                Authenticate
              </Button>
            </CardContent>
            <div className="bg-slate-950/50 py-4 border-t border-slate-800">
              <p className="text-[10px] text-center font-bold uppercase tracking-widest text-slate-600">Authorized personnel only • IP Logged</p>
            </div>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex font-sans text-slate-300 selection:bg-indigo-500/30">
      {/* Sidebar */}
      <aside className="w-72 bg-slate-900 border-r border-slate-800 flex flex-col transition-all shrink-0">
        <div className="p-6 border-b border-slate-800">
          <h2 className="text-2xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-teal-400 flex items-center gap-2">
            <LayoutDashboard className="h-6 w-6 text-indigo-500" />
            CivicFlow
          </h2>
          <p className="text-xs text-slate-500 mt-1 uppercase tracking-wider font-semibold">Authority Portal</p>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2">
          <button
            onClick={() => setActiveTab('queue')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${activeTab === 'queue' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
          >
            <LayoutDashboard className="h-5 w-5" /> Issue Queue
          </button>

          <button
            onClick={() => setActiveTab('heatmap')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition-colors ${activeTab === 'heatmap' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'}`}
          >
            <MapIcon className="h-5 w-5" /> Ward Heatmap
          </button>

          <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-slate-400 hover:bg-slate-800 transition-colors">
            <CheckCircle2 className="h-5 w-5" /> Resolved Cases
          </button>
        </nav>

        <div className="p-6 border-t border-slate-800 flex items-center gap-3 mt-auto bg-slate-950/50">
          <div className="h-10 w-10 rounded-full bg-indigo-500 flex items-center justify-center text-white font-bold text-lg border-2 border-slate-800 shadow-md">
            P
          </div>
          <div>
            <p className="text-sm font-bold text-white">Ward Officer Priya</p>
            <p className="text-xs text-indigo-400 font-medium">South Delhi District</p>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        <header className="h-20 border-b border-slate-800 flex justify-between items-center px-8 bg-slate-900/50 backdrop-blur-md sticky top-0 z-10">
          <h1 className="text-2xl font-bold text-white tracking-tight">
            {activeTab === 'queue' ? 'Issue Queue Overview' : 'Geographic Heatmap'}
          </h1>
          <div className="flex gap-4">
            <Button variant="outline" className="border-slate-700 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors">Export CSV</Button>
          </div>
        </header>

        <div className="flex-1 p-8 overflow-y-auto">
          {/* KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="bg-slate-900 border-slate-800 shadow-xl overflow-hidden hover:border-slate-700 transition-colors">
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-semibold text-slate-400 uppercase tracking-wider">Active Issues</CardTitle>
                <div className="p-2 bg-indigo-500/10 rounded-lg"><LayoutDashboard className="h-5 w-5 text-indigo-400" /></div>
              </CardHeader>
              <CardContent>
                <div className="text-5xl font-black text-white px-2 tracking-tighter">{openIssues.length}</div>
                <p className="text-xs text-slate-500 mt-3 flex items-center gap-1 font-medium"><span className="text-teal-400 font-bold bg-teal-400/10 px-2 py-0.5 rounded shadow-sm">+12%</span> vs last week</p>
              </CardContent>
            </Card>

            <Card className="bg-slate-900 border-slate-800 shadow-xl relative overflow-hidden hover:border-slate-700 transition-colors">
              <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/10 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-semibold text-slate-400 uppercase tracking-wider">High Severity</CardTitle>
                <div className="p-2 bg-orange-500/10 rounded-lg"><AlertTriangle className="h-5 w-5 text-orange-500" /></div>
              </CardHeader>
              <CardContent>
                <div className="text-5xl font-black text-orange-400 px-2 tracking-tighter">{highSeverityCount}</div>
                <p className="text-xs text-slate-500 mt-3 font-medium">Requires resolution under 48h</p>
              </CardContent>
            </Card>

            <Card className={`bg-slate-900 shadow-xl border relative overflow-hidden transition-all duration-500 ${breachedIssues.length > 0 ? 'border-red-500/50 shadow-red-500/10' : 'border-slate-800 hover:border-slate-700'}`}>
              <div className={`absolute top-0 right-0 w-32 h-32 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none transition-colors duration-1000 ${breachedIssues.length > 0 ? 'bg-red-500/20' : 'bg-teal-500/10'}`}></div>
              <CardHeader className="pb-2 flex flex-row items-center justify-between">
                <CardTitle className="text-sm font-semibold text-slate-400 uppercase tracking-wider">SLA Breaches</CardTitle>
                <div className={`p-2 rounded-lg ${breachedIssues.length > 0 ? 'bg-red-500/10' : 'bg-teal-500/10'}`}>
                  <Clock className={`h-5 w-5 ${breachedIssues.length > 0 ? 'text-red-500' : 'text-teal-500'}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className={`text-5xl font-black px-2 tracking-tighter ${breachedIssues.length > 0 ? 'text-red-500' : 'text-white'}`}>{breachedIssues.length}</div>
                <p className="text-xs text-slate-500 mt-3 font-medium">{breachedIssues.length > 0 ? 'Escalation sequence initiated' : 'All SLAs are currently met'}</p>
              </CardContent>
            </Card>
          </div>

          {/* Conditional Content */}
          {activeTab === 'queue' ? (
            <Card className="bg-slate-900 border-slate-800 shadow-xl overflow-hidden animate-in fade-in duration-700">
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs uppercase bg-slate-950/80 text-slate-400 border-b border-slate-800 font-bold">
                    <tr>
                      <th className="px-6 py-5 tracking-wider">Reference ID</th>
                      <th className="px-6 py-5 tracking-wider">Category</th>
                      <th className="px-6 py-5 tracking-wider">Severity</th>
                      <th className="px-6 py-5 tracking-wider">Status</th>
                      <th className="px-6 py-5 tracking-wider">Logged Date</th>
                      <th className="px-6 py-5 tracking-wider">SLA Status</th>
                      <th className="px-6 py-5 text-right tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/50">
                    {loading ? (
                      <tr><td colSpan={7} className="text-center py-12 text-slate-500 font-medium">Loading live data from Supabase...</td></tr>
                    ) : issues.length === 0 ? (
                      <tr><td colSpan={7} className="text-center py-12 text-slate-500 font-medium">No issues found in the database.</td></tr>
                    ) : (
                      issues.map((issue) => {
                        const isBreached = issue.is_breached;
                        return (
                          <tr key={issue.id} className={`hover:bg-slate-800/50 transition-colors ${isBreached ? 'bg-red-500/[0.03]' : ''}`}>
                            <td className="px-6 py-5 font-bold text-slate-200">{issue.reference_id}</td>
                            <td className="px-6 py-5 capitalize text-slate-300 font-medium tracking-wide">
                              <div className="flex items-center gap-3">
                                {issue.photo_url ? (
                                  <img src={issue.photo_url} alt="Issue" className="w-10 h-10 rounded-md object-cover border border-slate-700 shadow-sm" />
                                ) : (
                                  <div className="w-10 h-10 rounded-md bg-slate-800 border border-slate-700 flex items-center justify-center text-slate-500 text-xs">No img</div>
                                )}
                                <span>{issue.category.replace("-", " ")}</span>
                              </div>
                            </td>
                            <td className="px-6 py-5">
                              <span className={`px-3 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest shadow-sm ${issue.severity === 'high' ? 'bg-orange-500/10 text-orange-500 border border-orange-500/20' :
                                issue.severity === 'medium' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/20' :
                                  'bg-teal-500/10 text-teal-400 border border-teal-500/20'
                                }`}>
                                {issue.severity}
                              </span>
                            </td>
                            <td className="px-6 py-5">
                              <span className={`px-3 py-1.5 rounded-md text-xs font-bold uppercase border shadow-sm ${issue.status === 'Resolved' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
                                  issue.status === 'In Progress' ? 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400' :
                                    'bg-slate-800 border-slate-700 text-slate-300'
                                }`}>
                                {issue.status}
                              </span>
                            </td>
                            <td className="px-6 py-5 text-slate-400 font-medium">
                              {new Date(issue.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                            </td>
                            <td className="px-6 py-5">
                              {issue.status === 'Resolved' ? (
                                <span className="text-emerald-500/50 text-xs font-semibold tracking-wide uppercase">Closed</span>
                              ) : isBreached ? (
                                <span className="flex items-center justify-center gap-1.5 text-xs font-black text-red-400 bg-red-500/10 px-2 py-1.5 rounded-md border border-red-500/20 w-max shadow-sm tracking-wide uppercase"><AlertTriangle className="h-3.5 w-3.5" /> Breach</span>
                              ) : (
                                <span className="text-slate-500 text-xs font-semibold tracking-wide uppercase">On track</span>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right">
                              <Select
                                defaultValue={issue.status}
                                onValueChange={(val) => handleUpdateStatus(issue.id, val)}
                                disabled={updating === issue.id}
                              >
                                <SelectTrigger className="w-[140px] h-9 bg-slate-900 border-slate-700 text-xs font-semibold tracking-wide text-slate-300 ml-auto focus:ring-1 focus:ring-indigo-500 focus:ring-offset-0">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-slate-800 border-slate-700 text-slate-200">
                                  <SelectItem value="Logged">Logged</SelectItem>
                                  <SelectItem value="In Progress">In Progress</SelectItem>
                                  <SelectItem value="Resolved">Resolved</SelectItem>
                                </SelectContent>
                              </Select>
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          ) : (
            <Card className="bg-slate-900 border-slate-800 shadow-2xl overflow-hidden h-[600px] flex flex-col relative animate-in fade-in zoom-in-95 duration-500">
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950 to-transparent p-6 z-10 pointer-events-none flex justify-between items-end h-48">
                <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-700 rounded-2xl p-5 pointer-events-auto shadow-2xl">
                  <h3 className="text-white font-bold mb-3 tracking-tight">Ward Heatmap Density</h3>
                  <div className="flex gap-4 items-center">
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-300"><div className="w-3 h-3 rounded-full bg-red-400 shadow-[0_0_10px_rgba(248,113,113,0.8)]"></div> High Density</span>
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-300"><div className="w-3 h-3 rounded-full bg-orange-400 shadow-[0_0_10px_rgba(251,146,60,0.8)]"></div> Med Density</span>
                  </div>
                </div>
              </div>
              <div className="w-full h-full relative z-0">
                <Map position={null} setPosition={() => { }} issues={issues} />
              </div>
            </Card>
          )}

        </div>
      </main>

      {/* Resolution Modal */}
      {resolutionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-in fade-in duration-300">
          <Card className="w-full max-w-lg bg-slate-900 border-slate-800 shadow-2xl">
            <CardHeader>
              <CardTitle className="text-white flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                Resolve Ticket: {selectedIssue?.reference_id}
              </CardTitle>
              <CardDescription className="text-slate-400">
                You are strictly required to upload a resolution photo from the site to close this ticket.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">Official Evidence</label>
                <div className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${resolutionPreview ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-slate-800 hover:border-slate-700 bg-slate-950/50'}`}>
                  {resolutionPreview ? (
                    <div className="relative group">
                      <img src={resolutionPreview} className="mx-auto h-48 w-full object-cover rounded-lg shadow-xl" />
                      <button 
                        onClick={() => {setResolutionFile(null); setResolutionPreview(null);}}
                        className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        ×
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="mx-auto w-12 h-12 bg-slate-800 rounded-full flex items-center justify-center text-slate-400">
                        <MapIcon className="h-6 w-6" />
                      </div>
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-white">Capture or upload photo</p>
                        <p className="text-xs text-slate-500">Must contain geographic metadata</p>
                      </div>
                      <input 
                        type="file" 
                        accept="image/*" 
                        capture="environment"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setResolutionFile(file);
                            setResolutionPreview(URL.createObjectURL(file));
                          }
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                      />
                    </div>
                  )}
                </div>
              </div>

              {verificationError && (
                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-lg flex gap-3 text-red-400">
                  <AlertTriangle className="h-5 w-5 shrink-0" />
                  <p className="text-sm font-medium">{verificationError}</p>
                </div>
              )}
            </CardContent>
            <div className="p-6 border-t border-slate-800 flex gap-3">
              <Button 
                variant="outline" 
                className="flex-1 border-slate-700 text-slate-400"
                onClick={() => {
                  setResolutionModalOpen(false);
                  setResolutionFile(null);
                  setResolutionPreview(null);
                  setVerificationError(null);
                }}
              >
                Cancel
              </Button>
              <Button 
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold disabled:opacity-50"
                disabled={!resolutionFile || isVerifying}
                onClick={submitResolution}
              >
                {isVerifying ? "Verifying GPS..." : "Confirm & Resolve"}
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}

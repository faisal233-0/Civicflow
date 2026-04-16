"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { AlertTriangle, Clock, ShieldAlert, BarChart3, Users, MapIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AdminDashboard() {
  const [issues, setIssues] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("escalated");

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
        .catch(console.error);
    };

    fetchIssues();
    const interval = setInterval(fetchIssues, 10000);
    return () => clearInterval(interval);
  }, []);

  const escalatedIssues = issues.filter(i => i.is_escalated || i.status === 'Logged' && i.is_breached);
  const allOpenIssues = issues.filter(i => i.status !== 'Resolved');

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col font-sans text-slate-300">
      {/* Top Header */}
      <header className="h-20 border-b border-slate-800 flex justify-between items-center px-12 bg-slate-900 shadow-2xl z-20">
        <div className="flex items-center gap-4">
          <div className="bg-red-500/20 p-2 rounded-lg">
             <ShieldAlert className="h-8 w-8 text-red-500" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white tracking-tight">Executive Command Center</h1>
            <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold">Senior Management Console</p>
          </div>
        </div>
        <div className="flex gap-4">
          <div className="flex items-center gap-3 bg-slate-800/50 px-4 py-2 rounded-xl border border-slate-700">
             <div className="h-2 w-2 rounded-full bg-teal-400 animate-pulse"></div>
             <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Live System Feed</span>
          </div>
        </div>
      </header>

      <div className="flex-1 flex">
        {/* Sidebar */}
        <aside className="w-80 bg-slate-900 border-r border-slate-800 p-8 space-y-8">
           <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-600 uppercase tracking-widest">Navigation</label>
              <nav className="space-y-2">
                <button 
                  onClick={() => setActiveTab('escalated')}
                  className={`w-full flex items-center gap-3 px-4 py-4 rounded-2xl font-bold transition-all ${activeTab === 'escalated' ? 'bg-red-600 text-white shadow-lg shadow-red-600/20' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'}`}
                >
                  <AlertTriangle className="h-5 w-5" /> Escalated Issues
                </button>
                <button 
                   onClick={() => setActiveTab('analytics')}
                   className={`w-full flex items-center gap-3 px-4 py-4 rounded-2xl font-bold transition-all ${activeTab === 'analytics' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20' : 'text-slate-500 hover:bg-slate-800 hover:text-slate-300'}`}
                >
                  <BarChart3 className="h-5 w-5" /> Performance Data
                </button>
                <button className="w-full flex items-center gap-3 px-4 py-4 rounded-2xl font-bold text-slate-500 hover:bg-slate-800 transition-all">
                  <Users className="h-5 w-5" /> Officer Efficiency
                </button>
              </nav>
           </div>

           <Card className="bg-slate-950 border-slate-800 p-6 shadow-inner">
              <p className="text-[10px] font-black text-slate-600 uppercase tracking-widest mb-4">Quick Stats</p>
              <div className="space-y-4">
                 <div>
                    <p className="text-2xl font-black text-white">{escalatedIssues.length}</p>
                    <p className="text-[10px] text-red-500 font-bold uppercase tracking-wider">Critical Failures</p>
                 </div>
                 <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-red-500" style={{ width: `${(escalatedIssues.length / (allOpenIssues.length || 1)) * 100}%` }}></div>
                 </div>
              </div>
           </Card>
        </aside>

        {/* Content Area */}
        <main className="flex-1 p-12 overflow-y-auto">
          {activeTab === 'escalated' ? (
            <div className="space-y-8">
               <div className="flex justify-between items-end">
                  <div>
                    <h2 className="text-4xl font-extrabold text-white tracking-tighter">Escalated Emergency Queue</h2>
                    <p className="text-slate-400 mt-2">These issues have breached the 48-hour SLA or have been flagged by the Citizen Jury.</p>
                  </div>
                  <div className="bg-red-500/10 border border-red-500/20 px-6 py-3 rounded-2xl">
                     <span className="text-red-500 font-black text-sm uppercase tracking-widest">Immediate Action Required</span>
                  </div>
               </div>

               <div className="grid grid-cols-1 gap-4">
                  {loading ? (
                    <div className="py-20 text-center text-slate-500 font-bold uppercase tracking-widest animate-pulse">Synchronizing Data...</div>
                  ) : escalatedIssues.length === 0 ? (
                    <div className="py-20 text-center bg-slate-900 rounded-3xl border border-slate-800">
                       <ShieldAlert className="h-12 w-12 text-slate-700 mx-auto mb-4" />
                       <p className="text-slate-400 font-bold">No escalated issues currently detected.</p>
                    </div>
                  ) : (
                    escalatedIssues.map(issue => (
                      <Card key={issue.id} className="bg-slate-900 border-red-500/30 border-l-4 shadow-[0_10px_40px_-15px_rgba(0,0,0,0.5)] hover:border-red-500 transition-all overflow-hidden group">
                        <CardContent className="p-0 flex items-stretch">
                           <div className="w-48 bg-slate-950 p-4 border-r border-slate-800 flex flex-col justify-center items-center gap-2">
                              {issue.photo_url ? (
                                <img src={issue.photo_url} className="w-32 h-32 object-cover rounded-xl border border-slate-800 shadow-2xl" />
                              ) : (
                                <div className="w-32 h-32 bg-slate-900 rounded-xl border border-slate-800 flex items-center justify-center text-slate-600 uppercase text-[10px] font-bold">No Image</div>
                              )}
                           </div>
                           <div className="flex-1 p-8">
                              <div className="flex justify-between items-start mb-4">
                                 <div>
                                    <span className="text-red-500 text-[10px] font-black uppercase tracking-[0.2em] mb-1 block">Priority: {issue.priority_level || 'Emergency'}</span>
                                    <h3 className="text-2xl font-black text-white capitalize tracking-tight">{issue.category.replace("-", " ")}</h3>
                                    <p className="text-slate-500 text-sm flex items-center gap-2 mt-1 font-medium"><MapIcon className="h-4 w-4" /> {issue.lat.toFixed(4)}, {issue.lng.toFixed(4)}</p>
                                 </div>
                                 <div className="text-right">
                                    <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Reference ID</p>
                                    <p className="text-xl font-bold text-slate-200">#{issue.reference_id}</p>
                                 </div>
                              </div>
                              <p className="text-slate-400 line-clamp-2 max-w-2xl text-lg italic">"{issue.description || 'No detailed description provided.'}"</p>
                           </div>
                           <div className="w-64 p-8 bg-slate-950/30 border-l border-slate-800/50 flex flex-col justify-center items-end gap-3">
                              <div className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-full border border-slate-800">
                                 <Clock className="h-3 w-3 text-orange-500" />
                                 <span className="text-[10px] font-black text-orange-400 uppercase tracking-widest">
                                    {Math.round((new Date().getTime() - new Date(issue.created_at).getTime()) / (1000 * 3600))} Hours Pending
                                 </span>
                              </div>
                              <Button className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl mt-2 transition-transform group-hover:scale-105">Re-Assign Officer</Button>
                              <Button className="w-full bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl shadow-lg shadow-red-600/20">Executive Override</Button>
                           </div>
                        </CardContent>
                      </Card>
                    ))
                  )}
               </div>
            </div>
          ) : (
             <div className="flex items-center justify-center h-full">
                <div className="text-center">
                   <BarChart3 className="h-20 w-20 text-slate-800 mx-auto mb-6" />
                   <h3 className="text-2xl font-black text-white uppercase tracking-widest">Analytics Layer Restricted</h3>
                   <p className="text-slate-500 mt-2 font-medium">Please authenticate as Regional Administrator to view performance KPIs.</p>
                </div>
             </div>
          )}
        </main>
      </div>
    </div>
  );
}

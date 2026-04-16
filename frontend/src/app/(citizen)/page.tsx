"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { AlertCircle, ArrowRight, ShieldCheck, MapPin, Trophy, Star } from "lucide-react";
import { useState, useEffect } from "react";

export default function CitizenHome() {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);

  useEffect(() => {
    fetch("http://localhost:8000/leaderboard")
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') {
          setLeaderboard(data.leaderboard);
        }
      })
      .catch(console.error);
  }, []);
  return (
    <main className="relative min-h-screen flex flex-col items-center justify-center overflow-hidden bg-slate-950 text-slate-50 selection:bg-indigo-500/30">
      {/* Background gradients */}
      <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/20 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-teal-500/20 blur-[120px] pointer-events-none" />
      
      <div className="z-10 w-full max-w-6xl px-6 md:px-12 flex flex-col md:flex-row items-center justify-between gap-12">
        {/* Left Side: Hero Copy */}
        <div className="flex-1 space-y-8 animate-in fade-in slide-in-from-bottom-8 duration-1000">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm font-medium shadow-sm">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
            </span>
            CivicFlow v1.0 Live
          </div>
          
          <h1 className="text-5xl md:text-7xl font-extrabold tracking-tight leading-tight">
            Fix your city, <br/>
            <span className="bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 via-blue-400 to-teal-400">
              one pin at a time.
            </span>
          </h1>
          
          <p className="text-lg md:text-xl text-slate-400 max-w-xl leading-relaxed font-light">
            Report potholes, broken streetlights, and civic hazards instantly. Track resolutions in real-time. No apps to install, no waiting on hold.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 pt-4">
            <Button size="lg" className="rounded-full shadow-[0_0_40px_-10px_rgba(79,70,229,0.5)] hover:shadow-[0_0_60px_-15px_rgba(79,70,229,0.7)] transition-all duration-300 font-semibold text-lg h-14 px-8 bg-indigo-600 hover:bg-indigo-500 text-white asChild">
              <Link href="/report">
                Report an Issue <ArrowRight className="ml-2 h-5 w-5" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" className="rounded-full h-14 px-8 font-semibold text-lg border-slate-700 hover:bg-slate-800 text-slate-300 bg-transparent asChild">
              <Link href="/dashboard">Authority Portal</Link>
            </Button>
          </div>
          
          {/* Trust indicators */}
          <div className="pt-10 flex gap-6 text-sm text-slate-500 font-medium">
            <div className="flex items-center gap-2"><MapPin className="h-4 w-4 text-teal-400"/> Real-time PostGIS Mapping</div>
            <div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-indigo-400"/> Official Municipality Link</div>
          </div>
        </div>
        
        {/* Right Side: Abstract Visual / Glass Card */}
        <div className="flex-1 hidden md:flex flex-col gap-8 justify-center items-center relative animate-in fade-in slide-in-from-right-12 duration-1000 delay-200">
          <div className="relative w-full max-w-md aspect-square rounded-full border border-slate-800 bg-slate-900/50 backdrop-blur-3xl shadow-2xl flex items-center justify-center overflow-hidden">
             {/* Mock map interface floating in space */}
             <div className="absolute inset-4 rounded-full border border-slate-700/50 overflow-hidden opacity-30 bg-[url('https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png')] bg-repeat bg-center"></div>
             
             {/* Floating cards */}
             <div className="absolute top-1/4 left-0 p-4 bg-slate-900/80 backdrop-blur-md border border-slate-700 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center gap-4 animate-bounce hover:scale-105 transition-transform cursor-pointer" style={{ animationDuration: '4s' }}>
                <div className="bg-red-500/20 p-3 rounded-full"><AlertCircle className="h-6 w-6 text-red-500" /></div>
                <div>
                  <p className="font-bold text-white tracking-wide">Large Pothole</p>
                  <p className="text-xs text-slate-400 font-medium">MG Road • 2 mins ago</p>
                </div>
             </div>
             
             <div className="absolute bottom-1/3 right-0 p-4 bg-slate-900/80 backdrop-blur-md border border-slate-700 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center gap-4 animate-bounce hover:scale-105 transition-transform cursor-pointer" style={{ animationDuration: '5s', animationDelay: '1s' }}>
                <div className="bg-teal-500/20 p-3 rounded-full"><ShieldCheck className="h-6 w-6 text-teal-500" /></div>
                <div>
                  <p className="font-bold text-white tracking-wide">Issue Resolved</p>
                  <p className="text-xs text-slate-400 font-medium">Park Ave • Authority Verified</p>
                </div>
             </div>
          </div>

          {/* Leaderboard Section */}
          <div className="w-full max-w-md bg-slate-900/40 backdrop-blur-xl border border-slate-800 rounded-3xl p-8 shadow-2xl animate-in fade-in zoom-in duration-1000 delay-500">
             <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-2">
                   <Trophy className="h-5 w-5 text-amber-400" />
                   <h3 className="text-lg font-black text-white uppercase tracking-tight">Neighborhood Heroes</h3>
                </div>
                <Star className="h-5 w-5 text-indigo-400 animate-pulse" />
             </div>
             <div className="space-y-4">
                {leaderboard.length === 0 ? (
                  <div className="text-center py-4 text-slate-500 text-sm font-medium italic">Scanning for local heroes...</div>
                ) : (
                  leaderboard.slice(0, 3).map((user, idx) => (
                    <div key={user.id} className="flex items-center justify-between p-3 bg-slate-950/50 border border-slate-800 rounded-2xl hover:border-indigo-500/30 transition-colors group">
                       <div className="flex items-center gap-4">
                          <div className={`h-8 w-8 rounded-full flex items-center justify-center font-black text-xs ${idx === 0 ? 'bg-amber-500 text-amber-950' : idx === 1 ? 'bg-slate-300 text-slate-900' : 'bg-orange-600 text-orange-100'}`}>
                             {idx + 1}
                          </div>
                          <div>
                             <p className="text-sm font-bold text-white group-hover:text-indigo-300 transition-colors uppercase tracking-tight">{user.username || user.full_name || 'Hero ' + user.id.substring(0,4)}</p>
                             <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Active Guardian</p>
                          </div>
                       </div>
                       <div className="text-right">
                          <p className="text-lg font-black text-indigo-400">{user.profile_points}</p>
                          <p className="text-[9px] text-slate-600 font-black uppercase tracking-tighter">Impact Pts</p>
                       </div>
                    </div>
                  ))
                )}
             </div>
             <div className="mt-6 pt-6 border-t border-slate-800 flex justify-center">
                <p className="text-[10px] font-black text-slate-600 uppercase tracking-[0.3em]">Join the rank of guardians</p>
             </div>
          </div>
        </div>
      </div>
    </main>
  );
}

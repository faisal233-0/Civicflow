"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useRouter } from "next/navigation";
import { createClient } from "@supabase/supabase-js";

// Dynamically import the map to avoid SSR issues with Leaflet's window dependency
const Map = dynamic(() => import("@/components/Map"), { ssr: false, loading: () => <div className="h-[300px] w-full bg-slate-100 dark:bg-slate-800 animate-pulse rounded-xl border"></div> });

export default function ReportIssue() {
  const router = useRouter();
  const [position, setPosition] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [nearbyIssues, setNearbyIssues] = useState<any[]>([]);
  const [nearbyResolved, setNearbyResolved] = useState<any[]>([]);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    // Basic mock user ID for the demo/gamification
    let storedId = localStorage.getItem("cf_user_id");
    if (!storedId) {
      storedId = "user_" + Math.random().toString(36).substring(7);
      localStorage.setItem("cf_user_id", storedId);
    }
    setUserId(storedId);
  }, []);

  useEffect(() => {
    if (position) {
      fetch(`http://localhost:8000/issues/nearby?lat=${position.lat}&lng=${position.lng}`)
        .then(res => res.json())
        .then(data => {
          if (data.status === 'success') {
            setNearbyIssues(data.issues.filter((i: any) => i.status !== 'Resolved'));
            setNearbyResolved(data.issues.filter((i: any) => i.status === 'Resolved'));
          }
        })
        .catch(console.error);
    }
  }, [position]);

  const handleVerify = async (issueId: string, status: 'Confirmed' | 'Broken') => {
    try {
      const res = await fetch(`http://localhost:8000/issues/${issueId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId, verification_status: status })
      });
      if (res.ok) {
        alert(status === 'Confirmed' ? "Verification submitted! You've earned +20 points." : "Issue reported as still broken. Authorities will be notified.");
        setNearbyResolved(nearbyResolved.filter(i => i.id !== issueId));
      }
    } catch (e) {
      alert("Error submitting verification.");
    }
  };

  const handleUpvote = async (issueId: string) => {
    try {
      const res = await fetch(`http://localhost:8000/issues/${issueId}/upvote`, { method: 'POST' });
      if (res.ok) {
        alert("Thanks for upvoting! You will now receive updates for this issue. No need to submit a duplicate report.");
        router.push("/");
      }
    } catch (e) {
      alert("Error upvoting.");
    }
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setPreview(URL.createObjectURL(selected));
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!position) {
      alert("Please drop a pin on the map to indicate the location.");
      return;
    }
    
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    
    let photoUrl = null;
    if (file) {
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
        const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
        const supabase = createClient(supabaseUrl, supabaseKey);

        const fileExt = file.name.split('.').pop() || 'jpg';
        const fileName = `${Date.now()}_${Math.random().toString(36).substring(7)}.${fileExt}`;
        const filePath = `reports/${fileName}`;

        const { error: uploadError } = await supabase.storage.from('photos').upload(filePath, file);

        if (uploadError) {
          alert("Failed to upload photo: " + uploadError.message);
          setLoading(false);
          return;
        }

        const { data } = supabase.storage.from('photos').getPublicUrl(filePath);
        photoUrl = data.publicUrl;
      } catch (err) {
        console.error("Storage error:", err);
        alert("There was an error accessing file storage.");
        setLoading(false);
        return;
      }
    }

    try {
      const response = await fetch("http://localhost:8000/issues", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          lat: position.lat,
          lng: position.lng,
          category: formData.get("category"),
          severity: formData.get("severity"),
          description: formData.get("description"),
          photo_url: photoUrl,
          user_id: userId
        }),
      });
      
      const data = await response.json();
      if (response.ok) {
        alert("Issue reported successfully! Your Reference ID is: " + data.reference_id);
        router.push("/");
      } else {
        alert("Error reporting issue: " + JSON.stringify(data));
      }
    } catch (error) {
      console.error(error);
      alert("Failed to connect to the CivicFlow backend. Please make sure the server is running.");
    }
    setLoading(false);
  };

  return (
    <main className="min-h-screen bg-slate-950 p-6 md:p-12 text-slate-200 selection:bg-indigo-500/30">
      {/* Background gradients for design context */}
      <div className="fixed top-[-20%] left-[-10%] w-[50%] h-[50%] rounded-full bg-indigo-600/10 blur-[120px] pointer-events-none" />
      <div className="fixed bottom-[-20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-teal-500/10 blur-[120px] pointer-events-none" />

      <div className="max-w-3xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700 relative z-10">
        <div className="space-y-3 text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-300 text-sm font-medium mx-auto mb-2">
            Incident Locator
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white">Report an Issue</h1>
          <p className="text-slate-400 text-lg max-w-xl mx-auto">Provide accurate details to notify municipal authorities instantly.</p>
        </div>

        <Card className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 shadow-2xl overflow-hidden group hover:border-slate-700 transition-colors">
          <CardHeader className="bg-slate-900/50 border-b border-slate-800">
            <CardTitle className="text-white flex items-center gap-2"><span className="flex items-center justify-center bg-indigo-500/20 text-indigo-400 w-8 h-8 rounded-full text-sm">1</span> Issue Location</CardTitle>
            <CardDescription className="text-slate-400">Tap or click exactly where the issue is located on the map.</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            <div className="relative">
              <Map position={position} setPosition={setPosition} />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-transparent to-transparent z-10 pointer-events-none h-12 bottom-0 top-auto"></div>
            </div>
            {!position && <div className="p-4 bg-red-500/10 border-t border-red-500/20"><p className="text-sm text-red-400 font-semibold text-center">Pin drop required</p></div>}
          </CardContent>
        </Card>

        {nearbyIssues.length > 0 && (
          <Card className="border-orange-500/30 bg-orange-500/10 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-500 shadow-2xl overflow-hidden relative">
            <div className="absolute top-0 right-0 w-32 h-32 bg-orange-500/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
            <CardHeader className="border-b border-orange-500/20">
              <CardTitle className="text-orange-400 flex items-center gap-2">⚠️ Similar Issues Nearby!</CardTitle>
              <CardDescription className="text-orange-200/80">Citizens have recently reported issues right next to your pin. Consolidate tickets by validating an existing report.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 pt-6">
              {nearbyIssues.map(issue => (
                <div key={issue.id} className="flex flex-col sm:flex-row gap-4 justify-between items-center p-5 bg-slate-900 border border-slate-700 rounded-xl shadow-lg hover:border-orange-500/50 transition-colors">
                  <div className="flex-1 w-full">
                    <p className="font-bold text-lg capitalize text-white flex items-center gap-2">
                       {issue.category.replace("-", " ")} 
                       <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-800 text-slate-400">Ref: {issue.reference_id}</span>
                    </p>
                    <p className="text-sm text-slate-400 mt-2 line-clamp-2">{issue.description || 'No description explicitly provided.'}</p>
                    <div className="flex items-center gap-2 mt-3">
                      <span className="flex h-2 w-2 rounded-full bg-blue-500"></span>
                      <p className="text-xs text-blue-400 font-semibold">{issue.upvote_count} citizen(s) validated this</p>
                    </div>
                  </div>
                  <Button size="lg" className="w-full sm:w-auto bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black shadow-lg shadow-orange-500/20" onClick={(e) => { e.preventDefault(); handleUpvote(issue.id); }}>
                    Me Too!
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {nearbyResolved.length > 0 && (
          <Card className="border-teal-500/30 bg-teal-500/10 backdrop-blur-xl animate-in fade-in zoom-in-95 duration-500 shadow-2xl overflow-hidden relative">
             <div className="absolute top-0 right-0 w-32 h-32 bg-teal-500/20 rounded-full blur-3xl -mr-10 -mt-10 pointer-events-none"></div>
             <CardHeader className="border-b border-teal-500/20">
                <CardTitle className="text-teal-400 flex items-center gap-2">⚖️ Citizen Jury: Verify Nearby</CardTitle>
                <CardDescription className="text-teal-200/80">Authorities marked these as 'Resolved'. Can you confirm if they are truly fixed?</CardDescription>
             </CardHeader>
             <CardContent className="space-y-4 pt-6">
                {nearbyResolved.map(issue => (
                   <div key={issue.id} className="flex flex-col sm:flex-row gap-4 justify-between items-center p-5 bg-slate-900 border border-slate-700 rounded-xl shadow-lg border-l-4 border-l-teal-500">
                      <div className="flex-1 w-full">
                         <p className="font-bold text-lg capitalize text-white flex items-center gap-2">
                            {issue.category.replace("-", " ")}
                            <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase bg-slate-800 text-slate-400">Ref: {issue.reference_id}</span>
                         </p>
                         <p className="text-xs text-slate-400 mt-1">Resolution evidence provided by officer.</p>
                      </div>
                      <div className="flex gap-2 w-full sm:w-auto">
                        <Button size="sm" className="flex-1 bg-teal-600 hover:bg-teal-500 text-white font-bold" onClick={() => handleVerify(issue.id, 'Confirmed')}>
                          Confirm Fix
                        </Button>
                        <Button size="sm" variant="outline" className="flex-1 border-red-500/50 text-red-400 hover:bg-red-500/10 font-bold" onClick={() => handleVerify(issue.id, 'Broken')}>
                          Still Broken
                        </Button>
                      </div>
                   </div>
                ))}
             </CardContent>
          </Card>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className="bg-slate-900/80 backdrop-blur-xl border border-slate-800 shadow-2xl hover:border-slate-700 transition-colors hidden-scroll">
            <CardHeader className="bg-slate-900/50 border-b border-slate-800 mb-6">
              <CardTitle className="text-white flex items-center gap-2"><span className="flex items-center justify-center bg-indigo-500/20 text-indigo-400 w-8 h-8 rounded-full text-sm">2</span> Report Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-8 px-6 pb-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <Label htmlFor="category" className="text-slate-300">Category</Label>
                  <Select name="category" required defaultValue="road">
                    <SelectTrigger className="bg-slate-950 border-slate-700 h-12 text-white">
                      <SelectValue placeholder="Select a category" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-700 text-white">
                      <SelectItem value="road">Road / Pothole</SelectItem>
                      <SelectItem value="light">Streetlight</SelectItem>
                      <SelectItem value="waste">Waste Management</SelectItem>
                      <SelectItem value="water">Water Leakage</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3">
                  <Label htmlFor="severity" className="text-slate-300">Severity Level</Label>
                  <Select name="severity" required defaultValue="medium">
                    <SelectTrigger className="bg-slate-950 border-slate-700 h-12 text-white">
                      <SelectValue placeholder="Select severity level" />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-900 border-slate-700 text-white">
                      <SelectItem value="high">High (24-48 hrs)</SelectItem>
                      <SelectItem value="medium">Medium (3-5 days)</SelectItem>
                      <SelectItem value="low">Low (5-7 days)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-3">
                <Label htmlFor="description" className="text-slate-300">Description</Label>
                <Textarea 
                  id="description" 
                  name="description" 
                  placeholder="Provide any additional details or context regarding the issue..." 
                  className="min-h-[120px] bg-slate-950 border-slate-700 text-white resize-none"
                />
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-800">
                <Label className="text-slate-300">Photographic Evidence</Label>
                <div className="flex flex-col sm:flex-row gap-6 items-start bg-slate-950/50 p-4 rounded-xl border border-dashed border-slate-700">
                  <div className="flex-1 space-y-2 w-full">
                    <Input 
                      type="file" 
                      accept="image/*" 
                      capture="environment" 
                      onChange={handleFileChange}
                      className="bg-slate-900 border-slate-700 text-slate-300 file:bg-slate-800 file:text-slate-300 file:border-0 file:mr-4 file:px-4 file:py-2 file:rounded-md cursor-pointer hover:file:bg-slate-700 transition-colors w-full"
                    />
                    <p className="text-xs text-slate-500 italic">Capturing from mobile will directly open your camera.</p>
                  </div>
                  {preview && (
                    <div className="relative h-28 w-28 shrink-0 rounded-lg overflow-hidden border-2 border-indigo-500/50 shadow-lg shadow-indigo-500/20">
                      <img src={preview} alt="Upload preview" className="object-cover w-full h-full" />
                    </div>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="pt-4 flex flex-col-reverse sm:flex-row justify-end gap-4">
            <Button size="lg" variant="outline" type="button" onClick={() => router.back()} className="h-14 px-8 border-slate-700 text-slate-400 hover:bg-slate-800 hover:text-white rounded-full">Cancel</Button>
            <Button size="lg" type="submit" disabled={loading || !position} className="h-14 px-10 bg-indigo-600 hover:bg-indigo-500 text-white font-bold shadow-[0_0_30px_-5px_rgba(79,70,229,0.5)] rounded-full transition-all">
              {loading ? "Submitting securely..." : "Submit Official Report"}
            </Button>
          </div>
        </form>
      </div>
    </main>
  );
}

'use client';

import { useState, useEffect, useMemo } from 'react';
import { createClient } from '../utils/supabase/client';

export default function Home() {
  const [user, setUser] = useState<any>(null);
  const [items, setItems] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [activeView, setActiveView] = useState<'dashboard' | 'history' | 'reported'>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  
  // NEW: State for Sort Criteria and Sort Order
  const [sortBy, setSortBy] = useState<'date' | 'name' | 'status'>('date');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  
  const [processingId, setProcessingId] = useState<string | null>(null);

  const supabase = createClient();
  const adminEmail = 'rtu.lostandfound.admin@gmail.com';
  const isAdmin = user?.email === adminEmail;

  const isSchoolEmail = (email: string | undefined) => {
    if (!email) return false;
    return email === adminEmail || email.endsWith('@rtu.edu.ph');
  };

  useEffect(() => {
    const initializeAppState = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
      const { data } = await supabase.from('items').select('*');
      if (data) setItems(data);
      setLoading(false);
    };
    initializeAppState();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event: any, session: any) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleGoogleSignIn = () => {
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback` }
    });
  };

  const handleClaimItem = async (item: any) => {
    if (!user) { alert("Please sign in to claim."); handleGoogleSignIn(); return; }
    if (!isSchoolEmail(user.email)) {
      alert("UNAUTHORIZED: Claims require a verified @rtu.edu.ph account.");
      return;
    }
    if (!window.confirm(`Initiate claim for "${item.title}"?`)) return;
    setProcessingId(item.id);
    const profileName = user.user_metadata?.full_name || user.email?.split('@')[0];
    try {
      const { error } = await supabase.from('items').update({
        status: 'Pending',
        claimant_name: profileName,
        claimant_email: user.email
      }).eq('id', item.id);
      if (error) throw error;
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'Pending', claimant_name: profileName, claimant_email: user.email } : i));
    } catch (error: any) { alert(error.message); } finally { setProcessingId(null); }
  };

  const handleReportItem = async (item: any) => {
    if (!user || !isSchoolEmail(user.email)) { alert("School email required for disputes."); return; }
    const reason = window.prompt("Reason for dispute:");
    if (!reason) return;
    const reporterName = user.user_metadata?.full_name || user.email;
    const originalDesc = item.description || "";
    const disputePayload = `⚠️ DISPUTE BY ${reporterName}: "${reason}" |-| ${originalDesc}`;
    try {
      const { error } = await supabase.from('items').update({ status: 'Reported', description: disputePayload }).eq('id', item.id);
      if (error) throw error;
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'Reported', description: disputePayload } : i));
    } catch (error: any) { alert(error.message); }
  };

  const handleFinalizeClaim = async (itemId: string) => {
    await supabase.from('items').update({ status: 'Claimed' }).eq('id', itemId);
    setItems(prev => prev.map(i => i.id === itemId ? { ...i, status: 'Claimed' } : i));
  };

  const handleResetToAvailable = async (item: any) => {
    const currentDesc = item.description || "";
    let cleanDesc = currentDesc.includes('|-|') ? currentDesc.split('|-|')[1].trim() : currentDesc;
    await supabase.from('items').update({ status: 'Available', claimant_name: null, claimant_email: null, description: cleanDesc }).eq('id', item.id);
    setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'Available', claimant_name: null, claimant_email: null, description: cleanDesc } : i));
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!window.confirm("Permanently delete record?")) return;
    await supabase.from('items').delete().eq('id', itemId);
    setItems(prev => prev.filter(i => i.id !== itemId));
  };

  // --- UPDATED SORTING LOGIC WITH ORDER (ASC/DESC) ---
  const processedItems = useMemo(() => {
    let dataset = items.filter(item => {
      if (activeView === 'dashboard') return item.status === 'Available' || item.status === 'Pending';
      if (activeView === 'history') return item.status === 'Claimed';
      if (activeView === 'reported') return item.status === 'Reported';
      return false;
    });
    dataset = dataset.filter(i => i.title?.toLowerCase().includes(searchQuery.toLowerCase()));
    
    return dataset.sort((a, b) => {
      let comparison = 0;

      if (sortBy === 'name') {
        comparison = (a.title || '').localeCompare(b.title || '');
      } else if (sortBy === 'status') {
        comparison = (a.status || '').localeCompare(b.status || '');
      } else {
        // Sort by Date
        comparison = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      }

      // Flip the logic if sortOrder is 'desc'
      return sortOrder === 'asc' ? comparison : -comparison;
    });
  }, [items, activeView, searchQuery, sortBy, sortOrder]);

  if (loading) return <div className="min-h-screen bg-zinc-50 flex items-center justify-center"><div className="w-5 h-5 border-2 border-zinc-300 border-t-[#0c46bc] rounded-full animate-spin" /></div>;

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-800 flex flex-col md:flex-row font-sans uppercase">
      
      <aside className="w-full md:w-64 border-r border-zinc-200 p-6 flex flex-col justify-between bg-[#0c46bc] text-white">
        <div className="space-y-8">
          <div className="flex items-center gap-2.5 px-2">
            <div className="w-2 h-2 rounded-full bg-[#fcd116]" />
            <span className="text-xs font-black tracking-widest uppercase">RTU Lost and Found</span>
          </div>
          <nav className="space-y-1.5 text-[11px] font-bold">
            <button onClick={() => setActiveView('dashboard')} className={`w-full text-left px-3 py-2.5 rounded transition-all ${activeView === 'dashboard' ? 'bg-[#fcd116] text-[#0c46bc]' : 'hover:bg-white/10'}`}>Dashboard</button>
            <button onClick={() => setActiveView('history')} className={`w-full text-left px-3 py-2.5 rounded transition-all ${activeView === 'history' ? 'bg-[#fcd116] text-[#0c46bc]' : 'hover:bg-white/10'}`}>Claim History</button>
            {isAdmin && (
              <button onClick={() => setActiveView('reported')} className={`w-full text-left px-3 py-2.5 rounded flex justify-between items-center transition-all ${activeView === 'reported' ? 'bg-red-500 text-white' : 'text-red-300 hover:bg-red-500/20'}`}>
                Reported {items.filter(i => i.status === 'Reported').length > 0 && "•"}
              </button>
            )}
          </nav>
        </div>
      </aside>

      <div className="flex-1 flex flex-col">
        <header className="h-16 border-b border-zinc-200 px-6 flex justify-end items-center bg-white shadow-sm">
          {user ? (
            <div className="flex items-center gap-4">
               <span className={`text-[10px] font-bold px-2 py-1 rounded ${isSchoolEmail(user.email) ? 'bg-blue-50 text-blue-600' : 'bg-red-50 text-red-600'}`}>
                {user.email} {isSchoolEmail(user.email) ? '✓' : '✖'}
              </span>
              <button onClick={() => supabase.auth.signOut()} className="text-[10px] font-bold text-zinc-400">Sign Out</button>
            </div>
          ) : (
            <button onClick={handleGoogleSignIn} className="bg-[#0c46bc] text-white text-[10px] font-bold uppercase px-4 py-2 rounded">Sign In</button>
          )}
        </header>

        <main className="flex-1 p-8 overflow-y-auto">
          <div className="max-w-6xl mx-auto">
            <div className="flex justify-between items-end mb-8 border-b border-zinc-200 pb-6">
              <h2 className="text-2xl font-bold text-zinc-900 tracking-tight">{activeView}</h2>
              
              <div className="flex gap-2 items-center">
                <input type="text" placeholder="Search..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="border border-zinc-300 rounded px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-blue-500/10" />
                
                <div className="flex items-center gap-1">
                  <select 
                    value={sortBy} 
                    onChange={(e) => setSortBy(e.target.value as any)} 
                    className="border border-zinc-300 rounded-l px-3 py-2 text-xs outline-none bg-white cursor-pointer h-[34px]"
                  >
                    <option value="date">Date</option>
                    <option value="name">Name</option>
                    <option value="status">Status</option>
                  </select>
                  
                  {/* NEW: SORT ORDER TOGGLE BUTTON */}
                  <button 
                    onClick={() => setSortOrder(prev => prev === 'asc' ? 'desc' : 'asc')}
                    className="border-y border-r border-zinc-300 rounded-r px-3 py-2 text-xs font-black bg-zinc-50 hover:bg-zinc-100 transition-colors h-[34px] flex items-center justify-center min-w-[50px]"
                    title={sortOrder === 'asc' ? 'Switch to Descending' : 'Switch to Ascending'}
                  >
                    {sortOrder === 'asc' ? 'ASC ↑' : 'DESC ↓'}
                  </button>
                </div>

                {isAdmin && <a href="/report" className="bg-[#0c46bc] hover:bg-blue-700 text-white text-xs font-black px-6 py-2.5 rounded shadow-lg transition-all">+ NEW INTAKE</a>}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {processedItems.map((item) => (
                <div key={item.id} className="bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col shadow-sm group hover:shadow-md transition-all">
                  <div className="aspect-square bg-zinc-100 relative overflow-hidden">
                    <img src={item.image_url} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" alt={item.title} />
                    <span className={`absolute top-3 right-3 text-[9px] font-black px-2 py-1 rounded-full border shadow-sm ${item.status === 'Available' ? 'bg-amber-50 text-amber-600 border-amber-200' : item.status === 'Pending' ? 'bg-blue-50 text-blue-600 border-blue-200' : 'bg-red-50 text-red-600 border-red-200'}`}>{item.status}</span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <h3 className="text-base font-bold text-zinc-900">{item.title}</h3>
                      <p className="text-[10px] text-zinc-400 font-mono mb-3">{new Date(item.created_at).toLocaleDateString()}</p>
                      {item.description && <div className="p-3 bg-zinc-50 border border-zinc-100 rounded text-[10px] text-zinc-500 italic mb-3">"{item.description.split('|-|')[0]}"</div>}
                      {(item.status !== 'Available') && <div className="text-[9px] font-bold text-blue-600 uppercase bg-blue-50/50 p-2 rounded">Holder: {item.claimant_name}</div>}
                    </div>
                    <div className="mt-4 space-y-2">
                      {item.status === 'Available' && (
                        <button 
                          onClick={() => handleClaimItem(item)}
                          disabled={user && !isSchoolEmail(user.email)}
                          className={`w-full text-xs font-bold py-2.5 rounded shadow-sm transition-all ${user && !isSchoolEmail(user.email) ? 'bg-zinc-100 text-zinc-300 cursor-not-allowed' : 'bg-zinc-900 text-white hover:bg-[#0c46bc]'}`}
                        >
                          {user && !isSchoolEmail(user.email) ? 'Switch Account' : 'Initiate Claim'}
                        </button>
                      )}
                      {item.status === 'Pending' && !isAdmin && <button onClick={() => handleReportItem(item)} className="w-full text-[10px] font-bold py-2.5 rounded border border-red-100 text-red-500 hover:bg-red-50">⚠️ Dispute Claim</button>}
                      {isAdmin && (item.status === 'Pending' || item.status === 'Reported') && (
                        <div className="grid grid-cols-2 gap-2 pt-2">
                          <button onClick={() => handleFinalizeClaim(item.id)} className="text-[10px] font-bold py-2 bg-green-600 text-white rounded shadow-sm">Verify</button>
                          <button onClick={() => handleResetToAvailable(item)} className="text-[10px] font-bold py-2 bg-zinc-800 text-white rounded shadow-sm">Reject</button>
                        </div>
                      )}
                      {isAdmin && <button onClick={() => handleDeleteItem(item.id)} className="w-full text-[9px] font-bold text-zinc-200 hover:text-red-500 pt-2 transition-colors">Delete Record</button>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
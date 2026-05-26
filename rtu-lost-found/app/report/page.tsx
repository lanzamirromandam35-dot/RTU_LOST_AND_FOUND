'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '../../utils/supabase/client';

export default function ReportItem() {
  const router = useRouter();
  const supabase = createClient();

  const [imageUrl, setImageUrl] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isAnalyzed, setIsAnalyzed] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false); 
  const [statusMessage, setStatusMessage] = useState('');

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => { 
      setImageUrl(reader.result as string); 
      setIsAnalyzed(false); 
      setTitle(''); 
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!imageUrl) return;
    setIsProcessing(true);
    setStatusMessage('Consulting Gemini 3.5 Visual Engine...');
    try {
      const res = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageUrl }),
      });
      const data = await res.json();
      setTitle(data.title || 'Unidentified Item');
      setIsAnalyzed(true);
    } catch (error) { 
      setTitle('Manual Entry Required'); 
      setIsAnalyzed(true); 
    } finally { 
      setIsProcessing(false); 
      setStatusMessage(''); 
    }
  };

  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl || !title) return;
    setIsProcessing(true);
    setStatusMessage('Syncing to Cloud Storage...');
    try {
        let finalUrl = imageUrl;
        if (imageUrl.startsWith('data:image/')) {
          const blob = await (await fetch(imageUrl)).blob();
          const fileName = `found-${Date.now()}.jpg`;
          const { error: uploadError } = await supabase.storage.from('item-images').upload(fileName, blob);
          if (uploadError) throw uploadError;
          const { data } = supabase.storage.from('item-images').getPublicUrl(fileName);
          finalUrl = data.publicUrl;
        }
        const { error: dbError } = await supabase.from('items').insert([{
            title: title.trim(),
            image_url: finalUrl,
            description: description.trim() || null,
            status: 'Available'
        }]);
        if (dbError) throw dbError;
        router.push('/');
    } catch (error: any) { alert(error.message); } finally { setIsProcessing(false); }
  };

  return (
    <div className="min-h-screen bg-zinc-100 flex items-center justify-center p-6 font-sans uppercase">
      <div className="w-full max-w-md bg-white border border-zinc-200 shadow-2xl rounded-2xl p-8 space-y-6 relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-[#0c46bc]" />
        
        <div className="flex justify-between items-start">
          <h2 className="text-xl font-bold tracking-tight text-zinc-900">Intake Registry</h2>
          {isAnalyzed && !isProcessing && (
            <button onClick={() => setIsAnalyzed(false)} className="text-[10px] font-black tracking-widest text-[#0c46bc] bg-blue-50 px-3 py-1.5 rounded border border-blue-200 uppercase">↺ Re-Scan</button>
          )}
        </div>
        
        <form onSubmit={handleFinalSubmit} className="space-y-6">
          {!isAnalyzed ? (
            <div className="space-y-5 animate-in fade-in duration-300">
              
              {/* STYLIZED HIGH-VISIBILITY FILE INPUT */}
              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-700">Option A: Local Asset Ingestion</label>
                <div className="relative group">
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleFile} 
                    disabled={isProcessing} 
                    className="block w-full text-xs text-zinc-500
                      file:mr-4 file:py-2.5 file:px-4
                      file:rounded-xl file:border-0
                      file:text-[10px] file:font-black file:uppercase
                      file:bg-[#0c46bc] file:text-white
                      hover:file:bg-blue-700
                      cursor-pointer transition-all border-2 border-dashed border-zinc-300 p-2 rounded-2xl bg-zinc-50/50" 
                  />
                </div>
              </div>

              <div className="relative py-2 flex items-center">
                <div className="flex-grow border-t-2 border-zinc-100"></div>
                <span className="flex-shrink mx-4 text-[10px] font-black text-zinc-400 uppercase tracking-tighter">OR</span>
                <div className="flex-grow border-t-2 border-zinc-100"></div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-zinc-700">Option B: Public Web URL</label>
                <input 
                  type="url" 
                  placeholder="PASTE IMAGE LINK HERE..." 
                  value={imageUrl.startsWith('data:image/') ? '' : imageUrl} 
                  onChange={(e) => setImageUrl(e.target.value)} 
                  disabled={isProcessing} 
                  className="w-full bg-white border-2 border-zinc-200 focus:border-[#0c46bc] rounded-xl px-4 py-3 text-sm text-zinc-900 outline-none transition-all placeholder:text-zinc-300" 
                />
              </div>

              <button 
                type="button" 
                onClick={handleAnalyze} 
                disabled={!imageUrl || isProcessing} 
                className="w-full py-4 bg-zinc-900 text-white font-black text-xs uppercase rounded-xl shadow-lg hover:shadow-blue-500/10 transition-all active:scale-95 disabled:opacity-30"
              >
                {isProcessing ? 'Processing Visuals...' : 'Engage AI Identification'}
              </button>
            </div>
          ) : (
            /* --- CONFIRMATION SCREEN --- */
            <div className="space-y-5 animate-in zoom-in-95 duration-500">
              <div className="aspect-video w-full overflow-hidden rounded-xl border-4 border-blue-50 shadow-sm">
                 <img src={imageUrl} className="w-full h-full object-cover" alt="Preview" />
              </div>
              
              <div className="space-y-1">
                <label className="text-[9px] font-black text-blue-600">Verified Item Title</label>
                <input 
                    type="text" 
                    value={title} 
                    onChange={(e) => setTitle(e.target.value)} 
                    disabled={isProcessing} 
                    className="w-full bg-blue-50 border-2 border-blue-200 rounded-xl px-4 py-3 text-base font-bold text-zinc-900 outline-none focus:border-blue-500" 
                />
              </div>

              <div className="space-y-1">
                <label className="text-[9px] font-black text-zinc-500">Supplementary Description</label>
                <textarea 
                  placeholder="ADD DETAILS..." 
                  value={description} 
                  onChange={(e) => setDescription(e.target.value)} 
                  disabled={isProcessing} 
                  className="w-full bg-white border-2 border-zinc-200 rounded-xl px-4 py-3 text-sm text-zinc-900 h-32 resize-none outline-none focus:border-[#0c46bc]" 
                />
              </div>

              <button type="submit" disabled={isProcessing} className="w-full py-4 bg-[#0c46bc] text-white font-black text-xs uppercase rounded-xl shadow-xl shadow-blue-500/20 hover:bg-blue-700">
                {isProcessing ? 'Finalizing...' : 'Confirm & Post Live'}
              </button>
            </div>
          )}
          {statusMessage && <p className="text-[10px] font-mono text-center text-blue-600 animate-pulse uppercase italic">{statusMessage}</p>}
          <button type="button" onClick={() => router.push('/')} className="w-full text-[10px] font-bold text-zinc-400 hover:text-zinc-600 uppercase pt-2">Cancel Session</button>
        </form>
      </div>
    </div>
  );
}
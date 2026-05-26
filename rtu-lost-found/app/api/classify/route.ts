import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  try {
    const { imageUrl } = await req.json();
    if (!imageUrl) return NextResponse.json({ error: 'Missing image' }, { status: 400 });

    const geminiKey = process.env.GOOGLE_GEMINI_API_KEY;
    
    // --- PREPARE IMAGE ---
    let b64 = "";
    let mType = "image/jpeg";
    if (imageUrl.startsWith('data:image/')) {
      b64 = imageUrl.split(',')[1];
      mType = imageUrl.split(';')[0].split(':')[1] || "image/jpeg";
    } else {
      const res = await fetch(imageUrl);
      const buffer = await res.arrayBuffer();
      b64 = Buffer.from(buffer).toString('base64');
    }

    // --- THE 2026 MODEL LIST ---
    // Based on your screenshots, these are the active models in May 2026.
    const models = ['gemini-3.5-flash', 'gemini-3.1-flash'];
    let finalTitle = "";

    for (const modelName of models) {
      console.log(`🤖 Testing 2026 Model: ${modelName}...`);
      
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${geminiKey}`;
      
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: "Identify this lost item. 1-2 words only. No punctuation." },
              { inlineData: { mimeType: mType, data: b64 } }
            ]
          }]
        })
      });

      const data = await response.json();

      if (!data.error) {
        finalTitle = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
        if (finalTitle) {
          console.log(`✅ Success with ${modelName}:`, finalTitle);
          break; 
        }
      } else {
        console.error(`❌ ${modelName} unavailable:`, data.error.message);
      }
    }

    if (!finalTitle) {
      return NextResponse.json({ title: "Update Model Name in route.ts" });
    }

    return NextResponse.json({ title: finalTitle });

  } catch (error: any) {
    return NextResponse.json({ title: 'System Error' });
  }
}
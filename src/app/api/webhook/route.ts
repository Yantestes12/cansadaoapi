import { NextResponse } from 'next/server';
import { processMessage } from '@/services/store';

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // O N8N manda uma Array com um objeto, então pegamos o primeiro elemento
    const payload = Array.isArray(body) ? body[0] : body;
    const data = payload.body || payload;

    // Identificador único do grupo/conversa
    const remoteJid = data.remoteJid;
    
    if (!remoteJid) {
      return NextResponse.json({ error: 'Missing remoteJid' }, { status: 400 });
    }

    // Extrai texto ou imagem
    const text = data.chatInput || null;
    const isImage = data.mediaType === "imageMessage" && data.base64;
    const base64Image = isImage ? data.base64 : null;

    // Envia para processamento/agrupamento
    const result = await processMessage(remoteJid, text, base64Image);

    return NextResponse.json({ success: true, status: result.status });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

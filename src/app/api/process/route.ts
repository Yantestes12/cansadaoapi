import { NextResponse } from 'next/server';
import { processAndAnalyzeSession } from '@/services/store';

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // A requisição do N8N depois de 1 minuto deve trazer pelo menos o remoteJid para puxarmos do Banco.
    const remoteJid = body.remoteJid || (Array.isArray(body) ? body[0]?.remoteJid : null);
    
    if (!remoteJid) {
      return NextResponse.json({ error: 'Missing remoteJid in process payload. Envie o remoteJid após o WAIT.' }, { status: 400 });
    }

    const result = await processAndAnalyzeSession(remoteJid);

    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error('Webhook process error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

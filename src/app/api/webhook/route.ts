import { NextResponse } from 'next/server';
import { processMessage } from '@/services/store';

export async function POST(req: Request) {
  try {
    const body = await req.json();

    // O N8N manda uma Array com um objeto ou o objeto direto
    let payload = Array.isArray(body) ? body[0] : body;
    
    // Função utilitária para buscar uma chave independentemente do nível de aninhamento do n8n (body.body.body...)
    const findProp = (obj: any, key: string): any => {
      if (!obj || typeof obj !== 'object') return null;
      if (key in obj) return obj[key];
      if (obj.body) return findProp(obj.body, key);
      return null;
    };

    const remoteJid = findProp(payload, 'remoteJid');
    const openAiKey = findProp(payload, 'openAiKey');
    
    if (!remoteJid) {
      console.error("Payload recebido sem remoteJid:", JSON.stringify(body).substring(0, 500));
      return NextResponse.json({ error: 'Missing remoteJid. Veja logs da Vercel para o formato exato recebido.' }, { status: 400 });
    }

    // Extrai texto ou imagem
    const text = findProp(payload, 'chatInput');
    const mediaType = findProp(payload, 'mediaType');
    const base64 = findProp(payload, 'base64');
    
    const isImage = mediaType === "imageMessage" || !!base64;
    const base64Image = isImage ? base64 : null;

    // Envia para processamento/agrupamento
    const result = await processMessage(remoteJid, text, base64Image, openAiKey);

    return NextResponse.json({ success: true, status: result.status });
  } catch (error) {
    console.error('Webhook error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

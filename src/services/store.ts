import { analyzeCarAd } from './analyzer';

// Dicionário em memória para armazenar os agrupamentos temporários.
// Na vercel isso funciona apenas para tráfego simultâneo isolado em uma mesma lambda.
// Idealmente seria usado Redis (Upstash) se o tráfego for muito grande.
const sessions: Record<string, {
  text: string | null;
  images: string[];
  openAiKey: string | null;
  lastUpdate: number;
  timerId?: ReturnType<typeof setTimeout>;
}> = {};

const WAIT_TIME_MS = 10000; // 10 segundos de silêncio para consolidar e enviar

export async function processMessage(remoteJid: string, text: string | null, base64Image: string | null, openAiKey: string | null = null) {
  // Se o grupo não existe, inicializa
  if (!sessions[remoteJid]) {
    sessions[remoteJid] = {
      text: null,
      images: [],
      openAiKey: null,
      lastUpdate: Date.now()
    };
  }

  const session = sessions[remoteJid];

  // Adiciona a chave da API se foi enviada
  if (openAiKey && !session.openAiKey) {
    session.openAiKey = openAiKey;
  }

  // Adiciona o texto ou imagem recebidos
  if (text && !session.text) {
    session.text = text;
  }
  
  if (base64Image) {
    // Remove o prefixo data:image se vier no Webhook, para padronizar
    const cleanBase64 = base64Image.replace(/^data:image\/\w+;base64,/, '');
    session.images.push(cleanBase64);
  }

  session.lastUpdate = Date.now();

  // Reinicia o timer de processamento toda vez que chega algo novo daquele grupo
  if (session.timerId) {
    clearTimeout(session.timerId);
  }

  session.timerId = setTimeout(async () => {
    // Passou o tempo de silêncio. Chegou a hora de analisar!
    await handleConsolidatedSession(remoteJid);
  }, WAIT_TIME_MS);

  return { status: 'queued' };
}

async function handleConsolidatedSession(remoteJid: string) {
  const session = sessions[remoteJid];
  if (!session) return;

  // Limpa da memória para evitar repetição
  delete sessions[remoteJid];

  // Validações
  if (!session.text) {
    console.log(`[${remoteJid}] Texto não recebido. Análise ignorada.`);
    return;
  }
  
  if (session.images.length === 0) {
    console.log(`[${remoteJid}] Nenhuma imagem recebida. Análise ignorada.`);
    return;
  }

  console.log(`[${remoteJid}] Consolidação pronta: 1 texto e ${session.images.length} fotos. Iniciando análise IA...`);

  // Chama a IA
  const result = await analyzeCarAd(session.text, session.images, session.openAiKey);
  
  console.log(`[${remoteJid}] Resultado do Match IA:`, result);

  // Chama outro webhook do n8n com o resultado
  try {
    const response = await fetch('https://webhook.cansadaorepasse.cloud/webhook/api', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        remoteJid: remoteJid,
        analysis: result,
        originalText: session.text,
        imagesCount: session.images.length
      })
    });
    
    if (response.ok) {
      console.log(`[${remoteJid}] Resultado enviado para o n8n com sucesso!`);
    } else {
      console.error(`[${remoteJid}] Falha ao enviar para n8n: ${response.status} ${response.statusText}`);
    }
  } catch (error) {
    console.error(`[${remoteJid}] Erro de rede ao tentar chamar o webhook do n8n:`, error);
  }
}

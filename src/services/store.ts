import { supabase } from './supabaseClient';
import { analyzeCarAd } from './analyzer';

export async function receiveMessage(
  remoteJid: string,
  text: string | null,
  base64Image: string | null,
  openAiKey: string | null = null
) {
  // 1. Checa se já existe sessão desse grupo aberta nesse minuto
  const { data: existingSession, error: fetchError } = await supabase
    .from('webhook_sessions')
    .select('*')
    .eq('remote_jid', remoteJid)
    .single();

  let isFirstMessage = false;

  // PGRST116 significa "0 linhas retornadas", logo não tem sessão, é a primeira mensagem
  if (fetchError && fetchError.code === 'PGRST116') {
    isFirstMessage = true;
  }

  const cleanBase64 = base64Image ? base64Image.replace(/^data:image\/\w+;base64,/, '') : null;

  if (isFirstMessage) {
    // Insere nova sessão
    const imagesArray = cleanBase64 ? [cleanBase64] : [];
    
    const { error: insertError } = await supabase
      .from('webhook_sessions')
      .insert({
        remote_jid: remoteJid,
        text_content: text || null,
        images: imagesArray,
        openai_key: openAiKey || null
      });

    if (insertError) {
      console.error("Erro ao criar sessão no Supabase:", insertError);
      return { action: 'error_inserting' };
    }

    // Como é a primeira peça a chegar do grupo, avisamos o N8N para começar o cronômetro!
    return { action: 'start_timer' };
  } else {
    // A sessão já existe (é a 2ª, 3ª ou 5ª foto chegando do grupo), apenas atualiza
    // Se chegou texto, concatena com o existente, senão mantém
    const newText = text ? (existingSession.text_content ? `${existingSession.text_content}\n${text}` : text) : existingSession.text_content;
    const newImages = cleanBase64 ? [...(existingSession.images || []), cleanBase64] : existingSession.images;
    const newKey = openAiKey || existingSession.openai_key;

    const { error: updateError } = await supabase
      .from('webhook_sessions')
      .update({
        text_content: newText,
        images: newImages,
        openai_key: newKey,
        updated_at: new Date().toISOString()
      })
      .eq('remote_jid', remoteJid);

    if (updateError) {
      console.error("Erro ao atualizar sessão no Supabase:", updateError);
      return { action: 'error_updating' };
    }

    // Como as peças seguintes foram só adicionadas ao banco, avisamos o N8N para "morrer/ignorar"
    return { action: 'ignore' };
  }
}

export async function processAndAnalyzeSession(remoteJid: string) {
  // Passou 1 minuto, a API foi chamada pelo timer! Puxa a sessão recheada.
  const { data: session, error: fetchError } = await supabase
    .from('webhook_sessions')
    .select('*')
    .eq('remote_jid', remoteJid)
    .single();

  if (fetchError || !session) {
    console.error(`[${remoteJid}] Sessão não encontrada para processamento.`);
    return { success: false, reason: 'Sessão não encontrada no Supabase' };
  }

  // Deleta do banco imediatamente para liberar o grupo para novas sessões futuras
  await supabase
    .from('webhook_sessions')
    .delete()
    .eq('remote_jid', remoteJid);

  // Validações
  if (!session.text_content) {
    console.log(`[${remoteJid}] Falta texto no pacote de 1 min. Ignorado.`);
    return { success: false, reason: 'Nenhum texto foi recebido no grupo nesse minuto.' };
  }
  
  if (!session.images || session.images.length === 0) {
    console.log(`[${remoteJid}] Falta foto no pacote de 1 min. Ignorado.`);
    return { success: false, reason: 'Nenhuma foto chegou no grupo nesse minuto.' };
  }

  console.log(`[${remoteJid}] PACOTÃO DE GRUPO PRONTO: texto longo e ${session.images.length} fotos. Iniciando análise IA...`);

  // Dispara a Inteligência Artificial (OpenAI)
  const result = await analyzeCarAd(session.text_content, session.images, session.openai_key);
  
  console.log(`[${remoteJid}] Resultado do Match OpenAI:`, result);

  // Envia de volta pro n8n para responder no Zap
  try {
    const response = await fetch('https://webhook.cansadaorepasse.cloud/webhook/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        remoteJid: remoteJid,
        analysis: result,
        originalText: session.text_content,
        imagesCount: session.images.length
      })
    });
    
    if (response.ok) {
        console.log(`[${remoteJid}] Resultado final do grupo enviado para o n8n com sucesso!`);
    } else {
        console.error(`[${remoteJid}] Falha ao enviar para n8n: ${response.status}`);
    }
  } catch (error) {
    console.error(`[${remoteJid}] Erro de rede chamando n8n:`, error);
  }

  return { success: true, analysis: result };
}

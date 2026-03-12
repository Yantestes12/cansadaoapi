import OpenAI from 'openai';

// ATENÇÃO: A chave foi colocada fixa no código a pedido. 
// Isso é perigoso se o seu repositório no GitHub for PÚBLICO. Se for privado, sem problemas.
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY || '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',
});

export async function analyzeCarAd(text: string, base64Images: string[]) {
  try {
    const messages: any[] = [
      {
        role: "system",
        content: "Você é um perito automotivo. Sua tarefa é analisar o texto do anúncio de um carro e verificar se as imagens fornecidas correspondem fielmente à descrição (marca, modelo, cor, características visíveis). Responda EXCLUSIVAMENTE em formato JSON contendo os campos: 'match' (booleano true/false indicando se o carro da foto aparenta ser o do anúncio) e 'reason' (string com uma dedução muito breve do motivo)."
      },
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `Anúncio do veículo:\n${text}`
          }
        ]
      }
    ];

    // Adiciona as imagens na mensagem do usuário
    for (const img of base64Images) {
      messages[1].content.push({
        type: "image_url",
        image_url: {
          url: `data:image/jpeg;base64,${img}`,
          detail: "low" // 'low' economiza tokens, mude para 'high' se precisar de detalhes extremos
        }
      });
    }

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: messages,
      response_format: { type: "json_object" },
      max_tokens: 300,
    });

    const resultStr = response.choices[0].message.content;
    if (resultStr) {
       return JSON.parse(resultStr);
    }
    
    return { match: false, reason: "Falha ao extrair resposta da model" };

  } catch (error) {
    console.error("Erro na análise OpenAI:", error);
    return {
      match: false,
      reason: "Erro de integração com a API de IA."
    };
  }
}

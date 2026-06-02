export interface GeminiReceiptResult {
  descricao: string;
  valor: number;
  data: string;
  categoriaSugerida: string;
}

export async function analisarRecibo(
  base64Data: string,
  mimeType: string,
  apiKey: string
): Promise<GeminiReceiptResult> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const prompt = `Você é um extrator especialista de notas fiscais e recibos de compras.
Analise a imagem e retorne um objeto JSON contendo as informações extraídas. O JSON deve seguir RIGOROSAMENTE a estrutura abaixo:
{
  "descricao": "Nome curto amigável do estabelecimento (máx 30 caracteres, ex: 'Supermercado Carrefour')",
  "valor": 124.50, // valor total como float
  "data": "YYYY-MM-DD", // data do recibo, use o ano atual se não encontrar
  "categoriaSugerida": "Uma categoria lógica para o gasto (ex: 'Alimentação', 'Transporte', 'Saúde', 'Moradia', 'Lazer', 'Educação', 'Outros')"
}

Responda APENAS com o objeto JSON válido, sem tags markdown ou explicações.`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Erro na API do Gemini: ${response.statusText}`);
  }

  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return JSON.parse(text.trim()) as GeminiReceiptResult;
}

export interface GeminiInvoiceItem {
  descricao: string;
  valor: number;
  data: string;
  categoriaSugerida: string;
}

export async function analisarFaturaCompleta(
  base64Data: string,
  mimeType: string,
  apiKey: string
): Promise<GeminiInvoiceItem[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const prompt = `Você é um extrator de dados financeiros especialista em faturas de cartão de crédito.
Analise a imagem ou PDF e retorne TODOS os gastos lançados na fatura. O resultado deve ser ESTRITAMENTE um array JSON contendo as informações. Não inclua texto fora do JSON. Siga o formato:

[
  {
    "descricao": "Nome curto do estabelecimento (ex: 'Uber', 'IFOOD', 'Netflix')",
    "valor": 15.90, // valor positivo como número float
    "data": "YYYY-MM-DD", // a data da compra. Se o mês não estiver claro, deduzir pelo cabeçalho
    "categoriaSugerida": "Sugerir um grupo lógico (ex: 'Alimentação', 'Transporte', 'Lazer', 'Moradia', 'Saúde')"
  }
]

Atenção: ignore pagamentos da fatura passada, traga apenas os gastos/lançamentos. Responda APENAS com o array JSON.`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            {
              inlineData: {
                mimeType: mimeType,
                data: base64Data,
              },
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Erro na API do Gemini: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  return JSON.parse(text.trim()) as GeminiInvoiceItem[];
}

export async function gerarInsightsFinanceiros(
  dados: {
    totalReceitas: number;
    totalDespesas: number;
    balanco: number;
    percentualCusto: number;
    compGastosData: Array<{ name: string; value: number }>;
  },
  apiKey: string
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

  const categoriasStr = dados.compGastosData
    .map((c) => `${c.name}: R$ ${c.value.toFixed(2)}`)
    .join(', ');

  const prompt = `Você é um assistente financeiro pessoal muito inteligente e amigável.
Escreva uma análise rápida e personalizada sobre o fechamento financeiro do mês do usuário:
- Receitas: R$ ${dados.totalReceitas.toFixed(2)}
- Despesas: R$ ${dados.totalDespesas.toFixed(2)}
- Balanço/Saldo: R$ ${dados.balanco.toFixed(2)}
- Comprometimento de Renda: ${dados.percentualCusto}%
- Gastos por Categoria: ${categoriasStr}

Regras:
1. Escreva em português brasileiro de forma direta e pessoal (máximo 150 caracteres).
2. Dê um elogio se o saldo for positivo e as despesas estiverem sob controle, ou dê um conselho construtivo focado na maior categoria de gasto se o saldo estiver apertado ou negativo.
3. Não formate com markdown.`;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      contents: [
        {
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        maxOutputTokens: 100,
        temperature: 0.7,
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Erro na API do Gemini: ${response.status} ${response.statusText}`);
  }

  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.[0]?.text || '';
  return text.trim();
}

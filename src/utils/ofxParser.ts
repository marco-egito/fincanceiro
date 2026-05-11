export interface TransacaoImportada {
  id: string; // Hash ou Identifier do Banco
  data: string; // Formato YYYY-MM-DD
  valor: number; // Negativo (Despesa) ou Positivo (Receita)
  descricao: string; // Memo ou Título
  tipoOriginal: string; // ex: DEBIT, CREDIT
}

export const parseBancario = async (file: File): Promise<TransacaoImportada[]> => {
  const maxFileSizeInBytes = 5 * 1024 * 1024;

  if (file.size > maxFileSizeInBytes) {
    throw new Error('Arquivo maior que 5 MB. Divida o extrato antes de importar.');
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
         const content = (e.target?.result as string) || '';
         let transacoes: TransacaoImportada[] = [];
         
         if (file.name.toLowerCase().endsWith('.ofx')) {
            transacoes = parseOFX(content);
         } else if (file.name.toLowerCase().endsWith('.csv')) {
            transacoes = parseCSV(content);
         } else {
            return reject(new Error("Formato não suportado. Envie OFX ou CSV."));
         }
         
         if (transacoes.length === 0) {
             return reject(new Error("Nenhuma transação foi detectada. Verifique se o CSV contém as colunas de Data e Valor."));
         }
         resolve(transacoes);
      } catch (err) {
         reject(err);
      }
    };
    reader.onerror = () => reject(new Error("Erro ao ler o arquivo."));
    // A maioria dos OFX vem em latin1 ou utf-8, para OFX do Brasil usaremos utf-8
    reader.readAsText(file, "UTF-8");
  });
};

const parseOFX = (content: string): TransacaoImportada[] => {
  // Arquivos OFX geralmente contém um cabeçalho chave=>valor antes do XML
  const startIdx = content.indexOf('<OFX>');
  if (startIdx === -1) throw new Error("Tag <OFX> não encontrada. Arquivo inválido.");
  
  let xmlContent = content.substring(startIdx);
  // O formato OFX 1.0 (SGML) às vezes não fecha as tags. 
  // O regex abaixo forca o fechamento para que o DOMParser do DOM não engula elementos como texto bruto.
  // Procura por tags sem tags filhas: <TAG>Texto
  xmlContent = xmlContent.replace(/>\s*([^<>\n\r]+)/g, '>$1</$1_CLOSE>');
  // Essa regex acima cria um </$1_CLOSE> temporário. Vamos limpar de forma mais segura usando DOMParser nativo frouxo se possível
  
  // Na verdade, a abordagem clássica de regex para extração OFX no Node é mais resiliente que o DOMParser
  // Já que o arquivo é raw plain-text.
  const regexTrn = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
  const transacoes: TransacaoImportada[] = [];
  
  let match;
  while ((match = regexTrn.exec(content)) !== null) {
      const block = match[1];
      
      const typeMatch = block.match(/<TRNTYPE>([^<\n\r]+)/i);
      const dataMatch = block.match(/<DTPOSTED>([^<\n\r]+)/i);
      const valMatch = block.match(/<TRNAMT>([^<\n\r]+)/i);
      const idMatch = block.match(/<FITID>([^<\n\r]+)/i);
      const memoMatch = block.match(/<MEMO>([^<\n\r]+)/i);
      const nameMatch = block.match(/<NAME>([^<\n\r]+)/i);
      
      if (!dataMatch || !valMatch) continue;
      
      const dtposted = dataMatch[1];
      let data = dtposted.substring(0, 8); // 20231201
      data = `${data.substring(0, 4)}-${data.substring(4, 6)}-${data.substring(6, 8)}`;
      
      const strVal = valMatch[1].replace(',', '.');
      const val = parseFloat(strVal);
      
      transacoes.push({
          id: idMatch ? idMatch[1] : Math.random().toString(),
          data: data,
          valor: val,
          descricao: (memoMatch ? memoMatch[1] : (nameMatch ? nameMatch[1] : '')).trim(),
          tipoOriginal: typeMatch ? typeMatch[1] : 'UNKNOWN'
      });
  }
  
  return transacoes.sort((a,b) => b.data.localeCompare(a.data));
};

const parseCSV = (content: string): TransacaoImportada[] => {
  const lines = content.split('\n');
  if (lines.length < 2) return [];
  
  const separator = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].toLowerCase().split(separator).map(s => s.replace(/"/g, '').trim());
  
  const dateIdx = headers.findIndex(h => h.includes('data'));
  const valIdx = headers.findIndex(h => h.includes('valor'));
  let descIdx = headers.findIndex(h => h.includes('descrição') || h.includes('historico') || h.includes('title') || h.includes('nome'));
  
  const transacoes: TransacaoImportada[] = [];
  
  for (let i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      const cols = lines[i].split(separator).map(s => s.replace(/"/g, '').trim());
      if (cols.length < 3) continue;
      
      let dateStr = cols[dateIdx !== -1 ? dateIdx : 0];
      let valStr = cols[valIdx !== -1 ? valIdx : (cols.length > 3 ? 3 : 1)];
      let descStr = cols[descIdx !== -1 ? descIdx : (cols.length > 2 ? 1 : 2)];
      
      if (!dateStr || !valStr) continue;
      
      // Datas padrão BR DD/MM/YYYY
      if (dateStr.includes('/')) {
          const parts = dateStr.split('/');
          if (parts.length >= 3) {
             const y = parts[2].length === 2 ? `20${parts[2]}` : parts[2];
             dateStr = `${y}-${parts[1].padStart(2,'0')}-${parts[0].padStart(2,'0')}`;
          }
      }
      
      // Nubank value normalize
      const val = parseFloat(valStr.replace(/\./g, "").replace(',', '.'));
      if (isNaN(val)) continue;
      
      transacoes.push({
          id: `csv-${i}-${Date.now()}`,
          data: dateStr,
          valor: val,
          descricao: descStr,
          tipoOriginal: val < 0 ? 'DEBIT' : 'CREDIT'
      });
  }
  
  return transacoes.sort((a,b) => b.data.localeCompare(a.data));
};

import { buildImportFingerprint } from './importIdentity';

export interface TransacaoImportada {
  id: string; // Identidade estável da linha importada
  data: string; // Formato YYYY-MM-DD
  valor: number; // Negativo (Despesa) ou Positivo (Receita)
  descricao: string; // Memo ou Título
  tipoOriginal: string; // ex: DEBIT, CREDIT
  origem: 'ofx' | 'csv';
  sourceRecordKey: string;
  externalId?: string;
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

const createImportedTransaction = (
  transaction: Omit<TransacaoImportada, 'id'>
): TransacaoImportada => ({
  ...transaction,
  id: buildImportFingerprint(transaction),
});

const normalizeOfxToXml = (content: string): string => {
  const startIdx = content.toUpperCase().indexOf('<OFX>');
  if (startIdx === -1) throw new Error("Tag <OFX> não encontrada. Arquivo inválido.");

  const ofxBody = content.substring(startIdx).replace(/\r/g, '');

  return ofxBody.replace(
    /<([A-Z0-9_.:-]+)>([^<\n\r]+)/gi,
    (_match, tagName: string, rawValue: string) => {
      const sanitizedValue = rawValue
        .trim()
        .replace(/&(?!(amp|lt|gt|quot|apos);)/gi, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

      return `<${tagName}>${sanitizedValue}</${tagName}>`;
    }
  );
};

const getXmlNodeText = (element: Element, tagName: string): string => {
  const node = element.getElementsByTagName(tagName)[0];
  return node?.textContent?.trim() || '';
};

const normalizeOfxDate = (value: string): string => {
  const digits = value.replace(/\D/g, '').slice(0, 8);

  if (digits.length !== 8) {
    return '';
  }

  return `${digits.substring(0, 4)}-${digits.substring(4, 6)}-${digits.substring(6, 8)}`;
};

const parseOFX = (content: string): TransacaoImportada[] => {
  const xmlContent = normalizeOfxToXml(content);
  const xmlDoc = new DOMParser().parseFromString(xmlContent, 'application/xml');
  const parserError = xmlDoc.getElementsByTagName('parsererror')[0];

  if (parserError) {
    throw new Error('Não foi possível interpretar o OFX enviado.');
  }

  const statementNodes = Array.from(xmlDoc.getElementsByTagName('STMTTRN'));
  const transacoes: TransacaoImportada[] = [];

  statementNodes.forEach((statementNode, index) => {
      const data = normalizeOfxDate(getXmlNodeText(statementNode, 'DTPOSTED'));
      const rawValue = getXmlNodeText(statementNode, 'TRNAMT').replace(',', '.');
      const valor = parseFloat(rawValue);
      const externalId = getXmlNodeText(statementNode, 'FITID');
      const tipoOriginal = getXmlNodeText(statementNode, 'TRNTYPE') || 'UNKNOWN';
      const descricao =
        getXmlNodeText(statementNode, 'MEMO') ||
        getXmlNodeText(statementNode, 'NAME') ||
        tipoOriginal;

      if (!data || Number.isNaN(valor)) {
        return;
      }

      transacoes.push(
        createImportedTransaction({
          data,
          valor,
          descricao: descricao.trim(),
          tipoOriginal,
          origem: 'ofx',
          sourceRecordKey: externalId || `stmt-${index + 1}`,
          externalId: externalId || undefined,
        })
      );
  });
  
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
      
      transacoes.push(
        createImportedTransaction({
          data: dateStr,
          valor: val,
          descricao: descStr,
          tipoOriginal: val < 0 ? 'DEBIT' : 'CREDIT',
          origem: 'csv',
          sourceRecordKey: `line-${i}`,
        })
      );
  }
  
  return transacoes.sort((a,b) => b.data.localeCompare(a.data));
};

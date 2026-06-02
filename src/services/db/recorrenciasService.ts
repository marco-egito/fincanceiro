import {
  collection,
  getDocs,
  query,
  where,
  writeBatch,
  doc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { Despesa } from './DespesasRepository';
import { Receita } from './ReceitasRepository';

function getClampedDateStr(year: number, month: number, targetDay: number): string {
  // month is 0-indexed (0 for Jan, 11 for Dec)
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const clampedDay = Math.min(targetDay, daysInMonth);
  const mStr = String(month + 1).padStart(2, '0');
  const dStr = String(clampedDay).padStart(2, '0');
  return `${year}-${mStr}-${dStr}`;
}

export async function processarRecorrencias(userId: string): Promise<void> {
  if (!userId) return;

  const now = new Date();
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth(); // 0-indexed

  const batch = writeBatch(db);
  let hasChanges = false;

  // 1. Process Despesas Recorrentes
  const despesasRef = collection(db, 'despesas');
  const qDespesas = query(
    despesasRef,
    where('userId', '==', userId),
    where('recorrente', '==', true)
  );
  
  try {
    const snapshotDespesas = await getDocs(qDespesas);

    for (const docSnap of snapshotDespesas.docs) {
      const parent = docSnap.data() as Despesa;
      const parentId = docSnap.id;

      if (!parent.data) continue;
      const [pYear, pMonth, pDay] = parent.data.split('-').map(Number);
      if (!pYear || !pMonth || !pDay) continue;

      let lastGenYear = pYear;
      let lastGenMonth = pMonth - 1; // 0-indexed

      if (parent.ultimaGeracao) {
        const [uYear, uMonth] = parent.ultimaGeracao.split('-').map(Number);
        if (uYear && uMonth) {
          lastGenYear = uYear;
          lastGenMonth = uMonth - 1;
        }
      } else {
        const initialUltimaGeracao = `${pYear}-${String(pMonth).padStart(2, '0')}`;
        batch.update(doc(db, 'despesas', parentId), {
          ultimaGeracao: initialUltimaGeracao,
        });
        hasChanges = true;
        lastGenYear = pYear;
        lastGenMonth = pMonth - 1;
      }

      let nextYear = lastGenYear;
      let nextMonth = lastGenMonth + 1;

      while (
        nextYear < currentYear ||
        (nextYear === currentYear && nextMonth <= currentMonth)
      ) {
        const targetMonthStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;
        const targetDateStr = getClampedDateStr(nextYear, nextMonth, pDay);

        const newDocRef = doc(collection(db, 'despesas'));
        const clone: Despesa = {
          ...parent,
          data: targetDateStr,
          recorrente: false,
          recorrenciaParentId: parentId,
          pago: false,
          status: 'pendente',
        };
        delete clone.id;
        delete clone.ultimaGeracao;

        batch.set(newDocRef, {
          ...clone,
          createdAt: serverTimestamp(),
        });

        batch.update(doc(db, 'despesas', parentId), {
          ultimaGeracao: targetMonthStr,
        });
        hasChanges = true;

        nextMonth++;
        if (nextMonth > 11) {
          nextMonth = 0;
          nextYear++;
        }
      }
    }
  } catch (error) {
    console.error('Erro ao processar despesas recorrentes:', error);
  }

  // 2. Process Receitas Recorrentes
  const receitasRef = collection(db, 'receitas');
  const qReceitas = query(
    receitasRef,
    where('userId', '==', userId),
    where('recorrente', '==', true)
  );

  try {
    const snapshotReceitas = await getDocs(qReceitas);

    for (const docSnap of snapshotReceitas.docs) {
      const parent = docSnap.data() as Receita;
      const parentId = docSnap.id;

      if (!parent.data) continue;
      const [pYear, pMonth, pDay] = parent.data.split('-').map(Number);
      if (!pYear || !pMonth || !pDay) continue;

      let lastGenYear = pYear;
      let lastGenMonth = pMonth - 1;

      if (parent.ultimaGeracao) {
        const [uYear, uMonth] = parent.ultimaGeracao.split('-').map(Number);
        if (uYear && uMonth) {
          lastGenYear = uYear;
          lastGenMonth = uMonth - 1;
        }
      } else {
        const initialUltimaGeracao = `${pYear}-${String(pMonth).padStart(2, '0')}`;
        batch.update(doc(db, 'receitas', parentId), {
          ultimaGeracao: initialUltimaGeracao,
        });
        hasChanges = true;
        lastGenYear = pYear;
        lastGenMonth = pMonth - 1;
      }

      let nextYear = lastGenYear;
      let nextMonth = lastGenMonth + 1;

      while (
        nextYear < currentYear ||
        (nextYear === currentYear && nextMonth <= currentMonth)
      ) {
        const targetMonthStr = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;
        const targetDateStr = getClampedDateStr(nextYear, nextMonth, pDay);

        const newDocRef = doc(collection(db, 'receitas'));
        const clone: Receita = {
          ...parent,
          data: targetDateStr,
          recorrente: false,
          recorrenciaParentId: parentId,
          recebido: false,
        };
        delete clone.id;
        delete clone.ultimaGeracao;

        batch.set(newDocRef, {
          ...clone,
          createdAt: serverTimestamp(),
        });

        batch.update(doc(db, 'receitas', parentId), {
          ultimaGeracao: targetMonthStr,
        });
        hasChanges = true;

        nextMonth++;
        if (nextMonth > 11) {
          nextMonth = 0;
          nextYear++;
        }
      }
    }
  } catch (error) {
    console.error('Erro ao processar receitas recorrentes:', error);
  }

  if (hasChanges) {
    try {
      await batch.commit();
      console.log('[RECORRENCIAS] Processadas e atualizadas com sucesso.');
    } catch (error) {
      console.error('Erro ao salvar lote de transações recorrentes:', error);
    }
  }
}

import { collection, doc, updateDoc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface CategoriaConfig {
  id: string;
  nome: string;
  tipo: 'despesa' | 'receita';
  icone: string;
  corHex: string;
  ativo: boolean;
}

/**
 * Repositório Global focado no Módulo Administrativo 
 * Erradicando os dados hardcoded (Categorias, Globais) do Frontend.
 */
export const AdminRepository = {
  
  listenCategorias(callback: (categorias: CategoriaConfig[]) => void) {
    const categoriasRef = collection(db, 'admin_configs', 'global', 'categorias');
    
    return onSnapshot(
      categoriasRef,
      (snapshot) => {
        const categorias = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        })) as CategoriaConfig[];
        
        callback(categorias);
      },
      (error) => {
        console.error('Erro ao carregar categorias globais:', error);
        callback([]);
      }
    );
  },

  async toggleCategoriaStatus(id: string, ativo: boolean) {
    const ref = doc(db, 'admin_configs', 'global', 'categorias', id);
    await updateDoc(ref, { ativo });
  },

  async salvarCategoria(categoria: CategoriaConfig) {
    const { id, ...data } = categoria;
    const ref = id 
      ? doc(db, 'admin_configs', 'global', 'categorias', id) 
      : doc(collection(db, 'admin_configs', 'global', 'categorias'));
      
    await setDoc(ref, data, { merge: true });
  },

  async deleteCategoria(id: string) {
    const ref = doc(db, 'admin_configs', 'global', 'categorias', id);
    await deleteDoc(ref);
  }
};

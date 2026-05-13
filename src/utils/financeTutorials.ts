export type FinanceTutorialKey =
  | 'dashboard'
  | 'receitas'
  | 'despesas'
  | 'investimentos'
  | 'cartoes'
  | 'configuracoes';

export const dispatchFinanceTutorialOpen = (tutorial?: FinanceTutorialKey) => {
  window.dispatchEvent(
    new CustomEvent('finance:open-tutorial', {
      detail: tutorial ? { tutorial } : undefined,
    })
  );
};

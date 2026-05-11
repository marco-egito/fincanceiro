import React from 'react';

type ResetKey = unknown;

export interface ErrorBoundaryFallbackProps {
  error: Error;
  resetErrorBoundary: () => void;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackRender: (props: ErrorBoundaryFallbackProps) => React.ReactNode;
  resetKeys?: ResetKey[];
  onError?: (error: Error, errorInfo: React.ErrorInfo) => void;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  error: Error | null;
}

const haveResetKeysChanged = (previousKeys: ResetKey[] = [], nextKeys: ResetKey[] = []) => {
  if (previousKeys.length !== nextKeys.length) {
    return true;
  }

  return previousKeys.some((key, index) => !Object.is(key, nextKeys[index]));
};

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    error: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('UI boundary capturou um erro:', error, errorInfo);
    this.props.onError?.(error, errorInfo);
  }

  componentDidUpdate(previousProps: ErrorBoundaryProps) {
    if (!this.state.error) {
      return;
    }

    if (haveResetKeysChanged(previousProps.resetKeys, this.props.resetKeys)) {
      this.resetErrorBoundary();
    }
  }

  resetErrorBoundary = () => {
    this.props.onReset?.();
    this.setState({ error: null });
  };

  render() {
    if (this.state.error) {
      return this.props.fallbackRender({
        error: this.state.error,
        resetErrorBoundary: this.resetErrorBoundary,
      });
    }

    return this.props.children;
  }
}

export const WidgetErrorFallback = ({
  title,
  message,
  onRetry,
}: {
  title: string;
  message?: string;
  onRetry: () => void;
}) => (
  <div className="bg-white/80 p-6 sm:p-8 rounded-[32px] shadow-sm border border-red-100/80 min-h-[260px] flex flex-col justify-center items-center text-center gap-4 backdrop-blur-md">
    <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center">
      <i className="fa-solid fa-triangle-exclamation text-xl"></i>
    </div>
    <div className="space-y-2 max-w-sm">
      <h3 className="text-lg font-black text-slate-800">{title}</h3>
      <p className="text-sm font-medium text-slate-500">
        {message || 'Esse bloco encontrou um problema temporário e foi isolado para não derrubar o restante da tela.'}
      </p>
    </div>
    <button
      type="button"
      onClick={onRetry}
      className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800 transition-colors"
    >
      Tentar novamente
    </button>
  </div>
);

export const RouteErrorFallback = ({
  title,
  message,
  onRetry,
}: {
  title: string;
  message?: string;
  onRetry: () => void;
}) => (
  <div className="min-h-[60vh] flex items-center justify-center p-6">
    <div className="max-w-lg w-full bg-white rounded-[32px] border border-red-100 shadow-sm p-8 text-center space-y-5">
      <div className="w-16 h-16 mx-auto rounded-3xl bg-red-50 text-red-500 flex items-center justify-center">
        <i className="fa-solid fa-heart-crack text-2xl"></i>
      </div>
      <div className="space-y-2">
        <h2 className="text-2xl font-black text-slate-800 tracking-tight">{title}</h2>
        <p className="text-sm font-medium text-slate-500">
          {message || 'A tela encontrou um problema inesperado. O restante do aplicativo continua protegido.'}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="px-5 py-3 rounded-2xl bg-slate-900 text-white font-bold hover:bg-slate-800 transition-colors"
      >
        Recarregar esta tela
      </button>
    </div>
  </div>
);

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Ocorreu um erro inesperado na interface.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] text-[#141418] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-neutral-200 rounded-2xl p-8 space-y-4">
            <h1 className="font-display text-3xl font-semibold text-[#141418]">
              Ops, algo interrompeu a exibição
            </h1>
            <p className="text-sm text-neutral-600 leading-relaxed">
              Não foi possível carregar esta seção no momento. Você pode recarregar a página ou tentar novamente.
            </p>
            <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-xs font-mono text-neutral-700 break-words">
              {this.state.errorMessage}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#0C0D10] text-white text-sm font-medium rounded-lg hover:bg-neutral-800 transition-colors"
            >
              Recarregar página
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  render() {
    if (this.state.error) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-emerald-50 p-6 text-center">
          <div>
            <p className="text-4xl mb-3">🏓</p>
            <h1 className="font-bold text-lg text-gray-900">Something went wrong</h1>
            <p className="text-sm text-gray-600 mt-2">Your data is safe in local storage. Try reloading the app.</p>
            <button onClick={() => location.reload()} className="mt-4 min-h-[44px] px-6 rounded-xl bg-emerald-600 text-white font-bold">Reload</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

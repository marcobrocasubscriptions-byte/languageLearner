import React, { useState } from 'react';
import { supabase } from '../services/supabase';

const Auth: React.FC = () => {
  const [authMode, setAuthMode] = useState<'magic' | 'password'>('magic');
  const [passwordView, setPasswordView] = useState<'signIn' | 'signUp'>('signIn');
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleAuthAction = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    setError('');

    if (authMode === 'magic') {
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) {
        setError(error.message);
      } else {
        setMessage('Check your email for the login link!');
      }
    } else { // password mode
      if (passwordView === 'signIn') {
          const { error } = await supabase.auth.signInWithPassword({
            email,
            password,
          });
          if (error) {
            setError(error.message);
          }
          // On success, the onAuthStateChange listener in App.tsx will handle the session update.
      } else { // signUp view
          const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                emailRedirectTo: window.location.origin,
            },
          });
          if (error) {
              setError(error.message);
          } else {
              // The user object exists but the session is null if email confirmation is required.
              if (data.user && !data.session) {
                 setMessage('Success! Please check your email for a confirmation link. Note: If an email doesn\'t arrive, the project\'s email provider may need to be configured in Supabase.');
              }
              // If the session exists, the onAuthStateChange listener will redirect the user,
              // so no message is necessary here. This happens when email confirmation is disabled.
          }
      }
    }
    
    setLoading(false);
  };

  const toggleAuthMode = () => {
    setAuthMode(authMode === 'magic' ? 'password' : 'magic');
    setPasswordView('signIn'); // Reset to sign-in when switching modes
    setEmail('');
    setPassword('');
    setMessage('');
    setError('');
  };

  const togglePasswordView = () => {
      setPasswordView(passwordView === 'signIn' ? 'signUp' : 'signIn');
      setMessage('');
      setError('');
  }

  const headerText = () => {
      if (authMode === 'magic') return 'Sign in via magic link';
      if (passwordView === 'signIn') return 'Sign in with your password';
      return 'Create a new account';
  };

  const buttonText = () => {
      if (loading) return 'Processing...';
      if (authMode === 'magic') return 'Send Magic Link';
      if (passwordView === 'signIn') return 'Sign In';
      return 'Sign Up';
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-lg shadow-xl p-8 border border-slate-200">
        <h1 className="text-2xl font-bold text-center text-slate-800 mb-2">Supabase Language Learner</h1>
        <p className="text-center text-slate-500 mb-6">
          {headerText()}
        </p>
        <form onSubmit={handleAuthAction}>
          <div className="mb-4">
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-2">
              Email address
            </label>
            <input
              id="email"
              className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              aria-label="Email address"
            />
          </div>
          {authMode === 'password' && (
            <div className="mb-4">
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-2">
                Password
              </label>
              <input
                id="password"
                className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                aria-label="Password"
              />
            </div>
          )}
          <div>
            <button
              type="submit"
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 disabled:opacity-50 transition-colors"
              disabled={loading}
            >
              {buttonText()}
            </button>
          </div>
        </form>
        
        {authMode === 'password' && (
            <div className="mt-4 text-center">
                <button
                    onClick={togglePasswordView}
                    className="text-sm font-medium text-sky-600 hover:text-sky-800 focus:outline-none focus:underline"
                >
                    {passwordView === 'signIn' 
                        ? "Don't have an account? Sign up"
                        : "Already have an account? Sign in"}
                </button>
            </div>
        )}

        <div className="mt-6 text-center">
            <button 
                onClick={toggleAuthMode}
                className="text-sm font-medium text-slate-500 hover:text-slate-700 focus:outline-none focus:underline"
            >
                {authMode === 'magic' ? 'Or, sign in with password' : 'Or, sign in with magic link'}
            </button>
        </div>
        
        {message && (
          <p className="mt-4 text-center text-sm text-green-700 bg-green-50 p-3 rounded-md border border-green-200">
            {message}
          </p>
        )}
        {error && (
            <p className="mt-4 text-center text-sm text-red-700 bg-red-50 p-3 rounded-md border border-red-200">
                {error}
            </p>
        )}
      </div>
    </div>
  );
};

export default Auth;

import React, { useState } from 'react';
import { supabase, isUsernameTaken } from '../services/supabase';

// @ts-ignore - Supabase User type
interface ProfileSetupProps {
  user: any;
  onSetupComplete: () => void;
}

const ProfileSetup: React.FC<ProfileSetupProps> = ({ user, onSetupComplete }) => {
  const [username, setUsername] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleProfileUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (username.length < 3) {
      setError('Username must be at least 3 characters long.');
      setLoading(false);
      return;
    }
    
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      setError('Username can only contain letters, numbers, and underscores.');
      setLoading(false);
      return;
    }

    // 1. Check if username is taken
    const { data: isTaken, error: rpcError } = await isUsernameTaken(username);
    if (rpcError) {
      setError('Error checking username. Please try again.');
      console.error(rpcError);
      setLoading(false);
      return;
    }

    if (isTaken) {
      setError('This username is already taken. Please choose another.');
      setLoading(false);
      return;
    }

    // 2. Update the user's metadata
    const { error: updateError } = await supabase.auth.updateUser({
      data: { username: username }
    });

    if (updateError) {
      setError(updateError.message);
      setLoading(false);
    } else {
      onSetupComplete();
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-lg shadow-xl p-8 border border-slate-200">
        <h1 className="text-2xl font-bold text-center text-slate-800 mb-2">Complete Your Profile</h1>
        <p className="text-center text-slate-500 mb-6">
          Welcome! Choose a username to get started.
        </p>
        <form onSubmit={handleProfileUpdate}>
          <div className="mb-4">
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
              Email
            </label>
            <input
              id="email"
              className="w-full px-3 py-2 border border-slate-200 bg-slate-100 rounded-md shadow-sm"
              type="email"
              value={user.email}
              disabled
              aria-label="Email address"
            />
          </div>
          <div className="mb-4">
            <label htmlFor="username" className="block text-sm font-medium text-slate-700 mb-1">
              Username
            </label>
            <input
              id="username"
              className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
              type="text"
              placeholder="your_username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              aria-label="Choose a username"
            />
          </div>
          <div>
            <button
              type="submit"
              className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 disabled:opacity-50 transition-colors"
              disabled={loading}
            >
              {loading ? 'Saving...' : 'Save and Continue'}
            </button>
          </div>
        </form>
        {error && (
            <p className="mt-4 text-center text-sm text-red-700 bg-red-50 p-3 rounded-md border border-red-200">
                {error}
            </p>
        )}
      </div>
    </div>
  );
};

export default ProfileSetup;

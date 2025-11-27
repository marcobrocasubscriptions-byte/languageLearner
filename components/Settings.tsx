import React, { useState } from 'react';
import { supabase } from '../services/supabase';

interface SettingsProps {
    onClose: () => void;
}

const CloseIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className || "h-6 w-6"} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
);

const Settings: React.FC<SettingsProps> = ({ onClose }) => {
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const handlePasswordUpdate = async (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();
        setMessage('');
        setError('');

        if (password.length < 6) {
            setError('Password must be at least 6 characters long.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);
        const { error } = await supabase.auth.updateUser({ password });
        
        if (error) {
            setError(error.message);
        } else {
            setMessage('Your password has been updated successfully!');
            setPassword('');
            setConfirmPassword('');
        }
        setLoading(false);
    };

    return (
        <div className="flex-grow p-8 md:p-12 overflow-y-auto">
            <div className="max-w-xl mx-auto bg-white p-8 rounded-lg shadow-md border border-slate-200 relative">
                 <button 
                    onClick={onClose} 
                    className="absolute top-4 right-4 p-2 rounded-full text-slate-500 hover:bg-slate-100 transition-colors"
                    aria-label="Close settings"
                >
                    <CloseIcon />
                 </button>

                <h1 className="text-2xl font-bold text-slate-800 mb-6">Settings</h1>
                
                <form onSubmit={handlePasswordUpdate}>
                    <h2 className="text-lg font-semibold text-slate-700 mb-4">Update Password</h2>
                    <div className="mb-4">
                        <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-2">
                            New Password
                        </label>
                        <input
                            id="password"
                            className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
                            type="password"
                            placeholder="••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <div className="mb-6">
                        <label htmlFor="confirmPassword" className="block text-sm font-medium text-slate-700 mb-2">
                            Confirm New Password
                        </label>
                        <input
                            id="confirmPassword"
                            className="w-full px-3 py-2 border border-slate-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 transition-colors"
                            type="password"
                            placeholder="••••••••"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <button
                            type="submit"
                            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-500 disabled:opacity-50 transition-colors"
                            disabled={loading}
                        >
                            {loading ? 'Updating...' : 'Update Password'}
                        </button>
                    </div>
                </form>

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

export default Settings;

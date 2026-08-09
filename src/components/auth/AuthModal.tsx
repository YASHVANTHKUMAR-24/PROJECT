import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type { UserRole } from '../../types';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialMode?: 'login' | 'register';
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, initialMode = 'login' }) => {
  const { login, register } = useAuth();
  const { showSuccess, showError } = useToast();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<UserRole>('USER');
  const [aiEnabled, setAiEnabled] = useState(true);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    organization: '',
    designation: ''
  });

  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (mode === 'login') {
        await login(formData.email, formData.password);
        showSuccess('Welcome back!', 'Successfully signed in to EVENTHUB AI.');
      } else {
        await register(
          formData.name,
          formData.email,
          formData.password,
          role,
          formData.phone,
          formData.organization,
          formData.designation,
          aiEnabled
        );
        showSuccess('Account Created!', `Registered as ${role.toLowerCase()}. Welcome to EVENTHUB AI!`);
      }
      onClose();
    } catch (err: any) {
      showError('Authentication Error', err.message || 'Action failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={mode === 'login' ? 'Sign In to EVENTHUB AI' : 'Create Your Account'} maxWidth="md">
      <div className="space-y-6">
        
        {/* Toggle Mode Pills */}
        <div className="flex bg-dark-bg p-1 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-lg font-bold transition-all ${
              mode === 'login' ? 'bg-brand-600 text-white shadow-glow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Sign In
          </button>

          <button
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-lg font-bold transition-all ${
              mode === 'register' ? 'bg-brand-600 text-white shadow-glow' : 'text-slate-400 hover:text-white'
            }`}
          >
            Register Account
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Select Account Role</label>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setRole('USER')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      role === 'USER' ? 'bg-brand-600/20 border-brand-500 text-white font-bold' : 'bg-dark-bg border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="block font-bold">User / Delegate</span>
                    <span className="text-[10px] text-slate-400">Discover events & get tickets</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRole('ORGANIZER')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      role === 'ORGANIZER' ? 'bg-brand-600/20 border-brand-500 text-white font-bold' : 'bg-dark-bg border-slate-800 text-slate-400'
                    }`}
                  >
                    <span className="block font-bold">Event Organizer</span>
                    <span className="text-[10px] text-slate-400">Host events & AI Planning</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. Alex Rivera"
                  className="w-full bg-dark-bg border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Email Address *</label>
            <input
              type="email"
              required
              value={formData.email}
              onChange={e => setFormData({ ...formData, email: e.target.value })}
              placeholder="user@example.com"
              className="w-full bg-dark-bg border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">Password *</label>
            <input
              type="password"
              required
              value={formData.password}
              onChange={e => setFormData({ ...formData, password: e.target.value })}
              placeholder="••••••••"
              className="w-full bg-dark-bg border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
            />
          </div>

          {mode === 'register' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">College / Company</label>
                <input
                  type="text"
                  value={formData.organization}
                  onChange={e => setFormData({ ...formData, organization: e.target.value })}
                  placeholder="e.g. Stanford / Google"
                  className="w-full bg-dark-bg border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Designation</label>
                <input
                  type="text"
                  value={formData.designation}
                  onChange={e => setFormData({ ...formData, designation: e.target.value })}
                  placeholder="e.g. Engineer / Student"
                  className="w-full bg-dark-bg border border-slate-800 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>
          )}

          {mode === 'register' && (
            <label className="flex items-center gap-2 rounded-xl border border-slate-800 bg-dark-bg px-3 py-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={aiEnabled}
                onChange={e => setAiEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-brand-500 focus:ring-brand-500"
              />
              <span>Enable AI Copilot access for my account</span>
            </label>
          )}

          <div className="pt-3">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 rounded-xl text-xs font-bold bg-brand-600 hover:bg-brand-500 text-white shadow-glow flex items-center justify-center gap-2 transition-all"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                mode === 'login' ? 'Sign In' : 'Complete Registration'
              )}
            </button>
          </div>

        </form>

        <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
          <span className="font-bold text-slate-300 block">Instant Demo Sign In Credentials:</span>
          <p>&bull; <strong>Admin:</strong> admin@eventhub.ai / admin123</p>
          <p>&bull; <strong>Organizer:</strong> organizer@techconf.org / org123</p>
          <p>&bull; <strong>User:</strong> user@example.com / user123</p>
        </div>

      </div>
    </Modal>
  );
};

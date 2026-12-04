import React, { useState } from 'react';
import { api } from '../services/api';
import { KOREAN_BOY_AVATARS } from '../constants/vip';
import type { UserProfile } from '../types';

interface SettingsCenterScreenProps {
  user: UserProfile;
  theme: 'light' | 'dark';
  onSetTheme: (theme: 'light' | 'dark') => void;
  onBack: () => void;
  onUserUpdated: (user: UserProfile) => void;
  onOpenSupport: () => void;
  notify: (msg: string, style?: 'info' | 'win' | 'err') => void;
}

type ActiveModal = 'avatar' | 'nickname' | 'password' | 'email' | null;

export const SettingsCenterScreen: React.FC<SettingsCenterScreenProps> = ({
  user,
  theme,
  onSetTheme,
  onBack,
  onUserUpdated,
  onOpenSupport,
  notify,
}) => {
  const [modal, setModal] = useState<ActiveModal>(null);
  const [nicknameInput, setNicknameInput] = useState(user.name);
  const [emailInput, setEmailInput] = useState(user.email || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const copyUid = () => {
    navigator.clipboard?.writeText(user.uid);
    notify(`UID ${user.uid} Copied!`, 'win');
  };

  const handleSelectAvatar = async (avatarUrl: string) => {
    setSaving(true);
    try {
      const res = await api.updateProfile({ avatar: avatarUrl });
      onUserUpdated(res.user);
      setModal(null);
      notify('Avatar updated!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleRandomAvatar = async () => {
    setSaving(true);
    try {
      const res = await api.shuffleAvatar();
      onUserUpdated(res.user);
      setModal(null);
      notify('Avatar updated!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadAvatar = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1_400_000) {
      notify('Please choose an image smaller than 1.4MB', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = String(e.target?.result || '');
      if (dataUrl) {
        await handleSelectAvatar(dataUrl);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nicknameInput.trim();
    if (trimmed.length < 2) {
      notify('Nickname must be at least 2 characters', 'err');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateProfile({ name: trimmed });
      onUserUpdated(res.user);
      setModal(null);
      notify('Nickname updated!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = emailInput.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      notify('Please enter a valid email address', 'err');
      return;
    }
    setSaving(true);
    try {
      const res = await api.updateProfile({ email: trimmed });
      onUserUpdated(res.user);
      setModal(null);
      notify('Mailbox bound successfully!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword) {
      notify('Enter your current login password', 'err');
      return;
    }
    if (newPassword.length < 6) {
      notify('New password must be at least 6 characters', 'err');
      return;
    }
    if (newPassword !== confirmPassword) {
      notify('New passwords do not match', 'err');
      return;
    }
    setSaving(true);
    try {
      await api.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setModal(null);
      notify('Login password updated!', 'win');
    } catch (err: any) {
      notify(err.message, 'err');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-h-dvh bg-[#f7f8ff] relative">
      {/* Top Coral Header */}
      <div className="coral-grad text-white pt-3 pb-16 px-4 rounded-b-[24px]">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="w-8 h-8 rounded-full flex items-center justify-center text-xl font-bold active:bg-white/15"
            aria-label="Back"
          >
            ‹
          </button>
          <h1 className="text-base font-extrabold tracking-wide">Settings Center</h1>
          <span className="w-8" />
        </div>
      </div>

      {/* Overlapping Profile Card */}
      <div className="px-3.5 -mt-12 space-y-5 flex-1 pb-10">
        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 divide-y divide-slate-100 overflow-hidden">
          {/* Avatar Row */}
          <button
            type="button"
            onClick={() => setModal('avatar')}
            className="w-full px-4 py-3.5 flex items-center justify-between text-left hover:bg-slate-50/70 transition-colors"
          >
            <div className="w-14 h-14 rounded-full overflow-hidden border-2 border-slate-100 shadow-xs shrink-0">
              <img
                src={user.avatar || KOREAN_BOY_AVATARS[0]}
                alt={user.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-400">
              <span>Change avatar</span>
              <span className="text-base leading-none">›</span>
            </div>
          </button>

          {/* Nickname Row */}
          <button
            type="button"
            onClick={() => {
              setNicknameInput(user.name);
              setModal('nickname');
            }}
            className="w-full px-4 py-4 flex items-center justify-between text-left hover:bg-slate-50/70 transition-colors"
          >
            <span className="text-xs font-semibold text-slate-400">Nickname</span>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <span>{user.name}</span>
              <span className="text-base leading-none text-slate-400">›</span>
            </div>
          </button>

          {/* UID Row */}
          <div className="w-full px-4 py-4 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400">UID</span>
            <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
              <span className="tabular-nums">{user.uid}</span>
              <button
                type="button"
                onClick={copyUid}
                className="text-[#ff5442] text-sm leading-none p-1 rounded hover:bg-rose-50"
                title="Copy UID"
              >
                ❐
              </button>
            </div>
          </div>
        </div>

        {/* Theme Settings Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-0.5">
            <span className="w-1 h-4 rounded-full bg-[#ff5442]" />
            <h2 className="text-sm font-extrabold text-slate-900">Theme mode (Black / White)</h2>
          </div>

          <div className="bg-white rounded-2xl p-4 shadow-2xs border border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg">
                {theme === 'dark' ? '🌙' : '☀️'}
              </span>
              <div>
                <div className="text-xs font-bold text-slate-800">
                  {theme === 'dark' ? 'Black (Dark Mode)' : 'White (Light Mode)'}
                </div>
                <div className="text-[10px] text-slate-400">Switch app color theme</div>
              </div>
            </div>
            <div className="flex items-center bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => onSetTheme('light')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                  theme === 'light' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500'
                }`}
              >
                White
              </button>
              <button
                type="button"
                onClick={() => onSetTheme('dark')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition-all ${
                  theme === 'dark' ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-500'
                }`}
              >
                Black
              </button>
            </div>
          </div>
        </div>

        {/* Security Information Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 px-0.5">
            <span className="w-1 h-4 rounded-full bg-[#ff5442]" />
            <h2 className="text-sm font-extrabold text-slate-900">Security information</h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setCurrentPassword('');
              setNewPassword('');
              setConfirmPassword('');
              setModal('password');
            }}
            className="w-full bg-white rounded-2xl px-4 py-3.5 shadow-2xs border border-slate-100 flex items-center justify-between hover:bg-slate-50/70 transition-colors"
          >
            <div className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-[#ff5442] flex items-center justify-center text-lg">
                🔒
              </span>
              <span className="text-xs font-bold text-slate-800">Login password</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
              <span>Edit</span>
              <span className="text-base leading-none">›</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setEmailInput(user.email || '');
              setModal('email');
            }}
            className="w-full bg-white rounded-2xl px-4 py-3.5 shadow-2xs border border-slate-100 flex items-center justify-between hover:bg-slate-50/70 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl bg-rose-50 text-[#ff5442] flex items-center justify-center text-lg shrink-0">
                ✉️
              </span>
              <span className="text-xs font-bold text-slate-800">Bind mailbox</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 max-w-[180px]">
              <span className={`truncate ${user.email ? 'text-slate-700 font-bold' : ''}`}>
                {user.email || 'to bind'}
              </span>
              <span className="text-base leading-none shrink-0">›</span>
            </div>
          </button>
        </div>
      </div>

      {/* Floating Support Button */}
      <button
        type="button"
        onClick={onOpenSupport}
        className="fixed bottom-6 right-4 z-20 w-12 h-12 rounded-full bg-gradient-to-br from-sky-400 to-blue-600 border-2 border-white shadow-lg flex items-center justify-center text-2xl"
        title="Customer Support"
      >
        🤖
      </button>

      {/* AVATAR MODAL */}
      {modal === 'avatar' && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-[390px] bg-white rounded-2xl p-4 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Change Avatar</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 text-xs font-black"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {KOREAN_BOY_AVATARS.map((av, idx) => {
                const selected = user.avatar === av;
                return (
                  <button
                    key={av}
                    type="button"
                    disabled={saving}
                    onClick={() => handleSelectAvatar(av)}
                    className={`rounded-2xl overflow-hidden border-2 aspect-square transition-transform active:scale-95 ${
                      selected ? 'border-[#ff5442] ring-2 ring-[#ff5442]/30' : 'border-slate-200'
                    }`}
                  >
                    <img
                      src={av}
                      alt={`Avatar ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={saving}
                onClick={handleRandomAvatar}
                className="py-2.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-extrabold"
              >
                🎲 Random Photo
              </button>
              <label className="py-2.5 rounded-xl btn-coral text-white text-xs font-extrabold text-center cursor-pointer">
                📷 Upload Photo
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadAvatar(e.target.files?.[0])}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      )}

      {/* NICKNAME MODAL */}
      {modal === 'nickname' && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNickname}
            className="w-full max-w-[360px] bg-white rounded-2xl p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Change Nickname</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 text-xs font-black"
              >
                ✕
              </button>
            </div>
            <input
              type="text"
              value={nicknameInput}
              maxLength={24}
              onChange={(e) => setNicknameInput(e.target.value)}
              placeholder="Enter new nickname"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#ff5442]"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full btn-coral text-white text-xs font-extrabold"
            >
              {saving ? 'Saving...' : 'Confirm'}
            </button>
          </form>
        </div>
      )}

      {/* PASSWORD MODAL */}
      {modal === 'password' && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePassword}
            className="w-full max-w-[360px] bg-white rounded-2xl p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Edit Login Password</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 text-xs font-black"
              >
                ✕
              </button>
            </div>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Current login password"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#ff5442]"
            />
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password (min 6 chars)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#ff5442]"
            />
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-bold text-slate-900 focus:outline-none focus:border-[#ff5442]"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full btn-coral text-white text-xs font-extrabold"
            >
              {saving ? 'Updating...' : 'Save Password'}
            </button>
          </form>
        </div>
      )}

      {/* BIND MAILBOX MODAL */}
      {modal === 'email' && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEmail}
            className="w-full max-w-[360px] bg-white rounded-2xl p-4 space-y-3.5 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-slate-900">Bind Mailbox</h3>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-7 h-7 rounded-full bg-slate-100 text-slate-500 text-xs font-black"
              >
                ✕
              </button>
            </div>
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Enter email address"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 focus:outline-none focus:border-[#ff5442]"
            />
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-full btn-coral text-white text-xs font-extrabold"
            >
              {saving ? 'Saving...' : 'Bind Email'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};

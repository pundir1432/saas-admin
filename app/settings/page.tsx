"use client";

import React, { useState } from "react";
import { ConsoleShell } from "@/components/layout/ConsoleShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { ApiError, changePlatformPassword } from "@/lib/api";
import { formatDateTime, getRoleLabel } from "@/lib/format";
import { Badge, statusTone } from "@/components/ui/Badge";

export default function SettingsPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!currentPassword || !newPassword) {
      setErrorMsg("Please fill in your current and new passwords.");
      return;
    }

    if (newPassword.length < 8) {
      setErrorMsg("New password must be at least 8 characters long.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setErrorMsg("New password and confirmation do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await changePlatformPassword({
        currentPassword,
        newPassword,
      });
      toast({
        title: "Password Updated",
        description: res.message || "Your platform account password has been changed.",
        variant: "success",
      });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Failed to change password.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ConsoleShell
      title="Account & Security Settings"
      subtitle="Manage your Platform Console operator profile and credentials"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <div className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Platform Operator Profile
          </h2>
          {user ? (
            <dl className="mt-4 divide-y divide-[#f1efe9] text-sm">
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-stone-500">Operator ID</dt>
                <dd className="font-mono text-xs text-zinc-900">{user._id}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-stone-500">Name</dt>
                <dd className="font-medium text-zinc-900">{user.name}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-stone-500">Email</dt>
                <dd className="font-mono text-zinc-900">{user.email}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-stone-500">Platform Role</dt>
                <dd>
                  <Badge tone="indigo">{getRoleLabel(user.role)}</Badge>
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-stone-500">Account Status</dt>
                <dd>
                  <Badge tone={statusTone(user.status)}>{user.status}</Badge>
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-stone-500">Last Login</dt>
                <dd className="font-mono text-xs text-stone-600">
                  {formatDateTime(user.lastLogin)}
                </dd>
              </div>
            </dl>
          ) : null}
        </div>

        {/* Change Password Card */}
        <div className="rounded-2xl border border-[#e4e2dc] bg-white p-6">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Change Platform Password
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Updates credentials in the isolated Platform Realm via{" "}
            <span className="font-mono">/api/platform/auth/change-password</span>.
          </p>

          <form onSubmit={handleChangePassword} className="mt-5 space-y-4">
            {errorMsg ? (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                {errorMsg}
              </div>
            ) : null}

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Current Password *
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                New Password * (min 8 chars)
              </label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700">
                Confirm New Password *
              </label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white shadow-2xs hover:bg-teal-800 disabled:opacity-60"
              >
                {submitting ? "Updating Password…" : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </ConsoleShell>
  );
}

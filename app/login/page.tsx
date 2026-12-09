"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { ApiError, getBackendApiUrl } from "@/lib/api";
import { IconLock, IconShieldCheck } from "@/components/ui/icons";

export default function PlatformLoginPage() {
  const { login, isLoading: authLoading } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const apiBase = getBackendApiUrl();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg("Please enter your platform email and password.");
      return;
    }

    setSubmitting(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Unable to reach the platform authentication service.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-screen bg-[#f4f3ef] lg:grid-cols-12">
      {/* Left Architectural Brand Panel */}
      <div className="hidden flex-col justify-between bg-[#141716] p-10 text-stone-100 lg:col-span-5 lg:flex xl:p-14">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-teal-500 to-teal-700 text-white shadow-sm ring-1 ring-white/15">
            <IconShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-semibold tracking-tight text-white">
              HospitalityOS
            </span>
            <span className="block text-[11px] font-medium uppercase tracking-widest text-teal-400">
              Platform Control Plane
            </span>
          </div>
        </div>

        <div className="space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/15 px-3 py-1 text-xs font-medium text-teal-300 ring-1 ring-teal-500/30">
            <IconLock className="h-3.5 w-3.5" />
            Isolated Platform Realm
          </div>
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white">
            Multi-Vertical Hospitality &amp; POS SaaS Operations
          </h2>
          <p className="max-w-md text-sm leading-relaxed text-stone-400">
            Centralized tenant provisioning, subscription governance, consent-gated support
            diagnostics, and security compliance across restaurants, cafés, hotels, camps, and
            resorts.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2 text-xs text-stone-300">
            <div className="rounded-xl border border-[#252a28] bg-[#1b1f1e] p-3.5">
              <p className="font-semibold text-white">Admin-Only Tenant Provisioning</p>
              <p className="mt-0.5 text-stone-400">
                No public owner self-signup. Owners and default properties are provisioned here.
              </p>
            </div>
            <div className="rounded-xl border border-[#252a28] bg-[#1b1f1e] p-3.5">
              <p className="font-semibold text-white">Consent-Gated Privacy &amp; Break-Glass</p>
              <p className="mt-0.5 text-stone-400">
                Tenant operational diagnostics require ConsentGrant or audited Break-Glass access.
              </p>
            </div>
          </div>
        </div>

        <p className="truncate font-mono text-[11px] text-stone-500">Endpoint: {apiBase}</p>
      </div>

      {/* Right Login Workspace */}
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:col-span-7">
        <div className="mx-auto w-full max-w-md">
          {/* Mobile Brand */}
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
              <IconShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-zinc-900">HospitalityOS</h1>
              <p className="text-xs font-medium text-teal-700">Platform Console</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#e4e2dc] bg-white p-8 shadow-sm">
            <div className="mb-6">
              <h1 className="text-xl font-semibold tracking-tight text-zinc-900">
                Sign in to Platform Console
              </h1>
              <p className="mt-1 text-xs text-stone-500">
                Authorized Super Admin &amp; platform operations personnel only.
              </p>
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
              >
                {errorMsg}
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="email"
                  className="block text-xs font-semibold uppercase tracking-wider text-stone-600"
                >
                  Platform Email
                </label>
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="operator@company.com"
                  className="mt-1.5 block w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-zinc-900 placeholder-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold uppercase tracking-wider text-stone-600"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="mt-1.5 block w-full rounded-xl border border-[#dcd9d0] bg-[#faf9f6] px-3.5 py-2.5 text-sm text-zinc-900 placeholder-stone-400 focus:border-teal-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || authLoading}
                className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Signing in…
                  </>
                ) : (
                  "Sign In to Console"
                )}
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-[#eceae4] pt-4 text-[11px] text-stone-500">
              <span>Realm: /api/platform/auth</span>
              <span className="font-mono text-stone-400 lg:hidden">{apiBase}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

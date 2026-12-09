import { ArrowRight, KeyRound, Mail } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.jsx';
import researchArt from '../assets/workspaces/research.webp';
import AuthHeader from '../components/common/AuthHeader.jsx';

const initialForm = { email: '', password: '' };

function LoginPage() {
  const [formData, setFormData] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from?.pathname || '/groups';

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      await login({ email: formData.email, password: formData.password });
      toast.success('Logged in successfully!');
      navigate(redirectPath, { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-6xl flex-col px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
      <AuthHeader />
      <div className="grid flex-1 items-center gap-6 lg:grid-cols-[1.08fr_.92fr] lg:gap-12">
      <section className="relative hidden min-h-[570px] overflow-hidden rounded-xl lg:block">
        <img src={researchArt} alt="An illustrated reading room with a shared table and open papers" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-x-5 bottom-5 rounded-lg bg-[#252722]/90 p-6 text-[#fffefa] backdrop-blur-sm xl:inset-x-7 xl:bottom-7 xl:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-[#e3b6a2]">A workspace for considered work</p>
          <h1 className="mt-3 max-w-lg font-serif text-3xl leading-tight tracking-[-0.035em] xl:text-[38px]">Good work happens when ideas have room to meet.</h1>
          <p className="mt-3 max-w-md text-sm leading-6 text-white/75">Shared documents, thoughtful conversation and research assistance, in one place.</p>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[430px] px-1 sm:px-4 lg:mx-0 lg:ml-auto">
        <div className="mb-8 lg:hidden">
          <p className="section-label">WELCOME BACK</p>
          <h1 className="mt-2 font-serif text-2xl tracking-[-0.035em] sm:text-3xl">A quieter place to get work done.</h1>
        </div>
        <p className="section-label">YOUR WORKSPACE IS WAITING</p>
        <h2 className="mt-2 font-serif text-3xl font-medium tracking-[-0.04em] sm:text-[34px]">Sign in to Collix</h2>
        <p className="mt-2 text-sm leading-6 text-secondaryText">Pick up where your team left off.</p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-primaryText">Email address</span>
            <span className="relative block">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondaryText" aria-hidden="true" />
              <input type="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} className="brutal-input pl-10" placeholder="you@company.com" required disabled={submitting} />
            </span>
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium text-primaryText">Password</span>
            <span className="relative block">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondaryText" aria-hidden="true" />
              <input type="password" name="password" autoComplete="current-password" value={formData.password} onChange={handleChange} className="brutal-input pl-10" placeholder="Enter your password" required disabled={submitting} />
            </span>
          </label>
          <button type="submit" className="brutal-button w-full justify-between" disabled={submitting}>
            <span>{submitting ? 'Signing in…' : 'Continue to workspace'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
        <p className="mt-6 text-sm text-secondaryText">New to Collix? <Link to="/register" className="font-semibold text-accent hover:underline">Create an account</Link></p>
      </section>
      </div>
    </div>
  );
}

export default LoginPage;

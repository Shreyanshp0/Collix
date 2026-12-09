import { ArrowRight, KeyRound, Mail, UserRound } from 'lucide-react';
import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../hooks/useAuth.jsx';
import studioArt from '../assets/workspaces/studio.webp';
import AuthHeader from '../components/common/AuthHeader.jsx';

const initialForm = { username: '', email: '', password: '', confirmPassword: '' };

function RegisterPage() {
  const [formData, setFormData] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (event) => {
    const { name, value } = event.target;
    setFormData((current) => ({ ...current, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      await register({ username: formData.username, email: formData.email, password: formData.password });
      toast.success('Account created successfully!');
      navigate('/groups', { replace: true });
    } catch (error) {
      toast.error(error.response?.data?.message || error.message || 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-6xl flex-col px-4 py-4 sm:px-6 sm:py-6 lg:px-8">
      <AuthHeader destination="/register" label="Collix create account" />
      <div className="grid flex-1 items-center gap-6 lg:grid-cols-[.92fr_1.08fr] lg:gap-12">
      <section className="mx-auto w-full max-w-[460px] px-1 sm:px-4 lg:mx-0">
        <p className="section-label">MAKE SPACE FOR GOOD WORK</p>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-[-0.04em] sm:text-[34px]">Create your account</h1>
        <p className="mt-2 text-sm leading-6 text-secondaryText">Start a shared space for your team’s ideas and documents.</p>

        <form className="mt-7 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
          <label className="block space-y-2 sm:col-span-2">
            <span className="text-sm font-medium">Your name</span>
            <span className="relative block">
              <UserRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondaryText" aria-hidden="true" />
              <input type="text" name="username" autoComplete="username" value={formData.username} onChange={handleChange} className="brutal-input pl-10" placeholder="How your team knows you" required disabled={submitting} />
            </span>
          </label>
          <label className="block space-y-2 sm:col-span-2">
            <span className="text-sm font-medium">Email address</span>
            <span className="relative block">
              <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondaryText" aria-hidden="true" />
              <input type="email" name="email" autoComplete="email" value={formData.email} onChange={handleChange} className="brutal-input pl-10" placeholder="you@company.com" required disabled={submitting} />
            </span>
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium">Password</span>
            <span className="relative block">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondaryText" aria-hidden="true" />
              <input type="password" name="password" autoComplete="new-password" value={formData.password} onChange={handleChange} className="brutal-input pl-10" placeholder="Create a password" required disabled={submitting} />
            </span>
          </label>
          <label className="block space-y-2">
            <span className="text-sm font-medium">Confirm password</span>
            <span className="relative block">
              <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-secondaryText" aria-hidden="true" />
              <input type="password" name="confirmPassword" autoComplete="new-password" value={formData.confirmPassword} onChange={handleChange} className="brutal-input pl-10" placeholder="Enter it once more" required disabled={submitting} />
            </span>
          </label>
          <button type="submit" className="brutal-button mt-2 w-full justify-between sm:col-span-2" disabled={submitting}>
            <span>{submitting ? 'Creating your account…' : 'Create account'}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
        <p className="mt-6 text-sm text-secondaryText">Already have an account? <Link to="/login" className="font-semibold text-accent hover:underline">Sign in</Link></p>
      </section>

      <section className="relative hidden min-h-[570px] overflow-hidden rounded-xl lg:block">
        <img src={studioArt} alt="An illustrated design studio with plans and a shared work table" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-x-5 bottom-5 rounded-lg bg-[#252722]/90 p-6 text-[#fffefa] backdrop-blur-sm xl:inset-x-7 xl:bottom-7 xl:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.17em] text-[#e3b6a2]">A place to bring things together</p>
          <h2 className="mt-3 max-w-lg font-serif text-3xl leading-tight tracking-[-0.035em] xl:text-[38px]">One shared table for documents, discussion and discovery.</h2>
        </div>
      </section>
      </div>
    </div>
  );
}

export default RegisterPage;

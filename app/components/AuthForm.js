'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function AuthForm({ mode }) {
  const register = mode === 'register';
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', city: '', province: 'Punjab' });
  const update = e => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setLoading(true); setError('');
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Something went wrong.');
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      router.push('/dashboard');
    } catch (err) { setError(err.message); } finally { setLoading(false); }
  }

  return <div className="auth-page">
    <Link className="brand auth-brand" href="/">Agri<span>Portal</span></Link>
    <form className="auth-card" onSubmit={submit}>
      <span className="eyebrow green">{register ? 'Join the community' : 'Welcome back'}</span>
      <h1>{register ? 'Create your account' : 'Login to your farm hub'}</h1>
      <p>{register ? 'Start using smarter tools for your farm.' : 'Your mandi, weather and crop tools are waiting.'}</p>
      {error && <div className="form-error">{error}</div>}
      {register && <><label>Full name<input required name="name" value={form.name} onChange={update} placeholder="Muhammad Ahmed" /></label><div className="form-row"><label>Phone<input name="phone" value={form.phone} onChange={update} placeholder="03xx-xxxxxxx" /></label><label>City<input name="city" value={form.city} onChange={update} placeholder="Multan" /></label></div><label>Province<select name="province" value={form.province} onChange={update}><option>Punjab</option><option>Sindh</option><option>Khyber Pakhtunkhwa</option><option>Balochistan</option><option>Islamabad</option></select></label></>}
      <label>Email<input required type="email" name="email" value={form.email} onChange={update} placeholder="farmer@example.com" /></label>
      <label>Password<input required minLength="6" type="password" name="password" value={form.password} onChange={update} placeholder="At least 6 characters" /></label>
      <button className="button full" disabled={loading}>{loading ? 'Please wait…' : register ? 'Create account' : 'Login'}</button>
      <p className="form-switch">{register ? 'Already registered?' : 'New to AgriPortal?'} <Link href={register ? '/login' : '/register'}>{register ? 'Login' : 'Create account'}</Link></p>
    </form>
  </div>;
}

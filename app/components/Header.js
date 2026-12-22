'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

export default function Header() {
  const [open, setOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  useEffect(() => setLoggedIn(Boolean(localStorage.getItem('token'))), []);

  return (
    <header className="site-header">
      <Link className="brand" href="/">Agri<span>Portal</span></Link>
      <button className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle menu">☰</button>
      <nav className={open ? 'nav open' : 'nav'}>
        <Link href="/#features">Features</Link>
        <Link href="/#how">How it works</Link>
        <Link href="/dashboard">Dashboard</Link>
        {loggedIn ? <Link className="button small" href="/dashboard">Open app</Link> : <>
          <Link href="/login">Login</Link>
          <Link className="button small" href="/register">Register free</Link>
        </>}
      </nav>
    </header>
  );
}

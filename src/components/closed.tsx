import Link from "next/link";
/** Shown in place of sign-up and password pages while there is no database to keep an account in. */
export const Closed = () => <><h1>New accounts open soon</h1><p className="mt-3">This test version has no database for accounts yet, so nothing you typed here could be saved. You can sign in if you were given a demo account.</p><div className="mt-6 flex flex-wrap gap-3"><Link className="btn btn-main" href="/sign-in">Sign in to a demo</Link><Link className="btn btn-line" href="/">Go to the homepage</Link></div></>;

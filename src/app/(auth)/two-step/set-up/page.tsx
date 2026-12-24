import QRCode from "qrcode";
import { redirect } from "next/navigation";
import { Codes, Field, Submit } from "@/components/form";
import { turnOnCode } from "@/app/actions";
import { BRAND } from "@/content/brand";
import { beginMfa } from "@/server/auth/service";
import { current } from "@/server/auth/current";
export const metadata = { title: "Turn on two-step sign-in" };
export default async function Page() {
  const s = await current();
  if (!s) redirect("/sign-in");
  if (s.stage === "CODE") redirect("/two-step");
  if (s.user.mfaEnabledAt) redirect("/account");
  const secret = await beginMfa(s.user), label = encodeURIComponent(`${BRAND.name}:${s.user.email}`);
  const qr = await QRCode.toDataURL(`otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(BRAND.name)}`, { margin: 1, width: 220, color: { dark: "#0a0d14" } });
  return <><h1>Turn on two-step sign-in</h1><p className="mt-2 text-soft">Staff need a code from their phone as well as a password.</p>
    <Codes action={turnOnCode}><ol className="mt-8 list-decimal space-y-5 pl-5"><li>Open an authenticator app, such as Google Authenticator or Microsoft Authenticator.</li><li>Scan this square with it.{/* eslint-disable-next-line @next/next/no-img-element -- made on this page, nothing to optimise */}
      <img src={qr} width={220} height={220} alt="Square code for your authenticator app" className="mt-3 rounded-ctl border border-line" /><details className="mt-3"><summary className="link min-h-11 cursor-pointer">I cannot scan it</summary><p className="mt-2">Type this key into the app: <code className="block break-all font-semibold">{secret.match(/.{4}/g)!.join(" ")}</code></p></details></li><li>Type the 6-digit code it shows.</li></ol><Field label="Code" name="code" autoComplete="one-time-code" inputMode="numeric" /><Submit className="btn btn-main w-full">Turn on</Submit></Codes></>;
}

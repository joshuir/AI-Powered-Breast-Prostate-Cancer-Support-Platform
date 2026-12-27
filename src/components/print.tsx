"use client";
import { Printer } from "@phosphor-icons/react";
export const PrintButton = ({ children }: { children: React.ReactNode }) => <button type="button" onClick={() => print()} className="btn btn-line btn-sm print:hidden"><Printer className="size-5" aria-hidden />{children}</button>;

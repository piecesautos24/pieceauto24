"use client";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { AdminNav } from "./admin-nav";

export function MobileAdminNav() {
  const [open, setOpen] = useState(false);
  return (
    <div className="lg:hidden">
      <button type="button" onClick={() => setOpen(!open)} className="inline-flex h-10 w-10 items-center justify-center rounded-md hover:bg-subtle" aria-label="menu">
        {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>
      {open && (
        <div className="fixed inset-x-0 top-14 z-50 bg-[#111] p-3 shadow-xl">
          <AdminNav onNavigate={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}

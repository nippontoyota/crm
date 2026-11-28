import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-brand-600 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/10" />
        <div className="absolute -bottom-40 -left-20 h-[28rem] w-[28rem] rounded-full bg-brand-800/60" />
        <div className="relative flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-lg bg-white font-bold text-brand-600">N</div>
          <span className="text-xl font-semibold">Nippon CRM</span>
        </div>
        <div className="relative max-w-md">
          <h1 className="text-4xl font-semibold leading-tight">Close more deals, faster.</h1>
          <p className="mt-4 text-brand-100">
            One place for your sales team to manage leads, customers and deals.
          </p>
        </div>
        <p className="relative text-sm text-brand-200">© {new Date().getFullYear()} Nippon CRM</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="grid h-10 w-10 place-items-center rounded-lg bg-brand-600 font-bold text-white">N</div>
            <span className="text-xl font-semibold">Nippon CRM</span>
          </div>
          <h2 className="text-2xl font-semibold">Sign in</h2>
          <p className="mt-1 text-sm text-slate-500">Use the account your admin created for you.</p>
          <LoginForm />
        </div>
      </div>
    </div>
  );
}

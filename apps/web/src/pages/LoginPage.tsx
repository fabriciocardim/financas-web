import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await login(email, senha);
      navigate("/", { replace: true });
    } catch {
      setErro("E-mail ou senha inválidos.");
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="flex h-full items-center justify-center bg-papel px-4">
      <form onSubmit={onSubmit} className="w-full max-w-sm border border-linha bg-papel-alto p-8">
        <div className="mb-6 border-b border-linha pb-5 text-center">
          <h1 className="font-serif text-2xl italic text-tinta">Finanças</h1>
          <p className="mt-1 text-[13px] text-tinta-suave">Controle financeiro da família</p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1">
            <label className="text-[12px] text-tinta-suave" htmlFor="email">
              E-mail
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label className="text-[12px] text-tinta-suave" htmlFor="senha">
              Senha
            </label>
            <input
              id="senha"
              type="password"
              required
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="w-full border border-linha bg-papel px-3 py-2 text-[13px] text-tinta focus:border-ledger-500 focus:outline-none"
            />
          </div>

          {erro && <p className="text-[13px] text-despesa">{erro}</p>}

          <button
            type="submit"
            disabled={enviando}
            className="w-full bg-ledger-500 px-3 py-2.5 text-[13px] font-medium text-papel-alto transition hover:bg-ledger-600 disabled:opacity-60"
          >
            {enviando ? "Entrando…" : "Entrar"}
          </button>
        </div>
      </form>
    </div>
  );
}

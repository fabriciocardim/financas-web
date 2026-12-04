import { useQuery } from "@tanstack/react-query";
import { membrosApi, gruposApi, categoriasApi, contasApi, cartoesApi } from "@/api/cadastros";
import { ativosApi } from "@/api/ativos";

export function useMembros() {
  return useQuery({ queryKey: ["membros"], queryFn: membrosApi.listar });
}

export function useGrupos() {
  return useQuery({ queryKey: ["grupos"], queryFn: gruposApi.listar });
}

export function useCategorias(incluirArquivadas = false) {
  return useQuery({
    queryKey: ["categorias", incluirArquivadas],
    queryFn: () => categoriasApi.listar(incluirArquivadas),
  });
}

export function useContas(incluirInativas = false) {
  return useQuery({
    queryKey: ["contas", incluirInativas],
    queryFn: () => contasApi.listar(incluirInativas),
  });
}

export function useCartoes(incluirInativos = false) {
  return useQuery({
    queryKey: ["cartoes", incluirInativos],
    queryFn: () => cartoesApi.listar(incluirInativos),
  });
}

export function useAtivos(incluirArquivados = false) {
  return useQuery({
    queryKey: ["ativos", incluirArquivados],
    queryFn: () => ativosApi.listar(incluirArquivados),
  });
}
